// Websites, isolated world: translates the page's main text in place when its language differs
// from the target, keeping links and inline formatting. Rebuilt blocks reuse shallow clones of the
// page's own inline elements; model text only ever enters through Text nodes and textContent.
(() => {
  window.__trArticle?.teardown();

  const t = (k, ...s) => chrome.i18n.getMessage(k, s.map(String)) || k;

  const BLOCKS = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, figcaption, td, th, dt, dd';
  const SKIP = 'nav, header, footer, aside, form, pre, code, [contenteditable], .tr-art';
  const INLINE = new Set(['A', 'B', 'STRONG', 'I', 'EM', 'CODE', 'SPAN', 'MARK', 'SUP', 'SUB', 'SMALL', 'U', 'S', 'ABBR']);
  const MAX_WORDS = 8000; // store.js LIMITS.articleWords
  const LEGACY = { in: 'id', iw: 'he', ji: 'yi' }; // codes X still uses for Indonesian, Hebrew, Yiddish
  const base = (lang) => { const b = String(lang || '').slice(0, 2).toLowerCase(); return LEGACY[b] || b; };
  // copy of store.js TARGET_LANGS / defaultLang — keep in step
  const TARGET_LANGS = ['id', 'en', 'ms', 'ja', 'ko', 'zh', 'ar', 'es', 'fr', 'de'];
  function defaultLang(uiLang) {
    const b = base(uiLang);
    return TARGET_LANGS.includes(b) ? b : 'en';
  }
  const fallbackLang = () => defaultLang(chrome.i18n.getUILanguage());
  // Content scripts outlive a reloaded extension; sendMessage then throws at once instead of rejecting.
  const send = (message) => { try { return chrome.runtime.sendMessage(message).catch(() => null); } catch { return Promise.resolve(null); } };

  // copy of store.js parseMarked — keep in step
  function parseMarked(text, tagCount) {
    const out = [];
    const seen = new Set();
    const re = /<(\/?)(\d+)>/g;
    let open = null;
    let last = 0;
    let m;
    while ((m = re.exec(text))) {
      const n = Number(m[2]);
      const piece = text.slice(last, m.index);
      last = re.lastIndex;
      if (!m[1]) {
        if (open !== null || n < 1 || n > tagCount || seen.has(n)) return null;
        if (piece) out.push({ text: piece });
        open = n;
      } else {
        if (open !== n) return null;
        out.push({ tag: n, text: piece });
        seen.add(n);
        open = null;
      }
    }
    if (open !== null || seen.size !== tagCount) return null;
    if (last < text.length) out.push({ text: text.slice(last) });
    return out;
  }

  // A block as "text <1>link</1> text", or null when it holds anything but text and flat inline elements.
  function serialize(block) {
    const tags = [];
    let out = '';
    for (const node of block.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) out += node.nodeValue;
      else if (node.nodeType === Node.COMMENT_NODE) continue;
      else if (node.nodeType === Node.ELEMENT_NODE && INLINE.has(node.tagName) && !node.firstElementChild) {
        tags.push(node);
        out += `<${tags.length}>${node.textContent}</${tags.length}>`;
      } else return null;
    }
    out = out.replace(/\s+/g, ' ').trim();
    return out.length >= 2 ? { text: out, tags } : null;
  }

  function collect() {
    const root = document.querySelector('article') || document.querySelector('main') || document.body;
    if (!root) return [];
    const found = [];
    let words = 0;
    for (const block of root.querySelectorAll(BLOCKS)) {
      if (words >= MAX_WORDS) break;
      if (block.closest(SKIP) || block.querySelector(BLOCKS) || !block.getClientRects().length) continue;
      const s = serialize(block);
      if (!s) continue;
      found.push({ block, ...s });
      words += s.text.split(' ').length;
    }
    return found;
  }

  let done = new Map(); // block → { orig: Node[], next: Node[] }
  let showing = 'translated';
  let btn = null;
  let busy = false;
  let partial = false; // some blocks failed: the button offers to continue
  let offered = false; // a foreign page: the button offers a translation (owner's call: nothing paid until a click)
  let msgTimer = 0;

  function ensureButton() {
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tr-art';
    btn.hidden = true;
    btn.addEventListener('click', () => {
      if (busy) return;
      if (!done.size || partial) return translate(true);
      showing = showing === 'translated' ? 'original' : 'translated';
      for (const [block, v] of done) {
        if (v?.box) v.box.hidden = showing !== 'translated';
        else if (v) block.replaceChildren(...(showing === 'translated' ? v.next : v.orig));
      }
      label();
    });
    document.documentElement.append(btn);
    return btn;
  }

  function label(text) {
    const b = ensureButton();
    clearTimeout(msgTimer);
    if (text) {
      b.textContent = text;
      b.hidden = false;
      b.removeAttribute('aria-pressed');
      if (!busy) msgTimer = setTimeout(() => label(), 6000);
      return;
    }
    if (!done.size) {
      b.hidden = !offered;
      b.textContent = t('tr_translate_page');
      b.removeAttribute('aria-pressed');
      return;
    }
    b.hidden = false;
    b.textContent = partial ? t('tr_continue') : showing === 'translated' ? t('tr_show_original') : t('tr_view_translation');
    if (partial) b.removeAttribute('aria-pressed');
    else b.setAttribute('aria-pressed', String(showing === 'original'));
  }

  const detect = (text) => new Promise((resolve) => {
    try {
      chrome.i18n.detectLanguage(text, (r) => resolve(r || null));
    } catch {
      resolve(null);
    }
  });

  // ---------- Feeds (X, Reddit, WhatsApp): one "Terjemahkan" button per post / comment / message ----------
  // Owner's call (2026-11-04): auto-translating a feed cost too much, so each item gets a button.
  // The translation goes in a new node beside each item; replacing the site's own (React / web component) nodes breaks it.
  const IS_X = /(^|\.)(x|twitter)\.com$/.test(location.hostname);
  const IS_REDDIT = /(^|\.)reddit\.com$/.test(location.hostname);
  const IS_WA = location.hostname === 'web.whatsapp.com';
  const IS_FEED = IS_X || IS_REDDIT || IS_WA;
  const NO_LANG = new Set(['und', 'qme', 'qam', 'qct', 'qht', 'qst', 'zxx']);
  const BREAK = new Set(['P', 'LI', 'DIV', 'BR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TR']);
  // Item text: emoji images give their alt, block elements a line break, our own inserted controls nothing.
  const plain = (node) => [...node.childNodes].map((n) => {
    if (n.nodeType === Node.TEXT_NODE) return n.nodeValue;
    if (n.nodeType !== Node.ELEMENT_NODE || n.classList?.contains('tr-xwrap')) return '';
    if (n.tagName === 'IMG') return n.alt || '';
    return plain(n) + (BREAK.has(n.tagName) ? '\n' : '');
  }).join('');
  const textOf = (node) => plain(node).replace(/[ \t]*\n[ \t\n]*\n[ \t]*/g, '\n\n').trim();
  const xPosts = new Map(); // item key → { wrap, btn, box, text (what was translated), busy, read }
  const checked = new WeakMap(); // Reddit item → text already found to be in the target language (no lang attribute there)

  // Each item: key (stable node), read() → current text, lang (null = detect), place(wrap) inserts our controls.
  function feedItems() {
    if (IS_X) {
      // Seen live 2026-12-03: X dropped every data-testid; tweet text is now a plain div[lang][dir] inside the article.
      const SEL = '[data-testid="tweetText"][lang], article div[lang][dir]:not(.tr-x)';
      return [...document.querySelectorAll(SEL)].filter((p) => !p.parentElement?.closest(SEL)).map((p) => ({
        key: p, read: () => textOf(p), lang: p.getAttribute('lang'), place: (w) => p.after(w),
      }));
    }
    if (IS_WA) {
      // shortcut: WhatsApp Web selectors written from memory, not yet seen live; fix them after the owner's test.
      // Seen live 2026-11-21: no .message-in any more; a message's text is span[data-testid="selectable-text"] inside
      // [data-pre-plain-text]. Own messages sit under data-id "true_…" (assumed from older WhatsApp, the value was not read).
      // One button per bubble: a list message holds several (nested) text spans, so read the outermost ones together.
      const TEXT = 'span[data-testid="selectable-text"]';
      return [...document.querySelectorAll('[data-pre-plain-text]')]
        .filter((m) => !m.closest('[data-id^="true_"]'))
        .map((m) => ({
          key: m, lang: null, place: (w) => m.append(w),
          read: () => [...m.querySelectorAll(TEXT)].filter((p) => !p.parentElement?.closest(TEXT)).map(textOf).join('\n'),
        }));
    }
    const items = [];
    // New Reddit: shreddit-post / shreddit-comment web components whose content is light-DOM slots.
    for (const post of document.querySelectorAll('shreddit-post')) {
      const title = post.querySelector('[slot="title"]');
      // Seen live 2026-11-21: <shreddit-post-text-body slot="text-body"> wraps a <div slot="text-body">; only the inner one
      // renders our button (a plain child of the outer web component is never shown).
      const bodies = post.querySelectorAll('[slot="text-body"]');
      const body = bodies[0];
      const inner = bodies[bodies.length - 1];
      if (!title && !body) continue;
      items.push({
        key: post, read: () => [title, body].filter(Boolean).map(textOf).filter(Boolean).join('\n\n'), lang: null,
        // Inside the body slot when there is one; else as our own text-body slot (an unslotted child would not render).
        // shortcut: the empty-slot path is unverified on live Reddit; if no button shows on link posts, place it after the post.
        place: (w) => (inner ? inner.append(w) : (w.setAttribute('slot', 'text-body'), post.append(w))),
      });
    }
    for (const c of document.querySelectorAll('shreddit-comment [slot="comment"]')) {
      items.push({ key: c, read: () => textOf(c), lang: null, place: (w) => c.append(w) });
    }
    // Old Reddit: plain HTML.
    for (const t of document.querySelectorAll('.thing.link p.title')) {
      const a = t.querySelector('a.title');
      if (a) items.push({ key: t, read: () => textOf(a), lang: null, place: (w) => t.append(w) });
    }
    for (const md of document.querySelectorAll('.thing .usertext-body .md')) {
      items.push({ key: md, read: () => textOf(md), lang: null, place: (w) => md.after(w) });
    }
    return items;
  }

  function xButtonText(entry) {
    if (entry.busy) return t('tr_translating');
    if (!entry.box) return t('tr_translate');
    return entry.box.hidden ? t('tr_show_translation') : t('tr_hide_translation');
  }

  async function translatePost(key) {
    const entry = xPosts.get(key);
    if (!entry || entry.busy) return;
    const text = entry.read();
    entry.busy = true;
    entry.btn.disabled = true;
    entry.btn.textContent = xButtonText(entry);
    const res = await send({ type: 'tr:article', force: true, blocks: [text], inline: [] });
    entry.busy = false;
    entry.btn.disabled = false;
    const item = res?.items?.[0];
    if (typeof item === 'string') {
      if (!entry.box) {
        entry.box = document.createElement('div');
        entry.box.className = 'tr-x';
        entry.wrap.append(entry.box);
      }
      entry.box.setAttribute('lang', entry.target);
      entry.box.hidden = false;
      entry.box.textContent = item;
      entry.text = text;
      entry.failedFor = '';
      entry.btn.textContent = xButtonText(entry);
      entry.btn.removeAttribute('title');
    } else {
      entry.failedFor = text; // the feed scan must not retry this text by itself
      entry.btn.textContent = res?.error === 'locked' ? t('tr_locked') : t('tr_failed_retry');
      entry.btn.setAttribute('title', res?.error || t('tr_err_failed'));
    }
  }

  // Foreign by the site's lang attribute (X), else by Chrome's free on-device detector (Reddit).
  async function isForeign(item, text, target) {
    if (item.lang) return !NO_LANG.has(item.lang) && base(item.lang) !== base(target);
    if (checked.get(item.key) === text) return false;
    const top = (await detect(text.slice(0, 1000)))?.languages?.[0]?.language;
    // An unsure guess still gets a button: a stray button costs nothing, a missing one hides a foreign post.
    if (top && base(top) === base(target)) {
      checked.set(item.key, text);
      return false;
    }
    return true;
  }

  async function scanX(force) {
    const settings = (await chrome.storage.local.get('tr:settings'))['tr:settings'] || {};
    const target = settings.lang || fallbackLang();
    if (!force && (settings.excludedSites || []).includes(location.hostname.toLowerCase())) return;
    for (const [key, e] of xPosts) if (!key.isConnected) { e.wrap.remove(); xPosts.delete(key); }
    for (const item of feedItems()) {
      const text = item.read();
      if (text.length < 2) continue;
      let entry = xPosts.get(item.key);
      if (!entry) {
        if (!(await isForeign(item, text, target))) continue; // the popup too: never pay for items already in the target language
        if (xPosts.has(item.key)) continue; // a scan that overlapped this one (detection is async) got there first
        const wrap = document.createElement('div');
        wrap.className = 'tr-xwrap';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tr-xbtn';
        entry = { wrap, btn, box: null, text: '', busy: false, target, read: item.read };
        btn.textContent = xButtonText(entry);
        const key = item.key;
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation(); // X and Reddit open the post on any click inside it
          const cur = xPosts.get(key);
          if (cur.busy) return;
          if (!cur.box || cur.text !== cur.read()) return translatePost(key);
          cur.box.hidden = !cur.box.hidden;
          cur.btn.textContent = xButtonText(cur);
        });
        wrap.append(btn);
        item.place(wrap);
        xPosts.set(key, entry);
      }
      // "Show more" on an item that was translated: redo it in full.
      if ((entry.box && entry.text !== text && entry.failedFor !== text) || (force && !entry.box)) translatePost(item.key);
    }
    if (IS_WA) offerCompose();
  }

  // WhatsApp: rewrite what the owner is typing into English; the owner still presses Enter (owner's call, 2026-11-21).
  const composer = () => document.querySelector('footer [contenteditable="true"]');
  let composeBtn = null;
  function offerCompose() {
    const box = composer();
    if (!box || composeBtn?.isConnected) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tr-wa';
    // Lucide "languages" icon, drawn like the extension's own icons.
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    for (const d of ['m5 8 6 6', 'm4 14 6-6 2-3', 'M2 5h12', 'M7 2h1', 'm22 22-5-10-5 10', 'M14 18h6']) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.append(p);
    }
    btn.append(svg);
    composeState(btn, '', t('tr_to_english'));
    btn.addEventListener('click', () => toEnglish(btn));
    // Between the emoji / sticker button and the text field (the compose row is a flex row).
    box.parentElement.before(btn);
    composeBtn = btn;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function composeState(btn, state, label) {
    btn.setAttribute('data-state', state);
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }

  // WhatsApp's editor (Lexical) ignores direct DOM edits; it does take paste and insertText events.
  // Paste first: Lexical turns each pasted line into its own paragraph, while insertText ran every line together
  // (tested on a real Lexical editor, 2026-12-14). insertText stays as the fallback.
  async function replaceTyped(box, from, to) {
    const changed = () => textOf(box) !== from;
    const tick = (ms) => new Promise((r) => setTimeout(r, ms));
    box.focus();
    document.execCommand('selectAll');
    await tick(30); // Lexical picks up the new selection on selectionchange; without this the paste lands at the caret
    const data = new DataTransfer();
    data.setData('text/plain', to);
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    await tick(60);
    if (changed()) return true;
    document.execCommand('selectAll');
    await tick(30);
    document.execCommand('insertText', false, to);
    await tick(60);
    return changed();
  }

  async function toEnglish(btn) {
    const box = composer();
    const text = box ? textOf(box) : '';
    if (!text || btn.disabled) return;
    btn.disabled = true;
    composeState(btn, 'busy', t('tr_translating'));
    const res = await send({ type: 'tr:article', force: true, lang: 'en', blocks: [text], inline: [] });
    btn.disabled = false;
    const item = res?.items?.[0];
    if (typeof item !== 'string') return composeState(btn, 'fail', res?.error === 'locked' ? t('tr_locked') : t('tr_failed_with', res?.error || t('tr_no_answer')));
    // Typed on while waiting: leave the newer text alone.
    if (!box.isConnected || textOf(box) !== text) return composeState(btn, 'fail', t('tr_text_changed'));
    if (await replaceTyped(box, text, item)) composeState(btn, '', t('tr_to_english'));
    else composeState(btn, 'fail', t('tr_wa_rejected'));
  }

  // Reddit feed cards lay a full-card link over the post, so a click on our button lands on that link instead.
  const onRedditClick = !IS_REDDIT ? null : (e) => {
    if (e.target?.closest?.('.tr-xbtn')) return;
    const btn = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.classList?.contains('tr-xbtn'));
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    btn.click();
  };
  if (onRedditClick) window.addEventListener('click', onRedditClick, true);

  let xObserver = null;
  if (IS_FEED && document.body) {
    let timer = 0;
    // Throttle, not debounce: WhatsApp's page never stops changing, so a timer reset on every change never fired.
    xObserver = new MutationObserver(() => {
      if (!timer) timer = setTimeout(() => { timer = 0; scanX(false); }, 800);
    });
    xObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  // On load: free language check only; a foreign page gets the button.
  async function offer() {
    const found = collect();
    if (!found.length) return;
    const settings = (await chrome.storage.local.get('tr:settings'))['tr:settings'] || {};
    if ((settings.excludedSites || []).includes(location.hostname.toLowerCase())) return;
    const r = await detect(found.map((f) => f.text).join(' ').slice(0, 2000));
    const top = r?.languages?.[0]?.language;
    if (!r?.isReliable || !top || base(top) === base(settings.lang || fallbackLang())) return;
    offered = true;
    label();
  }

  async function run(force) {
    if (IS_FEED) return scanX(force);
    return force ? translate(true) : offer();
  }

  async function translate(force) {
    if (busy) return;
    const found = collect().filter((f) => !done.has(f.block));
    if (!found.length) {
      partial = false;
      return label();
    }
    busy = true;
    label(t('tr_translating'));
    const res = await send({
      type: 'tr:article', force: !!force, blocks: found.map((f) => f.text), inline: found.map((f) => f.tags.length > 0),
    });
    busy = false;
    if (res?.excluded || res?.error === 'locked') return label();
    (res?.items || []).forEach((item, i) => {
      const f = found[i];
      if (typeof item !== 'string' || !f.block.isConnected) return;
      const parts = parseMarked(item, f.tags.length);
      if (!parts) return; // markers lost or broken: leave the block as it was
      const orig = [...f.block.childNodes];
      const next = parts.map((p) => {
        if (!p.tag) return document.createTextNode(p.text);
        const el = f.tags[p.tag - 1].cloneNode(false);
        el.textContent = p.text;
        return el;
      });
      f.block.replaceChildren(...next);
      done.set(f.block, { orig, next });
    });
    showing = 'translated';
    partial = !res?.ok;
    if (!res?.ok) label(res?.error || t('tr_err_failed'));
    else label();
  }

  const onMessage = (message, sender, sendResponse) => {
    if (message?.type === 'tr:ping') sendResponse({ ok: true });
    else if (message?.type === 'tr:run') {
      run(!!message.force);
      sendResponse({ ok: true });
    } else if (message?.type === 'tr:off') window.__trArticle?.teardown();
  };
  chrome.runtime.onMessage.addListener(onMessage);

  // A fresh copy (re-injection) takes over from this one and restores the original text first.
  window.__trArticle = {
    teardown() {
      chrome.runtime.onMessage.removeListener(onMessage);
      if (onRedditClick) window.removeEventListener('click', onRedditClick, true);
      xObserver?.disconnect();
      for (const { wrap } of xPosts.values()) wrap.remove();
      for (const [block, v] of done) {
        if (v?.box) v.box.remove();
        else if (v && block.isConnected) block.replaceChildren(...v.orig);
      }
      done = new Map();
      btn?.remove();
      window.__trArticle = null;
    },
  };

  run(false);
})();
