// Self-check for store.js: node modules/translate/store.check.mjs
import assert from 'node:assert/strict';
import * as s from './store.js';

// Target language: follows the browser's language, a valid stored choice always wins.
assert.equal(s.defaultLang('id'), 'id');
assert.equal(s.defaultLang('en-US'), 'en');
assert.equal(s.defaultLang('pt-BR'), 'en');
assert.equal(s.defaultLang('zh-CN'), 'zh');
assert.equal(s.defaultLang('ms'), 'ms');
assert.equal(s.defaultLang(undefined), 'en');
assert.equal(s.cleanSettings({}, 'ja').lang, 'ja');
assert.equal(s.cleanSettings({ lang: 'id' }, 'en').lang, 'id');
assert.equal(s.cleanSettings({ lang: 'bad lang' }, 'fr').lang, 'fr');
assert.equal(s.cleanSettings({}).lang, 'en');
// Saving another setting must not freeze the browser-derived language into storage.
assert.equal('lang' in s.settingsToStore({}, { subtitles: false }, 'en'), false);
assert.equal(s.settingsToStore({}, { lang: 'ja' }, 'en').lang, 'ja');
assert.equal(s.settingsToStore({ lang: 'id' }, { subtitles: false }, 'en').lang, 'id');
assert.equal(s.settingsToStore({ lang: 'bad lang' }, { articles: false }, 'en').lang, undefined);
assert.equal(s.settingsToStore({}, { subtitles: false }, 'en').subtitles, false);

const tr = (lc, kind) => ({ languageCode: lc, kind, baseUrl: 'x' });
assert.equal(s.pickTrack([tr('en', 'asr'), tr('en')], 'id').kind, undefined); // manual wins
assert.equal(s.pickTrack([tr('ar'), tr('en', 'asr')], 'id').languageCode, 'en'); // original language from asr
assert.equal(s.pickTrack([tr('id', 'asr')], 'id'), null); // already target language
assert.equal(s.pickTrack([], 'id'), null);
assert.equal(s.isMusic({ microformat: { playerMicroformatRenderer: { category: 'Music' } } }), true);
assert.equal(s.isMusic({}), false);
assert.deepEqual(
  s.parseJson3(JSON.stringify({ events: [{ tStartMs: 0, dDurationMs: 900, segs: [{ utf8: ' hi\n' }, { utf8: 'there' }] }, { tStartMs: 5 }] })),
  [{ t: 0, d: 900, s: 'hi there' }],
);
assert.deepEqual(s.parseJson3(''), []);
assert.equal(s.validLines(Array(6000).fill({ t: 0, d: 1, s: 'x'.repeat(900) })).length, 5000);
assert.equal(s.validLines([{ t: 0, d: 1, s: 'x'.repeat(900) }])[0].s.length, 500);
assert.deepEqual(s.validLines([null, 'x', { t: 'a', d: 1, s: 'ok' }, { t: 1, d: 1, s: '' }]), []);
assert.deepEqual(s.chunk([1, 2, 3], 2), [[1, 2], [3]]);
assert.equal(s.ytChunkKey('abcdefghijk', 'id', 2), 'yt3:abcdefghijk:id:2'); // v3: chunk size changed, old indices no longer line up
assert.equal(s.LIMITS.chunkLines, 25);
assert.equal(s.isEcho(['Hello there', 'How are you', 'ok'], ['Hello there', 'How are you', 'oke']), true);
assert.equal(s.isEcho(['Hello there', 'How are you'], ['Halo', 'Apa kabar']), false);
assert.equal(s.isEcho(['[Music]', 'GitHub'], ['[Music]', 'GitHub']), false); // short/untranslatable lines don't count
assert.equal(s.articleKey('https://a.com/x', 'id', 'h'), 'art:id:h:https://a.com/x');
assert.equal(s.canonicalVideoUrl('abcdefghijk'), 'https://www.youtube.com/watch?v=abcdefghijk');
assert.equal(s.canonicalVideoUrl('bad'), null);
assert.ok(Math.abs(s.costUsd({ input_tokens: 1e6, output_tokens: 1e6 }) - 0.6) < 1e-9);
const now = new Date(2026, 10, 4, 12).getTime();
assert.equal(s.today(now), '2026-11-04');
assert.equal(s.budgetAllows({ day: s.today(now), usd: 0.5 }, 0.5, now), false);
assert.equal(s.budgetAllows({ day: s.today(now), usd: 0.2 }, 0.5, now), true);
assert.equal(s.budgetAllows({ day: '2026-11-03', usd: 9 }, 0.5, now), true);
assert.deepEqual(s.addSpend({ day: '2026-11-03', usd: 9 }, 0.1, now), { day: s.today(now), usd: 0.1 });
assert.deepEqual(s.parseTranslations('```json\n["a","b"]\n```', 2), ['a', 'b']);
assert.equal(s.parseTranslations('["a"]', 2), null);
assert.equal(s.parseTranslations('[1,2]', 2), null);
assert.equal(s.parseTranslations('nope', 1), null);
// Numbered replies: a missing number only loses that line; too many missing loses the chunk.
const ten = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(i + 1), `t${i + 1}`]));
assert.deepEqual(s.parseTranslations(JSON.stringify(ten), 10), Array.from({ length: 10 }, (_, i) => `t${i + 1}`));
const nine = { ...ten }; delete nine['4'];
assert.deepEqual(s.parseTranslations('```json\n' + JSON.stringify(nine) + '\n```', 10)[3], null);
assert.equal(s.parseTranslations(JSON.stringify(nine), 10).length, 10);
const half = Object.fromEntries(Object.entries(ten).slice(0, 5));
assert.equal(s.parseTranslations(JSON.stringify(half), 10), null);
assert.deepEqual(s.numbered(['a', 'b']), { 1: 'a', 2: 'b' });
assert.equal(s.serializeInline([{ text: 'Baca ' }, { tag: 1, text: 'ini' }, { text: '.' }]), 'Baca <1>ini</1>.');
assert.deepEqual(s.parseMarked('Read <1>this</1>.', 1), [{ text: 'Read ' }, { tag: 1, text: 'this' }, { text: '.' }]);
assert.deepEqual(s.parseMarked('plain', 0), [{ text: 'plain' }]);
assert.equal(s.parseMarked('Read <1>this.', 1), null);
assert.equal(s.parseMarked('<1>a</1><1>b</1>', 1), null);
assert.equal(s.parseMarked('<1>a <2>b</2></1>', 2), null);
assert.equal(s.parseMarked('a', 1), null);
assert.equal(s.parseMarked('<3>a</3>', 1), null);
const { index, evict } = s.touchIndex({ a: 1, b: 2 }, 'c', 3, 2);
assert.deepEqual(evict, ['a']);
assert.deepEqual(Object.keys(index).sort(), ['b', 'c']);
assert.equal(s.cleanSettings({ lang: '<x>', dailyUsd: 999 }).lang, 'en'); // no stored language: the fallback (default 'en')
assert.equal(s.cleanSettings({ dailyUsd: 999 }).dailyUsd, 50);
assert.equal(s.cleanSettings(null).subtitles, true);
assert.deepEqual(s.cleanSettings({ excludedSites: ['A.com', 'a.com', 5] }).excludedSites, ['a.com']);
assert.deepEqual(s.chunkByChars(['aaaa', 'bb', 'cccccc', 'd'], 6, 40), [['aaaa', 'bb'], ['cccccc'], ['d']]);
assert.deepEqual(s.chunkByChars(['x'.repeat(20)], 6, 40), [['x'.repeat(20)]]); // one oversize block still gets its own chunk
assert.deepEqual(s.chunkByChars(['a', 'b', 'c'], 100, 2), [['a', 'b'], ['c']]);
console.log('store ok');

