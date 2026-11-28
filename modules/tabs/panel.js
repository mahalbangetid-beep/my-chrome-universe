// Tab Manager panel in the toolbar popup: save the current tab to a collection (or a new
// one), save the whole window, close after saving, open the dashboard.
import { isSavableUrl, INBOX_NAME, findInbox } from './store.js';
import { send, runOp, loadData, h } from './common.js';
import { t, tn } from '../../core/i18n.js';
import { getModuleStates } from '../../core/modules.js';
import { loadStyles, offNotice, favTile } from '../../core/panel.js';
import { hydrateIcons, ic } from '../../ui/icons.js';

const NEW_COLLECTION = '__new__';

const MARKUP = `
  <div class="cur-tab" style="--i:0"><span id="cur-fav"></span><div class="grow"><b id="cur-title"></b><span id="cur-url"></span></div></div>
  <label class="lbl-sm" for="target" style="--i:1">${t('tm_panel_save_to')}</label>
  <div class="select-wrap" style="--i:1"><select id="target"></select><i data-ic="chevronDown"></i></div>
  <input class="input tm-new-name" type="text" id="new-name" placeholder="${t('tm_panel_new_name_ph')}" maxlength="120" style="--i:1" hidden>
  <button class="btn primary block rp" type="button" id="save-tab" style="--i:2"><i data-ic="download"></i><span>${t('tm_save_this_tab')}</span></button>
  <button class="btn ghost block rp" type="button" id="save-session" style="--i:3"><i data-ic="layers"></i><span></span></button>
  <label class="check" style="--i:4"><input type="checkbox" id="close-after"><span class="box"></span>${t('tm_close_after')}</label>
  <button class="btn ghost block sm rp" type="button" id="open-dashboard" style="--i:5"><i data-ic="external"></i>${t('tm_open_manager')}</button>
  <p class="mcu-status" id="status" role="status" style="--i:6"></p>
`;

const shortUrl = (url) => url.replace(/^[a-z]+:\/\/(www\.)?/i, '');
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

export async function status() {
  if (!(await getModuleStates()).tabs) return t('tm_off');
  const data = await loadData();
  return tn('tm_n_collections', data.spaces.reduce((n, space) => n + space.collections.length, 0));
}

export async function render(root) {
  await loadStyles('panel/tabs');
  if (!(await getModuleStates()).tabs) return void root.replaceChildren(offNotice());

  const [data, [tab]] = await Promise.all([loadData(), chrome.tabs.query({ active: true, currentWindow: true })]);
  const windowTabs = tab ? await chrome.tabs.query({ windowId: tab.windowId }) : [];
  if (!root.isConnected) return;

  const template = document.createElement('template');
  template.innerHTML = MARKUP;
  hydrateIcons(template.content);
  root.replaceChildren(template.content);
  const $ = (id) => root.querySelector(`#${id}`);
  const showStatus = (text) => { $('status').textContent = text; };

  const url = tab?.url || '';
  $('cur-fav').replaceWith(favTile(url, hostOf(url) || tab?.title || '?'));
  $('cur-title').textContent = tab?.title || url;
  $('cur-title').title = tab?.title || '';
  $('cur-url').textContent = shortUrl(url);
  $('cur-url').title = url;

  const savable = windowTabs.filter((w) => isSavableUrl(w.url || '')).length;
  $('save-session').querySelector('span').textContent = t('tm_panel_save_all', savable);

  // Collection picker: inbox of the active space first, then every collection grouped by space.
  const select = $('target');
  const inboxName = findInbox(data.spaces.find((s) => s.id === data.activeSpaceId) || data.spaces[0])?.name || INBOX_NAME;
  select.append(h('option', { value: '' }, t('tm_panel_inbox_active', inboxName)));
  const names = new Map();
  for (const space of data.spaces) {
    if (!space.collections.length) continue;
    for (const c of space.collections) names.set(c.id, c.name);
    select.append(h('optgroup', { label: space.name },
      space.collections.map((c) => h('option', { value: c.id }, `${c.starred ? '★ ' : ''}${c.name}`))));
  }
  select.append(h('option', { value: NEW_COLLECTION }, t('tm_panel_new_col_opt')));

  if (!isSavableUrl(url)) {
    $('save-tab').disabled = true;
    select.disabled = true;
    showStatus(t('tm_cant_save_page'));
  }

  select.addEventListener('change', () => {
    $('new-name').hidden = select.value !== NEW_COLLECTION;
    if (!$('new-name').hidden) $('new-name').focus();
  });

  $('close-after').checked = data.settings.closeAfterSave;
  $('close-after').addEventListener('change', (e) => runOp({ type: 'settings/update', settings: { closeAfterSave: e.target.checked } }));

  // Success: the button itself says where the tab went, then the popup closes.
  const done = (button, text) => {
    button.classList.add('done-state');
    button.classList.remove('primary', 'ghost');
    button.innerHTML = `${ic('check')}<span></span>`;
    button.querySelector('span').textContent = text;
    setTimeout(() => window.close(), 1100);
  };

  $('save-tab').addEventListener('click', async () => {
    const button = $('save-tab');
    if (button.classList.contains('done-state')) return;
    const info = { url, title: tab.title };
    let result;
    let target;
    if (select.value === NEW_COLLECTION) {
      target = $('new-name').value.trim() || t('tm_new_collection');
      result = await runOp({ type: 'collection/create', name: target, tabs: [info], index: 0 });
    } else {
      target = names.get(select.value) || inboxName;
      result = await send('tm:saveTab', { tab: info, collectionId: select.value || undefined });
    }
    if (!result?.ok) return showStatus(result?.error || t('tm_save_failed'));
    if ($('close-after').checked) await chrome.tabs.remove(tab.id);
    showStatus(t('tm_tab_saved'));
    done(button, t('tm_saved_in', target));
  });

  $('save-session').addEventListener('click', async () => {
    const button = $('save-session');
    if (button.classList.contains('done-state')) return;
    const result = await send('tm:saveSession', { windowId: tab?.windowId, close: $('close-after').checked });
    if (!result?.ok) return showStatus(result?.error || t('tm_save_failed'));
    showStatus(tn('tm_n_tabs_saved', result.saved));
    done(button, tn('tm_n_tabs_done', result.saved));
  });

  $('open-dashboard').addEventListener('click', async () => {
    await chrome.tabs.create({ url: new URL('./newtab.html', import.meta.url).href });
    window.close();
  });
}
