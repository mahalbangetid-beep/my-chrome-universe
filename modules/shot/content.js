// Screenshot on websites. Injected by modules/shot/background.js when a screenshot starts (right-click
// "Screenshot…", Alt+Shift+P, popup). Everything lives in one closed shadow root, hidden before every
// capture so it never shows in the image. Built with the DOM API only; system fonts, nothing loaded
// into the site except the extension's own draw.js/store.js (web-accessible modules).
(() => {
  try { window.__mcuShot?.destroy(); } catch { /* old copy's context is gone */ }
  for (const old of document.querySelectorAll('mcu-shot')) old.remove();

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const t = (k, ...s) => chrome.i18n.getMessage(k, s.map(String)) || k;
  // Fills the {1}, {2} of a sentence with elements (<kbd> keys) without cutting the sentence into pieces.
  const withKeys = (key, ...keys) => t(key, ...keys.map((_, i) => `\u0001${i}\u0001`)).split('\u0001').map((p, i) => (i % 2 ? make('kbd', {}, keys[Number(p)]) : p));
  const send = (message) => chrome.runtime.sendMessage(message).catch((err) => ({ ok: false, error: String(err?.message || err) }));
  const frames = (n = 2) => new Promise((r) => { const step = (k) => (k ? requestAnimationFrame(() => step(k - 1)) : r()); step(n); });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let lib = null; // { draw, store } loaded on first use
  const load = async () => (lib ||= {
    draw: await import(chrome.runtime.getURL('modules/shot/draw.js')),
    store: await import(chrome.runtime.getURL('modules/shot/store.js')),
  });

  function make(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v === true ? '' : v);
    n.append(...kids);
    return n;
  }
  // Icons: [[tag, attrs], ...] in a 24×24 stroke box.
  function icon(parts) {
    const s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    for (const [tag, attrs] of parts) {
      const e = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      s.append(e);
    }
    return s;
  }
  const P = (d, extra = {}) => ['path', { d, ...extra }];
  const dots = [7, 12, 17].flatMap((y) => [7, 12, 17].map((x) => ['circle', { cx: x, cy: y, r: 1.5 }]));
  const ICON = {
    area: [['rect', { class: 'dash', x: 4, y: 5, width: 16, height: 13, rx: 2 }], P('M4 9V5h4M20 9V5h-4M4 14v4h4M20 14v4h-4')],
    visible: [['rect', { x: 3, y: 4, width: 18, height: 14, rx: 2 }], P('M3 8h18M8 21h8M12 18v3')],
    full: [['rect', { x: 6, y: 2, width: 12, height: 20, rx: 2 }], P('M9 7h6M9 11h6M9 15h4', { class: 'scroll' })],
    pen: [P('M12 20h9M16.4 3.6a2 2 0 0 1 3 3L7 19l-4 1 1-4z')],
    arrow: [P('M5 19 19 5M9 5h10v10')],
    box: [['rect', { x: 4, y: 5, width: 16, height: 14, rx: 2 }]],
    text: [P('M5 6V4h14v2M12 4v16M9 20h6')],
    mark: [P('m9 11-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4')],
    blur: dots,
    undo: [P('M9 14 4 9l5-5'), P('M4 9h10.5a5.5 5.5 0 0 1 0 11H11')],
    editor: [P('M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6')],
    download: [P('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3')],
    copy: [['rect', { x: 8, y: 8, width: 13, height: 13, rx: 2 }], P('M4 16V4a2 2 0 0 1 2-2h10')],
    check: [P('M5 12l5 5L20 7', { class: 'chk' })],
    close: [P('M18 6 6 18M6 6l12 12')],
  };

  const host = make('mcu-shot');
  const root = host.attachShadow({ mode: 'closed' });
  // The CSS lives in a file per style (registry ui/styles.js, normally loaded before this script, key "page/shot"). A style change in
  // storage swaps the sheet while the UI is open.
  const sheet = new CSSStyleSheet();
  root.adoptedStyleSheets = [sheet];
  let sheetStyle = null;
  // Never blocks the UI: without the registry, or when a fetch fails, the Semesta sheet (or none) is used.
  async function useStyle(name) {
    if (!chrome.runtime?.id) return; // orphaned after an extension reload: getURL/fetch would be invalid
    const known = typeof MCU_STYLES === 'object' && MCU_STYLES;
    const style = known && Object.hasOwn(known, name) ? name : 'semesta';
    if (style === sheetStyle) return;
    sheetStyle = style;
    const path = known?.[style]?.sheets['page/shot'] ?? 'modules/shot/content.css';
    const css = await fetch(chrome.runtime.getURL(path)).then((r) => (r.ok ? r.text() : null)).catch(() => null);
    if (sheetStyle !== style) return;
    if (css === null) sheetStyle = null; // tried again at the next style change
    else sheet.replaceSync(css);
  }
  const styled = chrome.storage.local.get('core:appearance').then((got) => useStyle(got['core:appearance']?.style)).catch(() => {});
  const onStyle = (changes, area) => {
    try { if (area === 'local' && changes['core:appearance']) useStyle(changes['core:appearance'].newValue?.style).catch(() => {}); } catch { /* orphaned */ }
  };
  chrome.storage.onChanged.addListener(onStyle);
  document.documentElement.append(host);
  chrome.storage.local.get('core:appearance').then((got) => {
    const motion = got['core:appearance']?.motion;
    if (motion === 'minimal' || matchMedia('(prefers-reduced-motion: reduce)').matches) host.dataset.motion = 'minimal';
  }, () => {});

  let view = null; // the current layer root inside the shadow
  let keyHandler = null;
  let fullCancel = null; // set during a full-page capture

  function clear() {
    view?.remove();
    view = null;
    keyHandler = null;
  }

  function ripple(btn, e) {
    const r = btn.getBoundingClientRect();
    const d = Math.max(r.width, r.height);
    const dot = make('span', { class: 'ripple' });
    dot.style.cssText = `width:${d}px;height:${d}px;left:${(e.clientX || r.left + r.width / 2) - r.left - d / 2}px;top:${(e.clientY || r.top + r.height / 2) - r.top - d / 2}px`;
    btn.append(dot);
    setTimeout(() => dot.remove(), 600);
  }

  const flash = () => { const f = make('div', { class: 'flash' }); root.append(f); setTimeout(() => f.remove(), 600); };

  let toastTimer = 0;
  function toast(text, warn = false) {
    let t = root.querySelector('.toast');
    if (!t) { t = make('div', { class: 'toast', role: 'status' }, make('b'), make('span')); root.append(t); }
    t.classList.toggle('warn', warn);
    t.firstChild.textContent = warn ? '!' : '✓';
    t.lastChild.textContent = text;
    requestAnimationFrame(() => t.classList.add('on'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
  }

  // Hides our UI, waits until the page has repainted without it, then asks the worker to capture.
  async function hiddenCall(message) {
    host.style.display = 'none';
    await frames(2);
    const res = await send(message);
    host.style.display = '';
    return res;
  }

  // ---------- mode chooser ----------
  const MODES = [
    ['area', t('sh_mode_area'), t('sh_mode_area_sub')],
    ['visible', t('sh_mode_visible'), t('sh_mode_visible_sub')],
    ['full', t('sh_mode_full'), t('sh_mode_full_sub')],
  ];

  function chooser() {
    clear();
    const cards = MODES.map(([id, title, sub], i) => {
      const b = make('button', { class: `m ${id}`, type: 'button', 'aria-label': `${title}. ${sub}` },
        make('div', { class: 'ic' }, icon(ICON[id])), make('b', {}, title), make('span', {}, sub), make('kbd', {}, String(i + 1)));
      b.addEventListener('click', (e) => { ripple(b, e); setTimeout(() => go(id), 180); });
      return b;
    });
    const box = make('div', { class: 'chooser', role: 'dialog', 'aria-label': t('sh_chooser_title') },
      make('h2', {}, t('sh_chooser_title')), make('div', { class: 'modes' }, ...cards),
      make('div', { class: 'foot' }, ...withKeys('sh_chooser_foot', 'Esc', 'Alt+Shift+P')));
    view = make('div', { class: 'layer scrim' }, box);
    view.addEventListener('click', (e) => { if (e.target === view) clear(); });
    root.append(view);
    requestAnimationFrame(() => { view?.classList.add('on'); cards[0].focus({ preventScroll: true }); });
    keyHandler = (e) => {
      if (['1', '2', '3'].includes(e.key)) return go(MODES[Number(e.key) - 1][0]), true;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const i = cards.indexOf(root.activeElement);
        cards[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3].focus();
        return true;
      }
      return false;
    };
  }

  function go(mode) {
    if (mode === 'area') return selectArea();
    clear();
    if (mode === 'visible') return hiddenCall({ type: 'sh:visible' }).then((r) => { if (!r?.ok) toast(r?.error === 'locked' ? t('sh_locked') : r?.error || t('sh_err_failed'), true); });
    return fullPage();
  }

  // ---------- select area ----------
  function selectArea() {
    clear();
    const hint = make('div', { class: 'hint' }, ...withKeys('sh_hint_select', 'Esc'));
    const sel = make('div', { class: 'sel', hidden: true }, make('div', { class: 'size' }));
    for (const [l, t] of [['-6px', '-6px'], ['calc(100% - 4px)', '-6px'], ['-6px', 'calc(100% - 4px)'], ['calc(100% - 4px)', 'calc(100% - 4px)']]) {
      const k = make('i'); k.style.left = l; k.style.top = t; sel.append(k);
    }
    view = make('div', { class: 'layer select dim' }, hint, sel);
    root.append(view);
    let start = null;
    let rect = null;
    view.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY };
      view.classList.remove('dim');
      hint.hidden = true;
      sel.hidden = false;
      view.setPointerCapture(e.pointerId);
    });
    view.addEventListener('pointermove', (e) => {
      if (!start) return;
      const x = Math.max(0, Math.min(e.clientX, innerWidth));
      const y = Math.max(0, Math.min(e.clientY, innerHeight));
      rect = { x: Math.min(x, start.x), y: Math.min(y, start.y), w: Math.abs(x - start.x), h: Math.abs(y - start.y) };
      Object.assign(sel.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
      sel.firstChild.textContent = `${Math.round(rect.w * devicePixelRatio)} × ${Math.round(rect.h * devicePixelRatio)}`;
    });
    view.addEventListener('pointerup', () => {
      if (!start) return;
      start = null;
      if (!rect || rect.w < 12 || rect.h < 12) {
        sel.hidden = true; hint.hidden = false; view.classList.add('dim'); rect = null;
        return;
      }
      captureArea(rect);
    });
  }

  async function captureArea(rect) {
    const [{ draw, store }, res] = await Promise.all([load(), hiddenCall({ type: 'sh:capture' })]);
    if (!res?.ok) { clear(); return toast(res?.error === 'locked' ? t('sh_locked') : res?.error || t('sh_err_failed'), true); }
    const img = new Image();
    img.src = res.dataUrl;
    await img.decode();
    const dpr = img.width / innerWidth;
    const c = store.cropRect(rect, dpr, img.width, img.height);
    if (!c.sw || !c.sh) return clear();
    const base = make('canvas', { width: c.sw, height: c.sh });
    base.getContext('2d').drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, c.sw, c.sh);
    flash();
    editArea(rect, base, draw, store);
  }

  // ---------- editing the area in place ----------
  const TOOLS = [['pen', t('sh_tool_pen')], ['arrow', t('sh_tool_arrow')], ['box', t('sh_tool_box')], ['text', t('sh_tool_text')], ['mark', t('sh_tool_mark')], ['blur', t('sh_tool_blur')]];

  function editArea(rect, base, draw, store) {
    clear();
    const shapes = [];
    let tool = 'pen';
    let color = store.SHOT_COLORS[0];
    let live = null;
    let moving = null; // { shape, x, y } while a text label is dragged
    const textAt = (x, y) => [...shapes].reverse().find((s) => s.type === 'text' && store.hitTest(s, x, y, 4 * scale));
    const canvas = make('canvas', { width: base.width, height: base.height, 'aria-label': t('sh_aria_result') });
    const ctx = canvas.getContext('2d');
    const work = make('div', { class: 'work' }, canvas);
    Object.assign(work.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
    const scale = base.width / rect.w;
    const paint = () => draw.render(ctx, base, live ? [...shapes, live] : shapes);
    paint();
    const at = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * scale, (e.clientY - r.top) * scale]; };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const [x, y] = at(e);
      // Without preventDefault the click's default focus change blurs the new text box at once.
      if (tool === 'text') {
        e.preventDefault();
        // On an existing label: drag it. Elsewhere: a new label.
        const hit = textAt(x, y);
        if (!hit) return askText(x, y, e);
        moving = { shape: hit, x, y };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
      live = tool === 'pen' || tool === 'mark'
        ? { type: tool, color, width: 4 * scale, points: [[x, y]] }
        : { type: tool, color, width: 4 * scale, x, y, w: 0, h: 0 };
      canvas.setPointerCapture(e.pointerId);
      paint();
    });
    canvas.addEventListener('pointermove', (e) => {
      const [mx, my] = at(e);
      if (moving) {
        moving.shape.x += mx - moving.x;
        moving.shape.y += my - moving.y;
        moving.x = mx;
        moving.y = my;
        return paint();
      }
      if (tool === 'text') canvas.style.cursor = textAt(mx, my) ? 'move' : 'text';
      if (!live) return;
      const [x, y] = at(e);
      if (live.points) live.points.push([x, y]);
      else { live.w = x - live.x; live.h = y - live.y; }
      paint();
    });
    canvas.addEventListener('pointerup', () => {
      moving = null;
      if (!live) return;
      const done = store.cleanShapes([live])[0];
      if (done && (done.points || Math.abs(done.w) > 3 || Math.abs(done.h) > 3)) shapes.push(done);
      live = null;
      paint();
    });

    function askText(x, y, e) {
      const r = work.getBoundingClientRect();
      const input = make('input', { type: 'text', 'aria-label': t('sh_tool_text'), maxlength: '500' });
      Object.assign(input.style, { left: `${e.clientX - r.left}px`, top: `${e.clientY - r.top - 14}px` });
      work.append(input);
      requestAnimationFrame(() => input.focus());
      const finish = (keep) => {
        input.removeEventListener('blur', onBlur); // input.remove() may fire blur synchronously
        const text = input.value.trim();
        input.remove();
        if (keep && text) {
          const s = store.cleanShapes([{ type: 'text', color, width: 2, x, y, text, size: Math.round(18 * scale) }])[0];
          if (s) shapes.push(s);
          paint();
        }
      };
      input.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') finish(true); if (ev.key === 'Escape') finish(false); });
      const onBlur = () => finish(true);
      input.addEventListener('blur', onBlur);
    }

    // ---- dock ----
    const toolBtns = TOOLS.map(([id, label]) => {
      const b = make('button', { class: 'tool', type: 'button', 'aria-label': label, 'aria-pressed': String(id === tool) }, icon(ICON[id]), make('span', { class: 'tip' }, label));
      b.addEventListener('click', () => { tool = id; canvas.style.cursor = ''; for (const x of toolBtns) x.setAttribute('aria-pressed', String(x === b)); });
      return b;
    });
    const swatches = store.SHOT_COLORS.slice(0, 4).map((c, i) => {
      const b = make('button', { class: 'sw', type: 'button', 'aria-label': [t('sh_color_red'), t('sh_color_yellow'), t('sh_color_green'), t('sh_color_blue')][i], 'aria-pressed': String(i === 0) });
      b.style.setProperty('--c', c);
      b.addEventListener('click', () => { color = c; for (const x of swatches) x.setAttribute('aria-pressed', String(x === b)); });
      return b;
    });
    const undo = make('button', { class: 'tool', type: 'button', 'aria-label': t('sh_undo') }, icon(ICON.undo), make('span', { class: 'tip' }, t('sh_undo_tip')));
    undo.addEventListener('click', () => { shapes.pop(); paint(); });
    const toEditor = make('button', { class: 'act ed', type: 'button' }, icon(ICON.editor), t('sh_open_editor'));
    const dl = make('button', { class: 'act dl', type: 'button' }, icon(ICON.download), t('sh_download'));
    const cpLabel = make('span', {}, t('sh_copy'));
    const cp = make('button', { class: 'act cp', type: 'button' }, icon(ICON.copy), cpLabel);
    const close = make('button', { class: 'tool', type: 'button', 'aria-label': t('sh_close') }, icon(ICON.close), make('span', { class: 'tip' }, t('sh_close_tip')));
    close.addEventListener('click', clear);
    const dock = make('div', { class: 'dock', role: 'toolbar', 'aria-label': t('sh_dock_label') },
      ...toolBtns, make('span', { class: 'sep' }), ...swatches, make('span', { class: 'sep' }), undo, make('span', { class: 'sep' }), toEditor, dl, cp, close);

    const exportPng = () => draw.exportBlob(base, shapes, null, 'png');
    cp.addEventListener('click', async (e) => {
      ripple(cp, e);
      try {
        const blob = await exportPng();
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        cp.classList.add('done');
        cp.firstChild.replaceWith(icon(ICON.check));
        cpLabel.textContent = t('sh_copied');
        toast(t('sh_copy_done'));
        setTimeout(clear, 650); // owner's call: copying finishes the screenshot
      } catch {
        toast(t('sh_copy_blocked'), true);
        toEditor.classList.remove('pulse');
        void toEditor.offsetWidth;
        toEditor.classList.add('pulse');
      }
    });
    dl.addEventListener('click', async (e) => {
      ripple(dl, e);
      const fmt = store.cleanSettings((await chrome.storage.local.get(store.SETTINGS_KEY))[store.SETTINGS_KEY]).format;
      const blob = await draw.exportBlob(base, shapes, null, fmt);
      const saved = await draw.saveBlob(blob, store.fileName(location.hostname, new Date(), fmt), fmt);
      if (saved) toast(t('sh_saved', saved));
    });
    toEditor.addEventListener('click', async (e) => {
      ripple(toEditor, e);
      const r = await send({ type: 'sh:openEditor', dataUrl: base.toDataURL('image/png'), shapes });
      if (r?.ok) clear();
      else toast(r?.error || t('sh_err_editor'), true);
    });

    view = make('div', { class: 'layer' }, work, dock);
    view.style.pointerEvents = 'none';
    root.append(view);
    // Below the area, or above it when there is no room; always inside the viewport.
    const dw = dock.offsetWidth;
    const dh = dock.offsetHeight;
    let top = rect.y + rect.h + 12;
    if (top + dh > innerHeight - 8) top = rect.y - dh - 12;
    if (top < 8) top = Math.min(innerHeight - dh - 8, rect.y + 8);
    Object.assign(dock.style, { left: `${Math.max(8, Math.min(rect.x + rect.w / 2 - dw / 2, innerWidth - dw - 8))}px`, top: `${top}px` });

    keyHandler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return undo.click(), true;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') return cp.click(), true;
      return false;
    };
  }

  // ---------- full page ----------
  let saved = null; // { scrollY, hidden: [[el, visibility]] } during a full-page capture

  async function fullPage() {
    fullCancel = false;
    // The UI is hidden for the whole run (it would show in every strip), so say how to stop first.
    toast(t('sh_full_wait'));
    await sleep(1200);
    if (fullCancel) { fullCancel = null; return toast(t('sh_full_canceled'), true); }
    root.querySelector('.toast')?.classList.remove('on');
    host.style.display = 'none';
    const r = await send({ type: 'sh:fullStart' });
    host.style.display = '';
    fullCancel = null;
    if (r?.cancelled) toast(t('sh_full_canceled'), true);
    else if (!r?.ok) toast(r?.error === 'locked' ? t('sh_locked') : r?.error || t('sh_err_failed'), true);
  }
  // Instant even on pages with scroll-behavior: smooth, so a frame is never caught mid-scroll.
  const jump = (x, y) => scrollTo({ left: x, top: y, behavior: 'instant' });

  function hideFixed() {
    for (const el of document.querySelectorAll('body *')) {
      const pos = getComputedStyle(el).position;
      if ((pos === 'fixed' || pos === 'sticky') && el.getClientRects().length && !saved.hidden.some(([x]) => x === el)) {
        saved.hidden.push([el, el.style.visibility]);
        el.style.visibility = 'hidden';
      }
    }
  }

  function restore() {
    if (!saved) return;
    for (const [el, v] of saved.hidden) el.style.visibility = v;
    jump(saved.scrollX, saved.scrollY);
    saved = null;
  }

  // ---------- wiring ----------
  const onKey = (e) => {
    if (fullCancel === false && e.key === 'Escape') { fullCancel = true; e.preventDefault(); e.stopPropagation(); return; }
    if (!view) return;
    if (root.activeElement?.tagName === 'INPUT') return; // typing a label: its own keys (Esc = drop the label only)
    if (e.key === 'Escape') { clear(); e.preventDefault(); e.stopPropagation(); return; }
    if (keyHandler?.(e)) { e.preventDefault(); e.stopPropagation(); }
  };
  window.addEventListener('keydown', onKey, true);

  const onMessage = (message, sender, sendResponse) => {
    switch (message?.type) {
      case 'sh:ping': sendResponse({ ok: true }); return false;
      case 'sh:start':
        styled.then(() => { if (message.mode) go(message.mode); else chooser(); }); // never drawn before its sheet is in
        sendResponse({ ok: true });
        return false;
      case 'sh:measure':
        saved = { scrollX, scrollY, hidden: [] };
        sendResponse({ ok: true, pageH: document.scrollingElement?.scrollHeight || innerHeight, viewH: innerHeight, viewW: innerWidth, dpr: devicePixelRatio, scrollY });
        return false;
      case 'sh:scrollTo':
        (async () => {
          jump(saved?.scrollX ?? scrollX, Number(message.y) || 0);
          if (message.hideFixed && saved) hideFixed();
          await frames(2);
          await sleep(120);
          sendResponse({ ok: true, y: scrollY, cancelled: fullCancel === true });
        })();
        return true;
      case 'sh:cancelled': sendResponse({ ok: true, cancelled: fullCancel === true }); return false;
      case 'sh:restore': restore(); sendResponse({ ok: true }); return false;
      case 'sh:toast': toast(String(message.text || ''), true); sendResponse({ ok: true }); return false;
      default: return false;
    }
  };
  chrome.runtime.onMessage.addListener(onMessage);

  window.__mcuShot = {
    destroy() {
      restore();
      window.removeEventListener('keydown', onKey, true);
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.storage.onChanged.removeListener(onStyle);
      host.remove();
      window.__mcuShot = null;
    },
  };
})();
