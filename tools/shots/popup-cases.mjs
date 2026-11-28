// The popup captures shared by the live run and the mockup run (Jalur only): per case, the element hovered and focused.
// `live` is in the extension popup, `mock` in docs/redesign/2026-11-15/popup.html (same control in both).
export const POPUP_CASES = {
  home: { live: '.mcu-card[data-id="tabs"] .mcu-card-open', mock: '.tile[data-id="tabs"] .tile-o' },
  tabs: { live: '#save-tab', mock: '.act.main' },
  translate: { live: '#tr-now', mock: '#tr-go' },
  adblock: { live: '#pick', mock: '.acts .act' },
  notes: { live: '#nt-new', mock: '.act.main' },
  shot: { live: '.sh-mode[data-mode="area"]', mock: '.act.main' },
  lock: { live: '#lock', mock: '.act.main' },
  unlock: { live: '#un-toggle', mock: '#ul-btn' },
};
// The Jalur popup is 384 px wide like the mockup's .pop; the Semesta popup (and its baselines) stay 380.
export const POPUP_W = process.env.MCU_OUT ? 384 : 380;
