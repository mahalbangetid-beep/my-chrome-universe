// The options captures shared by the live run and the mockup run (Jalur only): per section, the control hovered and focused.
// `live` is in options.html, `mock` in docs/redesign/2026-11-15/options.html (the same control in both, so the pair compares).
// Section ids are the same in both pages (#umum, #tabs, #translate, #adblock, #notes, #shot, #lock, #unlock, #about).
export const OPTIONS_CASES = {
  umum: { live: '[data-seg="theme"] button[data-v="auto"]', mock: '#umum .seg button' },
  tabs: { live: '#open-dashboard', mock: '#tabs a.btn' },
  translate: { live: '#tr-key', mock: '#translate input[type="password"]' },
  adblock: { live: '#update-now', mock: '#upd' },
  notes: { live: '[data-seg="nt-font"] button', mock: '#notes .seg button' },
  shot: { live: '[data-seg="sh-format"] button', mock: '#shot .seg button' },
  lock: { live: '#lock-now', mock: '#lock a.btn.pri' },
  unlock: { live: '#un-reset', mock: '#unlock .r-c > .btn' },
  about: { live: '.st-link[data-sec="about"]', mock: '.idx a[data-id="about"]' },
};
