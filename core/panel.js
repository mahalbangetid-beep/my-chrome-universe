// Helpers for the module panels shown inside the toolbar popup (popup.js).
// The popup removes everything a panel adds to <head> when the panel closes.
import { icon } from '../ui/icons.js';
import { sheetHref } from '../ui/appearance.js';

// Adds a module stylesheet by registry key once; resolves when it has loaded (or failed).
export function loadStyles(key) {
  if ([...document.head.querySelectorAll('link[data-sheet]')].some((l) => l.dataset.sheet === key)) return Promise.resolve();
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: sheetHref(key, document.documentElement.dataset.style) });
  link.dataset.sheet = key;
  // 'load' also fires when a style switch swaps this link out before it finished (applyAppearance), so this never hangs.
  const loaded = new Promise((done) => { link.addEventListener('load', done); link.addEventListener('error', done); });
  document.head.append(link);
  return loaded;
}

// Shown instead of the panel's controls while the module is switched off.
export function offNotice() {
  const box = document.createElement('div');
  box.className = 'mcu-off';
  const text = document.createElement('p');
  text.textContent = 'Fitur ini sedang nonaktif.';
  const hint = document.createElement('span');
  hint.textContent = 'Nyalakan lewat sakelar di kartunya pada halaman utama popup.';
  box.append(icon('pause'), text, hint);
  return box;
}

// Short error line (empty until set; shown at once, no entrance delay).
export function messageLine() {
  const p = document.createElement('p');
  p.className = 'mcu-msg';
  p.setAttribute('role', 'alert');
  return p;
}

// Stable hue per name, for letter favicons.
export const hue = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;

// Which module line colours a letter tile (Jalur reads data-line; Semesta ignores it): a stable pick per host.
const LINES = ['tabs', 'translate', 'adblock', 'notes', 'shot', 'unlock', 'lock'];
const lineOf = (s) => LINES[[...String(s).replace(/^www\./, '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 0) % LINES.length];

// Favicon from Chrome's local cache inside a coloured tile; the first letter shows if it fails.
export function favTile(pageUrl, name) {
  const tile = document.createElement('span');
  tile.className = 'fav';
  tile.style.setProperty('--h', hue(name || '?'));
  tile.dataset.line = lineOf(name || '?');
  const letter = (name || '?')[0].toUpperCase();
  if (!/^https?:/i.test(pageUrl || '')) {
    tile.textContent = letter;
    return tile;
  }
  const src = new URL(chrome.runtime.getURL('/_favicon/'));
  src.searchParams.set('pageUrl', pageUrl);
  src.searchParams.set('size', '32');
  const img = Object.assign(document.createElement('img'), { src: src.href, alt: '', width: 18, height: 18 });
  img.addEventListener('error', () => img.replaceWith(letter), { once: true });
  tile.append(img);
  return tile;
}
