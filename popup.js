// Toolbar popup: a hero for the active site and one card per module (from the registry);
// a card opens that module's panel, which slides in over the home view; "←" returns.
import { guardPage } from './core/page-guard.js';
import { MODULES, getModuleStates, onModuleStatesChanged } from './core/modules.js';
import { favTile } from './core/panel.js';
import { lockShortcut } from './modules/lock/common.js';
import { errorText } from './core/dom.js';
import { t, tn, LOCALE, applyI18n } from './core/i18n.js';
import { initAppearance, watchAppearance } from './ui/appearance.js';
import { hydrateIcons, icon } from './ui/icons.js';
import { installEffects, countUp, toast, collapseThenLock } from './ui/motion.js';

applyI18n();
await guardPage('popup');
await initAppearance();
hydrateIcons();
installEffects();

const $ = (id) => document.getElementById(id);
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, ...payload });
const loadPanel = (module) => import(`./${module.panel}`);
const NF = new Intl.NumberFormat(LOCALE);
const HOME_TITLE = 'My Chrome Universe';

// What the popup itself puts in <head> and on <html>; closing a panel restores exactly this,
// so a module's stylesheet never leaks into the home view. The appearance attributes are
// kept live by initAppearance (theme changed in Settings while open) and are left alone.
const LIVE_ATTRS = new Set(['data-ui', 'data-motion', 'data-style', 'data-accent']);
const baseHead = new Set(document.head.children);
// A style switch swaps a base sheet's <link> for a new one, so base sheets are recognised by key, not by node.
const baseSheets = new Set([...document.head.querySelectorAll('link[data-sheet]')].map((l) => l.dataset.sheet));
const baseAttrs = [...document.documentElement.attributes].filter((a) => !LIVE_ATTRS.has(a.name)).map((a) => [a.name, a.value]);

