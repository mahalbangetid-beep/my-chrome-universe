// Screenshot service worker: the right-click item, the Alt+Shift+P shortcut, every captureVisibleTab
// call, full-page stitching, and handing images to the editor tab through IndexedDB.
import { LIMITS, SETTINGS_KEY, cleanSettings, cleanShapes, scrollSteps, stitchPlan, pageCap } from './store.js';
import { putShot } from './idb.js';
import { isModuleEnabled } from '../../core/modules.js';
import { guardAction, messageAllowed, senderAllowed } from '../../core/gate.js';
import { registerMenuProvider } from '../../core/menus.js';

const SCRIPT = ['ui/styles.js', 'modules/shot/content.js']; // the registry first: content.js reads its CSS path from it
const MENU_ID = 'sh-start';
const WEB = ['http://*/*', 'https://*/*'];
const NOT_HERE = { ok: false, error: 'Halaman ini tidak bisa di-screenshot.' };
const OFF = { ok: false, error: 'Screenshot sedang nonaktif.' };
const MAX_DATA_URL = 40 * 1024 * 1024;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isWeb = (url) => /^https?:\/\//i.test(url || '') && !/^https:\/\/chromewebstore\.google\.com\//i.test(url) && !/^https:\/\/chrome\.google\.com\/webstore/i.test(url);
const tell = (tabId, message) => chrome.tabs.sendMessage(tabId, message, { frameId: 0 }).catch(() => null);
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };

async function ensureScript(tabId) {
  if ((await tell(tabId, { type: 'sh:ping' }))?.ok) return true;
  try {
    await chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: SCRIPT });
    return true;
  } catch {
    return false;
  }
}

export async function startInTab(tabId, mode) {
  if (!(await isModuleEnabled('shot'))) return OFF;
  if (!(await guardAction())) return { ok: false, error: 'locked' };
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab || !isWeb(tab.url)) return NOT_HERE;
  if (!(await ensureScript(tabId))) return NOT_HERE;
  return (await tell(tabId, { type: 'sh:start', mode: ['area', 'visible', 'full'].includes(mode) ? mode : null })) || NOT_HERE;
}

// captureVisibleTab is rate-limited by Chrome (about 2 per second); calls are spaced here.
let lastCapture = 0;
async function capture(windowId) {
  const wait = lastCapture + LIMITS.captureGapMs - Date.now();
  if (wait > 0) await sleep(wait);
  lastCapture = Date.now();
  return chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
}

const toBlob = async (dataUrl) => (await fetch(dataUrl)).blob();

async function openEditor(tab, blob, shapes = []) {
  const id = await putShot({ blob, shapes, host: hostOf(tab.url), title: tab.title || '' });
  await chrome.tabs.create({ url: chrome.runtime.getURL(`modules/shot/editor.html?id=${id}`), index: tab.index + 1, openerTabId: tab.id });
}

const fromActiveTab = (sender) => sender?.tab && sender.frameId === 0 && sender.tab.active && isWeb(sender.tab.url);

async function fullPage(tab) {
  const m = await tell(tab.id, { type: 'sh:measure' });
  if (!m?.viewH) return { ok: false, error: 'Halaman tidak menjawab.' };
  const cap = pageCap(m.dpr);
  const total = Math.min(m.pageH, cap);
  const steps = scrollSteps(m.pageH, m.viewH, cap);
  const reached = [];
  const frames = [];
  let keep = false; // frames are released unless they go on to be stitched
  try {
    for (const [i, y] of steps.entries()) {
      const r = await tell(tab.id, { type: 'sh:scrollTo', y, hideFixed: i > 0 });
      if (!r || r.cancelled) return { ok: false, cancelled: true };
      // captureVisibleTab takes whatever tab is in front: stop if the viewer switched away.
      const now = await chrome.tabs.get(tab.id).catch(() => null);
      if (!now?.active || now.windowId !== tab.windowId) return { ok: false, cancelled: true, error: 'Dibatalkan karena pindah tab.' };
      chrome.action.setBadgeText({ tabId: tab.id, text: `${i + 1}/${steps.length}` }).catch(() => {});
      frames.push(await createImageBitmap(await toBlob(await capture(tab.windowId))));
      reached.push({ y: r.y });
    }
    // An Esc pressed during the last capture still cancels.
    if ((await tell(tab.id, { type: 'sh:cancelled' }))?.cancelled) return { ok: false, cancelled: true };
    keep = true;
  } finally {
    await tell(tab.id, { type: 'sh:restore' });
    chrome.action.setBadgeText({ tabId: tab.id, text: '' }).catch(() => {});
    if (!keep) for (const f of frames) f.close();
  }
  const dpr = frames[0].width / m.viewW;
  const canvas = new OffscreenCanvas(frames[0].width, Math.round(total * dpr));
  const ctx = canvas.getContext('2d');
  for (const p of stitchPlan(reached, m.viewH, total, dpr)) {
    const f = frames[p.i];
    ctx.drawImage(f, 0, p.sy, f.width, p.h, 0, p.dy, f.width, p.h);
  }
  for (const f of frames) f.close();
  if (m.pageH > cap) tell(tab.id, { type: 'sh:toast', text: `Halaman terlalu panjang; diambil ${cap.toLocaleString('id-ID')} px pertama.` });
  await openEditor(tab, await canvas.convertToBlob({ type: 'image/png' }));
  return { ok: true };
}

