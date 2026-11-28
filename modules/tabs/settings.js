// Tab Manager section of the settings page: close after saving, JSON backup and bookmark import.
// Backup logic is shared with the dashboard palette (dashboard/backup.js).
import { h, row, tagRows, toggleRow, button, rowMsg, showMsg } from '../../core/settings-ui.js';
import { runOp, loadData, onDataChanged } from './common.js';
import { exportData, readImportFile, importData, importBookmarks } from './dashboard/backup.js';
import { askImportMode } from './dashboard/dialogs.js';
import { getModuleStates, onModuleStatesChanged } from '../../core/modules.js';
import { t, tn } from '../../core/i18n.js';

export const summary = { sub: t('tm_set_sub'), desc: t('tm_set_desc') };

export async function render(root, ctx) {
  const data = await loadData();

  const closeAfter = toggleRow(ctx, {
    id: 'close-after-save', title: t('tm_close_after'), checked: data.settings.closeAfterSave,
    desc: t('tm_set_close_desc'),
    save: (on) => runOp({ type: 'settings/update', settings: { closeAfterSave: on } }),
  });
  onDataChanged((next) => { closeAfter.input.checked = next.settings.closeAfterSave; });

  // ---------- backup ----------
  const file = h('input', { type: 'file', id: 'import-file', accept: '.json,application/json', hidden: true });
  const backup = row({
    title: t('tm_set_backup_title'),
    desc: t('tm_set_backup_desc'),
    control: h('span', { class: 'btn-row' },
      button(t('tm_set_export_json'), { id: 'export-json', ic: 'download' }),
      button(t('tm_set_import_json'), { id: 'import-json', ic: 'upload' }),
      file),
    extra: t('tm_set_backup_kw'),
  });
  const backupMsg = rowMsg(backup);
  backup.querySelector('#export-json').addEventListener('click', async () => {
    exportData(await loadData());
    ctx.toast(t('tm_set_exported'), { icon: 'download' });
  });
  backup.querySelector('#import-json').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const picked = file.files[0];
    file.value = '';
    if (!picked) return;
    showMsg(backupMsg, '');
    let incoming;
    try {
      incoming = await readImportFile(picked);
    } catch (err) {
      return showMsg(backupMsg, t('tm_err_read_file', err.message));
    }
    const mode = await askImportMode(picked.name);
    if (!mode) return;
    const result = await importData(incoming, mode);
    if (!result?.ok) return showMsg(backupMsg, result?.error || t('tm_import_failed'));
    ctx.markSaved();
    ctx.toast(t('tm_data_imported'), { icon: 'upload' });
  });

  // ---------- bookmarks ----------
  const bookmarks = row({
    title: t('tm_import_bookmarks'),
    desc: t('tm_set_bm_desc'),
    control: button(t('tm_set_bm_btn'), { id: 'import-bookmarks', ic: 'folder' }),
    extra: t('tm_set_bm_kw'),
  });
  // Called straight from the click: the permission request needs the user gesture.
  bookmarks.querySelector('#import-bookmarks').addEventListener('click', async () => {
    showMsg(rowMsg(bookmarks), '');
    const result = await importBookmarks();
    if (!result?.ok) return showMsg(rowMsg(bookmarks), result?.error || t('tm_bm_import_failed'));
    ctx.markSaved();
    ctx.toast(tn('tm_bm_imported', result.count), { icon: 'upload' });
  });

  const openButton = button(t('tm_set_open_dash'), { id: 'open-dashboard', ic: 'layers', onclick: () => location.assign(chrome.runtime.getURL('modules/tabs/newtab.html')) });
  const dashboard = row({
    title: t('tm_set_dash_title'),
    desc: t('tm_set_dash_desc'),
    control: openButton,
  });
  // The dashboard only opens while Tab Manager is on (follows the module switch live).
  const syncOpen = (on) => {
    openButton.disabled = !on;
    if (on) openButton.removeAttribute('title');
    else openButton.title = t('tm_off_title');
  };
  syncOpen((await getModuleStates()).tabs);
  onModuleStatesChanged((states) => syncOpen(states.tabs));

  tagRows({ close: closeAfter, backup, bookmarks, dashboard });
  root.replaceChildren(closeAfter.item, backup, bookmarks, dashboard);
}
