// Capture matrix. Default: compare against baseline/semesta (toHaveScreenshot, threshold 0).
// With MCU_OUT=<dir>: write the same captures as plain PNGs (used by `npm run jalur`).
import { test, expect } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POPUP_CASES, POPUP_W } from './popup-cases.mjs';
import { OPTIONS_CASES } from './options-cases.mjs';
import { NEWTAB_CASES } from './newtab-cases.mjs';
import { LOCK_CASES } from './lock-cases.mjs';
import { EDITOR_CASES } from './editor-cases.mjs';
import { CSP_CASES } from './site-cases.mjs';
import '../../ui/styles.js'; // MCU_STYLES: the CSS of the style under test
import { launch, startSite, quiet, setAppearance, setLock, putFixtureShot, ext, SITE, STYLE, NOTES, TAB_DATA } from './fixtures.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MCU_OUT && resolve(here, process.env.MCU_OUT); // relative to tools/shots, not the cwd
const STYLE_PATH = join(here, 'shots.css');
const MODS = ['adblock', 'tabs', 'notes', 'translate', 'shot', 'unlock', 'lock'];
const SECTIONS = ['umum', ...MODS, 'about'];

test.describe.configure({ mode: 'serial' });

let ctx;
let server;
test.beforeAll(async () => {
  if (OUT) mkdirSync(OUT, { recursive: true });
  server = await startSite();
  ctx = await launch();
});
test.afterAll(async () => {
  await ctx?.context.close();
  server?.close();
});

async function open(url, size, init, initArg) {
  await quiet(ctx);
  const page = await ctx.context.newPage();
  await page.setViewportSize(size);
  if (init) await page.addInitScript(init, initArg);
  await page.bringToFront();
  await page.goto(url);
  return page;
}
// Moves the pointer out of the way first, so a click never leaves a hover state in the shot.
// It also waits for finite CSS animations and transitions to end, so an entrance never reaches the shot half-way.
const settle = async (page, ms = 700) => {
  await page.mouse.move(1, 1);
  // 1.5 s at least: the pointer-follow spotlight on cards eases for about a second after the pointer moved.
  await page.waitForTimeout(Math.max(ms, 1500));
  // Every <img> (also in open shadow roots) must be loaded and decoded, so favicons never arrive half-way.
  await page.evaluate(async () => {
    const imgs = [];
    const walk = (root) => {
      imgs.push(...root.querySelectorAll('img'));
      for (const el of root.querySelectorAll('*')) if (el.shadowRoot) walk(el.shadowRoot);
    };
    walk(document);
    const pending = new Set(imgs);
    const decoded = Promise.all(imgs.map((i) => i.decode().catch(() => {}).finally(() => pending.delete(i))));
    const cap = new Promise((_, reject) => setTimeout(() => reject(new Error(`images still not decoded after 5 s: ${[...pending].map((i) => i.src).join(', ')}`)), 5000));
    await Promise.race([decoded, cap]);
  });
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000 }).catch(() => {});
};

function snapper(theme, page) {
  return async (name) => {
    const file = `${name}-${theme}.png`;
    const opts = { animations: 'disabled', caret: 'hide' };
    if (OUT) await page.screenshot({ path: join(OUT, file), style: readFileSync(STYLE_PATH, 'utf8'), ...opts });
    else await expect(page).toHaveScreenshot(file, { stylePath: STYLE_PATH, ...opts });
  };
}

// Injects files into the tab showing `urlPrefix` (extension page context).
const inject = (urlPrefix, { js = [], css = [], message } = {}) => ext(ctx, async (a) => {
  const [tab] = await chrome.tabs.query({ url: `${a.urlPrefix}*` });
  const target = { tabId: tab.id, frameIds: [0] };
  if (a.css.length) await chrome.scripting.insertCSS({ target, files: a.css });
  if (a.js.length) await chrome.scripting.executeScript({ target, files: a.js });
  if (a.message) await chrome.tabs.sendMessage(tab.id, a.message, { frameId: 0 });
}, { urlPrefix, js, css, message });

