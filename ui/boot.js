// Classic script, loaded synchronously in <head>: sets theme/motion/accent before first paint.
(function () {
  try {
    var el = document.documentElement, a = {};
    try { a = JSON.parse(localStorage.getItem('mcu:appearance')) || {}; } catch (e) { a = {}; }
    var light = a.theme === 'light';
    if (a.theme === 'auto' || !a.theme) { try { light = matchMedia('(prefers-color-scheme: light)').matches; } catch (e) { light = false; } }
    var m = a.motion;
    if (m !== 'full' && m !== 'balanced' && m !== 'minimal') {
      var rm = false; try { rm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { rm = false; }
      m = rm ? 'minimal' : 'full';
    }
    el.dataset.ui = light ? 'light' : 'dark';
    el.dataset.motion = m;
    // Style and its sheets: the registry (ui/styles.js) is loaded just before this script.
    var S = globalThis.MCU_STYLES, id = S && Object.prototype.hasOwnProperty.call(S, a.style) ? a.style : globalThis.MCU_DEFAULT_STYLE;
    var st = S && S[id];
    el.dataset.style = id;
    el.dataset.accent = st && st.accents.indexOf(a.accent) >= 0 ? a.accent : (st ? st.accents[0] : 'solar');
    var keys = (el.getAttribute('data-sheets') || '').split(/\s+/);
    for (var i = 0; st && i < keys.length; i++) {
      if (keys[i] && st.sheets[keys[i]]) document.write('<link rel="stylesheet" data-sheet="' + keys[i] + '" href="' + st.sheets[keys[i]] + '">');
    }
  } catch (e) { /* never block page load */ }
})();
