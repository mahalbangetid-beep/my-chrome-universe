// Writes out/compare.html: each Jalur capture next to its mockup capture (when one exists).
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), 'out');
const files = (existsSync(join(out, 'jalur')) ? readdirSync(join(out, 'jalur')) : []).filter((f) => f.endsWith('.png')).sort();
const cell = (src, label) => (src ? `<figure><figcaption>${label}</figcaption><img src="${src}" loading="lazy"></figure>` : '<figure><figcaption>tidak ada mockup</figcaption></figure>');
const paired = files.filter((f) => existsSync(join(out, 'mockup', f)));
const unmapped = files.filter((f) => !paired.includes(f));
const rows = files.map((f) => {
  const mock = existsSync(join(out, 'mockup', f)) ? `mockup/${f}` : '';
  return `<section><h2>${f}</h2><div class="row">${cell(`jalur/${f}`, 'Jalur (ekstensi)')}${cell(mock, 'Mockup')}</div></section>`;
}).join('\n');
writeFileSync(join(out, 'compare.html'), `<!DOCTYPE html><html lang="id"><meta charset="utf-8"><title>Jalur vs mockup</title>
<style>body{font:14px system-ui;margin:16px;background:#eee}.row{display:flex;gap:12px;align-items:flex-start}figure{margin:0;flex:1;min-width:0}img{max-width:100%;border:1px solid #999;background:#fff}figcaption{font-weight:600;margin-bottom:4px}</style>
<h1>Jalur vs mockup</h1><p>${paired.length} dari ${files.length} tangkapan punya pasangan mockup. Tanpa mockup (${unmapped.length}): ${unmapped.map((f) => f.replace('.png', '')).join(', ')}</p>\n${rows}</html>`);
console.log(`compare.html: ${files.length} captures, ${paired.length} with a mockup pair`);
