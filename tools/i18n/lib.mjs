// Shared by build.mjs and i18n.check.mjs. Source of truth: tools/i18n/<lane>.json files shaped
// { "key": { "en": "...", "id": "...", "note": "optional context for translators" } }.
// In those strings {1}..{9} are substitutions and every other character is literal (a "$" stays a "$").
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, '../..');
export const LANGS = ['en', 'id'];
export const KEY_RE = /^[a-z][a-z0-9_]*$/;

export function readFragments() {
  const all = {};
  const errors = [];
  for (const f of readdirSync(HERE).filter((n) => n.endsWith('.json')).sort()) {
    const frag = JSON.parse(readFileSync(join(HERE, f), 'utf8'));
    for (const [key, v] of Object.entries(frag)) {
      if (!KEY_RE.test(key)) errors.push(`${f}: bad key "${key}" (lowercase, digits, _)`);
      if (all[key]) errors.push(`${f}: key "${key}" also in ${all[key].file}`);
      for (const l of LANGS) if (typeof v[l] !== 'string' || !v[l].trim()) errors.push(`${f}: "${key}" has no ${l} text`);
      const subs = (s) => [...String(s).matchAll(/\{(\d)\}/g)].map((m) => m[1]).sort().join(',');
      if (subs(v.en) !== subs(v.id)) errors.push(`${f}: "${key}" en and id use different {n} substitutions`);
      all[key] = { ...v, file: f };
    }
  }
  return { all, errors };
}

// One fragment string to a chrome.i18n message: "$" is doubled, {n} becomes a $pn$ placeholder.
export function toMessage(text) {
  const out = { message: text.replace(/\$/g, '$$$$').replace(/\{(\d)\}/g, '$$p$1$$') };
  const nums = [...new Set([...text.matchAll(/\{(\d)\}/g)].map((m) => m[1]))].sort();
  if (nums.length) out.placeholders = Object.fromEntries(nums.map((n) => ['p' + n, { content: '$' + n }]));
  return out;
}

export function buildLocales(all) {
  const out = {};
  for (const l of LANGS) {
    out[l] = {};
    for (const key of Object.keys(all).sort()) out[l][key] = toMessage(all[key][l]);
  }
  return out;
}