export const handlers = {
  async 'sh:start'({ tabId, mode }) {
    return startInTab(tabId, mode);
  },

  async 'sh:capture'(message, sender) {
    if (!(await isModuleEnabled('shot'))) return OFF;
    if (!fromActiveTab(sender)) return NOT_HERE;
    return { ok: true, dataUrl: await capture(sender.tab.windowId) };
  },

  async 'sh:visible'(message, sender) {
    if (!(await isModuleEnabled('shot'))) return OFF;
    if (!fromActiveTab(sender)) return NOT_HERE;
    await openEditor(sender.tab, await toBlob(await capture(sender.tab.windowId)));
    return { ok: true };
  },

  async 'sh:openEditor'({ dataUrl, shapes }, sender) {
    if (!(await isModuleEnabled('shot'))) return OFF;
    if (!sender?.tab || !isWeb(sender.tab.url)) return NOT_HERE;
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,') || dataUrl.length > MAX_DATA_URL) return { ok: false, error: 'Gambar tidak valid.' };
    await openEditor(sender.tab, await toBlob(dataUrl), cleanShapes(shapes));
    return { ok: true };
  },

  async 'sh:fullStart'(message, sender) {
    if (!(await isModuleEnabled('shot'))) return OFF;
    if (!fromActiveTab(sender)) return NOT_HERE;
    return fullPage(sender.tab);
  },

  async 'sh:getSettings'() {
    return { ok: true, settings: cleanSettings((await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY]) };
  },

  async 'sh:saveSettings'({ patch }) {
    const settings = cleanSettings({ ...(await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY], ...(patch || {}) });
    await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
    return { ok: true, settings };
  },
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const type = message?.type;
  if (typeof type !== 'string' || !Object.hasOwn(handlers, type)) return false;
  if (!senderAllowed(sender, type)) {
    sendResponse({ ok: false, error: 'forbidden' });
    return false;
  }
  (async () => {
    if (!(await messageAllowed(type))) return { ok: false, error: 'locked' };
    return handlers[type](message, sender);
  })()
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});

// ---------- menu & shortcut ----------

registerMenuProvider('shot', async () => [
  { id: MENU_ID, title: 'Screenshot…', contexts: ['page', 'selection', 'image', 'link'], documentUrlPatterns: WEB },
]);

// The menu and the shortcut have no UI of their own: a failure shows as "!" on the toolbar icon.
async function startOrFlag(tab, mode) {
  const r = await startInTab(tab.id, mode);
  if (r?.ok || r?.error === 'locked') return;
  chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#FF8FA8' }).catch(() => {});
  chrome.action.setBadgeText({ tabId: tab.id, text: '!' }).catch(() => {});
  chrome.action.setTitle({ tabId: tab.id, title: r?.error || 'Screenshot gagal.' }).catch(() => {});
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId: tab.id, text: '' }).catch(() => {});
    chrome.action.setTitle({ tabId: tab.id, title: chrome.runtime.getManifest().action.default_title }).catch(() => {});
  }, 4000);
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID && tab?.id) startOrFlag(tab, null);
});

chrome.commands?.onCommand.addListener((command, tab) => {
  if (command === 'screenshot-area' && tab?.id) startOrFlag(tab, 'area');
});
