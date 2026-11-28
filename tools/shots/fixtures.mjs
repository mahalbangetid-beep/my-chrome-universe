// Deterministic fixtures for the screenshot harness: fixture web server, extension launch,
// storage seeding through a blank extension page, appearance switching.
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildExt } from './build-ext.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const PORT = 4173;
export const SITE = `http://127.0.0.1:${PORT}`;
export const NOW = '2026-11-15T09:41:00';
export const STYLE = process.env.MCU_STYLE || 'semesta';
export const PASSWORD = 'contoh123';

export function startSite() {
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css' };
  const server = createServer((req, res) => {
    const name = new URL(req.url, SITE).pathname.replace(/^\/+/, '') || 'article.html';
    try {
      const body = readFileSync(join(here, 'fixture-site', name));
      // strict.html is the page-CSP case: the extension's page UIs must style themselves without an inline <style>.
      const csp = name === 'strict.html' ? { 'content-security-policy': "default-src 'self'; style-src 'self'" } : {};
      res.writeHead(200, { 'content-type': types[name.slice(name.lastIndexOf('.'))] || 'text/plain', ...csp });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

// ---------- stored data ----------

const T0 = Date.parse('2026-11-10T08:00:00');
// Sample data in the harness language (MCU_LANG): Indonesian keeps the baselines, English feeds the README shots.
const L = (id, en) => ((process.env.MCU_LANG || 'id') === 'en' ? en : id);
const card = (id, url, title, n) => ({ id, url, title, createdAt: T0 + n * 60000 });
const col = (id, name, cards, extra = {}) => ({ id, name, starred: false, collapsed: false, createdAt: T0, cards, ...extra });

export const TAB_DATA = {
  version: 1,
  activeSpaceId: 'sp1',
  settings: { theme: 'auto', closeAfterSave: false },
  spaces: [
    { id: 'sp1', name: L('Kerja', 'Work'), collections: [
      col('c1', L('Disimpan', 'Saved'), [
        card('k1', 'https://example.com/laporan-q3', L('Laporan kuartal ketiga', 'Third-quarter report'), 1),
        card('k2', 'https://example.org/panduan-gaya', L('Panduan gaya penulisan', 'Writing style guide'), 2),
        card('k3', 'https://example.net/rapat', L('Catatan rapat mingguan', 'Weekly meeting notes'), 3),
      ]),
      col('c2', L('Riset', 'Research'), [
        card('k4', 'https://example.com/pasar', L('Peta pasar 2026', 'Market map 2026'), 4),
        card('k5', 'https://example.org/survei', L('Hasil survei pengguna', 'User survey results'), 5),
      ], { starred: true }),
      col('c3', L('Bacaan', 'Reading'), [card('k6', 'https://example.net/esai', L('Esai tentang kerja pelan', 'An essay on slow work'), 6)]),
    ] },
    { id: 'sp2', name: L('Pribadi', 'Personal'), collections: [
      col('c4', L('Resep', 'Recipes'), [card('k7', 'https://example.com/resep-soto', L('Resep soto ayam', 'Chicken soup recipe'), 7)]),
      col('c5', L('Liburan', 'Holiday'), [card('k8', 'https://example.org/danau', L('Penginapan dekat danau', 'Cabin by the lake'), 8)]),
      col('c6', L('Belanja', 'Shopping'), []),
    ] },
  ],
};

const note = (id, text, x, y, color, pinned = false) =>
  ({ id, text, x, y, w: 220, h: 170, z: 1, color, pinned, created: T0, updated: T0 });
const NOTES_URL = `${SITE}/notes.html`;
export const NOTES = [
  note('n1', L('Tiket kereta: beli hari Kamis, kursi dekat jendela.', 'Train tickets: buy on Thursday, window seat.'), 40, 60, 'surya'),
  note('n2', L('Bawa payung lipat dan jaket tipis.', 'Pack a folding umbrella and a light jacket.'), 300, 90, 'ion', true),
  note('n3', L('Warung sarapan buka jam 6, tutup jam 10.', 'Breakfast place opens at 6, closes at 10.'), 560, 40, 'nova'),
  note('n4', L('Tanya harga sewa perahu kecil.', 'Ask about renting a small boat.'), 120, 300, 'langit'),
];

export function storageSeed({ lock }) {
  const page = { url: NOTES_URL, title: L('Halaman catatan', 'Notes page'), notes: NOTES };
  return {
    'tm:data': TAB_DATA,
    'tm:guideSeen': true,
    [`nt:p:${NOTES_URL}`]: page,
    'nt:index': { [NOTES_URL]: { title: page.title, count: NOTES.length, updated: T0 } },
    'tr:settings': { lang: 'id', dailyUsd: 0.5, subtitles: true, articles: true, excludedSites: [] },
    'tr:apiKey': 'sk-ant-contoh-placeholder',
    'tr:spend': { day: new Date().toLocaleDateString('en-CA'), usd: 0.12 }, // today by the real clock: the service worker's budget day is not frozen
    'ab:total': 1284,
    ...lock,
  };
}

// ---------- extension ----------

// UI language the extension sees through chrome.i18n: Indonesian keeps the Semesta baselines; en for README shots.
export const LANG = process.env.MCU_LANG || 'id';

export async function launch() {
  const ext = buildExt();
  writeFileSync(join(ext, '__seed.html'), '<!DOCTYPE html><title>seed</title>');
  const dir = mkdtempSync(join(tmpdir(), 'mcu-shots-'));
  const context = await chromium.launchPersistentContext(dir, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    locale: LANG === 'id' ? 'id-ID' : 'en-US',
    env: { ...process.env, LANGUAGE: LANG, LANG: LANG === 'id' ? 'id_ID.UTF-8' : 'en_US.UTF-8' },
    timezoneId: 'Asia/Jakarta',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    // No network except the fixture site: the ad blocker's filter-list update then fails fast instead of stamping real dates.
    args: [`--lang=${LANG}`, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      // Software, single-threaded raster: blurred shadows and gradients otherwise differ by 1 level between loads.
      '--disable-gpu', '--num-raster-threads=1', '--force-color-profile=srgb'],
  });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const id = new URL(worker.url()).host;
  const ctx = { context, id, base: `chrome-extension://${id}` };
  await new Promise((r) => setTimeout(r, 1500)); // onInstalled opens the setup tab and raises the welcome flag
  // shots.css is also in place from the first paint: injected only at screenshot time, layers that animations had
  // promoted were demoted lazily and rasterised one colour level apart from run to run.
  const css = readFileSync(join(here, 'shots.css'), 'utf8');
  await context.addInitScript((text) => {
    const style = document.createElement('style');
    style.textContent = text;
    document.documentElement.append(style);
  }, css);
  // Frozen Date (page.clock's fake timers made animation-driven UI settle at different moments between runs).
  await context.addInitScript((now) => {
    const Real = Date;
    const fixed = new Real(now).getTime();
    globalThis.Date = class extends Real {
      constructor(...args) { if (args.length) super(...args); else super(fixed); }
      static now() { return fixed; }
    };
  }, NOW);
  await seed(ctx);
  return ctx;
}

// Runs fn(arg) inside a blank extension page, where chrome.* is available.
export async function ext(ctx, fn, arg) {
  const page = await ctx.context.newPage();
  try {
    await page.goto(`${ctx.base}/__seed.html`);
    return await page.evaluate(fn, arg);
  } finally {
    await page.close();
  }
}

export async function seed(ctx) {
  // The ad blocker's install-time filter update (fails fast offline) writes ab:feed with the real time;
  // let it finish before storage is cleared, or it lands after the clear on some runs.
  await ext(ctx, async () => {
    for (let i = 0; i < 80; i++) {
      if ((await chrome.storage.local.get('ab:feed'))['ab:feed']) return;
      await new Promise((r) => setTimeout(r, 250));
    }
  });
  const lock = await ext(ctx, async (password) => {
    const { createPasswordRecord } = await import('/modules/lock/crypto.js');
    return {
      'lock:auth': await createPasswordRecord(password),
      'lock:recovery': await createPasswordRecord('ABCDEFGHJKMNPQRSTVWX'),
      'lock:failures': 0,
      'lock:lockoutUntil': 0,
    };
  }, PASSWORD);
  await ext(ctx, async (data) => {
    await chrome.alarms.clearAll();
    await chrome.storage.local.clear();
    await chrome.storage.session.clear();
    await chrome.storage.local.set(data);
    await chrome.storage.session.set({ 'lock:unlocked': true });
  }, storageSeed({ lock }));
  await ctx.context.pages().reduce((p, pg) => p.then(() => pg.close()), Promise.resolve());
  ctx.lock = lock;
}

// The ad blocker's update alarm (1 minute after a service-worker start) would change the stored update status mid-run.
export const quiet = (ctx) => ext(ctx, () => chrome.alarms.clearAll());

export async function setAppearance(ctx, theme) {
  // The localStorage mirror boot.js reads before first paint is set too, so the first page after a change starts in the right style
  // (otherwise its first sheets are the default style's and swap a moment later).
  await ext(ctx, (a) => Promise.all([chrome.storage.local.set({ 'core:appearance': a }), localStorage.setItem('mcu:appearance', JSON.stringify(a))]), { theme, motion: 'minimal', accent: 'solar', style: STYLE, welcome: false });
}

// Lock states: 'open' | 'locked' | 'setup' (no password yet).
export async function setLock(ctx, state) {
  await ext(ctx, async ({ state, lock }) => {
    if (state === 'setup') await chrome.storage.local.remove(Object.keys(lock));
    else await chrome.storage.local.set({ ...lock, 'lock:failures': 0, 'lock:lockoutUntil': 0 });
    await chrome.storage.session.set({ 'lock:unlocked': state === 'open' });
  }, { state, lock: ctx.lock });
}

// Stores one fixed PNG as a screenshot through the extension's own idb.js; returns its id.
export async function putFixtureShot(ctx) {
  return ext(ctx, async () => {
    const { putShot, pruneShots } = await import('/modules/shot/idb.js');
    // The frozen Date gives every shot the same `created`, so the store's keep-newest-5 prune would drop an arbitrary one
    // (by random id order), maybe the one just put. An empty store first keeps the new shot the only one.
    await pruneShots(0);
    const c = new OffscreenCanvas(900, 560);
    const g = c.getContext('2d');
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 900, 560);
    g.fillStyle = '#243b55'; g.fillRect(0, 0, 900, 70);
    g.fillStyle = '#e0a458'; g.fillRect(60, 130, 360, 260);
    g.fillStyle = '#6a8caf'; g.fillRect(470, 130, 370, 120);
    g.fillStyle = '#9fb8a0'; g.fillRect(470, 280, 370, 110);
    g.fillStyle = '#333'; for (let i = 0; i < 4; i++) g.fillRect(60, 430 + i * 28, 780 - i * 90, 10);
    const blob = await c.convertToBlob({ type: 'image/png' });
    return putShot({ blob, shapes: [], host: 'example.com', title: 'Contoh halaman' }); // runs in the page: no L() there; the editor shows only the host
  });
}
