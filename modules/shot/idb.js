// Screenshots waiting for the editor: IndexedDB of the extension origin (service worker + editor tab).
// Images are too big for chrome.storage; only the newest LIMITS.keepShots are kept.
import { LIMITS, pruneIds } from './store.js';

const DB = 'mcu-shot';
const STORE = 'shots';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run(mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const result = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(result?.result ?? result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); }; // commit-time abort (quota) fires only this
  }));
}

export async function pruneShots(keep) {
  const all = await run('readonly', (s) => s.getAll());
  const drop = pruneIds((all || []).map((r) => ({ id: r.id, created: r.created })), keep);
  if (drop.length) await run('readwrite', (s) => { for (const id of drop) s.delete(id); });
}

export async function putShot({ blob, shapes = [], host = '', title = '' }) {
  const id = crypto.randomUUID();
  await run('readwrite', (s) => s.put({ id, blob, shapes, host, title, created: Date.now() }));
  await pruneShots(LIMITS.keepShots);
  return id;
}

export const getShot = async (id) => (typeof id === 'string' && id ? (await run('readonly', (s) => s.get(id))) || null : null);
