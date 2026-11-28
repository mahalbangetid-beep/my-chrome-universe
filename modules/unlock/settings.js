// Right-click unlock section of the settings page: the excluded sites list.
import { t } from '../../core/i18n.js';
import { h, row, rowMsg, showMsg, errorText, button } from '../../core/settings-ui.js';

export const summary = {
  sub: t('un_set_sub'),
  desc: t('un_set_desc'),
};

export async function render(root, ctx) {
  let { settings } = await ctx.send('un:getState');
  const list = h('ul', { class: 'un-sites', id: 'un-sites' });
  const item = row({
    title: t('un_list_title'),
    desc: t('un_list_desc'),
    block: true, extra: t('un_list_kw'),
  });
  const paint = () => {
    list.replaceChildren(...(settings.offSites.length ? settings.offSites.map((s) => h('li', {}, h('span', {}, s),
      button(t('un_remove'), { cls: 'btn ghost sm rp', onclick: async () => {
        const r = await ctx.send('un:removeSite', { host: s });
        if (!r?.ok) return showMsg(rowMsg(item), errorText(r));
        settings = r.settings;
        paint();
        ctx.markSaved();
      } }))) : [h('li', { class: 'st-empty' }, t('un_none'))]));
  };
  paint();
  const reset = button(t('un_reset'), { id: 'un-reset', ic: 'undo', onclick: async () => {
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
