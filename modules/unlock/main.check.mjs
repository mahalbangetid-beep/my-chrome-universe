// Self-check for main.js with Node's own Event/EventTarget: node modules/unlock/main.check.mjs [file]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(process.argv[2] || new URL('./main.js', import.meta.url), 'utf8');
const ctx = vm.createContext({ EventTarget, Event, Object, Set });
vm.runInContext('var window = new EventTarget();', ctx);
vm.runInContext(code, ctx);
const fire = (src) => vm.runInContext(src, ctx);

assert.equal(fire(`(() => { const t = new EventTarget(); t.addEventListener('contextmenu', (e) => e.preventDefault());
  const e = new Event('contextmenu', { cancelable: true }); t.dispatchEvent(e); return e.defaultPrevented; })()`), false, 'a site must not be able to cancel the right-click menu');
assert.equal(fire(`(() => { const e = new Event('copy', { cancelable: true }); e.returnValue = false; return e.defaultPrevented; })()`), false, 'returnValue = false must not block copy');
assert.equal(fire(`(() => { const e = new Event('keydown', { cancelable: true }); e.preventDefault(); return e.defaultPrevented; })()`), true, 'other events keep working');
assert.equal(fire(`(() => { const e = new Event('submit', { cancelable: true }); e.returnValue = false; return e.defaultPrevented; })()`), true);
console.log('unlock main ok');
