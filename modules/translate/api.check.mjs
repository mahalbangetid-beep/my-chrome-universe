// Self-check for api.js with a fake fetch (no network, no cost): node modules/translate/api.check.mjs
import assert from 'node:assert/strict';
import { translateBatch, callClaude, summarize } from './api.js';

// 2xx replies arrive as a server-sent event stream (stream: true); errors as plain JSON.
function sse(m) {
  const events = [
    ['message_start', { type: 'message_start', message: { usage: { input_tokens: m.usage.input_tokens, output_tokens: 1 } } }],
    ...m.content.map((b, i) => ['content_block_delta', { type: 'content_block_delta', index: i, delta: b.type === 'text' ? { type: 'text_delta', text: b.text } : { type: 'thinking_delta', thinking: 'hmm' } }]),
    ['message_delta', { type: 'message_delta', delta: { stop_reason: m.stop_reason }, usage: { output_tokens: m.usage.output_tokens } }],
    ['message_stop', { type: 'message_stop' }],
  ];
  const text = events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');
  const bytes = new TextEncoder().encode(text);
  // split mid-event to prove the parser buffers across reads
  return new ReadableStream({ start(c) { c.enqueue(bytes.slice(0, 37)); c.enqueue(bytes.slice(37)); c.close(); } });
}
const reply = (body, status = 200) => async () => (status < 300 ? { ok: true, status, body: sse(body) } : { ok: false, status, json: async () => body });
const msg = (text, stop = 'end_turn') => ({ stop_reason: stop, usage: { input_tokens: 1000, output_tokens: 1000 }, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] });
const base = { apiKey: 'k', system: 's', user: 'u', effort: 'low', maxTokens: 10 };

let r = await translateBatch({ apiKey: 'k', lang: 'id', texts: ['a', 'b'], fetchImpl: reply(msg('["x","y"]')) });
assert.deepEqual(r.items, ['x', 'y']);
assert.ok(Math.abs(r.usd - 0.0006) < 1e-9);
r = await translateBatch({ apiKey: 'k', lang: 'id', texts: ['a', 'b'], fetchImpl: reply(msg('["x"]')) });
assert.equal(r.items, null);
r = await callClaude({ ...base, fetchImpl: reply(msg('', 'refusal')) });
assert.equal(r.ok, false);
assert.equal(r.error, 'Model menolak teks ini.');
r = await callClaude({ ...base, fetchImpl: reply(msg('half', 'max_tokens')) });
assert.equal(r.error, 'Jawaban terpotong.');
r = await callClaude({ ...base, fetchImpl: reply({ error: {} }, 401) });
assert.equal(r.error, 'API key ditolak.');
r = await callClaude({ ...base, fetchImpl: async () => { throw new TypeError('offline'); } });
assert.equal(r.error, 'Tidak bisa menghubungi Claude.');

let sent;
await callClaude({ ...base, fetchImpl: async (url, init) => { sent = { url, init }; return reply(msg('ok'))(); } });
const body = JSON.parse(sent.init.body);
assert.equal(sent.url, 'https://api.anthropic.com/v1/messages');
assert.equal(body.model, 'claude-haiku-5-5');
assert.deepEqual(body.output_config, { effort: 'low' });
assert.ok(!('temperature' in body) && !('thinking' in body));
assert.equal(body.stream, true, 'must stream: Chrome stops the worker when a fetch reply takes over 30 s to start');
assert.equal(sent.init.headers['anthropic-dangerous-direct-browser-access'], 'true');
assert.equal(sent.init.headers['x-api-key'], 'k');

r = await summarize({ apiKey: 'k', lang: 'id', title: 'T', lines: [{ t: 0, d: 1, s: 'hi' }], fetchImpl: reply(msg('x'.repeat(30000))) });
assert.equal(r.ok, true);
assert.equal(r.text.length, 20000);
r = await translateBatch({ apiKey: 'k', lang: 'id', texts: ['Hello there friend', 'How are you today'], fetchImpl: reply(msg('["Hello there friend","How are you today"]')) });
assert.equal(r.items, null, 'an untranslated echo must not count as a translation');
let user;
await translateBatch({ apiKey: 'k', lang: 'id', texts: ['a'], fetchImpl: async (u, init) => { user = JSON.parse(init.body).messages[0].content; return reply(msg('["x"]'))(); } });
assert.match(user, /Indonesian/, 'target language must be in the user message, next to the data');
await summarize({ apiKey: 'k', lang: 'id', title: 'T', lines: [{ t: 0, d: 1, s: 'hi' }], fetchImpl: async (u, init) => { user = JSON.parse(init.body).messages[0].content; return reply(msg('x'))(); } });
assert.match(user, /Indonesian\s*\(id\)\.?\s*$/, 'summary language instruction must close the user message');
let sentUser;
r = await translateBatch({ apiKey: 'k', lang: 'id', texts: ['one fragment of', 'a sentence here'], fetchImpl: async (u, init) => { sentUser = JSON.parse(init.body).messages[0].content; return reply(msg('{"1":"satu potongan dari","2":"sebuah kalimat di sini"}'))(); } });
assert.deepEqual(r.items, ['satu potongan dari', 'sebuah kalimat di sini']);
assert.match(sentUser, /"1":"one fragment of"/, 'lines must be sent numbered so the model keeps them apart');
console.log('api ok');
