// Screenshot editor tab: opens the image the worker stored in IndexedDB (?id=…), lets the owner
// annotate, crop, copy and download it. Shapes are base-image pixels (see store.js / draw.js).
import { guardPage } from '../../core/page-guard.js';
import { initAppearance, watchAppearance } from '../../ui/appearance.js';
import { getShot } from './idb.js';
import { render, exportBlob, saveBlob } from './draw.js';
import { arrangeEditor } from './layout.js';
import { SHOT_COLORS, SETTINGS_KEY, cleanSettings, cleanShapes, hitTest, fileName, toBase } from './store.js';

await guardPage('tab');
await initAppearance();

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const PATHS = {
  select: ['M4 4l7 16 2-7 7-2z'], pen: ['M12 20h9M16.4 3.6a2 2 0 0 1 3 3L7 19l-4 1 1-4z'], arrow: ['M5 19 19 5M9 5h10v10'],
  box: ['M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z'], text: ['M5 6V4h14v2M12 4v16M9 20h6'],
  mark: ['m9 11-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4'],
  blur: ['M7 7h.01M12 7h.01M17 7h.01M7 12h.01M12 12h.01M17 12h.01M7 17h.01M12 17h.01M17 17h.01'],
  crop: ['M6 2v14a2 2 0 0 0 2 2h14M18 22V8a2 2 0 0 0-2-2H2'], undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  redo: ['m15 14 5-5-5-5', 'M20 9H9.5a5.5 5.5 0 0 0 0 11H13'], copy: ['M8 10a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z', 'M4 16V4a2 2 0 0 1 2-2h10'],
  download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3'], check: ['M5 12l5 5L20 7'],
};
function svg(name) {
  const s = document.createElementNS(SVG_NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'i');
  s.setAttribute('aria-hidden', 'true');
  for (const d of PATHS[name]) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    if (name === 'check') p.setAttribute('class', 'chk');
    s.append(p);
  }
  if (name === 'blur') s.setAttribute('stroke-width', '3.4');
  return s;
}
for (const el of document.querySelectorAll('.ed-ic')) el.replaceWith(svg(el.dataset.i));

let toastTimer = 0;
function toast(text, warn = false) {
  const t = $('ed-toast');
  t.classList.toggle('warn', warn);
  t.querySelector('b').textContent = warn ? '!' : '✓';
  t.querySelector('span').textContent = text;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2400);
}
function ripple(btn, e) {
  const r = btn.getBoundingClientRect();
  const d = Math.max(r.width, r.height);
  const dot = Object.assign(document.createElement('span'), { className: 'ed-ripple' });
  dot.style.cssText = `width:${d}px;height:${d}px;left:${(e.clientX || r.left + r.width / 2) - r.left - d / 2}px;top:${(e.clientY || r.top + r.height / 2) - r.top - d / 2}px`;
  btn.append(dot);
  setTimeout(() => dot.remove(), 600);
}

const record = await getShot(new URLSearchParams(location.search).get('id')).catch(() => null);
if (!record?.blob) {
  $('ed-empty').hidden = false;
  $('ed-close').addEventListener('click', () => window.close());
  await new Promise(() => {}); // stop here (as guardPage does): the empty state is showing
}

const base = await createImageBitmap(record.blob);
const settings = cleanSettings((await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY]);
let shapes = cleanShapes(record.shapes);
let crop = null; // applied crop { x, y, w, h } in base pixels
let pending = null; // crop being dragged
let tool = 'pen';
let color = SHOT_COLORS[0];
let fmt = settings.format;
let selected = null;
let live = null;
let drag = null;
const past = [];
const future = [];

$('ed').hidden = false;
$('ed-title').textContent = `Screenshot · ${record.host || 'halaman'}`;
document.title = `Screenshot ${record.host || ''} - My Chrome Universe`;
const canvas = $('ed-canvas');
const ctx = canvas.getContext('2d');
// The canvas shows only the cropped part: its size follows the crop, drawing happens in base pixels.
const scale = () => canvas.width / canvas.getBoundingClientRect().width;
const lineWidth = () => Number($('ed-width').value) * Math.max(1, scale());

