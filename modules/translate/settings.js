// Translate & summarize section of the settings page: API key, language, daily cap, switches,
// excluded sites, cache. The full key is never sent back here; only a masked form.
import { h, row, tagRows, rowMsg, showMsg, errorText, toggleRow, button } from '../../core/settings-ui.js';
import { t, LOCALE } from '../../core/i18n.js';
import { TARGET_LANGS } from './store.js';

export const summary = {
  sub: t('tr_set_sub'),
  desc: t('tr_set_desc'),
};

const names = new Intl.DisplayNames([LOCALE], { type: 'language' });

export async function render(root, ctx) {
  let state = await ctx.send('tr:getState');
  const settings = state.settings;

  const save = async (item, patch) => {
    showMsg(rowMsg(item), '');
    const result = await ctx.send('tr:saveSettings', { patch });
    if (!result?.ok) {
      showMsg(rowMsg(item), errorText(result));
      return false;
    }
    ctx.markSaved();
    return result.settings;
  };

  // ---------- API key ----------
  const keyInput = h('input', { class: 'input', type: 'password', id: 'tr-key', autocomplete: 'off', spellcheck: 'false', 'aria-label': t('tr_key_title') });
  const keyItem = row({
    title: t('tr_key_title'),
    desc: t('tr_key_desc'),
    extra: t('tr_key_extra'),
  });
  const keySave = button(t('tr_key_save'), { id: 'tr-key-save', ic: 'check', cls: 'btn primary sm rp' });
  const keyClear = button(t('tr_key_clear'), { id: 'tr-key-clear', ic: 'trash', cls: 'btn ghost danger sm rp' });
  // One line under the key row: the notice after a recovery lost the key, the warning while Browser Lock is off, or the encrypted note.
  const keyNote = h('span', { class: 'item-desc', id: 'tr-key-note' });
  keyItem.querySelector('.item-text').insertBefore(keyNote, rowMsg(keyItem));
  const paintKey = () => {
    keyInput.value = '';
    keyInput.placeholder = state.hasKey ? t('tr_key_saved', state.maskedKey || '••••') : 'sk-ant-…';
    keyClear.disabled = !state.hasKey;
    keyNote.textContent = state.keyCleared ? t('tr_key_cleared')
      : !state.hasKey ? ''
        : state.keyProtected ? t('tr_key_protected')
          : state.lockOn ? t('tr_key_pending') : t('tr_key_unprotected');
    keyNote.hidden = !keyNote.textContent; // no text, no space: the row keeps its height
  };
  const setKey = async (key) => {
    showMsg(rowMsg(keyItem), '');
    const r = await ctx.send('tr:setKey', { key });
    if (!r?.ok) return showMsg(rowMsg(keyItem), errorText(r));
    state = await ctx.send('tr:getState');
    paintKey();
    ctx.markSaved();
  };
  keySave.addEventListener('click', () => setKey(keyInput.value));
  keyInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') setKey(keyInput.value); });
  keyClear.addEventListener('click', () => setKey(''));
  keyItem.append(h('div', { class: 'tr-key-row' }, keyInput, keySave, keyClear));
  paintKey();

  // ---------- language & cap ----------
  const langSelect = h('select', { class: 'input', id: 'tr-lang', 'aria-label': t('tr_lang_title') },
    TARGET_LANGS.map((l) => h('option', { value: l, selected: l === settings.lang }, `${names.of(l)} (${l})`)));
  const langItem = row({ title: t('tr_lang_title'), desc: t('tr_lang_desc'), control: langSelect, extra: t('tr_lang_extra') });
  langSelect.addEventListener('change', () => save(langItem, { lang: langSelect.value }));

  const capInput = h('input', { class: 'input', type: 'number', id: 'tr-cap', min: '0.01', max: '50', step: '0.05', value: String(settings.dailyUsd), 'aria-label': t('tr_cap_aria') });
  const capItem = row({
    title: t('tr_cap_title'),
    desc: t('tr_cap_desc', `$${(state.spendToday || 0).toFixed(4)}`),
    control: capInput, extra: t('tr_cap_extra'),
  });
  capInput.addEventListener('change', async () => {
    const saved = await save(capItem, { dailyUsd: Number(capInput.value) });
    if (saved) capInput.value = String(saved.dailyUsd); // the clamped value that was kept
  });

  const subRow = toggleRow(ctx, {
    id: 'tr-subtitles', title: t('tr_subs_title'), checked: settings.subtitles,
    desc: t('tr_subs_desc'),
    save: (on) => ctx.send('tr:saveSettings', { patch: { subtitles: on } }),
  });
  const artRow = toggleRow(ctx, {
    id: 'tr-articles', title: t('tr_art_title'), checked: settings.articles,
    desc: t('tr_art_desc'),
    save: (on) => ctx.send('tr:saveSettings', { patch: { articles: on } }),
  });

  // ---------- excluded sites ----------
  const siteList = h('ul', { class: 'tr-sites', id: 'tr-sites' });
  const sitesItem = row({ title: t('tr_sites_title'), desc: t('tr_sites_desc'), block: true, extra: t('tr_sites_extra') });
  const paintSites = (sites) => {
    siteList.replaceChildren(...(sites.length ? sites.map((s) => h('li', {}, h('span', {}, s),
      button(t('tr_site_remove'), { cls: 'btn ghost sm rp', onclick: async () => {
        const r = await ctx.send('tr:toggleSite', { host: s });
        if (!r?.ok) return showMsg(rowMsg(sitesItem), errorText(r));
        paintSites(r.settings.excludedSites);
        ctx.markSaved();
      } }))) : [h('li', { class: 'st-empty' }, t('tr_sites_empty'))]));
  };
  paintSites(settings.excludedSites);
  sitesItem.append(siteList);

  // ---------- cache ----------
  const cacheItem = row({
    title: t('tr_cache_title'),
    desc: t('tr_cache_desc'),
    control: button(t('tr_cache_clear'), { id: 'tr-clear', ic: 'trash', cls: 'btn ghost danger sm rp', onclick: async () => {
      const r = await ctx.send('tr:clearCache');
      if (!r?.ok) return showMsg(rowMsg(cacheItem), errorText(r));
      ctx.markSaved();
    } }),
    extra: t('tr_cache_extra'),
  });

  const style = h('style', {}, '#tr-key-note[hidden]{display:none}.tr-key-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tr-key-row .input{flex:1;min-width:180px}'
    + '.tr-sites{display:flex;flex-direction:column;gap:4px;margin-top:8px;padding:0;list-style:none}.tr-sites li{display:flex;justify-content:space-between;align-items:center;gap:8px}');
  tagRows({ key: keyItem, lang: langItem, cap: capItem, subtitles: subRow, articles: artRow, sites: sitesItem, cache: cacheItem });
  root.replaceChildren(style, keyItem, langItem, capItem, subRow.item, artRow.item, sitesItem, cacheItem);
}
