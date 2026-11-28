// Captures the redesign mockups (file:// pages) at the live viewports into out/mockup/, named like the
// live captures so compare.mjs can pair them. Only runs for `npm run jalur` (MCU_OUT set).
import { test, chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { POPUP_CASES } from './popup-cases.mjs';
import { OPTIONS_CASES } from './options-cases.mjs';
import { NEWTAB_CASES } from './newtab-cases.mjs';
import { LOCK_CASES } from './lock-cases.mjs';
import { EDITOR_CASES } from './editor-cases.mjs';
import { SITE_CASES } from './site-cases.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const MOCK = resolve(here, '../../docs/redesign/2026-11-15');
const OUT = join(here, 'out', 'mockup');

test.skip(!process.env.MCU_OUT, 'mockup capture runs only for npm run jalur');
test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

// Injected page UIs: the demo .frame of overlays.html (docs/redesign/2026-11-15) as an element capture, brought to the state the
// live page shows by the demo's own button. The mock navigation strip is hidden (it is sticky and would cover the frame).
for (const theme of ['light', 'dark']) {
  for (const [name, c] of Object.entries(SITE_CASES)) {
    test(`mockup ${name} ${theme}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
      await context.addInitScript((t) => {
        try { localStorage.setItem('mcu-redesign', JSON.stringify({ theme: t, accent: 'sinyal', motion: 'minimal' })); } catch { /* blocked */ }
        const add = () => {
          const s = document.createElement('style');
          s.textContent = '.mock{display:none!important}:root{--mock-h:0px!important}';
          document.documentElement.append(s);
        };
        if (document.documentElement) add();
        else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); add(); } }).observe(document, { childList: true });
      }, theme);
      const page = await context.newPage();
      await page.goto(pathToFileURL(join(MOCK, 'overlays.html')).href);
      await page.waitForTimeout(1500);
      if (c.act) {
        await page.locator(c.act).click();
        await page.mouse.move(1, 1);
        await page.waitForTimeout(2600);
      }
      await page.mouse.move(1, 1);
      await page.locator(c.frame).screenshot({ path: join(OUT, `${name}-${theme}.png`), animations: 'disabled', caret: 'hide', style: readFileSync(join(here, 'shots.css'), 'utf8') });
      await context.close();
    });
  }
}

// Popup: the home grid and each module panel (opened by its tile), the case's control hovered and focused. The mockup's
// .pop is 384 x 600, the live Jalur popup is captured at the same size.
for (const theme of ['light', 'dark']) {
  for (const [id, { mock }] of Object.entries(POPUP_CASES)) {
    test(`mockup popup ${id} ${theme}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 1000, height: 720 }, colorScheme: theme, reducedMotion: 'reduce' });
      await context.addInitScript((t) => {
        try { localStorage.setItem('mcu-redesign', JSON.stringify({ theme: t, accent: 'sinyal', motion: 'minimal' })); } catch { /* blocked */ }
      }, theme);
      const page = await context.newPage();
      await page.goto(pathToFileURL(join(MOCK, 'popup.html')).href);
      await page.waitForTimeout(1200);
      if (id !== 'home') await page.locator(`.tile[data-id="${id}"] .tile-o`).click();
      await page.mouse.move(1, 1);
      await page.waitForTimeout(500);
      const pop = page.locator('.pop');
      const shot = (name) => pop.screenshot({ path: join(OUT, `popup-${name}-${theme}.png`), animations: 'disabled', caret: 'hide', style: readFileSync(join(here, 'shots.css'), 'utf8') });
      await shot(id);
      const first = page.locator(id === 'home' ? mock : `.pb ${mock}`).first();
      await first.hover();
      await page.waitForTimeout(300);
      await shot(`${id}-hover`);
      await page.mouse.move(1, 1);
      await first.focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await page.waitForTimeout(300);
      await shot(`${id}-focus`);
      await context.close();
    });
  }
}

