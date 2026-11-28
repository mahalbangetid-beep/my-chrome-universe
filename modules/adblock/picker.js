// "Block element" picker, injected on demand with chrome.scripting.executeScript.
// Hover to highlight, click to select, adjust how broad the selector is, then
// save it as a "domain##selector" filter.
(() => {
  if (window.__abPicker) return;
  const t = (key, ...subs) => chrome.i18n.getMessage(key, subs.map(String)) || key;
  window.__abPicker = true;

  const host = document.createElement('ab-picker');
  host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';
  const shadow = host.attachShadow({ mode: 'closed' });
  // The CSS lives in a file per style (registry ui/styles.js, normally loaded before this script, key "page/picker"). A constructed
  // sheet is not blocked by a strict page CSP, and a style change in storage swaps it while the picker is open.
  // Geometry is fixed: the E2E test clicks by coordinates.
  const sheet = new CSSStyleSheet();
  shadow.adoptedStyleSheets = [sheet];
  let sheetStyle = null;
  // Never blocks the UI: without the registry, or when a fetch fails, the Semesta sheet (or none) is used.
  async function useStyle(name) {
    if (!chrome.runtime?.id) return; // orphaned after an extension reload
    const known = typeof MCU_STYLES === 'object' && MCU_STYLES;
    const style = known && Object.hasOwn(known, name) ? name : 'semesta';
    if (style === sheetStyle) return;
    sheetStyle = style;
    const path = known?.[style]?.sheets['page/picker'] ?? 'modules/adblock/picker.css';
    const css = await fetch(chrome.runtime.getURL(path)).then((r) => (r.ok ? r.text() : null)).catch(() => null);
    if (sheetStyle !== style) return;
    if (css === null) sheetStyle = null; // tried again at the next style change
    else sheet.replaceSync(css);
  }
  const styled = chrome.storage.local.get('core:appearance').then((got) => useStyle(got['core:appearance']?.style)).catch(() => {});
  const onStyle = (changes, area) => {
    try { if (area === 'local' && changes['core:appearance']) useStyle(changes['core:appearance'].newValue?.style).catch(() => {}); } catch { /* context gone */ }
  };
  chrome.storage.onChanged.addListener(onStyle);
  shadow.innerHTML = `
    <div class="panel">
      <h1><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="7.5" fill="#FFB547"/><ellipse cx="20" cy="20" rx="17" ry="6.5" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.6" transform="rotate(-24 20 20)"/><circle cx="35.2" cy="13.4" r="2.8" fill="#5EEAD4"/></svg>${t('ab_pk_title')}</h1>
      <p class="hint">${t('ab_pk_hint')}</p>
      <div class="editor" hidden>
        <label>${t('ab_pk_scope')} <input type="range" class="depth" min="0" max="0" value="0"></label>
        <input type="text" class="selector" spellcheck="false" aria-label="${t('ab_pk_selector_aria')}">
        <div class="count"></div>
      </div>
      <div class="row">
        <button class="cancel">${t('ab_pk_cancel')}</button>
        <button class="preview-btn" disabled>${t('ab_pk_preview')}</button>
        <button class="primary block" disabled>${t('ab_pk_block')}</button>
      </div>
    </div>`;
  const box = document.createElement('div');
  box.className = 'box';
  shadow.append(box);
  styled.then(() => document.documentElement.append(host)); // shown once styled, never as bare markup

  const $ = (sel) => shadow.querySelector(sel);
  const panel = $('.panel');
  const input = $('.selector');
  const depth = $('.depth');
  const count = $('.count');

  let picking = true;
  let chain = []; // selected element followed by its ancestors
  let previewStyle = null;

  function highlight(el, preview = false) {
    if (!el) {
      box.style.display = 'none';
      return;
    }
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { display: 'block', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    box.classList.toggle('preview', preview);
  }

  function elementAt(x, y) {
    host.style.display = 'none';
    const el = document.elementFromPoint(x, y);
    host.style.display = '';
    return el && el !== document.documentElement && el !== document.body ? el : null;
  }

  // Stable-looking class names only: skip ones that look generated (long hex/digit runs).
  function usefulClasses(el) {
    return [...el.classList].filter((c) => c.length < 40 && !/\d{4,}|[a-f0-9]{8,}/i.test(c)).slice(0, 3);
  }

  function partFor(el) {
    if (el.id && !/\d{4,}/.test(el.id)) return `#${CSS.escape(el.id)}`;
    let part = el.localName;
    for (const attr of ['src', 'href']) {
      const value = el.getAttribute(attr);
      if (value && value.length < 200 && (el.localName === 'iframe' || el.localName === 'img' || el.localName === 'a')) {
        return `${part}[${attr}="${value.replace(/"/g, '\\"')}"]`;
      }
    }
    const classes = usefulClasses(el);
    if (classes.length) part += classes.map((c) => `.${CSS.escape(c)}`).join('');
    return part;
  }

  // Builds a selector for el, adding ancestors until it is reasonably specific.
  function selectorFor(el) {
    let head = partFor(el); // the part of the element being widened, kept apart so :nth-of-type lands after it
    let rest = '';
    let node = el;
    let guard = 0;
    while (document.querySelectorAll(head + rest).length > 1 && node.parentElement && node.parentElement !== document.body && guard++ < 4) {
      const parent = node.parentElement;
      const siblings = [...parent.children].filter((c) => c.localName === node.localName);
      if (siblings.length > 1 && !head.startsWith('#')) head += `:nth-of-type(${siblings.indexOf(node) + 1})`;
      node = parent;
      rest = ` > ${head}${rest}`;
      head = partFor(node);
      if (head.startsWith('#')) break;
    }
    return head + rest;
  }

  function matches(selector) {
    try {
      return document.querySelectorAll(selector).length;
    } catch {
      return -1;
    }
  }

  function updateCount() {
    const n = matches(input.value);
    count.textContent = n < 0 ? t('ab_pk_invalid') : t(n === 1 ? 'ab_pk_matches_one' : 'ab_pk_matches_other', n);
    $('.block').disabled = n <= 0;
    $('.preview-btn').disabled = n <= 0;
  }

  function select(el) {
    picking = false;
    chain = [];
    for (let n = el; n && n !== document.body && n !== document.documentElement && chain.length < 6; n = n.parentElement) chain.push(n);
    depth.max = String(chain.length - 1);
    depth.value = '0';
    $('.hint').textContent = t('ab_pk_hint2');
    $('.editor').hidden = false;
    applyDepth();
  }

  function applyDepth() {
    const el = chain[Number(depth.value)];
    input.value = selectorFor(el);
    highlight(el);
    updateCount();
  }

  function togglePreview() {
    if (previewStyle) {
      previewStyle.remove();
      previewStyle = null;
      $('.preview-btn').textContent = t('ab_pk_preview');
      return;
    }
    previewStyle = document.createElement('style');
    previewStyle.textContent = `${input.value} { display: none !important; }`;
    document.documentElement.append(previewStyle);
    $('.preview-btn').textContent = t('ab_pk_unpreview');
  }

  function close() {
    previewStyle?.remove();
    host.remove();
    try { chrome.storage.onChanged.removeListener(onStyle); } catch { /* context gone: the rest of the cleanup still runs */ }
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    window.__abPicker = false;
  }

  function onMove(e) {
    if (picking) highlight(elementAt(e.clientX, e.clientY));
  }

  function onClick(e) {
    if (!picking || e.composedPath().includes(host)) return;
    e.preventDefault();
    e.stopPropagation();
    const el = elementAt(e.clientX, e.clientY);
    if (el) select(el);
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  }

  document.addEventListener('mousemove', onMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
  panel.addEventListener('click', (e) => e.stopPropagation());
  depth.addEventListener('input', applyDepth);
  input.addEventListener('input', () => {
    updateCount();
    try {
      highlight(document.querySelector(input.value));
    } catch {
      highlight(null);
    }
  });
  $('.cancel').addEventListener('click', close);
  $('.preview-btn').addEventListener('click', togglePreview);
  $('.block').addEventListener('click', async () => {
    const selector = input.value.trim();
    if (matches(selector) <= 0) return;
    const domain = location.hostname.replace(/^www\./, '');
    const result = await chrome.runtime.sendMessage({ type: 'ab:addFilter', filter: `${domain}##${selector}` });
    if (result?.ok) close();
    else count.textContent = result?.error || t('ab_pk_save_failed');
  });
})();
