import assert from 'node:assert/strict';
import fs from 'node:fs';
import './styles.js';
import { normalizeAppearance, validPatch, sheetHref, applyAppearance, styleHas } from './appearance.js';
import { loadStyles } from '../core/panel.js';

const root = new URL('..', import.meta.url).pathname;
const S = globalThis.MCU_STYLES;

assert.equal(normalizeAppearance({}).style, 'semesta');
assert.equal(normalizeAppearance({ style: 'hilang' }).style, 'semesta');
const m = normalizeAppearance({ accent: 'ion' });
assert.equal(m.accents.semesta, 'ion');
assert.equal(m.accents.jalur, 'sinyal');
assert.equal(m.accent, 'ion');
assert.equal(normalizeAppearance({ style: 'jalur', accents: { semesta: 'ion' } }).accent, 'sinyal');
assert.equal(normalizeAppearance({ style: 'jalur', accents: { jalur: 'ion' } }).accent, 'sinyal');
assert.equal(normalizeAppearance({ style: 'jalur', accents: { jalur: 'rel' } }).accent, 'rel');
assert.equal(normalizeAppearance({ accent: 'nova', accents: { semesta: 'ion' } }).accents.semesta, 'ion');
assert.deepEqual(validPatch({ accent: 'rel' }, normalizeAppearance({ style: 'jalur' })), { accents: { semesta: 'solar', jalur: 'rel' } });
assert.deepEqual(validPatch({ accent: 'rel' }, normalizeAppearance({})), {});
assert.deepEqual(validPatch({ style: 'hilang' }, normalizeAppearance({})), {});
assert.deepEqual(validPatch({ style: 'jalur', theme: 'dark' }, normalizeAppearance({})), { style: 'jalur', theme: 'dark' });
for (const [k, p] of Object.entries(S.semesta.sheets)) {
  assert.ok(S.jalur.sheets[k], `jalur lacks ${k}`);
  assert.ok(fs.existsSync(root + p), `missing ${p}`);
  if (process.env.MCU_JALUR === '1') assert.ok(fs.existsSync(root + S.jalur.sheets[k]), `missing ${S.jalur.sheets[k]}`);
}
assert.equal(sheetHref('popup', 'hilang'), '/popup.css');
assert.equal(sheetHref('panel/tabs', 'jalur'), '/ui/styles/jalur/panel-tabs.css');