function sizeLabel() {
  const w = crop ? Math.round(crop.w) : base.width;
  const h = crop ? Math.round(crop.h) : base.height;
  $('ed-size').textContent = `${w} × ${h} · ${fmt.toUpperCase()}`;
}

function paint() {
  const w = Math.max(1, Math.round(crop ? crop.w : base.width));
  const h = Math.max(1, Math.round(crop ? crop.h : base.height));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (crop) ctx.translate(-crop.x, -crop.y);
  render(ctx, base, live ? [...shapes, live] : shapes, { selected });
  if (pending) {
    const n = norm(pending);
    ctx.save();
    ctx.fillStyle = 'rgba(6,8,15,.6)';
    ctx.beginPath();
    ctx.rect(0, 0, base.width, base.height);
    ctx.rect(n.x, n.y, n.w, n.h);
    ctx.fill('evenodd');
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#FFB547';
    ctx.lineWidth = 2 * Math.max(1, scale());
    ctx.strokeRect(n.x, n.y, n.w, n.h);
    ctx.restore();
  }
  sizeLabel();
}
const norm = (r) => ({ x: Math.min(r.x, r.x + r.w), y: Math.min(r.y, r.y + r.h), w: Math.abs(r.w), h: Math.abs(r.h) });

function commit() {
  past.push(JSON.stringify({ shapes, crop }));
  if (past.length > 100) past.shift();
  future.length = 0;
  syncHistory();
}
function restoreState(json) {
  ({ shapes, crop } = JSON.parse(json));
  selected = null;
  paint();
  syncHistory();
}
function undo() { if (!past.length) return; future.push(JSON.stringify({ shapes, crop })); restoreState(past.pop()); }
function redo() { if (!future.length) return; past.push(JSON.stringify({ shapes, crop })); restoreState(future.pop()); }

// ---------- rail ----------
const TOOLS = [['select', 'Pilih / geser', 'V'], ['pen', 'Pena', 'P'], ['arrow', 'Panah', 'A'], ['box', 'Kotak', 'R'], ['text', 'Teks', 'T'], ['mark', 'Stabilo', 'H'], ['blur', 'Sensor (blur)', 'B'], ['crop', 'Potong', 'C']];
const toolBtns = new Map();
function railButton(name, label, key, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ed-tool';
  b.setAttribute('aria-label', key ? `${label} (${key})` : label);
  b.dataset.tip = key ? `${label} · ${key}` : label; // Jalur's tooltip
  const tip = document.createElement('span');
  tip.className = 'tip';
  tip.append(label);
  if (key) tip.append(Object.assign(document.createElement('kbd'), { textContent: key }));
  b.append(svg(name), tip);
  b.addEventListener('click', onClick);
  $('ed-rail').append(b);
  return b;
}
for (const [id, label, key] of TOOLS) {
  const b = railButton(id, label, key, () => setTool(id));
  b.setAttribute('aria-pressed', String(id === tool));
  toolBtns.set(id, b);
}
$('ed-rail').append(Object.assign(document.createElement('span'), { className: 'sp' }));
const undoBtn = railButton('undo', 'Urungkan', 'Ctrl Z', undo);
const redoBtn = railButton('redo', 'Ulangi', 'Ctrl ⇧ Z', redo);
function syncHistory() { undoBtn.disabled = !past.length; redoBtn.disabled = !future.length; }
syncHistory();
const arrange = (style) => arrangeEditor(!!MCU_STYLES[style]?.tools, { undoBtn, redoBtn });
arrange(document.documentElement.dataset.style);
watchAppearance((a) => arrange(a.style));

