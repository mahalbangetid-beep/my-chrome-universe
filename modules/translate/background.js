// Translate & summarize service worker: the only holder of the API key and the only writer of tr:*
// data. Content scripts send text; the page URL always comes from the sender, never the message.
import {
  SETTINGS_KEY, SPEND_KEY, CACHE_INDEX_KEY, CACHE_PREFIX, LIMITS,
  cleanSettings, settingsToStore, defaultLang, validLines, chunk, chunkByChars, ytChunkKey, articleKey, canonicalVideoUrl, today, budgetAllows, addSpend, touchIndex,
} from './store.js';
import { translateBatch, summarize } from './api.js';
import { pageKey, PAGE_PREFIX } from '../notes/store.js';
import { addNote } from '../notes/background.js';
import { isModuleEnabled, onModuleStatesChanged } from '../../core/modules.js';
import { messageAllowed, senderAllowed } from '../../core/gate.js';
import { t } from '../../core/i18n.js';
import * as vault from '../../core/vault.js';
import { APPEARANCE_KEY, readAppearance, sheetHref } from '../../ui/appearance.js';

// Stored in the note text, so old notes of either language still count as "already summarized".
const SUMMARY_PREFIXES = ['Ringkasan: ', 'Summary: ']; // i18n-ok: stored note text
const ARTICLE_CHUNK = 40;
const ARTICLE_CHARS = 4000; // small enough that a chunk comes back in seconds
const YT_MATCHES = ['https://www.youtube.com/*'];

// ---------- storage ----------

let queue = Promise.resolve();
function serial(task) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

const getOne = async (key) => (await chrome.storage.local.get(key))[key];
// A stored language wins; with none stored the target follows the browser's UI language.
const fallbackLang = () => defaultLang(chrome.i18n.getUILanguage());
const readSettings = async () => cleanSettings(await getOne(SETTINGS_KEY), fallbackLang());

async function cacheGet(key) {
  const value = await getOne(CACHE_PREFIX + key);
  if (value) serial(() => touch(key));
  return value || null;
}

async function touch(key) {
  const { index, evict } = touchIndex((await getOne(CACHE_INDEX_KEY)) || {}, key, Date.now(), LIMITS.cacheEntries);
  if (evict.length) await chrome.storage.local.remove(evict.map((k) => CACHE_PREFIX + k));
  await chrome.storage.local.set({ [CACHE_INDEX_KEY]: index });
}

const cachePut = (key, value) => serial(async () => {
  await chrome.storage.local.set({ [CACHE_PREFIX + key]: value });
  await touch(key);
});

const charge = (usd) => (usd > 0 ? serial(async () => {
  await chrome.storage.local.set({ [SPEND_KEY]: addSpend(await getOne(SPEND_KEY), usd) });
}) : Promise.resolve());

// Worst case of the calls in flight, held back from the budget so parallel requests cannot all pass the check.
let reserved = 0;
const RESERVE_USD = 0.01;

// API key and today's budget, checked before every paid call; call release() after charge().
async function ready(settings) {
  // Encrypted with the Browser Lock password: readable only while the browser is unlocked (core/vault.js).
  const stored = await vault.readKey(vault.chromeStore());
  if (!stored.ok) return { ok: false, error: t(stored.error === 'locked' ? 'tr_err_key_locked' : 'tr_err_need_key') };
  const apiKey = stored.key;
  if (!budgetAllows(await getOne(SPEND_KEY), settings.dailyUsd - reserved)) return { ok: false, error: t('tr_err_limit') };
  reserved += RESERVE_USD;
  return { ok: true, apiKey, release: () => { reserved -= RESERVE_USD; } };
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const senderPage = (sender) => (sender?.tab && sender.frameId === 0 ? pageKey(sender.tab.url) : null);
const hostOf = (url) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
};

// A page script can forge the video id; it must match the tab's own watch URL.
const onVideo = (sender, videoId) => {
  try {
    return new URL(sender.tab.url).searchParams.get('v') === videoId;
  } catch {
    return false;
  }
};

