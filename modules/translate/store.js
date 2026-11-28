// Translate & summarize: pure data rules shared by the service worker and the self-check.
// No chrome.* here. Model output is plain text; nothing here (or anywhere) parses it as HTML.

export const SETTINGS_KEY = 'tr:settings';
export const KEY_KEY = 'tr:apiKey';
export const SPEND_KEY = 'tr:spend';
export const CACHE_INDEX_KEY = 'tr:cacheIndex';
export const CACHE_PREFIX = 'tr:c:';

export const LIMITS = { dailyUsd: 0.5, articleWords: 8000, cacheEntries: 500, chunkLines: 25, maxLines: 5000, maxLineChars: 500 };
export const PRICE = { inPerTok: 0.10 / 1e6, outPerTok: 0.50 / 1e6 };
export const TARGET_LANGS = ['id', 'en', 'ms', 'ja', 'ko', 'zh', 'ar', 'es', 'fr', 'de'];
export const SETTINGS_DEFAULTS = { dailyUsd: LIMITS.dailyUsd, subtitles: true, articles: true, excludedSites: [] };

const LANG_RE = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const HOST_RE = /^[a-z0-9.-]{1,253}$/;

// The target language follows the browser's UI language; a stored choice always wins (see cleanSettings).
export function defaultLang(uiLang) {
  const b = base(uiLang);
  return TARGET_LANGS.includes(b) ? b : 'en';
}

export function cleanSettings(raw, fallbackLang = 'en') {
  const s = raw && typeof raw === 'object' ? raw : {};
  const usd = Number(s.dailyUsd);
  const sites = Array.isArray(s.excludedSites) ? s.excludedSites : [];
  return {
    lang: typeof s.lang === 'string' && LANG_RE.test(s.lang) ? s.lang : fallbackLang,
    dailyUsd: Number.isFinite(usd) ? Math.min(50, Math.max(0.01, usd)) : SETTINGS_DEFAULTS.dailyUsd,
    subtitles: typeof s.subtitles === 'boolean' ? s.subtitles : SETTINGS_DEFAULTS.subtitles,
    articles: typeof s.articles === 'boolean' ? s.articles : SETTINGS_DEFAULTS.articles,
    excludedSites: [...new Set(sites.filter((h) => typeof h === 'string').map((h) => h.toLowerCase()).filter((h) => HOST_RE.test(h)))].slice(0, 500),
  };
}

// What tr:saveSettings writes: the language is stored only once the user has chosen one, so until then
// it keeps following the browser's language.
export function settingsToStore(stored, patch, fallbackLang) {
  const raw = { ...(stored && typeof stored === 'object' ? stored : {}), ...patch };
  const next = cleanSettings(raw, fallbackLang);
  if (!(typeof raw.lang === 'string' && LANG_RE.test(raw.lang))) delete next.lang;
  return next;
}

const base = (lang) => String(lang || '').slice(0, 2).toLowerCase();

// The video's own language is the auto-generated (asr) track's; prefer a human track in that language.
export function pickTrack(tracks, targetLang) {
  if (!Array.isArray(tracks) || !tracks.length) return null;
  const asr = tracks.find((t) => t.kind === 'asr');
  const original = (asr || tracks[0]).languageCode;
  if (base(original) === base(targetLang)) return null;
  return tracks.find((t) => t.kind !== 'asr' && t.languageCode === original) || asr || tracks[0];
}

export const isMusic = (resp) => resp?.microformat?.playerMicroformatRenderer?.category === 'Music';

export function parseJson3(text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return [];
  }
  return (json?.events || [])
    .filter((e) => Array.isArray(e.segs))
    .map((e) => ({ t: Number(e.tStartMs) || 0, d: Number(e.dDurationMs) || 0, s: e.segs.map((x) => x.utf8 || '').join('').replace(/\s+/g, ' ').trim() }))
    .filter((l) => l.s);
}

export function validLines(lines) {
  if (!Array.isArray(lines)) return [];
  return lines
    .filter((l) => l && typeof l === 'object' && Number.isFinite(l.t) && Number.isFinite(l.d) && typeof l.s === 'string' && l.s)
    .slice(0, LIMITS.maxLines)
    .map((l) => ({ t: l.t, d: l.d, s: l.s.slice(0, LIMITS.maxLineChars) }));
}

