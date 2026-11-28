// Settings page: one scrolling page with a section per area (General, each module, About).
// Order: lock gate → appearance → nav → every section renders → entrance; #<id> scrolls to a section.
import { guardPage } from './core/page-guard.js';
import { MODULES, getModuleStates, onModuleStatesChanged } from './core/modules.js';
import { h, moveThumb } from './core/settings-ui.js';
import { initAppearance, styleHas, watchAppearance } from './ui/appearance.js';
import { hydrateIcons, icon } from './ui/icons.js';
import { installEffects, toast, animate, motionLevel } from './ui/motion.js';
import { createSky } from './ui/sky.js';
import { general, about } from './settings-general.js';
import { t, applyI18n } from './core/i18n.js';

applyI18n();
await guardPage('tab');

const $ = (id) => document.getElementById(id);
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, ...payload });

await initAppearance();
hydrateIcons();
installEffects();
const sky = !styleHas('sky') ? null : createSky($('sky'), { mode: 'calm', fxCanvas: $('fx') });

// Browser Lock first (it gates everything), then the other modules in registry order.
const MODULE_ORDER = ['lock', 'tabs', 'notes', 'translate', 'shot', 'unlock', 'adblock'];
const rank = (m) => (MODULE_ORDER.includes(m.id) ? MODULE_ORDER.indexOf(m.id) : MODULE_ORDER.length);
const SECTIONS = [
  { id: 'umum', name: t('opt_general'), icon: 'sliders', load: async () => general },
  ...[...MODULES].sort((a, b) => rank(a) - rank(b)).map((m) => ({
    id: m.id, name: m.name, icon: m.icon, load: () => import(`./${m.settings}`),
  })),
  { id: 'about', name: t('opt_about'), icon: 'info', load: async () => about },
];

// ---------- "Saved" pill ----------

let savedTimer = 0;
let onTimer = 0;
const pad = (n) => String(n).padStart(2, '0');
function markSaved() {
  const pill = $('saved');
  pill.classList.remove('pulse');
  void pill.offsetWidth; // restart the pulse
  pill.classList.add('pulse');
  pill.classList.add('on'); // Jalur shows the pill while `on`; Semesta ignores it
  clearTimeout(onTimer);
  onTimer = setTimeout(() => pill.classList.remove('on'), 1600);
  const d = new Date();
  $('saved-text').textContent = t('opt_saved_at', `${pad(d.getHours())}.${pad(d.getMinutes())}`);
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => { $('saved-text').textContent = t('opt_saved'); }, 4000);
}

// ---------- navigation ----------

const main = $('st-main');
// Where a section's top lands under the sticky parts: Jalur gives it in --st-offset (and --st-spy for the spy), Semesta measures its sticky bar.
const cssPx = (name) => parseFloat(getComputedStyle(main).getPropertyValue(name));
const topOffset = () => cssPx('--st-offset') || ($('st-top').offsetHeight + 12);

function setNav(id) {
  for (const l of document.querySelectorAll('.st-link')) {
    const on = l.dataset.sec === id;
    l.classList.toggle('on', on);
    if (on) l.setAttribute('aria-current', 'true');
    else l.removeAttribute('aria-current');
  }
  const on = document.querySelector('.st-link.on');
  const ind = $('st-ind');
  if (!on || !on.offsetWidth) return;
  ind.style.width = `${on.offsetWidth}px`;
  ind.style.height = `${on.offsetHeight}px`;
  ind.style.transform = `translate(${on.offsetLeft}px,${on.offsetTop}px)`;
  // Narrow screens: keep the active link in view in the horizontal nav.
  const nav = $('st-links').parentElement;
  if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: Math.max(0, on.offsetLeft - 16) });
}

