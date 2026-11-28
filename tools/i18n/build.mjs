// Writes _locales/<lang>/messages.json from tools/i18n/*.json. Run: node tools/i18n/build.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildLocales, readFragments } from './lib.mjs';

const { all, errors } = readFragments();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
for (const [lang, messages] of Object.entries(buildLocales(all))) {
  mkdirSync(join(ROOT, '_locales', lang), { recursive: true });
  writeFileSync(join(ROOT, '_locales', lang, 'messages.json'), JSON.stringify(messages, null, 2) + '\n');
}
console.log(`wrote ${Object.keys(all).length} keys`);