function restoreBase() {
  for (const node of [...document.head.children]) if (!baseHead.has(node) && !baseSheets.has(node.dataset?.sheet)) node.remove();
  const html = document.documentElement;
  for (const name of html.getAttributeNames()) if (!LIVE_ATTRS.has(name)) html.removeAttribute(name);
  for (const [name, value] of baseAttrs) html.setAttribute(name, value);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// ---------- Module cards ----------

const cards = new Map(); // id -> { card, open, status, input, seq }

for (const module of MODULES) {
  const card = el('div', 'mcu-card tilt');
  card.dataset.id = module.id;
  card.dataset.line = module.id; // line colour hook (Jalur); Semesta ignores it
  const open = el('button', 'mcu-card-open rp');
  open.type = 'button';
  const ic = el('span', 'mcu-card-ic');
  ic.append(icon(module.icon));
  const text = el('span', 'mcu-card-text');
  const status = el('span', 'mcu-card-status');
  text.append(el('b', 'mcu-card-name', module.name), status);
  open.append(ic, text, icon('chevronRight', 'mcu-card-go'));
  open.addEventListener('click', () => openPanel(module));

  const sw = el('label', 'sw');
  sw.title = t('popup_switch', module.name);
  const input = Object.assign(el('input'), { type: 'checkbox' });
  input.dataset.mod = module.id;
  input.setAttribute('aria-label', t('popup_switch', module.name));
  const track = el('span', 'track');
  track.append(el('span', 'knob'));
  sw.append(input, track);
  input.addEventListener('change', () => onSwitch(module, input));

  card.append(open, sw);
  cards.set(module.id, { card, open, status, input, seq: 0 });
}
// Cards are in the active style's moduleOrder when it has one (DOM order, so focus order follows), else the registry's.
function orderCards(style) {
  const first = globalThis.MCU_STYLES?.[style]?.moduleOrder || [];
  const ids = [...first.filter((id) => cards.has(id)), ...MODULES.map((m) => m.id).filter((id) => !first.includes(id))];
  const list = $('mcu-cards');
  const want = ids.map((id) => cards.get(id).card);
  if (want.every((c, i) => c === list.children[i]) && list.children.length === want.length) return; // re-inserting would replay the entrance
  const focused = document.activeElement;
  list.append(...want);
  if (focused && focused !== document.body) focused.focus({ preventScroll: true });
}
orderCards(document.documentElement.dataset.style);
// A panel's rows are in the active style's panelOrder[module] when it has one (DOM order, so focus order follows),
// else in the order the panel built them; `built` remembers that order per row.
const built = new WeakMap();
function orderPanel(root, id, style) {
  const rows = [...root.children];
  rows.forEach((r, i) => { if (!built.has(r)) built.set(r, i); });
  const picks = globalThis.MCU_STYLES?.[style]?.panelOrder?.[id] || [];
  const first = picks.map((sel) => rows.find((r) => r.matches(sel))).filter(Boolean);
  const ids = [...first, ...rows.filter((r) => !first.includes(r)).sort((a, b) => built.get(a) - built.get(b))];
  if (ids.every((r, i) => r === rows[i])) return;
  const focused = document.activeElement;
  root.append(...ids);
  if (focused && focused !== document.body) focused.focus({ preventScroll: true });
}
watchAppearance((next) => {
  orderCards(next.style);
  if (current) orderPanel(current.root, current.module.id, next.style);
});

function refreshStatus(module) {
  const entry = cards.get(module.id);
  const seq = ++entry.seq; // a slower, older answer never overwrites a newer one
  loadPanel(module)
    .then((panel) => panel.status())
    .then((text) => { if (seq === entry.seq) entry.status.textContent = text; })
    .catch(() => { if (seq === entry.seq) entry.status.textContent = ''; });
}


async function onSwitch(module, input) {
  const on = input.checked;
  if (module.id === 'lock') {
    // Turning the lock off needs the current password: open its panel with the form.
    if (!on) {
      input.checked = true; // stays on until the password is confirmed
      openPanel(module, { disable: true });
      return;
    }
    const result = await send('lock:setEnabled', { enabled: true });
    if (result?.ok) toast(t('popup_lock_enabled'), { icon: 'lock' });
    else toast(errorText(result), { icon: 'info' });
  } else {
    const result = await send('core:setModule', { id: module.id, enabled: on });
    if (result?.ok) toast(t(on ? 'core_mod_on' : 'core_mod_off', module.name), { icon: on ? 'check' : 'pause' });
    else toast(errorText(result), { icon: 'info' });
  }
  syncHome(await getModuleStates());
}

// Cards, footer, header status and hero follow the stored states (changed here, in Settings, ...).
let states = {};
function syncHome(next) {
  states = next;
  for (const module of MODULES) {
    const { card, input } = cards.get(module.id);
    input.checked = next[module.id] !== false;
    if (current?.module === module) current.phInput.checked = input.checked;
    card.classList.toggle('off', next[module.id] === false);
    refreshStatus(module);
  }
  $('mcu-open-tabs').hidden = next.tabs === false;
  $('mcu-lock-now').hidden = next.lock === false;
  refreshHeadStatus();
  refreshHero();
}
onModuleStatesChanged(syncHome);

async function refreshHeadStatus() {
  const state = await send('lock:getState').catch(() => null);
  const line = $('mcu-status');
  const live = el('i', 'live');
  if (!state?.enabled) {
    live.classList.add('off');
    line.replaceChildren(live, t('popup_status_lock_off'));
    return;
  }
  const idle = state.settings?.idleMinutes || 0;
  line.replaceChildren(live, idle ? tn('popup_status_idle', idle) : t('popup_status_idle_never'));
}

// ---------- Hero: the first module whose panel offers one (Ad Blocker: site + blocked count) ----------

let heroKey = null;
let heroSeq = 0;
async function refreshHero() {
  const seq = ++heroSeq;
  let hero = null;
  for (const module of MODULES) {
    try {
      const panel = await loadPanel(module);
      hero = (await panel.hero?.()) || null;
    } catch {
      hero = null;
    }
    if (hero) break;
  }
  if (seq !== heroSeq) return;
  const box = $('mcu-hero');
  if (!hero) {
    box.hidden = true;
    heroKey = null;
    return;
  }
  const key = `${hero.title}|${hero.favUrl || ''}`;
  if (key !== heroKey) {
    heroKey = key;
    const text = el('div', 'grow');
    text.append(el('b', '', hero.title), el('span', '', hero.subtitle));
    const n = el('span', 'mcu-hero-n', '0');
    box.replaceChildren(favTile(hero.favUrl, hero.title), text, n);
    box.hidden = false;
    countUp(n, hero.value, 1000);
    n.dataset.value = String(hero.value);
  } else {
    box.querySelector('.grow span').textContent = hero.subtitle;
    const n = box.querySelector('.mcu-hero-n');
    if (n.dataset.value !== String(hero.value)) {
      n.dataset.value = String(hero.value);
      n.textContent = NF.format(hero.value);
    }
  }
}

// Keep the page counter live while the home view is shown.
setInterval(() => { if (!current) refreshHero(); }, 1500);

// ---------- Views ----------

let current = null; // { module, root } of the open panel
let leaving = null; // root of a panel still sliding out

function setTitle(text) {
  const title = $('mcu-title');
  if (title.textContent === text) return;
  title.textContent = text;
  title.classList.remove('swap');
  void title.offsetWidth; // restart the swap animation
  title.classList.add('swap');
}

function showView(panel) {
  const home = $('mcu-home');
  const view = $('mcu-panel');
  home.classList.toggle('is-on', !panel);
  home.classList.toggle('is-left', panel);
  view.classList.toggle('is-on', panel);
  home.inert = panel;
  view.inert = !panel;
  $('mcu-head').classList.toggle('sub', panel);
  $('mcu-back').inert = !panel;
}

// Header band of a panel (Jalur): module name and a switch that drives the module's card switch. Semesta hides it.
function panelBand(module) {
  const band = el('div', 'ph');
  const sw = el('label', 'sw');
  const input = Object.assign(el('input'), { type: 'checkbox', checked: cards.get(module.id).input.checked });
  input.setAttribute('aria-label', t('popup_switch', module.name));
  const track = el('span', 'track');
  track.append(el('span', 'knob'));
  sw.append(input, track);
  input.addEventListener('change', async () => {
    const card = cards.get(module.id).input;
    const mine = current;
    card.checked = input.checked;
    await onSwitch(module, card);
    // The card switch may have refused (the lock stays on until its password is confirmed).
    input.checked = card.checked;
    // Only the panel body is redrawn: the band (and focus on its switch) and the scroll position stay.
    // Turning the lock off opens a new panel with the password form, so `current` is no longer `mine` then.
    if (current === mine) rerenderPanel(mine);
  });
  band.append(el('b', '', module.name), sw);
  return band;
}

async function rerenderPanel(mine) {
  const { module, root } = mine;
  const top = root.scrollTop;
  try {
    await (await loadPanel(module)).render(root, {});
    orderPanel(root, module.id, document.documentElement.dataset.style);
  } catch (err) {
    console.error(err);
    if (current === mine) root.replaceChildren(el('p', 'mcu-off', t('popup_panel_failed')));
  }
  root.scrollTop = top;
}

async function openPanel(module, opts = {}) {
  closePanel();
  if (leaving) {
    leaving.remove();
    leaving = null;
    restoreBase();
  }
  // A fresh root per opening: only one panel is ever in the DOM (module element ids may collide).
  const root = el('div', 'mcu-panel-root');
  root.dataset.module = module.id;
  const ph = panelBand(module);
  const mine = { module, root, phInput: ph.querySelector('input') };
  current = mine;
  $('mcu-pop').dataset.line = module.id;
  $('mcu-panel').replaceChildren(ph, root);
  $('mcu-panel').scrollTop = 0;
  $('mcu-panel').setAttribute('aria-label', module.name);
  setTitle(module.name);
  showView(true);
  $('mcu-back').focus({ preventScroll: true });
  try {
    await (await loadPanel(module)).render(root, opts);
    orderPanel(root, module.id, document.documentElement.dataset.style);
  } catch (err) {
    console.error(err);
    if (current === mine) root.replaceChildren(el('p', 'mcu-off', t('popup_panel_failed')));
  }
  // Closed while loading: drop whatever the late render added.
  if (!current) restoreBase();
}

function closePanel() {
  if (!current) return;
  current.root.remove();
  current = null;
  restoreBase();
}

function showHome() {
  if (!current) return;
  const { module, root } = current;
  current = null;
  leaving = root;
  setTitle(HOME_TITLE);
  showView(false);
  cards.get(module.id)?.open.focus({ preventScroll: true });
  syncHome(states);
  // Let the panel slide out before it (and its stylesheet) goes, unless another one opened.
  const leave = () => {
    if (leaving !== root) return;
    leaving = null;
    root.remove();
    restoreBase();
  };
  const view = $('mcu-panel');
  const done = (e) => {
    if (e && (e.target !== view || e.propertyName !== 'visibility')) return;
    view.removeEventListener('transitionend', done);
    leave();
  };
  view.addEventListener('transitionend', done);
  setTimeout(() => { view.removeEventListener('transitionend', done); leave(); }, 600);
}

$('mcu-back').addEventListener('click', showHome);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && current) {
    e.preventDefault();
    showHome();
  }
});

$('mcu-options').addEventListener('click', async () => {
  if (current) await chrome.tabs.create({ url: chrome.runtime.getURL(`options.html#${current.module.id}`) });
  else await chrome.runtime.openOptionsPage();
  window.close();
});

$('mcu-open-tabs').addEventListener('click', async () => {
  await chrome.tabs.create({ url: chrome.runtime.getURL('modules/tabs/newtab.html') });
  window.close();
});

$('mcu-lock-now').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  if (button.disabled) return;
  button.disabled = true;
  const result = await collapseThenLock($('mcu-pop'));
  if (result?.ok) return void window.close();
  button.disabled = false;
  toast(errorText(result, t('popup_lock_failed')), { icon: 'info' });
});

lockShortcut().then((keys) => { $('mcu-keys').textContent = keys.split('+').map((k) => (k === 'Shift' ? '⇧' : k)).join(' '); });
syncHome(await getModuleStates());
// Two frames so the closed state is painted before the reveal starts.
requestAnimationFrame(() => requestAnimationFrame(() => $('mcu-pop').classList.add('open')));
