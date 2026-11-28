// The screenshot editor captures shared by the live run and the mockup run: per state, the control hovered and focused (Jalur
// only). `live` is in modules/shot/editor.html, `mock` in docs/redesign/2026-11-15/editor.html (opened at #editor); `liveClick` and
// `mockClick` reach the state (the tool chosen); `liveId` opens a shot that is not stored (the empty page), `mockHash` is the mockup's state. The mockup's colour set and Crop shortcut are not part of the design (owner).
export const EDITOR_CASES = {
  'shot-editor': { live: '#ed-rail .ed-tool', mock: '.tools .tl' },
  'shot-editor-select': { liveClick: '#ed-rail .ed-tool[aria-label^="Pilih"]', mockClick: '.tools [data-tool="select"]', live: '#ed-copy', mock: '#copy' },
  'shot-editor-empty': { liveId: 'sudah-hilang', mockHash: 'empty', live: '#ed-close', mock: '#v-empty .btn' },
  'shot-editor-crop': { liveClick: '#ed-rail .ed-tool[aria-label^="Potong"]', mockClick: '.tools [data-tool="crop"]', live: '#ed-dl', mock: '#dl' },
};
