// Right-click unlock: pure rules shared by the service worker, the extension pages and the self-check.

export const SETTINGS_KEY = 'un:settings';

// Web apps whose own right-click menu, copy or selection handling would break (owner can edit the list).
export const DEFAULT_OFF = [
  'docs.google.com', 'drive.google.com', 'mail.google.com', 'figma.com', 'canva.com', 'notion.so', 'miro.com',
  'office.com', 'live.com', 'sharepoint.com', 'photopea.com', 'excalidraw.com', 'vscode.dev', 'github.dev',
  'codesandbox.io', 'stackblitz.com', 'replit.com', 'discord.com', 'web.whatsapp.com', 'web.telegram.org',
  'app.slack.com', 'youtube.com',
];

const HOST_RE = /^(?=.{1,253}$)(([a-z0-9-]+\.)+[a-z0-9-]+|localhost)$/; // single label: only localhost, never a bare TLD
const host = (h) => String(h || '').trim().toLowerCase();

export function cleanSettings(raw) {
  const list = Array.isArray(raw?.offSites) ? raw.offSites : DEFAULT_OFF;
  return { offSites: [...new Set(list.filter((h) => typeof h === 'string').map(host).filter((h) => HOST_RE.test(h)))].slice(0, 500) };
}

export const excludeMatches = (sites) => sites.flatMap((h) => [`*://${h}/*`, `*://*.${h}/*`]);

export const isOff = (sites, hostname) => {
  const h = host(hostname);
  return sites.some((s) => h === s || h.endsWith(`.${s}`));
};

export function toggleSite(sites, hostname) {
  const h = host(hostname);
  return sites.includes(h) ? sites.filter((s) => s !== h) : [...sites, h];
}
