// Screenshot section of the settings page: default download format and where to change the shortcut.
import { cleanSettings } from './store.js';
import { row, rowMsg, showMsg, errorText, segment, button } from '../../core/settings-ui.js';

export const summary = {
  sub: 'Format, pintasan',
  desc: 'Screenshot area, layar, atau satu halaman penuh lewat klik kanan, lalu edit, salin, atau unduh.',
};

export async function render(root, ctx) {
  const got = await ctx.send('sh:getSettings');
  const settings = got?.ok ? got.settings : cleanSettings();
  const fmtItem = row({ title: 'Format unduhan', desc: 'PNG tajam untuk teks dan UI; JPG lebih kecil untuk foto. Salin selalu memakai PNG.', extra: 'format png jpg unduh' });
  if (!got?.ok) showMsg(rowMsg(fmtItem), errorText(got));
  fmtItem.append(segment({
    id: 'sh-format', label: 'Format unduhan', options: [['png', 'PNG'], ['jpg', 'JPG']], value: settings.format,
    onPick: async (v) => {
      showMsg(rowMsg(fmtItem), '');
      const r = await ctx.send('sh:saveSettings', { patch: { format: v } });
      if (!r?.ok) { showMsg(rowMsg(fmtItem), errorText(r)); return false; }
      ctx.markSaved();
      return true;
    },
  }).el);
  const keyRow = row({
    title: 'Pintasan Pilih area',
    desc: 'Bawaan Alt+Shift+P. Klik kanan di halaman → Screenshot… untuk semua mode.',
    control: button('Ubah pintasan', { id: 'sh-keys', ic: 'external', onclick: () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }) }),
    extra: 'pintasan shortcut keyboard alt shift p',
  });
  root.replaceChildren(fmtItem, keyRow);
}
