// i18n self-check. Run: node tools/i18n/i18n.check.mjs [path-prefix ...]
//  1. tools/i18n/*.json fragments are valid (both languages, same {n} substitutions, unique keys).
//  2. Every key the code uses exists: t('key'), getMessage('key'), data-i18n*="key", __MSG_key__.
//  3. _locales/*/messages.json equal the build output (skip with I18N_SKIP_LOCALES=1 inside a lane).
//  4. No Indonesian UI text is left in source string literals or HTML text (only under the given
//     path prefixes when any are given). A line ending in "// i18n-ok" or holding "i18n-ok" is skipped.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS, ROOT, buildLocales, readFragments, toMessage } from './lib.mjs';

// toMessage: substitutions and literal dollars.
assert.deepEqual(toMessage('Hi'), { message: 'Hi' });
assert.deepEqual(toMessage('$0.50 of {1}'), { message: '$$0.50 of $p1$', placeholders: { p1: { content: '$1' } } });
assert.deepEqual(toMessage('{2} / {1} / {2}'), { message: '$p2$ / $p1$ / $p2$', placeholders: { p1: { content: '$1' }, p2: { content: '$2' } } });

const problems = [];
const { all, errors } = readFragments();
problems.push(...errors);

const files = execFileSync('git', ['-C', ROOT, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => /\.(js|html|json)$/.test(f) && !/^(tools|docs|_locales|assets)\//.test(f) && !f.endsWith('.check.mjs') && existsSync(join(ROOT, f)))
  .filter((f) => !/^modules\/adblock\/(rules|cosmetic)\//.test(f));

const used = new Set();
const USE_RES = [/\bt\(\s*['"`]([a-z][a-z0-9_]*)['"`]/g, /getMessage\(\s*['"`]([a-z][a-z0-9_]*)['"`]/g, /data-i18n(?:-[a-z]+)?=["']([a-z][a-z0-9_]*)["']/g, /__MSG_([a-z][a-z0-9_]*)__/g];
for (const f of files) {
  const src = readFileSync(join(ROOT, f), 'utf8').split('\n').filter((l) => !l.includes('i18n-ok')).join('\n');
  for (const re of USE_RES) for (const m of src.matchAll(re)) used.add(m[1]);
}
for (const key of used) if (!all[key]) problems.push(`key used in code but missing from tools/i18n: ${key}`);

if (process.env.I18N_SKIP_LOCALES !== '1') {
  const built = buildLocales(all);
  for (const l of LANGS) {
    const p = join(ROOT, '_locales', l, 'messages.json');
    const have = existsSync(p) ? readFileSync(p, 'utf8') : '';
    if (have !== JSON.stringify(built[l], null, 2) + '\n') problems.push(`_locales/${l}/messages.json is stale: run node tools/i18n/build.mjs`);
  }
}

// Leftover Indonesian: string literals and HTML text holding at least one marker word.
const WORDS = new Set(["yang","dan","di","ini","itu","tidak","untuk","dengan","dari","akan","sudah","belum","bisa","simpan","hapus","buka","tutup","kunci","catatan","halaman","pengaturan","tersimpan","semua","baru","sekarang","terjemahkan","situs","iklan","gagal","berhasil","pilih","ganti","atur","cari","salin","unduh","tempel","sembunyikan","tampilkan","batal","lewati","perbarui","koleksi","ruang","diblokir","masukkan","lupa","kembali","sedang","menit","detik","hari","gambar","layar","huruf","warna","ukuran","besar","kecil","tanggal","ekspor","impor","cadangan","urungkan","terkunci","terbuka","dikunci","aktifkan","matikan","nonaktif","perlu","dipakai","muat","ulang","jeda","lanjutkan","penuh","teks","pena","panah","kotak","potong","tebal","ketebalan","ringkas","bahasa","biaya","harian","pemakaian","kode","pemulihan","jendela","grup","duplikat","berbintang","lipat","bentangkan","tarik","pindah","ruang","perintah","pintasan","tema","gaya","animasi","terang","gelap","otomatis","tentang","versi","modul","dikecualikan","bawaan","daftar","aturan","cakupan","pratinjau","blokir","elemen","izinkan","diizinkan","keamanan","privasi","gangguan","sesi","pesan","komentar","kirim","ubah","inggris","memuat","menerjemahkan","asli","lihat","selesai","coba","lagi","maaf","salah","benar","yakin","tunggu"]);
const prefixes = process.argv.slice(2);
const scan = prefixes.length ? files.filter((f) => prefixes.some((p) => f.startsWith(p))) : files;
const LIT = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|>([^<>{}]+)</g;
for (const f of scan) {
  if (f.endsWith('.json')) continue;
  readFileSync(join(ROOT, f), 'utf8').split('\n').forEach((line, i) => {
    if (line.includes('i18n-ok')) return;
    const code = line.replace(/^\s*(\/\/|\*|\/\*).*$/, '').replace(/<!--.*?-->/g, '');
    for (const m of code.matchAll(LIT)) {
      const text = m[1] ?? m[2] ?? m[3] ?? m[4] ?? '';
      const hits = (text.toLowerCase().match(/[a-z]+/g) || []).filter((w) => WORDS.has(w));
      if (hits.length && (text.trim().includes(' ') || WORDS.has(text.trim().toLowerCase())))
        problems.push(`${f}:${i + 1}: Indonesian text? ${JSON.stringify(text.trim().slice(0, 80))}`);
    }
  });
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`i18n ok: ${Object.keys(all).length} keys, ${used.size} used, ${scan.length} files scanned`);
