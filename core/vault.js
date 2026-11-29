// Encrypts the Claude API key (tr:apiKey) with the Browser Lock password.
// A random AES-GCM data key (DEK) encrypts the key. The raw DEK lives only in chrome.storage.session
// (memory, extension pages only) while the browser is unlocked; on disk it is stored wrapped
// (PBKDF2-SHA256 from the password, and from the recovery code). A plain string in tr:apiKey
// means "not encrypted". Storage is injected ({ local, session }) so Node can test it.
// Nothing here logs or returns the key, the DEK or a password except readKey (the key, to the worker).

const KEY = 'tr:apiKey'; // same as KEY_KEY in modules/translate/store.js
const DEK = 'vault:dek';
const WRAP_PW = 'vault:wrapPw';
const WRAP_CODE = 'vault:wrapCode';
const CLEARED = 'vault:keyCleared';
const ITERATIONS = 310000; // as modules/lock/crypto.js
const enc = new TextEncoder();

export const chromeStore = () => ({ local: chrome.storage.local, session: chrome.storage.session });

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const getOne = async (area, key) => (await area.get(key))[key];
const aes = (raw, use) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, use);

async function seal(raw, key) {
  const iv = rand(12);
  return { iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, raw)) };
}

const open = (box, key) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));

async function secretKey(secret, salt, use) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, base, { name: 'AES-GCM', length: 256 }, false, use);
}

async function wrap(dek, secret) {
  const salt = rand(16);
  return { v: 1, salt: b64(salt), ...(await seal(dek, await secretKey(secret, salt, ['encrypt']))) };
}

// The DEK bytes, or null when the secret is wrong or the record is damaged.
async function unwrap(record, secret) {
  try {
    return new Uint8Array(await open(record, await secretKey(secret, unb64(record.salt), ['decrypt'])));
  } catch {
    return null;
  }
}

const sessionDek = async (s) => {
  const text = await getOne(s.session, DEK);
  return text ? unb64(text) : null;
};

// Key reads-then-writes run one at a time, so a save between a read and its write cannot be overwritten.
let queue = Promise.resolve();
const serial = (task) => {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
};

const isBox = (v) => v && typeof v === 'object';

// A DEK that cannot be recovered takes the encrypted key with it: remove it and leave a notice flag.
async function dropEncryptedKey(s) {
  if (!isBox(await getOne(s.local, KEY))) return false;
  await s.local.remove(KEY);
  await s.local.set({ [CLEARED]: true });
  return true;
}

async function newDek(s, password) {
  const dek = rand(32);
  await s.local.set({ [WRAP_PW]: await wrap(dek, password) });
  return { dek, cleared: await dropEncryptedKey(s) };
}

// The session DEK, else the one the password unwraps, else (no wrap yet: an existing user) a new one.
// null: a wrap exists but the password does not open it.
async function ensureDek(s, password) {
  const dek = await sessionDek(s);
  if (dek) return { dek, cleared: false };
  const record = await getOne(s.local, WRAP_PW);
  if (!record) return newDek(s, password);
  const opened = await unwrap(record, password);
  return opened && { dek: opened, cleared: false };
}

export async function setup(s, password, code) {
  const dek = rand(32);
  await s.local.set({ [WRAP_PW]: await wrap(dek, password), [WRAP_CODE]: await wrap(dek, code) });
  await s.session.set({ [DEK]: b64(dek) });
  return { ok: true };
}

// Step 1 of an unlock, safe to start before the password is verified (it writes nothing, so it can run
// alongside the password check): the data key the password opens (dek null when it opens none), or
// missing when no wrap exists yet (an existing user).
export async function openDek(s, password) {
  const record = await getOne(s.local, WRAP_PW);
  return record ? { dek: await unwrap(record, password) } : { missing: true };
}

// Password already verified by the caller.
export const unlock = async (s, password) => finishUnlock(s, password, await openDek(s, password));

// Step 2, only after the password was verified. Fails only when the stored wrap did not open.
export async function finishUnlock(s, password, opened) {
  const got = opened.missing ? await newDek(s, password) : { dek: opened.dek, cleared: false };
  if (!got.dek) return { ok: false };
  await s.session.set({ [DEK]: b64(got.dek) });
  return { ok: true, cleared: got.cleared };
}