// Options: each section scrolled into place by its #id at the live size, the case's control hovered and focused. The mock
// navigation strip is not part of the design, so it is hidden here (and its 30px offset removed) before the page lays out.
for (const theme of ['light', 'dark']) {
  for (const [id, { mock }] of Object.entries(OPTIONS_CASES)) {
    test(`mockup options ${id} ${theme}`, async () => {
      // The same browser build and flags as the live captures (fixtures.mjs launch): glyph advances differ by a few percent
      // between Playwright's default headless shell and this one, which would show as text that wraps differently.
      const browser = await chromium.launch({ channel: 'chromium', args: ['--disable-gpu', '--num-raster-threads=1', '--force-color-profile=srgb'] });
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
      await context.addInitScript((t) => {
        try { localStorage.setItem('mcu-redesign', JSON.stringify({ theme: t, accent: 'sinyal', motion: 'minimal' })); } catch { /* blocked */ }
        // The init script can run before <html> exists: add the style as soon as it does.
        const add = () => {
          const s = document.createElement('style');
          s.textContent = '.mock{display:none!important}:root{--mock-h:0px!important}';
          document.documentElement.append(s);
        };
        if (document.documentElement) add();
        else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); add(); } }).observe(document, { childList: true });
      }, theme);
      const page = await context.newPage();
      await page.goto(`${pathToFileURL(join(MOCK, 'options.html')).href}#${id}`);
      await page.waitForTimeout(1200);
      // Jump to the section once the fonts are in, as its index link does (the load-time jump runs before text has settled).
      await page.evaluate((s) => document.getElementById(s).scrollIntoView(), id);
      await page.mouse.move(1, 1);
      await page.waitForTimeout(500);
      const shot = (name) => page.screenshot({ path: join(OUT, `${name}-${theme}.png`), animations: 'disabled', caret: 'hide', style: readFileSync(join(here, 'shots.css'), 'utf8') });
      await shot(`options-${id}`);
      const first = page.locator(mock).first();
      await first.hover();
      await page.waitForTimeout(300);
      await shot(`options-${id}-hover`);
      await page.mouse.move(1, 1);
      await page.keyboard.press('Shift');
      await first.focus();
      await page.waitForTimeout(300);
      await shot(`options-${id}-focus`);
      await context.close();
      await browser.close();
    });
  }
}

// New tab and the notes board: each state reached with the mockup's own controls, at the live size, the case's control hovered and
// focused. The mock navigation strip is hidden and its offset removed, as for Options.
for (const theme of ['light', 'dark']) {
  for (const [id, c] of Object.entries(NEWTAB_CASES)) {
    test(`mockup newtab ${id} ${theme}`, async () => {
      const browser = await chromium.launch({ channel: 'chromium', args: ['--disable-gpu', '--num-raster-threads=1', '--force-color-profile=srgb'] });
      const context = await browser.newContext({ viewport: { width: c.size[0], height: c.size[1] }, colorScheme: theme, reducedMotion: 'reduce' });
      await context.addInitScript((t) => {
        try { localStorage.setItem('mcu-redesign', JSON.stringify({ theme: t, accent: 'sinyal', motion: 'minimal' })); } catch { /* blocked */ }
        const add = () => {
          const s = document.createElement('style');
          s.textContent = '.mock{display:none!important}:root{--mock-h:0px!important}';
          document.documentElement.append(s);
        };
        if (document.documentElement) add();
        else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); add(); } }).observe(document, { childList: true });
      }, theme);
      const page = await context.newPage();
      await page.goto(pathToFileURL(join(MOCK, c.mockFile || 'newtab.html')).href);
      await page.waitForTimeout(1500);
      if (c.mockClick) {
        await page.locator(c.mockClick).click();
        await page.mouse.move(1, 1);
        await page.waitForTimeout(800);
      }
      await page.mouse.move(1, 1);
      const shot = (name) => page.screenshot({ path: join(OUT, `newtab-${name}-${theme}.png`), animations: 'disabled', caret: 'hide', style: readFileSync(join(here, 'shots.css'), 'utf8') });
      await shot(id);
      const first = page.locator(c.mock).first();
      await first.hover();
      await page.waitForTimeout(300);
      await shot(`${id}-hover`);
      await page.mouse.move(1, 1);
      await page.keyboard.press('Shift');
      await first.focus();
      await page.waitForTimeout(300);
      await shot(`${id}-focus`);
      await context.close();
      await browser.close();
    });
  }
}

