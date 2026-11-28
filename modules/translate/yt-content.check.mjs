// Self-check for yt-content.js in a fake page (no browser): node modules/translate/yt-content.check.mjs [file]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const file = process.argv[2] || new URL('./yt-content.js', import.meta.url);
const code = readFileSync(file, 'utf8');

function el() {
  const node = {
    children: [], dataset: {}, classList: Object.assign(new Set(), { toggle(c, on) { if (on) this.add(c); else this.delete(c); } }), hidden: false, textContent: '', attrs: {}, parent: null,
    append(...kids) { for (const k of kids) { k.parent = node; node.children.push(k); } },
    setAttribute(k, v) { node.attrs[k] = v; },
    on: {},
    addEventListener(type, fn) { node.on[type] = fn; },
    click() { return node.on.click?.(); },
    querySelector: () => null,
    remove() { if (node.parent) node.parent.children = node.parent.children.filter((c) => c !== node); },
  };
  return node;
}

function page() {
  const sent = [];
  const player = el();
  const video = { ...el(), currentTime: 0, paused: true };
  player.querySelector = (sel) => (sel === 'video' ? video : null);
  const listeners = {};
  const window = { addEventListener: (type, fn) => { listeners[type] = fn; } };
  const document = {
    documentElement: { dataset: {} },
    getElementById: (id) => (id === 'movie_player' ? player : null),
    createElement: () => el(),
    addEventListener: (type, fn) => { listeners[`doc:${type}`] = fn; },
  };
  const chrome = {
    storage: { local: { get: async () => ({}) } },
    i18n: { getMessage: () => '', getUILanguage: () => 'en' },
    runtime: { sendMessage: (m) => new Promise((resolve) => sent.push({ m, resolve })) },
  };
  const ctx = { window, document, chrome, location: { origin: 'https://www.youtube.com' }, requestAnimationFrame() {}, setTimeout: (fn) => fn(), clearTimeout() {}, Number };
  vm.runInNewContext(code, ctx);
  const lines = (id) => listeners.message({ source: window, origin: 'https://www.youtube.com', data: { type: 'tr:yt-lines', videoId: id, title: 't', lines: [{ t: 0, d: 1000, s: 'hello' }] } });
  return { sent, player, lines, nav: () => listeners['doc:yt-navigate-start']() };
}
const flush = () => new Promise((r) => setImmediate(r));

const paid = (p) => p.sent.filter((x) => !x.m.cachedOnly);
const walk = (n) => [n, ...n.children.flatMap(walk)];
const btn = (p, label) => walk(p.player).find((n) => n.attrs['aria-label']?.startsWith(label));

// Opening a video asks only the cache (free); nothing is paid until the button is clicked.
{
  const p = page();
  p.lines('aaaaaaaaaaa');
  assert.equal(p.sent.length, 1);
  assert.equal(p.sent[0].m.cachedOnly, true, 'opening a video must not start a paid translation');
  p.sent[0].resolve({ ok: true, chunks: [], done: false, next: 0 });
  await flush();
  assert.equal(paid(p).length, 0);
  assert.ok(btn(p, 'tr_yt_translate'), 'a translate button must be offered');
  assert.equal(p.player.classList.has('tr-on'), false, "YouTube's own captions stay until a translation shows");
  btn(p, 'tr_yt_translate').click();
  await flush();
  assert.equal(paid(p).length, 1, 'the click starts the paid translation');
}

// A video already in the cache shows at once, no click, no cost.
{
  const p = page();
  p.lines('ddddddddddd');
  p.sent[0].resolve({ ok: true, chunks: [{ index: 0, start: 0, count: 1, items: ['halo'] }], done: true, next: 1 });
  await flush();
  assert.equal(paid(p).length, 0);
  assert.equal(p.player.classList.has('tr-on'), true, 'cached translation shows and hides the native captions');
  assert.equal(btn(p, 'tr_yt_translate')?.hidden ?? true, true, 'nothing left to translate: no translate button');
}

// A → B → A while A's paid request is still out: the stale loop must not keep paying.
{
  const p = page();
  p.lines('aaaaaaaaaaa');
  p.sent[0].resolve({ ok: true, chunks: [], done: false, next: 0 });
  await flush();
  btn(p, 'tr_yt_translate').click();
  await flush();
  const first = paid(p)[0];
  p.nav();
  p.lines('bbbbbbbbbbb');
  p.lines('aaaaaaaaaaa');
  const before = paid(p).length;
  first.resolve({ ok: true, chunks: [{ index: 0, start: 0, count: 1, items: ['halo'] }], done: false, next: 1 });
  await flush();
  assert.equal(paid(p).length, before, 'stale loop for the first visit sent another paid request');
}

// No key / cap reached after the click: buttons stay for a retry, no foreign text, captions back.
{
  const p = page();
  p.lines('ccccccccccc');
  p.sent[0].resolve({ ok: true, chunks: [], done: false, next: 0 });
  await flush();
  btn(p, 'tr_yt_translate').click();
  await flush();
  paid(p)[0].resolve({ ok: false, error: 'Isi API key Claude di pengaturan Terjemah & Ringkas.', chunks: [] });
  await flush();
  assert.equal(p.player.classList.has('tr-on'), false, 'native captions must come back when nothing translated');
  assert.equal(btn(p, 'tr_yt_translate')?.hidden, false, 'the button must stay for a retry');
}
console.log('yt-content ok');
