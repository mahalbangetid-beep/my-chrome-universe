// Tab Manager dashboard (New Tab). Order: lock gate → appearance → (welcome) → data → render → entrance.
// Zones: 1 dashboard/rail.js, 2 dashboard/collections.js, 3 dashboard/open-tabs.js, 4 dashboard/palette.js;
// the top bar, search results view, shortcuts and the arrival/welcome live here.
import { search } from './store.js';
import { send, runOp, loadData, onDataChanged, h } from './common.js';
import { t, tn, LOCALE, applyI18n } from '../../core/i18n.js';
import { guardPage } from '../../core/page-guard.js';
import { isModuleEnabled, getModuleStates, onModuleStatesChanged } from '../../core/modules.js';
import { initAppearance, watchAppearance, consumeWelcome, isLight, styleHas } from '../../ui/appearance.js';
import { hydrateIcons, icon } from '../../ui/icons.js';
import { installEffects, toast, wait, countUp, motionLevel, collapseThenLock } from '../../ui/motion.js';
import { createSky } from '../../ui/sky.js';
import { playWelcome } from '../../ui/welcome.js';
import { renderRail, setActiveSpace, moveIndicator } from './dashboard/rail.js';
import { arrangeLayout } from './dashboard/layout.js';
import {
  setupCollections, renderCollections, renderSearch, showSpace, revealCollection, spaceMenu,
  foldAll, addCollection, orderHeads,
} from './dashboard/collections.js';
import { onDragEnd, isDragging } from './dashboard/drag.js';
import { act, askText, askImportMode, closeMenu } from './dashboard/dialogs.js';
import {
  setupOpenTabs, renderTabs, syncOpenSettings, saveSession, dedupe, saveDropToSpace, openDrawer, closeDrawer, drawerOpen,
} from './dashboard/open-tabs.js';
import { setupPalette, openPalette, closePalette, paletteOpen } from './dashboard/palette.js';
import { setupGuide, showGuide, hideGuide, guideShown, autoShowGuide } from './dashboard/guide.js';
import { exportData, readImportFile, importData, importBookmarks } from './dashboard/backup.js';
import { setupBoard, loadBoard, renderBoard, leaveBoard, openNote, boardPages, noteTotal } from '../notes/board.js';

await guardPage('tab');
applyI18n();

const $ = (id) => document.getElementById(id);

// With Tab Manager off, hand the tab to Chrome's own New Tab page. chrome://newtab/ would
// load this override again (an endless loop) and pages cannot navigate to chrome:// URLs
// themselves, but tabs.update to chrome://new-tab-page/ works (checked in Chromium).
// The notice stays as the fallback when that is not possible.
async function leaveDashboard() {
  document.title = t('tm_new_tab');
  const enable = h('button', {
    type: 'button',
    class: 'btn primary rp',
    onclick: async () => {
      const result = await send('core:setModule', { id: 'tabs', enabled: true });
      if (result?.ok) location.reload();
    },
  }, t('tm_enable'));
  document.body.replaceChildren(h('main', { class: 'module-off' }, h('p', {}, t('tm_off_notice')), enable));
  const tab = await chrome.tabs.getCurrent().catch(() => null);
  if (tab) await chrome.tabs.update(tab.id, { url: 'chrome://new-tab-page/' }).catch(() => {});
  return new Promise(() => {});
}

if (!(await isModuleEnabled('tabs'))) await leaveDashboard();

let appearance = await initAppearance();
arrangeLayout(styleHas('strip'));
hydrateIcons();
installEffects();
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
if (isMac) {
  $('palette-kbd').textContent = '⌘ K';
  document.querySelectorAll('.kbd-name').forEach((n) => { n.textContent = '⌘ K'; });
  document.querySelectorAll('.kbd-mod').forEach((n) => { n.textContent = '⌘'; });
}

