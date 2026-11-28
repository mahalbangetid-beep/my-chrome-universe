// Jalur reads the dashboard top to bottom: title, spaces strip, starred bar, collections, and the open tabs as a tray at the
// bottom edge. Semesta has side rails. The pieces live in one DOM, so while Jalur is on they are moved into its order (focus
// order then equals what is seen) and moved back when Semesta returns; both directions run live on a style switch, as
// options.js's arrange() does. Nothing here changes what a control does.
import { icon } from '../../../ui/icons.js';
import { h } from '../common.js';
import { t } from '../../../core/i18n.js';
import { openDrawer, closeDrawer, drawerOpen } from './open-tabs.js';

const $ = (id) => document.getElementById(id);
const q = (sel, root = document) => root.querySelector(sel);
let strip = null; // null until the first call
let hooks = null; // the elements Jalur adds (empty and hidden while Semesta is on)

function makeHooks() {
  const toggle = h('button', { type: 'button', class: 'tray-tg', id: 'tray-tg', 'aria-expanded': 'false', 'aria-controls': 'windows', onclick: () => (drawerOpen() ? closeDrawer() : openDrawer()) });
  const open = $('tm-open');
  new MutationObserver(() => toggle.setAttribute('aria-expanded', String(open.classList.contains('open')))).observe(open, { attributes: true, attributeFilter: ['class'] });
  return {
    bar: h('div', { class: 'bar', id: 'bar' }),
    tray: h('div', { class: 'tray-bar' }),
    toggle,
    chips: h('ul', { class: 'chips', id: 'chips', 'aria-label': t('tm_chips_aria') }),
    full: h('div', { class: 'tray-full' }, h('div', { class: 'tray-full-in' })),
  };
}

// on: Jalur's order, else Semesta's (which is the DOM as written, so the first call with false has nothing to do).
// Returns true when the DOM was moved.
export function arrangeLayout(on) {
  if (on === strip || (strip === null && !on)) {
    strip = on;
    return false;
  }
  const first = strip === null;
  strip = on;
  const focused = document.activeElement;
  hooks ||= makeHooks();

  const rail = q('.tm-rail');
  const main = $('tm-main');
  const content = $('tm-content');
  const head = $('main-head');
  const greet = q('.greet', rail) || q('.greet', head);
  const railHead = q('.rail-head', rail);
  const starredHead = q('.starred-head');
  const railNotes = $('rail-notes');
  const railTag = q('.zone-tag', rail);
  const mainTag = q(':scope > .zone-tag', main) || q('.zone-tag', hooks.bar);
  const actions = [$('main-actions'), $('notes-actions'), $('search-actions')];
  const open = $('tm-open');
  const openHead = q('.open-head', open);
  const saveBox = q('.save-box', open);
  const checkbox = q('.check', saveBox) || q('.check', hooks.tray);
  const openTag = q('.zone-tag', open);
  const topTag = q('.tm-top > .zone-tag') || q('.zone-tag', $('open-palette'));
  const full = hooks.full.firstElementChild;

  if (strip) {
    content.insertBefore(rail, $('cols'));
    content.insertBefore(hooks.bar, $('cols'));
    head.append(greet);
    rail.append($('space-list'), railHead, railNotes, railTag);
    hooks.bar.append(starredHead, $('starred'), ...actions, mainTag);
    hooks.toggle.replaceChildren(icon('chevronDown'), `${t('tm_open_tabs')} `, $('open-count'));
    hooks.tray.append(hooks.toggle, hooks.chips, $('dedupe'), checkbox, $('save-session'));
    full.append($('windows'), q('.drag-hint', open) || q('.drag-hint', full));
    open.replaceChildren(hooks.tray, hooks.full, openHead, saveBox, openTag);
    $('open-palette').append(topTag);
  } else {
    $('tm').insertBefore(rail, main);
    rail.append(greet, railHead, $('space-list'), starredHead, $('starred'), railNotes, railTag);
    head.append(...actions);
    main.append(mainTag);
    q('h3', openHead).append($('open-count'));
    openHead.append($('dedupe'));
    saveBox.append($('save-session'), checkbox);
    open.replaceChildren(openHead, saveBox, $('windows'), q('.drag-hint', full), openTag);
    q('.tm-top').append(topTag);
  }
  hooks.bar.hidden = !strip;
  hooks.tray.hidden = !strip;
  hooks.chips.hidden = !strip;
  hooks.full.hidden = !strip;
  rail.setAttribute('aria-label', t('tm_spaces'));
  if (!first && focused && focused !== document.body && focused.isConnected) focused.focus({ preventScroll: true });
  return true;
}