for (const theme of ['light', 'dark']) {
  test.describe(theme, () => {
    test.beforeAll(async () => {
      await setLock(ctx, 'open');
      await setAppearance(ctx, theme);
    });

    for (const id of ['home', ...MODS]) {
      test(`popup ${id}`, async () => {
        // The popup is opened as a tab here, so "the active tab" would be the popup itself. Its tab query is
        // pointed at a real fixture tab instead, as in the toolbar popup over a website.
        const site = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
        const page = await open(`${ctx.base}/popup.html`, { width: POPUP_W, height: 600 }, (siteUrl) => {
          const query = chrome.tabs.query.bind(chrome.tabs);
          chrome.tabs.query = (info) => (info?.active && info?.currentWindow ? query({ url: siteUrl }) : query(info));
        }, `${SITE}/article.html`);
        if (id !== 'home') await page.locator(`.mcu-card[data-id="${id}"] .mcu-card-open`).click();
        await settle(page);
        await snapper(theme, page)(`popup-${id}`);
        if (OUT) {
          // Jalur run only: the case's first control hovered, then focused with the keyboard.
          const first = page.locator(POPUP_CASES[id].live).first();
          await first.hover();
          await page.waitForTimeout(300);
          await snapper(theme, page)(`popup-${id}-hover`);
          await page.mouse.move(1, 1);
          await first.focus();
          await page.keyboard.press('Tab');
          await page.keyboard.press('Shift+Tab');
          await page.waitForTimeout(300);
          await snapper(theme, page)(`popup-${id}-focus`);
        }
        await page.close();
        await site.close();
      });
    }

    for (const id of SECTIONS) {
      test(`options ${id}`, async () => {
        const page = await open(`${ctx.base}/options.html#${id}`, { width: 1280, height: 900 });
        await settle(page, 1200);
        await snapper(theme, page)(`options-${id}`);
        if (OUT) {
          // Jalur run only: the case's control hovered, then focused with the keyboard.
          const first = page.locator(OPTIONS_CASES[id].live).first();
          await first.hover();
          await page.waitForTimeout(300);
          await snapper(theme, page)(`options-${id}-hover`);
          await page.mouse.move(1, 1);
          // A key press first (not Tab: radio groups keep one tab stop), so the focus ring shows.
          await page.keyboard.press('Shift');
          await first.focus();
          await page.waitForTimeout(300);
          await snapper(theme, page)(`options-${id}-focus`);
        }
        await page.close();
      });
    }

    // Each state: Semesta compares against its baseline; the Jalur run also captures the case's control hovered and focused.
    const newtab = (name, { clicked = false, wait = 1000 } = {}) => test(`newtab ${name}`, async () => {
      const c = NEWTAB_CASES[name];
      const page = await open(`${ctx.base}/modules/tabs/newtab.html${c.livePath || ''}`, { width: c.size[0], height: c.size[1] });
      await settle(page, wait);
      if (clicked) {
        // Semesta opens its drawer from the top bar; Jalur's tray opens from its own toggle.
        await page.locator(c.liveClick).click();
        await settle(page);
      }
      await snapper(theme, page)(`newtab-${name}`);
      if (OUT) {
        const first = page.locator(c.live).first();
        await first.hover();
        await page.waitForTimeout(300);
        await snapper(theme, page)(`newtab-${name}-hover`);
        await page.mouse.move(1, 1);
        await page.keyboard.press('Shift');
        await first.focus();
        await page.waitForTimeout(300);
        await snapper(theme, page)(`newtab-${name}-focus`);
      }
      await page.close();
    });
    newtab('default', { wait: 1200 });
    newtab('palette', { clicked: true });
    newtab('drawer', { clicked: true });
    newtab('guide', { clicked: true });
    newtab('catatan', { wait: 1200 });

    // Jalur run only: the state's control hovered, then focused with the keyboard (suffixes -hover and -focus).
    const lockExtras = async (page, id) => {
      const first = page.locator(LOCK_CASES[id].live).first();
      await first.hover();
      await page.waitForTimeout(300);
      await snapper(theme, page)(`lock-${id}-hover`);
      await page.mouse.move(1, 1);
      await page.keyboard.press('Shift');
      await first.focus();
      await page.waitForTimeout(300);
      await snapper(theme, page)(`lock-${id}-focus`);
      await page.mouse.move(1, 1);
    };

    test('lock setup', async () => {
      await setLock(ctx, 'setup');
      const page = await open(`${ctx.base}/modules/lock/setup.html`, { width: 1280, height: 800 });
      await settle(page, 1500);
      await snapper(theme, page)('lock-setup');
      if (OUT) {
        await lockExtras(page, 'setup');
        await page.locator('#password').fill('sandi-uji-123');
        await page.locator('#confirm').fill('sandi-uji-123');
        // Remember the code the service worker sent, to compare with what a copy of the boxed code gives.
        await page.evaluate(() => {
          const send = chrome.runtime.sendMessage.bind(chrome.runtime);
          chrome.runtime.sendMessage = async (...a) => { const r = await send(...a); if (r?.recoveryCode) window.__code = r.recoveryCode; return r; };
        });
        await page.locator('#save').click();
        await page.locator('#recovery:not([hidden])').waitFor();
        await settle(page);
        await snapper(theme, page)('lock-setupcode');
        const copied = await page.evaluate(() => {
          const sel = getSelection(), r = document.createRange();
          r.selectNodeContents(document.getElementById('code'));
          sel.removeAllRanges(); sel.addRange(r);
          return { copied: sel.toString(), sent: window.__code };
        });
        expect(copied.sent).toMatch(/^\S+-\S+/);
        expect(copied.copied).toBe(copied.sent);
        await lockExtras(page, 'setupcode');
      }
      await page.close();
      await setLock(ctx, 'open');
    });
    test('lock locked', async () => {
      // While locked the service worker closes every new tab, so it is asked to lock and its own lock tab is used.
      try {
      const seedPage = await ctx.context.newPage();
      await seedPage.goto(`${ctx.base}/__seed.html`);
      const opened = ctx.context.waitForEvent('page');
      await seedPage.evaluate(() => chrome.runtime.sendMessage({ type: 'lock:lock' })).catch(() => {});
      const page = await opened;
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForLoadState('load');
      await settle(page, 1500);
      await snapper(theme, page)('lock-locked');
      if (OUT) await lockExtras(page, 'locked');
      await page.locator('#password').fill('salah-sandi');
      await page.locator('#unlock').click();
      await page.locator('#msg:not(:empty)').waitFor();
      await settle(page);
      await snapper(theme, page)('lock-error');
      if (OUT) {
        await lockExtras(page, 'error');
        // The recovery form, then a recovery with the fixture's code (which stores a new password: the lock state is reset below).
        await page.locator('#forgot').click();
        await settle(page);
        await snapper(theme, page)('lock-recover');
        await lockExtras(page, 'recover');
        await page.locator('#code').fill('ABCDEFGHJKMNPQRSTVWX');
        await page.locator('#new-password').fill('sandi-baru-123');
        await page.locator('#confirm').fill('sandi-baru-123');
        await page.locator('#recover').click();
        await page.locator('#recovered:not([hidden])').waitFor();
        await settle(page);
        await snapper(theme, page)('lock-recovered');
        await lockExtras(page, 'recovered');
      }
      await page.evaluate(() => Promise.all([
        chrome.storage.local.set({ 'lock:failures': 0, 'lock:lockoutUntil': 0 }),
        chrome.storage.session.set({ 'lock:unlocked': true }),
      ]));
      await page.close();
      if (OUT) await setLock(ctx, 'open'); // the recovery stored a new password: back to the seeded one
      } finally {
        await setLock(ctx, 'open');
      }
    });

    // Jalur only: "Terbuka." sits behind the doors and must stay hidden while the browser is locked.
    test('lock gate behind', async () => {
      test.skip(!OUT, 'Jalur run only');
      // Full motion, so the entrance and the 700 ms before the hand-off really run (the harness default is minimal).
      await ext(ctx, (a) => { localStorage.setItem('mcu:appearance', JSON.stringify(a)); return chrome.storage.local.set({ 'core:appearance': a }); },
        { theme, motion: 'full', accent: 'sinyal', accents: { jalur: 'sinyal' }, style: 'jalur', welcome: false });
      const seedPage = await ctx.context.newPage();
      await seedPage.goto(`${ctx.base}/__seed.html`);
      const opened = ctx.context.waitForEvent('page');
      await seedPage.evaluate(() => chrome.runtime.sendMessage({ type: 'lock:lock' })).catch(() => {});
      const page = await opened;
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.bringToFront();
      const cdp = await ctx.context.newCDPSession(page);
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
      await page.reload();
      const vis = () => page.evaluate(() => getComputedStyle(document.querySelector('.gate-behind')).visibility);
      await page.waitForTimeout(100);
      expect(await vis()).toBe('hidden');
      await page.waitForTimeout(300);
      expect(await vis()).toBe('hidden');
      await page.waitForTimeout(1500);
      await page.locator('#password').fill('contoh123');
      // The page hands off and closes right after the doors open: read the style the moment leave-warp is added.
      await page.evaluate(() => {
        const login = document.getElementById('login');
        new MutationObserver(() => {
          if (!login.classList.contains('leave-warp')) return;
          // A frame later: the 0.01 ms motion rule makes the first computed value the start of a visibility transition.
          for (const t of [150]) setTimeout(() => console.log(`VIS:${t} ${getComputedStyle(document.querySelector('.gate-behind')).visibility}`), t);
        }).observe(login, { attributes: true, attributeFilter: ['class'] });
      });
      const seen = page.waitForEvent('console', (m) => m.text().startsWith('VIS:'));
      await page.locator('#unlock').click();
      expect((await seen).text()).toBe('VIS:150 visible');
      await page.close().catch(() => {});
      await setLock(ctx, 'open');
      await setAppearance(ctx, theme);
    });

    // The default state is compared with Semesta's baseline; the other states and each control hovered and focused are Jalur only.
    for (const [name, c] of Object.entries(EDITOR_CASES)) {
      if ((c.liveClick || c.liveId) && !OUT) continue;
      test(`shot editor ${name}`, async () => {
        const id = await putFixtureShot(ctx);
        const page = await open(`${ctx.base}/modules/shot/editor.html?id=${c.liveId || id}`, { width: 1280, height: 800 });
        await settle(page, 1200);
        if (c.liveClick) {
          await page.locator(c.liveClick).click();
          await settle(page);
        }
        await snapper(theme, page)(name);
        if (OUT) {
          const first = page.locator(c.live).first();
          await first.hover();
          await page.waitForTimeout(300);
          await snapper(theme, page)(`${name}-hover`);
          await page.mouse.move(1, 1);
          await page.keyboard.press('Shift');
          await first.focus();
          await page.waitForTimeout(300);
          await snapper(theme, page)(`${name}-focus`);
        }
        await page.close();
      });
    }

    test('site notes', async () => {
      const page = await open(`${SITE}/notes.html`, { width: 1000, height: 700 });
      await settle(page, 1500);
      await snapper(theme, page)('site-notes');
      await page.close();
    });
    test('site adblock picker', async () => {
      const page = await open(`${SITE}/shop.html`, { width: 1000, height: 700 });
      await inject(`${SITE}/shop.html`, { js: ['modules/adblock/picker.js'] });
      await settle(page, 300);
      await page.mouse.move(400, 220);
      await page.waitForTimeout(900);
      await snapper(theme, page)('site-picker');
      await page.close();
    });
    test('site shot chooser', async () => {
      const page = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
      await inject(`${SITE}/article.html`, { js: ['modules/shot/content.js'], message: { type: 'sh:start', mode: null } });
      await settle(page, 900);
      await snapper(theme, page)('site-shot-chooser');
      await page.close();
    });
    test('site shot area', async () => {
      const page = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
      await inject(`${SITE}/article.html`, { js: ['modules/shot/content.js'], message: { type: 'sh:start', mode: 'area' } });
      await settle(page, 500);
      await page.mouse.move(200, 150);
      await page.mouse.down();
      await page.mouse.move(700, 450, { steps: 4 });
      await page.mouse.up();
      await settle(page, 1500);
      await snapper(theme, page)('site-shot-area');
      await page.close();
    });
    test('site article translate', async () => {
      const page = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
      await settle(page, 1500);
      await snapper(theme, page)('site-article-translate');
      await page.close();
    });
    test('site youtube captions', async () => {
      const page = await open(`${SITE}/watch.html`, { width: 1100, height: 640 });
      await inject(`${SITE}/watch.html`, { css: [MCU_STYLES[STYLE].sheets['page/yt'].slice(1)] });
      // Same DOM yt-content.js mounts inside #movie_player (class names are what yt.css targets).
      await page.evaluate(() => {
        const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? '' });
        const player = document.getElementById('movie_player');
        player.classList.add('tr-on');
        const root = el('div', 'tr-yt');
        const sub = el('div', 'tr-sub');
        sub.append(el('span', 'tr-text', 'Selamat datang kembali di kanal ini'));
        const bar = el('div', 'tr-bar');
        bar.append(el('span', 'tr-msg', ''), el('button', 'tr-btn', 'Terjemahkan subtitle'), el('button', 'tr-btn', 'Ringkas'), el('button', 'tr-btn', '×'));
        root.append(sub, bar);
        player.append(root);
      });
      await settle(page, 600);
      await snapper(theme, page)('site-youtube');
      await page.close();
    });

    // The same UIs on a page whose CSP forbids inline styles. The Semesta captures are baselines; in a Jalur run the capture must
    // differ from Semesta's (an unstyled or still-Semesta UI would be identical).
    const differsFromSemesta = (name) => {
      if (!OUT || STYLE === 'semesta') return;
      const semesta = readFileSync(new URL(`./baseline/semesta/${name}-${theme}.png`, import.meta.url));
      expect(readFileSync(join(OUT, `${name}-${theme}.png`)).equals(semesta), `${name} ${theme} looks like Semesta`).toBe(false);
    };
    test('site csp notes', async () => {
      const url = `${SITE}/strict.html`;
      await ext(ctx, (a) => chrome.storage.local.set({ [`nt:p:${a.url}`]: { url: a.url, title: 'Halaman CSP ketat', notes: a.notes } }), { url, notes: NOTES });
      const page = await open(url, { width: 1000, height: 700 });
      try {
        await settle(page, 1500);
        await snapper(theme, page)(CSP_CASES[0]);
        differsFromSemesta(CSP_CASES[0]);
      } finally {
        await ext(ctx, (a) => chrome.storage.local.remove(`nt:p:${a}`), url);
        await page.close();
      }
    });
    test('site csp picker', async () => {
      const page = await open(`${SITE}/strict.html`, { width: 1000, height: 700 });
      await inject(`${SITE}/strict.html`, { js: ['modules/adblock/picker.js'] });
      await settle(page, 300);
      await page.mouse.move(400, 130);
      await page.waitForTimeout(900);
      await snapper(theme, page)(CSP_CASES[1]);
      differsFromSemesta(CSP_CASES[1]);
      await page.close();
    });
    test('site csp shot chooser', async () => {
      const page = await open(`${SITE}/strict.html`, { width: 1000, height: 700 });
      await inject(`${SITE}/strict.html`, { js: ['modules/shot/content.js'], message: { type: 'sh:start', mode: null } });
      await settle(page, 900);
      await snapper(theme, page)(CSP_CASES[2]);
      differsFromSemesta(CSP_CASES[2]);
      await page.close();
    });
  });
}

