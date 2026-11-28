// Right-click unlock section of the settings page: the excluded sites list.
import { h, row, rowMsg, showMsg, errorText, button } from '../../core/settings-ui.js';

export const summary = {
  sub: 'Situs dikecualikan',
  desc: 'Membuka kembali klik kanan, pilih teks, dan salin di situs yang memblokirnya.',
};

export async function render(root, ctx) {
  let { settings } = await ctx.send('un:getState');
  const list = h('ul', { class: 'un-sites', id: 'un-sites' });
  const item = row({
    title: 'Situs yang dikecualikan',
    desc: 'Di situs ini klik kanan tidak dibuka, biasanya karena situsnya punya menu klik kanan sendiri (editor, chat, peta). Tambahkan lewat popup di situsnya.',
    block: true, extra: 'situs kecuali klik kanan copy',
  });
  const paint = () => {
    list.replaceChildren(...(settings.offSites.length ? settings.offSites.map((s) => h('li', {}, h('span', {}, s),
      button('Hapus', { cls: 'btn ghost sm rp', onclick: async () => {
        const r = await ctx.send('un:removeSite', { host: s });
        if (!r?.ok) return showMsg(rowMsg(item), errorText(r));
        settings = r.settings;
        paint();
        ctx.markSaved();
      } }))) : [h('li', { class: 'st-empty' }, 'Tidak ada. Klik kanan dibuka di semua situs.')]));
  };
  paint();
  const reset = button('Kembalikan daftar bawaan', { id: 'un-reset', ic: 'undo', onclick: async () => {
    const r = await ctx.send('un:resetSites');
    if (!r?.ok) return showMsg(rowMsg(item), errorText(r));
    settings = r.settings;
    paint();
    ctx.markSaved();
  } });
  item.append(list, reset);
  const style = h('style', {}, '.un-sites{display:flex;flex-direction:column;gap:4px;margin:8px 0;padding:0;list-style:none;max-height:260px;overflow:auto}.un-sites li{display:flex;justify-content:space-between;align-items:center;gap:8px}');
  root.replaceChildren(style, item);
}
