// The injected-page captures that pair with a demo in docs/redesign/2026-11-15/overlays.html. `frame` is the demo's .frame,
// captured as an element; `act` is the demo's own button that brings it to the state the live page shows (the YouTube
// overlay translated, the article translated). The picker and the screenshot chooser/area have no mockup.
export const SITE_CASES = {
  'site-notes': { frame: '#note-frame' },
  'site-article-translate': { frame: '.frame:has(#art)', act: '#art-go' },
  'site-youtube': { frame: '.frame:has(#player)', act: '#yt-tr' },
};
// Strict page CSP (fixture-site/strict.html, Content-Security-Policy: default-src 'self'; style-src 'self'):
// the UIs injected into the page must still be styled.
export const CSP_CASES = ['site-csp-notes', 'site-csp-picker', 'site-csp-shot-chooser'];
