// Self-check for article.js on X (fake page, no browser): node modules/translate/article.check.mjs [file]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(process.argv[2] || new URL('./article.js', import.meta.url), 'utf8');

const text = (t) => ({ nodeType: 3, nodeValue: t, textContent: t });
const img = (alt) => ({ nodeType: 1, tagName: 'IMG', alt, textContent: '', childNodes: [] });
function el(tag = 'DIV') {
  const node = {
    nodeType: 1, tagName: tag, childNodes: [], kids: [], attrs: {}, on: {}, hidden: false, textContent: '', className: '', isConnected: true, disabled: false,
    classList: { contains: (k) => node.className.split(' ').includes(k) },
    setAttribute(k, v) { node.attrs[k] = v; }, getAttribute: (k) => node.attrs[k] ?? null, removeAttribute(k) { delete node.attrs[k]; },
    addEventListener(type, fn) { node.on[type] = fn; }, append(...k) { node.kids.push(...k); }, remove() { node.removed = true; }, after(n) { node.next = n; },
    click() { return node.on.click?.({ preventDefault() {}, stopPropagation() {} }); },
  };
  return node;
}
function tweet(lang, ...kids) {
  const t = el();
  t.attrs = { lang, 'data-testid': 'tweetText' };
  t.childNodes = kids;
  return t;
}

const tweets = [tweet('en', text('Shipping today '), img('🚀')), tweet('id', text('Halo semua')), tweet('und', text('😂'))];
const sent = [];
let observer = null;
const document = {
  documentElement: el('HTML'),
  body: el('BODY'),
  querySelector: () => null,
  querySelectorAll: (sel) => (sel.includes('tweetText') ? tweets : []),
  createElement: (tag) => el(tag.toUpperCase()),
};
const chrome = {
  storage: { local: { get: async () => ({ 'tr:settings': { lang: 'id' } }) } },
  runtime: { sendMessage: async (m) => { sent.push(m); return { ok: true, items: m.blocks.map((b) => `ID:${b}`) }; }, onMessage: { addListener() {}, removeListener() {} } },
  i18n: { getMessage: () => '', getUILanguage: () => 'en', detectLanguage: (t, cb) => cb({ isReliable: true, languages: [{ language: 'en' }] }) },
};
const ctx = {
  window: {}, document, chrome, location: { hostname: 'x.com' }, Node: { TEXT_NODE: 3, ELEMENT_NODE: 1, COMMENT_NODE: 8 },
  MutationObserver: class { constructor(fn) { observer = fn; } observe() {} disconnect() {} },
  setTimeout: (fn) => fn(), clearTimeout() {}, Map, Set, Promise, String, Number,
};
vm.runInNewContext(code, ctx);
await new Promise((r) => setImmediate(r));

const flush = () => new Promise((r) => setImmediate(r));
const btnOf = (t) => t.next?.kids.find((k) => k.tagName === 'BUTTON');
const boxOf = (t) => t.next?.kids.find((k) => k.className === 'tr-x');

assert.equal(sent.length, 0, 'X must not translate by itself: only a click on a post pays');
assert.ok(btnOf(tweets[0]), 'a foreign post gets a translate button');
assert.equal(tweets[1].next, undefined, 'a post already in the target language gets nothing');
assert.equal(tweets[2].next, undefined, 'an emoji-only post (lang und) gets nothing');

btnOf(tweets[0]).click();
await flush();
assert.equal(sent.length, 1);
assert.deepEqual([...sent[0].blocks], ['Shipping today 🚀'], 'only the clicked post goes out, emoji kept from the image alt');
assert.equal(boxOf(tweets[0])?.textContent, 'ID:Shipping today 🚀', 'translation goes under the post');
assert.equal(tweets[0].childNodes.length, 2, 'original post nodes must stay as they were');

// A post loaded while scrolling gets a button, not a paid call.
tweets.push(tweet('ja', text('こんにちは')));
assert.ok(observer, 'X needs a mutation observer for posts loaded while scrolling');
observer([]);
await flush();
assert.equal(sent.length, 1);
assert.ok(btnOf(tweets[3]));

// "Show more" on a post that was translated: redo it in full.
tweets[0].childNodes.push(text(' and the rest of the long post'));
observer([]);
await flush();
assert.equal(sent.length, 2);
assert.deepEqual([...sent[1].blocks], ['Shipping today 🚀 and the rest of the long post'], 'expanded post must be translated again in full');
assert.equal(boxOf(tweets[0])?.textContent, 'ID:Shipping today 🚀 and the rest of the long post');