// How the page enters: after an unlock the lock tab turns into this page and the service worker
// stores that tab's id in tm:arrive (consumed only by that tab); after a browser start with
// Browser Lock off, the welcome plays here.
const modules = await getModuleStates();
const thisTab = await chrome.tabs.getCurrent();
const { 'tm:arrive': arriveTabId = null } = await chrome.storage.session.get('tm:arrive');
const arrive = arriveTabId !== null && arriveTabId === thisTab?.id;
if (arrive) await chrome.storage.session.remove('tm:arrive');
const welcome = !arrive && !modules.lock && (await consumeWelcome().catch(() => false)) && styleHas('welcome');
// The sky belongs to styles that have one (Semesta). A live switch to another style destroys it (its loop stops) and a switch
// back builds a new one, so the rest of the page talks to this handle, which does nothing while there is no sky.
let skyReal = styleHas('sky') ? createSky($('sky'), { mode: welcome ? 'welcome' : 'drift', fxCanvas: $('fx') }) : null;
const sky = Object.fromEntries(['setMode', 'reverse', 'warp', 'burst', 'burstAt'].map((m) => [m, (...args) => skyReal?.[m](...args)]));
if (welcome) {
  await playWelcome($('welcome'), skyReal);
  sky.setMode('drift');
}

let data = await loadData();
const params = new URLSearchParams(location.search);
let query = params.get('q') || '';
// 'space' (collections of the active space) or 'notes' (the sticky notes board, ?view=catatan).
let view = params.get('view') === 'catatan' && modules.notes ? 'notes' : 'space'; // i18n-ok: URL parameter value shared with the Notes module links, not UI text
if (modules.notes) await loadBoard();
setupCollections({ getData: () => data, thisTab, sky });

// ---------- Rendering ----------

const activeSpace = () => data.spaces.find((s) => s.id === data.activeSpaceId) || data.spaces[0];

let shownSpaceId = null; // space currently in #cols (null: search results or nothing yet)
let switching = false;
let renderAgain = false;
let pendingRender = false;
let pendingReveal = null; // { id, cardId } shown once the target space is on screen

function syncUrl() {
  const url = query ? `${location.pathname}?q=${encodeURIComponent(query)}` : view === 'notes' ? `${location.pathname}?view=catatan` : location.pathname;
  history.replaceState(null, '', url);
}

function setQuery(next) {
  query = next;
  syncUrl();
}

function setView(next) {
  view = next;
  syncUrl();
}

let shownTotal = null;
function syncNotesEntry() {
  $('rail-notes').hidden = !modules.notes;
  const entry = $('notes-entry');
  const total = noteTotal();
  entry.classList.toggle('on', view === 'notes' && !query);
  if (view === 'notes' && !query) entry.setAttribute('aria-current', 'page');
  else entry.removeAttribute('aria-current');
  $('notes-n').textContent = String(total);
  if (shownTotal !== null && total > shownTotal) {
    entry.classList.remove('bump');
    void entry.offsetWidth;
    entry.classList.add('bump');
  }
  shownTotal = total;
}

function clearSearch() {
  if (query) setQuery('');
}

async function render({ first = false } = {}) {
  if (switching) {
    renderAgain = true;
    return;
  }
  syncOpenSettings(data);
  const onBoard = view === 'notes' && !query;
  renderRail(data, { onActivate: activate, onReveal: reveal, onSpaceMenu: spaceMenu, onDropTabs: saveDropToSpace, searching: Boolean(query) || onBoard });
  syncNotesEntry();
  if (onBoard) {
    const enter = first || shownSpaceId !== null || !$('cols').classList.contains('nb-board');
    shownSpaceId = null;
    renderBoard({ enter });
    if (enter) $('tm-main').scrollTo({ top: 0 });
    return;
  }
  leaveBoard();
  $('search-actions').hidden = !query;
  if (query) {
    shownSpaceId = null;
    renderSearch(search(data, query), query);
    return;
  }
  const space = activeSpace();
  if (shownSpaceId && shownSpaceId !== space.id) {
    const ids = data.spaces.map((s) => s.id);
    const dir = ids.indexOf(space.id) >= ids.indexOf(shownSpaceId) ? 1 : -1;
    shownSpaceId = space.id;
    switching = true;
    closeDrawer();
    await showSpace(space, { dir });
    switching = false;
    if (renderAgain) {
      renderAgain = false;
      await render();
    }
  } else {
    renderCollections(space, { enter: first || shownSpaceId === null });
    shownSpaceId = space.id;
  }
  if (pendingReveal && !switching) {
    const { id, cardId } = pendingReveal;
    pendingReveal = null;
    await wait(350);
    revealCollection(id, { cardId });
  }
}