let spyLock = 0;
function scrollToSection(id, { instant = false, flash = true } = {}) {
  const sec = $(`sec-${id}`);
  if (!sec) return;
  if (sec.hidden) { clearSearch(); }
  const smooth = !instant && motionLevel() !== 'minimal';
  main.scrollTo({ top: Math.max(0, sec.offsetTop - topOffset()), behavior: smooth ? 'smooth' : 'instant' });
  setNav(id);
  // The spy would flicker through the sections passed on the way; it resumes when scrolling stops.
  spyLock = Date.now() + (smooth ? 900 : 0);
  if (flash) {
    animate(sec.querySelector('.st-card'), [
      { boxShadow: '0 0 0 3px var(--accent), 0 0 40px -6px var(--accent)' },
      { boxShadow: '0 0 0 0 transparent' },
    ], { duration: 1400, delay: smooth ? 300 : 0 });
  }
}

let spyRaf = 0;
function spy() {
  cancelAnimationFrame(spyRaf);
  spyRaf = requestAnimationFrame(() => {
    if (Date.now() < spyLock) return;
    const y = main.scrollTop + (cssPx('--st-spy') || topOffset() + 40);
    const shown = [...document.querySelectorAll('.st-sec')].filter((s) => !s.hidden).map((s) => s.id.slice(4)); // DOM order, which Jalur may change
    let cur = shown[0] || SECTIONS[0].id;
    for (const id of shown) if ($(`sec-${id}`).offsetTop <= y) cur = id;
    if (main.scrollTop > 0 && main.scrollTop + main.clientHeight >= main.scrollHeight - 4) cur = shown.at(-1) || cur;
    setNav(cur);
  });
}
main.addEventListener('scroll', spy, { passive: true });
main.addEventListener('scrollend', () => { spyLock = 0; spy(); });

const hashSection = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } }; // a malformed % in the URL
addEventListener('hashchange', () => scrollToSection(hashSection()));

// ---------- search ----------

const sectionName = new Map(SECTIONS.map((s) => [s.id, s.name]));
// Search text of a row: its title, description and section name, plus any extra keywords.
function indexItems() {
  for (const sec of document.querySelectorAll('.st-sec')) {
    const name = sectionName.get(sec.id.slice(4)) || '';
    for (const it of sec.querySelectorAll('.item')) {
      const words = [...it.querySelectorAll(':scope > .item-text, :scope > .item-row > .item-text, :scope > .about')]
        .map((n) => n.textContent).join(' ');
      it.dataset.search = `${words} ${name} ${it.dataset.searchExtra || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();
    }
  }
}

function runSearch() {
  const q = $('st-q').value.trim().toLowerCase();
  indexItems();
  let any = false;
  for (const sec of document.querySelectorAll('.st-sec')) {
    let shown = 0;
    for (const it of sec.querySelectorAll('.item')) {
      const hit = !it.dataset.styleOff && (!q || it.dataset.search.includes(q)); // rows the active style does not have never match
      it.hidden = !hit;
      it.classList.toggle('match', !!q && hit);
      if (hit) it.style.setProperty('--k', String(shown++));
    }
    sec.hidden = !shown;
    sec.classList.add('seen');
    for (const sub of sec.querySelectorAll('.item-sub')) sub.hidden = !!q; // group labels only make sense without a filter
    document.querySelector(`.st-link[data-sec="${sec.id.slice(4)}"]`)?.classList.toggle('none', !shown);
    any ||= shown > 0;
  }
  $('st-empty').hidden = any;
  requestAnimationFrame(() => {
    document.querySelectorAll('.seg').forEach(moveThumb);
    spy();
  });
}

function clearSearch() {
  if (!$('st-q').value) return;
  $('st-q').value = '';
  runSearch();
}

$('st-q').addEventListener('input', runSearch);
$('st-q').addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('st-q').value) { e.preventDefault(); clearSearch(); }
});

// ---------- sections ----------

const ctx = {
  send,
  markSaved,
  toast,
  burst: (el, n, colors) => sky?.burstAt(el, n, colors),
  goto: (id) => { history.replaceState(null, '', `#${id}`); scrollToSection(id); },
};

const body = $('st-body');
const links = $('st-links');
const lineIds = new Set(MODULES.map((m) => m.id));
// Visible in Jalur only (Semesta hides .st-num and .st-n): the section number, with the module's line roundel.
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) e.target.classList.add('seen');
}, { root: main, rootMargin: '0px 0px -8% 0px' });
const shells = SECTIONS.map((s, i) => {
  const line = lineIds.has(s.id) ? s.id : null;
  const num = document.createTextNode(pad(i + 1));
  const numLink = h('i', { class: 'st-n', 'aria-hidden': 'true' }, num.data);
  const desc = h('p');
  const card = h('div', { class: 'st-card' });
  const head = h('div', { class: 'st-head' },
    h('p', { class: 'st-num mono', 'aria-hidden': 'true' }, line && h('span', { class: 'rd sm' }, icon(s.icon)), num),
    h('h2', { id: `h-${s.id}` }, icon(s.icon), s.name), desc);
  const sec = h('section', { class: 'st-sec', id: `sec-${s.id}`, 'aria-labelledby': `h-${s.id}`, 'data-line': line, 'data-in': '', style: `--i:${i};--base:180ms` }, head, card);
  const sub = h('small');
  const link = h('button', { type: 'button', class: 'st-link', 'data-sec': s.id, 'data-line': line, 'data-in': '', style: `--in:from-left;--i:${i};--base:120ms` },
    numLink, icon(s.icon), h('span', { class: 't' }, h('b', {}, s.name), sub));
  link.addEventListener('click', () => ctx.goto(s.id));
  links.append(link);
  body.append(sec);
  seen.observe(sec);
  return { s, desc, card, sub, sec, link, nums: [num, numLink] };
});