// Lock screen: each face by the mockup's hash, at the live size. The mock navigation strip is hidden and its offset removed.
for (const theme of ['light', 'dark']) {
  for (const [id, c] of Object.entries(LOCK_CASES)) {
    test(`mockup lock ${id} ${theme}`, async () => {
      const browser = await chromium.launch({ channel: 'chromium', args: ['--disable-gpu', '--num-raster-threads=1', '--force-color-profile=srgb'] });
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme, reducedMotion: 'reduce' });
      await context.addInitScript((t) => {
        try { localStorage.setItem('mcu-redesign', JSON.stringify({ theme: t, accent: 'sinyal', motion: 'minimal' })); } catch { /* blocked */ }
        const add = () => {
          const s = document.createElement('style');
          s.textContent = '.mock{display:none!important}:root{--mock-h:0px!important}';
          document.documentElement.append(s);
        };
        if (document.documentElement) add();
        else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); add(); } }).observe(document, { childList: true });
      }, theme);
      const page = await context.newPage();
      await page.goto(`${pathToFileURL(join(MOCK, 'lock.html')).href}#${c.face}`);
      await page.waitForTimeout(1500);
      if (c.fill) {
        await page.locator(c.fill[0]).fill(c.fill[1]);
        await page.keyboard.press('Enter');
        await page.locator('#msg:not(:empty)').waitFor();
        await page.waitForTimeout(800);
      }
      await page.mouse.move(1, 1);
      const shot = (name) => page.screenshot({ path: join(OUT, `lock-${name}-${theme}.png`), animations: 'disabled', caret: 'hide', style: readFileSync(join(here, 'shots.css'), 'utf8') });
      await shot(id);
      const first = page.locator(c.mock).first();
      await first.hover();
      await page.waitForTimeout(300);
      await shot(`${id}-hover`);
      await page.mouse.move(1, 1);
      await page.keyboard.press('Shift');
      await first.focus();
      await page.waitForTimeout(300);
      await shot(`${id}-focus`);
      await context.close();
      await browser.close();
    });
  }
}

// Screenshot editor: the mockup's editor state (#editor) at the live size, a tool chosen with its own button where the case says
// so, the case's control hovered and focused. The mock navigation strip is hidden and its offset removed.
for (const theme of ['light', 'dark']) {
  for (const [id, c] of Object.entries(EDITOR_CASES)) {
    test(`mockup editor ${id} ${theme}`, async () => {
      const browser = await chromium.launch({ channel: 'chromium', args: ['--disable-gpu', '--num-raster-threads=1', '--force-color-profile=srgb'] });
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme, reducedMotion: 'reduce' });
      await context.addInitScript((t) => {
        try { localStorage.setItem('mcu-redesign', JSON.stringify({ theme: t, accent: 'sinyal', motion: 'minimal' })); } catch { /* blocked */ }
        const add = () => {
          const s = document.createElement('style');
          s.textContent = '.mock{display:none!important}:root{--mock-h:0px!important}';
          document.documentElement.append(s);
        };
        if (document.documentElement) add();
        else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); add(); } }).observe(document, { childList: true });
      }, theme);
      const page = await context.newPage();
      await page.goto(`${pathToFileURL(join(MOCK, 'editor.html')).href}#${c.mockHash || 'editor'}`);
      await page.waitForTimeout(1500);
      if (c.mockClick) {
        await page.locator(c.mockClick).click();
        await page.waitForTimeout(800);
      }
      await page.mouse.move(1, 1);
      const shot = (name) => page.screenshot({ path: join(OUT, `${name}-${theme}.png`), animations: 'disabled', caret: 'hide', style: readFileSync(join(here, 'shots.css'), 'utf8') });
      await shot(id);
      const first = page.locator(c.mock).first();
      await first.hover();
      await page.waitForTimeout(300);
      await shot(`${id}-hover`);
      await page.mouse.move(1, 1);
      await page.keyboard.press('Shift');
      await first.focus();
      await page.waitForTimeout(300);
      await shot(`${id}-focus`);
      await context.close();
      await browser.close();
    });
  }
}
