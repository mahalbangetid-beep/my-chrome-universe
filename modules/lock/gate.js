// Pieces of the Jalur gate that need script: the clock on the left door and the recovery code in boxes.
// Both are harmless under Semesta, which hides the clock's door and shows .code as plain text.
import { styleHas } from '/ui/appearance.js';
import { LOCALE } from '../../core/i18n.js';

export function startGateClock() {
  const clock = document.getElementById('clock');
  const date = document.getElementById('date');
  if (!clock || !date) return;
  const tick = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (clock.dataset.v !== hh + mm) {
      clock.dataset.v = hh + mm;
      clock.innerHTML = `<span style="--i:0">${hh}</span><i>.</i><span style="--i:1">${mm}</span>`;
    }
    date.textContent = d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
  };
  tick();
  setInterval(tick, 15000);
}

// Shows a recovery code in `el`. Jalur draws one box per group; the dashes stay as hidden text so a copy is the exact code.
export function showCode(el, code) {
  el.textContent = code;
  if (!code || !styleHas('gate')) return;
  el.replaceChildren(...code.split('-').map((part, i, all) => {
    const span = document.createElement('span');
    span.style.setProperty('--i', i);
    span.append(part);
    if (i < all.length - 1) span.append(Object.assign(document.createElement('b'), { textContent: '-' }));
    return span;
  }));
}
