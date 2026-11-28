// The lock screen captures shared by the live run and the mockup run (Jalur only): per state, the control hovered and focused.
// `live` is in modules/lock/lock.html or setup.html, `mock` in docs/redesign/2026-11-15/lock.html, reached with its `face` (the
// location hash). `fill` types into the mock's field and submits it: the mockup takes "salah" as a wrong password.
export const LOCK_CASES = {
  locked: { live: '#unlock', mock: '.go', face: 'login' },
  error: { live: '#unlock', mock: '.go', face: 'login', fill: ['#password', 'salah'] },
  recover: { live: '#recover', mock: '.go', face: 'recover' },
  recovered: { live: '#open', mock: '.go', face: 'recovered' },
  setup: { live: '#save', mock: '.go', face: 'setup' },
  setupcode: { live: '#noted', mock: '.go', face: 'setupcode' },
};
