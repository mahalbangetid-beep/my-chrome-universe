import './styles.js';
// Shared appearance settings (theme, motion, accent). Safe to import in the service worker:
// nothing here touches document/window/matchMedia until a page calls a function.
export const APPEARANCE_KEY = 'core:appearance';
export const WELCOME_KEY = 'core:welcome';
export const MIRROR_KEY = 'mcu:appearance';
export const APPEARANCE_DEFAULTS = { theme: 'auto', motion: 'full', style: 'semesta', accent: 'solar', welcome: true };

const STYLES = () => globalThis.MCU_STYLES || {};
const THEMES = ['auto', 'light', 'dark'];
const MOTIONS = ['full', 'balanced', 'minimal'];
const styleId = (s) => (Object.hasOwn(STYLES(), s) ? s : globalThis.MCU_DEFAULT_STYLE);
const accentsOf = (s) => STYLES()[s].accents;

// Full accent map { [styleId]: accentId }: valid raw.accents entries win, flat raw.accent fills semesta only.
function accentMap(r) {
  const flat = { semesta: r.accent };
  const given = r.accents && typeof r.accents === 'object' ? r.accents : {};
  const out = {};
  for (const id of Object.keys(STYLES())) {
    const list = accentsOf(id);
    out[id] = [given[id], flat[id]].find((v) => list.includes(v)) ?? list[0];
  }
  return out;
}

// Keep only the patch keys whose values are valid; `current` is a normalized record.
export function validPatch(patch, current = normalizeAppearance({})) {
  const out = {};
  if (!patch || typeof patch !== 'object') return out;
  if (THEMES.includes(patch.theme)) out.theme = patch.theme;
  if (MOTIONS.includes(patch.motion)) out.motion = patch.motion;
  if (Object.hasOwn(STYLES(), patch.style)) out.style = patch.style;
  if (accentsOf(current.style).includes(patch.accent)) out.accents = { ...current.accents, [current.style]: patch.accent };
  if (typeof patch.welcome === 'boolean') out.welcome = patch.welcome;
  return out;
}

export function normalizeAppearance(raw, opts = {}) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const style = styleId(r.style);
  const accents = accentMap(r);
  return {
    theme: THEMES.includes(r.theme) ? r.theme : APPEARANCE_DEFAULTS.theme,
    motion: MOTIONS.includes(r.motion) ? r.motion : (opts.reducedMotion ? 'minimal' : APPEARANCE_DEFAULTS.motion),
    style,
    accents,
    accent: accents[style],
    welcome: typeof r.welcome === 'boolean' ? r.welcome : (r.welcome === undefined ? APPEARANCE_DEFAULTS.welcome : !!r.welcome),
  };
}

export const sheetHref = (key, style) => (STYLES()[style]?.sheets[key] ?? STYLES()[globalThis.MCU_DEFAULT_STYLE].sheets[key]);

const reduced = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};
const prefersLight = () => {
  try { return matchMedia('(prefers-color-scheme: light)').matches; } catch { return false; }
};

export async function readAppearance() {
  const got = await chrome.storage.local.get(APPEARANCE_KEY);
  return normalizeAppearance(got[APPEARANCE_KEY], { reducedMotion: reduced() });
}

// The theme actually shown: "auto" follows the system.
export const isLight = (a) => a.theme === 'light' || (a.theme === 'auto' && prefersLight());

export function applyAppearance(a, root = document.documentElement) {
  const light = isLight(a);
  root.dataset.ui = light ? 'light' : 'dark';
  root.dataset.motion = a.motion;
  root.dataset.style = a.style;
  root.dataset.accent = a.accent;
  try { localStorage.setItem(MIRROR_KEY, JSON.stringify(a)); } catch { /* storage may be blocked */ }
  // Re-point every sheet at the active style without an unstyled flash: the new link goes in beside the old one,
  // which is dropped once the new one loaded. A failed new link is dropped instead and the old one stays.
  // A swap still pending from an earlier call is cancelled first, so each key keeps one settled link plus at most one pending.
  // `loaded` settles when all changed sheets are done.
  const doc = root.ownerDocument || document;
  const all = [...doc.querySelectorAll('link[data-sheet]')];
  const loaded = Promise.all([...new Set(all.map((l) => l.dataset.sheet))].map((key) => {
    const mine = all.filter((l) => l.dataset.sheet === key);
    for (const p of mine.filter((l) => l.dataset.pending)) { p.onload = p.onerror = null; p.dispatchEvent(new Event('error')); p.remove(); p.cancel?.(); } // remove() fires nothing: tell listeners
    const old = mine.find((l) => !l.dataset.pending);
    const href = sheetHref(key, a.style);
    if (!old || old.getAttribute('href') === href) return null;
    const next = doc.createElement('link');
    next.rel = 'stylesheet';
    next.dataset.sheet = key;
    next.dataset.pending = '1';
    return new Promise((done) => {
      next.cancel = done;
      next.onload = () => { delete next.dataset.pending; old.dispatchEvent(new Event('load')); old.remove(); done(); };
      next.onerror = () => { next.remove(); done(); };
      next.href = href;
      old.after(next);
    });
  }));
  return { light, loaded };
}

// Does the style on this page own the feature ('sky' | 'welcome' | 'gate')?
export const styleHas = (feature, root = document.documentElement) => !!STYLES()[styleId(root.dataset.style)][feature];

export function watchAppearance(cb) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[APPEARANCE_KEY]) {
      cb(normalizeAppearance(changes[APPEARANCE_KEY].newValue, { reducedMotion: reduced() }));
    }
  });
  // System changes matter while the stored theme is "auto" or no motion level is stored.
  const reread = () => { readAppearance().then(cb).catch(() => {}); };
  try {
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', reread);
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', reread);
  } catch { /* no matchMedia */ }
}

export async function initAppearance() {
  const a = await readAppearance();
  applyAppearance(a);
  watchAppearance((next) => applyAppearance(next));
  return a;
}

// Read and clear the one-shot welcome flag raised at browser startup / first install.
export async function consumeWelcome() {
  const got = await chrome.storage.session.get(WELCOME_KEY);
  const flag = got[WELCOME_KEY] === true;
  if (flag) await chrome.storage.session.remove(WELCOME_KEY);
  return flag && (await readAppearance()).welcome;
}
