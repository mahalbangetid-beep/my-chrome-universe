// Runs in YouTube's MAIN world at document_start (registered by translate/background.js while the
// module and YouTube subtitles are on). Direct caption-track fetches come back empty, so we catch the
// player's own /api/timedtext reply (proven in the 2026-11-04 spike) and hand the lines to
// yt-content.js with window.postMessage. Never sees the API key.
(() => {
  if (window.__trYt) return;
  window.__trYt = true;

  // copy of store.js pickTrack/isMusic/parseJson3 — keep in step
  const base = (lang) => String(lang || '').slice(0, 2).toLowerCase();
  function pickTrack(tracks, targetLang) {
    if (!Array.isArray(tracks) || !tracks.length) return null;
    const asr = tracks.find((t) => t.kind === 'asr');
    const original = (asr || tracks[0]).languageCode;
    if (base(original) === base(targetLang)) return null;
    return tracks.find((t) => t.kind !== 'asr' && t.languageCode === original) || asr || tracks[0];
  }
  const isMusic = (resp) => resp?.microformat?.playerMicroformatRenderer?.category === 'Music';
  function parseJson3(text) {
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

  const post = (data) => window.postMessage(data, location.origin);
  let want = null; // { videoId, lang, title, ccWasOn, player, timer }

  function onCaption(url, text) {
    if (!want) return;
    let params;
    try {
      params = new URL(url, location.href).searchParams;
    } catch {
      return;
    }
    if (params.get('tlang') || params.get('lang') !== want.lang || (params.get('v') && params.get('v') !== want.videoId)) return;
    const lines = parseJson3(text);
    if (!lines.length) return;
    const { videoId, lang, title, ccWasOn, player, timer } = want;
    want = null;
    clearTimeout(timer);
    post({ type: 'tr:yt-lines', videoId, lang, title, lines });
    if (!ccWasOn) {
      try { player.setOption('captions', 'track', {}); } catch {}
    }
  }

  const isCaption = (url) => typeof url === 'string' && url.includes('/api/timedtext');
  const origFetch = window.fetch;
  window.fetch = async function (input) {
    const res = await origFetch.apply(this, arguments);
    const url = typeof input === 'string' ? input : input?.url;
    if (isCaption(url) && want) res.clone().text().then((t) => onCaption(url, t), () => {});
    return res;
  };
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    if (isCaption(String(url))) this.addEventListener('load', () => onCaption(String(url), this.responseText));
    return origOpen.apply(this, arguments);
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // yt-content.js writes the target language onto <html> after reading the settings.
  async function targetLang() {
    for (let i = 0; i < 30 && !document.documentElement.dataset.trLang; i++) await sleep(100);
    return document.documentElement.dataset.trLang || 'en'; // yt-content.js always sets it first (from the stored or browser language)
  }

  async function run() {
    if (want) clearTimeout(want.timer);
    want = null;
    const player = document.getElementById('movie_player');
    const resp = player?.getPlayerResponse?.();
    const videoId = resp?.videoDetails?.videoId;
    if (!videoId) return;
    if (isMusic(resp)) return post({ type: 'tr:yt-skip', videoId, reason: 'music' });
    const tracks = resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    const track = pickTrack(tracks, await targetLang());
    if (!track) return post({ type: 'tr:yt-skip', videoId, reason: tracks.length ? 'same-lang' : 'none' });
    let ccWasOn = false;
    try { ccWasOn = !!player.getOption?.('captions', 'track')?.languageCode; } catch {}
    want = {
      videoId, lang: track.languageCode, title: resp.videoDetails.title || '', ccWasOn, player,
      timer: setTimeout(() => {
        if (want?.videoId === videoId) {
          want = null;
          post({ type: 'tr:yt-skip', videoId, reason: 'none' });
        }
      }, 10000),
    };
    // Asks the player to load the track, so it makes the request we catch.
    try {
      player.loadModule?.('captions');
      player.setOption?.('captions', 'track', { languageCode: track.languageCode });
    } catch {}
  }

  // YouTube is a single-page app: one run per video.
  document.addEventListener('yt-navigate-finish', () => {
    if (location.pathname === '/watch') setTimeout(run, 1000);
    else if (want) {
      clearTimeout(want.timer);
      want = null;
    }
  });
})();