// The button then shows / hides the translation without another call.
btnOf(tweets[0]).click();
await flush();
assert.equal(boxOf(tweets[0]).hidden, true);
assert.equal(sent.length, 2);
// ---------- blogs: one button per page, nothing paid until it is clicked ----------
{
  const para = el('P');
  para.childNodes = [text('Hello world from the blog')];
  para.closest = () => null;
  para.querySelector = () => null;
  para.getClientRects = () => [1];
  para.replaceChildren = (...n) => { para.childNodes = n; };
  const root = el('ARTICLE');
  root.querySelectorAll = () => [para];
  let floating = null;
  const html = el('HTML');
  html.append = (n) => { floating = n; };
  const sentBlog = [];
  const doc = {
    documentElement: html, body: el('BODY'),
    querySelector: (sel) => (sel === 'article' ? root : null), querySelectorAll: () => [],
    createElement: (tag) => el(tag.toUpperCase()), createTextNode: (t) => text(t),
  };
  const chromeBlog = {
    storage: { local: { get: async () => ({ 'tr:settings': { lang: 'id', excludedSites: [] } }) } },
    runtime: { sendMessage: async (m) => { sentBlog.push(m); return { ok: true, items: m.blocks.map((b) => `ID:${b}`) }; }, onMessage: { addListener() {}, removeListener() {} } },
    i18n: { getMessage: () => '', getUILanguage: () => 'en', detectLanguage: (t, cb) => cb({ isReliable: true, languages: [{ language: 'en' }] }) },
  };
  vm.runInNewContext(code, { ...ctx, window: {}, document: doc, chrome: chromeBlog, location: { hostname: 'blog.example.com' } });
  await flush();
  assert.equal(sentBlog.length, 0, 'a blog must not be translated by itself');
  assert.equal(floating?.hidden, false, 'a foreign page gets the translate button');
  assert.equal(floating.textContent, 'tr_translate_page');
  floating.click();
  await flush();
  assert.equal(sentBlog.length, 1, 'the click translates the page');
  assert.equal(para.childNodes.map((n) => n.textContent).join(''), 'ID:Hello world from the blog');
  assert.equal(floating.textContent, 'tr_show_original');
}
// ---------- Reddit: per post and per comment, language from Chrome's detector ----------
{
  const para = (t) => { const p = el('P'); p.childNodes = [text(t)]; return p; };
  const slot = (name, ...kids) => { const d = el(); d.attrs.slot = name; d.childNodes = kids; d.append = (n) => { d.kids.push(n); d.childNodes.push(n); }; return d; };
  const title = slot('title', text('Best ramen in Tokyo?'));
  // Live shape: <shreddit-post-text-body slot="text-body"> around a <div slot="text-body">.
  const innerBody = slot('text-body', para('I am visiting next week.'), para('Any tips?'));
  const body = slot('text-body', innerBody);
  const post = el('SHREDDIT-POST');
  post.querySelector = (sel) => (sel === '[slot="title"]' ? title : null);
  post.querySelectorAll = (sel) => (sel === '[slot="text-body"]' ? [body, innerBody] : []);
  const enComment = slot('comment', para('Try Ichiran.'));
  const idComment = slot('comment', para('Coba Ichiran saja, enak sekali.'));
  const sentR = [];
  const doc = {
    documentElement: el('HTML'), body: el('BODY'), querySelector: () => null,
    querySelectorAll: (sel) => (sel === 'shreddit-post' ? [post] : sel.startsWith('shreddit-comment') ? [enComment, idComment] : []),
    createElement: (tag) => el(tag.toUpperCase()),
  };
  const chromeR = {
    storage: { local: { get: async () => ({ 'tr:settings': { lang: 'id' } }) } },
    runtime: { sendMessage: async (m) => { sentR.push(m); return { ok: true, items: m.blocks.map((b) => `ID:${b}`) }; }, onMessage: { addListener() {}, removeListener() {} } },
    i18n: { getMessage: () => '', getUILanguage: () => 'en', detectLanguage: (t, cb) => cb({ isReliable: true, languages: [{ language: t.startsWith('Coba') ? 'id' : 'en' }] }) },
  };
  let obs = null;
  let winClick = null;
  vm.runInNewContext(code, { ...ctx, window: { addEventListener: (t, fn) => { if (t === 'click') winClick = fn; } }, document: doc, chrome: chromeR, location: { hostname: 'www.reddit.com' },
    MutationObserver: class { constructor(fn) { obs = fn; } observe() {} disconnect() {} } });
  await flush();
  const wrapIn = (n) => n.kids.find((k) => k.className === 'tr-xwrap');
  assert.equal(sentR.length, 0, 'Reddit must not translate by itself');
  assert.ok(wrapIn(innerBody), 'a foreign post gets its button inside the inner body (the one Reddit renders)');
  assert.equal(wrapIn(body), undefined, 'never as a plain child of the outer body component: Reddit does not show it');
  assert.ok(wrapIn(enComment), 'a foreign comment gets a button');
  assert.equal(wrapIn(idComment), undefined, 'a comment in the target language gets nothing');
  wrapIn(innerBody).kids[0].click();
  await flush();
  assert.deepEqual([...sentR[0].blocks], ['Best ramen in Tokyo?\n\nI am visiting next week.\nAny tips?'], 'title and body go out as one post, paragraphs kept');
  assert.equal(wrapIn(innerBody).kids[1].textContent, 'ID:' + sentR[0].blocks[0]);
  wrapIn(innerBody).childNodes = [text('Sembunyikan terjemahan')];
  obs([]);
  await flush();
  assert.equal(sentR.length, 1, 'our own inserted translation must not count as a changed post');
  // Feed: Reddit's full-card link sits on top, so the click lands on it; the button under the pointer must still win.
  const overlay = { closest: () => null };
  doc.elementsFromPoint = () => [overlay, wrapIn(enComment).kids[0]];
  let prevented = false;
  winClick({ target: overlay, clientX: 5, clientY: 5, preventDefault() { prevented = true; }, stopPropagation() {} });
  await flush();
  assert.ok(prevented, 'a click on our button under the card link must not open the post');
  assert.deepEqual([...sentR[1].blocks], ['Try Ichiran.'], 'that click translates the item under the pointer');
  doc.elementsFromPoint = () => [overlay];
  prevented = false;
  winClick({ target: overlay, clientX: 9, clientY: 9, preventDefault() { prevented = true; }, stopPropagation() {} });
  assert.equal(prevented, false, 'other clicks on the card still open the post');
}
// ---------- WhatsApp Web: per incoming message, plus "Ubah ke Inggris" on what the owner types ----------
{
  const para = (t) => { const p = el('P'); p.childNodes = [text(t)]; return p; };
  // A bubble ([data-pre-plain-text]) holding its text span(s); spans nested in another text span are part of it.
  const bubble = (spans, own) => {
    const m = el();
    m.closest = (sel) => (own && sel.includes('true_') ? {} : null);
    m.querySelectorAll = () => spans;
    return m;
  };
  const span = (t, outer = null) => { const s = el('SPAN'); s.childNodes = [text(t)]; s.parentElement = { closest: () => outer }; return s; };
  const msg = (t, own) => bubble([span(t)], own);
  const btnIn = (m) => m.kids.find((k) => k.className === 'tr-xwrap')?.kids[0];
  const enMsg = msg('See you tomorrow at the office');
  const idMsg = msg('Coba besok saja ya');
  const ownEn = msg('On my way, see you soon', true);
  // A numbered list: one outer span with every item, and one nested span per item.
  const outer = span('');
  outer.childNodes = [text('1. Ok but also time mentioned'), el('BR'), text('2. each platform separately')];
  const list = bubble([outer, span('1. Ok but also time mentioned', outer), span('2. each platform separately', outer)]);
  const box = el('DIV');
  box.childNodes = [para('Aku sampai jam tujuh')];
  box.focus = () => {};
  const events = [];
  box.dispatchEvent = (ev) => { events.push(ev); if (pasteWorks) box.childNodes = [para(ev.clipboardData.getData('text/plain'))]; };
  let beside = null;
  box.parentElement = { before: (n) => { beside = n; } };
  let insertWorks = true;
  let pasteWorks = true;
  const cmds = [];
  const sentW = [];
  const doc = {
    documentElement: el('HTML'), body: el('BODY'),
    querySelector: (sel) => (sel === 'footer [contenteditable="true"]' ? box : null),
    querySelectorAll: (sel) => (sel === '[data-pre-plain-text]' ? [enMsg, idMsg, ownEn, list] : []),
    createElement: (tag) => el(tag.toUpperCase()),
    createElementNS: (_, tag) => el(tag.toUpperCase()),
    execCommand: (c, _, v) => { cmds.push([c, v]); if (c === 'insertText' && insertWorks) box.childNodes = [para(v)]; return true; },
  };
  const chromeW = {
    storage: { local: { get: async () => ({ 'tr:settings': { lang: 'id' } }) } },
    runtime: { sendMessage: async (m) => { sentW.push(m); return { ok: true, items: m.blocks.map((b) => `EN:${b}`) }; }, onMessage: { addListener() {}, removeListener() {} } },
    i18n: { getMessage: () => '', getUILanguage: () => 'en', detectLanguage: (t, cb) => cb({ isReliable: true, languages: [{ language: /^(Coba|Aku)/.test(t) ? 'id' : 'en' }] }) },
  };
  class DataTransfer { constructor() { this.d = {}; } setData(k, v) { this.d[k] = v; } getData(k) { return this.d[k]; } }
  class ClipboardEvent { constructor(type, o) { this.type = type; Object.assign(this, o); } }
  // The 800 ms scan timer is held for the test to fire; short waits run at once.
  const timers = [];
  let obsW = null;
  vm.runInNewContext(code, { ...ctx, window: {}, document: doc, chrome: chromeW, location: { hostname: 'web.whatsapp.com' }, DataTransfer, ClipboardEvent,
    setTimeout: (fn, ms) => (ms === 800 ? timers.push(fn) : (fn(), 0)), clearTimeout: (id) => { if (id) timers[id - 1] = null; },
    MutationObserver: class { constructor(fn) { obsW = fn; } observe() {} disconnect() {} } });
  await flush();
  assert.equal(sentW.length, 0, 'WhatsApp must not translate by itself');
  assert.ok(btnIn(enMsg), 'a foreign incoming message gets a translate button at the bottom of its bubble');
  assert.equal(btnIn(idMsg), undefined, 'a message in the target language gets nothing');
  assert.equal(btnIn(ownEn), undefined, 'the owner\'s own messages get nothing');
  assert.equal(list.kids.filter((k) => k.className === 'tr-xwrap').length, 1, 'a list message gets one button for the whole bubble');
  await btnIn(list).click();
  await flush();
  assert.deepEqual([...sentW.shift().blocks], ['1. Ok but also time mentioned\n2. each platform separately'], 'the whole bubble goes out once, items not repeated');
  assert.equal(beside?.attrs['aria-label'], 'tr_to_english', 'the compose row gets the English icon button');
  await beside.click();
  await flush();
  assert.equal(sentW[0].lang, 'en', 'what the owner types goes into English, not the reading language');
  assert.deepEqual([...sentW[0].blocks], ['Aku sampai jam tujuh']);
  // Paste first: Lexical keeps each pasted line as a paragraph; insertText ran the lines together.
  assert.deepEqual(cmds, [['selectAll', undefined]], 'the typed text is replaced, never sent');
  assert.equal(events.at(-1)?.type, 'paste', 'the translation goes in as a paste');
  assert.equal(events.at(-1).clipboardData.getData('text/plain'), 'EN:Aku sampai jam tujuh');
  assert.equal(beside.attrs['aria-label'], 'tr_to_english');
  // The editor ignored the paste: insertText carries the translation instead.
  box.childNodes = [para('Aku capek')];
  pasteWorks = false;
  cmds.length = 0;
  await beside.click();
  await flush();
  assert.deepEqual(cmds.at(-1), ['insertText', 'EN:Aku capek'], 'insertText is the fallback when paste changes nothing');
  assert.equal(box.childNodes[0].childNodes[0].nodeValue, 'EN:Aku capek');
  assert.equal(beside.attrs['aria-label'], 'tr_to_english');
  // Neither worked: the button says so instead of looking done.
  box.childNodes = [para('Aku lapar')];
  insertWorks = false;
  await beside.click();
  await flush();
  assert.equal(beside.attrs['aria-label'], 'tr_wa_rejected');
  // Typed on while the translation was on its way: the newer text stays.
  cmds.length = 0;
  chromeW.runtime.sendMessage = async () => { box.childNodes = [para('Aku sampai jam delapan')]; return { ok: true, items: ['EN:x'] }; };
  await beside.click();
  await flush();
  assert.equal(cmds.length, 0, 'text typed during the wait must not be overwritten');
  assert.equal(beside.attrs['aria-label'], 'tr_text_changed');
  // Older messages loaded while scrolling up, on a page that keeps changing: the first scheduled scan must still run.
  const older = msg('This is an older message');
  doc.querySelectorAll = (sel) => (sel === '[data-pre-plain-text]' ? [older, enMsg, idMsg, ownEn, list] : []);
  const before = timers.length;
  obsW([]); obsW([]); obsW([]);
  timers[before]?.();
  await flush();
  assert.ok(btnIn(older), 'a message loaded while the page keeps changing still gets its button');
}
console.log('article ok');