export function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// Groups strings so each request stays under maxChars (keeps the reply under max_tokens).
export function chunkByChars(texts, maxChars, maxItems) {
  const out = [];
  let cur = [];
  let size = 0;
  for (const t of texts) {
    if (cur.length && (size + t.length > maxChars || cur.length >= maxItems)) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(t);
    size += t.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

// v3: chunk size changed (v2 was 100 lines), so old indices would map to the wrong lines.
export const ytChunkKey = (videoId, lang, index) => `yt3:${videoId}:${lang}:${index}`;

// True when the model handed the text back unchanged: half or more of the lines with 2+ words are identical.
export function isEcho(texts, items) {
  const pairs = texts.map((t, i) => [t.trim(), String(items[i] ?? '').trim()]).filter(([t]) => t.split(/\s+/).length >= 2);
  return pairs.length > 0 && pairs.filter(([t, o]) => t === o).length * 2 >= pairs.length;
}
export const articleKey = (url, lang, hash) => `art:${lang}:${hash}:${url}`;
export const canonicalVideoUrl = (id) => (typeof id === 'string' && /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null);

export const costUsd = (usage) => (Number(usage?.input_tokens) || 0) * PRICE.inPerTok + (Number(usage?.output_tokens) || 0) * PRICE.outPerTok;

export function today(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const budgetAllows = (spend, dailyUsd, now = Date.now()) => spend?.day !== today(now) || (Number(spend.usd) || 0) < dailyUsd;

export const addSpend = (spend, usd, now = Date.now()) => ({
  day: today(now),
  usd: (spend?.day === today(now) ? Number(spend.usd) || 0 : 0) + usd,
});

export const numbered = (texts) => Object.fromEntries(texts.map((t, i) => [i + 1, t]));

// A reply as `count` translations (tolerates ``` fences). Numbered object {"1": ...}: a missing
// number is null for that line, but under 90% present loses the chunk. Plain array: exact length only.
export function parseTranslations(text, count) {
  const raw = String(text || '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '');
  const m = /\{[\s\S]*\}|\[[\s\S]*\]/.exec(raw);
  if (!m) return null;
  let data;
  try {
    data = JSON.parse(m[0]);
  } catch {
    return null;
  }
  if (Array.isArray(data)) return data.length === count && data.every((x) => typeof x === 'string') ? data : null;
  if (!data || typeof data !== 'object') return null;
  const out = Array.from({ length: count }, (_, i) => (typeof data[i + 1] === 'string' ? data[i + 1] : null));
  return out.filter((x) => x !== null).length >= Math.ceil(count * 0.9) ? out : null;
}

// parts: [{ text } | { tag: n, text }] → "a <1>b</1> c"
export const serializeInline = (parts) => parts.map((p) => (p.tag ? `<${p.tag}>${p.text}</${p.tag}>` : p.text)).join('');

// Inverse of serializeInline. null unless every tag 1..tagCount appears exactly once, closed, not nested.
export function parseMarked(text, tagCount) {
  const out = [];
  const seen = new Set();
  const re = /<(\/?)(\d+)>/g;
  let open = null;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    const n = Number(m[2]);
    const piece = text.slice(last, m.index);
    last = re.lastIndex;
    if (!m[1]) {
      if (open !== null || n < 1 || n > tagCount || seen.has(n)) return null;
      if (piece) out.push({ text: piece });
      open = n;
    } else {
      if (open !== n) return null;
      out.push({ tag: n, text: piece });
      seen.add(n);
      open = null;
    }
  }
  if (open !== null || seen.size !== tagCount) return null;
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

// LRU over cache keys: index = { [key]: lastUsed }.
export function touchIndex(index, key, now, max) {
  const next = { ...index, [key]: now };
  const keys = Object.keys(next).sort((a, b) => next[a] - next[b]);
  const evict = keys.slice(0, Math.max(0, keys.length - max)).filter((k) => k !== key);
  for (const k of evict) delete next[k];
  return { index: next, evict };
}
