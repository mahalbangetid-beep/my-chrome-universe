// YouTube, isolated world: receives transcript lines from yt-main.js, asks the service worker for
// translations, and draws them as a subtitle overlay inside the player, plus the "Ringkas" button.
// Model text only ever reaches the page through textContent.
(() => {
  if (window.__trYtContent) return;
  window.__trYtContent = true;

  const t = (k, ...s) => chrome.i18n.getMessage(k, s.map(String)) || k;

  // copy of store.js validLines limits — keep in step
  const validLines = (lines) => (Array.isArray(lines) ? lines : [])
    .filter((l) => l && typeof l === 'object' && Number.isFinite(l.t) && Number.isFinite(l.d) && typeof l.s === 'string' && l.s)
    .slice(0, 5000)
    .map((l) => ({ t: l.t, d: l.d, s: l.s.slice(0, 500) }));

  // copy of store.js TARGET_LANGS / defaultLang — keep in step
  const TARGET_LANGS = ['id', 'en', 'ms', 'ja', 'ko', 'zh', 'ar', 'es', 'fr', 'de'];
  const base = (lang) => String(lang || '').slice(0, 2).toLowerCase();
  function defaultLang(uiLang) {
    const b = base(uiLang);
    return TARGET_LANGS.includes(b) ? b : 'en';
  }

  chrome.storage.local.get('tr:settings').then((got) => {
    const lang = got['tr:settings']?.lang;
    document.documentElement.dataset.trLang = typeof lang === 'string' && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(lang) ? lang : defaultLang(chrome.i18n.getUILanguage());
  }, () => {});

  const send = (message) => {
    try {
      return chrome.runtime.sendMessage(message).catch((err) => ({ ok: false, error: String(err?.message || err) }));
    } catch (err) { // extension reloaded: sendMessage throws at once
      return Promise.resolve({ ok: false, error: String(err?.message || err) });
    }
  };

  let state = null; // { videoId, title, lines, trans, hidden }
  let ui = null; // { root, text, msg, sum, video }
  let msgTimer = 0;

  function clear() {
    state = null;
    ui?.player.classList.toggle('tr-on', false);
    ui?.root.remove();
    ui = null;
  }

  function button(label, aria) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tr-btn';
    b.textContent = label;
    b.setAttribute('aria-label', aria);
    return b;
  }

  function mount() {
    const player = document.getElementById('movie_player');
    if (!player) return false;
    const root = document.createElement('div');
    root.className = 'tr-yt';
    const sub = document.createElement('div');
    sub.className = 'tr-sub';
    sub.setAttribute('role', 'region');
    sub.setAttribute('aria-label', t('tr_yt_region'));
    sub.setAttribute('aria-live', 'off');
    const text = document.createElement('span');
    text.className = 'tr-text';
    sub.append(text);
    const bar = document.createElement('div');
    bar.className = 'tr-bar';
    const msg = document.createElement('span');
    msg.className = 'tr-msg';
    msg.setAttribute('role', 'status');
    // Owner's call (2026-11-04): nothing is paid until this is clicked; cached videos still show at once.
    const go = button(t('tr_yt_translate'), t('tr_yt_translate_aria'));
    go.addEventListener('click', () => { if (state) translateAll(state, false); });
    const sum = button(t('tr_yt_summarize'), t('tr_yt_summarize_aria'));
    const hide = button('×', t('tr_yt_hide_aria'));
    sum.addEventListener('click', summarizeNow);
    hide.addEventListener('click', () => {
      if (state) state.hidden = true; // the whole overlay goes, YouTube's captions come back
      root.hidden = true;
      player.classList.toggle('tr-on', false);
    });
    bar.append(msg, go, sum, hide);
    root.append(sub, bar);
    player.append(root);
    const video = player.querySelector('video');
    ui = { root, text, msg, go, sum, video, player };
    video?.addEventListener('timeupdate', draw);
    video?.addEventListener('seeked', draw);
    return true;
  }

  function draw() {
    if (!state || !ui || state.hidden) return;
    const ms = (ui.video?.currentTime || 0) * 1000;
    let i = -1;
    for (let k = 0; k < state.lines.length; k++) {
      const l = state.lines[k];
      if (l.t > ms) break;
      if (ms < l.t + l.d) i = k;
    }
    // undefined = still translating (show nothing); null = that chunk failed (show the original).
    const tr = i < 0 ? undefined : state.trans[i];
    const line = tr === undefined ? '' : (tr ?? state.lines[i].s);
    if (ui.text.textContent !== line) ui.text.textContent = line;
    ui.text.hidden = !line;
  }

  function tick() {
    draw();
    if (state && ui && !ui.video?.paused) requestAnimationFrame(tick);
  }

  function say(text) {
    if (!ui) return;
    ui.msg.textContent = text;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { if (ui) ui.msg.textContent = ''; }, 6000);
  }

  // yt.css hides YouTube's own captions under ours, but only once a translated line exists.
  const showing = (run) => run.trans.some((t) => t !== undefined);
  function paintButtons(run) {
    if (!ui || state !== run) return;
    ui.player.classList.toggle('tr-on', !run.hidden && showing(run));
    ui.go.hidden = run.done;
    ui.go.disabled = run.busy;
    ui.go.textContent = run.busy ? t('tr_translating') : showing(run) ? t('tr_continue') : t('tr_yt_translate');
  }

  // `run` is this video's state object: a revisit (A→B→A) makes a new one, so the old loop stops.
  // cachedOnly: ask only for chunks already translated (free); stop at the first one missing.
  async function translateAll(run, cachedOnly) {
    if (run.busy) return;
    if (!cachedOnly) run.busy = true; // the free lookup never touches busy, or it would unlock a paid loop that started meanwhile
    paintButtons(run);
    for (;;) {
      const res = await send({ type: 'tr:youtube', videoId: run.videoId, lines: run.lines, from: run.next, cachedOnly });
      if (state !== run) return; // the viewer moved to another video
      for (const c of res?.chunks || []) {
        // start/count come from the worker, so the chunk size lives only in store.js (LIMITS.chunkLines).
        for (let j = 0; j < c.count; j++) run.trans[c.start + j] = c.items?.[j] ?? null;
      }
      if (Number.isFinite(res?.next)) run.next = res.next;
      run.done = !!res?.done;
      draw();
      if (!res?.ok || run.done || cachedOnly) {
        if (!cachedOnly) run.busy = false;
        paintButtons(run);
        if (!res?.ok) say(res?.error === 'locked' ? t('tr_locked_dot') : res?.error || t('tr_err_failed'));
        return;
      }
    }
  }

  async function summarizeNow() {
    if (!state || !ui) return;
    const run = state;
    ui.sum.disabled = true;
    ui.sum.textContent = t('tr_yt_summarizing');
    const res = await send({ type: 'tr:summarize', videoId: run.videoId, title: run.title, lines: run.lines });
    if (state !== run || !ui) return;
    ui.sum.disabled = false;
    ui.sum.textContent = t('tr_yt_summarize');
    if (res?.ok) say(res.created ? t('tr_yt_saved') : t('tr_yt_exists'));
    else say(res?.error || t('tr_yt_summary_failed'));
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || typeof data !== 'object' || typeof data.videoId !== 'string') return;
    if (data.type === 'tr:yt-skip') return clear();
    if (data.type !== 'tr:yt-lines') return;
    const lines = validLines(data.lines);
    clear();
    if (!lines.length) return;
    state = { videoId: data.videoId, title: typeof data.title === 'string' ? data.title.slice(0, 200) : '', lines, trans: [], hidden: false, next: 0, done: false, busy: false };
    if (!mount()) return clear();
    ui.video?.addEventListener('play', tick);
    tick();
    translateAll(state, true);
  });

  document.addEventListener('yt-navigate-start', clear);
})();
