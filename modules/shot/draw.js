// Screenshot annotations on a canvas: shared by the page toolbar (content.js, loaded by dynamic import)
// and the editor tab. Shapes are plain data (see store.js cleanShapes); coordinates are base-image pixels.
import { arrowHead, pixelate, shapeBounds, markBlend, LIMITS } from './store.js';

const t = (k) => chrome.i18n.getMessage(k) || k; // no import: this module also loads inside the content script
const FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const dark = (color) => color === '#EEF1FF';

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

// Pixelated copy of just the blur rect (not the whole base: a full-page capture is huge); null when outside the base.
function pixelated(base, b) {
  const x = Math.max(0, Math.floor(b.x));
  const y = Math.max(0, Math.floor(b.y));
  const w = Math.min(base.width, Math.ceil(b.x + b.w)) - x;
  const h = Math.min(base.height, Math.ceil(b.y + b.h)) - y;
  if (w <= 0 || h <= 0) return null;
  const c = makeCanvas(w, h);
  const cx = c.getContext('2d');
  cx.drawImage(base, x, y, w, h, 0, 0, w, h);
  const img = cx.getImageData(0, 0, w, h);
  pixelate(img.data, w, { x: 0, y: 0, w, h }, LIMITS.pixel);
  cx.putImageData(img, 0, 0);
  return { c, x, y, w, h };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

export function drawShape(ctx, s, base) {
  ctx.save();
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (s.type === 'pen' || s.type === 'mark') {
    if (s.type === 'mark') {
      ctx.globalAlpha = 0.35;
      ctx.globalCompositeOperation = markBlend(s.color);
      ctx.lineWidth = s.width * 3;
    }
    ctx.beginPath();
    s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.01, s.points[0][1]);
    ctx.stroke();
  } else if (s.type === 'arrow') {
    const x2 = s.x + s.w;
    const y2 = s.y + s.h;
    const head = arrowHead(s.x, s.y, x2, y2, 4 + s.width * 3);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo((head[1][0] + head[2][0]) / 2, (head[1][1] + head[2][1]) / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(...head[0]);
    ctx.lineTo(...head[1]);
    ctx.lineTo(...head[2]);
    ctx.closePath();
    ctx.fill();
  } else if (s.type === 'box') {
    const b = shapeBounds(s);
    roundRect(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.stroke();
  } else if (s.type === 'blur') {
    const b = shapeBounds(s);
    const p = base && b.w > 0 && b.h > 0 ? pixelated(base, b) : null;
    if (p) ctx.drawImage(p.c, p.x, p.y);
  } else if (s.type === 'text') {
    ctx.font = `600 ${s.size}px ${FONT}`;
    const w = ctx.measureText(s.text).width + 16;
    const h = s.size * 1.5;
    roundRect(ctx, s.x, s.y, w, h, Math.min(10, h / 2));
    ctx.fill();
    ctx.fillStyle = dark(s.color) ? '#11162A' : '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.text, s.x + 8, s.y + h / 2);
  }
  ctx.restore();
}

export function render(ctx, base, shapes, { selected = null } = {}) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (base) ctx.drawImage(base, 0, 0);
  for (const s of shapes) drawShape(ctx, s, base);
  if (selected) {
    const b = shapeBounds(selected);
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#FFB547';
    ctx.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
    ctx.restore();
  }
}

// The final image: base + shapes, cut to `crop` (base pixels) when given.
export async function exportBlob(base, shapes, crop, fmt) {
  const c = crop || { x: 0, y: 0, w: base.width, h: base.height };
  const canvas = makeCanvas(Math.max(1, Math.round(c.w)), Math.max(1, Math.round(c.h)));
  const ctx = canvas.getContext('2d');
  const type = fmt === 'jpg' ? 'image/jpeg' : 'image/png';
  if (fmt === 'jpg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.translate(-c.x, -c.y);
  ctx.drawImage(base, 0, 0);
  for (const s of shapes) drawShape(ctx, s, base);
  if (canvas.convertToBlob) return canvas.convertToBlob({ type, quality: 0.92 });
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.92));
}

// "Save as…": the browser's own file dialog, so the owner picks the folder and name (no extra
// permission needed). Falls back to a plain download where the dialog is not available.
// Resolves to the saved file name, or null when the owner cancels the dialog.
export async function saveBlob(blob, name, fmt) {
  if (typeof showSaveFilePicker === 'function') {
    const jpg = fmt === 'jpg';
    try {
      const handle = await showSaveFilePicker({
        suggestedName: name,
        types: [{ description: jpg ? t('sh_file_jpg') : t('sh_file_png'), accept: { [jpg ? 'image/jpeg' : 'image/png']: [jpg ? '.jpg' : '.png'] } }],
      });
      const out = await handle.createWritable();
      await out.write(blob);
      await out.close();
      return handle.name;
    } catch (err) {
      if (err?.name === 'AbortError') return null;
      // Blocked here (some frames/sites): fall through to a normal download.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  (document.body || document.documentElement).append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return name;
}
