// Screenshot: pure rules shared by the service worker, the page script, the editor and the self-check.
// No chrome.* and no DOM here. Annotations from a page are data to validate (cleanShapes), never trusted.

export const LIMITS = { maxPageHeight: 16000, captureGapMs: 550, keepShots: 5, maxShapes: 500, maxPoints: 5000, maxText: 500, pixel: 12 };
export const SHOT_COLORS = ['#FF5C7A', '#FFB547', '#5EEAD4', '#6CB4FF', '#A99BFF', '#EEF1FF'];
export const SETTINGS_KEY = 'sh:settings';
export const cleanSettings = (raw) => ({ format: raw?.format === 'jpg' ? 'jpg' : 'png' });

const pad = (n) => String(n).padStart(2, '0');

export function fileName(host, date, fmt) {
  const h = String(host || '').toLowerCase().replace(/^www\./, '').replace(/[^a-z0-9.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '') || 'halaman'; // i18n-ok: download file name stays as is
  const d = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `screenshot-${h}-${d}.${fmt === 'jpg' ? 'jpg' : 'png'}`;
}

// Top scroll position of each screen for a full-page capture; the last one ends at the page bottom.
export function scrollSteps(pageH, viewH, maxH = LIMITS.maxPageHeight) {
  const total = Math.min(pageH, maxH);
  if (total <= viewH) return [0];
  const out = [];
  for (let y = 0; y + viewH < total; y += viewH) out.push(y);
  out.push(total - viewH);
  return [...new Set(out)];
}

// Where each captured frame goes in the stitched image, in device pixels, without overlap.
// steps: the scroll positions the page actually reached (the last one may stop short).
export function stitchPlan(steps, viewH, totalH, dpr) {
  const out = [];
  let covered = 0;
  for (const [i, { y }] of steps.entries()) {
    const start = Math.max(covered, y);
    const end = Math.min(y + viewH, totalH);
    if (end <= start) continue;
    // dy and h come from rounded edges, so neighbouring strips always touch (no seam at dpr 1.25).
    const dy = Math.round(start * dpr);
    out.push({ i, sy: Math.round((start - y) * dpr), dy, h: Math.round(end * dpr) - dy });
    covered = end;
  }
  return out;
}

// Tallest page (CSS px) a full-page capture takes: the stitched canvas must stay under ~30000 device px.
export const pageCap = (dpr) => Math.min(LIMITS.maxPageHeight, Math.floor(30000 / Math.max(1, dpr)));

// A selection in CSS pixels → the matching rectangle of the captured image, kept inside it.
export function cropRect({ x, y, w, h }, dpr, imgW, imgH) {
  const sx = Math.max(0, Math.min(Math.round(x * dpr), imgW));
  const sy = Math.max(0, Math.min(Math.round(y * dpr), imgH));
  return { sx, sy, sw: Math.max(0, Math.min(Math.round(w * dpr), imgW - sx)), sh: Math.max(0, Math.min(Math.round(h * dpr), imgH - sy)) };
}

const TYPES = new Set(['pen', 'mark', 'arrow', 'box', 'text', 'blur']);
const COORD = 100000;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= COORD ? v : null);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function cleanShapes(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const s of raw.slice(0, LIMITS.maxShapes)) {
    if (!s || typeof s !== 'object' || !TYPES.has(s.type) || !SHOT_COLORS.includes(s.color)) continue;
    const width = clamp(Math.round(Number(s.width) || 4), 1, 120);
    if (s.type === 'pen' || s.type === 'mark') {
      const points = (Array.isArray(s.points) ? s.points : []).slice(0, LIMITS.maxPoints)
        .filter((p) => Array.isArray(p) && num(p[0]) !== null && num(p[1]) !== null).map((p) => [p[0], p[1]]);
      if (points.length) out.push({ type: s.type, color: s.color, width, points });
      continue;
    }
    const x = num(s.x);
    const y = num(s.y);
    if (x === null || y === null) continue;
    if (s.type === 'text') {
      const text = typeof s.text === 'string' ? s.text.slice(0, LIMITS.maxText) : '';
      if (text) out.push({ type: 'text', color: s.color, width, x, y, text, size: clamp(Math.round(Number(s.size) || 20), 12, 96) });
      continue;
    }
    out.push({ type: s.type, color: s.color, width, x, y, w: num(s.w) ?? 0, h: num(s.h) ?? 0 });
  }
  return out;
}

