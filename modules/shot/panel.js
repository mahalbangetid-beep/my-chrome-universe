// Screenshot panel in the toolbar popup: the three modes as animated cards (mockup v1, tab 1).
// The main way in is right-click "Screenshot…"; this panel is the second door.
import { getModuleStates } from '../../core/modules.js';
import { loadStyles, offNotice } from '../../core/panel.js';
import { errorText } from '../../core/dom.js';
import { hydrateIcons } from '../../ui/icons.js';

const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, ...payload });

const MARKUP = `
  <button class="sh-mode area" type="button" data-mode="area" style="--i:0">
    <span class="sh-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect class="dash" x="4" y="5" width="16" height="13" rx="2"/><path d="M4 9V5h4M20 9V5h-4M4 14v4h4M20 14v4h-4"/></svg></span>
    <span class="sh-t"><b>Pilih area</b><span>Tarik kotak, langsung edit</span></span><kbd>Alt ⇧ P</kbd>
  </button>
  <button class="sh-mode visible" type="button" data-mode="visible" style="--i:1">
    <span class="sh-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 8h18M8 21h8M12 18v3"/></svg></span>
    <span class="sh-t"><b>Layar terlihat</b><span>Bagian yang sedang tampil</span></span>
  </button>
  <button class="sh-mode full" type="button" data-mode="full" style="--i:2">
    <span class="sh-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path class="scroll" d="M9 7h6M9 11h6M9 15h4"/></svg></span>
    <span class="sh-t"><b>Satu halaman penuh</b><span>Scroll otomatis, jadi satu gambar</span></span>
  </button>
  <p class="mcu-msg" id="sh-msg" role="alert"></p>
  <p class="sh-foot" style="--i:3"><i data-ic="info"></i>Lebih cepat: klik kanan di halaman → <b>Screenshot…</b></p>
`;

export async function status() {
  return (await getModuleStates()).shot ? 'aktif' : 'nonaktif';
}

export async function render(root) {
  await loadStyles('panel/shot');
  if (!(await getModuleStates()).shot) return void root.replaceChildren(offNotice());
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!root.isConnected) return;
  const template = document.createElement('template');
  template.innerHTML = MARKUP;
  hydrateIcons(template.content);
  root.replaceChildren(template.content);
  const msg = root.querySelector('#sh-msg');
  const web = /^https?:\/\//i.test(tab?.url || '');
  for (const b of root.querySelectorAll('.sh-mode')) {
    b.disabled = !web;
    b.addEventListener('click', async (e) => {
      const r = b.getBoundingClientRect();
      const d = Math.max(r.width, r.height);
      const dot = Object.assign(document.createElement('span'), { className: 'sh-ripple' });
      dot.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      b.append(dot);
      const res = await send('sh:start', { tabId: tab.id, mode: b.dataset.mode });
      if (res?.ok) window.close();
      else msg.textContent = errorText(res, 'Screenshot gagal dimulai.');
    });
  }
  if (!web) msg.textContent = 'Halaman ini tidak bisa di-screenshot. Buka halaman situs web (http/https).';
}