const off = () => ({ ok: false, error: t('tr_err_off') });

// ---------- content scripts ----------

const SCRIPTS = {
  'tr-yt-main': { id: 'tr-yt-main', matches: YT_MATCHES, js: ['modules/translate/yt-main.js'], world: 'MAIN', runAt: 'document_start', allFrames: false },
  'tr-yt': { id: 'tr-yt', matches: YT_MATCHES, js: ['modules/translate/yt-content.js'], runAt: 'document_start', allFrames: false },
  'tr-article': {
    id: 'tr-article', matches: ['http://*/*', 'https://*/*'], excludeMatches: ['*://*.youtube.com/*'],
    js: ['modules/translate/article.js'], runAt: 'document_idle', allFrames: false,
  },
};

// The page CSS of the active style (ui/styles.js). Registered CSS cannot be swapped in tabs that are already open: a style
// change takes effect on the next page load.
const SHEET_KEY = { 'tr-yt': 'page/yt', 'tr-article': 'page/article' };
const cssOf = async (id) => [sheetHref(SHEET_KEY[id], (await readAppearance()).style).slice(1)];

let syncing = Promise.resolve(); // one run at a time: overlapping runs could register or unregister twice
const syncScripts = () => (syncing = syncing.catch(() => {}).then(syncScriptsNow));

async function syncScriptsNow() {
  const on = await isModuleEnabled('translate');
  const settings = await readSettings();
  const want = new Set(on ? [...(settings.subtitles ? ['tr-yt-main', 'tr-yt'] : []), ...(settings.articles ? ['tr-article'] : [])] : []);
  const have = await chrome.scripting.getRegisteredContentScripts({ ids: Object.keys(SCRIPTS) });
  const css = Object.fromEntries(await Promise.all(Object.keys(SHEET_KEY).map(async (id) => [id, await cssOf(id)])));
  // A script registered with another style's CSS is dropped and registered again.
  const drop = have.filter((s) => !want.has(s.id) || (css[s.id] && String(s.css) !== String(css[s.id]))).map((s) => s.id);
  const add = [...want].filter((id) => !have.some((s) => s.id === id) || drop.includes(id));
  if (drop.length) await chrome.scripting.unregisterContentScripts({ ids: drop });
  if (add.length) await chrome.scripting.registerContentScripts(add.map((id) => ({ ...SCRIPTS[id], ...(css[id] && { css: css[id] }) })));
  // Open tabs keep their running article script: tell them to remove their buttons.
  if (!want.has('tr-article')) for (const t of await chrome.tabs.query({})) tell(t.id, { type: 'tr:off' });
}

const tell = (tabId, message) => chrome.tabs.sendMessage(tabId, message, { frameId: 0 }).catch(() => null);

// Tabs opened before the module was on have no article script yet.
async function ensureArticleScript(tabId) {
  if ((await tell(tabId, { type: 'tr:ping' }))?.ok) return true;
  try {
    await chrome.scripting.insertCSS({ target: { tabId, frameIds: [0] }, files: await cssOf('tr-article') });
    await chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: SCRIPTS['tr-article'].js });
    return true;
  } catch {
    return false;
  }
}

// ---------- messages ----------

