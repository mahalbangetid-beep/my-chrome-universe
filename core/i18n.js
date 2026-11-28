// UI text lives in _locales/<lang>/messages.json (built from tools/i18n/*.json). Chrome picks the
// language from the browser's own UI language; English is the default for every other language.
const api = globalThis.chrome?.i18n;

// Missing key (or no chrome.i18n, as in the Node self-checks) shows the key itself, so a gap is visible.
export const t = (key, ...subs) => api?.getMessage(key, subs.map(String)) || key;

export const LOCALE = api?.getUILanguage?.() || 'en';

// Counted text: key_one when n is 1, else key_other; {1} is n formatted for the locale, {2}.. are subs.
export const tn = (key, n, ...subs) => t(`${key}_${n === 1 ? 'one' : 'other'}`, new Intl.NumberFormat(LOCALE).format(n), ...subs);

const ATTRS = [['i18nPlaceholder', 'placeholder'], ['i18nTitle', 'title'], ['i18nAria', 'aria-label']];

// Static HTML (i18n-ok): <b data-i18n="key">, <input data-i18n-placeholder="key">, data-i18n-title, data-i18n-aria.
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const [data, attr] of ATTRS) {
    const sel = '[data-' + data.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ']';
    for (const el of root.querySelectorAll(sel)) el.setAttribute(attr, t(el.dataset[data]));
  }
  if (root === document) document.documentElement.lang = LOCALE;
}
