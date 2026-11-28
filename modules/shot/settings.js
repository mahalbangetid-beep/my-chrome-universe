// Screenshot section of the settings page: default download format and where to change the shortcut.
import { cleanSettings } from './store.js';
import { t, LOCALE } from '../../core/i18n.js';
import { row, rowMsg, showMsg, errorText, segment, button } from '../../core/settings-ui.js';

export const summary = {
  sub: t('sh_set_sub'),
  desc: t('sh_set_desc'),
};

export async function render(root, ctx) {
  const got = await ctx.send('sh:getSettings');
  const settings = got?.ok ? got.settings : cleanSettings();
  const fmtItem = row({ title: t('sh_set_format'), desc: t('sh_set_format_desc'), extra: t('sh_set_format_extra') });
  if (!got?.ok) showMsg(rowMsg(fmtItem), errorText(got));
  fmtItem.append(segment({
    id: 'sh-format', label: t('sh_set_format'), options: [['png', 'PNG'], ['jpg', 'JPG']], value: settings.format,
    onPick: async (v) => {
      showMsg(rowMsg(fmtItem), '');
      const r = await ctx.send('sh:saveSettings', { patch: { format: v } });
      if (!r?.ok) { showMsg(rowMsg(fmtItem), errorText(r)); return false; }
      ctx.markSaved();
      return true;
    },
  }).el);
  const keyRow = row({
    title: t('sh_set_key'),
    desc: t('sh_set_key_desc'),
    control: button(t('sh_set_key_btn'), { id: 'sh-keys', ic: 'external', onclick: () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }) }),
    extra: t('sh_set_key_extra'),
  });
  root.replaceChildren(fmtItem, keyRow);
}
