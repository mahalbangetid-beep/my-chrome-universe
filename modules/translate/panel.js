// Translate & summarize panel in the toolbar popup: today's spend, this site on/off, translate now.
import { getModuleStates } from '../../core/modules.js';
import { loadStyles, offNotice, favTile } from '../../core/panel.js';
import { errorText } from '../../core/dom.js';
import { hydrateIcons, ic } from '../../ui/icons.js';

const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, ...payload });
const usd = (n) => `$${(Number(n) || 0).toFixed(n < 0.1 ? 4 : 2)}`;

const MARKUP = `
  <div class="tr-page" style="--i:0"><span id="tr-fav"></span><div class="grow"><b id="tr-host"></b><span id="tr-spend"></span></div></div>
  <p class="mcu-status tr-info" id="tr-info" role="status" hidden></p>
  <button class="btn primary block rp" type="button" id="tr-now" style="--i:1"><i data-ic="globe"></i><span>Terjemahkan halaman ini</span></button>
  <button class="btn ghost block sm rp" type="button" id="tr-site" style="--i:2"></button>
  <p class="mcu-msg" id="tr-msg" role="alert"></p>
  <button class="btn ghost block sm rp" type="button" id="tr-settings" style="--i:3"><i data-ic="sliders"></i><span>Atur Terjemah &amp; Ringkas</span></button>
`;

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

export async function status() {
  if (!(await getModuleStates()).translate) return 'nonaktif';
  const state = await send('tr:getState');
  if (!state?.ok) return 'aktif';
  if (!state.hasKey) return 'perlu API key';
  return state.spendToday >= state.settings.dailyUsd ? 'batas harian tercapai' : 'aktif';
}

export async function render(root) {
  await loadStyles('panel/translate');
  if (!(await getModuleStates()).translate) return void root.replaceChildren(offNotice());
  const tab = await activeTab();
  let state = await send('tr:getState', { tabId: tab?.id });
  if (!root.isConnected) return;

  const template = document.createElement('template');
  template.innerHTML = MARKUP;
  hydrateIcons(template.content);
  root.replaceChildren(template.content);
  const $ = (id) => root.querySelector(`#${id}`);
  const msg = $('tr-msg');
  const info = (text) => { $('tr-info').hidden = !text; $('tr-info').textContent = text || ''; };

  $('tr-fav').replaceWith(favTile(tab?.url || '', state?.host || tab?.title || '?'));
  $('tr-settings').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('options.html#translate') }));

  const paint = () => {
    const s = state?.settings;
    $('tr-host').textContent = state?.host || tab?.title || 'Tab ini';
    $('tr-spend').textContent = s ? `Pemakaian hari ini ${usd(state.spendToday)} dari ${usd(s.dailyUsd)}` : '';
    const web = !!state?.host && !state.host.endsWith('youtube.com');
    $('tr-now').disabled = !state?.hasKey || !web;
    $('tr-site').disabled = !web;
    $('tr-site').innerHTML = state?.siteExcluded
      ? `${ic('play')}<span>Terjemahkan otomatis di situs ini</span>`
      : `${ic('pause')}<span>Jangan terjemahkan situs ini</span>`;
    if (!state?.ok) msg.textContent = errorText(state, 'Gagal membaca pengaturan.');
    else if (!state.hasKey) info('Isi API key Claude di pengaturan supaya fitur ini bisa dipakai.');
    else if (state.host.endsWith('youtube.com')) info('Di YouTube, tombol Terjemahkan subtitle dan Ringkas ada di pojok kanan atas video.');
    else if (!web) info('Hanya halaman situs web (http/https) yang bisa diterjemahkan.');
    else info('');
  };
  paint();

  $('tr-site').addEventListener('click', async () => {
    msg.textContent = '';
    const r = await send('tr:toggleSite', { host: state.host });
    if (!r?.ok) return void (msg.textContent = errorText(r));
    state = await send('tr:getState', { tabId: tab?.id });
    paint();
  });

  $('tr-now').addEventListener('click', async () => {
    msg.textContent = '';
    $('tr-now').disabled = true;
    const r = await send('tr:translatePage', { tabId: tab.id });
    $('tr-now').disabled = false;
    if (!r?.ok) msg.textContent = errorText(r, 'Gagal menerjemahkan.');
    else info('Sedang diterjemahkan di halaman.');
  });
}
