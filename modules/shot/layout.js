// Jalur puts the tools in the header between the title and Urungkan/Ulangi, and the options in a bar under the image. The
// pieces live in one DOM: while Jalur is on, the tool strip and the history buttons are moved into the header (focus order
// then equals what is seen) and moved back when Semesta returns; both directions run live on a style switch, as
// options.js's arrange() does. Nothing here changes what a control does.
const $ = (id) => document.getElementById(id);
let on = null; // null until the first call
let hooks = null; // the wrappers Jalur adds (not in the DOM while Semesta is on)

export function arrangeEditor(next, { undoBtn, redoBtn }) {
  if (next === on || (on === null && !next)) { on = next; return; }
  on = next;
  hooks ||= { id: Object.assign(document.createElement('div'), { className: 'ed-id' }), r: Object.assign(document.createElement('div'), { className: 'ed-r' }) };
  const focused = document.activeElement;
  const top = document.querySelector('.ed-top');
  const rail = $('ed-rail');
  const logo = top.querySelector('.ed-logo');
  const parts = [logo, $('ed-title'), $('ed-size')];
  if (on) {
    hooks.id.append(...parts);
    hooks.r.append(undoBtn, redoBtn);
    top.append(hooks.id, rail, hooks.r);
  } else {
    top.append(...parts);
    hooks.id.remove();
    hooks.r.remove();
    rail.append(undoBtn, redoBtn);
    document.querySelector('.ed-main').prepend(rail);
  }
  rail.setAttribute('aria-orientation', on ? 'horizontal' : 'vertical');
  $('ed-wv').hidden = !on;
  if (focused && focused !== document.body && focused.isConnected) focused.focus({ preventScroll: true });
}