export const handlers = {
  // ----- from content scripts on websites -----

  // One API call at most per request: every cached chunk from `from` on, then one new chunk.
  // cachedOnly: free lookup when a video opens; paid chunks only after the viewer clicks.
  async 'tr:youtube'({ videoId, lines, from, cachedOnly }, sender) {
    if (!senderPage(sender) || !canonicalVideoUrl(videoId) || (!cachedOnly && !onVideo(sender, videoId))) return { ok: false, error: t('tr_err_bad_request') };
    if (!(await isModuleEnabled('translate'))) return off();
    const settings = await readSettings();
    if (!settings.subtitles) return off();
    const parts = chunk(validLines(lines), LIMITS.chunkLines);
    const out = [];
    let i = Math.max(0, Math.floor(Number(from) || 0));
    for (; i < parts.length; i++) {
      const hit = await cacheGet(ytChunkKey(videoId, settings.lang, i));
      if (!hit) break;
      out.push({ index: i, start: i * LIMITS.chunkLines, count: parts[i].length, items: hit.items });
    }
    if (i < parts.length && !cachedOnly) {
      const gate = await ready(settings);
      if (!gate.ok) return { ok: false, error: gate.error, chunks: out, done: false };
      let r;
      try {
        r = await translateBatch({ apiKey: gate.apiKey, lang: settings.lang, texts: parts[i].map((l) => l.s) });
        await charge(r.usd);
      } finally {
        gate.release();
      }
      if (r.items && !r.items.includes(null)) await cachePut(ytChunkKey(videoId, settings.lang, i), { items: r.items });
      out.push({ index: i, start: i * LIMITS.chunkLines, count: parts[i].length, items: r.items });
      i++;
      if (!r.ok) return { ok: false, error: r.error, chunks: out, done: i >= parts.length, next: i };
    }
    return { ok: true, chunks: out, done: i >= parts.length, next: i };
  },

  async 'tr:summarize'({ videoId, title, lines }, sender) {
    const url = canonicalVideoUrl(videoId);
    if (!senderPage(sender) || !url || !onVideo(sender, videoId)) return { ok: false, error: t('tr_err_bad_request') };
    if (!(await isModuleEnabled('translate'))) return off();
    if (!(await isModuleEnabled('notes'))) return { ok: false, error: t('tr_err_notes_off') };
    const page = await getOne(PAGE_PREFIX + url);
    if (page?.notes?.some((n) => SUMMARY_PREFIXES.some((p) => n.text?.startsWith(p)))) return { ok: true, created: false };
    const clean = validLines(lines);
    if (!clean.length) return { ok: false, error: t('tr_err_no_transcript') };
    const settings = await readSettings();
    const gate = await ready(settings);
    if (!gate.ok) return gate;
    const safeTitle = typeof title === 'string' ? title.slice(0, 200) : '';
    let r;
    try {
      r = await summarize({ apiKey: gate.apiKey, lang: settings.lang, title: safeTitle, lines: clean });
      await charge(r.usd);
    } finally {
      gate.release();
    }
    if (!r.ok) return { ok: false, error: r.error };
    const saved = await addNote(url, safeTitle, `${t('tr_summary_prefix')} ${r.text}`);
    return saved.ok ? { ok: true, created: true } : { ok: false, error: saved.error };
  },

  async 'tr:article'({ blocks, inline, force, lang }, sender) {
    const url = senderPage(sender);
    if (!url || !Array.isArray(blocks)) return { ok: false, error: t('tr_err_bad_request') };
    if (!(await isModuleEnabled('translate'))) return off();
    const settings = await readSettings();
    if (!force && (!settings.articles || settings.excludedSites.includes(hostOf(url)))) return { ok: false, excluded: true };
    // A caller may ask for another language (WhatsApp: the owner's own message into English).
    const to = typeof lang === 'string' && /^[a-z]{2,3}$/.test(lang) ? lang : settings.lang;
    // Cap the request: at most articleWords words, every block a string.
    const texts = [];
    let words = 0;
    for (const b of blocks.slice(0, 2000)) {
      if (typeof b !== 'string' || words >= LIMITS.articleWords) break;
      texts.push(b.slice(0, 5000));
      words += b.split(/\s+/).length;
    }
    const marks = texts.map((_, i) => Array.isArray(inline) && inline[i] === true);
    // Cached per chunk, so a finished chunk is never paid for again, even if a later one fails.
    const items = [];
    let error = null;
    for (const part of chunkByChars(texts, ARTICLE_CHARS, ARTICLE_CHUNK)) {
      const start = items.length;
      const key = articleKey(url, to, await sha256(part.join('\n')));
      const hit = await cacheGet(key);
      if (hit) {
        items.push(...hit.items);
        continue;
      }
      const gate = await ready(settings);
      if (!gate.ok) {
        error = gate.error;
        break;
      }
      let r;
      try {
        r = await translateBatch({ apiKey: gate.apiKey, lang: to, texts: part, inline: marks.slice(start, start + part.length).some(Boolean) });
        await charge(r.usd);
      } finally {
        gate.release();
      }
      if (r.items && !r.items.includes(null)) await cachePut(key, { items: r.items });
      else if (!r.items) error = r.error || t('tr_err_mismatch');
      items.push(...(r.items || part.map(() => null)));
    }
    while (items.length < texts.length) items.push(null);
    return error ? { ok: false, error, items } : { ok: true, items };
  },

  // ----- from the popup panel and the settings page -----

  async 'tr:getState'({ tabId } = {}) {
    const store = vault.chromeStore();
    const [settings, info, stored, lockOn, spend] = await Promise.all([
      readSettings(), vault.keyInfo(store), vault.readKey(store), isModuleEnabled('lock'), getOne(SPEND_KEY),
    ]);
    const apiKey = stored.ok ? stored.key : '';
    const tab = tabId != null ? await chrome.tabs.get(tabId).catch(() => null) : null;
    const host = tab && pageKey(tab.url) ? hostOf(tab.url) : '';
    return {
      ok: true, settings, hasKey: info.hasKey, keyProtected: info.protected, keyCleared: info.cleared, lockOn, maskedKey: apiKey ? `${apiKey.slice(0, 7)}…${apiKey.slice(-4)}` : '',
      spendToday: spend?.day === today() ? spend.usd : 0, host, siteExcluded: !!host && settings.excludedSites.includes(host),
    };
  },

  async 'tr:saveSettings'({ patch }) {
    if (!patch || typeof patch !== 'object') return { ok: false, error: t('tr_err_bad_request') };
    const settings = await serial(async () => {
      await chrome.storage.local.set({ [SETTINGS_KEY]: settingsToStore(await getOne(SETTINGS_KEY), patch, fallbackLang()) });
      return readSettings();
    });
    await syncScripts().catch(() => {});
    return { ok: true, settings };
  },

  async 'tr:setKey'({ key }) {
    if (key === '') {
      await vault.clearKey(vault.chromeStore());
      return { ok: true };
    }
    const k = typeof key === 'string' ? key.trim() : '';
    if (k.length < 20 || k.length > 300 || /\s/.test(k)) return { ok: false, error: t('tr_err_bad_key') };
    await vault.saveKey(vault.chromeStore(), k, await isModuleEnabled('lock'));
    return { ok: true };
  },

  async 'tr:toggleSite'({ host }) {
    const h = typeof host === 'string' ? host.toLowerCase() : '';
    if (!h) return { ok: false, error: t('tr_err_bad_site') };
    const settings = await readSettings();
    const sites = settings.excludedSites.includes(h) ? settings.excludedSites.filter((s) => s !== h) : [...settings.excludedSites, h];
    return handlers['tr:saveSettings']({ patch: { excludedSites: sites } });
  },

  async 'tr:clearCache'() {
    await serial(async () => {
      const keys = Object.keys(await chrome.storage.local.get(null)).filter((k) => k.startsWith(CACHE_PREFIX));
      await chrome.storage.local.remove([...keys, CACHE_INDEX_KEY]);
    });
    return { ok: true };
  },

  async 'tr:translatePage'({ tabId }) {
    if (!(await isModuleEnabled('translate'))) return off();
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!pageKey(tab?.url) || hostOf(tab.url).endsWith('youtube.com')) return { ok: false, error: t('tr_err_page_untranslatable') };
    if (!(await ensureArticleScript(tabId))) return { ok: false, error: t('tr_err_page_untranslatable') };
    return (await tell(tabId, { type: 'tr:run', force: true })) || { ok: false, error: t('tr_err_page_silent') };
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

// ---------- lifecycle ----------

onModuleStatesChanged(() => { syncScripts().catch(() => {}); });
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes[APPEARANCE_KEY]) syncScripts().catch(() => {}); });
chrome.runtime.onInstalled.addListener(() => { syncScripts().catch(() => {}); });
chrome.runtime.onStartup.addListener(() => { syncScripts().catch(() => {}); });