// Fake document: a style change inserts the new link after the old one and drops the old one once the new one loaded.
// With `hold` set, loads fire only when the test says so.
let hold = false;
const pending = [];
const links = [];
const mkLink = (key, href) => ({
  dataset: key ? { sheet: key } : {}, _h: href, onload: null, onerror: null,
  get href() { return this._h; },
  set href(v) { this._h = v; queueMicrotask(() => { if (hold) pending.push(this); else { this.onload?.(); this.dispatchEvent(new Event('load')); } }); },
  getAttribute(n) { return n === 'href' ? this._h : null; },
  after(n) { links.splice(links.indexOf(this) + 1, 0, n); },
  remove() { links.splice(links.indexOf(this), 1); },
  _l: [],
  addEventListener(t, f) { this._l.push([t, f]); },
  dispatchEvent(e) { for (const [t, f] of this._l) if (t === e.type) f(e); },
});
links.push(...['tokens', 'components', 'popup'].map((k) => mkLink(k, S.semesta.sheets[k])));
const fakeDoc = {
  documentElement: { dataset: {} },
  head: { querySelectorAll: () => links, append: (l) => links.push(l) },
  createElement: () => mkLink('', ''),
  querySelectorAll: () => links,
};
fakeDoc.documentElement.ownerDocument = fakeDoc;
globalThis.document = fakeDoc;
globalThis.location = { href: 'chrome-extension://x/popup.html' };
const old = [...links];
hold = true;
const switched = applyAppearance(normalizeAppearance({ style: 'jalur' }), fakeDoc.documentElement).loaded;
await Promise.resolve();
await Promise.resolve();
assert.equal(links.length, 6, 'new links inserted beside the old ones');
for (const o of old) assert.ok(links.includes(o), 'old link kept until the new one loaded');
assert.equal(pending.length, 3);
pending.splice(0).forEach((l) => l.onload());
await switched;
hold = false;
for (const o of old) assert.ok(!links.includes(o), 'old link removed after load');
assert.equal(links.length, 3);
for (const l of links) assert.equal(l.href, sheetHref(l.dataset.sheet, 'jalur'));
assert.equal(fakeDoc.documentElement.dataset.style, 'jalur');
// Rapid double switch (semesta -> jalur -> semesta before any load): one link per key, newest href, every `loaded` settles.
const tick = async () => { for (let i = 0; i < 3; i++) await Promise.resolve(); };
await applyAppearance(normalizeAppearance({}), fakeDoc.documentElement).loaded;
hold = true;
const first = applyAppearance(normalizeAppearance({ style: 'jalur' }), fakeDoc.documentElement).loaded;
await tick();
// A waiter (options.js first load) listening on the pending link must hear it when it is cancelled.
const waited = links.filter((l) => l.dataset.pending);
assert.ok(waited.length > 0);
const heard = waited.map((l) => new Promise((r) => { l.addEventListener('load', r); l.addEventListener('error', r); }).then(() => true));
let silent = 0;
heard.forEach((p) => p.then(() => { silent += 1; }));
const second = applyAppearance(normalizeAppearance({}), fakeDoc.documentElement).loaded;
await tick();
assert.equal(links.length, 3, 'the superseded pending link is dropped at once');
assert.equal(silent, waited.length, 'every cancelled pending link fires an event its waiter hears');
pending.splice(0).forEach((l) => l.onload?.());
await Promise.all([first, second]);
hold = false;
assert.equal(links.length, 3, 'one link per sheet after a double switch');
assert.equal(new Set(links.map((l) => l.dataset.sheet)).size, 3);
for (const l of links) assert.equal(l.href, sheetHref(l.dataset.sheet, 'semesta'));
await applyAppearance(normalizeAppearance({ style: 'jalur' }), fakeDoc.documentElement).loaded;

// A sheet that fails to load keeps the old one in place.
hold = true;
const failing = applyAppearance(normalizeAppearance({}), fakeDoc.documentElement).loaded;
await tick();
pending.splice(0).forEach((l) => l.onerror?.());
await failing;
hold = false;
assert.equal(links.length, 3, 'failed new links removed');
for (const l of links) assert.equal(l.href, sheetHref(l.dataset.sheet, 'jalur'), 'old sheet kept on error');
await applyAppearance(normalizeAppearance({ style: 'jalur' }), fakeDoc.documentElement).loaded;

await loadStyles('panel/tabs');
await loadStyles('panel/tabs');
assert.equal(links.length, 4);
assert.equal(links[3].href, sheetHref('panel/tabs', 'jalur'));
await applyAppearance(normalizeAppearance({}), fakeDoc.documentElement).loaded;
for (const l of links) assert.equal(l.href, sheetHref(l.dataset.sheet, 'semesta'));
// A panel sheet still loading when the style switches: its load never fires, so removing it must settle loadStyles.
hold = true;
let panelSettled = false;
const panelLoad = loadStyles('panel/notes').then(() => { panelSettled = true; });
await tick();
const stuck = pending.splice(0);
assert.equal(stuck.length, 1, 'the panel link is waiting on its load');
const swapped = applyAppearance(normalizeAppearance({ style: 'jalur' }), fakeDoc.documentElement).loaded;
await tick();
pending.splice(0).filter((l) => l.dataset.pending).forEach((l) => l.onload());
await swapped;
hold = false;
await tick();
assert.equal(panelSettled, true, 'loadStyles settles when its old link is swapped out');
await panelLoad;
await applyAppearance(normalizeAppearance({}), fakeDoc.documentElement).loaded;
assert.equal(styleHas('sky'), true);
assert.equal(styleHas('gate'), false);
fakeDoc.documentElement.dataset.style = 'jalur';
assert.equal(styleHas('sky'), false);
assert.equal(styleHas('welcome'), false);
assert.equal(styleHas('gate'), true);
console.log('appearance ok');