// Style switch while a popup (and a panel) is open: every sheet link follows the style, none is added twice.
// First load of a user from before the Gaya setting: stored appearance has no style (and no motion/accent), and no localStorage mirror
// (boot.js falls back to Semesta, so nothing may swap). Each page must equal the existing Semesta baseline.
// The stale-mirror case: the mirror says Jalur, storage says Semesta: the page starts on Jalur sheets and must end on Semesta's.
test.describe('semesta first load', () => {
  const onSemesta = (page) => page.evaluate(() => [...document.querySelectorAll('link[data-sheet]')].length > 0
    && [...document.querySelectorAll('link[data-sheet]')].every((l) => !l.getAttribute('href').startsWith('/ui/styles/jalur/') && !l.dataset.pending));
  const preBranch = async (mirror) => {
    await setLock(ctx, 'open');
    await ext(ctx, (m) => Promise.all([
      chrome.storage.local.set({ 'core:appearance': { theme: 'dark', welcome: false } }), // welcome: the baseline's switch state
      m ? localStorage.setItem('mcu:appearance', JSON.stringify(m)) : localStorage.removeItem('mcu:appearance'),
    ]), mirror);
  };
  const check = async (page, name, wait = 1500) => {
    await expect(page.locator('html')).toHaveAttribute('data-style', 'semesta');
    await expect.poll(() => onSemesta(page)).toBe(true);
    await settle(page, wait);
    await snapper('dark', page)(name);
  };
  test.afterEach(async () => { await setAppearance(ctx, 'dark'); });

  test('popup', async () => {
    test.skip(!!OUT || STYLE !== 'semesta', 'Semesta baselines only');
    await preBranch();
    const site = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
    const page = await open(`${ctx.base}/popup.html`, { width: POPUP_W, height: 600 }, (siteUrl) => {
      const query = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = (info) => (info?.active && info?.currentWindow ? query({ url: siteUrl }) : query(info));
    }, `${SITE}/article.html`);
    await check(page, 'popup-home');
    await page.close();
    await site.close();
  });
  test('newtab', async () => {
    test.skip(!!OUT || STYLE !== 'semesta', 'Semesta baselines only');
    await preBranch();
    const page = await open(`${ctx.base}/modules/tabs/newtab.html`, { width: 1440, height: 900 });
    await check(page, 'newtab-default', 1200);
    await page.close();
  });
  test('lock', async () => {
    test.skip(!!OUT || STYLE !== 'semesta', 'Semesta baselines only');
    await preBranch();
    const seedPage = await ctx.context.newPage();
    await seedPage.goto(`${ctx.base}/__seed.html`);
    const opened = ctx.context.waitForEvent('page');
    await seedPage.evaluate(() => chrome.runtime.sendMessage({ type: 'lock:lock' })).catch(() => {});
    const page = await opened;
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForLoadState('load');
    await check(page, 'lock-locked');
    await page.evaluate(() => chrome.storage.session.set({ 'lock:unlocked': true }));
    await page.close();
    await setLock(ctx, 'open');
  });
  test('editor', async () => {
    test.skip(!!OUT || STYLE !== 'semesta', 'Semesta baselines only');
    await preBranch();
    const id = await putFixtureShot(ctx);
    const page = await open(`${ctx.base}/modules/shot/editor.html?id=${id}`, { width: 1280, height: 800 });
    await check(page, 'shot-editor', 1200);
    await page.close();
  });
  test('options', async () => {
    test.skip(!!OUT || STYLE !== 'semesta', 'Semesta baselines only');
    await preBranch();
    const page = await open(`${ctx.base}/options.html#umum`, { width: 1280, height: 900 });
    await check(page, 'options-umum', 1200);
    await page.close();
  });
  test('options with a stale Jalur mirror', async () => {
    test.skip(!!OUT || STYLE !== 'semesta', 'Semesta baselines only');
    await preBranch({ theme: 'dark', motion: 'minimal', accent: 'sinyal', style: 'jalur', accents: { jalur: 'sinyal' }, welcome: false });
    const page = await open(`${ctx.base}/options.html#umum`, { width: 1280, height: 900 });
    await check(page, 'options-umum', 1200);
    await page.close();
  });
});

