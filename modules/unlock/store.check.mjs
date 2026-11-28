// Self-check for store.js: node modules/unlock/store.check.mjs
import assert from 'node:assert/strict';
import * as s from './store.js';

const d = s.cleanSettings(undefined);
assert.ok(d.offSites.includes('docs.google.com'), 'apps with their own right-click menu start excluded');
assert.deepEqual(s.cleanSettings({ offSites: ['A.com', 'a.com', 'https://x.com/p', 7, 'bad host!'] }).offSites, ['a.com']);
assert.deepEqual(s.excludeMatches(['a.com']), ['*://a.com/*', '*://*.a.com/*']);
assert.deepEqual(s.toggleSite(['a.com'], 'www.A.com'), ['a.com', 'www.a.com']);
assert.deepEqual(s.toggleSite(['a.com', 'b.com'], 'a.com'), ['b.com']);
assert.equal(s.isOff(['google.com'], 'docs.google.com'), true, 'a listed site covers its subdomains');
assert.equal(s.isOff(['google.com'], 'notgoogle.com'), false);
assert.deepEqual(s.cleanSettings({ offSites: ['localhost', '[::1]', 'com'] }).offSites, ['localhost'], 'localhost is kept, a bare TLD is not');
console.log('unlock store ok');