// Code already verified by the caller; `code` and `newCode` are normalized. Without a wrap for the old
// code the session DEK is reused; with neither, the DEK is new and an encrypted key is lost (cleared: true).
export async function recover(s, code, password, newCode) {
  const record = await getOne(s.local, WRAP_CODE);
  const held = await sessionDek(s);
  let dek = (record && (await unwrap(record, code))) || held;
  let cleared = false;
  if (!dek) {
    dek = rand(32);
    cleared = await dropEncryptedKey(s);
  }
  await s.local.set({ [WRAP_PW]: await wrap(dek, password), [WRAP_CODE]: await wrap(dek, newCode) });
  if (held) await s.session.set({ [DEK]: b64(dek) });
  return { ok: true, cleared };
}

// Every recovery-code rotation. `password` is the verified current one.
// No data key can be had (the stored wrap no longer opens): never block the user. A new data key replaces it,
// the encrypted key is dropped (cleared: true), and no wrap that does not match the new secret is left.
const replaceDek = (s, wraps) => serial(async () => {
  const dek = rand(32);
  const cleared = await dropEncryptedKey(s);
  await s.local.remove([WRAP_PW, WRAP_CODE]);
  const out = {};
  for (const [name, secret] of Object.entries(wraps)) out[name] = await wrap(dek, secret);
  await s.local.set(out);
  if (await sessionDek(s)) await s.session.set({ [DEK]: b64(dek) });
  return { ok: true, cleared };
});

export async function setWrapCode(s, password, code) {
  const got = await ensureDek(s, password);
  if (!got) return replaceDek(s, { [WRAP_PW]: password, [WRAP_CODE]: code });
  await s.local.set({ [WRAP_CODE]: await wrap(got.dek, code) });
  return { ok: true, cleared: got.cleared };
}

export async function changePassword(s, current, password) {
  const got = await ensureDek(s, current);
  if (!got) return replaceDek(s, { [WRAP_PW]: password });
  await s.local.set({ [WRAP_PW]: await wrap(got.dek, password) });
  return { ok: true, cleared: got.cleared };
}

export const lock = (s) => s.session.remove(DEK);

const sealKey = async (dek, key) => ({ v: 1, ...(await seal(enc.encode(key), await aes(dek, ['encrypt']))) });

// Encrypts a plain key with the session DEK. True when the stored key is encrypted afterwards.
export const encryptKey = (s) => serial(() => encryptNow(s));
async function encryptNow(s) {
  const dek = await sessionDek(s);
  const key = await getOne(s.local, KEY);
  if (isBox(key)) return true;
  if (!dek || !key) return false;
  await s.local.set({ [KEY]: await sealKey(dek, key) });
  return true;
}

// Turning the lock off: the key goes back to a plain string. `password` is the verified current one.
export const decryptKey = (s, password) => serial(() => decryptNow(s, password));
async function decryptNow(s, password) {
  const box = await getOne(s.local, KEY);
  if (!isBox(box)) return { ok: true, cleared: false };
  const got = await ensureDek(s, password);
  if (!got) return { ok: false };
  try {
    const plain = new TextDecoder().decode(await open(box, await aes(got.dek, ['decrypt'])));
    await s.local.set({ [KEY]: plain });
    return { ok: true, cleared: false };
  } catch {
    return { ok: false };
  }
}

export async function readKey(s) {
  const key = await getOne(s.local, KEY);
  if (!key) return { ok: false, error: 'none' };
  if (!isBox(key)) return { ok: true, key };
  const dek = await sessionDek(s);
  if (!dek) return { ok: false, error: 'locked' };
  try {
    return { ok: true, key: new TextDecoder().decode(await open(key, await aes(dek, ['decrypt']))) };
  } catch {
    return { ok: false, error: 'locked' };
  }
}

// Encrypted only when Browser Lock is on (`lockOn`) and the browser is unlocked (session DEK).
export const saveKey = (s, key, lockOn) => serial(() => saveNow(s, key, lockOn));
async function saveNow(s, key, lockOn) {
  const dek = lockOn ? await sessionDek(s) : null;
  await s.local.set({ [KEY]: dek ? await sealKey(dek, key) : key });
  await s.local.remove(CLEARED);
  return { ok: true };
}

export const clearKey = (s) => serial(() => s.local.remove([KEY, CLEARED]));

export async function keyInfo(s) {
  const [key, cleared] = await Promise.all([getOne(s.local, KEY), getOne(s.local, CLEARED)]);
  return { hasKey: !!key, protected: isBox(key), cleared: cleared === true };
}
