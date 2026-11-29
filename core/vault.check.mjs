// Self-check for core/vault.js. Run: node core/vault.check.mjs
import assert from 'node:assert/strict';
import * as vault from './vault.js';

const K = 'sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWX';
const PW = 'pw1234';
const CODE_A = 'AAAA-BBBB-CCCC-DDDD-EEEE';
const CODE_B = 'FFFF-GGGG-HHHH-JJJJ-KKKK';

function area() {
  const data = {};
  const pick = (keys) => (keys == null ? Object.keys(data) : [].concat(typeof keys === 'string' ? [keys] : keys));
  return {
    data,
    async get(keys) { return Object.fromEntries(pick(keys).filter((k) => k in data).map((k) => [k, structuredClone(data[k])])); },
    async set(obj) { Object.assign(data, structuredClone(obj)); },
    async remove(keys) { for (const k of pick(keys)) delete data[k]; },
  };
}
const fresh = () => ({ local: area(), session: area() });

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('setup, encrypt, decrypt round trip', async () => {
  const s = fresh();
  assert.equal((await vault.setup(s, PW, CODE_A))?.ok, true);
  assert.ok(s.session.data['vault:dek'], 'DEK in session');
  assert.ok(s.local.data['vault:wrapPw'] && s.local.data['vault:wrapCode'], 'both wraps stored');
  assert.equal((await vault.saveKey(s, K, true))?.ok, true);
  assert.equal(typeof s.local.data['tr:apiKey'], 'object');
  assert.equal(s.local.data['tr:apiKey'].v, 1);
  assert.ok(!JSON.stringify(s.local.data).includes(K), 'key not on disk');
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
  assert.equal((await vault.keyInfo(s)).protected, true);
});

test('wrong password cannot unwrap, right one can', async () => {
  const s = fresh();
  await vault.setup(s, PW, CODE_A);
  await vault.saveKey(s, K, true);
  await vault.lock(s);
  assert.equal((await vault.unlock(s, 'wrong-pw'))?.ok, false);
  assert.ok(!s.session.data['vault:dek']);
  assert.equal((await vault.unlock(s, PW))?.ok, true);
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
});

test('changePassword rewraps: old fails, new works', async () => {
  const s = fresh();
  await vault.setup(s, PW, CODE_A);
  await vault.saveKey(s, K, true);
  assert.equal((await vault.changePassword(s, PW, 'new5678'))?.ok, true);
  await vault.lock(s);
  assert.equal((await vault.unlock(s, PW))?.ok, false);
  assert.equal((await vault.unlock(s, 'new5678'))?.ok, true);
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
});

test('recovery code unwraps the same DEK and rewraps with the new code', async () => {
  const s = fresh();
  await vault.setup(s, PW, CODE_A);
  await vault.saveKey(s, K, true);
  await vault.lock(s);
  const r = await vault.recover(s, CODE_A, 'newpw99', CODE_B);
  assert.equal(r?.ok, true);
  assert.equal(r?.cleared, false);
  assert.equal((await vault.unlock(s, 'newpw99'))?.ok, true);
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
  await vault.lock(s);
  const again = await vault.recover(s, CODE_B, 'third111', 'LLLL-MMMM-NNNN-PPPP-QQQQ');
  assert.equal(again?.cleared, false, 'new code was wrapped');
  assert.equal((await vault.unlock(s, 'third111'))?.ok, true);
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
});

test('plain string migrates on unlock for an existing user', async () => {
  const s = fresh();
  s.local.data['tr:apiKey'] = K;
  assert.equal((await vault.unlock(s, PW))?.ok, true);
  assert.ok(s.local.data['vault:wrapPw'], 'wrapPw created');
  assert.ok(s.session.data['vault:dek'], 'DEK in session');
  assert.equal(s.local.data['tr:apiKey'], K, 'unlock alone leaves the key plain');
  assert.equal(await vault.encryptKey(s), true);
  assert.equal(typeof s.local.data['tr:apiKey'], 'object');
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
  await vault.lock(s);
  assert.equal((await vault.unlock(s, PW))?.ok, true);
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
});

test('turning the lock off leaves the original plain string', async () => {
  const s = fresh();
  await vault.setup(s, PW, CODE_A);
  await vault.saveKey(s, K, true);
  assert.equal((await vault.decryptKey(s, PW))?.ok, true);
  assert.equal(s.local.data['tr:apiKey'], K);
  assert.equal((await vault.keyInfo(s)).protected, false);
  // Even with no DEK in the session, the password unwraps it.
  await vault.encryptKey(s);
  await vault.lock(s);
  assert.equal((await vault.decryptKey(s, PW))?.ok, true);
  assert.equal(s.local.data['tr:apiKey'], K);
});

test('lock removes the session DEK and the key reads as locked', async () => {
  const s = fresh();
  await vault.setup(s, PW, CODE_A);
  await vault.saveKey(s, K, true);
  await vault.lock(s);
  assert.ok(!('vault:dek' in s.session.data));
  assert.deepEqual(await vault.readKey(s), { ok: false, error: 'locked' });
  assert.equal((await vault.keyInfo(s)).hasKey, true);
});

