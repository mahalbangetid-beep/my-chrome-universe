// Right-click unlock service worker: keeps main.js + unlock.css registered on every website except
// the excluded ones (excludeMatches, so excluded sites never run any of it).
import { SETTINGS_KEY, DEFAULT_OFF, cleanSettings, excludeMatches, isOff, toggleSite } from './store.js';
import { isModuleEnabled, onModuleStatesChanged } from '../../core/modules.js';
import { messageAllowed, senderAllowed } from '../../core/gate.js';
import { t } from '../../core/i18n.js';

const ID = 'un-main';
const readSettings = async () => cleanSettings((await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY]);
const hostOf = (url) => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname : ''; } catch { return ''; } };

// One at a time: overlapping runs would unregister/register the same script id twice.
let syncQueue = Promise.resolve();
function sync() {
  const run = syncQueue.then(doSync);
  syncQueue = run.catch(() => {});
  return run;
}

async function doSync() {
  const on = await isModuleEnabled('unlock');
  const { offSites } = await readSettings();
  const registered = (await chrome.scripting.getRegisteredContentScripts({ ids: [ID] })).length > 0;
  if (registered) await chrome.scripting.unregisterContentScripts({ ids: [ID] });
  if (!on) return;
  await chrome.scripting.registerContentScripts([{
    id: ID, matches: ['http://*/*', 'https://*/*'], excludeMatches: excludeMatches(offSites),
    js: ['modules/unlock/main.js'], css: ['modules/unlock/unlock.css'], world: 'MAIN', runAt: 'document_start', allFrames: true,
    matchOriginAsFallback: true, // about:blank / srcdoc frames of a matching site
  }]);
}

async function save(settings) {
  const clean = cleanSettings(settings);
  await chrome.storage.local.set({ [SETTINGS_KEY]: clean });
  await sync();
  return clean;
}

export const handlers = {
  async 'un:getState'({ tabId } = {}) {
    const settings = await readSettings();
    const tab = tabId != null ? await chrome.tabs.get(tabId).catch(() => null) : null;
    const host = hostOf(tab?.url);
    return { ok: true, settings, host, off: !!host && isOff(settings.offSites, host) };
  },
  async 'un:toggleSite'({ host }) {
    if (!cleanSettings({ offSites: [host] }).offSites.length) return { ok: false, error: t('un_err_bad_site') };
    const { offSites } = await readSettings();
    // A site covered by a listed parent domain is switched back on by removing that parent entry.
    const parent = offSites.find((s) => host === s || host.endsWith(`.${s}`));
    return { ok: true, settings: await save({ offSites: parent ? offSites.filter((s) => s !== parent) : toggleSite(offSites, host) }) };
  },
  async 'un:removeSite'({ host }) {
    const { offSites } = await readSettings();
    return { ok: true, settings: await save({ offSites: offSites.filter((s) => s !== host) }) };
  },
  async 'un:resetSites'() {
    return { ok: true, settings: await save({ offSites: DEFAULT_OFF }) };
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

onModuleStatesChanged(() => { sync().catch(() => {}); });
chrome.runtime.onInstalled.addListener(() => { sync().catch(() => {}); });
chrome.runtime.onStartup.addListener(() => { sync().catch(() => {}); });