function activate(spaceId) {
  const searching = Boolean(query) || view === 'notes';
  clearSearch();
  setView('space');
  if (spaceId === data.activeSpaceId) {
    if (searching) render();
    return;
  }
  setActiveSpace(spaceId);
  runOp({ type: 'space/activate', spaceId });
}

function reveal(spaceId, collectionId, cardId = null) {
  const searching = Boolean(query) || view === 'notes';
  clearSearch();
  setView('space');
  if (spaceId !== data.activeSpaceId) {
    pendingReveal = { id: collectionId, cardId };
    setActiveSpace(spaceId);
    runOp({ type: 'space/activate', spaceId });
  } else if (searching) {
    pendingReveal = { id: collectionId, cardId };
    render();
  } else {
    revealCollection(collectionId, { cardId });
  }
}

// A collection created from open tabs: scroll to it once it is rendered.
function revealSaved(collectionId) {
  if (!collectionId) return;
  closeDrawer();
  // The new collection may not be rendered yet; render() shows it once the data arrives.
  if (!document.querySelector(`.col[data-id="${CSS.escape(collectionId)}"]`)) pendingReveal = { id: collectionId, cardId: null };
  reveal(data.activeSpaceId, collectionId);
}

function showNotes() {
  if (!modules.notes) return;
  clearSearch();
  closeDrawer();
  setView('notes');
  render();
}

function showAllResults(text) {
  view = 'space';
  setQuery(text.trim());
  render();
  $('tm-main').scrollTo({ top: 0 });
}

onDragEnd(() => {
  if (!pendingRender) return;
  pendingRender = false;
  render();
});

onDataChanged((next) => {
  data = next;
  if (isDragging()) pendingRender = true;
  else render();
});

// ---------- Zone 3: open tabs ----------

setupOpenTabs({ getData: () => data, thisTab, sky, onSaved: revealSaved });

// ---------- Top bar ----------

// Ad Blocker chip: total blocked so far (there is no daily counter); hidden while the module is off.
let abShown = 0;
async function showAdblockChip(enabled, { animate = false } = {}) {
  $('chip-ab').hidden = !enabled;
  if (!enabled) return;
  const options = await send('ab:getOptions').catch(() => null);
  if (!options?.ok) return void ($('chip-ab').hidden = true);
  setBlocked(options.totalBlocked, animate);
}
function setBlocked(total, animate) {
  if (!Number.isFinite(total) || total === abShown) return;
  abShown = total;
  if (animate) countUp($('ab-count'), total, 1600);
  else $('ab-count').textContent = new Intl.NumberFormat(LOCALE).format(total);
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes['ab:total'] && !$('chip-ab').hidden) setBlocked(changes['ab:total'].newValue || 0, false);
});

// Kunci: a short collapse (≤ 450 ms), then lock:lock; the lock sweep closes this page.
let locking = false;
async function lockNow() {
  if (locking) return;
  locking = true;
  closePalette();
  hideGuide();
  closeDrawer();
  sky?.reverse(900);
  const result = await collapseThenLock($('tm'));
  if (result?.ok) return; // this page is about to close
  locking = false;
  toast(modules.lock ? t('tm_lock_failed') : t('tm_lock_off'), { icon: 'info' });
}

function showModules(states, options) {
  const notesWas = modules.notes;
  Object.assign(modules, states);
  if (states.notes !== notesWas) {
    if (!states.notes && view === 'notes') setView('space');
    (states.notes ? loadBoard() : Promise.resolve()).then(() => render());
  }
  $('tm-lock').hidden = !states.lock;
  showAdblockChip(states.adblock, options);
}
onModuleStatesChanged((states) => {
  if (!states.tabs) return void location.reload();
  showModules(states);
});