test.describe('live switch', () => {
  test('live-switch', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const setStyle = (style) => ext(ctx, (s) => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'core:appearance': { ...g['core:appearance'], style: s } })), style);
    const sheets = (page) => page.evaluate(() => [...document.querySelectorAll('link[data-sheet]')].map((l) => [l.dataset.sheet, l.getAttribute('href')]));
    const expectStyle = async (page, dir, panel) => {
      const want = (key) => (dir === 'semesta' ? null : `/ui/styles/jalur/${key.replace('/', '-')}.css`);
      await expect.poll(async () => (await sheets(page)).every(([k, h]) => (dir === 'semesta' ? !h.startsWith('/ui/styles/jalur/') : h === want(k)))).toBe(true);
      const list = await sheets(page);
      expect(new Set(list.map(([k]) => k)).size).toBe(list.length);
      expect(list.length).toBeGreaterThanOrEqual(panel ? 4 : 3);
      await expect(page.locator('html')).toHaveAttribute('data-style', dir);
    };
    const site = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
    const page = await open(`${ctx.base}/popup.html`, { width: 380, height: 600 }, (siteUrl) => {
      const query = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = (info) => (info?.active && info?.currentWindow ? query({ url: siteUrl }) : query(info));
    }, `${SITE}/article.html`);
    try {
      await page.locator('.mcu-card[data-id="tabs"] .mcu-card-open').click();
      await expect.poll(async () => (await sheets(page)).some(([k]) => k === 'panel/tabs')).toBe(true);
      await setStyle('jalur');
      await expectStyle(page, 'jalur', true);
      await page.locator('#mcu-back').click();
      await expect.poll(async () => (await sheets(page)).some(([k]) => k === 'panel/tabs')).toBe(false);
      await page.locator('.mcu-card[data-id="tabs"] .mcu-card-open').click();
      await expect.poll(async () => (await sheets(page)).some(([k]) => k === 'panel/tabs')).toBe(true);
      await expectStyle(page, 'jalur', true);
      await setStyle('semesta');
      await expectStyle(page, 'semesta', true);
    } finally {
      await setAppearance(ctx, 'dark');
      await page.close();
      await site.close();
    }
  });
});