// Sections and index links are in the active style's sectionOrder when it has one (DOM order, so focus order follows), else
// the registry's order; the numbers (Jalur only) follow the order.
function orderSections(style) {
  const first = MCU_STYLES[style]?.sectionOrder || [];
  const ids = [...first.filter((id) => SECTIONS.some((s) => s.id === id)), ...SECTIONS.map((s) => s.id).filter((id) => !first.includes(id))];
  const byId = new Map(shells.map((x) => [x.s.id, x]));
  const secs = ids.map((id) => byId.get(id).sec);
  if (secs.every((el, i) => el === body.children[i])) return; // already in order: no re-append (animations, focus, caret stay)
  const focused = document.activeElement;
  body.append(...secs, $('st-empty'));
  links.append(...ids.map((id) => byId.get(id).link));
  ids.forEach((id, i) => { const [a, b] = byId.get(id).nums; a.data = pad(i + 1); b.textContent = pad(i + 1); });
  if (focused && focused !== document.body) focused.focus({ preventScroll: true });
}
body.append(h('p', { class: 'st-empty', id: 'st-empty', hidden: true }, t('opt_no_match')));

// A section's rows are in the active style's rowOrder[section] (by data-row) when it has one, else as the section drew them.
const baseRows = new Map(); // card -> its rows as rendered
function orderRows(style) {
  const orders = MCU_STYLES[style]?.rowOrder || {};
  for (const [card, base] of baseRows) {
    const first = orders[card.closest('.st-sec').id.slice(4)] || [];
    const rank = (el) => first.indexOf(el.dataset.row); // unnamed rows are -1: they stay first
    const rows = [...base].sort((a, b) => rank(a) - rank(b) || base.indexOf(a) - base.indexOf(b));
    const extra = [...card.children].filter((el) => !base.includes(el));
    const want = [...rows, ...extra];
    if (want.every((el, i) => el === card.children[i])) continue;
    const focused = document.activeElement;
    card.append(...want);
    if (focused && focused !== document.body) focused.focus({ preventScroll: true });
  }
}

async function renderSection({ s, desc, card, sub }) {
  try {
    const mod = await s.load();
    desc.textContent = mod.summary?.desc || '';
    sub.textContent = mod.summary?.sub || '';
    await mod.render(card, ctx);
    baseRows.set(card, [...card.children]);
  } catch (err) {
    card.replaceChildren(h('p', { class: 'st-error', role: 'alert' }, t('opt_section_failed', String(err?.message || err))));
  }
}

