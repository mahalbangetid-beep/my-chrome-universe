// Translate & summarize panel in the toolbar popup: today's spend, this site on/off, translate now.
import { getModuleStates } from '../../core/modules.js';
import { loadStyles, offNotice, favTile } from '../../core/panel.js';
import { errorText } from '../../core/dom.js';
import { hydrateIcons, ic } from '../../ui/icons.js';
import { t, applyI18n } from '../../core/i18n.js';

const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, ...payload });
const usd = (n) => `$${(Number(n) || 0).toFixed(n < 0.1 ? 4 : 2)}`;

const MARKUP = `
  <div class="tr-page" style="--i:0"><span id="tr-fav"></span><div class="grow"><b id="tr-host"></b><span id="tr-spend"></span></div></div>
  <p class="mcu-status tr-info" id="tr-info" role="status" hidden></p>
  <button class="btn primary block rp" type="button" id="tr-now" style="--i:1"><i data-ic="globe"></i><span data-i18n="tr_translate_page">Translate this page</span></button>
  <button class="btn ghost block sm rp" type="button" id="tr-site" style="--i:2"></button>
  <p class="mcu-msg" id="tr-msg" role="alert"></p>
  <button class="btn ghost block sm rp" type="button" id="tr-settings" style="--i:3"><i data-ic="sliders"></i><span data-i18n="tr_open_settings">Set up Translate &amp; Summarize</span></button>
`;

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

export async function status() {
  if (!(await getModuleStates()).translate) return t('tr_status_off');
  const state = await send('tr:getState');
  if (!state?.ok) return t('tr_status_on');
  if (!state.hasKey) return t('tr_status_need_key');
  return state.spendToday >= state.settings.dailyUsd ? t('tr_status_limit') : t('tr_status_on');
}

export async function render(root) {
  await loadStyles('panel/translate');
  if (!(await getModuleStates()).translate) return void root.replaceChildren(offNotice());
  const tab = await activeTab();
  let state = await send('tr:getState', { tabId: tab?.id });
  if (!root.isConnected) return;

  const template = document.createElement('template');
  template.innerHTML = MARKUP;
  applyI18n(template.content);
  hydrateIcons(template.content);
  root.replaceChildren(template.content);
  const $ = (id) => root.querySelector(`#${id}`);
  const msg = $('tr-msg');
  const info = (text) => { $('tr-info').hidden = !text; $('tr-info').textContent = text || ''; };

  $('tr-fav').replaceWith(favTile(tab?.url || '', state?.host || tab?.title || '?'));
  $('tr-settings').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('options.html#translate') }));

  const paint = () => {
    const s = state?.settings;
    $('tr-host').textContent = state?.host || tab?.title || t('tr_this_tab');
    $('tr-spend').textContent = s ? t('tr_spend_today', usd(state.spendToday), usd(s.dailyUsd)) : '';
    const web = !!state?.host && !state.host.endsWith('youtube.com');
    $('tr-now').disabled = !state?.hasKey || !web;
    $('tr-site').disabled = !web;
    $('tr-site').innerHTML = `${ic(state?.siteExcluded ? 'play' : 'pause')}<span></span>`;
    $('tr-site').lastElementChild.textContent = t(state?.siteExcluded ? 'tr_auto_site' : 'tr_skip_site');
    if (!state?.ok) msg.textContent = errorText(state, t('tr_err_read_settings'));
    else if (!state.hasKey) info(t('tr_info_need_key'));
    else if (state.host.endsWith('youtube.com')) info(t('tr_info_youtube'));
    else if (!web) info(t('tr_info_web_only'));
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
    if (!r?.ok) msg.textContent = errorText(r, t('tr_err_translate_failed'));
    else info(t('tr_info_translating_page'));
  });
}
