// Right-click unlock panel in the toolbar popup: is it on for this site, and a switch for it.
import { getModuleStates } from '../../core/modules.js';
import { loadStyles, offNotice, favTile } from '../../core/panel.js';
import { errorText } from '../../core/dom.js';
import { hydrateIcons, ic } from '../../ui/icons.js';

const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, ...payload });

const MARKUP = `
  <div class="un-page" style="--i:0"><span id="un-fav"></span><div class="grow"><b id="un-host"></b><span id="un-state"></span></div></div>
  <button class="btn ghost block sm rp" type="button" id="un-toggle" style="--i:1"></button>
  <p class="mcu-msg" id="un-msg" role="alert"></p>
  <p class="un-foot" style="--i:2">Klik kanan, pilih teks, dan Ctrl+C dibuka kembali di semua situs, kecuali situs yang dikecualikan. Perubahan berlaku setelah halaman dimuat ulang.</p>
`;

export async function status() {
  return (await getModuleStates()).unlock ? 'aktif' : 'nonaktif';
}

export async function render(root) {
  await loadStyles('panel/unlock');
  if (!(await getModuleStates()).unlock) return void root.replaceChildren(offNotice());
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let state = await send('un:getState', { tabId: tab?.id });
  if (!root.isConnected) return;
  const template = document.createElement('template');
  template.innerHTML = MARKUP;
  hydrateIcons(template.content);
  root.replaceChildren(template.content);
  const $ = (id) => root.querySelector(`#${id}`);
  $('un-fav').replaceWith(favTile(tab?.url || '', state?.host || '?'));
  const paint = () => {
    $('un-host').textContent = state?.host || tab?.title || 'Tab ini';
    $('un-state').textContent = !state?.host ? 'Hanya untuk situs web' : state.off ? 'Dikecualikan di situs ini' : 'Aktif di situs ini';
    $('un-toggle').disabled = !state?.host;
    $('un-toggle').innerHTML = state?.off ? `${ic('play')}<span>Aktifkan di situs ini</span>` : `${ic('pause')}<span>Matikan di situs ini</span>`;
  };
  paint();
  $('un-toggle').addEventListener('click', async () => {
    const r = await send('un:toggleSite', { host: state.host });
    if (!r?.ok) return void ($('un-msg').textContent = errorText(r));
    state = await send('un:getState', { tabId: tab?.id });
    paint();
    if (tab?.id) chrome.tabs.reload(tab.id);
  });
}