// Theme button: flips the theme shown (light ↔ dark), stored in the shared appearance so every
// open page follows. "Otomatis" stays available in Settings.
const THEME_INFO = { light: ['sun', t('tm_theme_light')], dark: ['moon', t('tm_theme_dark')] };
const shownTheme = () => (isLight(appearance) ? 'light' : 'dark');
function showTheme() {
  // Semesta shows the current theme on the button; Jalur shows what a click does (sun in dark), as its mockup does.
  const action = styleHas('themeAction');
  const [name, label] = THEME_INFO[action ? (shownTheme() === 'light' ? 'dark' : 'light') : shownTheme()];
  $('theme-btn').replaceChildren(icon(name));
  $('theme-btn').title = action ? t('tm_theme_title', label) : label;
  $('theme-btn').setAttribute('aria-label', action ? t('tm_theme_aria_to', label) : t('tm_theme_aria_now', label));
}
showTheme();
watchAppearance((next) => {
  appearance = next;
  showTheme();
  if (styleHas('sky') && !skyReal) skyReal = createSky($('sky'), { mode: 'drift', fxCanvas: $('fx') });
  else if (!styleHas('sky') && skyReal) {
    skyReal.destroy();
    skyReal = null;
    // destroy() stops the loop but leaves the last frame: a burst in flight would stay frozen on #fx for the way back.
    const fx = $('fx').getContext('2d');
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, $('fx').width, $('fx').height);
  }
  if (arrangeLayout(styleHas('strip'))) {
    orderHeads();
    renderTabs();
    const again = () => moveIndicator();
    requestAnimationFrame(again);
    setTimeout(again, 400); // the new sheets arrive a moment after the switch
  }
});
async function toggleTheme(source = $('theme-btn')) {
  const next = shownTheme() === 'light' ? 'dark' : 'light';
  const result = await send('core:setAppearance', { patch: { theme: next } });
  if (!result?.ok) return toast(result?.error || t('tm_theme_failed'), { icon: 'info' });
  sky?.burstAt(source, 16);
  toast(THEME_INFO[next][1], { icon: THEME_INFO[next][0] });
}
$('theme-btn').addEventListener('click', (e) => toggleTheme(e.currentTarget));
$('tm-lock').addEventListener('click', lockNow);
$('open-palette').addEventListener('click', () => openPalette());

// ---------- Zone 4: palette commands ----------

const importJson = () => $('import-file').click();

$('import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let incoming;
  try {
    incoming = await readImportFile(file);
  } catch (err) {
    return toast(t('tm_err_read_file', err.message), { icon: 'info' });
  }
  const mode = await askImportMode(file.name);
  if (mode) await act(importData(incoming, mode), t('tm_data_imported'), 'upload');
});

async function addSpace() {
  const name = await askText(t('tm_new_space'), t('tm_space_name_label'));
  if (!name) return;
  clearSearch();
  await act(runOp({ type: 'space/create', name }), t('tm_space_created', name), 'plus');
}