// Jalur screenshot editor: the tool strip, history buttons and header wrappers move for Jalur and back for Semesta, live, twice
// over, with the drawing, the keys and the focus unharmed.
test.describe('editor jalur behaviour', () => {
  test('editor live switch', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const setStyle = (style) => ext(ctx, (s) => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'core:appearance': { ...g['core:appearance'], style: s } })), style);
    await setStyle('jalur');
    const id = await putFixtureShot(ctx);
    const page = await open(`${ctx.base}/modules/shot/editor.html?id=${id}`, { width: 1280, height: 800 });
    const dom = () => page.evaluate(() => {
      const rail = document.getElementById('ed-rail');
      const kids = (el) => [...el.children].map((c) => c.id || c.className.split(' ')[0] || c.tagName);
      return {
        railFirst: document.querySelector('.ed-main').firstElementChild === rail,
        railKids: kids(rail),
        top: kids(document.querySelector('.ed-top')),
        id: document.querySelectorAll('.ed-id').length,
        r: document.querySelectorAll('.ed-r').length,
        wvHidden: document.getElementById('ed-wv').hidden,
        undoIn: document.querySelector('[aria-label^="Urungkan"]').parentElement.className,
      };
    });
    const pressed = () => page.evaluate(() => document.querySelector('#ed-rail .ed-tool[aria-pressed="true"]').getAttribute('aria-label'));
    const stroke = async () => {
      const b = await page.locator('#ed-canvas').boundingBox();
      await page.mouse.move(b.x + 100, b.y + 100);
      await page.mouse.down();
      await page.mouse.move(b.x + 220, b.y + 160, { steps: 5 });
      await page.mouse.up();
    };
    const undo = page.locator('[aria-label^="Urungkan"]');
    // After a switch: the DOM order of the style, keys, undo, and focus kept on a moved button.
    const check = async (style) => {
      await expect.poll(async () => (await dom()).id).toBe(style === 'jalur' ? 1 : 0);
      const d = await dom();
      if (style === 'jalur') {
        expect(d).toMatchObject({ r: 1, id: 1, wvHidden: false, railFirst: false, undoIn: 'ed-r' });
        expect(d.top).toEqual(['ed-id', 'ed-rail', 'ed-r']);
      } else {
        expect(d).toMatchObject({ r: 0, id: 0, wvHidden: true, railFirst: true, undoIn: 'ed-rail' });
        expect(d.top).toEqual(['ed-logo', 'ed-title', 'ed-size']);
        expect(d.railKids.slice(-3, -2)).toEqual(['sp']);
        expect(d.railKids.slice(-3)).toEqual(['sp', 'ed-tool', 'ed-tool']);
      }
      await page.keyboard.press('v');
      expect(await pressed()).toMatch(/^Pilih/);
      await page.keyboard.press('p');
      expect(await pressed()).toMatch(/^Pena/);
      await stroke();
      await expect(undo).toBeEnabled();
      // Ctrl+Z undoes a step: Ulangi (redo) becomes enabled.
      await expect(page.locator('[aria-label^="Ulangi"]')).toBeDisabled();
      await page.keyboard.press('Control+z');
      await expect(page.locator('[aria-label^="Ulangi"]')).toBeEnabled();
      await stroke();
      await page.keyboard.press('v');
    };
    try {
      await expect(page.locator('#ed:not([hidden])')).toBeAttached();
      await stroke();
      await page.keyboard.press('v');
      await check('jalur');
      for (let round = 0; round < 2; round++) {
        for (const style of ['semesta', 'jalur']) {
          await page.locator('#ed-rail .ed-tool[aria-label^="Kotak"]').focus();
          await setStyle(style);
          await expect.poll(async () => (await dom()).id).toBe(style === 'jalur' ? 1 : 0);
          // The tool button was moved with the strip and keeps focus.
          expect(await page.evaluate(() => document.activeElement.getAttribute('aria-label'))).toBe('Kotak (R)');
          await check(style);
        }
      }
    } finally {
      await setStyle(STYLE);
      await setAppearance(ctx, 'dark');
      await page.close();
    }
  });
});

// Jalur new tab: the DOM is put in the strip-and-tray order and restored for Semesta, live, and the sky only runs while the style has one.
test.describe('newtab jalur behaviour', () => {
  test('newtab live switch', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const patch = (p) => ext(ctx, (x) => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'core:appearance': { ...g['core:appearance'], ...x } })), p);
    await patch({ motion: 'full', style: 'semesta' });
    // Counts the sky's frames: every frame clears the #sky canvas.
    const page = await open(`${ctx.base}/modules/tabs/newtab.html`, { width: 1440, height: 900 }, () => {
      window.skyFrames = 0;
      const clear = CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect = function (...a) { if (this.canvas.id === 'sky') window.skyFrames++; return clear.apply(this, a); };
    });
    const frames = async () => { const a = await page.evaluate(() => window.skyFrames); await page.waitForTimeout(600); return (await page.evaluate(() => window.skyFrames)) - a; };
    const dom = () => page.evaluate(() => ({
      railIn: document.querySelector('.tm-rail').parentElement.id,
      headFirst: document.querySelector('#cols .col-head')?.firstElementChild.className,
      tray: !!document.getElementById('tray-tg'),
      openKids: [...document.getElementById('tm-open').children].map((c) => c.className.split(' ')[0]),
    }));
    try {
      await expect(page.locator('#tm.ready')).toBeAttached();
      expect(await frames()).toBeGreaterThan(0);
      expect(await dom()).toMatchObject({ railIn: 'tm', tray: false, openKids: ['open-head', 'save-box', '', 'drag-hint', 'zone-tag'] });
      await patch({ style: 'jalur' });
      await expect.poll(async () => (await dom()).tray).toBe(true);
      expect(await dom()).toMatchObject({ railIn: 'tm-content', headFirst: expect.stringContaining('star-btn') });
      expect(await frames()).toBe(0);
      await page.locator('#tray-tg').click();
      await expect(page.locator('#tm-open')).toHaveClass(/open/);
      await expect(page.locator('#tray-tg')).toHaveAttribute('aria-expanded', 'true');
      // Escape with focus inside the tray: the tray collapses and focus goes to its toggle, not to the body.
      await page.locator('#save-session').focus();
      await page.keyboard.press('Escape');
      await expect(page.locator('#tm-open')).not.toHaveClass(/(^|\s)open(\s|$)/);
      expect(await page.evaluate(() => document.activeElement.id)).toBe('tray-tg');
      // The theme button shows the action, as in the mockup: a sun in dark.
      expect(await page.locator('#theme-btn svg').evaluate((s) => s.innerHTML.includes('circle'))).toBe(true);
      // Palette: the mockup's first command leads.
      await page.locator('#open-palette').click();
      expect(await page.locator('.pal-item').first().innerText()).toContain('Buat koleksi baru');
      await page.keyboard.press('Escape');
      await page.locator('#tray-tg').click();
      await patch({ style: 'semesta' });
      await expect.poll(async () => (await dom()).tray).toBe(false);
      expect(await dom()).toMatchObject({ railIn: 'tm', headFirst: expect.stringContaining('col-fold'), openKids: ['open-head', 'save-box', '', 'drag-hint', 'zone-tag'] });
      expect(await frames()).toBeGreaterThan(0);
    } finally {
      await setAppearance(ctx, 'dark');
      await page.close();
    }
  });
});

