// The new tab captures shared by the live run and the mockup run (Jalur only): per state, the control hovered and focused.
// `live` is in modules/tabs/newtab.html, `mock` in docs/redesign/2026-11-15/newtab.html (notes.html for the board); `liveClick` and
// `mockClick` reach the state in each page (a tray toggle in place of the drawer button, as the tray is Jalur's drawer).
export const NEWTAB_CASES = {
  default: { size: [1440, 900], live: '#add-col', mock: '#add-col' },
  palette: { size: [1440, 900], liveClick: '#open-palette', mockClick: '#open-pal', live: 'button.pal-item:nth-of-type(2)', mock: 'div.pr:nth-of-type(2)' },
  drawer: { size: [1100, 900], liveClick: '#open-drawer:visible, #tray-tg:visible', mockClick: '#tray-tg', live: '#save-session', mock: '#save-session' },
  guide: { size: [1440, 900], liveClick: '#guide-btn', mockClick: '#guide-btn', live: '#guide-close', mock: '#guide-close' },
  catatan: { size: [1440, 900], livePath: '?view=catatan', mockFile: 'notes.html', live: '.nb-open', mock: '.slip-o' },
};