function setTool(id) {
  if (tool === 'crop' && pending) { pending = null; }
  tool = id;
  selected = null;
  for (const [k, b] of toolBtns) b.setAttribute('aria-pressed', String(k === id));
  canvas.classList.toggle('move', id === 'select');
  canvas.style.cursor = '';
  $('ed-hint').textContent = id === 'crop' ? 'Tarik kotak di bagian yang ingin disimpan. Urungkan (Ctrl Z) untuk kembali.' : id === 'select' ? 'Klik coretan untuk memilih, seret untuk menggeser, Delete untuk menghapus.' : '';
  paint();
}

// ---------- side panel ----------
for (const c of SHOT_COLORS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ed-sw';
  b.style.setProperty('--c', c);
  b.setAttribute('aria-label', `Warna ${c}`);
  b.setAttribute('aria-pressed', String(c === color));
  b.addEventListener('click', () => {
    color = c;
    for (const x of $('ed-colors').children) x.setAttribute('aria-pressed', String(x === b));
    if (selected) { commit(); selected.color = c; paint(); }
  });
  $('ed-colors').append(b);
}
for (const b of $('ed-fmt').querySelectorAll('button')) {
  b.setAttribute('aria-pressed', String(b.dataset.f === fmt));
  b.addEventListener('click', () => {
    fmt = b.dataset.f;
    for (const x of $('ed-fmt').querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
    sizeLabel();
  });
}

$('ed-wv').textContent = $('ed-width').value; // a reload can restore the slider's value
$('ed-width').addEventListener('input', () => { $('ed-wv').textContent = $('ed-width').value; }); // Jalur shows the value

// ---------- pointer ----------
const at = (e) => { const r = canvas.getBoundingClientRect(); const k = canvas.width / r.width; return toBase([(e.clientX - r.left) * k, (e.clientY - r.top) * k], crop); };

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const [x, y] = at(e);
  // Without preventDefault the click's default focus change blurs the new text box at once.
  if (tool === 'text') {
    e.preventDefault();
    // On an existing label: drag it (one undo step). Elsewhere: a new label.
    const hit = [...shapes].reverse().find((s) => s.type === 'text' && hitTest(s, x, y, 4 * scale()));
    if (!hit) return askText(x, y, e);
    commit();
    selected = hit;
    drag = { x, y };
    canvas.setPointerCapture(e.pointerId);
    return paint();
  }
  if (tool === 'select') {
    selected = [...shapes].reverse().find((s) => hitTest(s, x, y, 6 * scale())) || null;
    if (selected) { commit(); drag = { x, y }; canvas.setPointerCapture(e.pointerId); }
    return paint();
  }
  if (tool === 'crop') { pending = { x, y, w: 0, h: 0 }; canvas.setPointerCapture(e.pointerId); return paint(); }
  live = tool === 'pen' || tool === 'mark' ? { type: tool, color, width: lineWidth(), points: [[x, y]] } : { type: tool, color, width: lineWidth(), x, y, w: 0, h: 0 };
  canvas.setPointerCapture(e.pointerId);
  paint();
});
canvas.addEventListener('pointermove', (e) => {
  const [x, y] = at(e);
  if (tool === 'text' && !drag) canvas.style.cursor = shapes.some((s) => s.type === 'text' && hitTest(s, x, y, 4 * scale())) ? 'move' : 'text';
  if (drag && selected) {
    const dx = x - drag.x;
    const dy = y - drag.y;
    drag = { x, y };
    if (selected.points) selected.points = selected.points.map(([px, py]) => [px + dx, py + dy]);
    else { selected.x += dx; selected.y += dy; }
    return paint();
  }
  if (pending) { pending.w = x - pending.x; pending.h = y - pending.y; return paint(); }
  if (!live) return;
  if (live.points) live.points.push([x, y]);
  else { live.w = x - live.x; live.h = y - live.y; }
  paint();
});
canvas.addEventListener('pointerup', () => {
  if (drag && tool === 'text') selected = null; // the dashed frame is for the Select tool
  drag = null;
  if (pending) return applyCrop(); // the crop takes effect as soon as the drag ends
  if (!live) return;
  const done = cleanShapes([live])[0];
  live = null;
  if (done && (done.points || Math.abs(done.w) > 3 || Math.abs(done.h) > 3)) { commit(); shapes.push(done); }
  paint();
});
canvas.addEventListener('dblclick', () => { if (tool === 'crop') applyCrop(); });