// Jalur's paletteOrder only re-leads the command rows; saved-tab results keep the search order even when a title starts like a command.
test.describe('palette order', () => {
  test('palette order only for commands', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const data = structuredClone(TAB_DATA);
    const extra = data.spaces[0].collections[2].cards;
    extra.push({ id: 'z1', url: 'https://example.net/z1', title: 'Zebra rapat', createdAt: 1 }, { id: 'z2', url: 'https://example.net/z2', title: 'Kunci browser rapat', createdAt: 2 });
    await ext(ctx, (d) => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'tm:data': d, 'core:appearance': { ...g['core:appearance'], style: 'jalur' } })), data);
    const page = await open(`${ctx.base}/modules/tabs/newtab.html`, { width: 1440, height: 900 });
    try {
      await expect(page.locator('html')).toHaveAttribute('data-style', 'jalur');
      await page.locator('#open-palette').click();
      await page.locator('#pal-q').fill('rapat');
      const labels = await page.locator('.pal-item .grow > span').allInnerTexts();
      expect(labels.filter((l) => /rapat/i.test(l) && !l.startsWith('Tampilkan'))).toEqual(['Catatan rapat mingguan', 'Zebra rapat', 'Kunci browser rapat']);
    } finally {
      await ext(ctx, (d) => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'tm:data': d, 'core:appearance': { ...g['core:appearance'], style: 'semesta' } })), TAB_DATA);
      await setAppearance(ctx, 'dark');
      await page.close();
    }
  });
});

// Jalur popup: the panel band's switch keeps keyboard focus and the panel scroll when it flips the module;
// the cards follow the mockup order in Jalur and the registry order in Semesta, live.
test.describe('popup jalur behaviour', () => {
  test('popup band switch and order', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const setStyle = (style) => ext(ctx, (s) => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'core:appearance': { ...g['core:appearance'], style: s } })), style);
    await setStyle('jalur');
    const site = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
    const page = await open(`${ctx.base}/popup.html`, { width: 384, height: 600 }, (siteUrl) => {
      const query = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = (info) => (info?.active && info?.currentWindow ? query({ url: siteUrl }) : query(info));
    }, `${SITE}/article.html`);
    const ids = () => page.locator('.mcu-card').evaluateAll((l) => l.map((c) => c.dataset.id));
    const onBand = () => page.evaluate(() => document.activeElement === document.querySelector('.ph input'));
    try {
      await expect(page.locator('html')).toHaveAttribute('data-style', 'jalur');
      expect(await ids()).toEqual(['tabs', 'translate', 'adblock', 'notes', 'shot', 'lock', 'unlock']);
      await page.locator('.mcu-card[data-id="notes"] .mcu-card-open').click();
      await expect(page.locator('#nt-new')).toBeVisible();
      await page.locator('.ph input').focus();
      await page.keyboard.press('Space');
      await expect(page.locator('.mcu-card[data-id="notes"] input')).not.toBeChecked();
      await expect(page.locator('.mcu-off')).toBeVisible();
      expect(await onBand()).toBe(true);
      await page.keyboard.press('Space');
      await expect(page.locator('#nt-new')).toBeVisible();
      await expect(page.locator('.mcu-card[data-id="notes"] input')).toBeChecked();
      expect(await onBand()).toBe(true);
      await setStyle('semesta');
      await expect(page.locator('html')).toHaveAttribute('data-style', 'semesta');
      expect(await ids()).toEqual(['adblock', 'tabs', 'notes', 'translate', 'shot', 'unlock', 'lock']);
    } finally {
      await setStyle('semesta');
      await page.close();
      await site.close();
    }
  });
});