function commands() {
  const narrow = matchMedia('(max-width: 1180px)').matches;
  const allFolded = activeSpace().collections.length > 0 && activeSpace().collections.every((c) => c.collapsed);
  return [
    { ic: 'download', id: 'save', label: t('tm_cmd_save_session'), keywords: t('tm_kw_save'), hint: 'Alt+Shift+S', run: () => saveSession() },
    modules.lock && { id: 'lock', ic: 'lock', label: t('tm_cmd_lock'), hint: 'Alt+Shift+L', run: lockNow },
    { id: 'dedupe', ic: 'copy', label: t('tm_cmd_dedupe'), keywords: t('tm_kw_dedupe'), run: () => dedupe() },
    modules.notes && { id: 'notes', ic: 'note', label: t('tm_cmd_notes'), keywords: t('tm_kw_notes'), run: showNotes },
    { id: 'new_col', ic: 'plus', label: t('tm_cmd_new_col'), run: () => { clearSearch(); render().then(() => addCollection()); } },
    { id: 'new_space', ic: 'plus', label: t('tm_cmd_new_space'), run: addSpace },
    !query && { id: allFolded ? 'unfold' : 'fold', ic: 'fold', label: allFolded ? t('tm_cmd_unfold') : t('tm_cmd_fold'), run: () => foldAll() },
    narrow && { id: 'show_open', ic: 'window', label: t('tm_cmd_show_open'), run: openDrawer },
    { id: 'theme', ic: THEME_INFO[shownTheme()][0], label: t('tm_theme_switch'), keywords: t('tm_kw_theme'), run: () => toggleTheme() },
    { id: 'guide', ic: 'help', label: t('tm_cmd_guide'), keywords: t('tm_kw_guide'), run: () => showGuide() },
    { id: 'settings', ic: 'settings', label: t('tm_cmd_settings'), run: () => { location.href = $('settings-btn').href; } },
    { id: 'export', ic: 'download', label: t('tm_cmd_export'), keywords: t('tm_kw_export'), run: () => exportData(data) },
    { id: 'import', ic: 'upload', label: t('tm_cmd_import'), keywords: t('tm_kw_import'), run: importJson },
    {
      id: 'bookmarks', ic: 'folder', label: t('tm_import_bookmarks'), keywords: t('tm_kw_bookmarks'),
      run: async () => act(importBookmarks(), (r) => tn('tm_bm_imported', r.count), 'upload'),
    },
    { id: 'shortcuts', ic: 'key', label: t('tm_cmd_shortcuts'), keywords: t('tm_kw_shortcuts'), run: () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }) },
    ...data.spaces.map((s) => ({ ic: 'globe', label: t('tm_cmd_goto_space', s.name), run: () => activate(s.id) })),
  ].filter(Boolean);
}

setupPalette({
  getData: () => data,
  commands,
  onReveal: reveal,
  onOpenCard: (card) => {
    chrome.tabs.create({ url: card.url, active: false });
    toast(t('tm_opening', card.title), { icon: 'external' });
  },
  onShowAll: showAllResults,
  notes: () => (modules.notes ? boardPages() : []),
  onOpenNote: openNote,
});

setupBoard({ onChange: () => { if (!isDragging()) render(); } });
$('notes-entry').addEventListener('click', showNotes);

setupGuide({ beforeShow: closeDrawer });

// ---------- Zone 1/2 static controls ----------

$('add-space').addEventListener('click', addSpace);
$('add-col').addEventListener('click', () => addCollection());
$('fold-all').addEventListener('click', () => foldAll());
$('space-menu').addEventListener('click', (e) => spaceMenu(e.currentTarget, activeSpace().id));
$('space-title').addEventListener('contextmenu', (e) => {
  if (query || view === 'notes') return;
  e.preventDefault();
  spaceMenu(e.currentTarget, activeSpace().id);
});
$('clear-search').addEventListener('click', () => {
  clearSearch();
  render();
});
$('open-drawer').addEventListener('click', closeMenu);

// ---------- Shortcuts ----------

document.addEventListener('keydown', (e) => {
  const el = document.activeElement;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName) || el?.isContentEditable;
  const modal = $('dialog').open;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k' && !modal && !el?.isContentEditable) {
    e.preventDefault();
    if (paletteOpen()) closePalette();
    else openPalette();
    return;
  }
  if (e.key === '/' && !typing && !modal && !paletteOpen()) {
    e.preventDefault();
    openPalette();
    return;
  }
  if (e.key === 'Escape' && !modal) {
    if (paletteOpen()) closePalette();
    else if (guideShown()) hideGuide();
    else if (drawerOpen()) {
      const inside = $('tm-open').contains(el);
      closeDrawer();
      if (inside && styleHas('strip')) $('tray-tg')?.focus({ preventScroll: true }); // the tray turns hidden: focus must not fall to the body
    }
    else if (query && !typing) {
      clearSearch();
      render();
    }
  }
});

// ---------- First paint and entrance ----------

await render({ first: true });
performance.mark('tm:rendered');
if (arrive) {
  $('tm').classList.add('arrive');
  sky?.warp(motionLevel() === 'full' ? 1100 : 800);
}
$('tm').classList.add('ready');
renderTabs();
showModules(modules, { animate: true });
autoShowGuide(arrive || welcome ? 2200 : 1700);