// Page scripts cannot import store.js; their copies must match it.
import { readFileSync } from 'node:fs';
const src = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const body = (text, name) => {
  // From the function line to the closing brace at that line's own indent.
  const m = new RegExp(`^( *)(?:export )?function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\1\\}\\n`, 'm').exec(text);
  return m ? m[0].replace(/^ +/gm, '').replace(/^export /, '') : null;
};
for (const name of ['pickTrack', 'parseJson3']) {
  assert.ok(body(src('./store.js'), name), `${name} missing in store.js`);
  assert.equal(body(src('./yt-main.js'), name), body(src('./store.js'), name), `yt-main.js ${name} drifted from store.js`);
}
assert.ok(body(src('./store.js'), 'parseMarked'));
assert.equal(body(src('./article.js'), 'parseMarked'), body(src('./store.js'), 'parseMarked'), 'article.js parseMarked drifted from store.js');
// Content scripts carry copies of the target-language default too.
const langList = (text) => /const TARGET_LANGS = .*;/.exec(text)?.[0];
assert.ok(langList(src('./store.js')));
for (const f of ['./article.js', './yt-content.js']) {
  assert.equal(langList(src(f)), langList(src('./store.js')).replace(/^export /, ''), `${f} TARGET_LANGS drifted from store.js`);
  assert.ok(body(src(f), 'defaultLang'), `${f} defaultLang missing`);
  assert.equal(body(src(f), 'defaultLang'), body(src('./store.js'), 'defaultLang'), `${f} defaultLang drifted from store.js`);
}
console.log('copies ok');