// Popup panels under Jalur: focus order follows the visual order (live DOM move, restored on a switch back), and the
// Ad Blocker panel keeps one poll timer however often the band switch re-renders it.
test.describe('popup jalur panels', () => {
  const setStyle = (style) => ext(ctx, (s) => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'core:appearance': { ...g['core:appearance'], style: s } })), style);
  const popup = () => open(`${ctx.base}/popup.html`, { width: 384, height: 600 }, (siteUrl) => {
    const query = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = (info) => (info?.active && info?.currentWindow ? query({ url: siteUrl }) : query(info));
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    window.__polls = [];
    chrome.runtime.sendMessage = (msg, ...rest) => { if (msg?.type === 'ab:getPopupState') window.__polls.push(Date.now()); return send(msg, ...rest); };
  }, `${SITE}/article.html`);

  test('cards stay put on a theme-only change', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    await setStyle('jalur');
    const site = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
    const page = await popup();
    try {
      await expect(page.locator('html')).toHaveAttribute('data-style', 'jalur');
      await page.evaluate(() => {
        window.__moves = 0;
        new MutationObserver((l) => { window.__moves += l.length; }).observe(document.getElementById('mcu-cards'), { childList: true });
      });
      await ext(ctx, () => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'core:appearance': { ...g['core:appearance'], theme: 'light' } })));
      await expect(page.locator('html')).toHaveAttribute('data-ui', 'light');
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => window.__moves)).toBe(0);
    } finally {
      await setAppearance(ctx, 'dark');
      await setStyle('semesta');
      await page.close();
      await site.close();
    }
  });

  test('tabs panel focus order', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    await setStyle('jalur');
    const site = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
    const page = await popup();
    // Focusable controls of the panel in DOM order with their on-screen top.
    const focusables = () => page.evaluate(() => [...document.querySelectorAll('.mcu-panel-root :is(button, select, input, a)')]
      .filter((e) => e.getClientRects().length).map((e) => [e.id, Math.round(e.getBoundingClientRect().top)]));
    try {
      await page.locator('.mcu-card[data-id="tabs"] .mcu-card-open').click();
      await expect(page.locator('#save-tab')).toBeVisible();
      await page.waitForTimeout(1200);
      let list = await focusables();
      expect(list.map((f) => f[0])).toEqual(['save-tab', 'save-session', 'target', 'close-after', 'open-dashboard']);
      expect(list.map((f) => f[1])).toEqual([...list.map((f) => f[1])].sort((a, b) => a - b));
      await setStyle('semesta');
      await expect(page.locator('html')).toHaveAttribute('data-style', 'semesta');
      await expect.poll(async () => (await focusables()).map((f) => f[0])).toEqual(['target', 'save-tab', 'save-session', 'close-after', 'open-dashboard']);
      await setStyle('jalur');
      await expect.poll(async () => (await focusables()).map((f) => f[0])).toEqual(['save-tab', 'save-session', 'target', 'close-after', 'open-dashboard']);
    } finally {
      await setStyle('semesta');
      await page.close();
      await site.close();
    }
  });

  test('adblock band toggles keep one poll', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    await setStyle('jalur');
    const site = await open(`${SITE}/article.html`, { width: 1000, height: 700 });
    const page = await popup();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await page.locator('.mcu-card[data-id="adblock"] .mcu-card-open').click();
      await expect(page.locator('#site-box')).toBeVisible();
      for (let i = 0; i < 3; i++) {
        await page.locator('.ph input').focus();
        await page.keyboard.press('Space');
        await expect(page.locator('.mcu-off')).toBeVisible();
        await page.waitForTimeout(1500); // old timers would fire against the notice now
        await page.keyboard.press('Space');
        await expect(page.locator('#site-box')).toBeVisible();
      }
      await page.waitForTimeout(500);
      await page.evaluate(() => { window.__polls.length = 0; });
      await page.waitForTimeout(3300);
      const polls = await page.evaluate(() => window.__polls.length);
      expect(errors).toEqual([]);
      expect(polls, 'one poll per second at most').toBeLessThanOrEqual(4);
    } finally {
      await setStyle('semesta');
      await page.close();
      await site.close();
    }
  });
});

// "Gaya" setting: the segment switches style, the accent swatches follow the style, the welcome row only exists in Semesta.
test.describe('gaya', () => {
  test('gaya', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const page = await open(`${ctx.base}/options.html#umum`, { width: 1280, height: 900 });
    try {
      const swatches = () => page.locator('#sec-umum .swatch').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')));
      const welcome = page.locator('#opt-welcome').locator('xpath=ancestor::label');
      await expect(page.locator('[data-seg="style"] button')).toHaveText(['Semesta', 'Jalur']);
      await expect.poll(swatches).toEqual(['Surya', 'Ion', 'Nova']);
      await expect(welcome).toBeVisible();
      await page.locator('#sec-umum .swatch[aria-label="Ion"]').click();
      await expect(page.locator('#sec-umum .swatch[aria-label="Ion"]')).toHaveAttribute('aria-checked', 'true');
      await page.locator('[data-seg="style"] button[data-v="jalur"]').click();
      await expect(page.locator('html')).toHaveAttribute('data-style', 'jalur');
      await expect.poll(swatches).toEqual(['Sinyal', 'Rel', 'Rambu']);
      await expect(page.locator('#sec-umum .swatch[aria-label="Sinyal"]')).toHaveAttribute('aria-checked', 'true');
      await expect(welcome).toBeHidden();
      await page.locator('[data-seg="style"] button[data-v="semesta"]').click();
      await expect(page.locator('html')).toHaveAttribute('data-style', 'semesta');
      await expect.poll(swatches).toEqual(['Surya', 'Ion', 'Nova']);
      await expect(page.locator('#sec-umum .swatch[aria-label="Ion"]')).toHaveAttribute('aria-checked', 'true');
      await expect(welcome).toBeVisible();
    } finally {
      await setAppearance(ctx, 'dark');
      await page.close();
    }
  });
});

// A patch the style cannot take (a Jalur accent while on Semesta) is refused, not reported as saved.
test.describe('setAppearance', () => {
  test('refuses a patch with nothing valid', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const send = (patch) => ext(ctx, (p) => chrome.runtime.sendMessage({ type: 'core:setAppearance', patch: p }), patch);
    const stored = () => ext(ctx, () => chrome.storage.local.get('core:appearance').then((g) => g['core:appearance']));
    const before = await stored();
    const bad = await send({ accent: 'rel' });
    expect(bad.ok).toBe(false);
    expect(bad.error).toMatch(/\S/);
    expect(await stored()).toEqual(before);
    expect((await send({ theme: 'light' })).ok).toBe(true);
    expect((await send({})).ok).toBe(true);
    await setAppearance(ctx, 'dark');
  });
});

// Accent swatches: a held arrow key never has two saves in flight, and the stored accent ends on the checked swatch.
test.describe('accent swatches', () => {
  test('one save in flight', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const page = await open(`${ctx.base}/options.html#umum`, { width: 1280, height: 900 }, () => {
      const send = chrome.runtime.sendMessage.bind(chrome.runtime);
      window.__live = 0; window.__max = 0;
      chrome.runtime.sendMessage = async (m, ...r) => {
        if (m?.type !== 'core:setAppearance') return send(m, ...r);
        window.__max = Math.max(window.__max, ++window.__live);
        try { return await send(m, ...r); } finally { window.__live--; }
      };
    });
    try {
      await page.locator('#sec-umum .swatch[aria-label="Surya"]').focus();
      for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(800);
      expect(await page.evaluate(() => window.__max)).toBeLessThanOrEqual(1);
      const checked = await page.locator('#sec-umum .swatch[aria-checked="true"]').getAttribute('aria-label');
      const stored = await ext(ctx, () => chrome.storage.local.get('core:appearance').then((g) => (g['core:appearance'].accents?.semesta ?? g['core:appearance'].accent)));
      expect({ Surya: 'solar', Ion: 'ion', Nova: 'nova' }[checked]).toBe(stored);
    } finally {
      await setAppearance(ctx, 'dark');
      await page.close();
    }
  });
});

