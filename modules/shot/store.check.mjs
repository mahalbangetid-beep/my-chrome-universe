// Self-check for store.js: node modules/shot/store.check.mjs
import assert from 'node:assert/strict';
import * as s from './store.js';
assert.equal(s.fileName('www.Example.com', new Date(2026, 10, 4, 9, 5, 7), 'png'), 'screenshot-example.com-20261104-090507.png');
assert.equal(s.fileName('', new Date(2026, 10, 4, 9, 5, 7), 'jpg'), 'screenshot-halaman-20261104-090507.jpg');
assert.deepEqual(s.scrollSteps(2500, 1000), [0, 1000, 1500]);
assert.deepEqual(s.scrollSteps(800, 1000), [0]);
assert.deepEqual(s.scrollSteps(40000, 1000).at(-1), 15000);
assert.deepEqual(s.stitchPlan([{ y: 0 }, { y: 1000 }, { y: 1500 }], 1000, 2500, 2), [{ i: 0, sy: 0, dy: 0, h: 2000 }, { i: 1, sy: 0, dy: 2000, h: 2000 }, { i: 2, sy: 1000, dy: 4000, h: 1000 }]);
// A frame wholly covered by earlier ones is skipped; the next keeps its own frame index.
assert.deepEqual(s.stitchPlan([{ y: 0 }, { y: 0 }, { y: 500 }], 1000, 1500, 1).map((p) => p.i), [0, 2]);
assert.deepEqual(s.cropRect({ x: 10.4, y: 20.6, w: 100, h: 50 }, 1.25, 1000, 1000), { sx: 13, sy: 26, sw: 125, sh: 63 });
assert.deepEqual(s.cropRect({ x: 900, y: 900, w: 500, h: 500 }, 1, 1000, 1000), { sx: 900, sy: 900, sw: 100, sh: 100 });
const good = { type: 'box', color: '#FF5C7A', width: 4, x: 1, y: 2, w: 30, h: 40 };
assert.deepEqual(s.cleanShapes([good, { type: 'script', color: '#FF5C7A' }, { ...good, color: 'red' }, { ...good, width: 999 }]), [good, { ...good, width: 120 }]);
assert.equal(s.cleanShapes([{ type: 'text', color: '#FF5C7A', width: 2, x: 0, y: 0, text: 'x'.repeat(900), size: 20 }])[0].text.length, 500);
assert.equal(s.cleanShapes('nope').length, 0);
assert.equal(s.cleanShapes([{ type: 'pen', color: '#FF5C7A', width: 4, points: [[0, 0], ['a', 1], [5, 5]] }])[0].points.length, 2);
assert.deepEqual(s.shapeBounds({ type: 'arrow', x: 50, y: 50, w: -20, h: 10 }), { x: 30, y: 50, w: 20, h: 10 });
assert.equal(s.hitTest({ type: 'box', width: 4, x: 0, y: 0, w: 100, h: 100 }, 2, 50), true);
assert.equal(s.hitTest({ type: 'box', width: 4, x: 0, y: 0, w: 100, h: 100 }, 50, 50), false); // hollow box: only the edge
assert.equal(s.hitTest({ type: 'pen', width: 4, points: [[0, 0], [100, 0]] }, 50, 3), true);
assert.equal(s.arrowHead(0, 0, 100, 0, 10)[0][0], 100);
const px = new Uint8ClampedArray([0, 0, 0, 255, 200, 200, 200, 255]); // 2x1 image
s.pixelate(px, 2, { x: 0, y: 0, w: 2, h: 1 }, 2);
assert.deepEqual([...px], [100, 100, 100, 255, 100, 100, 100, 255]);
assert.deepEqual(s.pruneIds([{ id: 'a', created: 1 }, { id: 'b', created: 3 }, { id: 'c', created: 2 }], 2), ['a']);
// Fractional dpr: strips must meet exactly (no 1 px transparent seam).
const plan125 = s.stitchPlan([{ y: 0 }, { y: 601 }, { y: 1202 }], 601, 1803, 1.25);
for (let k = 1; k < plan125.length; k++) assert.equal(plan125[k].dy, plan125[k - 1].dy + plan125[k - 1].h, 'strips must touch');
assert.equal(plan125.at(-1).dy + plan125.at(-1).h, Math.round(1803 * 1.25));
// Canvas height limit: the page cap shrinks on HiDPI so the stitched canvas stays under 30000 device px.
assert.equal(s.pageCap(1), 16000);
assert.equal(s.pageCap(2), 15000);
assert.equal(s.pageCap(3), 10000);
// Highlighter: multiply makes white invisible, so light colours lighten instead.
assert.equal(s.markBlend('#FF5C7A'), 'multiply');
assert.equal(s.markBlend('#EEF1FF'), 'screen');
// Points in a cropped editor map back to base-image pixels.
assert.deepEqual(s.toBase([10, 20], { x: 100, y: 50, w: 300, h: 200 }), [110, 70]);
assert.deepEqual(s.toBase([10, 20], null), [10, 20]);
console.log('shot store ok');
