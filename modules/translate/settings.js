// Translate & summarize section of the settings page: API key, language, daily cap, switches,
// excluded sites, cache. The full key is never sent back here; only a masked form.
import { h, row, tagRows, rowMsg, showMsg, errorText, toggleRow, button } from '../../core/settings-ui.js';

export const summary = {
  sub: 'API key, bahasa, batas biaya',
  desc: 'Terjemahan subtitle YouTube, ringkasan ke Catatan Tempel, dan terjemahan artikel memakai Claude Haiku.',
};

const LANGS = ['id', 'en', 'ms', 'ja', 'ko', 'zh', 'ar', 'es', 'fr', 'de'];
const names = new Intl.DisplayNames(['id'], { type: 'language' });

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
  const keyInput = h('input', { class: 'input', type: 'password', id: 'tr-key', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'API key Claude' });
  const keyItem = row({
    title: 'API key Claude',
    desc: 'Disimpan hanya di browser ini dan hanya dipakai oleh extension untuk memanggil Claude. Jangan bagikan profil Chrome ini.',
    extra: 'api key kunci anthropic claude',
  });
  const keySave = button('Simpan', { id: 'tr-key-save', ic: 'check', cls: 'btn primary sm rp' });
  const keyClear = button('Hapus', { id: 'tr-key-clear', ic: 'trash', cls: 'btn ghost danger sm rp' });
  const paintKey = () => {
    keyInput.value = '';
    keyInput.placeholder = state.hasKey ? `Tersimpan: ${state.maskedKey}` : 'sk-ant-…';
    keyClear.disabled = !state.hasKey;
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
  const langSelect = h('select', { class: 'input', id: 'tr-lang', 'aria-label': 'Bahasa tujuan' },
    LANGS.map((l) => h('option', { value: l, selected: l === settings.lang }, `${names.of(l)} (${l})`)));
  const langItem = row({ title: 'Bahasa tujuan', desc: 'Subtitle, ringkasan, dan artikel diterjemahkan ke bahasa ini.', control: langSelect, extra: 'bahasa language' });
  langSelect.addEventListener('change', () => save(langItem, { lang: langSelect.value }));

  const capInput = h('input', { class: 'input', type: 'number', id: 'tr-cap', min: '0.01', max: '50', step: '0.05', value: String(settings.dailyUsd), 'aria-label': 'Batas biaya harian dalam dolar' });
  const capItem = row({
    title: 'Batas biaya harian (USD)',
    desc: `Setelah batas ini, tidak ada panggilan ke Claude sampai besok. Pemakaian hari ini: $${(state.spendToday || 0).toFixed(4)}.`,
    control: capInput, extra: 'biaya batas budget harga dolar',
  });
  capInput.addEventListener('change', async () => {
    const saved = await save(capItem, { dailyUsd: Number(capInput.value) });
    if (saved) capInput.value = String(saved.dailyUsd); // the clamped value that was kept
  });

  const subRow = toggleRow(ctx, {
    id: 'tr-subtitles', title: 'Subtitle YouTube terjemahan', checked: settings.subtitles,
    desc: 'Video berbahasa asing yang punya transkrip mendapat tombol Terjemahkan subtitle dan Ringkas. Biaya hanya saat diklik; video yang sudah pernah diterjemahkan langsung tampil. Video musik dilewati.',
    save: (on) => ctx.send('tr:saveSettings', { patch: { subtitles: on } }),
  });
  const artRow = toggleRow(ctx, {
    id: 'tr-articles', title: 'Tombol terjemah di artikel & X', checked: settings.articles,
    desc: 'Halaman berbahasa asing mendapat tombol Terjemahkan halaman ini; di X, setiap postingan asing mendapat tombol sendiri. Biaya hanya saat diklik. Link dan format tetap.',
    save: (on) => ctx.send('tr:saveSettings', { patch: { articles: on } }),
  });

  // ---------- excluded sites ----------
  const siteList = h('ul', { class: 'tr-sites', id: 'tr-sites' });
  const sitesItem = row({ title: 'Situs yang tidak diterjemahkan', desc: 'Tambahkan lewat tombol di popup saat membuka situsnya.', block: true, extra: 'situs kecuali exclude' });
  const paintSites = (sites) => {
    siteList.replaceChildren(...(sites.length ? sites.map((s) => h('li', {}, h('span', {}, s),
      button('Hapus', { cls: 'btn ghost sm rp', onclick: async () => {
        const r = await ctx.send('tr:toggleSite', { host: s });
        if (!r?.ok) return showMsg(rowMsg(sitesItem), errorText(r));
        paintSites(r.settings.excludedSites);
        ctx.markSaved();
      } }))) : [h('li', { class: 'st-empty' }, 'Belum ada.')]));
  };
  paintSites(settings.excludedSites);
  sitesItem.append(siteList);

  // ---------- cache ----------
  const cacheItem = row({
    title: 'Cache terjemahan',
    desc: 'Video dan artikel yang sudah diterjemahkan disimpan supaya tidak memakai biaya lagi. Ringkasan tersimpan di Catatan Tempel.',
    control: button('Hapus cache', { id: 'tr-clear', ic: 'trash', cls: 'btn ghost danger sm rp', onclick: async () => {
      const r = await ctx.send('tr:clearCache');
      if (!r?.ok) return showMsg(rowMsg(cacheItem), errorText(r));
      ctx.markSaved();
    } }),
    extra: 'cache hapus',
  });

  const style = h('style', {}, '.tr-key-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tr-key-row .input{flex:1;min-width:180px}'
    + '.tr-sites{display:flex;flex-direction:column;gap:4px;margin-top:8px;padding:0;list-style:none}.tr-sites li{display:flex;justify-content:space-between;align-items:center;gap:8px}');
  tagRows({ key: keyItem, lang: langItem, cap: capItem, subtitles: subRow, articles: artRow, sites: sitesItem, cache: cacheItem });
  root.replaceChildren(style, keyItem, langItem, capItem, subRow.item, artRow.item, sitesItem, cacheItem);
}