function applyCrop() {
  if (!pending) return;
  const n = norm(pending);
  pending = null;
  if (n.w < 8 || n.h < 8) return paint();
  // Kept inside what is visible now, so cropping an already cropped image narrows it further.
  const v = crop || { x: 0, y: 0, w: base.width, h: base.height };
  const x0 = Math.max(v.x, n.x);
  const y0 = Math.max(v.y, n.y);
  const x1 = Math.min(v.x + v.w, n.x + n.w);
  const y1 = Math.min(v.y + v.h, n.y + n.h);
  if (x1 - x0 < 8 || y1 - y0 < 8) return paint();
  commit();
  crop = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  toast('Dipotong. Urungkan untuk mengembalikan.');
  paint();
}

let closeText = null; // a second click while the box is open commits the first label
function askText(x, y, e) {
  closeText?.();
  const input = $('ed-text');
  const r = $('ed-shot').getBoundingClientRect();
  Object.assign(input.style, { left: `${e.clientX - r.left}px`, top: `${e.clientY - r.top - 14}px` });
  input.value = '';
  input.hidden = false;
  requestAnimationFrame(() => input.focus());
  const finish = (keep) => {
    closeText = null;
    input.removeEventListener('keydown', onKey);
    input.removeEventListener('blur', onBlur);
    const text = input.value.trim();
    input.hidden = true;
    if (keep && text) {
      const s = cleanShapes([{ type: 'text', color, width: 2, x, y, text, size: Math.round(18 * Math.max(1, scale())) }])[0];
      if (s) { commit(); shapes.push(s); paint(); }
    }
  };
  const onKey = (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') finish(true); if (ev.key === 'Escape') finish(false); };
  const onBlur = () => finish(true);
  input.addEventListener('keydown', onKey);
  input.addEventListener('blur', onBlur);
  closeText = () => finish(true);
}

// ---------- copy / download ----------
const result = () => exportBlob(base, shapes, crop, fmt);
$('ed-copy').addEventListener('click', async (e) => {
  const b = $('ed-copy');
  ripple(b, e);
  try {
    const blob = await exportBlob(base, shapes, crop, 'png'); // the clipboard takes PNG only
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    b.classList.add('done');
    b.firstElementChild.replaceWith(svg('check'));
    b.lastElementChild.textContent = 'Tersalin';
    toast('Gambar disalin. Tinggal tempel (Ctrl V)');
    setTimeout(() => { b.classList.remove('done'); b.firstElementChild.replaceWith(svg('copy')); b.lastElementChild.textContent = 'Salin ke clipboard'; }, 1800);
  } catch {
    toast('Gagal menyalin. Coba Unduh.', true);
  }
});
$('ed-dl').addEventListener('click', async (e) => {
  ripple($('ed-dl'), e);
  const saved = await saveBlob(await result(), fileName(record.host, new Date(), fmt), fmt);
  if (saved) toast(`Tersimpan: ${saved}`);
});

// ---------- keyboard ----------
const KEYS = Object.fromEntries(TOOLS.map(([id, , key]) => [key.toLowerCase(), id]));
document.addEventListener('keydown', (e) => {
  if (e.target === $('ed-text')) return;
  const k = e.key.toLowerCase();
  const mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (mod && k === 'y') { e.preventDefault(); return redo(); }
  if (mod && k === 'c') { e.preventDefault(); return $('ed-copy').click(); }
  if (mod && k === 's') { e.preventDefault(); return $('ed-dl').click(); }
  if (mod || e.altKey) return;
  if (e.key === 'Enter' && tool === 'crop') return applyCrop();
  if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { commit(); shapes = shapes.filter((s) => s !== selected); selected = null; return paint(); }
  if (e.key === 'Escape') { selected = null; pending = null; return paint(); }
  if (KEYS[k]) setTool(KEYS[k]);
});

setTool('pen');