// The welcome row belongs to Semesta only: a search (or clearing it) must not bring it back under Jalur.
test.describe('options search', () => {
  test('search keeps the style-off row hidden', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await ext(ctx, () => Promise.all([
      chrome.storage.local.set({ 'core:appearance': { theme: 'dark', motion: 'minimal', style: 'jalur', accents: { jalur: 'sinyal' }, welcome: true } }),
      localStorage.removeItem('mcu:appearance'),
    ]));
    const page = await open(`${ctx.base}/options.html#umum`, { width: 1280, height: 900 });
    const welcome = page.locator('#opt-welcome').locator('xpath=ancestor::label');
    try {
      await expect(page.locator('html')).toHaveAttribute('data-style', 'jalur');
      await expect(welcome).toBeHidden();
      await page.locator('#st-q').fill('sambutan');
      await expect(page.locator('#st-empty')).toBeVisible();
      await expect(welcome).toBeHidden();
      await page.locator('#st-q').fill('animasi');
      await page.locator('#st-q').fill('');
      await expect(welcome).toBeHidden();
      await page.locator('[data-seg="style"] button[data-v="semesta"]').click();
      await expect(page.locator('html')).toHaveAttribute('data-style', 'semesta');
      await expect(welcome).toBeVisible();
      await page.locator('#st-q').fill('sambutan');
      await expect(welcome).toBeVisible();
    } finally {
      await setAppearance(ctx, 'dark');
      await page.close();
    }
  });
});

// First load with stored style "jalur" and no localStorage mirror: the page starts on Semesta sheets, swaps to Jalur, and the
// deep link must end up in place on the final layout.
test.describe('options first load', () => {
  // The notes UI is in a closed shadow root: its sheet is read through the extension's own isolated world (window.__mcuNotes).
  test('notes live switch', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const page = await open(`${SITE}/notes.html`, { width: 1000, height: 700 });
    const radius = () => ext(ctx, async (urlPrefix) => {
      const [tab] = await chrome.tabs.query({ url: `${urlPrefix}*` });
      const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'ISOLATED', func: () => {
        const n = window.__mcuNotes?.shadow.querySelector('.note');
        return n ? getComputedStyle(n).borderTopLeftRadius : null;
      } });
      return r.result;
    }, `${SITE}/notes.html`);
    const setStyle = (style) => ext(ctx, (s) => chrome.storage.local.get('core:appearance').then((g) => chrome.storage.local.set({ 'core:appearance': { ...g['core:appearance'], style: s } })), style);
    try {
      await expect.poll(radius).toBe(STYLE === 'jalur' ? '0px' : '16px');
      // Translate's page CSS is registered per style (it applies from the next page load).
      const registered = () => ext(ctx, async () => (await chrome.scripting.getRegisteredContentScripts({ ids: ['tr-yt', 'tr-article'] })).map((r) => `${r.id}:${r.css}`).sort().join());
      await setStyle('jalur');
      await expect.poll(radius).toBe('0px');
      await expect.poll(registered).toBe('tr-article:ui/styles/jalur/page-article.css,tr-yt:ui/styles/jalur/page-yt.css');
      await setStyle('semesta');
      await expect.poll(radius).toBe('16px');
      await expect.poll(registered).toBe('tr-article:modules/translate/article.css,tr-yt:modules/translate/yt.css');
    } finally {
      await setAppearance(ctx, 'dark');
      await page.close();
    }
  });

  // A missing registry (stale registration, failed inject) or a failed sheet fetch must never keep the injected UIs from appearing.
  test('page UIs without the registry', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await setAppearance(ctx, 'dark');
    const bare = (urlPrefix, files, message) => ext(ctx, async (a) => {
      const [tab] = await chrome.tabs.query({ url: `${a.urlPrefix}*` });
      const target = { tabId: tab.id, frameIds: [0] };
      await chrome.scripting.executeScript({ target, world: 'ISOLATED', func: () => { delete globalThis.MCU_STYLES; } });
      await chrome.scripting.executeScript({ target, files: a.files });
      if (a.message) await chrome.tabs.sendMessage(tab.id, a.message, { frameId: 0 });
    }, { urlPrefix, files, message });
    const radius = (url) => ext(ctx, async (urlPrefix) => {
      const [tab] = await chrome.tabs.query({ url: `${urlPrefix}*` });
      const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'ISOLATED', func: () => {
        const n = window.__mcuNotes?.shadow.querySelector('.note');
        return n ? getComputedStyle(n).borderTopLeftRadius : null;
      } });
      return r.result;
    }, url);
    const notes = await open(`${SITE}/notes.html`, { width: 1000, height: 700 });
    try {
      await expect.poll(() => radius(`${SITE}/notes.html`)).toBe('16px');
      await bare(`${SITE}/notes.html`, ['modules/notes/content.js']);
      await expect.poll(() => radius(`${SITE}/notes.html`)).toBe('16px'); // the Semesta sheet, found without the registry
    } finally {
      await notes.close();
    }
    for (const [url, files, message] of [
      [`${SITE}/shop.html`, ['modules/adblock/picker.js']],
      [`${SITE}/article.html`, ['modules/shot/content.js'], { type: 'sh:start', mode: null }],
    ]) {
      const page = await open(url, { width: 1000, height: 700 });
      try {
        await page.waitForTimeout(500);
        const before = await page.screenshot();
        await bare(url, files, message);
        await page.waitForTimeout(1500);
        expect((await page.screenshot()).equals(before), `${files[0]} drew nothing`).toBe(false);
      } finally {
        await page.close();
      }
    }
  });

  test('options first load jalur', async () => {
    test.skip(!!OUT, 'behaviour check, not a capture');
    await setLock(ctx, 'open');
    await ext(ctx, () => Promise.all([
      chrome.storage.local.set({ 'core:appearance': { theme: 'dark', motion: 'minimal', style: 'jalur', accents: { jalur: 'sinyal' }, welcome: false } }),
      localStorage.removeItem('mcu:appearance'),
    ]));
    const page = await open(`${ctx.base}/options.html#adblock`, { width: 1280, height: 900 });
    try {
      await expect(page.locator('html')).toHaveAttribute('data-style', 'jalur');
      await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('link[data-sheet]')].every((l) => l.getAttribute('href').startsWith('/ui/styles/jalur/') && !l.dataset.pending))).toBe(true);
      await page.waitForTimeout(1500);
      // 59px bar + 81px offset: where the mockup puts a section reached from the index
      const top = await page.evaluate(() => document.getElementById('sec-adblock').getBoundingClientRect().top);
      expect(Math.abs(top - 140)).toBeLessThan(2);
    } finally {
      await setAppearance(ctx, 'dark');
      await page.close();
    }
  });
});
