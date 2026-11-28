// Right-click unlock, page MAIN world at document_start (registered by unlock/background.js on every
// site except the excluded ones). Sites block right-click, selection and copy by cancelling those
// events; here the page's own cancel calls do nothing for them. Only the page's world is patched: the
// extension's own content scripts run in their isolated world and keep working (Catatan Tempel listens
// to contextmenu). Nothing is stopped from propagating, so the site's other logic still runs.
(() => {
  if (window.__mcuUnlock) return;
  window.__mcuUnlock = true;

  const TYPES = new Set(['contextmenu', 'copy', 'selectstart']);

  const preventDefault = Event.prototype.preventDefault;
  Event.prototype.preventDefault = function () {
    if (TYPES.has(this.type)) return undefined;
    return preventDefault.call(this);
  };

  const rv = Object.getOwnPropertyDescriptor(Event.prototype, 'returnValue');
  if (rv?.set) {
    Object.defineProperty(Event.prototype, 'returnValue', {
      ...rv,
      set(v) { if (v === false && TYPES.has(this.type)) return; rv.set.call(this, v); },
    });
  }

  // oncontextmenu="return false" and friends cancel without calling preventDefault: drop those
  // handlers from the event's path before they run (handlers are looked up when they are reached).
  for (const type of TYPES) {
    const key = `on${type}`;
    window.addEventListener(type, (e) => {
      for (const node of e.composedPath()) if (node && node[key]) node[key] = null;
    }, true);
  }
})();