test('plain key is read as is; save without DEK or with lock off stays plain', async () => {
  const s = fresh();
  assert.deepEqual(await vault.readKey(s), { ok: false, error: 'none' });
  await vault.saveKey(s, K, true);
  assert.equal(s.local.data['tr:apiKey'], K, 'no DEK: plain');
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
  await vault.setup(s, PW, CODE_A);
  await vault.saveKey(s, K, false);
  assert.equal(s.local.data['tr:apiKey'], K, 'lock off: plain');
});

test('recover without wrapCode clears an encrypted key and reports it', async () => {
  const s = fresh();
  await vault.unlock(s, PW); // existing user: wrapPw only
  s.local.data['tr:apiKey'] = K;
  await vault.encryptKey(s);
  await vault.lock(s);
  const r = await vault.recover(s, CODE_A, 'newpw99', CODE_B);
  assert.equal(r?.ok, true);
  assert.equal(r?.cleared, true);
  assert.ok(!('tr:apiKey' in s.local.data), 'key removed');
  assert.equal((await vault.keyInfo(s)).cleared, true);
  assert.equal((await vault.unlock(s, 'newpw99'))?.ok, true);
  await vault.saveKey(s, K, true);
  const info = await vault.keyInfo(s);
  assert.equal(info.cleared, false, 'saving a key dismisses the notice');
  assert.deepEqual(await vault.readKey(s), { ok: true, key: K });
});

const stale = (s) => { s.local.data['vault:wrapPw'].ct = btoa('x'.repeat(48)); };

test('changePassword with a stale wrapPw and no session DEK drops the key and leaves no old wrap', async () => {
  const s = fresh();
  await vault.setup(s, PW, CODE_A);
  await vault.saveKey(s, K, true);
  await vault.lock(s);
  stale(s);
  const r = await vault.changePassword(s, PW, 'new5678');
  assert.equal(r?.ok, true);
  assert.equal(r?.cleared, true);
  assert.ok(!('tr:apiKey' in s.local.data), 'encrypted key removed');
  assert.equal((await vault.keyInfo(s)).cleared, true);
  assert.equal((await vault.unlock(s, PW))?.ok, false, 'old password opens nothing');
  assert.equal((await vault.unlock(s, 'new5678'))?.ok, true);
});

test('setWrapCode with a stale wrapPw drops the key and wraps for the new code', async () => {
  const s = fresh();
  await vault.setup(s, PW, CODE_A);
  await vault.saveKey(s, K, true);
  await vault.lock(s);
  stale(s);
  const r = await vault.setWrapCode(s, PW, CODE_B);
  assert.equal(r?.ok, true);
  assert.equal(r?.cleared, true);
  assert.ok(!('tr:apiKey' in s.local.data));
  const rec = await vault.recover(s, CODE_B, 'newpw99', 'LLLL-MMMM-NNNN-PPPP-QQQQ');
  assert.equal(rec?.cleared, false, 'new code opens the new data key');
});

test('encryptKey and a concurrent saveKey: the saved key wins', async () => {
  const s = fresh();
  await vault.setup(s, PW, CODE_A);
  s.local.data['tr:apiKey'] = K;
  const set = s.local.set;
  let slow = true;
  s.local.set = async (obj) => {
    if (slow && typeof obj['tr:apiKey'] === 'object') { slow = false; await new Promise((r) => setTimeout(r, 30)); }
    return set(obj);
  };
  const B = K + 'B';
  const enc = vault.encryptKey(s);
  await new Promise((r) => setTimeout(r, 5)); // encryptKey has read the old key and is writing it slowly
  await Promise.all([enc, vault.saveKey(s, B, true)]);
  assert.deepEqual(await vault.readKey(s), { ok: true, key: B });
});

test('openDek writes nothing; finishUnlock uses it only after the password was verified', async () => {
  const s = fresh();
  s.local.data['tr:apiKey'] = K;
  const open = await vault.openDek(s, PW);
  assert.deepEqual(Object.keys(s.local.data), ['tr:apiKey'], 'no wrap written by openDek');
  assert.equal((await vault.finishUnlock(s, PW, open))?.ok, true);
  assert.ok(s.local.data['vault:wrapPw'] && s.session.data['vault:dek']);
  await vault.lock(s);
  const wrong = await vault.openDek(s, 'wrong-pw');
  assert.ok(!wrong?.dek, 'wrong password opens nothing');
  assert.ok(!s.session.data['vault:dek']);
  const right = await vault.openDek(s, PW);
  assert.equal((await vault.finishUnlock(s, PW, right))?.ok, true);
  assert.ok(s.session.data['vault:dek']);
});

let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    console.log('ok   ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL ' + name + ': ' + String(e.message).split('\n')[0]);
  }
}
if (failed) {
  console.log(failed + ' of ' + tests.length + ' failed');
  process.exit(1);
}
console.log('vault.check: all ' + tests.length + ' passed');
