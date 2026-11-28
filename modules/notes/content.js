// Sticky notes on websites. Registered by modules/notes/background.js while the module is on
// (and injected into open tabs when needed). Every note lives in one closed shadow root, so the
// site can neither style nor read them; note text is plain text in a <textarea>, never HTML.
// Universe palette and system fonts only: nothing is loaded into the site.
(() => {
  // A re-injected copy (module switched back on, extension updated) replaces the old one.
  try { window.__mcuNotes?.destroy(); } catch { /* the old copy's context is gone */ }
  for (const old of document.querySelectorAll('mcu-notes')) old.remove();

  const t = (key, ...subs) => chrome.i18n.getMessage(key, subs.map(String)) || key;
  const SAVE_DELAY = 600;
  const FONTS = {
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
  };
  const SIZES = { s: '12.5px', m: '14px', l: '16px' };
  const COLORS = [
    ['surya', 'Surya'], ['ion', 'Ion'], ['nova', 'Nova'], ['nebula', 'Nebula'],
    ['langit', 'Langit'], ['bulan', 'Bulan'], ['malam', 'Malam'],
  ];
  const MIN_W = 150;
  const MIN_H = 120;

  // Everything is built with the DOM API (no markup strings anywhere, so nothing a note holds can
  // ever become HTML) and styled with a constructed stylesheet (see below).
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function make(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children);
    return node;
  }
  const ICONS = {
    pin: [['path', { d: 'M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z' }]],
    more: [['circle', { cx: 12, cy: 12, r: 1 }], ['circle', { cx: 19, cy: 12, r: 1 }], ['circle', { cx: 5, cy: 12, r: 1 }]],
    copy: [['rect', { x: 8, y: 8, width: 14, height: 14, rx: 2 }], ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }]],
    trash: [['path', { d: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }]],
    note: [['path', { d: 'M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5z' }], ['path', { d: 'M15 3v4a2 2 0 0 0 2 2h4' }]],
  };
  function icon(name) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    for (const [tag, attrs] of ICONS[name]) {
      const part = document.createElementNS(SVG_NS, tag);
      for (const [key, value] of Object.entries(attrs)) part.setAttribute(key, value);
      svg.append(part);
    }
    return svg;
  }

  const host = document.createElement('mcu-notes');
  host.style.cssText = 'all: initial; position: absolute; top: 0; left: 0; width: 0; height: 0; display: block; z-index: 2147483646;';
  host.style.setProperty('--min-w', `${MIN_W}px`); // the sheets size the note from the same limits the code clamps to
  host.style.setProperty('--min-h', `${MIN_H}px`);
  const shadow = host.attachShadow({ mode: 'closed' });
  // The CSS lives in a file per style (registry ui/styles.js, normally loaded before this script, key "page/notes"). A constructed sheet
  // is not blocked by a strict page CSP, and a style change in storage swaps it while the page stays open.
  const sheet = new CSSStyleSheet();
  shadow.adoptedStyleSheets = [sheet];
  let sheetStyle = null;
  // Never blocks the UI: without the registry, or when a fetch fails, the Semesta sheet (or none) is used.
  async function useStyle(name) {
    if (!chrome.runtime?.id) return; // orphaned script after an extension reload
    const known = typeof MCU_STYLES === 'object' && MCU_STYLES;
    const style = known && Object.hasOwn(known, name) ? name : 'semesta';
    if (style === sheetStyle) return;
    sheetStyle = style;
    const path = known?.[style]?.sheets['page/notes'] ?? 'modules/notes/content.css';
    const css = await fetch(chrome.runtime.getURL(path)).then((r) => (r.ok ? r.text() : null)).catch(() => null);
    if (sheetStyle !== style) return;
    if (css === null) sheetStyle = null; // tried again at the next style change
    else sheet.replaceSync(css);
  }
  const styled = chrome.storage.local.get('core:appearance').then((got) => useStyle(got['core:appearance']?.style)).catch(() => {});
  const onStyle = (changes, area) => {
    try {
      if (area === 'local' && changes['core:appearance']) useStyle(changes['core:appearance'].newValue?.style).catch(() => {});
    } catch { /* context gone */ }
  };
  chrome.storage.onChanged.addListener(onStyle);
  const layer = make('div', { class: 'layer' });
  shadow.append(layer);

  // Keys typed into a note must not trigger the site's shortcuts.
  for (const type of ['keydown', 'keyup', 'keypress']) {
    shadow.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type === 'keydown' && e.key === 'Escape') {
        closeMenus();
        if (e.target.matches?.('textarea')) e.target.blur();
      }
    });
  }

  let alive = true;
  let pageUrl = null;
  const LOCKED_MESSAGE = t('nt_c_locked');
  let hidden = false;
  let icons = false;
  let topZ = 1;
  let defaultColor = 'surya';
  let motion = 'full';
  let lastPointer = null;
  const notes = new Map(); // id (or a temporary key) -> view

  const send = (type, payload = {}) => {
    if (!chrome.runtime?.id) {
      destroy();
      return Promise.resolve(null);
    }
    return chrome.runtime.sendMessage({ type, ...payload }).catch(() => null);
  };

  const dateFormat = new Intl.DateTimeFormat(chrome.i18n.getUILanguage(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fmtDate = (ts) => (ts ? dateFormat.format(new Date(ts)) : '');
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animated = () => motion !== 'minimal';

  function applySettings(settings, motionSetting) {
    host.style.setProperty('--font', FONTS[settings?.font] || FONTS.sans);
    host.style.setProperty('--size', SIZES[settings?.size] || SIZES.m);
    host.classList.toggle('no-date', settings?.showDate === false);
    defaultColor = settings?.color || 'surya';
    motion = motionSetting || (reducedMotion() ? 'minimal' : 'full');
    host.dataset.motion = motion;
  }

  function mount() {
    if (!host.isConnected) document.documentElement.append(host);
  }

  // ---------- one note ----------

  function createView(data) {
    const el = document.createElement('article');
    el.className = 'note';
    el.addEventListener('animationend', (e) => {
      if (e.target === el && e.animationName !== 'nt-out') el.classList.remove('enter', 'appear', 'flash');
    });
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', t('nt_c_label'));
    const button = (cls, attrs, ...children) => make('button', { class: cls, type: 'button', ...attrs }, ...children);
    el.append(
      make('header', { class: 'bar' },
        make('span', { class: 'orbit', 'aria-hidden': 'true' }),
        make('span', { class: 'date' }),
        button('b-pin', {}, icon('pin')),
        button('b-more', { 'aria-label': t('nt_c_menu'), 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon('more'))),
      make('textarea', { spellcheck: 'true', placeholder: t('nt_c_placeholder'), 'aria-label': t('nt_c_text_aria') }),
      make('span', { class: 'grip', title: t('nt_c_resize'), 'aria-hidden': 'true' }),
      button('orb', { 'aria-label': t('nt_c_open') }, icon('note')),
      make('div', { class: 'menu', role: 'menu', hidden: '' },
        make('p', { class: 'menu-label' }, t('nt_c_color')),
        make('div', { class: 'swatches', role: 'radiogroup', 'aria-label': t('nt_c_color_aria') },
          ...COLORS.map(([id, name]) => button(`swatch c-${id}`, { role: 'radio', 'data-color': id, 'aria-label': name, title: name }))),
        button('item i-pin', { role: 'menuitem' }, icon('pin'), make('span')),
        button('item i-copy', { role: 'menuitem' }, icon('copy'), make('span', {}, t('nt_copy_text'))),
        button('item i-delete danger', { role: 'menuitem' }, icon('trash'), make('span', {}, t('nt_delete_note')))));
    const view = {
      el,
      text: el.querySelector('textarea'),
      data: { ...data },
      saveTimer: null,
      creating: null, // promise of the first save, while the note has no id yet
    };
    view.text.value = data.text || '';
    paint(view);
    wire(view);
    return view;
  }

  // Toggles only the state classes, so a running entrance or flash animation is left alone.
  function paint(view) {
    const { el, data } = view;
    const color = data.color || defaultColor;
    for (const [id] of COLORS) el.classList.toggle(`c-${id}`, id === color);
    el.classList.toggle('pinned', !!data.pinned);
    el.classList.toggle('as-icon', icons && !view.opened);
    // A pinned note is fixed to the viewport, so a smaller window than when it was saved must not push it out of sight.
    el.style.left = `${data.pinned ? Math.min(data.x, Math.max(0, window.innerWidth - data.w)) : data.x}px`;
    el.style.top = `${data.pinned ? Math.min(data.y, Math.max(0, window.innerHeight - data.h)) : data.y}px`;
    el.style.width = `${data.w}px`;
    el.style.height = `${data.h}px`;
    el.style.zIndex = String(data.z || 1);
    el.querySelector('.date').textContent = fmtDate(data.updated || data.created);
    const pinLabel = data.pinned ? t('nt_c_unpin') : t('nt_c_pin');
    const pinButton = el.querySelector('.b-pin');
    pinButton.setAttribute('aria-label', pinLabel);
    pinButton.title = pinLabel;
    pinButton.setAttribute('aria-pressed', String(!!data.pinned));
    el.querySelector('.i-pin span').textContent = pinLabel;
    for (const s of el.querySelectorAll('.swatch')) s.setAttribute('aria-checked', String(s.dataset.color === color));
  }

  function toFront(view) {
    if ((view.data.z || 0) >= topZ) return false;
    view.data.z = ++topZ;
    view.el.style.zIndex = String(view.data.z);
    return true;
  }

  function payload(view) {
    const { id, x, y, w, h, z, color, pinned } = view.data;
    return { id, text: view.text.value, x, y, w, h, z, color, pinned };
  }

  async function save(view) {
    clearTimeout(view.saveTimer);
    view.saveTimer = null;
    if (view.removed) return;
    if (view.creating) await view.creating;
    if (view.removed) return;
    const result = await send('nt:save', { note: payload(view), url: pageUrl });
    if (!result?.ok) {
      if (result?.error) toast(result.error === 'locked' ? LOCKED_MESSAGE : result.error);
      return result;
    }
    if (typeof view.key === 'symbol') adopt(view, result.note); // first save was refused while locked
    view.data.updated = result.note.updated;
    view.el.querySelector('.date').textContent = fmtDate(result.note.updated);
    return result;
  }

  // A note created while locked keeps its temporary key until a save is accepted.
  function adopt(view, note) {
    notes.delete(view.key);
    view.key = note.id;
    view.data = { ...view.data, ...note, text: view.text.value };
    notes.set(view.key, view);
  }

  const saveSoon = (view) => {
    clearTimeout(view.saveTimer);
    view.saveTimer = setTimeout(() => save(view), SAVE_DELAY);
  };

  function closeMenus(except = null) {
    for (const v of notes.values()) {
      if (v === except) continue;
      v.el.querySelector('.menu').hidden = true;
      v.el.querySelector('.b-more').setAttribute('aria-expanded', 'false');
    }
  }

  function wire(view) {
    const { el, text } = view;
    const bar = el.querySelector('.bar');
    const menu = el.querySelector('.menu');
    const more = el.querySelector('.b-more');

    el.addEventListener('pointerdown', () => { if (toFront(view)) saveSoon(view); });
    text.addEventListener('input', () => saveSoon(view));
    text.addEventListener('blur', () => { if (view.saveTimer) save(view); });
    text.addEventListener('focus', () => closeMenus());

    // Drag by the bar (pinned notes move in viewport coordinates).
    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      const start = { px: e.clientX, py: e.clientY, x: view.data.x, y: view.data.y };
      let moved = false;
      const move = (ev) => {
        const dx = ev.clientX - start.px;
        const dy = ev.clientY - start.py;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
        if (!moved) { moved = true; el.classList.add('dragging'); closeMenus(); }
        view.data.x = Math.max(0, Math.round(start.x + dx));
        view.data.y = Math.max(0, Math.round(start.y + dy));
        el.style.left = `${view.data.x}px`;
        el.style.top = `${view.data.y}px`;
      };
      const up = () => {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
        bar.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        if (moved) save(view);
        else text.focus();
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });

    // Resize from the bottom-right corner.
    const grip = el.querySelector('.grip');
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      const start = { px: e.clientX, py: e.clientY, w: el.offsetWidth, h: el.offsetHeight };
      el.classList.add('resizing');
      const move = (ev) => {
        view.data.w = Math.max(MIN_W, Math.round(start.w + ev.clientX - start.px));
        view.data.h = Math.max(MIN_H, Math.round(start.h + ev.clientY - start.py));
        el.style.width = `${view.data.w}px`;
        el.style.height = `${view.data.h}px`;
      };
      const up = () => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        grip.removeEventListener('pointercancel', up);
        el.classList.remove('resizing');
        save(view);
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    });

    el.querySelector('.b-pin').addEventListener('click', () => togglePin(view));
    more.addEventListener('click', () => {
      const open = menu.hidden;
      closeMenus(view);
      menu.hidden = !open;
      more.setAttribute('aria-expanded', String(open));
      if (open) menu.querySelector('.swatch[aria-checked="true"]')?.focus();
    });
    menu.addEventListener('click', async (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.dataset.color) {
        view.data.color = button.dataset.color;
        paint(view);
        save(view);
        closeMenus();
        return;
      }
      closeMenus();
      if (button.classList.contains('i-pin')) togglePin(view);
      if (button.classList.contains('i-copy')) copyText(view);
      if (button.classList.contains('i-delete')) remove(view);
    });
    el.querySelector('.orb').addEventListener('click', () => {
      view.opened = true;
      paint(view);
      toFront(view);
      text.focus();
    });
  }

  function togglePin(view) {
    const pinned = !view.data.pinned;
    // Keep the note where it is on screen: switch between page and viewport coordinates.
    const sx = pinned ? -window.scrollX : window.scrollX;
    const sy = pinned ? -window.scrollY : window.scrollY;
    view.data.x = Math.max(0, Math.round(view.data.x + sx));
    view.data.y = Math.max(0, Math.round(view.data.y + sy));
    view.data.pinned = pinned;
    paint(view);
    save(view);
  }

  async function copyText(view) {
    const value = view.text.value;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      view.text.focus();
      view.text.select();
      document.execCommand('copy');
    }
    toast(t('nt_copied'));
  }

  function dropView(view, { animate = animated() } = {}) {
    view.removed = true;
    clearTimeout(view.saveTimer);
    notes.delete(view.key);
    if (!animate) return view.el.remove();
    view.el.classList.add('leaving');
    setTimeout(() => view.el.remove(), 440);
  }

  async function remove(view) {
    if (view.creating) await view.creating;
    const snapshot = payload(view);
    dropView(view);
    if (!snapshot.id) return;
    await send('nt:delete', { id: snapshot.id });
    toast(t('nt_deleted'), {
      action: t('nt_undo'),
      onAction: async () => {
        const result = await send('nt:save', { note: snapshot });
        if (result?.ok) addView(result.note, { entrance: 'enter' });
      },
    });
  }

  function addView(data, { key = data.id, entrance = 'appear' } = {}) {
    const view = createView(data);
    view.key = key;
    view.el.classList.add(entrance);
    notes.set(view.key, view);
    topZ = Math.max(topZ, data.z || 1);
    layer.append(view.el);
    mount();
    return view;
  }

  // ---------- page actions ----------

  function placeNew(at) {
    const w = 220;
    const h = 200;
    const docW = Math.max(document.documentElement.scrollWidth, window.innerWidth);
    let x;
    let y;
    if (at === 'pointer' && lastPointer) {
      x = lastPointer.x;
      y = lastPointer.y;
    } else {
      x = window.scrollX + (window.innerWidth - w) / 2;
      y = window.scrollY + Math.max(24, (window.innerHeight - h) / 2 - 40);
      // Cascade new notes so they do not hide one another.
      while ([...notes.values()].some((v) => !v.data.pinned && Math.abs(v.data.x - x) < 8 && Math.abs(v.data.y - y) < 8)) {
        x += 26;
        y += 26;
      }
    }
    x = Math.min(Math.max(0, x), Math.max(0, docW - w - 8));
    return { x: Math.round(x), y: Math.round(Math.max(0, y)), w, h };
  }

  function createNote({ at = 'center', text = '' } = {}) {
    if (hidden) setHidden(false);
    const pos = placeNew(at);
    const data = { ...pos, text: String(text || '').slice(0, 20000), z: ++topZ, color: defaultColor, pinned: false, created: Date.now() };
    const view = addView(data, { key: Symbol('new'), entrance: 'enter' });
    view.opened = true;
    paint(view);
    view.text.focus({ preventScroll: true });
    view.creating = send('nt:save', { note: payload(view) }).then((result) => {
      view.creating = null;
      if (!result?.ok) {
        if (result?.error === 'locked') { toast(LOCKED_MESSAGE); return; } // keep the typed text
        dropView(view);
        toast(result?.error || t('nt_c_save_fail'));
        return;
      }
      adopt(view, result.note);
      view.el.querySelector('.date').textContent = fmtDate(result.note.updated);
      // Typed while the first save was on its way.
      if (view.text.value !== result.note.text) saveSoon(view);
    });
    return view;
  }

  function setHidden(value) {
    hidden = value;
    host.style.display = hidden ? 'none' : 'block';
  }

  function setIcons(value) {
    icons = value;
    for (const view of notes.values()) {
      view.opened = false;
      paint(view);
    }
  }

  function focusNote(id) {
    const view = notes.get(id);
    if (!view) return false;
    if (hidden) setHidden(false);
    view.opened = true;
    paint(view);
    toFront(view);
    if (!view.data.pinned) view.el.scrollIntoView({ behavior: animated() ? 'smooth' : 'auto', block: 'center', inline: 'nearest' });
    view.el.classList.remove('enter', 'appear', 'flash');
    void view.el.offsetWidth;
    view.el.classList.add('flash');
    setTimeout(() => view.text.focus({ preventScroll: true }), animated() ? 400 : 0);
    return true;
  }

  let toastTimer = null;
  function toast(message, { action, onAction } = {}) {
    shadow.querySelector('.toast')?.remove();
    clearTimeout(toastTimer);
    const box = document.createElement('div');
    box.className = 'toast';
    box.setAttribute('role', 'status');
    const label = document.createElement('span');
    label.textContent = message;
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = !action;
    button.textContent = action || '';
    button.addEventListener('click', () => {
      box.remove();
      onAction?.();
    }, { once: true });
    box.append(label, button);
    shadow.append(box);
    mount();
    toastTimer = setTimeout(() => box.remove(), action ? 6000 : 2600);
  }

  // Draws the stored notes; a note being typed in keeps what is on screen.
  async function load({ fresh = false } = {}) {
    const [result] = await Promise.all([send('nt:load'), styled]);
    if (!alive) return;
    if (!result?.ok || !result.enabled) {
      for (const view of [...notes.values()]) dropView(view, { animate: false });
      return;
    }
    applySettings(result.settings, result.motion);
    if (fresh || result.url !== pageUrl) {
      // Typing not yet saved belongs to the old page: save it there before the views go.
      for (const view of notes.values()) if (view.saveTimer) save(view);
      for (const view of [...notes.values()]) dropView(view, { animate: false });
      pageUrl = result.url;
    }
    const incoming = new Map(result.notes.map((n) => [n.id, n]));
    for (const view of [...notes.values()]) {
      if (typeof view.key === 'symbol') continue;
      if (!incoming.has(view.key)) dropView(view);
    }
    for (const data of result.notes) {
      topZ = Math.max(topZ, data.z || 1);
      const view = notes.get(data.id);
      if (!view) {
        addView(data);
        continue;
      }
      if (shadow.activeElement === view.text || view.saveTimer || view.el.classList.contains('dragging')) continue;
      view.data = { ...data };
      if (view.text.value !== data.text) view.text.value = data.text;
      paint(view);
    }
  }

  // ---------- wiring ----------

  const onContextMenu = (e) => { lastPointer = { x: e.pageX, y: e.pageY }; };
  const onPointerDown = (e) => { if (!e.composedPath().includes(host)) closeMenus(); };
  const onResize = () => { for (const view of notes.values()) if (view.data.pinned) paint(view); };
  window.addEventListener('resize', onResize);
  const onPageHide = () => {
    for (const view of notes.values()) if (view.saveTimer) save(view);
  };
  document.addEventListener('contextmenu', onContextMenu, true);
  document.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('pagehide', onPageHide);

  let ready = Promise.resolve(); // the latest load; a note to focus may still be on its way
  const onMessage = (message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id || typeof message?.type !== 'string') return false;
    const reply = (value) => { sendResponse(value); return false; };
    switch (message.type) {
      case 'nt:ping': return reply({ ok: true });
      case 'nt:state': return reply({ ok: true, hidden, icons });
      case 'nt:new': createNote(message); return reply({ ok: true });
      case 'nt:toggleHidden': setHidden(!hidden); return reply({ ok: true, hidden });
      case 'nt:toggleIcons': if (hidden) setHidden(false); setIcons(!icons); return reply({ ok: true, icons });
      case 'nt:focus':
        ready.then(() => sendResponse({ ok: focusNote(message.id) }));
        return true;
      case 'nt:refresh': ready = load(); return reply({ ok: true });
      case 'nt:urlChanged': ready = load({ fresh: true }); return reply({ ok: true });
      case 'nt:off': destroy(); return reply({ ok: true });
      default: return false;
    }
  };
  chrome.runtime.onMessage.addListener(onMessage);

  function destroy() {
    if (!alive) return;
    alive = false;
    for (const view of notes.values()) clearTimeout(view.saveTimer);
    notes.clear();
    host.remove();
    document.removeEventListener('contextmenu', onContextMenu, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('resize', onResize);
    try { chrome.runtime.onMessage.removeListener(onMessage); chrome.storage.onChanged.removeListener(onStyle); } catch { /* context gone */ }
    if (window.__mcuNotes?.shadow === shadow) delete window.__mcuNotes;
  }

  // Visible to this extension's isolated world only (used by the E2E tests), never to the site.
  window.__mcuNotes = { destroy, shadow };
  ready = load();
})();