await Promise.all(shells.map(renderSection));
hydrateIcons(body);
orderSections(document.documentElement.dataset.style);
orderRows(document.documentElement.dataset.style);
watchAppearance((a) => { orderSections(a.style); orderRows(a.style); });
indexItems();

// "Back to Tab Manager" only while the dashboard exists.
const syncBack = (states) => { $('st-back').hidden = !states.tabs; };
syncBack(await getModuleStates());
onModuleStatesChanged(syncBack);
$('st-back').addEventListener('click', () => location.assign(chrome.runtime.getURL('modules/tabs/newtab.html')));

// Jalur reads top to bottom: bar (brand, search, saved, back), title, index. Its DOM is put in that order too, so focus
// order follows what is seen; Semesta (side nav, search in the title bar) gets its own order back, also live.
const navEl = document.querySelector('.st-nav');
let barLayout = false;
function arrange(style) {
  const bar = !!MCU_STYLES[style]?.bar;
  if (bar === barLayout) return;
  barLayout = bar;
  const focused = document.activeElement;
  if (bar) {
    $('st-back').before(document.querySelector('.st-search'), $('saved'));
    $('st-idx').append(links);
    $('st-idx').hidden = false;
  } else {
    $('st-idx').hidden = true;
    $('st-back').before(links);
    $('st-top').append(document.querySelector('.st-search'), $('saved'));
  }
  navEl.setAttribute('aria-label', bar ? t('opt_settings') : t('opt_nav_aria'));
  if (focused && focused !== document.body) focused.focus({ preventScroll: true });
  const again = () => { const on = document.querySelector('.st-link.on'); if (on) setNav(on.dataset.sec); };
  requestAnimationFrame(again);
  setTimeout(again, 400); // the new sheets arrive a moment after the switch
}
arrange(document.documentElement.dataset.style);
watchAppearance((a) => arrange(a.style));

// A first load starts on the other style's sheets (stored style differs from the localStorage mirror) and with fonts still
// loading: wait for both, so the scroll to #<id> below is measured on the final layout.
const settled = (async () => {
  await Promise.all([...document.querySelectorAll('link[data-pending]')].map((l) => new Promise((done) => {
    l.addEventListener('load', done);
    l.addEventListener('error', done); // a superseded link is cancelled with an error event (ui/appearance.js)
  })));
  void body.offsetHeight; // lay out once so the page's fonts start loading, then wait for them: text reflow would move the section
  await document.fonts?.ready;
})();
await Promise.race([settled, new Promise((done) => { setTimeout(done, 3000); })]); // never keep the page hidden longer than this

// Reveal, then place the thumbs/indicator (they need layout) and jump to #<id>.
$('st').classList.add('ready');
const place = () => {
  document.querySelectorAll('.seg').forEach(moveThumb);
  const id = hashSection();
  if ($(`sec-${id}`)) {
    scrollToSection(id, { instant: true, flash: true });
    // Jalur only (Semesta's layout never moved): the page keeps settling for a moment (sheets and fonts arriving), so keep
    // the section in place until the user takes over or two seconds passed.
    if (!barLayout) return;
    const settle = new ResizeObserver(() => scrollToSection(id, { instant: true, flash: false }));
    const stop = () => { settle.disconnect(); for (const ev of ['wheel', 'keydown', 'pointerdown', 'touchstart']) removeEventListener(ev, stop, true); };
    settle.observe(body);
    for (const ev of ['wheel', 'keydown', 'pointerdown', 'touchstart']) addEventListener(ev, stop, true);
    setTimeout(stop, 2000);
  }
  else setNav(document.querySelector('.st-sec').id.slice(4));
};
requestAnimationFrame(place);
document.fonts?.ready.then(() => {
  document.querySelectorAll('.seg').forEach(moveThumb);
  const on = document.querySelector('.st-link.on');
  if (on) setNav(on.dataset.sec);
});
addEventListener('resize', () => {
  document.querySelectorAll('.seg').forEach(moveThumb);
  spy();
});
