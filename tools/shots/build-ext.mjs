// Copies the extension (git ls-files, working-tree contents) minus tools/ and docs/ into out/ext/,
// so node_modules and baselines are never inside the loaded extension.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
export const EXT_DIR = join(here, 'out', 'ext');

export function buildExt() {
  rmSync(EXT_DIR, { recursive: true, force: true });
  const files = execFileSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard', '-z'], { maxBuffer: 1 << 28 }).toString().split('\0')
    .filter((f) => f && !f.startsWith('tools/') && !f.startsWith('docs/') && !f.startsWith('assets/') && existsSync(join(root, f)));
  for (const f of files) {
    mkdirSync(dirname(join(EXT_DIR, f)), { recursive: true });
    cpSync(join(root, f), join(EXT_DIR, f));
  }
  return EXT_DIR;
}