const textBox = (s) => ({ x: s.x, y: s.y, w: s.text.length * s.size * 0.6 + 16, h: s.size * 1.5 });

export function shapeBounds(s) {
  if (s.points) {
    const xs = s.points.map((p) => p[0]);
    const ys = s.points.map((p) => p[1]);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  if (s.type === 'text') return textBox(s);
  return { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) };
}

function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy;
  const t = len ? clamp(((px - x1) * dx + (py - y1) * dy) / len, 0, 1) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTest(s, x, y, tol = 6) {
  const reach = tol + (s.type === 'mark' ? s.width * 3 : s.width) / 2;
  if (s.points) {
    if (s.points.length === 1) return Math.hypot(x - s.points[0][0], y - s.points[0][1]) <= reach;
    return s.points.some((p, i) => i > 0 && segDist(x, y, s.points[i - 1][0], s.points[i - 1][1], p[0], p[1]) <= reach);
  }
  if (s.type === 'arrow') return segDist(x, y, s.x, s.y, s.x + s.w, s.y + s.h) <= reach;
  const b = shapeBounds(s);
  const inside = x >= b.x - reach && x <= b.x + b.w + reach && y >= b.y - reach && y <= b.y + b.h + reach;
  if (s.type !== 'box') return inside;
  const deep = x > b.x + reach && x < b.x + b.w - reach && y > b.y + reach && y < b.y + b.h - reach;
  return inside && !deep; // a box is hollow: only its edge is hit
}

export function arrowHead(x1, y1, x2, y2, size) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  return [[x2, y2], [x2 - size * Math.cos(a - 0.45), y2 - size * Math.sin(a - 0.45)], [x2 - size * Math.cos(a + 0.45), y2 - size * Math.sin(a + 0.45)]];
}

// Replaces each cell of `rect` with its average colour, in place (unreadable, unlike a CSS blur).
export function pixelate(data, imgW, rect, cell) {
  const imgH = Math.floor(data.length / 4 / imgW);
  const x0 = clamp(Math.floor(rect.x), 0, imgW);
  const y0 = clamp(Math.floor(rect.y), 0, imgH);
  const x1 = clamp(Math.ceil(rect.x + rect.w), 0, imgW);
  const y1 = clamp(Math.ceil(rect.y + rect.h), 0, imgH);
  for (let cy = y0; cy < y1; cy += cell) {
    for (let cx = x0; cx < x1; cx += cell) {
      const ex = Math.min(cx + cell, x1);
      const ey = Math.min(cy + cell, y1);
      const sum = [0, 0, 0, 0];
      let n = 0;
      for (let y = cy; y < ey; y++) for (let x = cx; x < ex; x++) {
        const i = (y * imgW + x) * 4;
        for (let k = 0; k < 4; k++) sum[k] += data[i + k];
        n++;
      }
      for (let y = cy; y < ey; y++) for (let x = cx; x < ex; x++) {
        const i = (y * imgW + x) * 4;
        for (let k = 0; k < 4; k++) data[i + k] = Math.round(sum[k] / n);
      }
    }
  }
}

export const pruneIds = (records, keep) => [...records].sort((a, b) => b.created - a.created).slice(keep).map((r) => r.id);

// Highlighter blend: multiply leaves white invisible, so the light swatch lightens instead.
export const markBlend = (color) => (color === '#EEF1FF' ? 'screen' : 'multiply');

// A point on a cropped editor canvas → base-image pixels.
export const toBase = ([x, y], crop) => (crop ? [x + crop.x, y + crop.y] : [x, y]);
