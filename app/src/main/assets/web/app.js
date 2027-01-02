'use strict';

const LIVE_SPORTS_URL = 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u';
const MAIN_URL = 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u';
const MOVIES_URL = 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u';
const TMDB_KEY = '88649105198c3eecb4d2d6091d7ce972';
const TMDB_IMG = 'https://image.tmdb.org/t/p/w500';
const DEFAULT_MOVIE_POSTER = 'https://cdn-icons-png.flaticon.com/512/3163/3163478.png';
const DEFAULT_CHANNEL_LOGO = 'https://cdn-icons-png.flaticon.com/512/2534/2534402.png';
const PROXY_URL = 'https://white-meadow-5b0f.sksuruj345.workers.dev';
const PRIMARY_WEB_URL = 'https://admshub.github.io/IPTV';
const GITHUB_PAGES_URL = 'https://admshub.github.io/IPTV';
const FIREBASE_WEB_URL = 'https://livefyiptv.web.app';
const FIREBASE_APP_URL = 'https://livefyiptv.firebaseapp.com';
const APP_URL = (() => {
  if (typeof location === 'undefined') return `${PRIMARY_WEB_URL}/WEB`;
  const host = (location.hostname || '').toLowerCase();
  if (host === 'livefyiptv.web.app') return `${FIREBASE_WEB_URL}/WEB`;
  if (host === 'livefyiptv.firebaseapp.com') return `${FIREBASE_APP_URL}/WEB`;
  return `${PRIMARY_WEB_URL}/WEB`;
})();
const ITEMS_PER_PAGE = 24;
const ADMXTV_APP_VERSION = '1.1.02';
const SEARCH_HISTORY_KEY = 'sf_search_history';
const STREAM_POLL_INTERVAL_MS = 60000;
const STREAM_STATUS_JSON_REFRESH_MS = 60000;
const STREAM_POLL_COOLDOWN_MS = 50000;
const USER_GEMINI_KEY_STORAGE = 'sf_user_gemini_key';
const BYOK_PROMPT_DISMISSED_KEY = 'sf_byok_prompt_dismissed';
const AI_KNOWLEDGE_CACHE_KEY = 'sf_ai_knowledge_cache_v1';
const AI_LEARNED_LOCAL_KEY = 'sf_ai_learned_queries_v1';
const CUSTOM_XMLTV_URLS_KEY = 'admxtv_custom_xmltv_urls';
const SHOW_REMINDERS_KEY = 'admxtv_show_reminders';
const CHANNEL_NOTIFICATIONS_KEY = 'admxtv_channel_notifications_v1';
const EPG_PAST_WINDOW_MS = 2 * 60 * 60 * 1000;
const EPG_FUTURE_WINDOW_MS = 24 * 60 * 60 * 1000;
const EPG_REMINDER_LEAD_MS = 5 * 60 * 1000;
const DEFAULT_PUBLIC_EPG_SOURCES = [
  { id: 'pub_in1', label: 'South Asia & India Public EPG', url: 'https://epgshare01.online/epgshare01/epg_ripper_IN1.xml.gz', origin: 'PUBLIC_EPG' },
  { id: 'pub_pk1', label: 'Regional Sports & PK Public EPG', url: 'https://epgshare01.online/epgshare01/epg_ripper_PK1.xml.gz', origin: 'PUBLIC_EPG' },
  { id: 'pub_us_sports', label: 'US Sports Public EPG', url: 'https://epgshare01.online/epgshare01/epg_ripper_US_SPORTS1.xml.gz', origin: 'PUBLIC_EPG' },
  { id: 'pub_uk1', label: 'UK & Global Sports Public EPG', url: 'https://epgshare01.online/epgshare01/epg_ripper_UK1.xml.gz', origin: 'PUBLIC_EPG' },
];

let globalAiKnowledge = (() => {
  try {
    const cached = JSON.parse(localStorage.getItem(AI_KNOWLEDGE_CACHE_KEY) || 'null');
    if (cached && typeof cached === 'object') return cached;
  } catch (_) {}
  return { synonyms: {}, groupKeywords: {}, learnedQueries: {}, generatedAt: '' };
})();
let localLearnedAiQueries = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(AI_LEARNED_LOCAL_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
})();
let pendingAiFindQuery = null;

let tmdbCache = JSON.parse(localStorage.getItem('sf_tmdb') || '{}');
let favorites = JSON.parse(localStorage.getItem('sf_fav') || '[]');
let recentlyWatched = JSON.parse(localStorage.getItem('sf_recent') || '[]');
let searchHistory = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : [];
  } catch (_) {
    return [];
  }
})();
let continueWatching = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem('sf_continue_watching') || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
})();
let cloudFavoriteChannels = [];
let customPlaylists = JSON.parse(localStorage.getItem('sf_playlists') || '[]');
let playbackPositions = JSON.parse(localStorage.getItem('sf_positions') || '{}');
let streamStatusMap = {};
let currentPageItems = [];
let streamPollTimer = null;
let streamSnapshotPollTimer = null;
let streamPollDebounceTimer = null;
let streamLifecycleBound = false;
let isPollingStreams = false;
let lastStreamPollAt = 0;
let viewAllExpanded = false;

let discoveredPlaylistEpgUrls = [];
let customXmltvUrls = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_XMLTV_URLS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim())) : [];
  } catch (_) {
    return [];
  }
})();
let showReminders = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHOW_REMINDERS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((r) => r && r.id && r.endTimeMs) : [];
  } catch (_) {
    return [];
  }
})();
let channelNotificationSubs = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHANNEL_NOTIFICATIONS_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
})();
let epgSources = [];
let epgProgramsByChannelKey = new Map();
let activeInAppReminder = null;
let epgTimelineOpen = false;
let epgFilterMode = 'matched';
let epgSearchQuery = '';
let epgSourcesDrawerOpen = false;
let epgDetailContext = null;
let epgLoading = false;
let epgLastUpdatedMs = 0;
let epgClockTimer = null;
let epgReminderTimer = null;

const FIREBASE_BASE_CONFIG = {
  authDomain: 'livefyiptv.firebaseapp.com',
  projectId: 'gen-lang-client-0569752142',
  storageBucket: 'gen-lang-client-0569752142.firebasestorage.app',
  messagingSenderId: '393236362373',
  appId: '1:393236362373:web:bd930b5b9c1ff63bf725ec',
};
const FIRESTORE_DATABASE_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
let resolvedFirebaseConfigPromise = null;
let firebaseConfigDiagnosis = '';

function isValidFirebaseApiKey(key) {
  return /^AIza[0-9A-Za-z_-]{20,}$/.test(String(key || '').trim());
}

function describeInvalidApiKey(rawKey) {
  const key = String(rawKey || '').trim();
  if (!key) return '';
  if (key.startsWith('GOCSPX-')) {
    return 'Invalid FIREBASE_WEB_API_KEY: OAuth Client Secret (GOCSPX-...) was configured instead of Firebase Web API Key (AIza...).';
  }
  return 'Invalid FIREBASE_WEB_API_KEY: expected a Firebase Web API Key starting with "AIza...".';
}

function resolveFirebaseWebConfig() {
  if (resolvedFirebaseConfigPromise) return resolvedFirebaseConfigPromise;
  resolvedFirebaseConfigPromise = (async () => {
    firebaseConfigDiagnosis = '';
    const injected = typeof window !== 'undefined' ? window.__ADMXTV_FIREBASE_CONFIG__ : null;
    if (injected && isValidFirebaseApiKey(injected.apiKey)) {
      return {
        ...FIREBASE_BASE_CONFIG,
        ...injected,
        apiKey: String(injected.apiKey).trim(),
        authDomain: 'livefyiptv.firebaseapp.com',
      };
    } else if (injected && injected.apiKey) {
      firebaseConfigDiagnosis = describeInvalidApiKey(injected.apiKey);
    }

    const candidates = [`${getRootPrefix()}firebase-config.json`];
    const host = typeof location !== 'undefined' ? (location.hostname || '').toLowerCase() : '';
    if (host.endsWith('.web.app') || host.endsWith('.firebaseapp.com')) {
      candidates.unshift('/__/firebase/init.json');
    } else {
      candidates.push('https://ipxtv.xup.workers.dev/web-config');
      candidates.push('https://admshub.github.io/IPTV/firebase-config.json');
      candidates.push('https://gen-lang-client-0569752142.web.app/__/firebase/init.json');
      candidates.push('https://livefyiptv.web.app/__/firebase/init.json');
    }

    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        const json = await res.json();
        const rawKey = json && typeof json.apiKey === 'string' ? json.apiKey.trim() : '';
        if (isValidFirebaseApiKey(rawKey)) {
          firebaseConfigDiagnosis = '';
          return { ...FIREBASE_BASE_CONFIG, ...json, apiKey: rawKey, authDomain: 'livefyiptv.firebaseapp.com' };
        }
        if (rawKey && !firebaseConfigDiagnosis) {
          firebaseConfigDiagnosis = describeInvalidApiKey(rawKey);
        }
      } catch (_) {}
    }
    if (!firebaseConfigDiagnosis) {
      firebaseConfigDiagnosis = 'Firebase Web API Key (AIza...) is not configured on this host.';
    }
    return null;
  })();
  return resolvedFirebaseConfigPromise;
}
const FIREBASE_GOOGLE_OAUTH_SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

let fbSdk = null;
let fbAuth = null;
let fbDb = null;
let fbProvider = null;
let fbUser = null;
let fbFavoritesUnsub = null;
let fbSyncState = 'signed_out'; // 'signed_out' | 'syncing' | 'synced' | 'error'
let fbSyncError = '';
let isWebSigningIn = false;

let allChannels = [];
let liveChannels = [];
let mainChannels = [];
let movieChannels = [];
let customPlaylistChannels = [];
let displayedChannels = [];

let moviesLoaded = false;
let currentIndex = 0;
let currentCategory = 'live';
let currentPlaylistId = null;
let currentSort = 'default';
let currentPage = 1;
let currentVideoUrl = '';
let isMoviePlaying = false;
let directAttemptFailed = false;
let errorRetryTimer = null;
let loadTimeoutId = null;

let hlsPlayer = null;
let flvPlayer = null;

const video = document.getElementById('video-player');
const channelGrid = document.getElementById('channelGrid');
const playerLoader = document.getElementById('playerLoader');
const playerPoster = document.getElementById('player-poster');
const errorDisplay = document.getElementById('error-display');
const channelOsd = document.getElementById('channelOsd');
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const progressThumb = document.getElementById('progressThumb');
const progressBuffered = document.getElementById('progressBuffered');
const currentTimeEl = document.getElementById('currentTime');
const durationTimeEl = document.getElementById('durationTime');
const nowPlayingName = document.getElementById('nowPlayingName');
const nowPlayingBadge = document.getElementById('nowPlayingBadge');

let activePlayingChannel = null;
let previewedChannel = null;
let isPreviewPinned = false;
let suppressNextCardClick = false;
let previewHlsPlayer = null;
let previewFlvPlayer = null;
let previewVideoUrl = '';
let previewDirectFailed = false;
let previewStartTimer = null;
let previewHoverClearTimer = null;
let isPointerInsidePreviewCard = false;
let isPreviewMuted = true;
let previewVideoReady = false;

let activeChannelStatsKey = null;
let activeChannelStatsPlatformField = null;
let fbChannelStatsUnsub = null;
let channelStatsTransitionChain = Promise.resolve();
let isViewerStatsPopoverOpen = false;
let currentChannelStatsData = null;

// Online / Offline telemetry
window.addEventListener('online', () => {
  document.getElementById('networkStatus').classList.remove('show');
  showToast('Connection restored');
});
window.addEventListener('offline', () => {
  document.getElementById('networkStatus').classList.add('show');
});

function isRealMoviePoster(url) {
  return Boolean(url && url !== DEFAULT_MOVIE_POSTER && !url.includes('3163478.png'));
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(sec) {
  if (!sec || Number.isNaN(sec)) return '00:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const ADMXTV_META_CACHE = 'admxtv-meta-v1';
const LAST_CHANNEL_CACHE_PATH = '__admxtv_meta__/last-channel.json';
let lastMetaPositionSyncSec = -1;

function getLastChannelMetaRequestUrl() {
  if (typeof window === 'undefined') return LAST_CHANNEL_CACHE_PATH;
  return new URL(LAST_CHANNEL_CACHE_PATH, new URL('./', window.location.href)).href;
}

function buildLastChannelMetaPayload(ch, overrides = {}) {
  const posObj = playbackPositions && ch && ch.url ? playbackPositions[ch.url] : null;
  const streamUrl = String(ch.url || '');
  const cleanUrl = streamUrl.split('?')[0].toLowerCase();
  const streamType = cleanUrl.endsWith('.flv')
    ? 'flv'
    : (cleanUrl.endsWith('.mp4') || cleanUrl.endsWith('.mkv') || cleanUrl.endsWith('.webm'))
      ? 'progressive'
      : 'hls';
  return {
    name: ch.name || 'Unknown Channel',
    url: streamUrl,
    logo: ch.logo || (ch.isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO),
    group: ch.group || 'General',
    isLive: Boolean(ch.isLive),
    isMovie: Boolean(ch.isMovie),
    streamType,
    category: currentCategory || 'live',
    playlistId: currentPlaylistId || null,
    position: typeof overrides.position === 'number'
      ? overrides.position
      : (posObj && typeof posObj.position === 'number' ? posObj.position : 0),
    duration: typeof overrides.duration === 'number'
      ? overrides.duration
      : (posObj && typeof posObj.duration === 'number' ? posObj.duration : 0),
    updatedAt: Date.now(),
  };
}

async function saveLastChannelMetadataToCache(ch, overrides = {}) {
  if (!ch || !ch.url) return;
  const payload = buildLastChannelMetaPayload(ch, overrides);

  if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller) {
    try {
      navigator.serviceWorker.controller.postMessage({
        type: 'CACHE_LAST_CHANNEL_META',
        payload,
      });
    } catch (_) {}
  }

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(ADMXTV_META_CACHE);
      const req = new Request(getLastChannelMetaRequestUrl());
      const res = new Response(JSON.stringify(payload), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
      await cache.put(req, res);
    } catch (_) {}
  }
}

async function loadLastChannelMetadataFromCache() {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(ADMXTV_META_CACHE);
      const match = await cache.match(getLastChannelMetaRequestUrl());
      if (match) {
        const data = await match.json();
        if (data && data.url) return data;
      }
    } catch (_) {}
  }

  if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller) {
    try {
      return await new Promise((resolve) => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => resolve(null), 500);
        channel.port1.onmessage = (ev) => {
          clearTimeout(timer);
          resolve(ev && ev.data && ev.data.payload ? ev.data.payload : null);
        };
        navigator.serviceWorker.controller.postMessage({ type: 'GET_LAST_CHANNEL_META' }, [channel.port2]);
      });
    } catch (_) {}
  }
  return null;
}

function getRootPrefix() {
  if (typeof document === 'undefined') return './';
  const depthMeta = document.querySelector('meta[name="admxtv-depth"]');
  const depth = depthMeta ? Number(depthMeta.getAttribute('content') || 0) : 0;
  return depth > 0 ? '../'.repeat(depth) : './';
}

function registerADMxTVServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (window.AndroidADMxTV) return;
  if (!/^https?:$/i.test(location.protocol)) return;
  if (/appassets\.androidplatform\.net/i.test(location.hostname || '')) return;

  const rootPrefix = getRootPrefix();
  const swPath = `${rootPrefix}sw.js`;
  let lastUpdateCheck = Date.now();

  const registerNow = () => {
    navigator.serviceWorker.register(swPath, {
      scope: rootPrefix,
      updateViaCache: 'none',
    })
      .then((reg) => {
        if (!reg) return;
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              worker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
        reg.update().catch(() => {});

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && Date.now() - lastUpdateCheck > 60000) {
            lastUpdateCheck = Date.now();
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {});
  };

  if (document.readyState === 'complete') {
    registerNow();
  } else {
    window.addEventListener('load', registerNow, { once: true });
  }
}

function sortMoviesList(list) {
  list.sort((a, b) => {
    const aHas = isRealMoviePoster(a.logo) && Boolean(a.hasLogo);
    const bHas = isRealMoviePoster(b.logo) && Boolean(b.hasLogo);
    if (aHas && !bHas) return -1;
    if (!aHas && bHas) return 1;
    const ya = parseInt(a.tmdbYear, 10) || 0;
    const yb = parseInt(b.tmdbYear, 10) || 0;
    if (ya !== yb) return yb - ya;
    return a.name.localeCompare(b.name);
  });
}

function registerDiscoveredPlaylistEpgUrl(rawAttr) {
  if (!rawAttr) return;
  String(rawAttr)
    .split(',')
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .forEach((u) => {
      if (!discoveredPlaylistEpgUrls.includes(u)) {
        discoveredPlaylistEpgUrls.push(u);
      }
    });
}

function parseM3U(text, isLive, isMovie) {
  const channels = [];
  const normalized = text.replace(/#EXTINF:/g, '\n#EXTINF:').replace(/#EXTM3U/g, '\n#EXTM3U');
  const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('#EXTM3U')) {
      const hdr = lines[i];
      const urlTvgMatch = hdr.match(/url-tvg="([^"]*)"/i);
      if (urlTvgMatch && urlTvgMatch[1]) registerDiscoveredPlaylistEpgUrl(urlTvgMatch[1]);
      const xTvgMatch = hdr.match(/x-tvg-url="([^"]*)"/i);
      if (xTvgMatch && xTvgMatch[1]) registerDiscoveredPlaylistEpgUrl(xTvgMatch[1]);
      continue;
    }
    if (!lines[i].startsWith('#EXTINF:')) continue;
    const info = lines[i];
    let rawUrl = '';
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].startsWith('#')) continue;
      if (/^https?:\/\//i.test(lines[j])) {
        rawUrl = lines[j].trim();
        i = j;
        break;
      }
      break;
    }
    if (!rawUrl) continue;

    // Match Android M3uRepository: strip trailing VLC/Kodi pipe headers (e.g. |User-Agent=...)
    const url = rawUrl.includes('|') ? rawUrl.split('|')[0].trim() : rawUrl;
    if (!url) continue;

    let name = 'Unknown Channel';
    const nameMatch = info.match(/,(.+)$/);
    if (nameMatch && nameMatch[1].trim()) name = nameMatch[1].trim();

    if (isMovie && (name === 'Unknown Channel' || /^\d{4}[_-]\d{4}$/.test(name))) {
      let filePart = '';
      try {
        filePart = decodeURIComponent((url.split('/').pop() || '').split('?')[0]);
      } catch (_) {
        filePart = (url.split('/').pop() || '').split('?')[0];
      }
      name = filePart
        .replace(/\.(mp4|mkv|avi|webm)$/i, '')
        .replace(/[-_.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() || 'Movie';
    }

    const logoMatch = info.match(/tvg-logo="([^"]*)"/i);
    let logo = logoMatch ? logoMatch[1].trim() : '';

    const tvgIdMatch = info.match(/tvg-id="([^"]*)"/i);
    const tvgId = tvgIdMatch ? tvgIdMatch[1].trim() : '';
    const tvgNameMatch = info.match(/tvg-name="([^"]*)"/i);
    const tvgName = tvgNameMatch ? tvgNameMatch[1].trim() : '';

    let group = isLive ? 'Sports' : isMovie ? 'Movies' : 'General';
    const groupMatches = info.match(/group-title="([^"]*)"/gi);
    if (groupMatches && groupMatches.length > 0) {
      const last = groupMatches[groupMatches.length - 1].match(/group-title="([^"]*)"/i);
      if (last && last[1] && last[1].trim()) group = last[1].trim();
    }

    const hasRealLogo = isMovie
      ? isRealMoviePoster(logo) && Boolean(logoMatch && logoMatch[1])
      : Boolean(logoMatch && logoMatch[1]);

    if (!logo) logo = isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO;

    channels.push({
      name,
      logo,
      url,
      group,
      tvgId,
      tvgName,
      isLive: Boolean(isLive),
      isMovie: Boolean(isMovie),
      hasLogo: hasRealLogo,
    });
  }
  return channels;
}

async function fetchTextWithProxyFallback(url) {
  try {
    const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (res.ok) return await res.text();
  } catch (_) {}
  if (!PROXY_URL) return '';
  try {
    const proxied = await fetch(`${PROXY_URL}?url=${encodeURIComponent(url)}`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (proxied.ok) return await proxied.text();
  } catch (_) {}
  return '';
}

async function loadPlaylists() {
  const statusEl = document.getElementById('loadingStatus');
  statusEl.innerHTML = '<i class="fas fa-satellite-dish"></i> Syncing channels...';

  try {
    const [liveRes, mainRes] = await Promise.all([
      fetchTextWithProxyFallback(LIVE_SPORTS_URL),
      fetchTextWithProxyFallback(MAIN_URL),
    ]);

    liveChannels = parseM3U(liveRes, true, false);
    mainChannels = parseM3U(mainRes, false, false);
    allChannels = [...liveChannels, ...mainChannels];

    document.getElementById('totalChannelCount').textContent = allChannels.length;
    statusEl.textContent = '';

    renderCustomPlaylists();
    filterChannels('live');
    migrateLegacyRecentToContinueWatching();
    renderContinueWatching();

    if (allChannels.length > 0) {
      const hashIdx = findChannelByHash();
      if (hashIdx >= 0) {
        playChannel(hashIdx, true);
      } else {
        const lastMeta = await loadLastChannelMetadataFromCache();
        const cachedIdx = lastMeta
          ? allChannels.findIndex((c) => c.url === lastMeta.url || c.name === lastMeta.name)
          : -1;
        if (cachedIdx >= 0) {
          playChannel(cachedIdx, false);
        } else {
          playChannel(0, continueWatching.length === 0);
        }
      }
    } else {
      const lastMeta = await loadLastChannelMetadataFromCache();
      if (lastMeta && lastMeta.url) {
        const cachedCh = {
          name: lastMeta.name || 'Last Channel',
          logo: lastMeta.logo || DEFAULT_CHANNEL_LOGO,
          url: lastMeta.url,
          group: lastMeta.group || 'Cached',
          isLive: Boolean(lastMeta.isLive),
          isMovie: Boolean(lastMeta.isMovie),
          hasLogo: Boolean(lastMeta.logo),
        };
        liveChannels = [cachedCh];
        allChannels = [cachedCh];
        filterChannels('live');
        nowPlayingName.textContent = cachedCh.name;
        nowPlayingBadge.textContent = cachedCh.isMovie ? 'MOVIE' : 'LIVE';
        statusEl.textContent = 'Offline • Last channel loaded from cache';
        playChannelFromList(cachedCh, 0, false);
      } else {
        channelGrid.innerHTML = '<div class="no-channels-msg"><i class="fas fa-exclamation-circle"></i> Unable to load playlists. Tap refresh or add a custom M3U playlist.</div>';
      }
    }

    loadEpgForCatalog(false);
    loadMoviesInBackground();
  } catch (_) {
    const lastMeta = await loadLastChannelMetadataFromCache();
    if (lastMeta && lastMeta.url) {
      const cachedCh = {
        name: lastMeta.name || 'Last Channel',
        logo: lastMeta.logo || DEFAULT_CHANNEL_LOGO,
        url: lastMeta.url,
        group: lastMeta.group || 'Cached',
        isLive: Boolean(lastMeta.isLive),
        isMovie: Boolean(lastMeta.isMovie),
        hasLogo: Boolean(lastMeta.logo),
      };
      liveChannels = [cachedCh];
      allChannels = [cachedCh];
      filterChannels('live');
      nowPlayingName.textContent = cachedCh.name;
      nowPlayingBadge.textContent = cachedCh.isMovie ? 'MOVIE' : 'LIVE';
      statusEl.textContent = 'Offline • Last channel loaded from cache';
    } else {
      channelGrid.innerHTML = '<div class="no-channels-msg"><i class="fas fa-exclamation-circle"></i> Failed to load channels. Tap refresh.</div>';
    }
  }
}

async function loadMoviesInBackground() {
  try {
    const moviesRes = await fetchTextWithProxyFallback(MOVIES_URL);
    movieChannels = parseM3U(moviesRes, false, true);
    sortMoviesList(movieChannels);
    moviesLoaded = true;
    migrateLegacyRecentToContinueWatching();
    renderContinueWatching();
    if (moviesLoaded && currentCategory === 'movies' && !currentPlaylistId) {
      refreshCurrentChannelGrid(1);
    }
    if (getSearchQuery()) refreshCurrentChannelGrid(1);
    enrichMoviesWithTMDB();
  } catch (_) {}
}

async function enrichMoviesWithTMDB() {
  let updated = false;
  const maxItems = window.AndroidADMxTV ? 30 : 150;
  for (let i = 0; i < Math.min(movieChannels.length, maxItems); i++) {
    const ch = movieChannels[i];
    const searchName = ch.name
      .replace(/\(\d{4}\)/g, '')
      .replace(/\[.*?\]/g, '')
      .replace(/\d{3,4}p/gi, '')
      .replace(/(HDRip|DVDRip|CAMRip|WEBRip|BluRay|WEBHD|x264|x265|AAC|H\.264|H\.265|mkv|mp4)/gi, '')
      .replace(/[-_.]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const yearMatch = ch.name.match(/\((\d{4})\)/);
    const year = yearMatch ? yearMatch[1] : '';
    if (!searchName || searchName.length < 2) continue;

    const cacheKey = searchName.toLowerCase().slice(0, 32);
    if (tmdbCache[cacheKey]) {
      ch.logo = tmdbCache[cacheKey].poster || ch.logo;
      ch.tmdbYear = tmdbCache[cacheKey].year;
      ch.tmdbRating = tmdbCache[cacheKey].rating;
      ch.hasLogo = isRealMoviePoster(ch.logo);
      continue;
    }

    try {
      const url = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(searchName)}${year ? `&year=${year}` : ''}&language=en-US`;
      const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
      const data = await res.json();
      const result = data.results && data.results.length > 0 ? data.results[0] : null;
      if (result && result.poster_path) {
        ch.logo = `${TMDB_IMG}${result.poster_path}`;
        ch.tmdbYear = (result.release_date || '').slice(0, 4);
        ch.tmdbRating = result.vote_average ? result.vote_average.toFixed(1) : '';
        ch.hasLogo = true;
        tmdbCache[cacheKey] = { poster: ch.logo, year: ch.tmdbYear, rating: ch.tmdbRating };
        updated = true;
      }
    } catch (_) {}

    if (i % 4 === 3) await new Promise((r) => setTimeout(r, 200));
  }

  if (updated) {
    localStorage.setItem('sf_tmdb', JSON.stringify(tmdbCache));
    sortMoviesList(movieChannels);
    renderContinueWatching();
    if (currentCategory === 'movies') filterChannels('movies');
  }
}

async function loadCustomPlaylist(playlist) {
  const statusEl = document.getElementById('loadingStatus');
  statusEl.innerHTML = `<i class="fas fa-download"></i> Loading ${escapeHtml(playlist.name)}...`;

  try {
    const res = await fetchTextWithProxyFallback(playlist.url);
    customPlaylistChannels = parseM3U(res, false, false);
    customPlaylistChannels.forEach((ch) => { ch.playlistId = playlist.id; });
    statusEl.innerHTML = `<i class="fas fa-check-circle" style="color:#16c784"></i> ${customPlaylistChannels.length} channels loaded`;
    setTimeout(() => { statusEl.innerHTML = ''; }, 2200);

    currentPlaylistId = playlist.id;
    currentCategory = null;
    const searchEl = document.getElementById('channelSearch');
    if (searchEl) searchEl.value = '';
    renderChannels(customPlaylistChannels, 1);
    loadEpgForCatalog(false);

    document.querySelectorAll('.category-nav li').forEach((li) => li.classList.remove('active'));
    document.querySelectorAll('.playlist-card').forEach((c) => c.classList.toggle('active', c.dataset.id === playlist.id));
  } catch (_) {
    statusEl.innerHTML = '<i class="fas fa-times-circle" style="color:#ff0000"></i> Failed to load playlist';
  }
}

function updateCategoryCounts() {
  const nodes = document.querySelectorAll('#categoryList .cat-count[data-cat-count]');
  if (!nodes.length) return;
  const savedPlaylistId = currentPlaylistId;
  currentPlaylistId = null;
  try {
    nodes.forEach((badge) => {
      const cat = badge.getAttribute('data-cat-count');
      if (!cat) return;
      const list = getCategoryChannels(cat);
      badge.textContent = String(Array.isArray(list) ? list.length : 0);
    });
  } finally {
    currentPlaylistId = savedPlaylistId;
  }
}

function updateFavoritesCountUi() {
  const countEl = document.getElementById('myFavoritesCount');
  if (countEl) {
    const favCount = (fbUser && fbSyncState === 'synced' && cloudFavoriteChannels.length > 0)
      ? cloudFavoriteChannels.length
      : favorites.length;
    countEl.textContent = String(favCount);
  }
  updateCategoryCounts();
}

function renderCustomPlaylists() {
  const section = document.getElementById('customPlaylistsSection');
  const scroll = document.getElementById('customPlaylistsScroll');
  if (!section || !scroll) return;

  section.style.display = 'block';
  updateFavoritesCountUi();
  scroll.innerHTML = '';
  customPlaylists.forEach((pl) => {
    const card = document.createElement('div');
    card.className = 'playlist-card' + (currentPlaylistId === pl.id ? ' active' : '');
    card.dataset.id = pl.id;
    card.tabIndex = 0;
    card.innerHTML = `
      <button class="playlist-delete" title="Remove Playlist"><i class="fas fa-times"></i></button>
      <div class="playlist-thumb">${pl.image ? `<img src="${escapeHtml(pl.image)}" alt="${escapeHtml(pl.name)}" onerror="this.parentElement.innerHTML='<i class=\\'fas fa-list\\'></i>'">` : '<i class="fas fa-list"></i>'}</div>
      <div class="playlist-name">${escapeHtml(pl.name)}</div>`;
    card.querySelector('.playlist-delete').onclick = (e) => {
      e.stopPropagation();
      deletePlaylist(pl.id);
    };
    card.onclick = () => loadCustomPlaylist(pl);
    card.onkeydown = (e) => { if (e.key === 'Enter') loadCustomPlaylist(pl); };
    scroll.appendChild(card);
  });
}

function deletePlaylist(id) {
  customPlaylists = customPlaylists.filter((p) => p.id !== id);
  localStorage.setItem('sf_playlists', JSON.stringify(customPlaylists));
  if (currentPlaylistId === id) {
    currentPlaylistId = null;
    customPlaylistChannels = [];
    filterChannels('live');
  }
  renderCustomPlaylists();
  showToast('Playlist removed');
}

function findChannelByHash() {
  const hash = decodeURIComponent(location.hash.replace('#', '')).toLowerCase().replace(/[-_]/g, ' ').trim();
  if (!hash) return -1;
  return allChannels.findIndex((c) => c.name.toLowerCase().replace(/[-_]/g, ' ').includes(hash));
}

function dedupeByKey(list, keyFn) {
  const seen = new Set();
  const result = [];
  for (const item of list) {
    const key = keyFn(item);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

function getSearchQuery() {
  const el = document.getElementById('channelSearch');
  return el ? el.value.trim().toLowerCase() : '';
}

function getCategoryChannels(category) {
  if (currentPlaylistId) return customPlaylistChannels;
  if (category === 'live') {
    // Match Android ADMxTVViewModel: Live shows liveChannels + mainChannels together
    return allChannels;
  }
  if (category === 'movies') {
    return movieChannels;
  }
  if (category === 'favorites') {
    const catalog = dedupeByKey(
      [...allChannels, ...movieChannels, ...customPlaylistChannels],
      (ch) => String(ch.name || '').trim().toLowerCase()
    );
    if ((fbUser && fbSyncState === 'synced') || cloudFavoriteChannels.length > 0) {
      if (cloudFavoriteChannels.length > 0) {
        return cloudFavoriteChannels.map((fav) => {
          const match = catalog.find((c) => c.name.toLowerCase() === String(fav.name || '').toLowerCase());
          return match || fav;
        });
      }
    }
    return catalog.filter((ch) => isFavoriteName(ch.name));
  }
  if (category === 'history') {
    const validContinue = continueWatching.filter((item) => item && item.name && item.url);
    if (validContinue.length > 0) {
      return dedupeByKey(
        validContinue.map((entry) => resolveContinueCatalogItem(entry)),
        (ch) => String(ch.url || ch.name || '').trim().toLowerCase()
      );
    }
    const catalog = [...allChannels, ...movieChannels, ...customPlaylistChannels];
    return recentlyWatched
      .map((name) => catalog.find((c) => c.name === name))
      .filter(Boolean);
  }

  const key = String(category || '').trim().toLowerCase();
  return allChannels.filter((ch) => {
    const g = String(ch.group || '').toLowerCase();
    const n = String(ch.name || '').toLowerCase();
    if (g.includes(key)) return true;
    if (key === 'bangla') {
      return (
        n.includes('bangla') ||
        g.includes('bd') ||
        n.includes('somoy') ||
        n.includes('jamuna') ||
        n.includes('channel i')
      );
    }
    return false;
  });
}

function getActiveFilteredList() {
  const q = getSearchQuery();
  const baseList = getCategoryChannels(currentCategory);
  if (!q) return baseList;

  const pool = currentPlaylistId
    ? customPlaylistChannels
    : dedupeByKey(
        [...allChannels, ...movieChannels, ...cloudFavoriteChannels],
        (ch) => `${ch.name}_${ch.url}`
      );
  return pool.filter((ch) => {
    const name = String(ch.name || '').toLowerCase();
    const group = String(ch.group || '').toLowerCase();
    return name.includes(q) || group.includes(q);
  });
}

function refreshCurrentChannelGrid(page = 1) {
  if (!getSearchQuery() && currentCategory === 'movies' && !currentPlaylistId && !moviesLoaded) {
    channelGrid.innerHTML = '<div class="no-channels-msg"><i class="fas fa-spinner fa-spin"></i> Loading movie library...</div>';
    document.getElementById('paginationContainer').classList.remove('show');
    return;
  }
  renderChannels(getActiveFilteredList(), page);
}

function getCurrentChannelList() {
  if (displayedChannels.length > 0) return displayedChannels;
  if (currentPlaylistId) return customPlaylistChannels;
  if (currentCategory === 'movies') return movieChannels;
  return allChannels;
}

function sortChannels(list) {
  if (currentSort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (currentSort === 'name-desc') return [...list].sort((a, b) => b.name.localeCompare(a.name));
  return [...list];
}

function getResumePercent(url) {
  const pos = playbackPositions[url];
  if (!pos || !pos.duration || pos.duration < 60) return 0;
  return Math.min((pos.position / pos.duration) * 100, 95);
}

function getChannelHealthStatus(url) {
  if (!url) return 'checking';
  const rec = streamStatusMap[url];
  if (rec && (rec.status === 'live' || rec.status === 'offline' || rec.status === 'maintenance')) {
    return rec.status;
  }
  return 'checking';
}

function getStreamBadgeMeta(status) {
  if (status === 'offline') return { cls: 'offline', label: 'Offline' };
  if (status === 'maintenance') return { cls: 'maintenance', label: 'Maintenance' };
  if (status === 'live') return { cls: 'live', label: 'Live' };
  return { cls: 'checking', label: 'Checking' };
}

function renderStatusBadgeHtml(status) {
  const meta = getStreamBadgeMeta(status);
  return `<span class="stream-status-badge ${meta.cls}" title="Stream status: ${meta.label}"><span class="ssb-dot"></span>${meta.label}</span>`;
}

function updateStreamHealthSummaryUi() {
  const liveEl = document.getElementById('shsLiveCount');
  const offEl = document.getElementById('shsOfflineCount');
  const maintEl = document.getElementById('shsMaintCount');
  const ageEl = document.getElementById('shsSyncAge');
  const summaryEl = document.getElementById('streamHealthSummary');
  const pollBtn = document.getElementById('pollNowBtn');
  if (!liveEl || !offEl) return;
  const list = currentPageItems.length > 0 ? currentPageItems : displayedChannels;
  let liveCount = 0;
  let offCount = 0;
  let maintCount = 0;
  list.forEach((ch) => {
    const st = getChannelHealthStatus(ch.url);
    if (st === 'live') liveCount += 1;
    else if (st === 'maintenance') maintCount += 1;
    else if (st === 'offline') offCount += 1;
  });
  liveEl.textContent = String(liveCount);
  offEl.textContent = String(offCount);
  if (maintEl) maintEl.textContent = String(maintCount);
  if (ageEl) {
    if (isPollingStreams) {
      ageEl.textContent = 'Checking...';
    } else if (lastStreamPollAt > 0) {
      const elapsedSec = Math.max(0, Math.round((Date.now() - lastStreamPollAt) / 1000));
      ageEl.textContent = elapsedSec < 12 ? 'Just now • 60s' : `Auto 60s`;
      if (summaryEl) {
        summaryEl.title = `Live: ${liveCount} • Offline: ${offCount} • Maintenance: ${maintCount} • Last checked ${elapsedSec}s ago (60s auto-poll)`;
      }
    } else {
      ageEl.textContent = 'Auto 60s';
    }
  }
  if (pollBtn) {
    pollBtn.classList.toggle('is-polling', isPollingStreams);
    pollBtn.disabled = isPollingStreams;
  }
}

function applyStreamStatusBadgesToDom() {
  document.querySelectorAll('#channelGrid .channel-item, #channelGrid .movie-item').forEach((card) => {
    const url = card.dataset.url;
    if (!url) return;
    const status = getChannelHealthStatus(url);
    const meta = getStreamBadgeMeta(status);
    const badge = card.querySelector('.stream-status-badge');
    if (badge) {
      const nextCls = `stream-status-badge ${meta.cls}`;
      if (badge.className !== nextCls) {
        badge.className = nextCls;
        badge.title = `Stream status: ${meta.label}`;
        badge.innerHTML = `<span class="ssb-dot"></span>${meta.label}`;
      }
    }
  });
  document.querySelectorAll('#upNextList .up-next-item').forEach((item) => {
    const url = item.dataset.url;
    if (!url) return;
    const status = getChannelHealthStatus(url);
    const dot = item.querySelector('.up-next-status-dot');
    if (dot) {
      const nextCls = `up-next-status-dot ${status}`;
      if (dot.className !== nextCls) dot.className = nextCls;
    }
  });
  updateStreamHealthSummaryUi();
}

function setChannelHealthStatus(url, status, extra = {}) {
  if (!url) return;
  streamStatusMap[url] = {
    ...(streamStatusMap[url] || {}),
    status,
    checkedAt: Date.now(),
    ...extra,
  };
  applyStreamStatusBadgesToDom();
}

async function loadStreamStatusSnapshot() {
  try {
    const res = await fetch(`${getRootPrefix()}data/stream-status.json`, { cache: 'no-store' });
    if (!res.ok) return;
    const payload = await res.json();
    if (!payload || !payload.channels || typeof payload.channels !== 'object') return;
    const now = Date.now();
    Object.entries(payload.channels).forEach(([url, info]) => {
      if (!url || !info || !info.status) return;
      const existing = streamStatusMap[url];
      const recentlyClientPolled = Boolean(existing && existing.clientPolled && typeof existing.checkedAt === 'number' && (now - existing.checkedAt < 55000));
      if (!recentlyClientPolled) {
        streamStatusMap[url] = {
          status: info.status,
          code: info.code || 0,
          latencyMs: info.latencyMs || 0,
          checkedAt: info.checkedAt || payload.generatedAt || now,
          clientPolled: false,
        };
      }
    });
    applyStreamStatusBadgesToDom();
  } catch (_) {}
}

async function probeSingleVisibleStream(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  const start = Date.now();
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal });
    const latencyMs = Math.max(1, Date.now() - start);
    let status = 'live';
    if (res.status === 429 || (res.status >= 500 && res.status < 600)) status = 'maintenance';
    else if (res.status === 404 || res.status === 410) status = 'offline';
    return { status, code: res.status, latencyMs, clientPolled: true };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return { status: 'offline', code: 0, latencyMs: 3500, clientPolled: true };
    }
    // Cross-origin servers without CORS headers throw TypeError on standard HEAD;
    // verify basic network reachability via no-cors without masking existing CI status.
    const opaqueCtrl = new AbortController();
    const opaqueTimer = setTimeout(() => opaqueCtrl.abort(), 3200);
    try {
      await fetch(url, { method: 'HEAD', mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: opaqueCtrl.signal });
      const latencyMs = Math.max(1, Date.now() - start);
      const existing = streamStatusMap[url];
      if (existing && (existing.status === 'offline' || existing.status === 'maintenance') && !existing.clientPolled) {
        return { ...existing, latencyMs, clientPolled: false };
      }
      return { status: 'live', code: 200, latencyMs, clientPolled: true };
    } catch (_) {
      return { status: 'offline', code: 0, latencyMs: Math.max(1, Date.now() - start), clientPolled: true };
    } finally {
      clearTimeout(opaqueTimer);
    }
  } finally {
    clearTimeout(timer);
  }
}

async function pollVisibleChannelStatuses(force = false) {
  if (isPollingStreams) return;
  if (!force && typeof document !== 'undefined' && document.hidden) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const targets = currentPageItems.slice(0, 24).filter((ch) => ch && ch.url);
  if (targets.length === 0) return;

  isPollingStreams = true;
  updateStreamHealthSummaryUi();
  try {
    const batchSize = 4;
    const now = Date.now();
    for (let i = 0; i < targets.length; i += batchSize) {
      if (!force && typeof document !== 'undefined' && document.hidden) break;
      const batch = targets.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (ch) => {
          const prev = streamStatusMap[ch.url];
          if (!force && prev && prev.clientPolled && typeof prev.checkedAt === 'number' && now - prev.checkedAt < STREAM_POLL_COOLDOWN_MS) {
            return;
          }
          const result = await probeSingleVisibleStream(ch.url);
          streamStatusMap[ch.url] = {
            ...result,
            checkedAt: Date.now(),
          };
        })
      );
      applyStreamStatusBadgesToDom();
    }
    lastStreamPollAt = Date.now();
  } finally {
    isPollingStreams = false;
    updateStreamHealthSummaryUi();
  }
}

function scheduleVisibleStreamPoll(delayMs = 400) {
  clearTimeout(streamPollDebounceTimer);
  streamPollDebounceTimer = setTimeout(() => {
    pollVisibleChannelStatuses(false);
  }, delayMs);
}

function runScheduled60sPollTick() {
  if (typeof document !== 'undefined' && document.hidden) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  loadStreamStatusSnapshot().finally(() => {
    pollVisibleChannelStatuses(false);
  });
}

function startPeriodicStreamPolling() {
  clearInterval(streamPollTimer);
  clearInterval(streamSnapshotPollTimer);
  streamPollTimer = setInterval(runScheduled60sPollTick, STREAM_POLL_INTERVAL_MS);
  if (!streamLifecycleBound && typeof document !== 'undefined') {
    streamLifecycleBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - lastStreamPollAt >= STREAM_POLL_COOLDOWN_MS) {
        runScheduled60sPollTick();
      }
    });
    window.addEventListener('online', () => {
      if (!document.hidden) {
        runScheduled60sPollTick();
      }
    });
  }
}

function renderUpNextQueue() {
  const listEl = document.getElementById('upNextList');
  if (!listEl) return;
  const pool = getCurrentChannelList();
  if (!pool || pool.length === 0) {
    listEl.innerHTML = '<div class="up-next-empty">No upcoming channels in this view</div>';
    return;
  }

  let activeIdx = activePlayingChannel
    ? pool.findIndex((c) => c.url === activePlayingChannel.url)
    : currentIndex;
  if (activeIdx < 0) activeIdx = 0;

  const maxQueue = Math.min(8, pool.length);
  const items = [];
  for (let offset = 0; offset < maxQueue; offset += 1) {
    const idx = (activeIdx + offset) % pool.length;
    items.push({ ch: pool[idx], idx, isCurrent: offset === 0 && Boolean(activePlayingChannel) });
  }

  listEl.innerHTML = '';
  items.forEach(({ ch, idx, isCurrent }) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'up-next-item' + (isCurrent ? ' active' : '');
    row.dataset.url = ch.url;
    const status = getChannelHealthStatus(ch.url);
    const thumbCls = ch.isMovie ? 'up-next-thumb is-movie' : 'up-next-thumb';
    row.innerHTML = `
      <div class="${thumbCls}">
        <img src="${escapeHtml(ch.logo)}" alt="${escapeHtml(ch.name)}" loading="lazy" onerror="this.src='${ch.isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO}'">
      </div>
      <div class="up-next-meta">
        <div class="up-next-name">${escapeHtml(ch.name)}</div>
        <div class="up-next-sub">
          <span class="up-next-status-dot ${status}"></span>
          <span>${escapeHtml(ch.group || (ch.isMovie ? 'Movies' : 'Live TV'))}</span>
        </div>
      </div>
      ${isCurrent ? '<div class="eq-bars" aria-hidden="true"><span></span><span></span><span></span></div>' : ''}`;
    row.onclick = () => playChannelFromList(ch, idx);
    listEl.appendChild(row);
  });
}

function renderChannels(list, page = 1) {
  const sortedList = sortChannels(list);
  displayedChannels = sortedList;
  const inlineHostEl = document.getElementById('inlineCardPreviewHost');
  const inlineStagingEl = document.getElementById('inlinePreviewStaging');
  if (inlineHostEl && inlineStagingEl && inlineHostEl.parentElement !== inlineStagingEl) {
    inlineStagingEl.appendChild(inlineHostEl);
  }
  channelGrid.innerHTML = '';

  const isMovies = currentCategory === 'movies' && !currentPlaylistId && !getSearchQuery();
  channelGrid.classList.toggle('movie-grid', isMovies);
  const paginationEl = document.getElementById('paginationContainer');
  const countEl = document.getElementById('totalChannelCount');
  if (countEl) countEl.textContent = sortedList.length;
  updateCategoryCounts();

  if (sortedList.length === 0) {
    currentPageItems = [];
    const emptyMsg = currentCategory === 'history' && !getSearchQuery()
      ? '<div class="no-channels-msg"><i class="fas fa-history"></i> No watch history yet. Play any channel or movie to see it here.</div>'
      : '<div class="no-channels-msg"><i class="fas fa-inbox"></i> No channels match this view</div>';
    channelGrid.innerHTML = emptyMsg;
    paginationEl.classList.remove('show');
    updateStreamHealthSummaryUi();
    renderUpNextQueue();
    return;
  }

  const effectivePerPage = viewAllExpanded ? Math.min(72, Math.max(ITEMS_PER_PAGE, sortedList.length)) : ITEMS_PER_PAGE;
  let itemsToShow = sortedList;
  let totalPages = 1;
  currentPage = 1;

  if (sortedList.length > effectivePerPage) {
    totalPages = Math.ceil(sortedList.length / effectivePerPage);
    currentPage = Math.min(Math.max(1, page), totalPages);
    itemsToShow = sortedList.slice((currentPage - 1) * effectivePerPage, currentPage * effectivePerPage);
    paginationEl.classList.add('show');
    document.getElementById('pageInfo').textContent = `${currentPage}/${totalPages}`;
    document.getElementById('prevPageBtn').disabled = currentPage <= 1;
    document.getElementById('nextPageBtn').disabled = currentPage >= totalPages;
  } else {
    paginationEl.classList.remove('show');
  }

  currentPageItems = itemsToShow;
  const pageOffset = (currentPage - 1) * effectivePerPage;

  itemsToShow.forEach((ch, offsetIdx) => {
    const viewIdx = pageOffset + offsetIdx;
    const isFav = isFavoriteName(ch.name);
    const isActive = Boolean(currentVideoUrl && currentVideoUrl === ch.url);
    const isPreviewed = Boolean(previewedChannel && previewedChannel.url === ch.url);
    const safeName = escapeHtml(ch.name);
    const safeGroup = escapeHtml(ch.group || (ch.isMovie ? 'Movies' : ch.isLive ? 'Sports' : 'General'));
    const statusHtml = renderStatusBadgeHtml(getChannelHealthStatus(ch.url));

    const card = document.createElement('div');
    card.tabIndex = 0;
    card.dataset.realIdx = viewIdx;
    card.dataset.url = ch.url;

    if (isMovies || ch.isMovie) {
      const resumePct = getResumePercent(ch.url);
      card.className = 'movie-item' + (isActive ? ' active-channel' : '') + (isPreviewed ? ' preview-highlight' : '');
      const ratingHtml = ch.tmdbRating
        ? `<span style="position:absolute;top:6px;left:36px;background:rgba(5,8,22,.82);color:#fbbf24;font-size:9px;font-weight:700;padding:2px 6px;border-radius:5px;z-index:4"><i class="fas fa-star" style="font-size:8px"></i> ${escapeHtml(ch.tmdbRating)}</span>`
        : '';
      const yearHtml = ch.tmdbYear ? `<span style="font-size:9px;color:#cbd5e1;display:block;margin-top:2px">${escapeHtml(ch.tmdbYear)}</span>` : '';
      card.innerHTML = `
        <button class="movie-fav-btn ${isFav ? 'active' : ''}" data-name="${safeName}" aria-label="Favorite ${safeName}"><i class="fas fa-heart"></i></button>
        <span class="movie-number">#${viewIdx + 1}</span>
        ${ratingHtml}
        ${statusHtml}
        <img class="movie-poster" src="${escapeHtml(ch.logo)}" alt="${safeName}" loading="lazy" onerror="this.src='${DEFAULT_MOVIE_POSTER}'">
        <div class="movie-overlay"><div class="movie-title">${safeName}${yearHtml}</div></div>
        <div class="movie-play-icon"><i class="fas fa-play"></i></div>
        ${resumePct > 0 ? `<div class="movie-resume"><div class="movie-resume-fill" style="width:${resumePct}%"></div></div>` : ''}`;
      card.onclick = (e) => {
        if (suppressNextCardClick) {
          suppressNextCardClick = false;
          return;
        }
        if (e.target.closest('.movie-fav-btn')) { toggleFavorite(ch.name); return; }
        const q = getSearchQuery();
        if (q) saveSearchHistoryTerm(q);
        playChannelFromList(ch, viewIdx);
      };
    } else {
      const epgNow = getCurrentProgramForChannel(ch);
      const epgPct = epgNow
        ? Math.max(0, Math.min(100, ((Date.now() - epgNow.startTimeMs) / Math.max(1, epgNow.endTimeMs - epgNow.startTimeMs)) * 100))
        : 0;
      const epgHtml = epgNow
        ? `<div class="channel-epg-now" title="${escapeHtml(epgNow.title)}">${escapeHtml(epgNow.title)}</div>
           <div class="channel-epg-progress"><div class="channel-epg-progress-fill" style="width:${epgPct.toFixed(1)}%"></div></div>`
        : '';
      card.className = 'channel-item' + (isActive ? ' active-channel' : '') + (isPreviewed ? ' preview-highlight' : '');
      card.innerHTML = `
        <div class="channel-logo-wrap">
          <span class="channel-number">#${viewIdx + 1}</span>
          ${statusHtml}
          <img src="${escapeHtml(ch.logo)}" alt="${safeName}" loading="lazy" onerror="this.src='${DEFAULT_CHANNEL_LOGO}'">
          <button class="channel-fav-btn ${isFav ? 'active' : ''}" data-name="${safeName}" aria-label="Favorite ${safeName}"><i class="fas fa-heart"></i></button>
        </div>
        <div class="channel-title">${safeName}</div>
        <div class="channel-group">${safeGroup}</div>
        ${epgHtml}`;
      card.onclick = (e) => {
        if (suppressNextCardClick) {
          suppressNextCardClick = false;
          return;
        }
        if (e.target.closest('.channel-fav-btn')) { toggleFavorite(ch.name); return; }
        const q = getSearchQuery();
        if (q) saveSearchHistoryTerm(q);
        playChannelFromList(ch, viewIdx);
      };
    }

    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      clearTimeout(previewHoverClearTimer);
      if (!isPreviewPinned) {
        setSidebarPreview(ch, { pinned: false, immediateVideo: false });
      }
    });
    card.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      if (!isPreviewPinned && previewedChannel && previewedChannel.url === ch.url) {
        clearTimeout(previewHoverClearTimer);
        previewHoverClearTimer = setTimeout(() => {
          if (!isPointerInsidePreviewCard && !isPreviewPinned && previewedChannel && previewedChannel.url === ch.url) {
            clearSidebarPreview();
          }
        }, 400);
      }
    });
    card.addEventListener('focusin', () => {
      clearTimeout(previewHoverClearTimer);
      if (!isPreviewPinned) {
        setSidebarPreview(ch, { pinned: false, immediateVideo: false });
      }
    });

    let holdTimer = null;
    let holdTriggered = false;
    let holdStartX = 0;
    let holdStartY = 0;
    const cancelHold = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };
    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.channel-fav-btn, .movie-fav-btn')) return;
      holdStartX = e.clientX;
      holdStartY = e.clientY;
      holdTriggered = false;
      cancelHold();
      holdTimer = setTimeout(() => {
        holdTimer = null;
        holdTriggered = true;
        suppressNextCardClick = true;
        setSidebarPreview(ch, { pinned: true, immediateVideo: true });
      }, 320);
    });
    card.addEventListener('pointermove', (e) => {
      if (!holdTimer) return;
      if (Math.hypot(e.clientX - holdStartX, e.clientY - holdStartY) > 8) {
        cancelHold();
      }
    });
    card.addEventListener('pointerup', cancelHold);
    card.addEventListener('pointercancel', cancelHold);
    card.addEventListener('contextmenu', (e) => {
      if (holdTriggered || holdTimer) {
        e.preventDefault();
      }
    });

    card.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        playChannelFromList(ch, viewIdx);
      }
    };
    channelGrid.appendChild(card);
  });
  syncInlineCardPreviewMount();
  updateStreamHealthSummaryUi();
  renderUpNextQueue();
  scheduleVisibleStreamPoll(350);
}

function persistContinueWatching() {
  localStorage.setItem('sf_continue_watching', JSON.stringify(continueWatching));
  recentlyWatched = continueWatching.map((item) => item.name);
  localStorage.setItem('sf_recent', JSON.stringify(recentlyWatched));
}

function migrateLegacyRecentToContinueWatching() {
  if (continueWatching.length > 0 || recentlyWatched.length === 0) return;
  const catalog = [...allChannels, ...movieChannels, ...customPlaylistChannels];
  const migrated = [];
  recentlyWatched.forEach((name) => {
    const match = catalog.find((c) => c.name === name);
    if (match) {
      migrated.push({
        name: match.name,
        logo: match.logo || (match.isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO),
        url: match.url,
        group: match.group || (match.isMovie ? 'Movies' : 'Live'),
        isMovie: Boolean(match.isMovie),
        isLive: Boolean(match.isLive),
        playlistId: match.playlistId || null,
        tmdbYear: match.tmdbYear || '',
        tmdbRating: match.tmdbRating || '',
        watchedAt: Date.now(),
      });
    }
  });
  if (migrated.length > 0) {
    continueWatching = migrated.slice(0, 15);
    persistContinueWatching();
  }
}

function resolveContinueCatalogItem(entry) {
  const targetUrl = String(entry.url || '').trim();
  const targetName = String(entry.name || '').trim().toLowerCase();
  const pool = [...allChannels, ...movieChannels, ...customPlaylistChannels];
  return (
    pool.find((c) => targetUrl && c.url === targetUrl) ||
    pool.find((c) => targetName && c.name.toLowerCase() === targetName) ||
    entry
  );
}

function removeFromContinueWatching(url, name) {
  const normName = String(name || '').trim().toLowerCase();
  continueWatching = continueWatching.filter((item) => {
    if (url && item.url) return item.url !== url;
    return String(item.name || '').trim().toLowerCase() !== normName;
  });
  persistContinueWatching();
  renderContinueWatching();
  if (currentCategory === 'history') {
    refreshCurrentChannelGrid(currentPage);
  }
}

function renderContinueWatching() {
  const section = document.getElementById('continueWatchingSection');
  const el = document.getElementById('continueWatchingScroll');
  const countEl = document.getElementById('continueWatchingCount');
  if (!section || !el) return;

  el.innerHTML = '';
  const valid = continueWatching.filter((item) => item && item.name && item.url);
  if (countEl) countEl.textContent = String(valid.length);

  if (valid.length === 0) {
    el.innerHTML = '<div class="continue-empty-state"><i class="fas fa-play-circle"></i> Recently watched channels and movies will appear here.</div>';
    return;
  }

  valid.slice(0, 15).forEach((entry) => {
    const resolved = resolveContinueCatalogItem(entry);
    const isMovie = Boolean(resolved.isMovie || entry.isMovie);
    const logo = resolved.logo || entry.logo || (isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO);
    const url = resolved.url || entry.url;
    const pos = playbackPositions[url];
    const resumePct = isMovie ? Math.round(getResumePercent(url)) : 0;
    const posLabel = (pos && pos.duration > 60)
      ? `${formatTime(pos.position)} / ${formatTime(pos.duration)}`
      : escapeHtml(resolved.group || (isMovie ? 'Movies' : 'Live TV'));
    const isActive = Boolean(currentVideoUrl && currentVideoUrl === url);

    const card = document.createElement('div');
    card.className = 'continue-card' + (isActive ? ' active-channel' : '');
    card.tabIndex = 0;
    card.innerHTML = `
      <div class="continue-thumb ${isMovie ? 'is-movie' : ''}">
        <img src="${escapeHtml(logo)}" alt="${escapeHtml(resolved.name)}" onerror="this.src='${isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO}'">
        <span class="continue-play-badge"><i class="fas fa-play"></i></span>
      </div>
      <div class="continue-meta">
        <div class="continue-name">${escapeHtml(resolved.name)}</div>
        <div class="continue-sub">
          <span class="continue-badge ${isMovie ? 'movie' : 'live'}">${isMovie ? 'MOVIE' : 'LIVE'}</span>
          <span>${posLabel}</span>
        </div>
      </div>
      <button class="continue-remove-btn" type="button" title="Remove from Continue Watching" aria-label="Remove ${escapeHtml(resolved.name)} from Continue Watching"><i class="fas fa-times"></i></button>
      ${resumePct > 0 ? `<div class="continue-progress"><div class="continue-progress-fill" style="width:${resumePct}%"></div></div>` : ''}`;

    const open = (e) => {
      if (e && e.target && e.target.closest('.continue-remove-btn')) {
        e.stopPropagation();
        removeFromContinueWatching(resolved.url || entry.url, resolved.name);
        return;
      }
      if (isMovie) {
        const movieIdx = movieChannels.indexOf(resolved);
        if (movieIdx >= 0) {
          currentPlaylistId = null;
          filterChannels('movies');
          playChannelFromList(resolved, movieIdx);
          return;
        }
      } else {
        const liveIdx = allChannels.indexOf(resolved);
        if (liveIdx >= 0) {
          currentPlaylistId = null;
          filterChannels('live');
          playChannelFromList(resolved, liveIdx);
          return;
        }
        const customIdx = customPlaylistChannels.indexOf(resolved);
        if (customIdx >= 0) {
          playChannelFromList(resolved, customIdx);
          return;
        }
      }
      playChannelFromList(resolved, 0);
    };

    card.onclick = open;
    card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } };
    el.appendChild(card);
  });
}

function renderRecentlyWatched() {
  renderContinueWatching();
}

function isFavoriteName(name) {
  const target = String(name || '').trim().toLowerCase();
  return favorites.some((f) => String(f).trim().toLowerCase() === target);
}

function findChannelMetadataByName(name) {
  const target = String(name || '').trim().toLowerCase();
  return [...allChannels, ...movieChannels, ...customPlaylistChannels, ...cloudFavoriteChannels]
    .find((ch) => String(ch.name || '').trim().toLowerCase() === target) || null;
}

function sha256PureJsHex(asciiStr) {
  const bytes = new TextEncoder().encode(asciiStr);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const l = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(l / 0x100000000), false);
  view.setUint32(paddedLen - 4, l >>> 0, false);

  const w = new Int32Array(64);
  const rotr = (n, x) => (x >>> n) | (x << (32 - n));
  for (let i = 0; i < paddedLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = view.getInt32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3);
      const s1 = rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[j] + w[j]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + temp1) | 0;
      d = c; c = b; b = a; a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(source) {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    try {
      const bytes = new TextEncoder().encode(source);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch (_) {}
  }
  return sha256PureJsHex(source);
}

async function computeFavoriteDocId(channelName) {
  const normalized = String(channelName || '').trim().toLowerCase();
  const hex = (await sha256Hex(normalized)).slice(0, 32);
  return `fav_${hex}`;
}

function updateCloudSyncUi() {
  const headerBtn = document.getElementById('cloudSyncBtn');
  const headerLabel = document.getElementById('cloudSyncLabel');
  const settingsLabel = document.getElementById('settingsCloudAccountLabel');
  const settingsBadge = document.getElementById('settingsCloudBadge');
  const banner = document.getElementById('favoritesSyncBanner');

  if (headerBtn && headerLabel) {
    headerBtn.classList.toggle('synced', fbSyncState === 'synced' || fbSyncState === 'syncing');
    const accountLabel = fbUser
      ? (fbUser.email || fbUser.displayName || (String(fbUser.uid || '').startsWith('tg_') ? 'Telegram User' : 'ADMxTV User'))
      : '';
    headerLabel.textContent = fbUser ? 'Synced' : 'Sign In';
    headerBtn.title = fbUser
      ? `Synced as ${accountLabel} (Click to Sign Out)`
      : 'Sign in with Google, Email, or Telegram to sync Favorites';
  }

  updateFavoritesCountUi();
  if (typeof updateLiveChatAuthUi === 'function') updateLiveChatAuthUi();

  if (settingsLabel && settingsBadge) {
    if (fbUser) {
      const accountLabel = fbUser.email || fbUser.displayName || (String(fbUser.uid || '').startsWith('tg_') ? 'Telegram Account' : 'ADMxTV Account');
      settingsLabel.textContent = `Cloud Sync: ${accountLabel}`;
      settingsBadge.textContent = 'SIGN OUT';
      settingsBadge.classList.add('on');
    } else {
      settingsLabel.textContent = 'Cloud Sync (Google / Email / Telegram)';
      settingsBadge.textContent = 'SIGN IN';
      settingsBadge.classList.remove('on');
    }
  }

  if (!banner) return;
  if (currentCategory !== 'favorites' && !fbUser && fbSyncState !== 'error') {
    banner.style.display = 'none';
    return;
  }

  if (currentCategory === 'favorites' || fbSyncState === 'error') {
    banner.style.display = 'flex';
    banner.className = 'favorites-sync-banner' + (fbSyncState === 'synced' ? ' synced' : fbSyncState === 'error' ? ' error' : '');
    if (fbSyncState === 'synced' && fbUser) {
      const accountLabel = fbUser.email || fbUser.displayName || (String(fbUser.uid || '').startsWith('tg_') ? 'Telegram' : 'ADMxTV');
      banner.innerHTML = `
        <span><i class="fas fa-check-circle" style="color:#16c784;margin-right:6px"></i>Synced across devices (${escapeHtml(accountLabel)})</span>
        <button class="favorites-sync-action" type="button" id="bannerCloudActionBtn">Sign Out</button>`;
      document.getElementById('bannerCloudActionBtn').onclick = () => handleCloudSyncButton();
    } else if (fbSyncState === 'syncing') {
      banner.innerHTML = '<span><i class="fas fa-spinner fa-spin" style="margin-right:6px"></i>Syncing cloud favorites...</span>';
    } else if (fbSyncState === 'error') {
      banner.innerHTML = `
        <span><i class="fas fa-exclamation-triangle" style="margin-right:6px"></i>${escapeHtml(fbSyncError || 'Cloud sync unavailable')}</span>
        <button class="favorites-sync-action" type="button" id="bannerCloudActionBtn">Retry</button>`;
      document.getElementById('bannerCloudActionBtn').onclick = () => handleCloudSyncButton();
    } else {
      banner.innerHTML = `
        <span><i class="fas fa-cloud" style="margin-right:6px;color:#00e5ff"></i>Sign in to sync Favorites even after clearing cache</span>
        <button class="favorites-sync-action" type="button" id="bannerCloudActionBtn">Sign In</button>`;
      document.getElementById('bannerCloudActionBtn').onclick = () => handleCloudSyncButton();
    }
  } else {
    banner.style.display = 'none';
  }
}

async function signInWithGoogleIdToken(idToken) {
  if (!idToken) return false;
  const ready = await ensureFirebaseInitialized();
  if (!ready || !fbSdk || !fbAuth) {
    showToast('Cloud Sync unavailable offline');
    return false;
  }
  const { authMod } = fbSdk;
  try {
    const credential = authMod.GoogleAuthProvider.credential(idToken);
    await authMod.signInWithCredential(fbAuth, credential);
    fbSyncError = '';
    showToast('Signed in! Syncing Favorites...');
    return true;
  } catch (err) {
    const code = err && err.code ? err.code : '';
    fbSyncState = 'error';
    if (code === 'auth/unauthorized-domain') {
      fbSyncError = `Authorize "${location.hostname}" in Firebase Console → Auth → Settings.`;
      showToast('Authorize this domain in Firebase Auth settings');
    } else {
      fbSyncError = err && err.message ? err.message : 'Google Sign-In failed';
      showToast(fbSyncError);
    }
    updateCloudSyncUi();
    return false;
  }
}

window.__admxtvOnNativeIdToken = async (idToken) => {
  isWebSigningIn = false;
  if (idToken) {
    await signInWithGoogleIdToken(idToken);
  }
  updateCloudSyncUi();
};

window.__admxtvOnNativeAuthError = (msg) => {
  isWebSigningIn = false;
  if (msg) {
    fbSyncState = 'error';
    fbSyncError = String(msg);
    showToast(fbSyncError);
  }
  updateCloudSyncUi();
};

function createGoogleAuthProvider(authMod) {
  const provider = new authMod.GoogleAuthProvider();
  FIREBASE_GOOGLE_OAUTH_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

const TELEMETRY_VISITOR_KEY = 'admxtv_telemetry_visitor_v1';
const EMPTY_TELEMETRY_METRICS = {
  totalUsers: 0,
  guestUsers: 0,
  signedInUsers: 0,
  totalDownloads: 0,
  androidDownloads: 0,
  windowsDownloads: 0,
  macosDownloads: 0,
  linuxDownloads: 0,
  iosDownloads: 0,
  webDownloads: 0,
};

function detectRuntimePlatform() {
  if (window.AndroidADMxTV) return 'android';
  const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '').toLowerCase() : '';
  if (window.admxtvUpdater) {
    if (ua.includes('win')) return 'windows';
    if (ua.includes('mac')) return 'macos';
    return 'linux';
  }
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  return 'web';
}

async function incrementTelemetryCounters(deltas) {
  if (!fbDb || !fbSdk) return;
  const { fsMod } = fbSdk;
  const ref = fsMod.doc(fbDb, 'public_metrics', 'live');
  try {
    await fsMod.runTransaction(fbDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        const initDoc = { ...EMPTY_TELEMETRY_METRICS, updatedAt: fsMod.serverTimestamp() };
        Object.keys(deltas).forEach((k) => {
          if (k in EMPTY_TELEMETRY_METRICS) {
            initDoc[k] = Math.min(1, Math.max(0, Number(deltas[k]) || 0));
          }
        });
        tx.set(ref, initDoc);
        return;
      }
      const curr = snap.data() || {};
      const patch = { updatedAt: fsMod.serverTimestamp() };
      Object.keys(deltas).forEach((k) => {
        if (k in EMPTY_TELEMETRY_METRICS) {
          patch[k] = (Number(curr[k]) || 0) + Math.min(1, Math.max(0, Number(deltas[k]) || 0));
        }
      });
      tx.update(ref, patch);
    });
  } catch (_) {}
}

const EMPTY_TRAFFIC_METRICS = {
  pageViews: 0,
  uniqueSessions: 0,
  engagedSessions: 0,
  streamPlays: 0,
  downloads: 0,
  signIns: 0,
  totalEvents: 0,
  pageHome: 0,
  pageWeb: 0,
  pageApps: 0,
  pageVersions: 0,
  pageRoadmap: 0,
  pageStatus: 0,
  pageLegal: 0,
};

const EMPTY_ACTIVITY_BUCKET = {
  totalEvents: 0,
  pageViews: 0,
  streamPlays: 0,
  downloads: 0,
  signIns: 0,
  activeSessions: 0,
};

function getUtcBucketInfo(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hour = String(d.getUTCHours()).padStart(2, '0');
  const min5 = String(Math.floor(d.getUTCMinutes() / 5) * 5).padStart(2, '0');
  return {
    bucketKey: `b_${year}${month}${day}${hour}${min5}`,
    bucketIso: `${year}-${month}-${day}T${hour}:${min5}:00.000Z`,
  };
}

let lastStreamPlayEventKey = '';
let lastStreamPlayEventTs = 0;
let lastWebInteractionTs = 0;
let webTrafficWriteQueue = Promise.resolve();

async function runTrackWebTrafficEvent(eventType, meta = {}) {
  try {
    const ready = await ensureFirebaseInitialized();
    if (!ready || !fbDb || !fbSdk) return false;
    const { fsMod } = fbSdk;
    const bucketInfo = getUtcBucketInfo(new Date());

    if (eventType === 'heartbeat') {
      if (sessionStorage.getItem('admxtv_active_bucket_v1') === bucketInfo.bucketKey) {
        return false;
      }
      const bucketRef = fsMod.doc(fbDb, 'activity_buckets', bucketInfo.bucketKey);
      try {
        await fsMod.runTransaction(fbDb, async (tx) => {
          const snap = await tx.get(bucketRef);
          if (!snap.exists()) {
            tx.set(bucketRef, {
              bucketKey: bucketInfo.bucketKey,
              bucketIso: bucketInfo.bucketIso,
              ...EMPTY_ACTIVITY_BUCKET,
              activeSessions: 1,
              updatedAt: fsMod.serverTimestamp(),
            });
          } else {
            const curr = snap.data() || {};
            tx.update(bucketRef, {
              activeSessions: (Number(curr.activeSessions) || 0) + 1,
              updatedAt: fsMod.serverTimestamp(),
            });
          }
        });
        sessionStorage.setItem('admxtv_active_bucket_v1', bucketInfo.bucketKey);
        return true;
      } catch (_) {
        return false;
      }
    }

    let pvKey = '';
    let signKey = '';
    if (eventType === 'page_view') {
      pvKey = `admxtv_pv_v1_web_${bucketInfo.bucketKey}`;
      if (sessionStorage.getItem(pvKey)) return false;
    } else if (eventType === 'stream_play') {
      const streamKey = String(meta.channelUrl || meta.channelName || 'stream');
      const now = Date.now();
      if (streamKey === lastStreamPlayEventKey && now - lastStreamPlayEventTs < 15000) {
        return false;
      }
      lastStreamPlayEventKey = streamKey;
      lastStreamPlayEventTs = now;
    } else if (eventType === 'interaction') {
      const now = Date.now();
      if (now - lastWebInteractionTs < 25000) {
        return false;
      }
    } else if (eventType === 'sign_in') {
      signKey = `admxtv_signin_ev_v1_${meta.uid || 'user'}_${bucketInfo.bucketKey}`;
      if (!meta.force && sessionStorage.getItem(signKey)) return false;
    }

    const tDelta = { totalEvents: 1 };
    const bDelta = { totalEvents: 1 };

    const needsUniqueSession = !sessionStorage.getItem('admxtv_session_started_v1');
    if (needsUniqueSession) {
      tDelta.uniqueSessions = 1;
    }

    const prevEvents = Number(sessionStorage.getItem('admxtv_session_events_v1') || 0);
    const needsEngaged = (prevEvents >= 1 || eventType === 'stream_play' || eventType === 'interaction' || eventType === 'sign_in' || eventType === 'download')
      && !sessionStorage.getItem('admxtv_session_engaged_v1');
    if (needsEngaged) {
      tDelta.engagedSessions = 1;
    }

    const needsBucketSession = sessionStorage.getItem('admxtv_active_bucket_v1') !== bucketInfo.bucketKey;
    if (needsBucketSession) {
      bDelta.activeSessions = 1;
    }

    if (eventType === 'page_view') {
      tDelta.pageViews = 1;
      tDelta.pageWeb = 1;
      bDelta.pageViews = 1;
    } else if (eventType === 'stream_play') {
      tDelta.streamPlays = 1;
      bDelta.streamPlays = 1;
    } else if (eventType === 'sign_in') {
      tDelta.signIns = 1;
      bDelta.signIns = 1;
    } else if (eventType === 'download') {
      tDelta.downloads = 1;
      bDelta.downloads = 1;
    }

    const trafficRef = fsMod.doc(fbDb, 'traffic_metrics', 'live');
    const bucketRef = fsMod.doc(fbDb, 'activity_buckets', bucketInfo.bucketKey);
    let anyWriteSucceeded = false;

    try {
      await fsMod.runTransaction(fbDb, async (tx) => {
        const snap = await tx.get(trafficRef);
        if (!snap.exists()) {
          const initial = { ...EMPTY_TRAFFIC_METRICS, updatedAt: fsMod.serverTimestamp() };
          Object.keys(tDelta).forEach((k) => {
            if (k in EMPTY_TRAFFIC_METRICS) {
              initial[k] = Math.min(1, Math.max(0, Number(tDelta[k]) || 0));
            }
          });
          tx.set(trafficRef, initial);
        } else {
          const curr = snap.data() || {};
          const patch = { updatedAt: fsMod.serverTimestamp() };
          Object.keys(tDelta).forEach((k) => {
            if (k in EMPTY_TRAFFIC_METRICS) {
              const inc = Math.min(1, Math.max(0, Number(tDelta[k]) || 0));
              if (inc > 0) patch[k] = (Number(curr[k]) || 0) + inc;
            }
          });
          tx.update(trafficRef, patch);
        }
      });
      anyWriteSucceeded = true;
    } catch (_) {}

    try {
      await fsMod.runTransaction(fbDb, async (tx) => {
        const snap = await tx.get(bucketRef);
        if (!snap.exists()) {
          const initial = {
            bucketKey: bucketInfo.bucketKey,
            bucketIso: bucketInfo.bucketIso,
            ...EMPTY_ACTIVITY_BUCKET,
            updatedAt: fsMod.serverTimestamp(),
          };
          Object.keys(bDelta).forEach((k) => {
            if (k in EMPTY_ACTIVITY_BUCKET) {
              initial[k] = Math.min(1, Math.max(0, Number(bDelta[k]) || 0));
            }
          });
          tx.set(bucketRef, initial);
        } else {
          const curr = snap.data() || {};
          const patch = { updatedAt: fsMod.serverTimestamp() };
          Object.keys(bDelta).forEach((k) => {
            if (k in EMPTY_ACTIVITY_BUCKET) {
              const inc = Math.min(1, Math.max(0, Number(bDelta[k]) || 0));
              if (inc > 0) patch[k] = (Number(curr[k]) || 0) + inc;
            }
          });
          tx.update(bucketRef, patch);
        }
      });
      anyWriteSucceeded = true;
    } catch (_) {}

    if (!anyWriteSucceeded) return false;

    if (pvKey) sessionStorage.setItem(pvKey, '1');
    if (signKey) sessionStorage.setItem(signKey, '1');
    if (eventType === 'interaction') lastWebInteractionTs = Date.now();
    if (needsUniqueSession) sessionStorage.setItem('admxtv_session_started_v1', '1');
    sessionStorage.setItem('admxtv_session_events_v1', String(prevEvents + 1));
    if (needsEngaged) sessionStorage.setItem('admxtv_session_engaged_v1', '1');
    if (needsBucketSession) sessionStorage.setItem('admxtv_active_bucket_v1', bucketInfo.bucketKey);

    try {
      const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8).padEnd(6, '0');
      const logId = `ev_${Date.now()}_${rand}`;
      const plat = ['web', 'android', 'windows', 'macos', 'linux', 'ios'].includes(detectRuntimePlatform())
        ? detectRuntimePlatform()
        : 'web';
      const labelMap = {
        page_view: 'WEB Player Opened',
        stream_play: 'Channel Stream Started',
        sign_in: 'Player Sign-In Synced',
        download: 'Player Download Trigger',
        interaction: 'Player UI Interaction',
      };
      const detail = eventType === 'stream_play'
        ? String(meta.channelName || 'Live TV Stream').trim().slice(0, 180)
        : eventType === 'interaction'
          ? String(meta.action || 'Player control').trim().slice(0, 180)
          : (eventType === 'sign_in' ? 'Account authenticated in WEB player' : 'Visited /WEB/ player');
      fsMod.setDoc(fsMod.doc(fbDb, 'live_event_logs', logId), {
        eventType: ['page_view', 'stream_play', 'download', 'sign_in', 'interaction'].includes(eventType) ? eventType : 'interaction',
        route: 'web',
        label: String(labelMap[eventType] || 'WEB Activity').slice(0, 100),
        detail: String(detail || 'WEB player activity').slice(0, 180),
        platform: plat,
        createdAt: fsMod.serverTimestamp(),
      }).catch(() => {});
    } catch (_) {}

    return true;
  } catch (_) {
    return false;
  }
}

function trackWebTrafficEvent(eventType, meta = {}) {
  const next = webTrafficWriteQueue.then(
    () => runTrackWebTrafficEvent(eventType, meta),
    () => runTrackWebTrafficEvent(eventType, meta)
  );
  webTrafficWriteQueue = next.catch(() => false);
  return next;
}

async function syncUserTelemetry(user) {
  if (!fbDb || !fbSdk) return;
  const { fsMod } = fbSdk;
  if (!user) {
    try {
      if (!localStorage.getItem(TELEMETRY_VISITOR_KEY)) {
        localStorage.setItem(TELEMETRY_VISITOR_KEY, String(Date.now()));
        await incrementTelemetryCounters({ totalUsers: 1, guestUsers: 1 });
      }
    } catch (_) {}
    return;
  }

  try {
    const userRef = fsMod.doc(fbDb, 'users', user.uid);
    const platform = detectRuntimePlatform();
    const snap = await fsMod.getDoc(userRef);
    if (!snap.exists()) {
      await fsMod.setDoc(userRef, {
        userId: user.uid,
        platform,
        createdAt: fsMod.serverTimestamp(),
        lastSeenAt: fsMod.serverTimestamp(),
      });
      const alreadyCountedVisitor = Boolean(localStorage.getItem(TELEMETRY_VISITOR_KEY));
      if (!alreadyCountedVisitor) {
        localStorage.setItem(TELEMETRY_VISITOR_KEY, String(Date.now()));
        await incrementTelemetryCounters({ totalUsers: 1, signedInUsers: 1 });
      } else {
        await incrementTelemetryCounters({ signedInUsers: 1 });
      }
      trackWebTrafficEvent('sign_in', { uid: user.uid });
    } else {
      await fsMod.updateDoc(userRef, {
        platform,
        lastSeenAt: fsMod.serverTimestamp(),
      });
      trackWebTrafficEvent('sign_in', { uid: user.uid });
    }
  } catch (_) {}
}

function formatCompactViewerCount(count) {
  const safe = Math.max(0, Number(count) || 0);
  if (safe >= 1000000) {
    const val = safe / 1000000;
    return `${val >= 10 ? Math.floor(val) : val.toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (safe >= 1000) {
    const val = safe / 1000;
    return `${val >= 10 ? Math.floor(val) : val.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(Math.floor(safe));
}

async function computeChannelStatsKey(ch) {
  const url = String(ch?.url || ch?.streamUrl || '').trim().toLowerCase();
  const name = String(ch?.name || '').trim().toLowerCase();
  const source = url || `name:${name}`;
  const hex = (await sha256Hex(source)).slice(0, 32);
  return `ch_${hex}`;
}

function getChannelStatsPlatformField() {
  if (window.admxtvUpdater) return 'desktopViewers';
  if (window.AndroidADMxTV) return 'androidViewers';
  return 'webViewers';
}

function renderViewerStatsUi(state) {
  const watchingEl = document.getElementById('statsWatchingText');
  const viewsEl = document.getElementById('statsViewsText');
  const dotEl = document.getElementById('statsLiveDot');
  const nameEl = document.getElementById('vspChannelName');
  const activeEl = document.getElementById('vspActiveViewers');
  const totalEl = document.getElementById('vspTotalViews');
  const peakEl = document.getElementById('vspPeakViewers');
  const typeEl = document.getElementById('vspMediaType');
  const androidEl = document.getElementById('vspAndroidCount');
  const webEl = document.getElementById('vspWebCount');
  const desktopEl = document.getElementById('vspDesktopCount');
  const barAndroid = document.getElementById('vspBarAndroid');
  const barWeb = document.getElementById('vspBarWeb');
  const barDesktop = document.getElementById('vspBarDesktop');
  const footerEl = document.getElementById('vspSyncFooter');

  if (!watchingEl || !viewsEl) return;

  if (!state || state.status === 'offline') {
    watchingEl.textContent = 'Stats Offline';
    viewsEl.textContent = state?.message || 'Connect Firebase';
    if (dotEl) dotEl.classList.add('offline');
    if (nameEl) nameEl.textContent = activePlayingChannel?.name || 'No Channel';
    if (activeEl) activeEl.textContent = '--';
    if (totalEl) totalEl.textContent = '--';
    if (peakEl) peakEl.textContent = '--';
    if (typeEl) typeEl.textContent = activePlayingChannel?.isMovie ? 'VOD' : 'LIVE';
    if (androidEl) androidEl.textContent = '0';
    if (webEl) webEl.textContent = '0';
    if (desktopEl) desktopEl.textContent = '0';
    if (footerEl) {
      footerEl.classList.add('offline');
      footerEl.innerHTML = `<i class="fas fa-cloud-slash"></i> ${escapeHtml(state?.message || 'Firebase viewer counters offline')}`;
    }
    return;
  }

  if (state.status === 'loading') {
    watchingEl.textContent = 'Syncing...';
    viewsEl.textContent = 'Live';
    if (dotEl) dotEl.classList.remove('offline');
    if (nameEl) nameEl.textContent = state.channelName || activePlayingChannel?.name || 'Loading...';
    if (footerEl) {
      footerEl.classList.remove('offline');
      footerEl.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Connecting to Firestore live counters...';
    }
    return;
  }

  const active = Math.max(0, Number(state.activeViewers) || 0);
  const total = Math.max(0, Number(state.totalViews) || 0);
  const peak = Math.max(active, Number(state.peakViewers) || 0);
  const android = Math.max(0, Number(state.androidViewers) || 0);
  const web = Math.max(0, Number(state.webViewers) || 0);
  const desktop = Math.max(0, Number(state.desktopViewers) || 0);
  const totalPlat = Math.max(1, android + web + desktop);

  if (dotEl) dotEl.classList.remove('offline');
  watchingEl.textContent = `${formatCompactViewerCount(active)} Watching`;
  viewsEl.textContent = `${formatCompactViewerCount(total)} Views`;
  if (nameEl) nameEl.textContent = state.channelName || activePlayingChannel?.name || 'Channel';
  if (activeEl) activeEl.textContent = formatCompactViewerCount(active);
  if (totalEl) totalEl.textContent = formatCompactViewerCount(total);
  if (peakEl) peakEl.textContent = formatCompactViewerCount(peak);
  if (typeEl) typeEl.textContent = state.mediaType === 'movie' ? 'VOD' : 'LIVE';
  if (androidEl) androidEl.textContent = formatCompactViewerCount(android);
  if (webEl) webEl.textContent = formatCompactViewerCount(web);
  if (desktopEl) desktopEl.textContent = formatCompactViewerCount(desktop);
  if (barAndroid) barAndroid.style.width = `${Math.max(4, Math.round((android / totalPlat) * 100))}%`;
  if (barWeb) barWeb.style.width = `${Math.max(4, Math.round((web / totalPlat) * 100))}%`;
  if (barDesktop) barDesktop.style.width = `${Math.max(4, Math.round((desktop / totalPlat) * 100))}%`;
  if (footerEl) {
    footerEl.classList.remove('offline');
    footerEl.innerHTML = '<i class="fas fa-check-circle"></i> Real-time Firestore Audience Sync';
  }
}

function toggleViewerStatsPopover(forceOpen) {
  const btn = document.getElementById('nowPlayingStatsBtn');
  const popover = document.getElementById('viewerStatsPopover');
  if (!btn || !popover) return;
  const next = typeof forceOpen === 'boolean' ? forceOpen : !isViewerStatsPopoverOpen;
  isViewerStatsPopoverOpen = next;
  popover.hidden = !next;
  btn.setAttribute('aria-expanded', next ? 'true' : 'false');
}

async function leaveChannelStatsDoc(key, platformField) {
  if (!key || !platformField || !fbDb || !fbSdk) return;
  const { fsMod } = fbSdk;
  const ref = fsMod.doc(fbDb, 'channel_stats', key);
  try {
    await fsMod.runTransaction(fbDb, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const curr = snap.data() || {};
      const currActive = Math.max(0, Number(curr.activeViewers) || 0);
      const currPlat = Math.max(0, Number(curr[platformField]) || 0);
      tx.update(ref, {
        activeViewers: Math.max(0, currActive - 1),
        [platformField]: Math.max(0, currPlat - 1),
        updatedAt: fsMod.serverTimestamp(),
      });
    });
  } catch (_) {}
}

function leaveActiveChannelStats() {
  if (fbChannelStatsUnsub) {
    fbChannelStatsUnsub();
    fbChannelStatsUnsub = null;
  }
  const key = activeChannelStatsKey;
  const platformField = activeChannelStatsPlatformField;
  activeChannelStatsKey = null;
  activeChannelStatsPlatformField = null;
  if (key && platformField) {
    channelStatsTransitionChain = channelStatsTransitionChain.then(() =>
      leaveChannelStatsDoc(key, platformField)
    );
  }
}

function switchChannelStatsPresence(ch) {
  if (fbChannelStatsUnsub) {
    fbChannelStatsUnsub();
    fbChannelStatsUnsub = null;
  }

  if (!ch) {
    leaveActiveChannelStats();
    renderViewerStatsUi({ status: 'offline', message: 'Select a channel' });
    return;
  }

  renderViewerStatsUi({ status: 'loading', channelName: ch.name });

  channelStatsTransitionChain = channelStatsTransitionChain.then(async () => {
    const oldKey = activeChannelStatsKey;
    const oldPlat = activeChannelStatsPlatformField;
    activeChannelStatsKey = null;
    activeChannelStatsPlatformField = null;
    if (oldKey && oldPlat) {
      await leaveChannelStatsDoc(oldKey, oldPlat);
    }

    const ready = await ensureFirebaseInitialized();
    if (!ready || !fbDb || !fbSdk) {
      renderViewerStatsUi({
        status: 'offline',
        message: 'Add FIREBASE_WEB_API_KEY / firebase-config.json or open Cinema mode',
      });
      return;
    }

    const { fsMod } = fbSdk;
    const targetKey = await computeChannelStatsKey(ch);
    if (!activePlayingChannel || activePlayingChannel.url !== ch.url) return;

    const platformField = getChannelStatsPlatformField();
    const ref = fsMod.doc(fbDb, 'channel_stats', targetKey);

    fbChannelStatsUnsub = fsMod.onSnapshot(
      ref,
      (snap) => {
        if (!activePlayingChannel || activePlayingChannel.url !== ch.url) return;
        if (snap.exists()) {
          const data = snap.data() || {};
          currentChannelStatsData = { status: 'live', ...data };
          renderViewerStatsUi(currentChannelStatsData);
        } else {
          renderViewerStatsUi({
            status: 'live',
            channelName: ch.name,
            mediaType: ch.isMovie ? 'movie' : 'live',
            activeViewers: 1,
            totalViews: 1,
            peakViewers: 1,
            androidViewers: platformField === 'androidViewers' ? 1 : 0,
            webViewers: platformField === 'webViewers' ? 1 : 0,
            desktopViewers: platformField === 'desktopViewers' ? 1 : 0,
          });
        }
      },
      () => {
        renderViewerStatsUi({ status: 'offline', message: 'Stats temporarily unavailable' });
      }
    );

    try {
      const cleanName = (String(ch.name || '').trim() || 'Live Stream').slice(0, 160);
      const cleanGroup = (String(ch.group || '').trim() || (ch.isMovie ? 'Movies' : 'General')).slice(0, 80);
      const mediaType = ch.isMovie ? 'movie' : 'live';

      await fsMod.runTransaction(fbDb, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          tx.set(ref, {
            channelName: cleanName,
            group: cleanGroup,
            mediaType,
            activeViewers: 1,
            totalViews: 1,
            peakViewers: 1,
            androidViewers: platformField === 'androidViewers' ? 1 : 0,
            webViewers: platformField === 'webViewers' ? 1 : 0,
            desktopViewers: platformField === 'desktopViewers' ? 1 : 0,
            updatedAt: fsMod.serverTimestamp(),
          });
        } else {
          const curr = snap.data() || {};
          const currActive = Math.max(0, Number(curr.activeViewers) || 0);
          const currTotal = Math.max(0, Number(curr.totalViews) || 0);
          const currPeak = Math.max(currActive, Number(curr.peakViewers) || 0);
          const currPlat = Math.max(0, Number(curr[platformField]) || 0);
          const nextActive = currActive + 1;
          tx.update(ref, {
            activeViewers: nextActive,
            totalViews: currTotal + 1,
            peakViewers: Math.max(currPeak, nextActive),
            [platformField]: currPlat + 1,
            updatedAt: fsMod.serverTimestamp(),
          });
        }
      });
      activeChannelStatsKey = targetKey;
      activeChannelStatsPlatformField = platformField;
    } catch (_) {
      renderViewerStatsUi({ status: 'offline', message: 'Live counters offline' });
    }
  });
}

function getPreviewPlacement() {
  return 'logo';
}

function getActivePreviewTargets() {
  return {
    videoEl: document.getElementById('inlinePreviewVideo'),
    wrapEl: document.getElementById('inlineCardPreviewHost'),
    loaderEl: document.getElementById('inlinePreviewLoader'),
    badgeEl: document.getElementById('inlinePreviewBadge'),
    muteBtnEl: document.getElementById('inlinePreviewMuteBtn'),
  };
}

function syncInlineCardPreviewMount() {
  const hostEl = document.getElementById('inlineCardPreviewHost');
  const stagingEl = document.getElementById('inlinePreviewStaging');
  const closeBtnEl = document.getElementById('inlinePreviewCloseBtn');
  if (!hostEl || !stagingEl) return;

  const mode = getPreviewPlacement();
  const isOther = Boolean(previewedChannel && (!activePlayingChannel || previewedChannel.url !== activePlayingChannel.url));

  document.querySelectorAll('.channel-item.inline-previewing, .movie-item.inline-previewing, .fs-suggest-card.inline-previewing').forEach((el) => {
    el.classList.remove('inline-previewing');
  });

  if (mode !== 'logo' || !isOther || !previewedChannel) {
    if (hostEl.parentElement !== stagingEl) stagingEl.appendChild(hostEl);
    if (closeBtnEl) closeBtnEl.hidden = true;
    return;
  }

  const fsOpen = isPlayerFullscreen() && document.getElementById('playerContainer')?.classList.contains('fs-suggest-open');
  const selector = fsOpen
    ? '#fsSuggestTrack .fs-suggest-card'
    : '#channelGrid .channel-item, #channelGrid .movie-item';

  let matchedCard = null;
  document.querySelectorAll(selector).forEach((card) => {
    if (!matchedCard && card.dataset.url === previewedChannel.url) {
      matchedCard = card;
    }
  });

  if (!matchedCard) {
    if (hostEl.parentElement !== stagingEl) stagingEl.appendChild(hostEl);
    if (closeBtnEl) closeBtnEl.hidden = true;
    return;
  }

  matchedCard.classList.add('inline-previewing');
  const targetParent = matchedCard.classList.contains('fs-suggest-card')
    ? (matchedCard.querySelector('.fs-suggest-thumb') || matchedCard)
    : (matchedCard.classList.contains('channel-item')
      ? (matchedCard.querySelector('.channel-logo-wrap') || matchedCard)
      : matchedCard);
  if (hostEl.parentElement !== targetParent) {
    targetParent.appendChild(hostEl);
  }
  if (closeBtnEl) closeBtnEl.hidden = !isPreviewPinned;
}

function updatePreviewMuteButton() {
  const muteIconClass = isPreviewMuted ? 'fas fa-volume-mute' : 'fas fa-volume-up';
  const muteTitle = isPreviewMuted ? 'Unmute preview' : 'Mute preview';

  ['spcPreviewVideo', 'inlinePreviewVideo'].forEach((id) => {
    const vid = document.getElementById(id);
    if (vid) {
      vid.muted = isPreviewMuted;
      vid.volume = isPreviewMuted ? 0 : 1;
    }
  });

  ['spcMuteBtn', 'inlinePreviewMuteBtn'].forEach((id) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const icon = btn.querySelector('i');
    if (icon) icon.className = muteIconClass;
    btn.title = muteTitle;
  });
}

function toggleSidebarPreviewMute() {
  isPreviewMuted = !isPreviewMuted;
  updatePreviewMuteButton();
}

function stopSidebarVideoPreview() {
  clearTimeout(previewStartTimer);
  previewStartTimer = null;
  previewVideoUrl = '';
  previewDirectFailed = false;
  previewVideoReady = false;

  if (previewHlsPlayer) {
    try { previewHlsPlayer.destroy(); } catch (_) {}
    previewHlsPlayer = null;
  }
  if (previewFlvPlayer) {
    try {
      previewFlvPlayer.pause();
      previewFlvPlayer.unload();
      previewFlvPlayer.detachMediaElement();
      previewFlvPlayer.destroy();
    } catch (_) {}
    previewFlvPlayer = null;
  }

  ['spcPreviewVideo', 'inlinePreviewVideo'].forEach((id) => {
    const vid = document.getElementById(id);
    if (!vid) return;
    try { vid.pause(); } catch (_) {}
    vid.onloadeddata = null;
    vid.oncanplay = null;
    vid.onplaying = null;
    vid.onerror = null;
    vid.removeAttribute('src');
    try { vid.load(); } catch (_) {}
  });

  const thumbWrap = document.getElementById('spcThumbWrap');
  const spcLoader = document.getElementById('spcPreviewLoader');
  const spcMute = document.getElementById('spcMuteBtn');
  if (thumbWrap) thumbWrap.classList.remove('video-ready');
  if (spcLoader) spcLoader.hidden = true;
  if (spcMute) spcMute.hidden = true;

  const inlineHost = document.getElementById('inlineCardPreviewHost');
  const inlineLoader = document.getElementById('inlinePreviewLoader');
  const inlineBadge = document.getElementById('inlinePreviewBadge');
  const inlineClose = document.getElementById('inlinePreviewCloseBtn');
  if (inlineHost) inlineHost.classList.remove('video-ready');
  if (inlineLoader) inlineLoader.hidden = true;
  if (inlineBadge) inlineBadge.hidden = true;
  if (inlineClose) inlineClose.hidden = true;
}

function loadSidebarPreviewMedia(ch) {
  const { videoEl, wrapEl, loaderEl, badgeEl, muteBtnEl } = getActivePreviewTargets();
  if (!videoEl || !ch || !ch.url) return;

  const originalUrl = ch.url;
  const playUrl = previewDirectFailed && PROXY_URL
    ? `${PROXY_URL}?url=${encodeURIComponent(originalUrl)}`
    : originalUrl;

  if (previewHlsPlayer) {
    try { previewHlsPlayer.destroy(); } catch (_) {}
    previewHlsPlayer = null;
  }
  if (previewFlvPlayer) {
    try {
      previewFlvPlayer.pause();
      previewFlvPlayer.unload();
      previewFlvPlayer.detachMediaElement();
      previewFlvPlayer.destroy();
    } catch (_) {}
    previewFlvPlayer = null;
  }

  videoEl.muted = isPreviewMuted;
  videoEl.volume = isPreviewMuted ? 0 : 1;
  previewVideoReady = false;
  if (wrapEl) wrapEl.classList.remove('video-ready');
  if (loaderEl) loaderEl.hidden = false;
  if (muteBtnEl) muteBtnEl.hidden = false;
  updatePreviewMuteButton();

  const onReady = () => {
    if (!previewedChannel || previewedChannel.url !== originalUrl) return;
    previewVideoReady = true;
    if (wrapEl) wrapEl.classList.add('video-ready');
    if (loaderEl) loaderEl.hidden = true;
    if (badgeEl) {
      badgeEl.hidden = false;
      badgeEl.textContent = 'PREVIEW';
      badgeEl.classList.remove('vod');
    }
  };
  const onFail = () => {
    if (!previewedChannel || previewedChannel.url !== originalUrl) return;
    if (!previewDirectFailed && PROXY_URL) {
      previewDirectFailed = true;
      loadSidebarPreviewMedia(ch);
    } else {
      if (loaderEl) loaderEl.hidden = true;
    }
  };

  videoEl.onplaying = onReady;
  videoEl.oncanplay = onReady;

  if (isFlvUrl(playUrl) && typeof flvjs !== 'undefined' && flvjs.isSupported()) {
    previewFlvPlayer = flvjs.createPlayer({
      type: 'flv',
      url: playUrl,
      isLive: !ch.isMovie,
      enableStashBuffer: false,
    });
    previewFlvPlayer.attachMediaElement(videoEl);
    previewFlvPlayer.load();
    previewFlvPlayer.play().catch(() => {});
    previewFlvPlayer.on(flvjs.Events.ERROR, onFail);
  } else if (isHlsUrl(playUrl) && typeof Hls !== 'undefined' && Hls.isSupported()) {
    const inAndroidWebView = Boolean(window.AndroidADMxTV);
    previewHlsPlayer = new Hls({
      enableWorker: !inAndroidWebView,
      lowLatencyMode: true,
      maxBufferLength: 6,
      maxMaxBufferLength: 10,
      backBufferLength: 2,
      startLevel: 0,
      capLevelToPlayerSize: true,
      manifestLoadingMaxRetry: 2,
      levelLoadingMaxRetry: 2,
      fragLoadingMaxRetry: 2,
    });
    previewHlsPlayer.loadSource(playUrl);
    previewHlsPlayer.attachMedia(videoEl);
    previewHlsPlayer.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
      if (data && data.levels && data.levels.length > 0) {
        previewHlsPlayer.currentLevel = 0;
      }
      videoEl.play().catch(() => {
        isPreviewMuted = true;
        updatePreviewMuteButton();
        videoEl.play().catch(() => {});
      });
    });
    previewHlsPlayer.on(Hls.Events.ERROR, (_, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        previewHlsPlayer.recoverMediaError();
        return;
      }
      onFail();
    });
  } else {
    videoEl.src = playUrl;
    videoEl.preload = 'auto';
    videoEl.onerror = onFail;
    videoEl.play().catch(() => {});
  }
}

function startSidebarVideoPreview(ch, delayMs = 200) {
  clearTimeout(previewStartTimer);
  if (!ch || !ch.url || (activePlayingChannel && ch.url === activePlayingChannel.url)) {
    stopSidebarVideoPreview();
    return;
  }
  const activeTargets = getActivePreviewTargets();
  if (previewVideoUrl === ch.url && (previewHlsPlayer || previewFlvPlayer || (activeTargets.videoEl && activeTargets.videoEl.src))) {
    return;
  }
  previewStartTimer = setTimeout(() => {
    if (!previewedChannel || previewedChannel.url !== ch.url) return;
    if (activePlayingChannel && ch.url === activePlayingChannel.url) return;
    previewVideoUrl = ch.url;
    previewDirectFailed = false;
    loadSidebarPreviewMedia(ch);
  }, Math.max(0, delayMs));
}

function renderSidebarPreview() {
  const cardEl = document.getElementById('sidebarPreviewCard');
  if (cardEl) cardEl.hidden = true;
  const popupBackdropEl = document.getElementById('previewPopupBackdrop');
  if (popupBackdropEl) {
    popupBackdropEl.hidden = true;
    popupBackdropEl.classList.remove('pinned');
  }

  document.querySelectorAll('.channel-item, .movie-item, .fs-suggest-card').forEach((item) => {
    item.classList.toggle(
      'preview-highlight',
      Boolean(previewedChannel && item.dataset.url === previewedChannel.url)
    );
  });

  syncInlineCardPreviewMount();

  if (!previewedChannel) {
    stopSidebarVideoPreview();
  }
}

function setSidebarPreview(ch, { pinned = false, immediateVideo = false } = {}) {
  clearTimeout(previewHoverClearTimer);
  previewedChannel = ch;
  if (pinned) isPreviewPinned = true;
  renderSidebarPreview();
  startSidebarVideoPreview(ch, immediateVideo ? 0 : 200);
}

function clearSidebarPreview() {
  clearTimeout(previewHoverClearTimer);
  isPointerInsidePreviewCard = false;
  previewedChannel = null;
  isPreviewPinned = false;
  stopSidebarVideoPreview();
  renderSidebarPreview();
}

async function ensureFirebaseInitialized() {
  if (fbSdk && fbAuth && fbDb) return true;
  try {
    const fbConfig = await resolveFirebaseWebConfig();
    if (!fbConfig) {
      resolvedFirebaseConfigPromise = null;
      fbSyncState = firebaseConfigDiagnosis.includes('Invalid FIREBASE_WEB_API_KEY') ? 'error' : 'signed_out';
      fbSyncError = firebaseConfigDiagnosis || 'Firebase Web config unavailable on this host.';
      updateCloudSyncUi();
      return false;
    }
    const [appMod, authMod, fsMod] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js'),
    ]);
    const app = (() => {
      if (appMod.getApps().length > 0) return appMod.getApp();
      try {
        return appMod.initializeApp(fbConfig);
      } catch (_) {
        return appMod.getApp();
      }
    })();
    fbAuth = authMod.getAuth(app);
    if (typeof authMod.useDeviceLanguage === 'function') {
      authMod.useDeviceLanguage(fbAuth);
    }
    if (typeof authMod.setPersistence === 'function' && authMod.browserLocalPersistence) {
      await authMod.setPersistence(fbAuth, authMod.browserLocalPersistence).catch(() => {});
    }
    fbDb = fsMod.getFirestore(app, FIRESTORE_DATABASE_ID);
    fbProvider = createGoogleAuthProvider(authMod);
    fbSdk = { appMod, authMod, fsMod };

    authMod.onAuthStateChanged(fbAuth, (user) => {
      fbUser = user || null;
      if (typeof window !== 'undefined') {
        window.__ADMXTV_FB_USER__ = fbUser;
        try {
          window.dispatchEvent(new CustomEvent('admxtv:auth-state', { detail: { user: fbUser } }));
        } catch (_) {}
      }
      if (fbFavoritesUnsub) {
        fbFavoritesUnsub();
        fbFavoritesUnsub = null;
      }
      syncUserTelemetry(fbUser);
      if (fbUser) {
        fbSyncState = 'syncing';
        fbSyncError = '';
        updateCloudSyncUi();
        attachCloudFavoritesListener(fbUser);
      } else {
        cloudFavoriteChannels = [];
        fbSyncState = 'signed_out';
        fbSyncError = '';
        updateCloudSyncUi();
      }
    });

    authMod.getRedirectResult(fbAuth).then((result) => {
      if (result && result.user) {
        showToast('Signed in! Syncing Favorites...');
      }
    }).catch((err) => {
      const code = err && err.code ? err.code : '';
      if (code === 'auth/unauthorized-domain') {
        fbSyncState = 'error';
        fbSyncError = `Authorize "${location.hostname}" in Firebase Console → Auth → Settings.`;
        updateCloudSyncUi();
      } else if (err && err.message && code !== 'auth/no-current-user') {
        fbSyncState = 'error';
        fbSyncError = err.message;
        updateCloudSyncUi();
      }
    });
    return true;
  } catch (err) {
    fbSyncState = 'error';
    fbSyncError = 'Could not load Cloud Sync SDK.';
    updateCloudSyncUi();
    return false;
  }
}

async function syncFavoriteRecordToFirestore(channel, favorited) {
  if (!fbUser || !fbDb || !fbSdk) return;
  const { fsMod } = fbSdk;
  const docId = await computeFavoriteDocId(channel.name);
  const docRef = fsMod.doc(fbDb, 'users', fbUser.uid, 'favorites', docId);

  if (!favorited) {
    await fsMod.deleteDoc(docRef);
    return;
  }

  const streamUrl = String(channel.url || '').trim().slice(0, 600);
  const cleanName = String(channel.name || '').trim().slice(0, 160);
  if (!cleanName || !/^https?:\/\//i.test(streamUrl)) return;

  const payload = {
    channelName: cleanName,
    streamUrl,
    logoUrl: String(channel.logo || '').trim().slice(0, 600),
    group: (String(channel.group || '').trim() || 'General').slice(0, 80),
    mediaType: channel.isMovie ? 'movie' : 'live',
    updatedAt: fsMod.serverTimestamp(),
  };

  const snap = await fsMod.getDoc(docRef);
  if (snap.exists()) {
    await fsMod.updateDoc(docRef, payload);
  } else {
    await fsMod.setDoc(docRef, {
      ...payload,
      userId: fbUser.uid,
      createdAt: fsMod.serverTimestamp(),
    });
  }
}

async function migrateLocalWebFavoritesToCloud() {
  if (!fbUser || favorites.length === 0) return;
  for (const name of [...favorites]) {
    const ch = findChannelMetadataByName(name);
    if (ch && /^https?:\/\//i.test(ch.url || '')) {
      try {
        await syncFavoriteRecordToFirestore(ch, true);
      } catch (_) {}
    }
  }
}

function attachCloudFavoritesListener(user) {
  if (!fbDb || !fbSdk || !user) return;
  const { fsMod } = fbSdk;
  const colRef = fsMod.collection(fbDb, 'users', user.uid, 'favorites');
  let migratedOnce = false;

  fbFavoritesUnsub = fsMod.onSnapshot(
    colRef,
    (snapshot) => {
      const items = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data({ serverTimestamps: 'estimate' }) || {};
        if (d.channelName && d.streamUrl) {
          items.push({
            name: d.channelName,
            url: d.streamUrl,
            logo: d.logoUrl || (d.mediaType === 'movie' ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO),
            group: d.group || 'General',
            isLive: d.mediaType !== 'movie',
            isMovie: d.mediaType === 'movie',
            updatedAtSec: d.updatedAt && d.updatedAt.seconds ? d.updatedAt.seconds : 0,
          });
        }
      });

      items.sort((a, b) => b.updatedAtSec - a.updatedAtSec);
      cloudFavoriteChannels = items;

      const cloudNames = items.map((i) => i.name);
      if (cloudNames.length > 0 || migratedOnce) {
        favorites = cloudNames;
        localStorage.setItem('sf_fav', JSON.stringify(favorites));
      }

      if (!migratedOnce) {
        migratedOnce = true;
        if (favorites.length > 0) {
          migrateLocalWebFavoritesToCloud();
        }
      }

      fbSyncState = 'synced';
      fbSyncError = '';
      updateCloudSyncUi();
      if (currentCategory === 'favorites' || getSearchQuery()) {
        refreshCurrentChannelGrid(currentPage);
      } else {
        renderChannels(displayedChannels, currentPage);
      }
    },
    (err) => {
      fbSyncState = 'error';
      fbSyncError = err && err.message ? err.message : 'Permission or network sync error';
      updateCloudSyncUi();
    }
  );
}

async function handleCloudSyncButton(skipConfirm = false) {
  if (isWebSigningIn) return;

  if (fbUser) {
    const ready = await ensureFirebaseInitialized();
    if (!ready || !fbSdk || !fbAuth) {
      showToast('Cloud Sync unavailable offline');
      return;
    }
    const accountLabel = fbUser.email || fbUser.displayName || (String(fbUser.uid || '').startsWith('tg_') ? 'Telegram User' : 'ADMxTV User');
    const shouldSignOut = skipConfirm || (typeof window.confirm === 'function'
      ? window.confirm(`Signed in as ${accountLabel}. Sign out of Cloud Sync?`)
      : true);
    if (shouldSignOut) {
      const signedOutUid = fbUser.uid;
      await fbSdk.authMod.signOut(fbAuth);
      try {
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith(`admxtv_signin_ev_v1_${signedOutUid}`)) sessionStorage.removeItem(k);
        });
      } catch (_) {}
      showToast('Signed out of Cloud Sync');
    }
    return;
  }

  if (window.AndroidADMxTV && typeof window.AndroidADMxTV.requestGoogleSignIn === 'function') {
    isWebSigningIn = true;
    const headerLabel = document.getElementById('cloudSyncLabel');
    const settingsBadge = document.getElementById('settingsCloudBadge');
    if (headerLabel) headerLabel.textContent = 'Signing in...';
    if (settingsBadge) settingsBadge.textContent = '...';
    try {
      window.AndroidADMxTV.requestGoogleSignIn();
    } catch (_) {
      isWebSigningIn = false;
      updateCloudSyncUi();
    }
    return;
  }

  // Unified Sign-In across Website, WebApp, Desktop (Electron), and iOS (WKWebView)
  if (typeof window !== 'undefined' && window.location) {
    window.location.href = '../auth.html?next=/WEB/';
    return;
  }

  const ready = await ensureFirebaseInitialized();
  if (!ready || !fbSdk || !fbAuth) {
    showToast(fbSyncError || 'Cloud Sync unavailable offline');
    return;
  }

  const { authMod } = fbSdk;
  isWebSigningIn = true;
  const headerLabel = document.getElementById('cloudSyncLabel');
  const settingsBadge = document.getElementById('settingsCloudBadge');
  if (headerLabel) headerLabel.textContent = 'Signing in...';
  if (settingsBadge) settingsBadge.textContent = '...';

  const provider = fbProvider || createGoogleAuthProvider(authMod);
  fbProvider = provider;

  try {
    await authMod.signInWithPopup(fbAuth, provider);
    showToast('Signed in! Syncing Favorites...');
  } catch (err) {
    const code = err && err.code ? err.code : '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try {
        showToast('Redirecting to Google Sign-In...');
        await authMod.signInWithRedirect(fbAuth, provider);
        return;
      } catch (redirErr) {
        fbSyncState = 'error';
        fbSyncError = redirErr && redirErr.message ? redirErr.message : 'Google Sign-In failed';
        updateCloudSyncUi();
        showToast(fbSyncError);
        return;
      }
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
    if (code === 'auth/unauthorized-domain') {
      fbSyncState = 'error';
      fbSyncError = `Authorize "${location.hostname}" in Firebase Console → Auth → Settings.`;
      updateCloudSyncUi();
      showToast('Authorize this domain in Firebase Auth settings');
      return;
    }
    if (code.includes('api-key-not-valid')) {
      fbSyncState = 'error';
      fbSyncError = 'Invalid Firebase Web API Key. Set GitHub Secret FIREBASE_WEB_API_KEY to your AIza... key and redeploy.';
      updateCloudSyncUi();
      showToast(fbSyncError);
      return;
    }
    fbSyncState = 'error';
    fbSyncError = err && err.message ? err.message : 'Google Sign-In failed';
    updateCloudSyncUi();
    showToast(fbSyncError);
  } finally {
    isWebSigningIn = false;
    updateCloudSyncUi();
  }
}

function toggleFavorite(name) {
  const normalized = String(name || '').trim().toLowerCase();
  const idx = favorites.findIndex((f) => String(f).trim().toLowerCase() === normalized);
  const adding = idx < 0;
  const ch = findChannelMetadataByName(name);

  if (adding) favorites.push(name);
  else favorites.splice(idx, 1);

  localStorage.setItem('sf_fav', JSON.stringify(favorites));
  updateFavoritesCountUi();
  if (currentCategory === 'favorites') {
    filterChannels('favorites');
  } else {
    document.querySelectorAll(`[data-name="${name.replace(/"/g, '\\"')}"]`).forEach((btn) => {
      btn.classList.toggle('active', adding);
    });
  }

  if (fbUser && ch) {
    syncFavoriteRecordToFirestore(ch, adding)
      .then(() => showToast(adding ? 'Saved to Cloud Favorites' : 'Removed from Cloud Favorites'))
      .catch(() => showToast('Could not sync favorite to cloud'));
  } else {
    showToast(adding ? 'Added to Favorites (sign in to cloud sync)' : 'Removed from Favorites');
  }
  trackWebTrafficEvent('interaction', { action: adding ? 'favorite_add' : 'favorite_remove' });
}

function addToContinueWatching(channelOrName) {
  const ch = typeof channelOrName === 'string'
    ? findChannelMetadataByName(channelOrName)
    : channelOrName;
  if (!ch || !ch.name || !ch.url) return;

  const isMovie = Boolean(ch.isMovie);
  const entry = {
    name: ch.name,
    logo: ch.logo || (isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO),
    url: ch.url,
    group: ch.group || (isMovie ? 'Movies' : 'Live'),
    isMovie,
    isLive: Boolean(ch.isLive),
    playlistId: ch.playlistId || null,
    tmdbYear: ch.tmdbYear || '',
    tmdbRating: ch.tmdbRating || '',
    watchedAt: Date.now(),
  };

  const normName = ch.name.trim().toLowerCase();
  continueWatching = continueWatching.filter((item) => {
    if (entry.url && item.url) return item.url !== entry.url;
    return String(item.name || '').trim().toLowerCase() !== normName;
  });
  continueWatching.unshift(entry);
  continueWatching = continueWatching.slice(0, 24);
  persistContinueWatching();
  renderContinueWatching();
}

function addToRecent(channelOrName) {
  addToContinueWatching(channelOrName);
}

function filterChannels(category, page = 1) {
  currentCategory = category;
  currentPage = page;
  currentPlaylistId = null;
  document.querySelectorAll('.playlist-card').forEach((c) => c.classList.remove('active'));
  document.querySelectorAll('.category-nav li').forEach((li) => li.classList.toggle('active', li.dataset.category === category));
  document.querySelectorAll('.top-nav-pill').forEach((btn) => btn.classList.toggle('active', btn.dataset.topCategory === category));
  updateCloudSyncUi();

  if (!getSearchQuery() && category === 'movies' && !moviesLoaded) {
    channelGrid.innerHTML = '<div class="no-channels-msg"><i class="fas fa-spinner fa-spin"></i> Loading movie library...</div>';
    document.getElementById('paginationContainer').classList.remove('show');
    renderUpNextQueue();
    return;
  }

  renderChannels(getActiveFilteredList(), page);
}

function destroyActivePlayers() {
  clearTimeout(loadTimeoutId);
  if (hlsPlayer) {
    try { hlsPlayer.destroy(); } catch (_) {}
    hlsPlayer = null;
  }
  if (flvPlayer) {
    try {
      flvPlayer.pause();
      flvPlayer.unload();
      flvPlayer.detachMediaElement();
      flvPlayer.destroy();
    } catch (_) {}
    flvPlayer = null;
  }
  video.pause();
  video.removeAttribute('src');
  video.load();
}

function isFlvUrl(url) {
  let check = url;
  if (url.includes('?url=')) {
    try { check = new URL(url).searchParams.get('url') || url; } catch (_) {}
  }
  return check.split('?')[0].toLowerCase().endsWith('.flv');
}

function isHlsUrl(url) {
  let check = url;
  if (url.includes('?url=')) {
    try { check = new URL(url).searchParams.get('url') || url; } catch (_) {}
  }
  const clean = check.split('?')[0].toLowerCase();
  return clean.endsWith('.m3u8') || (!clean.endsWith('.mp4') && !clean.endsWith('.mkv') && !clean.endsWith('.webm') && !clean.endsWith('.flv'));
}

function playChannelFromList(ch, idx, recordHistory = true) {
  const activeList = getCurrentChannelList();
  const matchedIdx = activeList.findIndex((item) => item.url === ch.url && item.name === ch.name);
  currentIndex = matchedIdx >= 0 ? matchedIdx : Math.max(0, idx);
  directAttemptFailed = false;
  isMoviePlaying = Boolean(ch.isMovie);
  currentVideoUrl = ch.url;
  activePlayingChannel = ch;
  clearTimeout(previewHoverClearTimer);
  isPointerInsidePreviewCard = false;
  previewedChannel = null;
  isPreviewPinned = false;
  stopSidebarVideoPreview();
  renderSidebarPreview();
  switchChannelStatsPresence(ch);

  document.querySelectorAll('.channel-item, .movie-item').forEach((item) => {
    const matchesUrl = Boolean(item.dataset.url && item.dataset.url === ch.url);
    item.classList.toggle('active-channel', matchesUrl || parseInt(item.dataset.realIdx, 10) === currentIndex);
  });
  if (typeof renderFsSuggestions === 'function' && document.getElementById('playerContainer')?.classList.contains('fs-suggest-open')) {
    renderFsSuggestions();
  }
  if (typeof refreshLiveChatRoomForActiveChannel === 'function' && isLiveChatOpen) {
    refreshLiveChatRoomForActiveChannel();
  }

  nowPlayingName.textContent = ch.name;
  nowPlayingBadge.textContent = ch.isMovie ? 'MOVIE' : 'LIVE';
  nowPlayingBadge.style.color = ch.isMovie ? '#f5a623' : '#16c784';

  const livePillText = document.getElementById('playerLivePillText');
  if (livePillText) livePillText.textContent = ch.isMovie ? 'VOD' : 'LIVE';

  document.getElementById('osdNumber').textContent = ch.isMovie ? `M${idx + 1}` : `${idx + 1}`;
  document.getElementById('osdName').textContent = ch.name;
  channelOsd.className = 'channel-osd player-overlay';
  void channelOsd.offsetWidth;
  channelOsd.classList.add('show');

  const container = document.getElementById('playerContainer');
  container.classList.remove('hide-overlays');
  setTimeout(() => container.classList.add('hide-overlays'), 3500);

  progressContainer.classList.toggle('show', isMoviePlaying);
  document.getElementById('liveIndicator').style.display = isMoviePlaying ? 'none' : 'flex';
  document.getElementById('audioTrackBtn').style.display = isMoviePlaying ? '' : 'none';
  document.getElementById('ccBtn').style.display = isMoviePlaying ? '' : 'none';
  document.getElementById('speedBtn').style.display = isMoviePlaying ? '' : 'none';
  document.getElementById('audioTrackMenu').classList.remove('active');
  document.getElementById('ccMenu').classList.remove('active');
  document.getElementById('speedPopup').classList.remove('active');

  if (localStorage.getItem('sf_lock') === 'true') {
    document.getElementById('lockOverlay').classList.add('show');
    video.pause();
    document.querySelectorAll('.lock-pin-box').forEach((p) => { p.value = ''; });
  }

  location.hash = encodeURIComponent(ch.name.replace(/\s+/g, '-').toLowerCase());
  lastMetaPositionSyncSec = -1;
  saveLastChannelMetadataToCache(ch);
  renderUpNextQueue();
  updateChannelNotifyButtonUi();
  renderLiveGuideNowWatchingBar();
  loadStream(ch.url, isMoviePlaying);
  trackWebTrafficEvent('stream_play', { channelUrl: ch.url, channelName: ch.name });
  if (recordHistory) addToContinueWatching(ch);
  else renderContinueWatching();
}

function playChannel(index, recordHistory = true) {
  const list = getCurrentChannelList();
  if (index < 0 || index >= list.length) return;
  if (errorRetryTimer) {
    clearInterval(errorRetryTimer);
    errorRetryTimer = null;
  }
  playChannelFromList(list[index], index, recordHistory);
}

function retryViaProxyOrShowError(originalUrl, isMovie) {
  if (!directAttemptFailed && PROXY_URL) {
    directAttemptFailed = true;
    setTimeout(() => loadStream(originalUrl, isMovie), 150);
  } else {
    playerLoader.style.display = 'none';
    setChannelHealthStatus(originalUrl, 'offline', { clientPolled: true });
    showError();
    directAttemptFailed = false;
  }
}

function loadStream(url, isMovie) {
  playerLoader.style.display = 'flex';
  errorDisplay.style.display = 'none';
  playerPoster.style.display = 'none';
  document.getElementById('bufferingIndicator').classList.remove('show');
  document.getElementById('qualityBadge').classList.remove('show');
  document.getElementById('resumeBadge').classList.remove('show');
  disableSubtitles();

  progressFill.style.width = '0%';
  progressThumb.style.left = '0%';
  currentTimeEl.textContent = '00:00';
  durationTimeEl.textContent = '00:00';

  destroyActivePlayers();

  const playUrl = directAttemptFailed && PROXY_URL
    ? `${PROXY_URL}?url=${encodeURIComponent(url)}`
    : url;

  if (isFlvUrl(playUrl) && typeof flvjs !== 'undefined' && flvjs.isSupported()) {
    flvPlayer = flvjs.createPlayer({
      type: 'flv',
      url: playUrl,
      isLive: !isMovie,
      enableStashBuffer: true,
      stashInitialSize: 128,
    });
    flvPlayer.attachMediaElement(video);
    flvPlayer.load();
    flvPlayer.play().catch(() => {});
    flvPlayer.on(flvjs.Events.ERROR, () => retryViaProxyOrShowError(url, isMovie));
  } else if (isHlsUrl(playUrl) && typeof Hls !== 'undefined' && Hls.isSupported()) {
    const lowData = localStorage.getItem('sf_lowdata') === 'true';
    const inAndroidWebView = Boolean(window.AndroidADMxTV);
    hlsPlayer = new Hls({
      enableWorker: !inAndroidWebView,
      lowLatencyMode: !isMovie,
      startFragPrefetch: !inAndroidWebView,
      maxBufferLength: (lowData || inAndroidWebView) ? 10 : 30,
      maxMaxBufferLength: (lowData || inAndroidWebView) ? 20 : 60,
      backBufferLength: inAndroidWebView ? 8 : 15,
      liveSyncDurationCount: 3,
      liveMaxLatencyDurationCount: 8,
      fragLoadingMaxRetry: 4,
      manifestLoadingMaxRetry: 3,
      levelLoadingMaxRetry: 3,
      fragLoadingRetryDelay: 700,
      capLevelToPlayerSize: true,
      startLevel: lowData ? 0 : -1,
    });

    hlsPlayer.loadSource(playUrl);
    hlsPlayer.attachMedia(video);

    hlsPlayer.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
      playerLoader.style.display = 'none';
      if (lowData && data.levels && data.levels.length > 0) {
        hlsPlayer.currentLevel = 0;
      }
      handleStreamReady(url, isMovie, hlsPlayer.levels);
    });

    hlsPlayer.on(Hls.Events.LEVEL_SWITCHED, () => {
      updateQualityBadge();
      buildQualityMenu(hlsPlayer ? hlsPlayer.levels : null);
    });

    hlsPlayer.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => buildAudioTrackMenu());

    hlsPlayer.on(Hls.Events.ERROR, (_, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        hlsPlayer.recoverMediaError();
        return;
      }
      retryViaProxyOrShowError(url, isMovie);
    });
  } else {
    video.src = playUrl;
    video.preload = 'auto';
    video.onloadedmetadata = () => {
      playerLoader.style.display = 'none';
      handleStreamReady(url, isMovie, null);
    };
    video.onerror = () => retryViaProxyOrShowError(url, isMovie);
  }

  loadTimeoutId = setTimeout(() => {
    if (playerLoader.style.display === 'flex' && video.readyState < 2) {
      retryViaProxyOrShowError(url, isMovie);
    }
  }, 15000);
}

function handleStreamReady(url, isMovie, levels) {
  clearTimeout(loadTimeoutId);
  playerLoader.style.display = 'none';
  setChannelHealthStatus(url, 'live', { clientPolled: true });

  if (isMovie) {
    const saved = playbackPositions[url];
    if (saved && saved.position > 10 && saved.duration && saved.position < saved.duration - 10) {
      document.getElementById('resumeTime').textContent = formatTime(saved.position);
      document.getElementById('resumeBadge').classList.add('show');
      setTimeout(() => document.getElementById('resumeBadge').classList.remove('show'), 5500);
    }
  }

  if (localStorage.getItem('sf_autoplay') !== 'false' && localStorage.getItem('sf_lock') !== 'true') {
    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
      updateVolIcon();
    });
  }

  updatePlayPause();
  buildQualityMenu(levels);
  updateQualityBadge();
  buildAudioTrackMenu();
  buildCCMenu();
}

function updateQualityBadge() {
  const badge = document.getElementById('qualityBadge');
  let height = 0;
  if (hlsPlayer && hlsPlayer.levels && hlsPlayer.currentLevel >= 0 && hlsPlayer.levels[hlsPlayer.currentLevel]) {
    height = hlsPlayer.levels[hlsPlayer.currentLevel].height || 0;
  } else if (video.videoHeight) {
    height = video.videoHeight;
  }

  if (height >= 2160) badge.textContent = '4K';
  else if (height >= 1080) badge.textContent = 'FHD';
  else if (height >= 720) badge.textContent = 'HD';
  else if (height >= 480) badge.textContent = 'SD';
  else if (height > 0) badge.textContent = `${height}p`;
  else {
    badge.classList.remove('show');
    return;
  }
  badge.classList.add('show');
}

function showError() {
  errorDisplay.style.display = 'flex';
  const autoSkip = localStorage.getItem('sf_autoskip') === 'true';

  if (autoSkip) {
    document.getElementById('errorAutoRetryText').style.display = 'block';
    document.getElementById('errorTryNextBtn').style.display = 'none';
    document.getElementById('errorReloadBtn').style.display = 'none';
    let countdown = 3;
    document.getElementById('errorCountdown').textContent = countdown;
    errorRetryTimer = setInterval(() => {
      countdown -= 1;
      document.getElementById('errorCountdown').textContent = countdown;
      if (countdown <= 0) {
        clearInterval(errorRetryTimer);
        const list = getCurrentChannelList();
        playChannel(currentIndex < list.length - 1 ? currentIndex + 1 : 0);
      }
    }, 1000);
  } else {
    document.getElementById('errorAutoRetryText').style.display = 'none';
    document.getElementById('errorTryNextBtn').style.display = 'inline-block';
    document.getElementById('errorReloadBtn').style.display = 'inline-block';
  }
}

function buildQualityMenu(levels) {
  const menu = document.getElementById('qualityMenu');
  menu.innerHTML = '';
  if (!hlsPlayer || !levels || levels.length <= 1) return;

  const auto = document.createElement('div');
  auto.className = 'quality-option' + (hlsPlayer.currentLevel === -1 ? ' active-q' : '');
  auto.innerHTML = '<i class="fas fa-magic"></i> <span class="q-res">Auto</span>';
  auto.onclick = () => {
    hlsPlayer.currentLevel = -1;
    menu.classList.remove('active');
    showToast('Quality: Auto');
  };
  menu.appendChild(auto);

  const indexed = levels.map((lvl, idx) => ({ lvl, idx })).sort((a, b) => (b.lvl.height || 0) - (a.lvl.height || 0));
  indexed.forEach(({ lvl, idx }) => {
    const opt = document.createElement('div');
    opt.className = 'quality-option' + (hlsPlayer.currentLevel === idx ? ' active-q' : '');
    const res = lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`;
    const bitrate = lvl.bitrate ? `${Math.round(lvl.bitrate / 1000)} kbps` : '';
    opt.innerHTML = `<span class="q-res">${res}</span><span class="q-bitrate">${bitrate}</span>`;
    opt.onclick = () => {
      hlsPlayer.currentLevel = idx;
      menu.classList.remove('active');
      showToast(`Quality: ${res}`);
    };
    menu.appendChild(opt);
  });
}

function buildAudioTrackMenu() {
  const menu = document.getElementById('audioTrackMenu');
  const btn = document.getElementById('audioTrackBtn');
  const title = menu.querySelector('.track-menu-title');
  menu.innerHTML = '';
  if (title) menu.appendChild(title);

  if (!isMoviePlaying) {
    btn.style.display = 'none';
    return;
  }
  btn.style.display = '';

  const hlsTracks = hlsPlayer && hlsPlayer.audioTracks ? hlsPlayer.audioTracks : [];
  if (hlsTracks.length > 0) {
    hlsTracks.forEach((t, idx) => {
      const active = hlsPlayer.audioTrack === idx;
      const opt = document.createElement('div');
      opt.className = 'track-option' + (active ? ' active-track' : '');
      opt.textContent = (active ? '● ' : '○ ') + (t.name || t.lang || `Audio ${idx + 1}`);
      opt.onclick = () => {
        hlsPlayer.audioTrack = idx;
        menu.classList.remove('active');
        showToast(`Audio: ${t.name || t.lang || idx + 1}`);
        buildAudioTrackMenu();
      };
      menu.appendChild(opt);
    });
    return;
  }

  const def = document.createElement('div');
  def.className = 'track-option active-track';
  def.textContent = '● Default Audio';
  menu.appendChild(def);
}

// Custom Subtitle Engine
let subCues = [];
let subOn = false;
let subName = '';
let subRafId = null;
const subDiv = document.getElementById('subtitleOverlay');

function subTime(s) {
  const clean = s.trim().replace(',', '.');
  const p = clean.split(':');
  if (p.length === 3) return (+p[0]) * 3600 + (+p[1]) * 60 + parseFloat(p[2]);
  if (p.length === 2) return (+p[0]) * 60 + parseFloat(p[1]);
  return parseFloat(clean) || 0;
}

function parseSubs(raw) {
  const cues = [];
  const text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    .replace(/^WEBVTT[^\n]*\n/, '')
    .replace(/NOTE[^\n]*\n[\s\S]*?\n\n/g, '');
  const blocks = text.split('\n\n');
  for (let b = 0; b < blocks.length; b++) {
    const lines = blocks[b].trim().split('\n');
    const timeLine = lines.findIndex((l) => l.includes('-->'));
    if (timeLine === -1) continue;
    const parts = lines[timeLine].split('-->');
    if (parts.length < 2) continue;
    const start = subTime(parts[0]);
    const end = subTime(parts[1].replace(/\s+(position|align|size|line|vertical):.*$/i, ''));
    if (Number.isNaN(start) || Number.isNaN(end) || start >= end) continue;
    const txt = lines.slice(timeLine + 1).join('\n').trim().replace(/<[^>]*>/g, '');
    if (txt) cues.push({ s: start, e: end, t: txt });
  }
  return cues;
}

function subLoop() {
  if (!subOn || subCues.length === 0) {
    subDiv.innerHTML = '';
    return;
  }
  const ct = video.currentTime;
  let txt = '';
  for (let i = 0; i < subCues.length; i++) {
    if (ct >= subCues[i].s && ct <= subCues[i].e) { txt = subCues[i].t; break; }
    if (subCues[i].s > ct + 5) break;
  }
  subDiv.innerHTML = txt ? `<span>${escapeHtml(txt).replace(/\n/g, '<br>')}</span>` : '';
  subRafId = requestAnimationFrame(subLoop);
}

function subStart() {
  cancelAnimationFrame(subRafId);
  if (subOn && subCues.length > 0) subRafId = requestAnimationFrame(subLoop);
}

function disableSubtitles() {
  subOn = false;
  subCues = [];
  subName = '';
  subDiv.innerHTML = '';
  cancelAnimationFrame(subRafId);
}

function loadSubText(text, label) {
  const cues = parseSubs(text);
  if (cues.length === 0) { showToast('No valid subtitle cues found'); return; }
  cues.sort((a, b) => a.s - b.s);
  subCues = cues;
  subOn = true;
  subName = label;
  showToast(`${label} loaded (${cues.length} lines)`);
  subStart();
  buildCCMenu();
}

function buildCCMenu() {
  const menu = document.getElementById('ccMenu');
  const btn = document.getElementById('ccBtn');
  const titleEl = menu.querySelector('.track-menu-title');
  menu.innerHTML = '';
  if (titleEl) menu.appendChild(titleEl);
  if (!isMoviePlaying) { btn.style.display = 'none'; return; }
  btn.style.display = '';

  const off = document.createElement('div');
  off.className = 'track-option' + (!subOn ? ' active-track' : '');
  off.textContent = (!subOn ? '● ' : '○ ') + 'Off';
  off.onclick = () => { disableSubtitles(); menu.classList.remove('active'); showToast('Subtitles off'); buildCCMenu(); };
  menu.appendChild(off);

  if (subName) {
    const cur = document.createElement('div');
    cur.className = 'track-option' + (subOn ? ' active-track' : '');
    cur.textContent = (subOn ? '● ' : '○ ') + subName;
    cur.onclick = () => { subOn = true; subStart(); menu.classList.remove('active'); buildCCMenu(); };
    menu.appendChild(cur);
  }

  const fileOpt = document.createElement('div');
  fileOpt.className = 'track-option';
  fileOpt.textContent = '+ Load subtitle file (.srt/.vtt)';
  fileOpt.onclick = () => {
    menu.classList.remove('active');
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.srt,.vtt,.txt,.sub';
    inp.onchange = () => {
      if (!inp.files[0]) return;
      const r = new FileReader();
      r.onload = () => loadSubText(r.result, inp.files[0].name.replace(/\.[^.]+$/, ''));
      r.readAsText(inp.files[0]);
    };
    inp.click();
  };
  menu.appendChild(fileOpt);
}

function buildSpeedMenu() {
  const popup = document.getElementById('speedPopup');
  popup.innerHTML = '';
  [0.5, 0.75, 1.0, 1.25, 1.5, 2.0].forEach((s) => {
    const opt = document.createElement('div');
    opt.className = 'speed-opt' + (video.playbackRate === s ? ' active' : '');
    opt.textContent = s === 1 ? 'Normal' : `${s}x`;
    opt.onclick = () => {
      video.playbackRate = s;
      popup.classList.remove('active');
      showToast(`Speed: ${s === 1 ? 'Normal' : `${s}x`}`);
      buildSpeedMenu();
    };
    popup.appendChild(opt);
  });
}

function updatePlayPause() {
  document.querySelector('#playPauseBtn i').className = video.paused ? 'fas fa-play' : 'fas fa-pause';
}

function updateVolIcon() {
  const muteBtn = document.getElementById('muteBtn');
  muteBtn.querySelector('i').className = (video.muted || video.volume === 0)
    ? 'fas fa-volume-mute'
    : video.volume < 0.5 ? 'fas fa-volume-down' : 'fas fa-volume-up';
}

function showToast(msg) {
  const t = document.getElementById('toastBox');
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(t._tm);
  t._tm = setTimeout(() => { t.style.opacity = '0'; }, 2200);
}

function selectModalTab(tabName) {
  document.querySelectorAll('.modal-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tabName));
  document.getElementById('tabPlaylist').style.display = tabName === 'playlist' ? 'block' : 'none';
  document.getElementById('tabSingle').style.display = tabName === 'single' ? 'block' : 'none';
  document.getElementById('tabSettings').style.display = tabName === 'settings' ? 'block' : 'none';
}
function openAddPlaylistModal(tabName = 'playlist') {
  selectModalTab(tabName);
  document.getElementById('addPlaylistModal').classList.add('show');
  if (tabName === 'playlist') loadStudioQuickPlaylists();
}
function closeAddPlaylistModal() { document.getElementById('addPlaylistModal').classList.remove('show'); }

async function loadStudioQuickPlaylists() {
  const box = document.getElementById('studioUserPlaylistsBox');
  if (!box) return;
  box.innerHTML = '<span style="font-size:12px;color:#94a3b8;">Loading Studio playlists…</span>';
  try {
    const headers = {};
    let endpoint = 'https://ipxtv.xup.workers.dev/api/playlists/public?limit=6';
    if (fbUser && typeof fbUser.getIdToken === 'function') {
      const tok = await fbUser.getIdToken().catch(() => '');
      if (tok) {
        headers.Authorization = `Bearer ${tok}`;
        endpoint = 'https://ipxtv.xup.workers.dev/api/playlists';
      }
    }
    const res = await fetch(endpoint, { headers, cache: 'no-store' });
    const json = await res.json();
    const list = Array.isArray(json.playlists) ? json.playlists.slice(0, 6) : [];
    if (!list.length) {
      box.innerHTML = '<span style="font-size:12px;color:#94a3b8;">No Studio playlists yet — tap Open Studio above to create one!</span>';
      return;
    }
    box.innerHTML = '';
    list.forEach((p) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'modal-btn';
      row.style.cssText = 'background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.28);padding:8px 10px;text-align:left;display:flex;justify-content:space-between;align-items:center;font-size:12.5px;';
      row.innerHTML = `<span>${escapeHtml(p.name)}</span><small style="color:#67e8f9;">${p.enabledCount || p.channelCount || 0} ch</small>`;
      row.onclick = () => {
        closeAddPlaylistModal();
        loadCustomPlaylist({
          id: `studio_${p.id}`,
          name: p.name,
          url: (p.urls && p.urls.m3u) || `https://axtv.xup.workers.dev/p/${p.id}/index.m3u`
        });
      };
      box.appendChild(row);
    });
  } catch (_) {
    box.innerHTML = '<span style="font-size:12px;color:#94a3b8;">Studio playlists unavailable offline.</span>';
  }
}

async function togglePictureInPicture() {
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await video.requestPictureInPicture();
  } catch (_) {
    showToast('Picture-in-Picture unavailable');
  }
}

function savePlaylist() {
  const name = document.getElementById('playlistName').value.trim();
  const url = document.getElementById('playlistUrl').value.trim();
  const image = document.getElementById('playlistImage').value.trim();
  if (!name || !url) { showToast('Please enter playlist name and URL'); return; }

  const playlist = { id: Date.now().toString(), name, url, image };
  customPlaylists.push(playlist);
  localStorage.setItem('sf_playlists', JSON.stringify(customPlaylists));

  document.getElementById('playlistName').value = '';
  document.getElementById('playlistUrl').value = '';
  document.getElementById('playlistImage').value = '';
  closeAddPlaylistModal();
  renderCustomPlaylists();
  showToast('Playlist saved');
  loadCustomPlaylist(playlist);
}

async function toggleFullscreen() {
  const c = document.getElementById('playerContainer');
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
  } else {
    try {
      await c.requestFullscreen();
      if (screen.orientation && screen.orientation.lock) {
        try { await screen.orientation.lock('landscape'); } catch (_) {}
      }
    } catch (_) {}
  }
}

function bindVideoListeners() {
  video.addEventListener('timeupdate', () => {
    if (!isMoviePlaying) return;
    const current = video.currentTime;
    const duration = video.duration;
    if (duration && duration > 60) {
      const pct = (current / duration) * 100;
      progressFill.style.width = `${pct}%`;
      progressThumb.style.left = `${pct}%`;
      currentTimeEl.textContent = formatTime(current);
      durationTimeEl.textContent = formatTime(duration);
      if (Math.floor(current) % 5 === 0) {
        playbackPositions[currentVideoUrl] = { position: current, duration };
        localStorage.setItem('sf_positions', JSON.stringify(playbackPositions));
        renderContinueWatching();
        const floored = Math.floor(current);
        if (floored % 15 === 0 && floored !== lastMetaPositionSyncSec) {
          lastMetaPositionSyncSec = floored;
          const activeList = getCurrentChannelList();
          const currentCh = activeList[currentIndex];
          if (currentCh && currentCh.url === currentVideoUrl) {
            saveLastChannelMetadataToCache(currentCh, { position: current, duration });
          }
        }
      }
    }
  });

  video.addEventListener('progress', () => {
    if (!isMoviePlaying || !video.duration || video.buffered.length === 0) return;
    const bufferedEnd = video.buffered.end(video.buffered.length - 1);
    progressBuffered.style.width = `${(bufferedEnd / video.duration) * 100}%`;
  });

  video.addEventListener('waiting', () => document.getElementById('bufferingIndicator').classList.add('show'));
  video.addEventListener('playing', () => {
    clearTimeout(loadTimeoutId);
    playerLoader.style.display = 'none';
    document.getElementById('bufferingIndicator').classList.remove('show');
    updatePlayPause();
  });
  video.addEventListener('play', () => { updatePlayPause(); subStart(); });
  video.addEventListener('pause', () => { updatePlayPause(); cancelAnimationFrame(subRafId); });
  video.addEventListener('seeked', subStart);
}

function setupEvents() {
  const mainAppEl = document.getElementById('mainApp');
  if (mainAppEl && !mainAppEl.dataset.interactionBound) {
    mainAppEl.dataset.interactionBound = '1';
    mainAppEl.addEventListener('click', (e) => {
      const target = e.target && e.target.closest ? e.target.closest(
        '.category-nav li, .top-nav-pill, .playlist-card, #aiFindBtn, #headerSettingsBtn, #addPlaylistBtn, #sleepOpenBtn, #liveGuideTabBtn, #liveGuideViewAllBtn, #shareAppLinkBtn, #pollNowBtn, #playerSettingsTriggerBtn'
      ) : null;
      if (!target) return;
      trackWebTrafficEvent('interaction', { action: target.id || target.dataset.category || target.dataset.topCategory || 'web_ui_click' });
    }, { passive: true });
  }
  const brandLink = document.getElementById('brandReloadLink');
  if (brandLink) {
    brandLink.onclick = (e) => {
      e.preventDefault();
      location.reload();
    };
  }
  document.getElementById('cloudSyncBtn').onclick = () => handleCloudSyncButton(false);
  document.getElementById('settingsCloudSyncBtn').onclick = () => handleCloudSyncButton(true);

  const shareAppLinkBtn = document.getElementById('shareAppLinkBtn');
  const shareAppLinkText = document.getElementById('shareAppLinkText');
  if (shareAppLinkText) {
    shareAppLinkText.textContent = `App Link: ${APP_URL.replace(/^https?:\/\//, '')}`;
  }
  if (shareAppLinkBtn) {
    shareAppLinkBtn.onclick = async () => {
      try {
        if (navigator.share) {
          await navigator.share({ title: 'ADMxTV', url: APP_URL });
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(APP_URL);
          showToast(`Copied ${APP_URL}`);
        } else {
          showToast(APP_URL);
        }
      } catch (_) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(APP_URL).then(() => showToast(`Copied ${APP_URL}`)).catch(() => {});
        }
      }
    };
  }
  document.getElementById('addPlaylistBtn').onclick = () => openAddPlaylistModal('playlist');
  document.getElementById('cancelPlaylistBtn').onclick = closeAddPlaylistModal;
  document.getElementById('savePlaylistBtn').onclick = savePlaylist;
  document.getElementById('sleepOpenBtn').onclick = () => document.getElementById('sleepModal').classList.add('show');

  const openSettingsModal = () => openAddPlaylistModal('settings');
  const headerSettingsBtn = document.getElementById('headerSettingsBtn');
  const playerSettingsTriggerBtn = document.getElementById('playerSettingsTriggerBtn');
  if (headerSettingsBtn) headerSettingsBtn.onclick = openSettingsModal;
  if (playerSettingsTriggerBtn) playerSettingsTriggerBtn.onclick = openSettingsModal;
  const closeModalHeaderBtn = document.getElementById('closeModalHeaderBtn');
  if (closeModalHeaderBtn) closeModalHeaderBtn.onclick = closeAddPlaylistModal;

  const myFavCard = document.getElementById('myFavoritesSummaryCard');
  if (myFavCard) {
    myFavCard.onclick = () => filterChannels('favorites', 1);
    myFavCard.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        filterChannels('favorites', 1);
      }
    };
  }
  const myPlaylistsAddBtn = document.getElementById('myPlaylistsAddBtn');
  if (myPlaylistsAddBtn) myPlaylistsAddBtn.onclick = () => openAddPlaylistModal('playlist');

  const viewAllBtn = document.getElementById('liveGuideViewAllBtn');
  if (viewAllBtn) {
    viewAllBtn.onclick = () => {
      viewAllExpanded = !viewAllExpanded;
      viewAllBtn.innerHTML = viewAllExpanded
        ? 'Compact View <i class="fas fa-compress-alt"></i>'
        : 'View All <i class="fas fa-arrow-right"></i>';
      refreshCurrentChannelGrid(1);
    };
  }

  const pollNowBtn = document.getElementById('pollNowBtn');
  if (pollNowBtn) {
    pollNowBtn.onclick = () => {
      showToast('Checking live stream status...');
      pollVisibleChannelStatuses(true);
    };
  }

  // Zero-Credit 4-Tier AI Channel Finder & BYOK Stream Analyzer
  const aiResultBanner = document.getElementById('aiResultBanner');
  const aiResultBadge = document.getElementById('aiResultBadge');
  const aiResultTitle = document.getElementById('aiResultTitle');
  const aiResultBody = document.getElementById('aiResultBody');
  const aiResultCloseBtn = document.getElementById('aiResultCloseBtn');
  if (aiResultCloseBtn && aiResultBanner) {
    aiResultCloseBtn.onclick = () => { aiResultBanner.hidden = true; };
  }

  let byokOpenedFromLiveTranslate = false;

  function normalizeGeminiApiKey(rawKey) {
    return String(rawKey || '')
      .replace(/[\u200B-\u200D\uFEFF\r\n\t]/g, '')
      .trim()
      .replace(/^['"`]+|['"`]+$/g, '')
      .trim();
  }

  function isValidGeminiApiKey(key) {
    return normalizeGeminiApiKey(key).length > 0;
  }

  function explainGeminiKeyValidationError(rawKey) {
    return normalizeGeminiApiKey(rawKey).length === 0
      ? 'Please paste your API key first.'
      : '';
  }

  function getUserGeminiKey() {
    try {
      const k = normalizeGeminiApiKey(localStorage.getItem(USER_GEMINI_KEY_STORAGE) || '');
      return isValidGeminiApiKey(k) ? k : '';
    } catch (_) {
      return '';
    }
  }

  function saveUserGeminiKey(rawKey) {
    const clean = normalizeGeminiApiKey(rawKey);
    if (!clean) {
      try { localStorage.removeItem(USER_GEMINI_KEY_STORAGE); } catch (_) {}
      if (window.AndroidADMxTV && typeof window.AndroidADMxTV.saveUserGeminiKey === 'function') {
        try { window.AndroidADMxTV.saveUserGeminiKey(''); } catch (_) {}
      }
      updateSettingsByokUi();
      return '';
    }
    if (!isValidGeminiApiKey(clean)) {
      return null;
    }
    try { localStorage.setItem(USER_GEMINI_KEY_STORAGE, clean); } catch (_) {}
    if (window.AndroidADMxTV && typeof window.AndroidADMxTV.saveUserGeminiKey === 'function') {
      try { window.AndroidADMxTV.saveUserGeminiKey(clean); } catch (_) {}
    }
    updateSettingsByokUi();
    return clean;
  }

  function maskGeminiKey(key) {
    if (!key || key.length < 10) return key || '';
    return `${key.slice(0, 6)}••••••${key.slice(-4)}`;
  }

  function updateSettingsByokUi() {
    const key = getUserGeminiKey();
    const badge = document.getElementById('settingsByokBadge');
    const input = document.getElementById('settingsByokInput');
    const clearBtn = document.getElementById('settingsByokClearBtn');
    const knowledgeStatus = document.getElementById('settingsAiKnowledgeStatus');
    if (badge) {
      badge.textContent = key ? 'ACTIVE (BYOK)' : 'NOT SET';
      badge.classList.toggle('on', Boolean(key));
    }
    if (input) {
      input.value = '';
      input.placeholder = key ? `Saved: ${maskGeminiKey(key)}` : 'Paste your API key';
    }
    if (clearBtn) {
      clearBtn.hidden = !key;
    }
    if (knowledgeStatus) {
      const synCount = Object.keys(globalAiKnowledge.synonyms || {}).length;
      const learnedCount =
        Object.keys(globalAiKnowledge.learnedQueries || {}).length +
        Object.keys(localLearnedAiQueries || {}).length;
      knowledgeStatus.textContent = `Global AI Index: ${synCount} intents • ${learnedCount} learned`;
    }
  }

  function openAiByokModal(query, options = {}) {
    pendingAiFindQuery = query;
    byokOpenedFromLiveTranslate = Boolean(options && options.fromLiveTranslate);
    const modal = document.getElementById('aiByokModal');
    const keyInput = document.getElementById('aiByokKeyInput');
    const errHint = document.getElementById('aiByokErrorHint');
    const dontAsk = document.getElementById('aiByokDontAskCheck');
    if (keyInput) {
      keyInput.value = '';
      keyInput.type = 'password';
    }
    if (errHint) {
      errHint.hidden = true;
      errHint.textContent = '';
    }
    if (dontAsk) {
      dontAsk.checked = localStorage.getItem(BYOK_PROMPT_DISMISSED_KEY) === 'true';
    }
    if (modal) modal.classList.add('show');
  }

  function closeAiByokModal() {
    const modal = document.getElementById('aiByokModal');
    const errHint = document.getElementById('aiByokErrorHint');
    if (errHint) {
      errHint.hidden = true;
      errHint.textContent = '';
    }
    if (modal) modal.classList.remove('show');
  }

  function tokenizeAiQuery(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);
  }

  function parseAiJsonResponse(rawText) {
    const clean = String(rawText || '').trim();
    if (!clean) return null;
    try {
      return JSON.parse(clean);
    } catch (_) {
      const firstBrace = clean.indexOf('{');
      const lastBrace = clean.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        try {
          return JSON.parse(clean.slice(firstBrace, lastBrace + 1));
        } catch (__) {}
      }
      return null;
    }
  }

  function resolveCatalogChannelsByNames(names, pool) {
    const byLower = new Map();
    pool.forEach((ch) => {
      const lower = String(ch.name || '').toLowerCase();
      if (lower && !byLower.has(lower)) byLower.set(lower, ch);
    });
    const matched = [];
    const seenUrls = new Set();
    (Array.isArray(names) ? names : []).forEach((candidate) => {
      const candStr = String(candidate || '').trim();
      if (!candStr) return;
      const candLower = candStr.toLowerCase();
      const hit =
        byLower.get(candLower) ||
        pool.find((c) => {
          const n = String(c.name || '').toLowerCase();
          return n.includes(candLower) || candLower.includes(n);
        });
      if (hit && !seenUrls.has(hit.url)) {
        seenUrls.add(hit.url);
        matched.push(hit);
      }
    });
    return matched.slice(0, 8);
  }

  function runTier1LocalSmartSearch(rawQuery, pool) {
    const qLower = String(rawQuery || '').trim().toLowerCase();
    const baseSynonyms = {
      cricket: ['sports', 't sports', 'gtv', 'star sports', 'ptv', 'willow', 'ten', 'sony'],
      football: ['sports', 'bein', 'espn', 'sky', 'premier', 'fox', 'sony'],
      match: ['sports', 'live', 't sports', 'star', 'ptv'],
      news: ['news', 'somoy', 'jamuna', 'ekattor', 'bbc', 'cnn', 'al jazeera', '24'],
      cartoon: ['kids', 'nick', 'disney', 'cartoon', 'pogo', 'duronto', 'anime'],
      kids: ['kids', 'cartoon', 'disney', 'nick', 'pogo', 'duronto'],
      music: ['music', 'mtv', 'vh1', '9xm', 'gan', 'sangeet'],
      bangla: ['bangla', 'bd', 'somoy', 'jamuna', 'channel i', 'atn', 'ntv', 'rtv', 'gtv'],
      movie: ['movie', 'cinema', 'film', 'hbo', 'star gold', 'sony max', 'zee cinema'],
    };

    if (!qLower) {
      const top = [...pool]
        .sort((a, b) => {
          let sa = 0;
          let sb = 0;
          if (a.isLive) sa += 4;
          if (b.isLive) sb += 4;
          if (isFavoriteName(a.name)) sa += 6;
          if (isFavoriteName(b.name)) sb += 6;
          if (getChannelHealthStatus(a.url) === 'live') sa += 3;
          if (getChannelHealthStatus(b.url) === 'live') sb += 3;
          return sb - sa;
        })
        .slice(0, 6);
      return {
        channels: top,
        summary: 'Recommended Live & Trending Channels',
        tierLabel: 'LOCAL SMART',
        tierClass: '',
      };
    }

    // Check learned cache (device-local first, then global GitHub knowledge pack)
    const learnedMap = {
      ...(globalAiKnowledge.learnedQueries || {}),
      ...(localLearnedAiQueries || {}),
    };
    const exactLearned = learnedMap[qLower];
    if (exactLearned && Array.isArray(exactLearned.channels) && exactLearned.channels.length > 0) {
      const cachedHits = resolveCatalogChannelsByNames(exactLearned.channels, pool);
      if (cachedHits.length > 0) {
        const isLocalCache = Boolean(localLearnedAiQueries[qLower]);
        return {
          channels: cachedHits,
          summary: `Instant match from ${isLocalCache ? 'your cached AI memory' : 'Global AI Knowledge'} for "${rawQuery}"`,
          tierLabel: isLocalCache ? 'LOCAL AI CACHE' : 'GLOBAL KNOWLEDGE',
          tierClass: '',
        };
      }
    }

    const rawTokens = tokenizeAiQuery(qLower);
    const mergedSynonyms = { ...baseSynonyms, ...(globalAiKnowledge.synonyms || {}) };
    const expandedTokens = new Set(rawTokens);

    rawTokens.forEach((tok) => {
      Object.entries(mergedSynonyms).forEach(([k, syns]) => {
        if (tok === k || (tok.length >= 3 && (tok.includes(k) || k.includes(tok)))) {
          (Array.isArray(syns) ? syns : []).forEach((s) => expandedTokens.add(String(s).toLowerCase()));
        }
      });
    });

    // Check group keywords from global knowledge
    const groupChannels = new Set();
    Object.entries(globalAiKnowledge.groupKeywords || {}).forEach(([gName, chNames]) => {
      if (rawTokens.some((tok) => gName.includes(tok))) {
        (Array.isArray(chNames) ? chNames : []).forEach((n) => groupChannels.add(String(n).toLowerCase()));
      }
    });

    const scored = pool.map((ch) => {
      const nameL = String(ch.name || '').toLowerCase();
      const groupL = String(ch.group || '').toLowerCase();
      let score = 0;
      if (nameL.includes(qLower)) score += 14;
      if (groupL.includes(qLower)) score += 9;
      if (groupChannels.has(nameL)) score += 5;
      expandedTokens.forEach((tok) => {
        if (nameL.includes(tok)) score += 5;
        if (groupL.includes(tok)) score += 4;
      });
      if (score > 0 && getChannelHealthStatus(ch.url) === 'live') score += 2;
      return { ch, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const strong = scored.filter((x) => x.score >= 4).slice(0, 8).map((x) => x.ch);
    if (strong.length > 0) {
      return {
        channels: strong,
        summary: `Zero-credit smart matches for "${rawQuery}"`,
        tierLabel: 'LOCAL SMART',
        tierClass: '',
      };
    }
    return null;
  }

  function buildCompactCatalogForAi(pool, rawQuery) {
    const tokens = tokenizeAiQuery(rawQuery);
    const ranked = [...pool]
      .map((ch) => {
        const hay = `${ch.name} ${ch.group}`.toLowerCase();
        const boost = tokens.reduce((acc, t) => acc + (hay.includes(t) ? 5 : 0), 0);
        return { ch, boost };
      })
      .sort((a, b) => b.boost - a.boost)
      .slice(0, 180)
      .map((x) => `${x.ch.name} [${x.ch.group || 'TV'}${x.ch.isMovie ? ', Movie' : ''}]`);
    return ranked.join('\n');
  }

  async function tryTier2ChromeBuiltInAi(rawQuery, pool) {
    const lmApi = window.LanguageModel || (window.ai && window.ai.languageModel);
    if (!lmApi || typeof lmApi.create !== 'function') return null;
    let session = null;
    try {
      if (typeof lmApi.availability === 'function') {
        const avail = await lmApi.availability();
        if (avail !== 'available' && avail !== 'readily') return null;
      } else if (typeof lmApi.capabilities === 'function') {
        const cap = await lmApi.capabilities();
        if (!cap || (cap.available !== 'readily' && cap.available !== 'available')) return null;
      }
      session = await lmApi.create({
        systemPrompt: 'You match IPTV channel requests against a catalog. Reply strictly in JSON: {"summary":"...","keywords":["..."],"matchedChannels":["exact channel name"]}.',
      });
      const compact = buildCompactCatalogForAi(pool, rawQuery);
      const reply = await session.prompt(
        `Query: "${rawQuery}"\nPick up to 8 exact channel names from the list below:\n${compact}`
      );
      const parsed = parseAiJsonResponse(reply);
      if (!parsed || !Array.isArray(parsed.matchedChannels)) return null;
      const matched = resolveCatalogChannelsByNames(parsed.matchedChannels, pool);
      if (matched.length === 0) return null;
      return {
        channels: matched,
        summary: String(parsed.summary || `On-device AI matches for "${rawQuery}"`),
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : tokenizeAiQuery(rawQuery),
        tierLabel: 'ON-DEVICE AI',
        tierClass: '',
        sourceKey: 'chrome_ai',
      };
    } catch (_) {
      return null;
    } finally {
      if (session && typeof session.destroy === 'function') {
        try { session.destroy(); } catch (_) {}
      }
    }
  }

  async function callUserByokGeminiJson(userKey, promptText) {
    const models = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'];
    let lastError = null;
    for (const modelName of models) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
        const res = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': userKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: promptText }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          }),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          lastError = new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 120)}`);
          if (res.status === 400 || res.status === 401 || res.status === 403) {
            throw lastError;
          }
          continue;
        }
        const json = await res.json();
        const text =
          json &&
          json.candidates &&
          json.candidates[0] &&
          json.candidates[0].content &&
          json.candidates[0].content.parts &&
          json.candidates[0].content.parts[0] &&
          json.candidates[0].content.parts[0].text;
        if (text) return text;
      } catch (err) {
        lastError = err;
        if (err && /HTTP (400|401|403)/.test(String(err.message))) throw err;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError || new Error('Unable to reach Gemini API with your key.');
  }

  async function tryTier3UserByokSearch(rawQuery, pool, userKey) {
    const compact = buildCompactCatalogForAi(pool, rawQuery);
    const prompt = `You are ADMxTV's international IPTV channel finder.\nUser query: "${rawQuery}"\nReturn strict JSON ONLY: {"summary":"1 short sentence","keywords":["3 to 8 lowercase intent keywords"],"matchedChannels":["up to 8 exact names from Catalog"]}.\n\nCatalog:\n${compact}`;
    const rawJson = await callUserByokGeminiJson(userKey, prompt);
    const parsed = parseAiJsonResponse(rawJson);
    if (!parsed) throw new Error('Invalid JSON returned by your Gemini key.');
    const matched = resolveCatalogChannelsByNames(parsed.matchedChannels || [], pool);
    return {
      channels: matched,
      summary: String(parsed.summary || `AI matches using your personal Gemini key`),
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : tokenizeAiQuery(rawQuery),
      tierLabel: 'YOUR GEMINI KEY',
      tierClass: 'byok',
      sourceKey: 'byok',
    };
  }

  async function tryTier4FirebaseAiFallback(rawQuery, pool) {
    const ready = await ensureFirebaseInitialized();
    if (!ready || !fbSdk || !fbSdk.appMod) return null;
    try {
      const aiMod = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js');
      const app = fbSdk.appMod.getApps().length > 0 ? fbSdk.appMod.getApp() : null;
      if (!app || typeof aiMod.getAI !== 'function' || typeof aiMod.getGenerativeModel !== 'function') {
        return null;
      }
      const backend = typeof aiMod.GoogleAIBackend === 'function' ? new aiMod.GoogleAIBackend() : undefined;
      const aiInstance = backend ? aiMod.getAI(app, { backend }) : aiMod.getAI(app);
      const compact = buildCompactCatalogForAi(pool, rawQuery);
      const prompt = `You are ADMxTV's IPTV channel finder.\nUser query: "${rawQuery}"\nReturn strict JSON ONLY: {"summary":"1 short sentence","keywords":["3 to 8 lowercase intent keywords"],"matchedChannels":["up to 8 exact names from Catalog"]}.\n\nCatalog:\n${compact}`;

      const modelNames = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
      for (const modelName of modelNames) {
        try {
          const model = aiMod.getGenerativeModel(aiInstance, {
            model: modelName,
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          });
          const res = await model.generateContent(prompt);
          const rawText = res && res.response && typeof res.response.text === 'function' ? res.response.text() : '';
          const parsed = parseAiJsonResponse(rawText);
          if (parsed && Array.isArray(parsed.matchedChannels)) {
            const matched = resolveCatalogChannelsByNames(parsed.matchedChannels, pool);
            if (matched.length > 0) {
              return {
                channels: matched,
                summary: String(parsed.summary || `Learned & matched via Cloud AI for "${rawQuery}"`),
                keywords: Array.isArray(parsed.keywords) ? parsed.keywords : tokenizeAiQuery(rawQuery),
                tierLabel: 'CLOUD AI LEARNED',
                tierClass: 'cloud',
                sourceKey: 'firebase_ai',
              };
            }
          }
        } catch (_) {}
      }
    } catch (_) {}
    return null;
  }

  async function saveAndShareAiDiscovery(rawQuery, result) {
    if (!result || !Array.isArray(result.channels) || result.channels.length === 0) return;
    const displayQuery = String(rawQuery || '').trim().slice(0, 100);
    const normalizedQuery = displayQuery.toLowerCase();
    if (normalizedQuery.length < 2) return;

    const cleanKeywords = [...new Set(
      (result.keywords || tokenizeAiQuery(normalizedQuery))
        .map((k) => String(k || '').toLowerCase().trim())
        .filter((k) => k.length >= 2 && k.length <= 40)
    )].slice(0, 12);
    if (cleanKeywords.length === 0) cleanKeywords.push(...tokenizeAiQuery(normalizedQuery).slice(0, 6));
    if (cleanKeywords.length === 0) cleanKeywords.push(normalizedQuery.slice(0, 32));

    const matchedNames = result.channels.map((c) => String(c.name || '').trim()).filter(Boolean).slice(0, 12);
    if (matchedNames.length === 0) return;

    // 1. Save locally so future lookups are 0 API cost immediately
    localLearnedAiQueries[normalizedQuery] = {
      keywords: cleanKeywords,
      channels: matchedNames,
      source: result.sourceKey || 'byok',
      updatedAt: Date.now(),
    };
    try {
      const keys = Object.keys(localLearnedAiQueries);
      if (keys.length > 120) {
        keys
          .sort((a, b) => (localLearnedAiQueries[a].updatedAt || 0) - (localLearnedAiQueries[b].updatedAt || 0))
          .slice(0, keys.length - 120)
          .forEach((oldKey) => { delete localLearnedAiQueries[oldKey]; });
      }
      localStorage.setItem(AI_LEARNED_LOCAL_KEY, JSON.stringify(localLearnedAiQueries));
      updateSettingsByokUi();
    } catch (_) {}

    // 2. Relay zero-PII discovery to Firestore pool + singleton index for GitHub Actions global sync
    try {
      const ready = await ensureFirebaseInitialized();
      if (!ready || !fbDb || !fbSdk || !fbSdk.fsMod) return;
      const { fsMod } = fbSdk;
      const hashHex = (await sha256Hex(normalizedQuery)).slice(0, 32);
      const poolId = `q_${hashHex}`;
      const poolRef = fsMod.doc(fbDb, 'ai_knowledge_pool', poolId);
      const source = ['byok', 'firebase_ai', 'chrome_ai'].includes(result.sourceKey) ? result.sourceKey : 'byok';

      const snap = await fsMod.getDoc(poolRef).catch(() => null);
      if (snap && snap.exists()) {
        const curHits = Number((snap.data() || {}).hits) || 1;
        await fsMod.updateDoc(poolRef, {
          displayQuery,
          intentKeywords: cleanKeywords,
          matchedChannels: matchedNames,
          source,
          hits: curHits + 1,
          updatedAt: fsMod.serverTimestamp(),
        }).catch(() => {});
      } else {
        await fsMod.setDoc(poolRef, {
          normalizedQuery,
          displayQuery,
          intentKeywords: cleanKeywords,
          matchedChannels: matchedNames,
          source,
          hits: 1,
          updatedAt: fsMod.serverTimestamp(),
        }).catch(() => {});
      }

      const indexRef = fsMod.doc(fbDb, 'ai_knowledge_index', 'latest');
      const idxSnap = await fsMod.getDoc(indexRef).catch(() => null);
      let existingArr = [];
      if (idxSnap && idxSnap.exists()) {
        try {
          const parsed = JSON.parse((idxSnap.data() || {}).entriesJson || '[]');
          if (Array.isArray(parsed)) existingArr = parsed;
        } catch (_) {}
      }
      const nextEntry = {
        q: normalizedQuery,
        kw: cleanKeywords.slice(0, 8),
        ch: matchedNames.slice(0, 8),
        src: source,
        ts: Date.now(),
      };
      const filtered = existingArr.filter((e) => e && e.q !== normalizedQuery);
      filtered.unshift(nextEntry);
      let capped = filtered.slice(0, 40);
      let serialized = JSON.stringify(capped);
      while (serialized.length > 23500 && capped.length > 1) {
        capped = capped.slice(0, capped.length - 1);
        serialized = JSON.stringify(capped);
      }
      await fsMod.setDoc(indexRef, {
        entriesJson: serialized,
        updatedAt: fsMod.serverTimestamp(),
      }).catch(() => {});
    } catch (_) {}
  }

  function renderAiSearchResultBanner({ rawQuery, summary, channels, tierLabel, tierClass }) {
    if (!aiResultBanner || !aiResultTitle || !aiResultBody || !aiResultBadge) return;
    aiResultBadge.innerHTML = '<i class="fas fa-wand-magic-sparkles"></i> AI FIND';
    aiResultTitle.innerHTML = `${escapeHtml(summary)} <span class="ai-result-tier-pill ${escapeHtml(tierClass || '')}">${escapeHtml(tierLabel || 'LOCAL SMART')}</span>`;
    aiResultBody.innerHTML = '';
    if (!channels || channels.length === 0) {
      aiResultBody.innerHTML = `<div style="font-size:12px;color:#94a3b8">No catalog match found for "${escapeHtml(rawQuery)}". Try a broader sport, language, or channel keyword.</div>`;
    } else {
      channels.forEach((ch) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'ai-pick-chip';
        const st = getChannelHealthStatus(ch.url);
        chip.innerHTML = `<span class="up-next-status-dot ${st}"></span> ${escapeHtml(ch.name)} <span style="font-size:10px;color:#94a3b8">(${escapeHtml(ch.group || 'TV')})</span>`;
        chip.onclick = () => {
          const list = getCurrentChannelList();
          const idx = list.findIndex((item) => item.url === ch.url);
          playChannelFromList(ch, idx >= 0 ? idx : 0);
        };
        aiResultBody.appendChild(chip);
      });
    }
    aiResultBanner.hidden = false;
  }

  async function runWebSmartAiFind(options = {}) {
    const skipPromptCheck = Boolean(options && options.skipPromptCheck);
    const forceByok = Boolean(options && options.forceByok);
    const rawQuery = (typeof options.overrideQuery === 'string'
      ? options.overrideQuery
      : document.getElementById('channelSearch').value
    ).trim();

    if (window.AndroidADMxTV && typeof window.AndroidADMxTV.openAiSearch === 'function') {
      if (rawQuery) saveSearchHistoryTerm(rawQuery);
      window.AndroidADMxTV.openAiSearch(rawQuery);
      return;
    }

    const pool = dedupeByKey(
      [...allChannels, ...movieChannels, ...customPlaylistChannels],
      (ch) => `${ch.name}_${ch.url}`
    );
    if (pool.length === 0) {
      showToast('Catalog still loading...');
      return;
    }

    if (rawQuery) saveSearchHistoryTerm(rawQuery);

    const userKey = getUserGeminiKey();
    if (!skipPromptCheck && !userKey && rawQuery && localStorage.getItem(BYOK_PROMPT_DISMISSED_KEY) !== 'true') {
      openAiByokModal(rawQuery);
      return;
    }

    // Tier 1: Zero-Credit Local Smart Search + Global GitHub Knowledge Base
    const tier1 = !forceByok ? runTier1LocalSmartSearch(rawQuery, pool) : null;
    if (tier1 && (!userKey || tokenizeAiQuery(rawQuery).length < 3 || !rawQuery)) {
      renderAiSearchResultBanner({
        rawQuery,
        summary: tier1.summary,
        channels: tier1.channels,
        tierLabel: tier1.tierLabel,
        tierClass: tier1.tierClass,
      });
      if (rawQuery) refreshCurrentChannelGrid(1);
      return;
    }

    // Show non-blocking loading banner while checking Chrome AI / BYOK / Cloud Fallback
    if (aiResultBanner && aiResultTitle && aiResultBody && aiResultBadge) {
      aiResultBadge.innerHTML = '<i class="fas fa-spinner fa-spin"></i> AI FIND';
      aiResultTitle.textContent = userKey
        ? `Asking your Gemini key for "${rawQuery}"...`
        : `Checking on-device & global AI for "${rawQuery}"...`;
      aiResultBody.innerHTML = '';
      aiResultBanner.hidden = false;
    }

    // Tier 2: Chrome Built-in On-Device AI (0 credits)
    if (!forceByok && !userKey) {
      const tier2 = await tryTier2ChromeBuiltInAi(rawQuery, pool);
      if (tier2 && tier2.channels.length > 0) {
        renderAiSearchResultBanner({
          rawQuery,
          summary: tier2.summary,
          channels: tier2.channels,
          tierLabel: tier2.tierLabel,
          tierClass: tier2.tierClass,
        });
        saveAndShareAiDiscovery(rawQuery, tier2);
        if (rawQuery) refreshCurrentChannelGrid(1);
        return;
      }
    }

    // Tier 3: User's Own Personal Gemini Key (BYOK — 0 developer credits)
    if (userKey) {
      try {
        const tier3 = await tryTier3UserByokSearch(rawQuery, pool, userKey);
        if (tier3.channels.length > 0) {
          renderAiSearchResultBanner({
            rawQuery,
            summary: tier3.summary,
            channels: tier3.channels,
            tierLabel: tier3.tierLabel,
            tierClass: tier3.tierClass,
          });
          saveAndShareAiDiscovery(rawQuery, tier3);
          if (rawQuery) refreshCurrentChannelGrid(1);
          return;
        }
        if (tier1) {
          renderAiSearchResultBanner({
            rawQuery,
            summary: tier1.summary,
            channels: tier1.channels,
            tierLabel: tier1.tierLabel,
            tierClass: tier1.tierClass,
          });
          if (rawQuery) refreshCurrentChannelGrid(1);
          return;
        }
      } catch (err) {
        showToast(err && err.message ? err.message : 'Your Gemini key call failed; checking free fallback');
        if (tier1) {
          renderAiSearchResultBanner({
            rawQuery,
            summary: tier1.summary,
            channels: tier1.channels,
            tierLabel: tier1.tierLabel,
            tierClass: tier1.tierClass,
          });
          if (rawQuery) refreshCurrentChannelGrid(1);
          return;
        }
      }
    }

    // Tier 4: Automatic Firebase AI Logic Fallback ONLY on 0 local/on-device matches (teaches global index)
    if (aiResultTitle) {
      aiResultTitle.textContent = `No local match yet — asking Cloud AI & teaching global index...`;
    }
    const tier4 = await tryTier4FirebaseAiFallback(rawQuery, pool);
    if (tier4 && tier4.channels.length > 0) {
      renderAiSearchResultBanner({
        rawQuery,
        summary: tier4.summary,
        channels: tier4.channels,
        tierLabel: tier4.tierLabel,
        tierClass: tier4.tierClass,
      });
      saveAndShareAiDiscovery(rawQuery, tier4);
      showToast('Learned new AI search intent for global catalog!');
      if (rawQuery) refreshCurrentChannelGrid(1);
      return;
    }

    // Final graceful empty state (or fallback to any broad token matches)
    const fallbackPicks = tier1 ? tier1.channels : [];
    renderAiSearchResultBanner({
      rawQuery,
      summary: fallbackPicks.length > 0 ? tier1.summary : `No exact catalog match for "${rawQuery}"`,
      channels: fallbackPicks,
      tierLabel: 'LOCAL SMART',
      tierClass: '',
    });
    if (rawQuery) refreshCurrentChannelGrid(1);
  }

  async function runWebStreamAnalyze() {
    const ch = activePlayingChannel || getCurrentChannelList()[currentIndex];
    if (window.AndroidADMxTV && typeof window.AndroidADMxTV.analyzeCurrentChannel === 'function') {
      window.AndroidADMxTV.analyzeCurrentChannel(ch ? ch.name : 'Live Stream', ch ? ch.group : 'TV');
      return;
    }
    if (!ch) {
      showToast('Play a channel first to analyze');
      return;
    }
    const format = isFlvUrl(ch.url) ? 'FLV Live' : isHlsUrl(ch.url) ? 'HLS Adaptive (.m3u8)' : 'Progressive MP4';
    const resStr = video.videoWidth && video.videoHeight ? `${video.videoWidth}x${video.videoHeight}` : 'Detecting...';
    const st = getChannelHealthStatus(ch.url).toUpperCase();
    const healthInfo = streamStatusMap[ch.url] || {};
    const latency = healthInfo.latencyMs ? `${healthInfo.latencyMs} ms` : 'Real-time';
    const levelsCount = hlsPlayer && Array.isArray(hlsPlayer.levels) ? hlsPlayer.levels.length : 1;
    let bufferedSec = 0;
    try {
      if (video.buffered && video.buffered.length > 0) {
        bufferedSec = Math.max(0, video.buffered.end(video.buffered.length - 1) - video.currentTime).toFixed(1);
      }
    } catch (_) {}

    const userKey = getUserGeminiKey();
    if (aiResultBanner && aiResultTitle && aiResultBody && aiResultBadge) {
      aiResultBadge.innerHTML = '<i class="fas fa-chart-column"></i> STREAM ANALYZE';
      aiResultTitle.innerHTML = `${escapeHtml(ch.name)} • ${escapeHtml(ch.group || 'TV')} <span class="ai-result-tier-pill ${userKey ? 'byok' : ''}">${userKey ? 'YOUR GEMINI KEY' : 'TELEMETRY'}</span>`;
      aiResultBody.innerHTML = `
        <div class="ai-diag-grid">
          <div class="ai-diag-card"><span>Stream Status</span><strong>${escapeHtml(st)} (${escapeHtml(latency)})</strong></div>
          <div class="ai-diag-card"><span>Protocol</span><strong>${escapeHtml(format)}</strong></div>
          <div class="ai-diag-card"><span>Resolution &amp; Tracks</span><strong>${escapeHtml(resStr)} &bull; ${levelsCount} lvl</strong></div>
          <div class="ai-diag-card"><span>Buffer Health</span><strong>${escapeHtml(String(bufferedSec))}s ahead</strong></div>
        </div>
        <div class="ai-insight-note" id="aiStreamInsightNote">${
          userKey
            ? '<i class="fas fa-spinner fa-spin"></i> Asking your personal Gemini key for broadcast &amp; stream context...'
            : 'Add your personal free Gemini key in <strong>Settings &rarr; Personal Gemini Key (BYOK)</strong> for AI broadcast insights at 0 developer cost.'
        }</div>`;
      aiResultBanner.hidden = false;
    }

    if (userKey) {
      try {
        const insightPrompt = `Give a 2-sentence helpful viewer overview for IPTV channel "${ch.name}" (Category: ${ch.group || 'TV'}, Type: ${ch.isMovie ? 'Movie/VOD' : 'Live TV'}, Protocol: ${format}, Status: ${st}). Return JSON: {"insight":"..."}`;
        const raw = await callUserByokGeminiJson(userKey, insightPrompt);
        const parsed = parseAiJsonResponse(raw);
        const noteEl = document.getElementById('aiStreamInsightNote');
        if (noteEl && parsed && parsed.insight) {
          noteEl.textContent = parsed.insight;
        }
      } catch (err) {
        const noteEl = document.getElementById('aiStreamInsightNote');
        if (noteEl) {
          noteEl.textContent = `Could not fetch Gemini insight (${err && err.message ? err.message : 'network error'}).`;
        }
      }
    }
  }

  // Bind Settings BYOK card & Smart AI Setup Modal
  updateSettingsByokUi();
  const settingsByokSaveBtn = document.getElementById('settingsByokSaveBtn');
  const settingsByokClearBtn = document.getElementById('settingsByokClearBtn');
  const settingsByokInput = document.getElementById('settingsByokInput');
  const settingsByokToggleVisBtn = document.getElementById('settingsByokToggleVisBtn');
  if (settingsByokToggleVisBtn && settingsByokInput) {
    settingsByokToggleVisBtn.onclick = () => {
      const show = settingsByokInput.type === 'password';
      settingsByokInput.type = show ? 'text' : 'password';
      settingsByokToggleVisBtn.innerHTML = show ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
    };
  }
  if (settingsByokSaveBtn && settingsByokInput) {
    settingsByokSaveBtn.onclick = () => {
      const raw = settingsByokInput.value;
      if (!String(raw || '').trim()) {
        showToast('Please paste your API key first (or tap Clear to remove saved key)');
        settingsByokInput.focus();
        return;
      }
      const saved = saveUserGeminiKey(raw);
      if (saved === null || !saved) {
        showToast(explainGeminiKeyValidationError(raw));
        settingsByokInput.focus();
      } else {
        showToast('Personal Gemini key saved on this device');
      }
    };
  }
  if (settingsByokClearBtn) {
    settingsByokClearBtn.onclick = () => {
      saveUserGeminiKey('');
      showToast('Personal Gemini key removed');
    };
  }

  const aiByokCloseBtn = document.getElementById('aiByokCloseBtn');
  const aiByokToggleVisBtn = document.getElementById('aiByokToggleVisBtn');
  const aiByokSaveAndSearchBtn = document.getElementById('aiByokSaveAndSearchBtn');
  const aiByokSkipFreeBtn = document.getElementById('aiByokSkipFreeBtn');
  const aiByokModalEl = document.getElementById('aiByokModal');
  const aiByokKeyInputEl = document.getElementById('aiByokKeyInput');
  const aiByokErrorHintEl = document.getElementById('aiByokErrorHint');

  if (aiByokKeyInputEl && aiByokErrorHintEl) {
    aiByokKeyInputEl.oninput = () => {
      aiByokErrorHintEl.hidden = true;
      aiByokErrorHintEl.textContent = '';
    };
  }
  if (aiByokCloseBtn) aiByokCloseBtn.onclick = closeAiByokModal;
  if (aiByokModalEl) {
    aiByokModalEl.onclick = (e) => {
      if (e.target === aiByokModalEl) closeAiByokModal();
    };
  }
  if (aiByokToggleVisBtn) {
    aiByokToggleVisBtn.onclick = () => {
      const inp = document.getElementById('aiByokKeyInput');
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      aiByokToggleVisBtn.innerHTML = show ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
    };
  }
  if (aiByokSaveAndSearchBtn) {
    aiByokSaveAndSearchBtn.onclick = () => {
      const inp = document.getElementById('aiByokKeyInput');
      const rawVal = inp ? inp.value : '';
      if (!String(rawVal || '').trim()) {
        const msg = explainGeminiKeyValidationError('');
        if (aiByokErrorHintEl) {
          aiByokErrorHintEl.textContent = msg;
          aiByokErrorHintEl.hidden = false;
        }
        showToast(msg);
        if (inp) inp.focus();
        return;
      }
      const saved = saveUserGeminiKey(rawVal);
      if (!saved) {
        const msg = explainGeminiKeyValidationError(rawVal);
        if (aiByokErrorHintEl) {
          aiByokErrorHintEl.textContent = msg;
          aiByokErrorHintEl.hidden = false;
        }
        showToast(msg);
        if (inp) inp.focus();
        return;
      }
      const dontAsk = document.getElementById('aiByokDontAskCheck');
      if (dontAsk && dontAsk.checked) {
        try { localStorage.setItem(BYOK_PROMPT_DISMISSED_KEY, 'true'); } catch (_) {}
      }
      const resumeLiveTranslate = byokOpenedFromLiveTranslate;
      const q = pendingAiFindQuery !== null ? pendingAiFindQuery : document.getElementById('channelSearch').value.trim();
      pendingAiFindQuery = null;
      byokOpenedFromLiveTranslate = false;
      closeAiByokModal();
      showToast('Gemini key saved locally!');
      if (resumeLiveTranslate) {
        openLiveTranslateModal();
        startLiveTranslationSession();
      } else if (q) {
        runWebSmartAiFind({ skipPromptCheck: true, forceByok: true, overrideQuery: q });
      }
    };
  }
  if (aiByokSkipFreeBtn) {
    aiByokSkipFreeBtn.onclick = () => {
      const dontAsk = document.getElementById('aiByokDontAskCheck');
      if (dontAsk) {
        try {
          localStorage.setItem(BYOK_PROMPT_DISMISSED_KEY, dontAsk.checked ? 'true' : 'false');
        } catch (_) {}
      }
      const q = pendingAiFindQuery !== null ? pendingAiFindQuery : document.getElementById('channelSearch').value.trim();
      pendingAiFindQuery = null;
      byokOpenedFromLiveTranslate = false;
      closeAiByokModal();
      if (q) {
        runWebSmartAiFind({ skipPromptCheck: true, overrideQuery: q });
      }
    };
  }

  window.__admxtvRefreshByokUi = updateSettingsByokUi;

  const aiSearchBtn = document.getElementById('aiSearchBtn');
  const notifyBtn = document.getElementById('channelNotifyBtn');
  if (aiSearchBtn) {
    aiSearchBtn.style.display = 'inline-flex';
    aiSearchBtn.onclick = () => runWebSmartAiFind();
  }
  if (notifyBtn) {
    notifyBtn.style.display = 'inline-flex';
    notifyBtn.onclick = toggleCurrentChannelNotification;
    updateChannelNotifyButtonUi();
  }

  setupEpgEvents();

  // Real-Time Speech-to-Speech Live Translation (Android Bridge -> Native Firebase AI Live, Browser -> BYOK WebSocket)
  const ltModal = document.getElementById('liveTranslateModal');
  const ltCloseBtn = document.getElementById('ltCloseBtn');
  const ltToggleBtn = document.getElementById('ltToggleBtn');
  const ltClearBtn = document.getElementById('ltClearBtn');
  const ltStatusPill = document.getElementById('ltStatusPill');
  const ltSourceLang = document.getElementById('ltSourceLang');
  const ltTargetLang = document.getElementById('ltTargetLang');
  const ltVoiceSelect = document.getElementById('ltVoiceSelect');
  const ltInputEl = document.getElementById('ltInputTranscript');
  const ltOutputEl = document.getElementById('ltOutputTranscript');

  const ltState = {
    active: false,
    ws: null,
    micStream: null,
    captureCtx: null,
    captureNode: null,
    playbackCtx: null,
    nextPlayTime: 0,
    activeSources: [],
    inputText: '',
    outputText: '',
  };

  function setLtStatus(label, cls = '') {
    if (!ltStatusPill) return;
    ltStatusPill.textContent = label;
    ltStatusPill.className = `lt-status-pill${cls ? ` ${cls}` : ''}`;
  }

  function flushLtPlaybackQueue() {
    ltState.activeSources.forEach((src) => {
      try { src.stop(0); } catch (_) {}
      try { src.disconnect(); } catch (_) {}
    });
    ltState.activeSources = [];
    if (ltState.playbackCtx) {
      ltState.nextPlayTime = ltState.playbackCtx.currentTime;
    } else {
      ltState.nextPlayTime = 0;
    }
  }

  function downsampleTo16kPcm16(float32Buffer, inputSampleRate) {
    const targetRate = 16000;
    if (inputSampleRate === targetRate) {
      const pcm = new Int16Array(float32Buffer.length);
      for (let i = 0; i < float32Buffer.length; i += 1) {
        const s = Math.max(-1, Math.min(1, float32Buffer[i]));
        pcm[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      return new Uint8Array(pcm.buffer);
    }
    const ratio = inputSampleRate / targetRate;
    const outLen = Math.max(1, Math.floor(float32Buffer.length / ratio));
    const pcm = new Int16Array(outLen);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < outLen) {
      const nextOffsetBuffer = Math.min(float32Buffer.length, Math.round((offsetResult + 1) * ratio));
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer; i += 1) {
        accum += float32Buffer[i];
        count += 1;
      }
      const avg = count > 0 ? accum / count : 0;
      const clamped = Math.max(-1, Math.min(1, avg));
      pcm[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF;
      offsetResult += 1;
      offsetBuffer = nextOffsetBuffer;
    }
    return new Uint8Array(pcm.buffer);
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(bin);
  }

  function playPcm24kChunk(base64Data) {
    if (!base64Data) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ltState.playbackCtx) {
      ltState.playbackCtx = new AudioCtx({ sampleRate: 24000 });
      ltState.nextPlayTime = ltState.playbackCtx.currentTime;
    }
    const ctx = ltState.playbackCtx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const binary = atob(base64Data);
    const len = binary.length;
    const buf = new ArrayBuffer(len);
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < len; i += 1) bytes[i] = binary.charCodeAt(i);
    const int16 = new Int16Array(buf);
    if (int16.length === 0) return;
    const audioBuf = ctx.createBuffer(1, int16.length, 24000);
    const channelData = audioBuf.getChannelData(0);
    for (let i = 0; i < int16.length; i += 1) {
      channelData[i] = int16[i] / 32768.0;
    }
    const source = ctx.createBufferSource();
    source.buffer = audioBuf;
    source.connect(ctx.destination);
    const startAt = Math.max(ctx.currentTime + 0.02, ltState.nextPlayTime);
    source.start(startAt);
    ltState.nextPlayTime = startAt + audioBuf.duration;
    ltState.activeSources.push(source);
    source.onended = () => {
      ltState.activeSources = ltState.activeSources.filter((s) => s !== source);
    };
  }

  function stopLiveTranslationSession(reasonLabel = 'Ready') {
    ltState.active = false;
    flushLtPlaybackQueue();
    if (ltState.captureNode) {
      try { ltState.captureNode.disconnect(); } catch (_) {}
      ltState.captureNode = null;
    }
    if (ltState.captureCtx) {
      try { ltState.captureCtx.close(); } catch (_) {}
      ltState.captureCtx = null;
    }
    if (ltState.micStream) {
      ltState.micStream.getTracks().forEach((t) => {
        try { t.stop(); } catch (_) {}
      });
      ltState.micStream = null;
    }
    if (ltState.ws) {
      try { ltState.ws.close(); } catch (_) {}
      ltState.ws = null;
    }
    if (ltToggleBtn) {
      ltToggleBtn.classList.remove('active');
      ltToggleBtn.innerHTML = '<i class="fas fa-microphone"></i> Start Live Translation';
    }
    setLtStatus(reasonLabel, reasonLabel.toLowerCase().includes('error') ? 'error' : '');
  }

  window.__admxtvStopLiveTranslation = () => stopLiveTranslationSession('Ready');

  async function startLiveTranslationSession() {
    const userKey = getUserGeminiKey();
    if (!userKey) {
      closeLiveTranslateModal();
      openAiByokModal('', { fromLiveTranslate: true });
      showToast('Add your free Gemini key to run Live Voice Translation in browser');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setLtStatus('Mic Unsupported', 'error');
      showToast('Microphone capture is not supported in this browser');
      return;
    }

    stopLiveTranslationSession('Connecting');
    ltState.active = true;
    setLtStatus('Connecting...', 'connecting');
    if (ltToggleBtn) {
      ltToggleBtn.classList.add('active');
      ltToggleBtn.innerHTML = '<i class="fas fa-stop"></i> Stop Translation';
    }

    const srcLang = ltSourceLang ? ltSourceLang.value : 'Auto-detect';
    const tgtLang = ltTargetLang ? ltTargetLang.value : 'Bengali';
    const voiceName = ltVoiceSelect ? ltVoiceSelect.value : 'Aoede';

    try {
      ltState.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (micErr) {
      stopLiveTranslationSession('Mic Denied');
      showToast(micErr && micErr.message ? micErr.message : 'Microphone permission denied');
      return;
    }

    const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(userKey)}`;
    const ws = new WebSocket(wsUrl);
    ltState.ws = ws;

    ws.onopen = () => {
      if (!ltState.active) return;
      const setupPayload = {
        setup: {
          model: 'models/gemini-2.5-flash-native-audio-preview-12-2025',
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: {
            parts: [{
              text: `You are a simultaneous speech-to-speech translator. Listen to spoken ${srcLang} audio and immediately speak ONLY the natural, accurate translation in ${tgtLang}. Never answer questions or add commentary.`,
            }],
          },
        },
      };
      ws.send(JSON.stringify(setupPayload));
    };

    ws.onmessage = async (event) => {
      try {
        const rawText = event.data instanceof Blob ? await event.data.text() : String(event.data || '');
        if (!rawText) return;
        const msg = JSON.parse(rawText);
        if (msg.setupComplete) {
          setLtStatus('Live', 'live');
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          const capCtx = new AudioCtx({ sampleRate: 16000 });
          ltState.captureCtx = capCtx;
          const srcNode = capCtx.createMediaStreamSource(ltState.micStream);
          const procNode = capCtx.createScriptProcessor(2048, 1, 1);
          ltState.captureNode = procNode;
          procNode.onaudioprocess = (e) => {
            if (!ltState.active || !ltState.ws || ltState.ws.readyState !== WebSocket.OPEN) return;
            const samples = e.inputBuffer.getChannelData(0);
            const pcmBytes = downsampleTo16kPcm16(samples, capCtx.sampleRate);
            const b64 = bytesToBase64(pcmBytes);
            ltState.ws.send(JSON.stringify({
              realtimeInput: {
                mediaChunks: [{
                  mimeType: 'audio/pcm;rate=16000',
                  data: b64,
                }],
              },
            }));
          };
          srcNode.connect(procNode);
          procNode.connect(capCtx.destination);
          return;
        }
        const sc = msg.serverContent;
        if (!sc) return;
        if (sc.interrupted) {
          flushLtPlaybackQueue();
          setLtStatus('Listening', 'live');
        }
        if (sc.inputTranscription && sc.inputTranscription.text) {
          ltState.inputText = `${ltState.inputText} ${sc.inputTranscription.text}`.trim();
          if (ltInputEl) {
            ltInputEl.textContent = ltState.inputText;
            ltInputEl.scrollTop = ltInputEl.scrollHeight;
          }
        }
        if (sc.outputTranscription && sc.outputTranscription.text) {
          ltState.outputText = `${ltState.outputText} ${sc.outputTranscription.text}`.trim();
          if (ltOutputEl) {
            ltOutputEl.textContent = ltState.outputText;
            ltOutputEl.scrollTop = ltOutputEl.scrollHeight;
          }
        }
        if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
          sc.modelTurn.parts.forEach((part) => {
            const inline = part && part.inlineData;
            if (inline && inline.data && String(inline.mimeType || '').startsWith('audio/pcm')) {
              setLtStatus('Translating', 'live');
              playPcm24kChunk(inline.data);
            }
          });
        }
        if (sc.turnComplete && ltState.active) {
          setLtStatus('Live', 'live');
        }
      } catch (_) {}
    };

    ws.onerror = () => {
      if (ltState.active) {
        stopLiveTranslationSession('Connection Error');
        showToast('Live Translation connection failed. Verify your Gemini key.');
      }
    };

    ws.onclose = () => {
      if (ltState.active) {
        stopLiveTranslationSession('Disconnected');
      }
    };
  }

  function openLiveTranslateModal() {
    if (window.AndroidADMxTV && typeof window.AndroidADMxTV.openLiveTranslation === 'function') {
      try {
        window.AndroidADMxTV.openLiveTranslation();
        return;
      } catch (_) {}
    }
    if (ltModal) ltModal.classList.add('show');
  }

  function closeLiveTranslateModal() {
    stopLiveTranslationSession('Ready');
    if (ltModal) ltModal.classList.remove('show');
  }

  if (liveTranslateBtn) liveTranslateBtn.onclick = openLiveTranslateModal;
  if (ltCloseBtn) ltCloseBtn.onclick = closeLiveTranslateModal;
  if (ltModal) {
    ltModal.onclick = (e) => {
      if (e.target === ltModal) closeLiveTranslateModal();
    };
  }
  if (ltToggleBtn) {
    ltToggleBtn.onclick = () => {
      if (ltState.active) stopLiveTranslationSession('Ready');
      else startLiveTranslationSession();
    };
  }
  if (ltClearBtn) {
    ltClearBtn.onclick = () => {
      ltState.inputText = '';
      ltState.outputText = '';
      if (ltInputEl) ltInputEl.textContent = 'Tap Start Live Translation and speak near your mic...';
      if (ltOutputEl) ltOutputEl.textContent = 'Real-time translated audio and captions appear here.';
    };
  }

  document.getElementById('resumeBadge').onclick = () => {
    const saved = playbackPositions[currentVideoUrl];
    if (saved && saved.position) {
      video.currentTime = saved.position;
      document.getElementById('resumeBadge').classList.remove('show');
      showToast('Resumed playback');
    }
  };

  document.getElementById('errorTryNextBtn').onclick = () => {
    const list = getCurrentChannelList();
    playChannel(currentIndex < list.length - 1 ? currentIndex + 1 : 0);
  };
  document.getElementById('errorReloadBtn').onclick = () => playChannel(currentIndex);

  const defaults = {
    sf_autoskip: 'false',
    sf_autoplay: 'true',
    sf_watermark: 'true',
    sf_lowdata: 'false',
    sf_clock: 'false',
    sf_minimal_player: 'false',
    sf_lock: 'false',
    sf_preview_mode: 'logo',
  };
  Object.entries(defaults).forEach(([k, v]) => {
    if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
  });
  localStorage.setItem('sf_preview_mode', 'logo');

  function updateSettingBadge(id, key) {
    const on = localStorage.getItem(key) === 'true';
    const badge = document.getElementById(id);
    if (!badge) return;
    badge.textContent = on ? 'ON' : 'OFF';
    badge.classList.toggle('on', on);
  }
  function updateAllSettings() {
    updateSettingBadge('autoSkipStatus', 'sf_autoskip');
    updateSettingBadge('autoPlayStatus', 'sf_autoplay');
    updateSettingBadge('watermarkStatus', 'sf_watermark');
    updateSettingBadge('lowDataStatus', 'sf_lowdata');
    updateSettingBadge('clockStatus', 'sf_clock');
    updateSettingBadge('minimalPlayerStatus', 'sf_minimal_player');
    updateSettingBadge('profileMinimalPlayerStatus', 'sf_minimal_player');
    updateSettingBadge('lockStatus', 'sf_lock');
    const upNextAuto = document.getElementById('upNextAutoPlayToggle');
    if (upNextAuto) upNextAuto.checked = localStorage.getItem('sf_autoplay') === 'true';
    document.getElementById('watermark').style.display = localStorage.getItem('sf_watermark') === 'true' ? '' : 'none';
    document.getElementById('playerClock').classList.toggle('show', localStorage.getItem('sf_clock') === 'true');
    const pCont = document.getElementById('playerContainer');
    if (pCont) pCont.classList.toggle('minimal-player', localStorage.getItem('sf_minimal_player') === 'true');
  }
  updateAllSettings();
  renderSidebarPreview();

  const toggleKey = (key, label) => {
    const next = localStorage.getItem(key) !== 'true';
    localStorage.setItem(key, next ? 'true' : 'false');
    updateAllSettings();
    showToast(`${label} ${next ? 'enabled' : 'disabled'}`);
    return next;
  };

  document.getElementById('autoSkipToggle').onclick = () => toggleKey('sf_autoskip', 'Auto-skip');
  document.getElementById('autoPlayToggle').onclick = () => toggleKey('sf_autoplay', 'Auto-play');
  document.getElementById('watermarkToggle').onclick = () => toggleKey('sf_watermark', 'Watermark');
  document.getElementById('clockToggle').onclick = () => toggleKey('sf_clock', 'Player clock');
  const minPlayerToggle = document.getElementById('minimalPlayerToggle');
  if (minPlayerToggle) minPlayerToggle.onclick = () => toggleKey('sf_minimal_player', 'Minimal player mode');
  const profMinToggle = document.getElementById('profileMinimalPlayerToggle');
  if (profMinToggle) profMinToggle.onclick = () => toggleKey('sf_minimal_player', 'Minimal player mode');
  const upNextAutoEl = document.getElementById('upNextAutoPlayToggle');
  if (upNextAutoEl) {
    upNextAutoEl.onchange = () => {
      localStorage.setItem('sf_autoplay', upNextAutoEl.checked ? 'true' : 'false');
      updateAllSettings();
      showToast(`Auto-play ${upNextAutoEl.checked ? 'enabled' : 'disabled'}`);
    };
  }

  const handleLowDataToggle = () => {
    const on = toggleKey('sf_lowdata', 'Low data mode');
    if (hlsPlayer) hlsPlayer.currentLevel = on ? 0 : -1;
  };
  document.getElementById('lowDataToggle').onclick = handleLowDataToggle;

  const handleLockToggle = () => {
    const isOn = localStorage.getItem('sf_lock') === 'true';
    if (!isOn) {
      const pin = prompt('Set a 4-digit Parental PIN:');
      if (!pin || !/^\d{4}$/.test(pin)) { showToast('PIN must be 4 digits'); return; }
      localStorage.setItem('sf_pin', pin);
      localStorage.setItem('sf_lock', 'true');
    } else {
      localStorage.setItem('sf_lock', 'false');
      localStorage.removeItem('sf_pin');
    }
    updateAllSettings();
    showToast(localStorage.getItem('sf_lock') === 'true' ? 'Parental lock enabled' : 'Parental lock disabled');
  };
  document.getElementById('lockToggle').onclick = handleLockToggle;

  const pinBoxes = ['pin1', 'pin2', 'pin3', 'pin4'].map((id) => document.getElementById(id));
  pinBoxes.forEach((box, i) => {
    box.addEventListener('input', () => {
      if (box.value.length === 1 && i < 3) pinBoxes[i + 1].focus();
      if (i === 3 && box.value.length === 1) {
        const entered = pinBoxes.map((b) => b.value).join('');
        if (entered === (localStorage.getItem('sf_pin') || '0000')) {
          document.getElementById('lockOverlay').classList.remove('show');
          video.play().catch(() => {});
          showToast('Unlocked');
        } else {
          document.getElementById('lockMsg').textContent = 'Incorrect PIN';
          pinBoxes.forEach((b) => { b.value = ''; });
          pinBoxes[0].focus();
          setTimeout(() => { document.getElementById('lockMsg').textContent = ''; }, 2000);
        }
      }
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && i > 0) pinBoxes[i - 1].focus();
    });
  });

  document.getElementById('clearCacheBtn').onclick = () => {
    localStorage.removeItem('sf_tmdb');
    try { localStorage.removeItem(AI_KNOWLEDGE_CACHE_KEY); } catch (_) {}
    tmdbCache = {};
    if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller) {
      try {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_PORTAL_CACHES' });
      } catch (_) {}
    }
    showToast('Poster & portal cache cleared');
  };
  const clearContinueHistory = () => {
    localStorage.removeItem('sf_continue_watching');
    localStorage.removeItem('sf_recent');
    localStorage.removeItem('sf_positions');
    continueWatching = [];
    recentlyWatched = [];
    playbackPositions = {};
    renderContinueWatching();
    if (currentCategory === 'history') {
      refreshCurrentChannelGrid(1);
    }
    showToast('Watch history cleared');
  };
  document.getElementById('clearHistoryBtn').onclick = clearContinueHistory;
  const clearContinueBtn = document.getElementById('clearContinueBtn');
  if (clearContinueBtn) clearContinueBtn.onclick = clearContinueHistory;

  const statsBtn = document.getElementById('nowPlayingStatsBtn');
  const vspCloseBtn = document.getElementById('vspCloseBtn');
  const previewCardEl = document.getElementById('sidebarPreviewCard');
  const spcThumbWrap = document.getElementById('spcThumbWrap');
  const spcMuteBtn = document.getElementById('spcMuteBtn');
  const spcWatchBtn = document.getElementById('spcWatchBtn');
  const spcClearBtn = document.getElementById('spcClearBtn');
  if (statsBtn) {
    statsBtn.onclick = (e) => {
      e.stopPropagation();
      toggleViewerStatsPopover();
    };
  }
  if (vspCloseBtn) {
    vspCloseBtn.onclick = (e) => {
      e.stopPropagation();
      toggleViewerStatsPopover(false);
    };
  }
  document.addEventListener('click', (e) => {
    if (isViewerStatsPopoverOpen && !e.target.closest('#nowPlayingStatsWrap')) {
      toggleViewerStatsPopover(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isViewerStatsPopoverOpen) toggleViewerStatsPopover(false);
      if (previewedChannel) clearSidebarPreview();
    }
  });
  const popupBackdropEl = document.getElementById('previewPopupBackdrop');
  if (popupBackdropEl) {
    popupBackdropEl.addEventListener('click', (e) => {
      if (e.target === popupBackdropEl) {
        clearSidebarPreview();
      }
    });
  }
  const inlineMuteBtn = document.getElementById('inlinePreviewMuteBtn');
  const inlineCloseBtn = document.getElementById('inlinePreviewCloseBtn');
  if (inlineMuteBtn) {
    inlineMuteBtn.onclick = (e) => {
      e.stopPropagation();
      toggleSidebarPreviewMute();
    };
  }
  const inlineHostEl = document.getElementById('inlineCardPreviewHost');
  if (inlineHostEl) {
    inlineHostEl.addEventListener('pointerenter', () => {
      isPointerInsidePreviewCard = true;
      clearTimeout(previewHoverClearTimer);
    });
    inlineHostEl.addEventListener('pointerleave', () => {
      isPointerInsidePreviewCard = false;
      if (!isPreviewPinned && previewedChannel) {
        const currentUrl = previewedChannel.url;
        clearTimeout(previewHoverClearTimer);
        previewHoverClearTimer = setTimeout(() => {
          if (!isPointerInsidePreviewCard && !isPreviewPinned && previewedChannel && previewedChannel.url === currentUrl) {
            clearSidebarPreview();
          }
        }, 350);
      }
    });
  }
  if (inlineCloseBtn) {
    inlineCloseBtn.onclick = (e) => {
      e.stopPropagation();
      clearSidebarPreview();
    };
  }
  if (previewCardEl) {
    previewCardEl.addEventListener('pointerenter', () => {
      isPointerInsidePreviewCard = true;
      clearTimeout(previewHoverClearTimer);
    });
    previewCardEl.addEventListener('pointerleave', () => {
      isPointerInsidePreviewCard = false;
      if (!isPreviewPinned && previewedChannel) {
        const currentUrl = previewedChannel.url;
        clearTimeout(previewHoverClearTimer);
        previewHoverClearTimer = setTimeout(() => {
          if (!isPointerInsidePreviewCard && !isPreviewPinned && previewedChannel && previewedChannel.url === currentUrl) {
            clearSidebarPreview();
          }
        }, 400);
      }
    });
  }
  const watchPreviewedChannel = () => {
    if (!previewedChannel) return;
    const targetCh = previewedChannel;
    const list = getCurrentChannelList();
    const idx = list.findIndex((item) => item.url === targetCh.url);
    playChannelFromList(targetCh, idx >= 0 ? idx : 0);
  };
  if (spcThumbWrap) {
    spcThumbWrap.onclick = (e) => {
      if (e.target.closest('#spcMuteBtn')) return;
      if (previewedChannel && (!activePlayingChannel || previewedChannel.url !== activePlayingChannel.url)) {
        watchPreviewedChannel();
      }
    };
  }
  if (spcMuteBtn) {
    spcMuteBtn.onclick = (e) => {
      e.stopPropagation();
      toggleSidebarPreviewMute();
    };
  }
  if (spcWatchBtn) {
    spcWatchBtn.onclick = watchPreviewedChannel;
  }
  if (spcClearBtn) {
    spcClearBtn.onclick = () => clearSidebarPreview();
  }
  window.addEventListener('pagehide', leaveActiveChannelStats);
  window.addEventListener('beforeunload', leaveActiveChannelStats);

  document.getElementById('addPlaylistModal').onclick = (e) => { if (e.target.id === 'addPlaylistModal') closeAddPlaylistModal(); };
  document.querySelectorAll('.modal-tab').forEach((tab) => {
    tab.onclick = () => selectModalTab(tab.dataset.tab);
  });

  document.getElementById('playSingleBtn').onclick = () => {
    const url = document.getElementById('singleUrl').value.trim();
    if (!url) { showToast('Enter a stream URL'); return; }
    const filename = decodeURIComponent(url.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ').trim();
    const ch = {
      name: filename || 'Custom Stream',
      url,
      logo: DEFAULT_CHANNEL_LOGO,
      group: 'Custom',
      isLive: !/\.(mp4|mkv|webm)(\?|$)/i.test(url),
      isMovie: /\.(mp4|mkv|webm)(\?|$)/i.test(url),
    };
    closeAddPlaylistModal();
    document.getElementById('singleUrl').value = '';
    playChannelFromList(ch, 0);
  };

  document.getElementById('playPauseBtn').onclick = () => (video.paused ? video.play() : video.pause());
  document.getElementById('prevBtn').onclick = () => {
    const list = getCurrentChannelList();
    playChannel(currentIndex > 0 ? currentIndex - 1 : list.length - 1);
  };
  document.getElementById('nextBtn').onclick = () => {
    const list = getCurrentChannelList();
    playChannel(currentIndex < list.length - 1 ? currentIndex + 1 : 0);
  };
  document.getElementById('reloadStreamBtn').onclick = () => { playChannel(currentIndex); showToast('Reloading stream'); };
  document.getElementById('fullScreenBtn').onclick = toggleFullscreen;

  const volSlider = document.getElementById('volumeSlider');
  volSlider.oninput = () => { video.volume = parseFloat(volSlider.value); video.muted = false; updateVolIcon(); };
  document.getElementById('muteBtn').onclick = () => { video.muted = !video.muted; updateVolIcon(); };

  document.getElementById('qualityBtn').onclick = () => {
    document.getElementById('qualityMenu').classList.toggle('active');
    document.getElementById('audioTrackMenu').classList.remove('active');
    document.getElementById('ccMenu').classList.remove('active');
    document.getElementById('speedPopup').classList.remove('active');
  };
  document.getElementById('audioTrackBtn').onclick = () => {
    document.getElementById('audioTrackMenu').classList.toggle('active');
    document.getElementById('qualityMenu').classList.remove('active');
    document.getElementById('ccMenu').classList.remove('active');
    document.getElementById('speedPopup').classList.remove('active');
  };
  document.getElementById('ccBtn').onclick = () => {
    document.getElementById('ccMenu').classList.toggle('active');
    document.getElementById('qualityMenu').classList.remove('active');
    document.getElementById('audioTrackMenu').classList.remove('active');
    document.getElementById('speedPopup').classList.remove('active');
  };
  document.getElementById('speedBtn').onclick = () => {
    document.getElementById('speedPopup').classList.toggle('active');
    document.getElementById('qualityMenu').classList.remove('active');
    document.getElementById('audioTrackMenu').classList.remove('active');
    document.getElementById('ccMenu').classList.remove('active');
  };
  buildSpeedMenu();

  document.getElementById('screenshotBtn').onclick = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      const link = document.createElement('a');
      link.download = `admxtv-screenshot-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('Screenshot saved');
    } catch (_) {
      showToast('Screenshot blocked by stream CORS policy');
    }
  };

  document.getElementById('pipBtn').onclick = togglePictureInPicture;

  let fitIdx = 0;
  const fits = ['contain', 'cover', 'fill'];
  document.getElementById('screenSizeBtn').onclick = () => {
    fitIdx = (fitIdx + 1) % fits.length;
    video.style.objectFit = fits[fitIdx];
    showToast(`Aspect: ${fits[fitIdx].toUpperCase()}`);
  };

  // Seek bar
  const progressWrapper = document.getElementById('progressBarWrapper');
  const seekPreview = document.getElementById('seekPreview');
  let isSeeking = false;
  const getPct = (e) => {
    const rect = progressWrapper.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    return Math.max(0, Math.min(1, x / rect.width));
  };
  const seekTo = (e) => {
    if (!video.duration) return;
    const pct = getPct(e);
    video.currentTime = pct * video.duration;
    progressFill.style.width = `${pct * 100}%`;
    progressThumb.style.left = `${pct * 100}%`;
  };
  progressWrapper.addEventListener('mousedown', (e) => { isSeeking = true; seekTo(e); });
  progressWrapper.addEventListener('touchstart', (e) => { isSeeking = true; seekTo(e); }, { passive: true });
  document.addEventListener('mousemove', (e) => {
    if (isSeeking) seekTo(e);
    if (progressWrapper.matches(':hover') && video.duration) {
      const pct = getPct(e);
      seekPreview.textContent = formatTime(pct * video.duration);
      seekPreview.style.left = `${pct * 100}%`;
      seekPreview.style.display = 'block';
    }
  });
  progressWrapper.addEventListener('mouseleave', () => { if (!isSeeking) seekPreview.style.display = 'none'; });
  document.addEventListener('mouseup', () => { isSeeking = false; seekPreview.style.display = 'none'; });
  document.addEventListener('touchend', () => { isSeeking = false; });
  document.addEventListener('touchmove', (e) => { if (isSeeking) seekTo(e); }, { passive: true });

  // Controls auto-hide & tap/double-tap
  let controlsHideTimer = null;
  const playerBox = document.getElementById('playerContainer');
  function showControlsTimed() {
    const ctrl = document.getElementById('controls');
    ctrl.classList.add('show-controls');
    playerBox.classList.remove('hide-overlays');
    clearTimeout(controlsHideTimer);
    controlsHideTimer = setTimeout(() => {
      ctrl.classList.remove('show-controls');
      playerBox.classList.add('hide-overlays');
    }, 2400);
  }
  playerBox.addEventListener('mousemove', showControlsTimed);
  playerBox.addEventListener('touchstart', showControlsTimed, { passive: true });
  playerBox.classList.add('hide-overlays');

  let tapCount = 0;
  let tapTimer = null;
  document.getElementById('tapZone').addEventListener('click', (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const isLeft = x < rect.width / 3;
    const isRight = x > (rect.width * 2) / 3;

    tapCount += 1;
    if (tapCount === 1) {
      tapTimer = setTimeout(() => { tapCount = 0; showControlsTimed(); }, 250);
    } else if (tapCount === 2) {
      clearTimeout(tapTimer);
      tapCount = 0;
      if (isMoviePlaying) {
        if (isLeft) {
          video.currentTime = Math.max(0, video.currentTime - 10);
          document.getElementById('skipSecondsLeft').classList.add('show');
          setTimeout(() => document.getElementById('skipSecondsLeft').classList.remove('show'), 950);
        } else if (isRight) {
          video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
          document.getElementById('skipSecondsRight').classList.add('show');
          setTimeout(() => document.getElementById('skipSecondsRight').classList.remove('show'), 950);
        }
      } else {
        const list = getCurrentChannelList();
        if (isLeft && currentIndex > 0) {
          document.getElementById('skipRippleLeft').classList.add('show');
          setTimeout(() => document.getElementById('skipRippleLeft').classList.remove('show'), 500);
          playChannel(currentIndex - 1);
        } else if (isRight && currentIndex < list.length - 1) {
          document.getElementById('skipRippleRight').classList.add('show');
          setTimeout(() => document.getElementById('skipRippleRight').classList.remove('show'), 500);
          playChannel(currentIndex + 1);
        }
      }
    }
  });

  // Swipe gestures on touch: horizontal zaps channels, vertical opens/closes fullscreen suggested channels
  let touchStartX = 0;
  let touchStartY = 0;
  playerBox.addEventListener('touchstart', (e) => {
    if (!e.touches || !e.touches[0]) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  playerBox.addEventListener('touchend', (e) => {
    if (!e.changedTouches || !e.changedTouches[0]) return;
    if (e.target && e.target.closest && e.target.closest('#liveChatOverlay')) {
      const dxChat = e.changedTouches[0].clientX - touchStartX;
      const dyChat = e.changedTouches[0].clientY - touchStartY;
      if (dxChat > 70 && Math.abs(dxChat) > Math.abs(dyChat) * 1.25) {
        setLiveChatOpen(false);
      }
      return;
    }
    if (e.target && e.target.closest && e.target.closest('#fsSuggestSheet, #fsDrawer')) {
      const targetSheet = e.target.closest('#fsSuggestSheet');
      if (targetSheet && isPlayerFullscreen()) {
        const dySheet = e.changedTouches[0].clientY - touchStartY;
        const dxSheet = e.changedTouches[0].clientX - touchStartX;
        const trackEl = document.getElementById('fsSuggestTrack');
        const atTop = !trackEl || trackEl.scrollTop <= 2;
        if (Math.abs(dySheet) > 65 && Math.abs(dySheet) > Math.abs(dxSheet) * 1.35) {
          if (dySheet > 0 && atTop) {
            if (targetSheet.classList.contains('is-expanded')) {
              targetSheet.classList.remove('is-expanded');
              document.getElementById('fsSuggestExpandBtn')?.setAttribute('aria-pressed', 'false');
            } else {
              setFsSuggestOpen(false);
            }
          } else if (dySheet < 0 && e.target.closest('.fs-suggest-grabber, .fs-suggest-header')) {
            targetSheet.classList.add('is-expanded');
            document.getElementById('fsSuggestExpandBtn')?.setAttribute('aria-pressed', 'true');
          }
        }
      }
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (isPlayerFullscreen() && !isLiveChatOpen && Math.abs(dy) > 55 && Math.abs(dy) > Math.abs(dx) * 1.25) {
      if (dy < 0) {
        setFsSuggestOpen(true);
        return;
      }
      if (dy > 0 && playerBox.classList.contains('fs-suggest-open')) {
        setFsSuggestOpen(false);
        return;
      }
    }
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) {
        setLiveChatOpen(true);
        return;
      }
      if (isLiveChatOpen) {
        setLiveChatOpen(false);
        return;
      }
      if (!isMoviePlaying && !playerBox.classList.contains('fs-suggest-open') && currentIndex > 0) {
        playChannel(currentIndex - 1);
      }
    }
  }, { passive: true });

  // Categories, Top Nav Pills, sort, pagination, search & search history
  const searchInput = document.getElementById('channelSearch');
  const headerSearchInput = document.getElementById('headerChannelSearch');
  const clearSearchBtn = document.getElementById('clearSearchBtn');

  const syncSearchInputs = (value, sourceEl) => {
    if (sourceEl !== searchInput && searchInput) searchInput.value = value;
    if (sourceEl !== headerSearchInput && headerSearchInput) headerSearchInput.value = value;
    if (clearSearchBtn) clearSearchBtn.hidden = !value;
  };

  document.querySelectorAll('.category-nav li').forEach((li) => {
    li.onclick = () => {
      syncSearchInputs('', null);
      filterChannels(li.dataset.category, 1);
    };
  });
  document.querySelectorAll('.top-nav-pill').forEach((btn) => {
    btn.onclick = () => {
      syncSearchInputs('', null);
      filterChannels(btn.dataset.topCategory, 1);
      const gridEl = document.getElementById('channelGrid');
      if (gridEl && window.scrollY < 180) {
        gridEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };
  });

  document.getElementById('sortBtn').onclick = (e) => {
    e.stopPropagation();
    document.getElementById('sortMenu').classList.toggle('show');
  };
  document.querySelectorAll('.sort-option').forEach((opt) => {
    opt.onclick = () => {
      currentSort = opt.dataset.sort;
      document.querySelectorAll('.sort-option').forEach((o) => o.classList.toggle('active', o.dataset.sort === currentSort));
      document.getElementById('sortMenu').classList.remove('show');
      refreshCurrentChannelGrid(1);
    };
  });

  document.getElementById('prevPageBtn').onclick = () => {
    if (currentPage > 1) {
      refreshCurrentChannelGrid(currentPage - 1);
    }
  };
  document.getElementById('nextPageBtn').onclick = () => {
    const perPage = viewAllExpanded ? Math.min(72, Math.max(ITEMS_PER_PAGE, displayedChannels.length)) : ITEMS_PER_PAGE;
    const totalPages = Math.ceil(displayedChannels.length / perPage);
    if (currentPage < totalPages) {
      refreshCurrentChannelGrid(currentPage + 1);
    }
  };
  document.getElementById('jumpBtn').onclick = () => {
    const val = parseInt(document.getElementById('jumpInput').value, 10);
    if (val >= 1) {
      refreshCurrentChannelGrid(val);
      document.getElementById('jumpInput').value = '';
    }
  };
  document.getElementById('jumpInput').onkeydown = (e) => { if (e.key === 'Enter') document.getElementById('jumpBtn').click(); };

  const defaultSearchPlaceholder = searchInput.placeholder;
  const hideSearchDropdown = () => {
    const dd = document.getElementById('searchHistoryDropdown');
    if (dd) dd.hidden = true;
  };
  const showSearchDropdownIfHasHistory = () => {
    const dd = document.getElementById('searchHistoryDropdown');
    if (dd && searchHistory.length > 0) dd.hidden = false;
  };

  let channelSearchTimer = null;
  const scheduleChannelSearch = (fn) => {
    clearTimeout(channelSearchTimer);
    channelSearchTimer = setTimeout(() => {
      channelSearchTimer = null;
      fn();
    }, 250);
  };

  const applySearchTerm = (term, commitHistory = true) => {
    clearTimeout(channelSearchTimer);
    syncSearchInputs(term, null);
    if (commitHistory && term.trim()) saveSearchHistoryTerm(term);
    refreshCurrentChannelGrid(1);
    hideSearchDropdown();
  };
  window.__admxtvApplySearchTerm = applySearchTerm;

  const doSearch = (commitHistory = false) => {
    clearTimeout(channelSearchTimer);
    const val = searchInput.value;
    syncSearchInputs(val, searchInput);
    if (commitHistory && val.trim()) {
      saveSearchHistoryTerm(val);
      hideSearchDropdown();
    }
    refreshCurrentChannelGrid(1);
  };
  document.getElementById('searchBtn').onclick = () => doSearch(true);
  searchInput.addEventListener('input', () => scheduleChannelSearch(() => doSearch(false)));
  searchInput.addEventListener('focus', () => showSearchDropdownIfHasHistory());
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      doSearch(true);
    } else if (e.key === 'Escape') {
      hideSearchDropdown();
    }
  });
  if (headerSearchInput) {
    headerSearchInput.addEventListener('input', () => {
      scheduleChannelSearch(() => {
        syncSearchInputs(headerSearchInput.value, headerSearchInput);
        refreshCurrentChannelGrid(1);
      });
    });
    headerSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applySearchTerm(headerSearchInput.value, true);
      }
    });
  }
  if (clearSearchBtn) {
    clearSearchBtn.onclick = () => {
      clearTimeout(channelSearchTimer);
      syncSearchInputs('', null);
      refreshCurrentChannelGrid(1);
      searchInput.focus();
    };
  }
  const clearSh1 = document.getElementById('clearSearchHistoryBtn');
  const clearSh2 = document.getElementById('clearSearchHistoryChipsBtn');
  const clearSh3 = document.getElementById('clearSearchHistorySettingBtn');
  [clearSh1, clearSh2, clearSh3].forEach((btn) => {
    if (btn) btn.onclick = () => { clearSearchHistory(); showToast('Search history cleared'); };
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#searchInputWrap')) hideSearchDropdown();
  });

  const voiceBtn = document.getElementById('voiceSearchBtn');
  if (voiceBtn) {
    const SpeechRecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let isVoiceListening = false;

    const setListeningUi = (active) => {
      isVoiceListening = active;
      voiceBtn.classList.toggle('listening', active);
      voiceBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      voiceBtn.title = active ? 'Stop voice search' : 'Voice channel search';
      searchInput.placeholder = active
        ? 'Listening... say a channel, sport, or movie'
        : defaultSearchPlaceholder;
    };

    const normalizeVoiceCommand = (rawText) => {
      const cleaned = String(rawText || '').replace(/[.!?]+$/g, '').trim();
      if (/^(?:clear|reset)(?:\s+search)?$/i.test(cleaned)) {
        return { action: 'clear', query: '' };
      }
      const lowerCleaned = cleaned.toLowerCase();
      const directMatch = [...allChannels, ...movieChannels, ...customPlaylistChannels]
        .some((ch) => ch.name.toLowerCase().includes(lowerCleaned));
      if (directMatch) {
        return { action: 'search', query: cleaned };
      }
      const query = cleaned
        .replace(/^(?:search(?:\s+for)?|find|look\s+up|play|watch|open|show(?:\s+me)?)\s+/i, '')
        .trim();
      return { action: 'search', query: query || cleaned };
    };

    voiceBtn.onclick = () => {
      if (!SpeechRecognitionApi) {
        showToast('Voice search is not supported in this browser');
        return;
      }
      if (isVoiceListening && recognition) {
        try { recognition.stop(); } catch (_) {}
        return;
      }

      try {
        recognition = new SpeechRecognitionApi();
        recognition.lang = navigator.language || 'en-US';
        recognition.interimResults = true;
        recognition.continuous = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setListeningUi(true);
          searchInput.focus();
          showToast('Listening for channel name...');
        };

        recognition.onresult = (event) => {
          let transcript = '';
          let hasFinal = false;
          for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
            if (event.results[i].isFinal) hasFinal = true;
          }
          const cmd = normalizeVoiceCommand(transcript);
          if (cmd.action === 'clear') {
            searchInput.value = '';
            searchInput.dispatchEvent(new Event('input', { bubbles: true }));
            if (hasFinal) showToast('Search cleared');
            return;
          }
          searchInput.value = cmd.query;
          searchInput.dispatchEvent(new Event('input', { bubbles: true }));
          if (hasFinal && cmd.query) {
            saveSearchHistoryTerm(cmd.query);
            showToast(`Voice search: "${cmd.query}"`);
          }
        };

        recognition.onerror = (event) => {
          setListeningUi(false);
          const err = event && event.error ? event.error : '';
          if (err === 'not-allowed' || err === 'service-not-allowed') {
            showToast('Microphone permission denied');
          } else if (err === 'no-speech') {
            showToast('No speech detected. Try again');
          } else if (err === 'aborted') {
            return;
          } else {
            showToast('Voice recognition unavailable');
          }
        };

        recognition.onend = () => {
          setListeningUi(false);
        };

        recognition.start();
      } catch (_) {
        setListeningUi(false);
        showToast('Could not start voice search');
      }
    };
  }

  document.getElementById('pageRefreshBtn').onclick = () => location.reload();

  // Sleep Timer (Modal + Settings Select synced)
  let sleepTick = null;
  let sleepRemaining = 0;
  const updSleep = () => {
    document.getElementById('sleepCountdown').textContent = `${Math.floor(sleepRemaining / 60)}:${String(sleepRemaining % 60).padStart(2, '0')}`;
  };
  const applySleepMinutes = (min) => {
    document.querySelectorAll('.sleep-opt').forEach((b) => b.classList.toggle('active', parseInt(b.dataset.min, 10) === min));
    const modalSleepSelect = document.getElementById('modalSleepSelect');
    if (modalSleepSelect) modalSleepSelect.value = String(min);
    clearInterval(sleepTick);
    const badge = document.getElementById('sleepBadge');
    if (min === 0) {
      badge.classList.remove('show');
      showToast('Sleep timer off');
    } else {
      sleepRemaining = min * 60;
      badge.classList.add('show');
      updSleep();
      sleepTick = setInterval(() => {
        sleepRemaining -= 1;
        if (sleepRemaining <= 0) {
          clearInterval(sleepTick);
          badge.classList.remove('show');
          if (modalSleepSelect) modalSleepSelect.value = '0';
          video.pause();
          showToast('Sleep timer expired');
        } else updSleep();
      }, 1000);
      showToast(`Sleep timer: ${min} min`);
    }
  };
  document.getElementById('sleepCancel').onclick = () => document.getElementById('sleepModal').classList.remove('show');
  document.querySelectorAll('.sleep-opt').forEach((btn) => {
    btn.onclick = () => {
      applySleepMinutes(parseInt(btn.dataset.min, 10) || 0);
      document.getElementById('sleepModal').classList.remove('show');
    };
  });
  const modalSleepSelect = document.getElementById('modalSleepSelect');
  if (modalSleepSelect) {
    modalSleepSelect.onchange = () => {
      applySleepMinutes(parseInt(modalSleepSelect.value, 10) || 0);
    };
  }

  video.addEventListener('ended', () => {
    if (localStorage.getItem('sf_autoplay') === 'true') {
      const list = getCurrentChannelList();
      if (list.length > 1) {
        playChannel(currentIndex < list.length - 1 ? currentIndex + 1 : 0);
      }
    }
  });

  // Clock updater
  setInterval(() => {
    const clock = document.getElementById('playerClock');
    if (localStorage.getItem('sf_clock') === 'true') {
      clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      clock.classList.add('show');
    } else {
      clock.classList.remove('show');
    }
  }, 1000);

  // Fullscreen drawer & YouTube-style suggested channels shelf
  const onFsStateChange = () => {
    const activeFs = isPlayerFullscreen();
    const icon = document.querySelector('#fullScreenBtn i');
    if (icon) icon.className = activeFs ? 'fas fa-compress' : 'fas fa-expand';
    if (!activeFs) {
      document.getElementById('fsDrawer')?.classList.remove('open');
      setFsSuggestOpen(false);
    } else {
      renderFsSuggestions();
    }
  };
  document.addEventListener('fullscreenchange', onFsStateChange);
  document.addEventListener('webkitfullscreenchange', onFsStateChange);
  document.getElementById('fsDrawerToggle').onclick = (e) => {
    e.stopPropagation();
    setFsSuggestOpen(false);
    const drawer = document.getElementById('fsDrawer');
    drawer.classList.toggle('open');
    if (drawer.classList.contains('open')) populateFsDrawer();
  };
  document.getElementById('fsDrawerClose').onclick = () => document.getElementById('fsDrawer').classList.remove('open');
  let fsDrawerSearchTimer = null;
  document.getElementById('fsDrawerSearch').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase().trim();
    clearTimeout(fsDrawerSearchTimer);
    fsDrawerSearchTimer = setTimeout(() => {
      fsDrawerSearchTimer = null;
      populateFsDrawer(q);
    }, 250);
  });
  bindFsSuggestionsEvents();
  bindLiveChatEvents();

  // Global Desktop & TV Remote keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const target = e.target;
    const isEditable = target && (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable
    );
    if (isEditable || e.ctrlKey || e.metaKey || e.altKey) return;

    const addModal = document.getElementById('addPlaylistModal');
    const sleepModal = document.getElementById('sleepModal');
    const lockOverlay = document.getElementById('lockOverlay');
    const fsDrawer = document.getElementById('fsDrawer');

    if (e.key === 'Escape') {
      if (addModal && addModal.classList.contains('show')) { closeAddPlaylistModal(); return; }
      if (sleepModal && sleepModal.classList.contains('show')) { sleepModal.classList.remove('show'); return; }
      if (isLiveChatOpen) { setLiveChatOpen(false); return; }
      if (document.getElementById('playerContainer')?.classList.contains('fs-suggest-open')) { setFsSuggestOpen(false); return; }
      if (fsDrawer && fsDrawer.classList.contains('open')) { fsDrawer.classList.remove('open'); return; }
      return;
    }

    if (
      (lockOverlay && lockOverlay.classList.contains('show')) ||
      (addModal && addModal.classList.contains('show')) ||
      (sleepModal && sleepModal.classList.contains('show'))
    ) {
      return;
    }

    const list = getCurrentChannelList();
    const key = e.key;

    if (key === 'ArrowLeft') {
      e.preventDefault();
      if (isMoviePlaying && !e.shiftKey) {
        video.currentTime = Math.max(0, video.currentTime - 10);
        showControlsTimed();
      } else if (list.length > 0) {
        playChannel(currentIndex > 0 ? currentIndex - 1 : list.length - 1);
      }
    } else if (key === 'ArrowRight') {
      e.preventDefault();
      if (isMoviePlaying && !e.shiftKey) {
        video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
        showControlsTimed();
      } else if (list.length > 0) {
        playChannel(currentIndex < list.length - 1 ? currentIndex + 1 : 0);
      }
    } else if (key === 'ArrowUp' || key === 'ChannelUp') {
      if (list.length > 0) {
        e.preventDefault();
        playChannel(currentIndex > 0 ? currentIndex - 1 : list.length - 1);
      }
    } else if (key === 'ArrowDown' || key === 'ChannelDown') {
      if (list.length > 0) {
        e.preventDefault();
        playChannel(currentIndex < list.length - 1 ? currentIndex + 1 : 0);
      }
    } else if (e.code === 'Space' || key === ' ') {
      e.preventDefault();
      if (video.paused) video.play(); else video.pause();
      showControlsTimed();
    } else if (key === 'f' || key === 'F') {
      e.preventDefault();
      toggleFullscreen();
    } else if (key === 'm' || key === 'M') {
      e.preventDefault();
      video.muted = !video.muted;
      updateVolIcon();
      showControlsTimed();
      showToast(video.muted ? 'Muted' : 'Unmuted');
    } else if (key === 'p' || key === 'P') {
      e.preventDefault();
      togglePictureInPicture();
    } else if (key === 's' || key === 'S') {
      e.preventDefault();
      openAddPlaylistModal('settings');
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#qualityBtn') && !e.target.closest('#qualityMenu')) document.getElementById('qualityMenu').classList.remove('active');
    if (!e.target.closest('#audioTrackBtn') && !e.target.closest('#audioTrackMenu')) document.getElementById('audioTrackMenu').classList.remove('active');
    if (!e.target.closest('#ccBtn') && !e.target.closest('#ccMenu')) document.getElementById('ccMenu').classList.remove('active');
    if (!e.target.closest('#speedBtn') && !e.target.closest('#speedPopup')) document.getElementById('speedPopup').classList.remove('active');
    if (!e.target.closest('.sort-dropdown')) document.getElementById('sortMenu').classList.remove('show');
  });
}

function populateFsDrawer(query = '') {
  const list = document.getElementById('fsDrawerList');
  list.innerHTML = '';
  const channels = getCurrentChannelList();
  const filtered = query ? channels.filter((ch) => ch.name.toLowerCase().includes(query)) : channels;

  filtered.forEach((ch) => {
    const realIdx = channels.indexOf(ch);
    const isActive = Boolean(currentVideoUrl ? currentVideoUrl === ch.url : realIdx === currentIndex);
    const item = document.createElement('div');
    item.className = 'fs-drawer-item' + (isActive ? ' active' : '');
    item.innerHTML = `
      <span class="fs-drawer-item-num">${realIdx + 1}</span>
      <img src="${escapeHtml(ch.logo)}" alt="${escapeHtml(ch.name)}" onerror="this.src='${ch.isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO}'">
      <span class="fs-drawer-item-name">${escapeHtml(ch.name)}</span>`;
    item.onclick = () => {
      playChannelFromList(ch, realIdx);
      document.getElementById('fsDrawer').classList.remove('open');
    };
    list.appendChild(item);
  });

  if (filtered.length === 0) {
    list.innerHTML = '<div style="text-align:center;padding:20px;color:#64748b;font-size:12px">No channels found</div>';
  }
}

let fsSuggestFilter = 'suggested';
let fsSuggestWheelCooldownUntil = 0;
let suppressNextFsCardClick = false;

function isPlayerFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function safeChannelLogoUrl(rawUrl, isMovie) {
  const fallback = isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO;
  const val = String(rawUrl || '').trim();
  if (!val) return fallback;
  if (val.startsWith('data:image/')) return val;
  try {
    const parsed = new URL(val, window.location.href);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch (_) {}
  return fallback;
}

function getSuggestedChannelsForFullscreen(mode = fsSuggestFilter) {
  const list = getCurrentChannelList();
  const catalogPool = [];
  const seen = new Set();
  const addPool = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const ch of arr) {
      if (!ch || !ch.url || seen.has(ch.url)) continue;
      seen.add(ch.url);
      catalogPool.push(ch);
    }
  };
  addPool(list);
  addPool(allChannels);
  addPool(movieChannels);

  const activeUrl = currentVideoUrl || (activePlayingChannel && activePlayingChannel.url) || '';
  const activeGroup = String((activePlayingChannel && activePlayingChannel.group) || '').trim().toLowerCase();
  const others = catalogPool.filter((ch) => ch.url !== activeUrl);

  if (mode === 'same') {
    const same = activeGroup
      ? others.filter((ch) => String(ch.group || '').trim().toLowerCase() === activeGroup)
      : others.filter((ch) => Boolean(ch.isMovie) === Boolean(isMoviePlaying));
    return same.slice(0, 36);
  }
  if (mode === 'favorites') {
    return others.filter((ch) => isFavoriteName(ch.name)).slice(0, 36);
  }
  if (mode === 'all') {
    return catalogPool.slice(0, 48);
  }

  // Smart 'suggested': same group first, then favorites, then next neighbors in current list, then rest
  const ranked = others.map((ch, idx) => {
    const grp = String(ch.group || '').trim().toLowerCase();
    let score = 0;
    if (activeGroup && grp === activeGroup) score += 100;
    if (Boolean(ch.isMovie) === Boolean(isMoviePlaying)) score += 30;
    if (isFavoriteName(ch.name)) score += 25;
    const listIdx = list.findIndex((item) => item.url === ch.url);
    if (listIdx >= 0 && currentIndex >= 0) {
      const dist = Math.abs(listIdx - currentIndex);
      if (listIdx > currentIndex && dist <= 8) score += 45 - dist * 3;
      else if (dist <= 6) score += 20 - dist * 2;
    }
    return { ch, score, idx };
  });
  ranked.sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
  return ranked.slice(0, 24).map((r) => r.ch);
}

function renderFsSuggestions() {
  const track = document.getElementById('fsSuggestTrack');
  const countEl = document.getElementById('fsSuggestCount');
  if (!track) return;

  const items = getSuggestedChannelsForFullscreen(fsSuggestFilter);
  if (countEl) countEl.textContent = String(items.length);

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'fs-suggest-empty';
    empty.textContent = fsSuggestFilter === 'favorites'
      ? 'No favorite channels yet — tap the heart icon on any channel.'
      : 'No suggested channels available in this category.';
    track.replaceChildren(empty);
    return;
  }

  const activeList = getCurrentChannelList();
  const frag = document.createDocumentFragment();
  items.forEach((ch) => {
    const realIdx = activeList.findIndex((item) => item.url === ch.url);
    const isActive = Boolean(currentVideoUrl && currentVideoUrl === ch.url);
    const isFav = isFavoriteName(ch.name);
    const health = getChannelHealthStatus(ch.url);
    const card = document.createElement('div');
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.dataset.url = ch.url;
    const isPreviewed = Boolean(previewedChannel && previewedChannel.url === ch.url);
    card.className = 'fs-suggest-card' + (isActive ? ' active' : '') + (isPreviewed ? ' preview-highlight' : '');
    card.setAttribute('aria-label', `Play ${ch.name || 'channel'}`);

    const thumb = document.createElement('div');
    thumb.className = 'fs-suggest-thumb' + (ch.isMovie ? ' is-movie' : '');

    const img = document.createElement('img');
    img.src = safeChannelLogoUrl(ch.logo, ch.isMovie);
    img.alt = String(ch.name || 'Channel');
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      img.src = ch.isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO;
    }, { once: true });

    const topPill = document.createElement('span');
    topPill.className = 'fs-suggest-pill-top ' + (ch.isMovie ? 'movie' : (health === 'offline' ? '' : 'live'));
    topPill.textContent = isActive
      ? 'PLAYING'
      : (ch.isMovie ? 'VOD' : (health === 'offline' ? 'OFFLINE' : 'LIVE'));

    const botPill = document.createElement('span');
    botPill.className = 'fs-suggest-pill-bottom';
    botPill.textContent = String(ch.group || (ch.isMovie ? 'Movie' : 'Live TV'));

    thumb.append(img, topPill, botPill);

    const body = document.createElement('div');
    body.className = 'fs-suggest-body';
    const nameEl = document.createElement('div');
    nameEl.className = 'fs-suggest-name';
    nameEl.textContent = String(ch.name || 'Channel');

    const metaEl = document.createElement('div');
    metaEl.className = 'fs-suggest-meta';
    const numLabel = realIdx >= 0 ? `#${realIdx + 1}` : (ch.isMovie ? 'Movie' : 'TV');
    metaEl.textContent = [numLabel, ch.group || 'General', isFav ? '★ Favorite' : ''].filter(Boolean).join(' • ');

    body.append(nameEl, metaEl);
    card.append(thumb, body);

    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      clearTimeout(previewHoverClearTimer);
      if (!isPreviewPinned) {
        setSidebarPreview(ch, { pinned: false, immediateVideo: false });
      }
    });
    card.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      if (!isPreviewPinned && previewedChannel && previewedChannel.url === ch.url) {
        clearTimeout(previewHoverClearTimer);
        previewHoverClearTimer = setTimeout(() => {
          if (!isPointerInsidePreviewCard && !isPreviewPinned && previewedChannel && previewedChannel.url === ch.url) {
            clearSidebarPreview();
          }
        }, 350);
      }
    });
    card.addEventListener('focusin', () => {
      clearTimeout(previewHoverClearTimer);
      if (!isPreviewPinned) {
        setSidebarPreview(ch, { pinned: false, immediateVideo: false });
      }
    });

    let fsHoldTimer = null;
    let fsHoldTriggered = false;
    let fsHoldStartX = 0;
    let fsHoldStartY = 0;
    const cancelFsHold = () => {
      if (fsHoldTimer) {
        clearTimeout(fsHoldTimer);
        fsHoldTimer = null;
      }
    };
    card.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('#inlinePreviewMuteBtn, #inlinePreviewCloseBtn')) return;
      if (e.button && e.button !== 0) return;
      fsHoldStartX = e.clientX;
      fsHoldStartY = e.clientY;
      fsHoldTriggered = false;
      cancelFsHold();
      fsHoldTimer = setTimeout(() => {
        fsHoldTimer = null;
        fsHoldTriggered = true;
        suppressNextFsCardClick = true;
        setSidebarPreview(ch, { pinned: true, immediateVideo: true });
      }, 320);
    });
    card.addEventListener('pointermove', (e) => {
      if (!fsHoldTimer) return;
      if (Math.hypot(e.clientX - fsHoldStartX, e.clientY - fsHoldStartY) > 8) {
        cancelFsHold();
      }
    });
    card.addEventListener('pointerup', cancelFsHold);
    card.addEventListener('pointercancel', cancelFsHold);
    card.addEventListener('contextmenu', (e) => {
      if (fsHoldTriggered || fsHoldTimer) {
        e.preventDefault();
      }
    });

    const activateCard = (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('#inlinePreviewMuteBtn, #inlinePreviewCloseBtn')) return;
      if (suppressNextFsCardClick) {
        suppressNextFsCardClick = false;
        return;
      }
      ev.stopPropagation();
      clearSidebarPreview();
      playChannelFromList(ch, realIdx >= 0 ? realIdx : 0);
      renderFsSuggestions();
    };
    card.addEventListener('click', activateCard);
    card.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        activateCard(ev);
      }
    });
    frag.appendChild(card);
  });

  track.replaceChildren(frag);
  syncInlineCardPreviewMount();
}

function setFsSuggestOpen(open, options = {}) {
  const playerBox = document.getElementById('playerContainer');
  const sheet = document.getElementById('fsSuggestSheet');
  const handle = document.getElementById('fsSuggestHandle');
  const expandBtn = document.getElementById('fsSuggestExpandBtn');
  if (!playerBox || !sheet || !handle) return;

  const shouldOpen = Boolean(open) && isPlayerFullscreen();
  if (shouldOpen) {
    if (typeof setLiveChatOpen === 'function' && isLiveChatOpen) {
      setLiveChatOpen(false);
    }
    document.getElementById('fsDrawer')?.classList.remove('open');
    renderFsSuggestions();
  }
  playerBox.classList.toggle('fs-suggest-open', shouldOpen);
  handle.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  sheet.setAttribute('aria-hidden', shouldOpen ? 'false' : 'true');

  if (!shouldOpen) {
    sheet.classList.remove('is-expanded');
    if (expandBtn) expandBtn.setAttribute('aria-pressed', 'false');
    if (previewedChannel) {
      const hostEl = document.getElementById('inlineCardPreviewHost');
      if (hostEl && sheet.contains(hostEl)) {
        clearSidebarPreview();
      }
    }
  } else if (options.expandGrid === true) {
    sheet.classList.add('is-expanded');
    if (expandBtn) expandBtn.setAttribute('aria-pressed', 'true');
  }
}

function bindFsSuggestionsEvents() {
  const playerBox = document.getElementById('playerContainer');
  const handle = document.getElementById('fsSuggestHandle');
  const sheet = document.getElementById('fsSuggestSheet');
  const track = document.getElementById('fsSuggestTrack');
  const closeBtn = document.getElementById('fsSuggestCloseBtn');
  const expandBtn = document.getElementById('fsSuggestExpandBtn');
  const prevBtn = document.getElementById('fsSuggestPrevBtn');
  const nextBtn = document.getElementById('fsSuggestNextBtn');
  const grabber = document.getElementById('fsSuggestGrabber');
  if (!playerBox || !handle || !sheet || !track) return;

  handle.addEventListener('click', (e) => {
    e.stopPropagation();
    setFsSuggestOpen(!playerBox.classList.contains('fs-suggest-open'));
  });
  closeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setFsSuggestOpen(false);
  });
  grabber?.addEventListener('click', (e) => {
    e.stopPropagation();
    setFsSuggestOpen(false);
  });
  sheet.addEventListener('click', (e) => e.stopPropagation());

  expandBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const next = !sheet.classList.contains('is-expanded');
    sheet.classList.toggle('is-expanded', next);
    expandBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
  });

  prevBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    track.scrollBy({ left: -Math.max(260, track.clientWidth * 0.72), behavior: 'smooth' });
  });
  nextBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    track.scrollBy({ left: Math.max(260, track.clientWidth * 0.72), behavior: 'smooth' });
  });

  sheet.querySelectorAll('[data-fs-filter]').forEach((chip) => {
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      fsSuggestFilter = chip.getAttribute('data-fs-filter') || 'suggested';
      sheet.querySelectorAll('[data-fs-filter]').forEach((c) => c.classList.toggle('active', c === chip));
      track.scrollLeft = 0;
      track.scrollTop = 0;
      renderFsSuggestions();
    });
  });

  // Scroll down inside fullscreen reveals suggestions (YouTube-style); scroll up closes cleanly
  playerBox.addEventListener('wheel', (e) => {
    if (!isPlayerFullscreen()) return;
    if (e.target && e.target.closest && e.target.closest('#fsDrawer')) return;

    const now = Date.now();
    const isOpen = playerBox.classList.contains('fs-suggest-open');
    const inSheet = Boolean(e.target && e.target.closest && e.target.closest('#fsSuggestSheet'));

    if (!isOpen && e.deltaY > 16) {
      e.preventDefault();
      if (now < fsSuggestWheelCooldownUntil) return;
      fsSuggestWheelCooldownUntil = now + 260;
      setFsSuggestOpen(true);
      return;
    }

    if (isOpen) {
      if (inSheet && sheet.classList.contains('is-expanded')) {
        if (e.deltaY < -20 && track.scrollTop <= 0 && now >= fsSuggestWheelCooldownUntil) {
          e.preventDefault();
          fsSuggestWheelCooldownUntil = now + 260;
          sheet.classList.remove('is-expanded');
          expandBtn?.setAttribute('aria-pressed', 'false');
        }
        return;
      }
      if (e.deltaY > 28 && !sheet.classList.contains('is-expanded') && now >= fsSuggestWheelCooldownUntil) {
        e.preventDefault();
        fsSuggestWheelCooldownUntil = now + 280;
        sheet.classList.add('is-expanded');
        expandBtn?.setAttribute('aria-pressed', 'true');
        return;
      }
      if (e.deltaY < -18 && track.scrollTop <= 0 && now >= fsSuggestWheelCooldownUntil) {
        e.preventDefault();
        fsSuggestWheelCooldownUntil = now + 260;
        setFsSuggestOpen(false);
      }
    }
  }, { passive: false });
}

/* =========================================================
   REAL-TIME LIVE CHAT OVERLAY (Firestore per-channel rooms + XP)
   ========================================================= */
let liveChatUnsub = null;
let liveChatXpUnsub = null;
let liveChatRoomKey = '';
let isLiveChatOpen = false;
let isLiveChatSending = false;
let isLiveChatLeaderboardOpen = false;
let liveChatSubscribeSeq = 0;
let liveChatMessagesCache = [];
let liveChatLeaderboardCache = [];
let liveChatRankMap = new Map();
let liveChatXpFlashTimer = null;
let liveChatReplyTarget = null;
let isLiveChatEmojiOpen = false;
let isLiveChatQuickReactOpen = false;
let liveChatEmojiCategory = 'featured';
let liveChatEmojiSearch = '';
let liveChatActiveReactMsgId = '';

const LIVE_CHAT_ALLOWED_REACTIONS = ['❤️', '😂', '🎉', '😲', '💯', '👍', '🔥', '👏'];
const LIVE_CHAT_QUICK_REACTIONS = ['❤️', '😂', '🎉', '😲', '💯'];
const LIVE_CHAT_EMOJI_CATEGORIES = [
  { id: 'featured', label: 'Featured', icon: 'fas fa-star' },
  { id: 'smileys', label: 'Smileys', icon: 'far fa-smile' },
  { id: 'reactions', label: 'Reactions', icon: 'far fa-thumbs-up' },
  { id: 'sports', label: 'Sports', icon: 'fas fa-futbol' },
  { id: 'party', label: 'Party', icon: 'fas fa-birthday-cake' },
  { id: 'animals', label: 'Animals', icon: 'fas fa-paw' },
  { id: 'objects', label: 'Objects', icon: 'far fa-lightbulb' }
];
const LIVE_CHAT_EMOJI_CATALOG = [
  ['❤️', 'red heart love', 'featured'],
  ['😂', 'laughing tears joy funny', 'featured'],
  ['🎉', 'party popper celebration', 'featured'],
  ['😲', 'astonished wow surprised', 'featured'],
  ['💯', 'hundred perfect 100', 'featured'],
  ['🔥', 'fire lit hot', 'featured'],
  ['👍', 'thumbs up like ok', 'featured'],
  ['👏', 'clap applause bravo', 'featured'],
  ['🙌', 'raised hands yay', 'featured'],
  ['😍', 'heart eyes love', 'featured'],
  ['🤩', 'star struck amazing', 'featured'],
  ['😭', 'crying sobbing sad', 'featured'],
  ['🤣', 'rofl laughing hard', 'featured'],
  ['🙏', 'pray please thanks', 'featured'],
  ['👑', 'crown king queen top', 'featured'],
  ['🚀', 'rocket launch hype', 'featured'],
  ['😀', 'grinning smile happy', 'smileys'],
  ['😄', 'happy smile eyes', 'smileys'],
  ['😁', 'beaming grin', 'smileys'],
  ['😊', 'blush warm smile', 'smileys'],
  ['😉', 'wink playful', 'smileys'],
  ['😎', 'sunglasses cool', 'smileys'],
  ['🥳', 'party face birthday', 'smileys'],
  ['😜', 'tongue wink silly', 'smileys'],
  ['🤔', 'thinking hmm', 'smileys'],
  ['😴', 'sleeping zzz tired', 'smileys'],
  ['😱', 'screaming shocked', 'smileys'],
  ['🥺', 'pleading puppy eyes', 'smileys'],
  ['😇', 'halo angel innocent', 'smileys'],
  ['🤯', 'mind blown exploding', 'smileys'],
  ['😤', 'triumph steam', 'smileys'],
  ['😬', 'grimace awkward', 'smileys'],
  ['👎', 'thumbs down dislike', 'reactions'],
  ['👌', 'ok hand nice', 'reactions'],
  ['✌️', 'victory peace', 'reactions'],
  ['🤝', 'handshake deal', 'reactions'],
  ['💪', 'muscle strong flex', 'reactions'],
  ['🫶', 'heart hands love', 'reactions'],
  ['👋', 'wave hello hi bye', 'reactions'],
  ['🫡', 'salute respect', 'reactions'],
  ['💖', 'sparkling heart', 'reactions'],
  ['💙', 'blue heart', 'reactions'],
  ['💚', 'green heart', 'reactions'],
  ['💛', 'yellow heart', 'reactions'],
  ['💜', 'purple heart', 'reactions'],
  ['🖤', 'black heart', 'reactions'],
  ['⚡', 'lightning energy zap', 'reactions'],
  ['✨', 'sparkles shine', 'reactions'],
  ['⚽', 'football soccer goal', 'sports'],
  ['🏏', 'cricket bat ball six', 'sports'],
  ['🏀', 'basketball dunk', 'sports'],
  ['🏆', 'trophy winner champion', 'sports'],
  ['🥇', 'gold medal first', 'sports'],
  ['🥈', 'silver medal second', 'sports'],
  ['🥉', 'bronze medal third', 'sports'],
  ['🎯', 'target bullseye', 'sports'],
  ['🥊', 'boxing fight', 'sports'],
  ['🎮', 'gaming controller', 'sports'],
  ['🎾', 'tennis ball', 'sports'],
  ['🏐', 'volleyball', 'sports'],
  ['🎊', 'confetti ball', 'party'],
  ['🎂', 'birthday cake', 'party'],
  ['🎁', 'gift present', 'party'],
  ['🎈', 'balloon', 'party'],
  ['🎶', 'music notes song', 'party'],
  ['🎵', 'music note', 'party'],
  ['🎤', 'microphone sing', 'party'],
  ['📺', 'television tv live', 'party'],
  ['🎬', 'clapper movie', 'party'],
  ['🍿', 'popcorn watch', 'party'],
  ['🌟', 'glowing star', 'party'],
  ['💥', 'boom explosion', 'party'],
  ['🐯', 'tiger roar', 'animals'],
  ['🦁', 'lion king', 'animals'],
  ['🐶', 'dog puppy', 'animals'],
  ['🐱', 'cat kitty', 'animals'],
  ['🐼', 'panda cute', 'animals'],
  ['🦅', 'eagle fly', 'animals'],
  ['🐐', 'goat greatest', 'animals'],
  ['🐸', 'frog', 'animals'],
  ['🦊', 'fox', 'animals'],
  ['🐧', 'penguin', 'animals'],
  ['💡', 'bulb idea', 'objects'],
  ['💎', 'gem diamond', 'objects'],
  ['🔔', 'bell notify', 'objects'],
  ['📌', 'pin', 'objects'],
  ['🎧', 'headphones audio', 'objects'],
  ['📱', 'phone mobile', 'objects'],
  ['☕', 'coffee tea', 'objects'],
  ['🍕', 'pizza food', 'objects'],
  ['🌙', 'moon night', 'objects'],
  ['🌈', 'rainbow', 'objects'],
  ['🇧🇩', 'bangladesh flag bd', 'objects'],
  ['🇮🇳', 'india flag', 'objects']
];

function syncLiveChatSendButtonVisibility() {
  const input = document.getElementById('liveChatInput');
  const sendBtn = document.getElementById('liveChatSendBtn');
  if (!sendBtn) return;
  const hasText = Boolean(input && input.value.trim().length > 0);
  sendBtn.hidden = !hasText && !isLiveChatSending;
}

function setLiveChatReplyTarget(msg) {
  const activeUser = resolveLiveChatUser();
  if (!activeUser || !activeUser.uid) {
    setLiveChatError('Sign in to reply to messages.');
    return;
  }
  if (!msg || !msg.id) return;
  liveChatReplyTarget = {
    id: String(msg.id).slice(0, 100),
    senderName: String(msg.senderName || 'Viewer').trim().slice(0, 60) || 'Viewer',
    text: String(msg.text || '').trim().slice(0, 120)
  };
  liveChatActiveReactMsgId = '';
  const bar = document.getElementById('liveChatReplyBar');
  const nameEl = document.getElementById('liveChatReplyName');
  const snipEl = document.getElementById('liveChatReplySnippet');
  const input = document.getElementById('liveChatInput');
  if (nameEl) nameEl.textContent = `Replying to ${liveChatReplyTarget.senderName}`;
  if (snipEl) snipEl.textContent = liveChatReplyTarget.text;
  if (bar) bar.hidden = false;
  if (input) {
    input.placeholder = 'Reply...';
    input.focus();
  }
}

function clearLiveChatReplyTarget() {
  liveChatReplyTarget = null;
  const bar = document.getElementById('liveChatReplyBar');
  const input = document.getElementById('liveChatInput');
  if (bar) bar.hidden = true;
  if (input) input.placeholder = 'Chat...';
}

function setLiveChatQuickReactOpen(open) {
  isLiveChatQuickReactOpen = Boolean(open);
  const menu = document.getElementById('liveChatQuickReactMenu');
  const btn = document.getElementById('liveChatHeartBtn');
  if (menu) {
    menu.hidden = !isLiveChatQuickReactOpen;
    menu.classList.toggle('with-picker', isLiveChatEmojiOpen);
  }
  if (btn) {
    btn.classList.toggle('active', isLiveChatQuickReactOpen);
    btn.setAttribute('aria-expanded', isLiveChatQuickReactOpen ? 'true' : 'false');
    const icon = btn.querySelector('i');
    if (icon) icon.className = isLiveChatQuickReactOpen ? 'fas fa-heart' : 'far fa-heart';
  }
  if (isLiveChatQuickReactOpen) setLiveChatEmojiOpen(false);
}

function setLiveChatEmojiOpen(open) {
  isLiveChatEmojiOpen = Boolean(open);
  const picker = document.getElementById('liveChatEmojiPicker');
  const btn = document.getElementById('liveChatEmojiBtn');
  const menu = document.getElementById('liveChatQuickReactMenu');
  if (picker) picker.hidden = !isLiveChatEmojiOpen;
  if (btn) {
    btn.classList.toggle('active', isLiveChatEmojiOpen);
    btn.setAttribute('aria-expanded', isLiveChatEmojiOpen ? 'true' : 'false');
  }
  if (menu) menu.classList.toggle('with-picker', isLiveChatEmojiOpen);
  if (isLiveChatEmojiOpen) {
    if (isLiveChatQuickReactOpen) setLiveChatQuickReactOpen(false);
    renderLiveChatEmojiPicker();
  }
}

function renderLiveChatEmojiTabs() {
  const tabsEl = document.getElementById('liveChatEmojiTabs');
  if (!tabsEl) return;
  const frag = document.createDocumentFragment();
  LIVE_CHAT_EMOJI_CATEGORIES.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'live-chat-emoji-tab' + (!liveChatEmojiSearch && liveChatEmojiCategory === cat.id ? ' active' : '');
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-label', cat.label);
    btn.setAttribute('aria-selected', !liveChatEmojiSearch && liveChatEmojiCategory === cat.id ? 'true' : 'false');
    btn.title = cat.label;
    const ico = document.createElement('i');
    ico.className = cat.icon;
    ico.setAttribute('aria-hidden', 'true');
    btn.appendChild(ico);
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      liveChatEmojiCategory = cat.id;
      liveChatEmojiSearch = '';
      const searchEl = document.getElementById('liveChatEmojiSearch');
      if (searchEl) searchEl.value = '';
      renderLiveChatEmojiPicker();
    });
    frag.appendChild(btn);
  });
  tabsEl.replaceChildren(frag);
}

function renderLiveChatEmojiPicker() {
  renderLiveChatEmojiTabs();
  const gridEl = document.getElementById('liveChatEmojiGrid');
  if (!gridEl) return;
  const q = liveChatEmojiSearch.trim().toLowerCase();
  const items = q
    ? LIVE_CHAT_EMOJI_CATALOG.filter(([emoji, name]) => name.includes(q) || emoji.includes(q))
    : LIVE_CHAT_EMOJI_CATALOG.filter(([, , cat]) => cat === liveChatEmojiCategory);

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'live-chat-emoji-empty';
    empty.textContent = 'No matching emotes';
    gridEl.replaceChildren(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  items.forEach(([emoji, name]) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'live-chat-emoji-cell';
    cell.setAttribute('aria-label', name.split(' ')[0]);
    cell.title = name.split(' ')[0];
    cell.textContent = emoji;
    cell.addEventListener('click', (ev) => {
      ev.stopPropagation();
      insertLiveChatEmoji(emoji);
    });
    frag.appendChild(cell);
  });
  gridEl.replaceChildren(frag);
}

function insertLiveChatEmoji(emoji) {
  const input = document.getElementById('liveChatInput');
  if (!input) return;
  const start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
  const end = typeof input.selectionEnd === 'number' ? input.selectionEnd : input.value.length;
  const next = input.value.slice(0, start) + emoji + input.value.slice(end);
  if (next.length > 300) return;
  input.value = next;
  const cursor = start + emoji.length;
  try { input.setSelectionRange(cursor, cursor); } catch (_) {}
  syncLiveChatSendButtonVisibility();
  input.focus();
}

function buildLiveChatQuickReactMenu() {
  const menu = document.getElementById('liveChatQuickReactMenu');
  if (!menu) return;
  const frag = document.createDocumentFragment();
  LIVE_CHAT_QUICK_REACTIONS.forEach((emoji) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'live-chat-quick-react-btn';
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('aria-label', `React ${emoji}`);
    btn.textContent = emoji;
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      spawnLiveChatFloatingBurst(emoji);
    });
    frag.appendChild(btn);
  });
  menu.replaceChildren(frag);
}

function spawnLiveChatFloatingBurst(emoji) {
  const layer = document.getElementById('liveChatFloatingBursts');
  if (!layer) return;
  const span = document.createElement('span');
  span.className = 'live-chat-burst-emoji';
  span.textContent = emoji;
  const driftX = (Math.random() * 34 - 17).toFixed(1) + 'px';
  span.style.setProperty('--drift-x', driftX);
  layer.appendChild(span);
  setTimeout(() => {
    if (span.parentNode) span.parentNode.removeChild(span);
  }, 1550);
  if (layer.childNodes.length > 16) {
    layer.removeChild(layer.firstChild);
  }
}

async function toggleLiveChatReaction(roomKey, messageId, emoji) {
  const activeUser = resolveLiveChatUser();
  if (!activeUser || !activeUser.uid) {
    setLiveChatError('Sign in to react to messages.');
    return;
  }
  if (!roomKey || !messageId || !LIVE_CHAT_ALLOWED_REACTIONS.includes(emoji)) return;
  liveChatActiveReactMsgId = '';
  try {
    const ready = await ensureFirebaseInitialized();
    if (!ready || !fbSdk || !fbDb) return;
    const { fsMod } = fbSdk;
    const uid = String(activeUser.uid);
    const msgRef = fsMod.doc(fbDb, 'live_chat_rooms', roomKey, 'messages', messageId);

    const buildNextMap = (raw) => {
      const next = {};
      if (raw && typeof raw === 'object') {
        Object.keys(raw).forEach((k) => {
          const val = raw[k];
          if (k && typeof val === 'string' && LIVE_CHAT_ALLOWED_REACTIONS.includes(val)) {
            next[k] = val;
          }
        });
      }
      if (next[uid] === emoji) {
        delete next[uid];
      } else {
        if (!Object.prototype.hasOwnProperty.call(next, uid) && Object.keys(next).length >= 200) {
          return null;
        }
        next[uid] = emoji;
      }
      return next;
    };

    if (typeof fsMod.runTransaction === 'function') {
      await fsMod.runTransaction(fbDb, async (tx) => {
        const snap = await tx.get(msgRef);
        if (!snap.exists()) return;
        const nextMap = buildNextMap((snap.data() || {}).reactionUsers);
        if (nextMap === null) return;
        tx.update(msgRef, { reactionUsers: nextMap });
      });
    } else {
      const snap = await fsMod.getDoc(msgRef);
      if (!snap.exists()) return;
      const nextMap = buildNextMap((snap.data() || {}).reactionUsers);
      if (nextMap === null) return;
      await fsMod.updateDoc(msgRef, { reactionUsers: nextMap });
    }
  } catch (_) {
    setLiveChatError('Could not update reaction.');
  }
}

function resolveLiveChatUser() {
  if (typeof fbUser !== 'undefined' && fbUser && fbUser.uid) return fbUser;
  if (typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser && fbAuth.currentUser.uid) return fbAuth.currentUser;
  if (typeof window !== 'undefined' && window.__ADMXTV_FB_USER__ && window.__ADMXTV_FB_USER__.uid) {
    return window.__ADMXTV_FB_USER__;
  }
  return null;
}

function getLiveChatPlatform() {
  if (window.admxtvUpdater) return 'desktop';
  if (window.AndroidADMxTV) return 'android';
  if (/iphone|ipad|ipod/i.test(navigator.userAgent || '')) return 'ios';
  return 'web';
}

function getLiveChatPlatformBadge(platform) {
  const p = String(platform || 'web').toLowerCase();
  if (p === 'android') return 'AND';
  if (p === 'desktop') return 'PC';
  if (p === 'ios') return 'iOS';
  return 'WEB';
}

function computeLiveChatXpDelta(cleanText) {
  return String(cleanText || '').length >= 25 ? 10 : 5;
}

function computeLiveChatLevel(xp) {
  const safe = Math.max(0, Number(xp) || 0);
  return Math.floor(Math.sqrt(safe / 10)) + 1;
}

function setLiveChatError(msg) {
  const el = document.getElementById('liveChatError');
  if (!el) return;
  if (msg) {
    el.textContent = String(msg);
    el.hidden = false;
  } else {
    el.textContent = '';
    el.hidden = true;
  }
}

function flashLiveChatXpGain(amount) {
  const chNameEl = document.getElementById('liveChatChannelName');
  if (!chNameEl || !amount) return;
  clearTimeout(liveChatXpFlashTimer);
  chNameEl.textContent = `+${amount} XP earned!`;
  chNameEl.classList.add('xp-flash');
  liveChatXpFlashTimer = setTimeout(() => {
    chNameEl.classList.remove('xp-flash');
    chNameEl.textContent = activePlayingChannel && activePlayingChannel.name ? activePlayingChannel.name : 'Select a channel';
  }, 1600);
}

function updateLiveChatAuthUi() {
  const formEl = document.getElementById('liveChatForm');
  const signInBarEl = document.getElementById('liveChatSignInBar');
  const activeUser = resolveLiveChatUser();
  const signedIn = Boolean(activeUser && activeUser.uid);
  if (formEl) {
    formEl.hidden = !signedIn;
    formEl.style.display = signedIn ? 'flex' : 'none';
  }
  if (signInBarEl) {
    signInBarEl.hidden = signedIn;
    signInBarEl.style.display = signedIn ? 'none' : 'flex';
  }
  if (!signedIn) {
    clearLiveChatReplyTarget();
    setLiveChatEmojiOpen(false);
    setLiveChatQuickReactOpen(false);
  }
  syncLiveChatSendButtonVisibility();
  updateLiveChatXpPillUi();
}

function updateLiveChatXpPillUi() {
  const pill = document.getElementById('liveChatXpPill');
  const valEl = document.getElementById('liveChatXpValue');
  const titleEl = document.getElementById('liveChatTitle');
  const countEl = document.getElementById('liveChatCount');
  const activeUser = resolveLiveChatUser();
  const uid = activeUser && activeUser.uid ? String(activeUser.uid) : '';
  const mine = uid ? liveChatLeaderboardCache.find((e) => e.userId === uid) : null;
  const myXp = mine ? Math.max(0, Number(mine.xp) || 0) : 0;

  if (pill) {
    pill.classList.toggle('active', isLiveChatLeaderboardOpen);
    pill.setAttribute('aria-pressed', isLiveChatLeaderboardOpen ? 'true' : 'false');
  }
  if (valEl) {
    valEl.textContent = isLiveChatLeaderboardOpen ? 'Chat' : `${myXp}XP`;
  }
  if (titleEl) {
    titleEl.textContent = isLiveChatLeaderboardOpen ? 'Top Chatters' : 'Live Chat';
  }
  if (countEl) {
    countEl.textContent = String(isLiveChatLeaderboardOpen ? liveChatLeaderboardCache.length : liveChatMessagesCache.length);
  }
}

function setLiveChatLeaderboardOpen(open) {
  isLiveChatLeaderboardOpen = Boolean(open);
  const msgEl = document.getElementById('liveChatMessages');
  const lbEl = document.getElementById('liveChatLeaderboard');
  if (msgEl) msgEl.hidden = isLiveChatLeaderboardOpen;
  if (lbEl) lbEl.hidden = !isLiveChatLeaderboardOpen;
  updateLiveChatXpPillUi();
  if (isLiveChatLeaderboardOpen) {
    renderLiveChatLeaderboard(liveChatLeaderboardCache);
  } else {
    renderLiveChatMessages(liveChatMessagesCache);
  }
}

function formatLiveChatTime(ts) {
  try {
    if (!ts) return 'now';
    const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
    if (Number.isNaN(d.getTime())) return 'now';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  } catch (_) {
    return 'now';
  }
}

function clearLiveChatSubscription() {
  liveChatSubscribeSeq += 1;
  if (liveChatUnsub) {
    try { liveChatUnsub(); } catch (_) {}
    liveChatUnsub = null;
  }
  if (liveChatXpUnsub) {
    try { liveChatXpUnsub(); } catch (_) {}
    liveChatXpUnsub = null;
  }
  liveChatRoomKey = '';
}

function renderLiveChatLeaderboard(entries) {
  const lbEl = document.getElementById('liveChatLeaderboard');
  if (!lbEl) return;

  if (!entries.length) {
    const empty = document.createElement('div');
    empty.className = 'live-chat-empty';
    const ico = document.createElement('i');
    ico.className = 'fas fa-trophy';
    ico.style.color = '#ffd54f';
    ico.setAttribute('aria-hidden', 'true');
    const txt = document.createElement('span');
    txt.textContent = 'No XP yet in this room. Send a message for +5 XP (+10 XP for 25+ chars)!';
    empty.append(ico, txt);
    lbEl.replaceChildren(empty);
    return;
  }

  const activeUser = resolveLiveChatUser();
  const currentUid = activeUser && activeUser.uid ? String(activeUser.uid) : '';
  const frag = document.createDocumentFragment();

  entries.forEach((entry, idx) => {
    const rank = idx + 1;
    const isMine = Boolean(currentUid && entry.userId === currentUid);
    const row = document.createElement('div');
    row.className = 'live-chat-lb-row' + (isMine ? ' is-mine' : '');
    row.setAttribute('role', 'listitem');

    const rankEl = document.createElement('span');
    rankEl.className = 'live-chat-lb-rank' + (rank <= 3 ? ` rank-${rank}` : '');
    if (rank <= 3) {
      const crown = document.createElement('i');
      crown.className = 'fas fa-crown';
      crown.setAttribute('aria-hidden', 'true');
      rankEl.appendChild(crown);
    }
    rankEl.appendChild(document.createTextNode(`#${rank}`));

    const avatar = document.createElement('div');
    avatar.className = 'live-chat-avatar';
    const rawPhoto = typeof entry.photoUrl === 'string' ? entry.photoUrl.trim() : '';
    const displayName = String(entry.displayName || 'Viewer').trim() || 'Viewer';
    if (rawPhoto.startsWith('https://') && rawPhoto.length <= 500) {
      const img = document.createElement('img');
      img.src = rawPhoto;
      img.alt = displayName;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        avatar.textContent = displayName.charAt(0).toUpperCase() || 'V';
      };
      avatar.appendChild(img);
    } else {
      avatar.textContent = displayName.charAt(0).toUpperCase() || 'V';
    }

    const meta = document.createElement('div');
    meta.className = 'live-chat-lb-meta';
    const nameEl = document.createElement('div');
    nameEl.className = 'live-chat-lb-name';
    nameEl.textContent = displayName;
    const subEl = document.createElement('div');
    subEl.className = 'live-chat-lb-sub';
    subEl.textContent = `Lv ${computeLiveChatLevel(entry.xp)} • ${Number(entry.messageCount) || 0} msgs`;
    meta.append(nameEl, subEl);

    const xpEl = document.createElement('span');
    xpEl.className = 'live-chat-lb-xp';
    xpEl.textContent = `${Number(entry.xp) || 0} XP`;

    row.append(rankEl, avatar, meta, xpEl);
    frag.appendChild(row);
  });

  lbEl.replaceChildren(frag);
}

function renderLiveChatMessages(items) {
  const listEl = document.getElementById('liveChatMessages');
  updateLiveChatXpPillUi();
  if (!listEl) return;

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'live-chat-empty';
    const ico = document.createElement('i');
    ico.className = 'far fa-comment-dots';
    ico.setAttribute('aria-hidden', 'true');
    const txt = document.createElement('span');
    txt.textContent = activePlayingChannel ? 'No messages yet. Say hello to earn +5 XP!' : 'Select a channel to join live chat.';
    empty.append(ico, txt);
    listEl.replaceChildren(empty);
    return;
  }

  const activeUser = resolveLiveChatUser();
  const currentUid = activeUser && activeUser.uid ? String(activeUser.uid) : '';
  const frag = document.createDocumentFragment();

  items.forEach((msg) => {
    const isMine = Boolean(currentUid && msg.userId === currentUid);
    const row = document.createElement('div');
    row.className = 'live-chat-msg' + (isMine ? ' is-mine' : '');

    const mainRow = document.createElement('div');
    mainRow.className = 'live-chat-msg-main';

    const avatar = document.createElement('div');
    avatar.className = 'live-chat-avatar';
    const rawPhoto = typeof msg.senderPhotoUrl === 'string' ? msg.senderPhotoUrl.trim() : '';
    const senderName = String(msg.senderName || 'Viewer').trim() || 'Viewer';
    if (rawPhoto.startsWith('https://') && rawPhoto.length <= 500) {
      const img = document.createElement('img');
      img.src = rawPhoto;
      img.alt = senderName;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        avatar.textContent = senderName.charAt(0).toUpperCase() || 'V';
      };
      avatar.appendChild(img);
    } else {
      avatar.textContent = senderName.charAt(0).toUpperCase() || 'V';
    }

    const body = document.createElement('div');
    body.className = 'live-chat-msg-body';

    const meta = document.createElement('div');
    meta.className = 'live-chat-msg-meta';

    const nameEl = document.createElement('span');
    nameEl.className = 'live-chat-sender';
    nameEl.textContent = senderName;
    meta.appendChild(nameEl);

    const rank = liveChatRankMap.get(msg.userId);
    if (rank && rank <= 3) {
      const rankBadge = document.createElement('span');
      rankBadge.className = `live-chat-rank-badge rank-${rank}`;
      const crown = document.createElement('i');
      crown.className = 'fas fa-crown';
      crown.setAttribute('aria-hidden', 'true');
      rankBadge.append(crown, document.createTextNode(`#${rank}`));
      meta.appendChild(rankBadge);
    }

    const platEl = document.createElement('span');
    platEl.className = 'live-chat-platform';
    platEl.textContent = getLiveChatPlatformBadge(msg.platform);

    const timeEl = document.createElement('span');
    timeEl.className = 'live-chat-time';
    timeEl.textContent = formatLiveChatTime(msg.createdAt);

    meta.append(platEl, timeEl);
    body.appendChild(meta);

    if (msg.replyToName && msg.replyToText) {
      const quote = document.createElement('div');
      quote.className = 'live-chat-reply-quote';
      const replyIcon = document.createElement('i');
      replyIcon.className = 'fas fa-reply';
      replyIcon.setAttribute('aria-hidden', 'true');
      const quoteTxt = document.createElement('span');
      quoteTxt.textContent = `${msg.replyToName}: ${msg.replyToText}`;
      quote.append(replyIcon, quoteTxt);
      body.appendChild(quote);
    }

    const textEl = document.createElement('div');
    textEl.className = 'live-chat-text';
    textEl.textContent = String(msg.text || '');
    body.appendChild(textEl);

    const reactionUsers = msg.reactionUsers && typeof msg.reactionUsers === 'object' ? msg.reactionUsers : {};
    const myReaction = currentUid && typeof reactionUsers[currentUid] === 'string' ? reactionUsers[currentUid] : '';
    const counts = new Map();
    Object.values(reactionUsers).forEach((emoji) => {
      if (typeof emoji === 'string' && LIVE_CHAT_ALLOWED_REACTIONS.includes(emoji)) {
        counts.set(emoji, (counts.get(emoji) || 0) + 1);
      }
    });

    if (counts.size > 0) {
      const reactsRow = document.createElement('div');
      reactsRow.className = 'live-chat-reactions-row';
      const targetKey = liveChatRoomKey;
      const targetId = msg.id;
      counts.forEach((count, emoji) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'live-chat-reaction-pill' + (myReaction === emoji ? ' is-mine' : '');
        pill.setAttribute('aria-label', `${emoji} ${count} reactions`);
        pill.textContent = `${emoji} ${count}`;
        pill.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (targetKey && targetId) toggleLiveChatReaction(targetKey, targetId, emoji);
        });
        reactsRow.appendChild(pill);
      });
      body.appendChild(reactsRow);
    }

    mainRow.append(avatar, body);
    row.appendChild(mainRow);

    if (msg.id && liveChatRoomKey) {
      const actions = document.createElement('div');
      actions.className = 'live-chat-msg-actions';
      const targetKey = liveChatRoomKey;
      const targetId = msg.id;

      const reactBtn = document.createElement('button');
      reactBtn.type = 'button';
      reactBtn.className = 'live-chat-action-btn' + (liveChatActiveReactMsgId === targetId ? ' active' : '');
      reactBtn.setAttribute('aria-label', 'React to message');
      reactBtn.title = 'React';
      const reactIco = document.createElement('i');
      reactIco.className = 'far fa-smile';
      reactIco.setAttribute('aria-hidden', 'true');
      reactBtn.appendChild(reactIco);
      reactBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!resolveLiveChatUser()) {
          setLiveChatError('Sign in to react to messages.');
          return;
        }
        liveChatActiveReactMsgId = liveChatActiveReactMsgId === targetId ? '' : targetId;
        renderLiveChatMessages(liveChatMessagesCache);
      });
      actions.appendChild(reactBtn);

      const replyBtn = document.createElement('button');
      replyBtn.type = 'button';
      replyBtn.className = 'live-chat-action-btn';
      replyBtn.setAttribute('aria-label', 'Reply to message');
      replyBtn.title = 'Reply';
      const replyIco = document.createElement('i');
      replyIco.className = 'fas fa-reply';
      replyIco.setAttribute('aria-hidden', 'true');
      replyBtn.appendChild(replyIco);
      replyBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setLiveChatReplyTarget(msg);
      });
      actions.appendChild(replyBtn);

      if (isMine) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'live-chat-action-btn delete';
        delBtn.setAttribute('aria-label', 'Delete message');
        delBtn.title = 'Delete message';
        const delIcon = document.createElement('i');
        delIcon.className = 'far fa-trash-alt';
        delIcon.setAttribute('aria-hidden', 'true');
        delBtn.appendChild(delIcon);
        delBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          deleteLiveChatMessage(targetKey, targetId);
        });
        actions.appendChild(delBtn);
      }

      row.appendChild(actions);

      if (liveChatActiveReactMsgId === targetId) {
        const picker = document.createElement('div');
        picker.className = 'live-chat-inline-react-picker';
        LIVE_CHAT_ALLOWED_REACTIONS.forEach((emoji) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'live-chat-inline-react-btn' + (myReaction === emoji ? ' is-mine' : '');
          btn.setAttribute('aria-label', `React ${emoji}`);
          btn.textContent = emoji;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            toggleLiveChatReaction(targetKey, targetId, emoji);
          });
          picker.appendChild(btn);
        });
        row.appendChild(picker);
      }
    }

    frag.appendChild(row);
  });

  listEl.replaceChildren(frag);
  listEl.scrollTop = listEl.scrollHeight;
}

async function refreshLiveChatRoomForActiveChannel() {
  const chNameEl = document.getElementById('liveChatChannelName');
  const ch = activePlayingChannel;
  if (chNameEl && !chNameEl.classList.contains('xp-flash')) {
    chNameEl.textContent = ch && ch.name ? ch.name : 'Select a channel';
  }
  updateLiveChatAuthUi();
  setLiveChatError('');

  if (!isLiveChatOpen) return;
  if (!ch) {
    clearLiveChatSubscription();
    liveChatMessagesCache = [];
    liveChatLeaderboardCache = [];
    liveChatRankMap = new Map();
    renderLiveChatMessages([]);
    renderLiveChatLeaderboard([]);
    return;
  }

  const seq = ++liveChatSubscribeSeq;
  const ready = await ensureFirebaseInitialized();
  if (seq !== liveChatSubscribeSeq || !isLiveChatOpen) return;
  if (!ready || !fbSdk || !fbDb) {
    renderLiveChatMessages([]);
    setLiveChatError('Live Chat is unavailable right now.');
    return;
  }

  const key = await computeChannelStatsKey(ch);
  if (seq !== liveChatSubscribeSeq || !isLiveChatOpen) return;
  if (liveChatRoomKey === key && liveChatUnsub) return;

  if (liveChatUnsub) {
    try { liveChatUnsub(); } catch (_) {}
    liveChatUnsub = null;
  }
  if (liveChatXpUnsub) {
    try { liveChatXpUnsub(); } catch (_) {}
    liveChatXpUnsub = null;
  }
  liveChatRoomKey = key;

  const listEl = document.getElementById('liveChatMessages');
  if (listEl) {
    const loading = document.createElement('div');
    loading.className = 'live-chat-empty';
    loading.textContent = 'Connecting to live chat...';
    listEl.replaceChildren(loading);
  }

  try {
    const { fsMod } = fbSdk;
    const xpCol = fsMod.collection(fbDb, 'live_chat_rooms', key, 'xp');
    const xpQ = fsMod.query(xpCol, fsMod.orderBy('xp', 'desc'), fsMod.limit(20));
    liveChatXpUnsub = fsMod.onSnapshot(
      xpQ,
      { includeMetadataChanges: false },
      (snap) => {
        if (seq !== liveChatSubscribeSeq) return;
        const entries = [];
        const nextMap = new Map();
        snap.forEach((docSnap) => {
          const data = docSnap.data({ serverTimestamps: 'estimate' }) || {};
          const userId = String(data.userId || docSnap.id);
          entries.push({
            userId,
            displayName: String(data.displayName || 'Viewer'),
            photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : '',
            xp: Number(data.xp) || 0,
            messageCount: Number(data.messageCount) || 0,
            platform: String(data.platform || 'web')
          });
        });
        entries.sort((a, b) => b.xp - a.xp);
        entries.forEach((e, i) => nextMap.set(e.userId, i + 1));
        liveChatLeaderboardCache = entries;
        liveChatRankMap = nextMap;
        updateLiveChatXpPillUi();
        if (isLiveChatLeaderboardOpen) {
          renderLiveChatLeaderboard(entries);
        } else if (liveChatMessagesCache.length) {
          renderLiveChatMessages(liveChatMessagesCache);
        }
      },
      () => {}
    );

    const msgCol = fsMod.collection(fbDb, 'live_chat_rooms', key, 'messages');
    const q = fsMod.query(msgCol, fsMod.orderBy('createdAt', 'desc'), fsMod.limit(50));
    liveChatUnsub = fsMod.onSnapshot(
      q,
      { includeMetadataChanges: false },
      (snapshot) => {
        if (seq !== liveChatSubscribeSeq) return;
        const rows = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data({ serverTimestamps: 'estimate' }) || {};
          rows.push({
            id: docSnap.id,
            userId: String(data.userId || ''),
            senderName: String(data.senderName || 'Viewer'),
            senderPhotoUrl: typeof data.senderPhotoUrl === 'string' ? data.senderPhotoUrl : '',
            text: String(data.text || ''),
            platform: String(data.platform || 'web'),
            replyToId: typeof data.replyToId === 'string' ? data.replyToId : '',
            replyToName: typeof data.replyToName === 'string' ? data.replyToName : '',
            replyToText: typeof data.replyToText === 'string' ? data.replyToText : '',
            reactionUsers: data.reactionUsers && typeof data.reactionUsers === 'object' ? data.reactionUsers : {},
            createdAt: data.createdAt || null
          });
        });
        rows.reverse();
        liveChatMessagesCache = rows;
        setLiveChatError('');
        if (!isLiveChatLeaderboardOpen) {
          renderLiveChatMessages(rows);
        } else {
          updateLiveChatXpPillUi();
        }
      },
      () => {
        if (seq !== liveChatSubscribeSeq) return;
        setLiveChatError('Couldn\'t load chat messages.');
      }
    );
  } catch (_) {
    setLiveChatError('Couldn\'t connect to live chat.');
  }
}

async function awardLiveChatXp(roomKey, activeUser, displayName, photoUrl, xpDelta) {
  if (!fbSdk || !fbDb || !roomKey || !activeUser || !activeUser.uid) return 0;
  const { fsMod } = fbSdk;
  const safeDelta = Math.max(1, Math.min(15, Math.floor(xpDelta)));
  const uid = String(activeUser.uid);
  const xpRef = fsMod.doc(fbDb, 'live_chat_rooms', roomKey, 'xp', uid);

  if (typeof fsMod.runTransaction === 'function') {
    await fsMod.runTransaction(fbDb, async (tx) => {
      const snap = await tx.get(xpRef);
      if (!snap.exists()) {
        const createData = {
          userId: uid,
          displayName,
          xp: safeDelta,
          messageCount: 1,
          platform: getLiveChatPlatform(),
          updatedAt: fsMod.serverTimestamp()
        };
        if (photoUrl) createData.photoUrl = photoUrl;
        tx.set(xpRef, createData);
      } else {
        const data = snap.data() || {};
        const prevXp = Number(data.xp) || 0;
        const prevCount = Number(data.messageCount) || 0;
        const updateData = {
          userId: uid,
          displayName,
          xp: Math.min(1000000, prevXp + safeDelta),
          messageCount: Math.min(100000, prevCount + 1),
          platform: getLiveChatPlatform(),
          updatedAt: fsMod.serverTimestamp()
        };
        if (photoUrl) updateData.photoUrl = photoUrl;
        tx.update(xpRef, updateData);
      }
    });
    return safeDelta;
  }

  const snap = await fsMod.getDoc(xpRef);
  if (!snap.exists()) {
    const createData = {
      userId: uid,
      displayName,
      xp: safeDelta,
      messageCount: 1,
      platform: getLiveChatPlatform(),
      updatedAt: fsMod.serverTimestamp()
    };
    if (photoUrl) createData.photoUrl = photoUrl;
    await fsMod.setDoc(xpRef, createData);
  } else {
    const data = snap.data() || {};
    const updateData = {
      userId: uid,
      displayName,
      xp: Math.min(1000000, (Number(data.xp) || 0) + safeDelta),
      messageCount: Math.min(100000, (Number(data.messageCount) || 0) + 1),
      platform: getLiveChatPlatform(),
      updatedAt: fsMod.serverTimestamp()
    };
    if (photoUrl) updateData.photoUrl = photoUrl;
    await fsMod.updateDoc(xpRef, updateData);
  }
  return safeDelta;
}

async function sendLiveChatMessage(rawText) {
  if (isLiveChatSending) return;
  const ch = activePlayingChannel;
  const text = String(rawText || '').trim().slice(0, 300);
  if (!ch || !text) return;
  const activeUser = resolveLiveChatUser();
  if (!activeUser || !activeUser.uid) {
    setLiveChatError('Please sign in to send messages.');
    updateLiveChatAuthUi();
    return;
  }

  isLiveChatSending = true;
  setLiveChatError('');
  const sendBtn = document.getElementById('liveChatSendBtn');
  const inputEl = document.getElementById('liveChatInput');
  if (sendBtn) sendBtn.disabled = true;

  try {
    const ready = await ensureFirebaseInitialized();
    if (!ready || !fbSdk || !fbDb) {
      setLiveChatError('Live Chat is unavailable right now.');
      return;
    }
    const { fsMod } = fbSdk;
    const key = liveChatRoomKey || (await computeChannelStatsKey(ch));
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const senderName = String(activeUser.displayName || activeUser.email || 'Viewer').trim().slice(0, 60) || 'Viewer';
    const channelName = String(ch.name || 'Live Channel').trim().slice(0, 160) || 'Live Channel';
    const payload = {
      userId: String(activeUser.uid),
      senderName,
      text,
      channelName,
      platform: getLiveChatPlatform(),
      createdAt: fsMod.serverTimestamp()
    };
    const photo = typeof activeUser.photoURL === 'string' ? activeUser.photoURL.trim() : '';
    const safePhoto = photo.startsWith('https://') && photo.length <= 500 ? photo : '';
    if (safePhoto) {
      payload.senderPhotoUrl = safePhoto;
    }
    if (liveChatReplyTarget && liveChatReplyTarget.id && liveChatReplyTarget.senderName && liveChatReplyTarget.text) {
      payload.replyToId = liveChatReplyTarget.id.slice(0, 100);
      payload.replyToName = liveChatReplyTarget.senderName.slice(0, 60);
      payload.replyToText = liveChatReplyTarget.text.slice(0, 120);
    }
    await fsMod.setDoc(fsMod.doc(fbDb, 'live_chat_rooms', key, 'messages', msgId), payload);
    if (inputEl) inputEl.value = '';
    clearLiveChatReplyTarget();
    setLiveChatEmojiOpen(false);
    if (isLiveChatLeaderboardOpen) setLiveChatLeaderboardOpen(false);
    const xpDelta = computeLiveChatXpDelta(text);
    awardLiveChatXp(key, activeUser, senderName, safePhoto, xpDelta)
      .then((earned) => { if (earned > 0) flashLiveChatXpGain(earned); })
      .catch(() => {});
  } catch (_) {
    setLiveChatError('Failed to send message.');
  } finally {
    isLiveChatSending = false;
    if (sendBtn) sendBtn.disabled = false;
    syncLiveChatSendButtonVisibility();
  }
}

async function deleteLiveChatMessage(roomKey, messageId) {
  const activeUser = resolveLiveChatUser();
  if (!roomKey || !messageId || !activeUser || !activeUser.uid) return;
  try {
    const ready = await ensureFirebaseInitialized();
    if (!ready || !fbSdk || !fbDb) return;
    const { fsMod } = fbSdk;
    await fsMod.deleteDoc(fsMod.doc(fbDb, 'live_chat_rooms', roomKey, 'messages', messageId));
  } catch (_) {
    setLiveChatError('Could not delete message.');
  }
}

function setLiveChatOpen(open) {
  const playerBox = document.getElementById('playerContainer');
  const overlay = document.getElementById('liveChatOverlay');
  const tab = document.getElementById('liveChatEdgeTab');
  if (!playerBox || !overlay || !tab) return;

  const shouldOpen = Boolean(open);
  isLiveChatOpen = shouldOpen;
  if (shouldOpen) {
    if (playerBox.classList.contains('fs-suggest-open') && typeof setFsSuggestOpen === 'function') {
      setFsSuggestOpen(false);
    }
    document.getElementById('fsDrawer')?.classList.remove('open');
  }
  playerBox.classList.toggle('live-chat-open', shouldOpen);
  overlay.setAttribute('aria-hidden', shouldOpen ? 'false' : 'true');
  tab.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');

  if (shouldOpen) {
    refreshLiveChatRoomForActiveChannel();
  } else {
    clearLiveChatSubscription();
    clearLiveChatReplyTarget();
    setLiveChatEmojiOpen(false);
    setLiveChatQuickReactOpen(false);
    liveChatActiveReactMsgId = '';
    setLiveChatError('');
  }
}

function bindLiveChatEvents() {
  const tab = document.getElementById('liveChatEdgeTab');
  const closeBtn = document.getElementById('liveChatCloseBtn');
  const xpPill = document.getElementById('liveChatXpPill');
  const form = document.getElementById('liveChatForm');
  const input = document.getElementById('liveChatInput');
  const signInBtn = document.getElementById('liveChatSignInBtn');
  const overlay = document.getElementById('liveChatOverlay');
  const emojiBtn = document.getElementById('liveChatEmojiBtn');
  const emojiSearch = document.getElementById('liveChatEmojiSearch');
  const heartBtn = document.getElementById('liveChatHeartBtn');
  const replyCancelBtn = document.getElementById('liveChatReplyCancelBtn');

  buildLiveChatQuickReactMenu();
  updateLiveChatAuthUi();
  window.addEventListener('admxtv:auth-state', () => {
    updateLiveChatAuthUi();
    if (isLiveChatOpen && liveChatMessagesCache.length) {
      renderLiveChatMessages(liveChatMessagesCache);
    }
  });

  tab?.addEventListener('click', (e) => {
    e.stopPropagation();
    setLiveChatOpen(true);
  });
  closeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setLiveChatOpen(false);
  });
  xpPill?.addEventListener('click', (e) => {
    e.stopPropagation();
    setLiveChatLeaderboardOpen(!isLiveChatLeaderboardOpen);
  });
  overlay?.addEventListener('click', (e) => {
    e.stopPropagation();
  });
  emojiBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setLiveChatEmojiOpen(!isLiveChatEmojiOpen);
  });
  emojiSearch?.addEventListener('input', (e) => {
    e.stopPropagation();
    liveChatEmojiSearch = e.target.value || '';
    renderLiveChatEmojiPicker();
  });
  emojiSearch?.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') setLiveChatEmojiOpen(false);
  });
  heartBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setLiveChatQuickReactOpen(!isLiveChatQuickReactOpen);
  });
  replyCancelBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    clearLiveChatReplyTarget();
  });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input) sendLiveChatMessage(input.value);
  });
  input?.addEventListener('input', () => {
    syncLiveChatSendButtonVisibility();
  });
  input?.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      if (isLiveChatEmojiOpen) {
        setLiveChatEmojiOpen(false);
      } else if (isLiveChatQuickReactOpen) {
        setLiveChatQuickReactOpen(false);
      } else {
        setLiveChatOpen(false);
      }
    }
  });
  signInBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    handleCloudSyncButton();
  });
}

window.__admxtvCleanup = () => {
  try { clearLiveChatSubscription(); } catch (_) {}
  try { clearInterval(streamPollTimer); } catch (_) {}
  try { clearInterval(streamSnapshotPollTimer); } catch (_) {}
  try { clearTimeout(streamPollDebounceTimer); } catch (_) {}
  try { if (window.__admxtvStopLiveTranslation) window.__admxtvStopLiveTranslation(); } catch (_) {}
  try { stopSidebarVideoPreview(); } catch (_) {}
  try { destroyActivePlayers(); } catch (_) {}
};

function showUpdateBannerUI({ title, sub, percent = null, buttonText = 'Update Now', disabled = false }) {
  const banner = document.getElementById('updateBanner');
  if (!banner) return;
  const titleEl = document.getElementById('updateBannerTitle');
  const subEl = document.getElementById('updateBannerSub');
  const trackEl = document.getElementById('updateProgressTrack');
  const fillEl = document.getElementById('updateProgressFill');
  const btnEl = document.getElementById('updateNowBtn');

  if (titleEl) titleEl.textContent = title;
  if (subEl) subEl.textContent = sub;
  if (trackEl && fillEl) {
    if (typeof percent === 'number') {
      trackEl.style.display = 'block';
      fillEl.style.width = `${Math.max(0, Math.min(100, percent))}%`;
    } else {
      trackEl.style.display = 'none';
    }
  }
  if (btnEl) {
    btnEl.disabled = disabled;
    btnEl.innerHTML = `<i class="fas fa-download"></i> ${escapeHtml(buttonText)}`;
  }
  banner.style.display = 'flex';
}

function hideUpdateBannerUI() {
  const banner = document.getElementById('updateBanner');
  if (banner) banner.style.display = 'none';
}

async function checkWebReleaseUpdate(manual = false) {
  if (!window.admxtvUpdater) {
    hideUpdateBannerUI();
    return;
  }

  const badge = document.getElementById('updateCheckBadge');
  if (manual && badge) badge.textContent = '...';

  try {
    await window.admxtvUpdater.checkForUpdates(manual);
  } catch (_) {
    if (manual) showToast('Unable to check updates');
  } finally {
    if (badge) badge.textContent = 'CHECK';
  }
}

function setupUpdateNotifier() {
  const versionLabel = document.getElementById('appVersionLabel');
  const checkBtn = document.getElementById('checkUpdateBtn');
  const updateNowBtn = document.getElementById('updateNowBtn');
  const dismissBtn = document.getElementById('updateDismissBtn');

  // WebApp is served live and is always up to date; Android handles updates natively in Kotlin.
  if (!window.admxtvUpdater) {
    hideUpdateBannerUI();
    if (checkBtn) checkBtn.style.display = 'none';
    try { localStorage.removeItem('admxtv_release_cache_v1'); } catch (_) {}
    return;
  }

  if (checkBtn) {
    checkBtn.style.display = 'flex';
    checkBtn.onclick = () => checkWebReleaseUpdate(true);
  }
  if (versionLabel) {
    versionLabel.textContent = `Check for Updates (v${ADMXTV_APP_VERSION})`;
  }

  window.admxtvUpdater.getVersion().then((ver) => {
    if (ver && versionLabel) versionLabel.textContent = `Check for Updates (v${ver})`;
  }).catch(() => {});

  window.admxtvUpdater.onStatus((status) => {
    if (!status) return;
    const badge = document.getElementById('updateCheckBadge');
    if (status.state === 'available') {
      showUpdateBannerUI({
        title: `Update Available • v${status.version}`,
        sub: status.notes || 'Click Update Now to download and install automatically.',
        buttonText: status.nativeAutoInstall ? 'Update Now' : 'Download Update'
      });
      if (badge) badge.textContent = `v${status.version}`;
      if (status.manual) showToast(`Update v${status.version} available!`);
    } else if (status.state === 'downloading') {
      const pct = typeof status.percent === 'number' ? status.percent : 0;
      showUpdateBannerUI({
        title: `Downloading Update${status.version ? ` v${status.version}` : ''}... ${pct}%`,
        sub: 'App will restart automatically when ready.',
        percent: pct,
        buttonText: `Downloading ${pct}%`,
        disabled: true
      });
    } else if (status.state === 'downloaded') {
      showUpdateBannerUI({
        title: 'Update Ready — Restarting...',
        sub: 'Installing new version now.',
        percent: 100,
        buttonText: 'Restarting...',
        disabled: true
      });
    } else if (status.state === 'up-to-date') {
      hideUpdateBannerUI();
      if (badge) badge.textContent = 'CHECK';
      if (status.manual) showToast(`ADMxTV v${status.version || ADMXTV_APP_VERSION} is up to date`);
    } else if (status.state === 'error' && status.manual) {
      if (badge) badge.textContent = 'CHECK';
      showToast('Unable to check for updates');
    }
  });

  if (dismissBtn) {
    dismissBtn.onclick = () => hideUpdateBannerUI();
  }
  if (updateNowBtn) {
    updateNowBtn.onclick = async () => {
      updateNowBtn.disabled = true;
      await window.admxtvUpdater.installUpdate();
    };
  }
}

function saveSearchHistoryTerm(term) {
  const clean = String(term || '').trim();
  if (clean.length < 2) return;
  const lower = clean.toLowerCase();
  searchHistory = [clean, ...searchHistory.filter((item) => item.toLowerCase() !== lower)].slice(0, 10);
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(searchHistory));
  } catch (_) {}
  renderSearchHistory();
}

function removeSearchHistoryTerm(term) {
  const lower = String(term || '').toLowerCase();
  searchHistory = searchHistory.filter((item) => item.toLowerCase() !== lower);
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(searchHistory));
  } catch (_) {}
  renderSearchHistory();
}

function clearSearchHistory() {
  searchHistory = [];
  try {
    localStorage.removeItem(SEARCH_HISTORY_KEY);
  } catch (_) {}
  renderSearchHistory();
}

function renderSearchHistory() {
  const listEl = document.getElementById('searchHistoryList');
  const ddEl = document.getElementById('searchHistoryDropdown');
  const chipsRow = document.getElementById('searchHistoryChipsRow');
  const chipsList = document.getElementById('searchHistoryChipsList');

  if (listEl) {
    listEl.innerHTML = '';
    searchHistory.forEach((term) => {
      const row = document.createElement('div');
      row.className = 'sh-item';
      row.innerHTML = `
        <span class="sh-item-query"><i class="fas fa-history"></i> ${escapeHtml(term)}</span>
        <button type="button" class="sh-remove-btn" title="Remove search" aria-label="Remove ${escapeHtml(term)}"><i class="fas fa-times"></i></button>`;
      row.onclick = (e) => {
        if (e.target.closest('.sh-remove-btn')) {
          e.stopPropagation();
          removeSearchHistoryTerm(term);
          return;
        }
        if (typeof window.__admxtvApplySearchTerm === 'function') {
          window.__admxtvApplySearchTerm(term, true);
        }
      };
      listEl.appendChild(row);
    });
  }
  if (ddEl && searchHistory.length === 0) ddEl.hidden = true;

  if (chipsRow && chipsList) {
    chipsList.innerHTML = '';
    if (searchHistory.length === 0) {
      chipsRow.hidden = true;
    } else {
      chipsRow.hidden = false;
      searchHistory.slice(0, 6).forEach((term) => {
        const chip = document.createElement('span');
        chip.className = 'sh-chip';
        chip.tabIndex = 0;
        chip.innerHTML = `${escapeHtml(term)} <button type="button" class="sh-chip-del" aria-label="Remove ${escapeHtml(term)}"><i class="fas fa-times"></i></button>`;
        chip.onclick = (e) => {
          if (e.target.closest('.sh-chip-del')) {
            e.stopPropagation();
            removeSearchHistoryTerm(term);
            return;
          }
          if (typeof window.__admxtvApplySearchTerm === 'function') {
            window.__admxtvApplySearchTerm(term, true);
          }
        };
        chip.onkeydown = (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (typeof window.__admxtvApplySearchTerm === 'function') {
              window.__admxtvApplySearchTerm(term, true);
            }
          }
        };
        chipsList.appendChild(chip);
      });
    }
  }
}

// =========================================================
// Interactive XMLTV Program Guide & 5-Minute Show Reminders
// =========================================================

function normalizeEpgChannelName(raw) {
  const lower = String(raw || '')
    .toLowerCase()
    .replace(/&amp;/g, 'and')
    .replace(/&/g, 'and')
    .replace(/\[.*?\]|\(.*?\)/g, ' ');
  const stripped = lower.replace(/\b(hd|fhd|uhd|4k|sd|tv|live|channel|bd|bangla|english|uk|us|usa|in|pk)\b/gi, ' ');
  const compact = stripped.replace(/[^a-z0-9]+/g, '');
  return compact || lower.replace(/[^a-z0-9]+/g, '');
}

function parseXmltvTimestampMs(raw) {
  const s = String(raw || '').trim();
  if (s.length < 12) return null;
  const m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\s*([+-]\d{2}:?\d{2}|Z))?$/);
  if (m) {
    const year = m[1];
    const mon = m[2];
    const day = m[3];
    const hh = m[4];
    const mm = m[5];
    const ss = m[6] || '00';
    let tz = (m[7] || 'Z').trim();
    if (tz && tz !== 'Z' && !tz.includes(':')) {
      tz = `${tz.slice(0, 3)}:${tz.slice(3, 5)}`;
    }
    const ms = Date.parse(`${year}-${mon}-${day}T${hh}:${mm}:${ss}${tz || 'Z'}`);
    return Number.isFinite(ms) ? ms : null;
  }
  const iso = Date.parse(s);
  return Number.isFinite(iso) ? iso : null;
}

function formatClockHhMm(ms) {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch (_) {
    return '--:--';
  }
}

function getAllLiveCatalogChannels() {
  const seen = new Set();
  const result = [];
  [...allChannels, ...customPlaylistChannels].forEach((ch) => {
    if (!ch || ch.isMovie || !ch.url || seen.has(ch.url)) return;
    seen.add(ch.url);
    result.push(ch);
  });
  return result;
}

function getCurrentProgramForChannel(ch, nowMs = Date.now()) {
  if (!ch || ch.isMovie || !ch.url) return null;
  const list = epgProgramsByChannelKey.get(ch.url);
  if (!list || list.length === 0) return null;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (nowMs >= p.startTimeMs && nowMs < p.endTimeMs) return p;
  }
  return null;
}

function getNextProgramForChannel(ch, nowMs = Date.now()) {
  if (!ch || ch.isMovie || !ch.url) return null;
  const list = epgProgramsByChannelKey.get(ch.url);
  if (!list || list.length === 0) return null;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.startTimeMs > nowMs) return p;
  }
  return null;
}

function getChannelNotifyKey(ch) {
  if (!ch) return '';
  const url = String(ch.url || '').trim().toLowerCase();
  if (url) return url;
  return normalizeEpgChannelName(ch.tvgId || ch.tvgName || ch.name || '');
}

function isChannelNotificationEnabled(ch) {
  const key = getChannelNotifyKey(ch);
  return Boolean(key && channelNotificationSubs[key]);
}

function saveChannelNotificationSubsStorage() {
  try {
    localStorage.setItem(CHANNEL_NOTIFICATIONS_KEY, JSON.stringify(channelNotificationSubs));
  } catch (_) {}
}

function updateChannelNotifyButtonUi() {
  const btn = document.getElementById('channelNotifyBtn');
  if (!btn) return;
  const ch = activePlayingChannel || getCurrentChannelList()[currentIndex] || null;
  const enabled = isChannelNotificationEnabled(ch);
  btn.classList.toggle('active', enabled);
  btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  btn.disabled = !ch;
  btn.title = ch
    ? (enabled
      ? `Notifications ON for ${ch.name} (click to mute)`
      : `Turn on pre-show notifications for ${ch.name}`)
    : 'Select a channel to manage notifications';
  btn.innerHTML = enabled
    ? '<i class="fas fa-bell"></i> <span>Notify ON</span>'
    : '<i class="far fa-bell"></i> <span>Notify</span>';
}

function syncAutoRemindersForSubscribedChannels(nowMs = Date.now()) {
  const subscribedKeys = new Set(Object.keys(channelNotificationSubs));
  let changed = false;

  // Drop auto-generated reminders whose channel was unsubscribed
  const retained = showReminders.filter((rem) => {
    if (!rem.autoChannelSub) return true;
    const chKey = getChannelNotifyKey({ url: rem.channelUrl, name: rem.channelName });
    const keep = subscribedKeys.has(chKey) && rem.endTimeMs > nowMs;
    if (!keep) changed = true;
    return keep;
  });

  const existingIds = new Set(retained.map((r) => `${getChannelNotifyKey({ url: r.channelUrl, name: r.channelName })}|${r.startTimeMs}|${r.title}`));
  const horizonEndMs = nowMs + 18 * 60 * 60 * 1000;
  const catalog = getAllLiveCatalogChannels();

  subscribedKeys.forEach((subKey) => {
    const subInfo = channelNotificationSubs[subKey];
    if (!subInfo) return;
    const matchedCh = catalog.find((c) => getChannelNotifyKey(c) === subKey) || {
      url: subInfo.channelUrl || '',
      name: subInfo.channelName || 'Subscribed Channel',
      logo: subInfo.channelLogo || DEFAULT_CHANNEL_LOGO,
      isMovie: false,
    };
    const progs = epgProgramsByChannelKey.get(matchedCh.url) || [];
    progs.forEach((prog) => {
      if (prog.endTimeMs <= nowMs || prog.startTimeMs > horizonEndMs) return;
      const dedupKey = `${subKey}|${prog.startTimeMs}|${prog.title}`;
      if (existingIds.has(dedupKey)) return;
      existingIds.add(dedupKey);
      const id = `sub_${matchedCh.url.length}_${prog.startTimeMs}_${prog.title.slice(0, 14).replace(/\W+/g, '')}`;
      retained.push({
        id,
        channelUrl: matchedCh.url,
        channelName: matchedCh.name,
        channelLogo: matchedCh.logo || DEFAULT_CHANNEL_LOGO,
        title: prog.title,
        startTimeMs: prog.startTimeMs,
        endTimeMs: prog.endTimeMs,
        notified: false,
        alertDismissed: false,
        autoChannelSub: true,
      });
      changed = true;
    });
  });

  if (changed) {
    showReminders = retained.sort((a, b) => a.startTimeMs - b.startTimeMs);
    saveShowRemindersStorage();
  }
}

async function toggleCurrentChannelNotification() {
  const ch = activePlayingChannel || getCurrentChannelList()[currentIndex] || null;
  if (!ch || !ch.url) {
    showToast('Select a channel first.');
    return;
  }
  const key = getChannelNotifyKey(ch);
  if (!key) return;

  if (channelNotificationSubs[key]) {
    delete channelNotificationSubs[key];
    saveChannelNotificationSubsStorage();
    showReminders = showReminders.filter((r) => {
      if (!r.autoChannelSub) return true;
      return getChannelNotifyKey({ url: r.channelUrl, name: r.channelName }) !== key;
    });
    if (activeInAppReminder && activeInAppReminder.autoChannelSub &&
      getChannelNotifyKey({ url: activeInAppReminder.channelUrl, name: activeInAppReminder.channelName }) === key) {
      activeInAppReminder = null;
      const banner = document.getElementById('epgReminderBanner');
      if (banner) {
        banner.hidden = true;
        banner.classList.remove('alert-pulsing');
      }
    }
    saveShowRemindersStorage();
    updateChannelNotifyButtonUi();
    if (epgTimelineOpen && epgFilterMode === 'reminders') renderEpgRemindersPane();
    showToast(`Notifications muted for "${ch.name}"`);
    return;
  }

  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch (_) {}
  }

  channelNotificationSubs[key] = {
    channelUrl: ch.url,
    channelName: ch.name,
    channelLogo: ch.logo || DEFAULT_CHANNEL_LOGO,
    enabledAt: Date.now(),
  };
  saveChannelNotificationSubsStorage();
  updateChannelNotifyButtonUi();
  syncAutoRemindersForSubscribedChannels(Date.now());
  checkDueShowReminders(Date.now());

  const upcomingCount = showReminders.filter(
    (r) => getChannelNotifyKey({ url: r.channelUrl, name: r.channelName }) === key && r.endTimeMs > Date.now()
  ).length;
  if (upcomingCount > 0) {
    showToast(`Notifications ON for "${ch.name}" (${upcomingCount} scheduled shows)`);
  } else {
    showToast(`Notifications ON for "${ch.name}" (syncing XMLTV alerts)`);
    if (epgProgramsByChannelKey.size === 0 && !epgLoading) {
      loadEpgForCatalog(false);
    }
  }
  if (epgTimelineOpen) {
    if (epgFilterMode === 'reminders') renderEpgRemindersPane();
    else renderEpgTimeline(false);
  }
}

function renderLiveGuideNowWatchingBar() {
  const bar = document.getElementById('liveGuideNowWatchingBar');
  if (!bar) return;
  const ch = activePlayingChannel;
  if (!ch || !ch.url) {
    bar.hidden = true;
    return;
  }

  const nowMs = Date.now();
  const thumbWrap = document.getElementById('lgnwThumbWrap');
  const logoEl = document.getElementById('lgnwLogo');
  const typePill = document.getElementById('lgnwTypePill');
  const nameEl = document.getElementById('lgnwChannelName');
  const groupEl = document.getElementById('lgnwChannelGroup');
  const nowTitleEl = document.getElementById('lgnwNowTitle');
  const nowTimeEl = document.getElementById('lgnwNowTime');
  const progressFill = document.getElementById('lgnwProgressFill');
  const nextRowEl = document.getElementById('lgnwNextRow');
  const nextTitleEl = document.getElementById('lgnwNextTitle');
  const nextTimeEl = document.getElementById('lgnwNextTime');

  bar.hidden = false;
  if (thumbWrap) thumbWrap.classList.toggle('is-movie', Boolean(ch.isMovie));
  if (logoEl) {
    const fallback = ch.isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO;
    logoEl.src = ch.logo || fallback;
    logoEl.alt = ch.name || 'Now Watching';
    logoEl.onerror = () => { logoEl.src = fallback; };
  }
  if (typePill) {
    typePill.textContent = ch.isMovie ? 'VOD' : 'LIVE';
    typePill.classList.toggle('vod', Boolean(ch.isMovie));
  }
  if (nameEl) nameEl.textContent = ch.name || 'Live Stream';
  if (groupEl) {
    const parts = [ch.group || (ch.isMovie ? 'Movies' : 'Live TV')];
    if (ch.tmdbYear) parts.push(ch.tmdbYear);
    if (ch.tmdbRating) parts.push(`★ ${ch.tmdbRating}`);
    groupEl.textContent = parts.join(' • ');
  }

  if (ch.isMovie) {
    const resumePct = getResumePercent(ch.url);
    if (nowTitleEl) nowTitleEl.textContent = ch.name || 'On-Demand Feature';
    if (nowTimeEl) nowTimeEl.textContent = resumePct > 0 ? `${Math.round(resumePct)}% watched` : 'ON DEMAND';
    if (progressFill) progressFill.style.width = `${resumePct > 0 ? Math.min(100, resumePct) : 100}%`;
    if (nextRowEl) nextRowEl.hidden = false;
    if (nextTitleEl) nextTitleEl.textContent = ch.group || 'Movies Catalog';
    if (nextTimeEl) nextTimeEl.textContent = '';
    return;
  }

  const epgNow = getCurrentProgramForChannel(ch, nowMs);
  const epgNext = getNextProgramForChannel(ch, nowMs);

  if (epgNow) {
    const pct = Math.max(0, Math.min(100, ((nowMs - epgNow.startTimeMs) / Math.max(1, epgNow.endTimeMs - epgNow.startTimeMs)) * 100));
    const minLeft = Math.max(1, Math.round((epgNow.endTimeMs - nowMs) / 60000));
    if (nowTitleEl) {
      nowTitleEl.textContent = epgNow.title;
      nowTitleEl.title = epgNow.title;
    }
    if (nowTimeEl) {
      nowTimeEl.textContent = `${formatClockHhMm(epgNow.startTimeMs)} – ${formatClockHhMm(epgNow.endTimeMs)} • ${minLeft}m left`;
    }
    if (progressFill) progressFill.style.width = `${pct.toFixed(1)}%`;
  } else {
    if (nowTitleEl) {
      nowTitleEl.textContent = epgLoading
        ? 'Syncing XMLTV broadcast schedule...'
        : 'Live Broadcast • No XMLTV match';
    }
    if (nowTimeEl) nowTimeEl.textContent = 'LIVE NOW';
    if (progressFill) progressFill.style.width = '100%';
  }

  if (nextRowEl) nextRowEl.hidden = false;
  if (epgNext) {
    if (nextTitleEl) {
      nextTitleEl.textContent = epgNext.title;
      nextTitleEl.title = epgNext.title;
    }
    if (nextTimeEl) {
      nextTimeEl.textContent = `${formatClockHhMm(epgNext.startTimeMs)} – ${formatClockHhMm(epgNext.endTimeMs)}`;
    }
  } else {
    if (nextTitleEl) nextTitleEl.textContent = 'Open TV Guide for upcoming schedule';
    if (nextTimeEl) nextTimeEl.textContent = '';
  }
}

function updateVisibleChannelCardsEpg() {
  renderLiveGuideNowWatchingBar();
  if (!channelGrid) return;
  const cards = channelGrid.querySelectorAll('.channel-item');
  const nowMs = Date.now();
  cards.forEach((card) => {
    const url = card.dataset.url;
    if (!url) return;
    const ch = getAllLiveCatalogChannels().find((c) => c.url === url);
    if (!ch) return;
    const epgNow = getCurrentProgramForChannel(ch, nowMs);
    let nowEl = card.querySelector('.channel-epg-now');
    let progEl = card.querySelector('.channel-epg-progress');
    if (epgNow) {
      const pct = Math.max(0, Math.min(100, ((nowMs - epgNow.startTimeMs) / Math.max(1, epgNow.endTimeMs - epgNow.startTimeMs)) * 100));
      if (!nowEl) {
        nowEl = document.createElement('div');
        nowEl.className = 'channel-epg-now';
        card.appendChild(nowEl);
      }
      nowEl.textContent = epgNow.title;
      nowEl.title = epgNow.title;
      if (!progEl) {
        progEl = document.createElement('div');
        progEl.className = 'channel-epg-progress';
        progEl.innerHTML = '<div class="channel-epg-progress-fill"></div>';
        card.appendChild(progEl);
      }
      const fillEl = progEl.querySelector('.channel-epg-progress-fill');
      if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
    } else {
      if (nowEl) nowEl.remove();
      if (progEl) progEl.remove();
    }
  });
}

function buildEpgSourceList() {
  const list = [];
  const seenUrls = new Set();
  const pushSrc = (id, label, url, origin) => {
    const clean = String(url || '').trim();
    if (!/^https?:\/\//i.test(clean) || seenUrls.has(clean)) return;
    seenUrls.add(clean);
    const prev = epgSources.find((s) => s.url === clean);
    list.push({
      id,
      label,
      url: clean,
      origin,
      programCount: prev ? prev.programCount : 0,
      lastError: prev ? prev.lastError : '',
    });
  };
  discoveredPlaylistEpgUrls.forEach((u, idx) => pushSrc(`pl_${idx}`, `Playlist EPG #${idx + 1}`, u, 'PLAYLIST_HEADER'));
  customXmltvUrls.forEach((u, idx) => pushSrc(`cust_${idx}`, `Custom EPG #${idx + 1}`, u, 'CUSTOM_URL'));
  DEFAULT_PUBLIC_EPG_SOURCES.forEach((s) => pushSrc(s.id, s.label, s.url, s.origin));
  return list;
}

async function fetchXmltvTextWithGzipFallback(url) {
  const tryUrl = async (targetUrl) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);
    try {
      const res = await fetch(targetUrl, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const isGzip = (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) || /\.gz(\?|$)/i.test(url);
      if (isGzip && bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
        if (typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('gzip');
          const stream = new Blob([buf]).stream().pipeThrough(ds);
          return await new Response(stream).text();
        }
        throw new Error('GZIP unsupported in this browser');
      }
      return new TextDecoder('utf-8').decode(bytes);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await tryUrl(url);
  } catch (directErr) {
    if (PROXY_URL) {
      try {
        return await tryUrl(`${PROXY_URL}?url=${encodeURIComponent(url)}`);
      } catch (proxyErr) {
        throw proxyErr;
      }
    }
    throw directErr;
  }
}

function buildEpgLookupIndex(catalog) {
  const byTvgId = new Map();
  const byNormName = new Map();
  const addKey = (map, key, chUrl) => {
    if (!key) return;
    let set = map.get(key);
    if (!set) {
      set = new Set();
      map.set(key, set);
    }
    set.add(chUrl);
  };
  catalog.forEach((ch) => {
    if (ch.tvgId) {
      addKey(byTvgId, ch.tvgId.trim().toLowerCase(), ch.url);
    }
    if (ch.tvgName) {
      addKey(byNormName, normalizeEpgChannelName(ch.tvgName), ch.url);
    }
    if (ch.name) {
      addKey(byNormName, normalizeEpgChannelName(ch.name), ch.url);
    }
  });
  return { byTvgId, byNormName };
}

function parseXmltvDocument(xmlText, lookupIndex, windowStartMs, windowEndMs) {
  const out = new Map();
  if (!xmlText || !xmlText.includes('<')) return out;
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  if (!doc || doc.querySelector('parsererror')) return out;

  const xmlChanMatches = new Map();
  const channelNodes = doc.getElementsByTagName('channel');
  for (let i = 0; i < channelNodes.length; i++) {
    const chEl = channelNodes[i];
    const xmlId = (chEl.getAttribute('id') || '').trim();
    if (!xmlId) continue;
    const matched = new Set();
    const idHits = lookupIndex.byTvgId.get(xmlId.toLowerCase());
    if (idHits) idHits.forEach((u) => matched.add(u));
    const normIdHits = lookupIndex.byNormName.get(normalizeEpgChannelName(xmlId));
    if (normIdHits) normIdHits.forEach((u) => matched.add(u));
    const dns = chEl.getElementsByTagName('display-name');
    for (let j = 0; j < dns.length; j++) {
      const dn = (dns[j].textContent || '').trim();
      const dnHits = lookupIndex.byNormName.get(normalizeEpgChannelName(dn));
      if (dnHits) dnHits.forEach((u) => matched.add(u));
    }
    if (matched.size > 0) xmlChanMatches.set(xmlId, matched);
  }

  const progNodes = doc.getElementsByTagName('programme');
  for (let i = 0; i < progNodes.length; i++) {
    const pEl = progNodes[i];
    const xmlChanId = (pEl.getAttribute('channel') || '').trim();
    if (!xmlChanId) continue;
    let targetUrls = xmlChanMatches.get(xmlChanId);
    if (!targetUrls) {
      const directSet = new Set();
      const idHits = lookupIndex.byTvgId.get(xmlChanId.toLowerCase());
      if (idHits) idHits.forEach((u) => directSet.add(u));
      const normHits = lookupIndex.byNormName.get(normalizeEpgChannelName(xmlChanId));
      if (normHits) normHits.forEach((u) => directSet.add(u));
      if (directSet.size > 0) {
        xmlChanMatches.set(xmlChanId, directSet);
        targetUrls = directSet;
      }
    }
    if (!targetUrls || targetUrls.size === 0) continue;

    const startMs = parseXmltvTimestampMs(pEl.getAttribute('start'));
    if (startMs === null) continue;
    const parsedEnd = parseXmltvTimestampMs(pEl.getAttribute('stop'));
    const endMs = parsedEnd && parsedEnd > startMs ? parsedEnd : startMs + 30 * 60 * 1000;
    if (endMs < windowStartMs || startMs > windowEndMs) continue;

    const titleEl = pEl.getElementsByTagName('title')[0];
    const title = titleEl ? (titleEl.textContent || '').trim() : '';
    if (!title) continue;
    const descEl = pEl.getElementsByTagName('desc')[0];
    const catEl = pEl.getElementsByTagName('category')[0];
    const progObj = {
      id: `${xmlChanId}|${startMs}|${title.toLowerCase()}`,
      channelId: xmlChanId,
      title,
      description: descEl ? (descEl.textContent || '').trim() : '',
      category: catEl ? (catEl.textContent || '').trim() : '',
      startTimeMs: startMs,
      endTimeMs: endMs,
    };

    targetUrls.forEach((u) => {
      let bucket = out.get(u);
      if (!bucket) {
        bucket = [];
        out.set(u, bucket);
      }
      bucket.push(progObj);
    });
  }
  return out;
}

async function loadEpgForCatalog(forceRefresh = false) {
  if (epgLoading) return;
  if (!forceRefresh && epgLastUpdatedMs > 0 && Date.now() - epgLastUpdatedMs < 15 * 60 * 1000) {
    return;
  }
  const liveCatalog = getAllLiveCatalogChannels();
  epgSources = buildEpgSourceList();
  if (liveCatalog.length === 0) return;

  epgLoading = true;
  updateEpgHeaderMetaUi();
  if (epgSourcesDrawerOpen) renderEpgSourcesList();

  try {
    const nowMs = Date.now();
    const windowStartMs = nowMs - EPG_PAST_WINDOW_MS;
    const windowEndMs = nowMs + EPG_FUTURE_WINDOW_MS;
    const lookupIndex = buildEpgLookupIndex(liveCatalog);

    const merged = new Map();
    const results = await Promise.all(
      epgSources.map(async (src) => {
        try {
          const xmlText = await fetchXmltvTextWithGzipFallback(src.url);
          const parsedMap = parseXmltvDocument(xmlText, lookupIndex, windowStartMs, windowEndMs);
          let count = 0;
          parsedMap.forEach((list) => { count += list.length; });
          return {
            source: { ...src, programCount: count, lastError: '' },
            parsedMap,
          };
        } catch (err) {
          return {
            source: { ...src, programCount: 0, lastError: err && err.message ? err.message : 'Load failed' },
            parsedMap: new Map(),
          };
        }
      })
    );

    epgSources = results.map((r) => r.source);
    results.forEach(({ parsedMap }) => {
      parsedMap.forEach((list, chUrl) => {
        let bucket = merged.get(chUrl);
        if (!bucket) {
          bucket = [];
          merged.set(chUrl, bucket);
        }
        list.forEach((p) => {
          if (!bucket.some((x) => x.startTimeMs === p.startTimeMs && x.title === p.title)) {
            bucket.push(p);
          }
        });
      });
    });

    merged.forEach((list) => list.sort((a, b) => a.startTimeMs - b.startTimeMs));
    epgProgramsByChannelKey = merged;
    epgLastUpdatedMs = Date.now();
    syncAutoRemindersForSubscribedChannels(epgLastUpdatedMs);
    checkDueShowReminders(epgLastUpdatedMs);
  } finally {
    epgLoading = false;
    updateEpgHeaderMetaUi();
    updateVisibleChannelCardsEpg();
    if (epgSourcesDrawerOpen) renderEpgSourcesList();
    if (epgTimelineOpen) {
      if (epgFilterMode === 'reminders') renderEpgRemindersPane();
      else renderEpgTimeline();
    }
  }
}

function saveCustomXmltvUrlsStorage() {
  try {
    localStorage.setItem(CUSTOM_XMLTV_URLS_KEY, JSON.stringify(customXmltvUrls));
  } catch (_) {}
}

function saveShowRemindersStorage() {
  try {
    localStorage.setItem(SHOW_REMINDERS_KEY, JSON.stringify(showReminders));
  } catch (_) {}
  updateEpgHeaderMetaUi();
}

function hasActivePreShowAlert(nowMs = Date.now()) {
  if (activeInAppReminder) return true;
  return showReminders.some((r) => r.notified && !r.alertDismissed && nowMs < r.endTimeMs);
}

function updateEpgHeaderMetaUi() {
  const badge = document.getElementById('epgGuideReminderBadge');
  const activeCount = showReminders.length;
  const isPulsing = hasActivePreShowAlert(Date.now());
  if (badge) {
    badge.textContent = String(activeCount);
    badge.hidden = activeCount === 0 && !isPulsing;
    if (activeCount === 0 && isPulsing) badge.textContent = '!';
    badge.classList.toggle('alert-pulsing', isPulsing);
  }
  const remFilterCount = document.getElementById('epgFilterRemCount');
  if (remFilterCount) {
    remFilterCount.textContent = activeCount > 0 ? `(${activeCount})` : '';
  }
  const metaEl = document.getElementById('epgHeadMeta');
  if (metaEl) {
    if (epgLoading) {
      metaEl.textContent = 'Syncing XMLTV feeds...';
    } else {
      metaEl.textContent = `${epgProgramsByChannelKey.size} channels matched • ${activeCount} reminders`;
    }
  }
  const refreshBtn = document.getElementById('epgRefreshBtn');
  if (refreshBtn) {
    const icon = refreshBtn.querySelector('i');
    if (icon) icon.classList.toggle('fa-spin', epgLoading);
  }
}

function renderEpgSourcesList() {
  const container = document.getElementById('epgSourcesList');
  if (!container) return;
  container.innerHTML = '';
  epgSources.forEach((src) => {
    const row = document.createElement('div');
    row.className = 'epg-source-item';
    const isCustom = src.origin === 'CUSTOM_URL';
    const statusCls = src.lastError ? 'err' : src.programCount > 0 ? 'ok' : '';
    const statusText = src.lastError
      ? src.lastError
      : src.programCount > 0
        ? `${src.programCount} shows`
        : epgLoading
          ? 'Syncing...'
          : '0 matches';
    row.innerHTML = `
      <div style="min-width:0;flex:1">
        <div style="font-weight:700;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(src.label)}</div>
        <div style="font-size:10px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(src.url)}</div>
      </div>
      <span class="epg-source-status ${statusCls}">${escapeHtml(statusText)}</span>
      ${isCustom ? `<button type="button" class="epg-icon-btn" style="width:26px;height:26px;color:#f87171" title="Remove source" aria-label="Remove source"><i class="fas fa-trash-alt"></i></button>` : ''}`;
    if (isCustom) {
      const delBtn = row.querySelector('button');
      if (delBtn) {
        delBtn.onclick = () => {
          customXmltvUrls = customXmltvUrls.filter((u) => u !== src.url);
          saveCustomXmltvUrlsStorage();
          loadEpgForCatalog(true);
        };
      }
    }
    container.appendChild(row);
  });
}

const XMLTV_SPORTS_RE = /sport|cricket|football|soccer|tennis|badminton|hockey|kabaddi|basketball|\bnba\b|\bnfl\b|\bnhl\b|\bmlb\b|\bgolf\b|\bf1\b|formula\s*1|motogp|\bufc\b|\bmma\b|boxing|\bwwe\b|wrestling|athletic|olympic|\bipl\b|\bbpl\b|\bpsl\b|\bbbl\b|ashes|premier\s*league|champions\s*league|la\s*liga|serie\s*a|bundesliga|world\s*cup|\bt20\b|\bodi\b|test\s*match|\bvs\b|willow|espn|bein|star\s*sports|sony\s*ten|sony\s*sports|ten\s*sports|t\s*sports|ptv\s*sports|eurosport|fox\s*sports|dazn|\btsn\b|sky\s*sports/i;

function computeLiveSportsEpgScore(ch, progs, nowMs) {
  if (!ch || ch.isMovie) return 0;
  const sportsProgs = progs.filter((p) => XMLTV_SPORTS_RE.test(`${p.category || ''} ${p.title || ''} ${p.description || ''}`));
  const airingSportsProg = sportsProgs.some((p) => nowMs >= p.startTimeMs && nowMs < p.endTimeMs);
  const channelMatchesSports = XMLTV_SPORTS_RE.test(`${ch.group || ''} ${ch.name || ''}`);
  if (airingSportsProg) return 4;
  if (sportsProgs.length > 0) return 3;
  if (channelMatchesSports && progs.length > 0) return 2;
  if (channelMatchesSports) return 1;
  return 0;
}

function renderEpgTimeline(scrollToNow = false) {
  const scroller = document.getElementById('epgGridScroller');
  const canvas = document.getElementById('epgTimelineCanvas');
  const remPane = document.getElementById('epgRemindersPane');
  if (!scroller || !canvas || !remPane) return;

  scroller.hidden = false;
  remPane.hidden = true;

  const nowMs = Date.now();
  const baseCatalog = getAllLiveCatalogChannels();
  const q = epgSearchQuery.trim().toLowerCase();

  let filtered = baseCatalog.filter((ch) => {
    const progs = epgProgramsByChannelKey.get(ch.url) || [];
    if (epgFilterMode === 'matched' && progs.length === 0) return false;
    if (epgFilterMode === 'sports' && computeLiveSportsEpgScore(ch, progs, nowMs) === 0) return false;
    if (epgFilterMode === 'favorites' && !isFavoriteName(ch.name)) return false;
    if (!q) return true;
    return ch.name.toLowerCase().includes(q)
      || (ch.group || '').toLowerCase().includes(q)
      || progs.some((p) => p.title.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q));
  });

  if (epgFilterMode === 'sports') {
    filtered.sort((a, b) => {
      const sa = computeLiveSportsEpgScore(a, epgProgramsByChannelKey.get(a.url) || [], nowMs);
      const sb = computeLiveSportsEpgScore(b, epgProgramsByChannelKey.get(b.url) || [], nowMs);
      if (sb !== sa) return sb - sa;
      return a.name.localeCompare(b.name);
    });
  }

  if (epgFilterMode === 'matched' && filtered.length === 0 && baseCatalog.length > 0 && !epgLoading) {
    filtered = baseCatalog.slice(0, 60);
  }

  if (filtered.length === 0) {
    canvas.innerHTML = `<div class="epg-empty-box"><i class="fas fa-tv" style="font-size:24px;color:#22d3ee;margin-bottom:8px;display:block"></i>${
      epgLoading ? 'Loading XMLTV channel schedules...' : 'No channels match the current TV Guide filter.'
    }</div>`;
    return;
  }

  const slotAnchorMs = nowMs - (nowMs % (30 * 60 * 1000)) - 60 * 60 * 1000; // 1h before current 30m slot
  const windowEndMs = slotAnchorMs + 12 * 60 * 60 * 1000; // 12h timeline viewport
  const PX_PER_MIN = 2.6;
  const totalMinutes = (windowEndMs - slotAnchorMs) / 60000;
  const trackWidthPx = Math.round(totalMinutes * PX_PER_MIN);
  const nowOffsetPx = Math.max(0, Math.min(trackWidthPx, ((nowMs - slotAnchorMs) / 60000) * PX_PER_MIN));

  const frag = document.createDocumentFragment();

  // Header time ruler
  const rulerRow = document.createElement('div');
  rulerRow.className = 'epg-ruler-row';
  const corner = document.createElement('div');
  corner.className = 'epg-rail-corner';
  corner.textContent = 'CHANNELS';
  rulerRow.appendChild(corner);

  const rulerTrack = document.createElement('div');
  rulerTrack.className = 'epg-ruler-track';
  rulerTrack.style.width = `${trackWidthPx}px`;

  for (let t = slotAnchorMs; t < windowEndMs; t += 30 * 60 * 1000) {
    const slot = document.createElement('div');
    slot.className = 'epg-ruler-slot';
    slot.style.width = `${Math.round(30 * PX_PER_MIN)}px`;
    slot.textContent = formatClockHhMm(t);
    rulerTrack.appendChild(slot);
  }
  const nowPill = document.createElement('span');
  nowPill.className = 'epg-now-pill';
  nowPill.style.left = `${nowOffsetPx}px`;
  nowPill.textContent = 'NOW';
  rulerTrack.appendChild(nowPill);
  rulerRow.appendChild(rulerTrack);
  frag.appendChild(rulerRow);

  // Channel rows (cap at 140 for snappy DOM performance)
  const remindedSet = new Set(showReminders.map((r) => `${r.channelUrl}|${r.startTimeMs}|${r.title}`));
  const rowsToRender = filtered.slice(0, 140);

  rowsToRender.forEach((ch) => {
    const row = document.createElement('div');
    row.className = 'epg-row';

    const rail = document.createElement('div');
    rail.className = 'epg-rail-cell';
    rail.title = `Watch ${ch.name}`;
    rail.innerHTML = `
      <img src="${escapeHtml(ch.logo || DEFAULT_CHANNEL_LOGO)}" alt="" onerror="this.src='${DEFAULT_CHANNEL_LOGO}'">
      <div class="epg-rail-meta">
        <div class="epg-rail-name">${escapeHtml(ch.name)}</div>
        <div class="epg-rail-group">${escapeHtml(ch.group || 'LIVE')}</div>
      </div>`;
    rail.onclick = () => {
      closeEpgTimelineModal();
      tuneToWebChannelObject(ch);
    };
    row.appendChild(rail);

    const track = document.createElement('div');
    track.className = 'epg-track';
    track.style.width = `${trackWidthPx}px`;

    const nowLine = document.createElement('div');
    nowLine.className = 'epg-now-line';
    nowLine.style.left = `${nowOffsetPx}px`;
    track.appendChild(nowLine);

    const progs = (epgProgramsByChannelKey.get(ch.url) || []).filter(
      (p) => p.endTimeMs > slotAnchorMs && p.startTimeMs < windowEndMs
    );

    if (progs.length === 0) {
      const block = document.createElement('div');
      block.className = 'epg-prog-block placeholder';
      block.style.left = '2px';
      block.style.width = `${Math.max(180, Math.round(120 * PX_PER_MIN))}px`;
      block.innerHTML = `
        <div class="epg-prog-title">Live Broadcast • ${escapeHtml(ch.name)}</div>
        <div class="epg-prog-time">No XMLTV schedule matched</div>`;
      block.onclick = () => {
        closeEpgTimelineModal();
        tuneToWebChannelObject(ch);
      };
      track.appendChild(block);
    } else {
      progs.forEach((prog) => {
        const visStart = Math.max(prog.startTimeMs, slotAnchorMs);
        const visEnd = Math.min(prog.endTimeMs, windowEndMs);
        const leftPx = Math.round(((visStart - slotAnchorMs) / 60000) * PX_PER_MIN);
        const widthPx = Math.max(46, Math.round(((visEnd - visStart) / 60000) * PX_PER_MIN) - 3);
        const isAiring = nowMs >= prog.startTimeMs && nowMs < prog.endTimeMs;
        const isReminded = remindedSet.has(`${ch.url}|${prog.startTimeMs}|${prog.title}`);

        const block = document.createElement('div');
        block.className = 'epg-prog-block' + (isAiring ? ' airing' : '') + (isReminded ? ' reminded' : '');
        block.style.left = `${leftPx}px`;
        block.style.width = `${widthPx}px`;
        const progressPct = isAiring
          ? Math.max(0, Math.min(100, ((nowMs - prog.startTimeMs) / Math.max(1, prog.endTimeMs - prog.startTimeMs)) * 100))
          : 0;
        block.innerHTML = `
          <div class="epg-prog-title">${isReminded ? '<i class="fas fa-bell" style="color:#f59e0b;margin-right:4px"></i>' : ''}${escapeHtml(prog.title)}</div>
          <div class="epg-prog-time">${formatClockHhMm(prog.startTimeMs)} - ${formatClockHhMm(prog.endTimeMs)}</div>
          ${isAiring ? `<div class="epg-prog-bar" style="width:${progressPct.toFixed(1)}%"></div>` : ''}`;
        block.onclick = () => openEpgProgramDetail(ch, prog);
        track.appendChild(block);
      });
    }

    row.appendChild(track);
    frag.appendChild(row);
  });

  canvas.innerHTML = '';
  canvas.appendChild(frag);

  if (scrollToNow) {
    requestAnimationFrame(() => {
      scroller.scrollLeft = Math.max(0, nowOffsetPx - 120);
    });
  }
}

function renderEpgRemindersPane() {
  const scroller = document.getElementById('epgGridScroller');
  const remPane = document.getElementById('epgRemindersPane');
  if (!scroller || !remPane) return;

  scroller.hidden = true;
  remPane.hidden = false;
  remPane.innerHTML = '';

  const q = epgSearchQuery.trim().toLowerCase();
  const list = showReminders.filter((r) =>
    !q || r.title.toLowerCase().includes(q) || r.channelName.toLowerCase().includes(q)
  );

  if (list.length === 0) {
    remPane.innerHTML = `<div class="epg-empty-box"><i class="fas fa-bell-slash" style="font-size:24px;color:#f59e0b;margin-bottom:8px;display:block"></i>No show reminders set yet. Tap any upcoming program in the TV Guide timeline to get alerted 5 minutes before it begins.</div>`;
    return;
  }

  list.sort((a, b) => a.startTimeMs - b.startTimeMs).forEach((rem) => {
    const card = document.createElement('div');
    card.className = 'epg-rem-card';
    card.innerHTML = `
      <img src="${escapeHtml(rem.channelLogo || DEFAULT_CHANNEL_LOGO)}" alt="" onerror="this.src='${DEFAULT_CHANNEL_LOGO}'">
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(rem.title)}</div>
        <div style="font-size:11px;color:#fbbf24">${escapeHtml(rem.channelName)} &bull; ${formatClockHhMm(rem.startTimeMs)} - ${formatClockHhMm(rem.endTimeMs)}</div>
        <div style="font-size:10px;color:#94a3b8">${rem.notified ? 'Alert triggered' : 'Alerts 5 min before broadcast'}</div>
      </div>
      <button type="button" class="epg-rem-watch-btn" title="Watch channel"><i class="fas fa-play"></i></button>
      <button type="button" class="epg-rem-dismiss-btn" title="Cancel reminder" aria-label="Cancel reminder"><i class="fas fa-trash-alt"></i></button>`;
    const [watchBtn, delBtn] = card.querySelectorAll('button');
    watchBtn.onclick = () => {
      closeEpgTimelineModal();
      tuneToWebReminderChannel(rem);
    };
    delBtn.onclick = () => {
      showReminders = showReminders.filter((x) => x.id !== rem.id);
      saveShowRemindersStorage();
      renderEpgRemindersPane();
    };
    remPane.appendChild(card);
  });
}

function openEpgProgramDetail(ch, prog) {
  epgDetailContext = { ch, prog };
  const modal = document.getElementById('epgProgramDetailModal');
  if (!modal) return;
  const nowMs = Date.now();
  const isAiring = nowMs >= prog.startTimeMs && nowMs < prog.endTimeMs;
  const isUpcoming = prog.startTimeMs > nowMs;
  const isReminded = showReminders.some((r) => r.channelUrl === ch.url && r.startTimeMs === prog.startTimeMs && r.title === prog.title);

  document.getElementById('epgDetailLogo').src = ch.logo || DEFAULT_CHANNEL_LOGO;
  document.getElementById('epgDetailChannelName').textContent = ch.name;
  document.getElementById('epgDetailWindow').textContent = `${formatClockHhMm(prog.startTimeMs)} - ${formatClockHhMm(prog.endTimeMs)}`;
  const pill = document.getElementById('epgDetailStatusPill');
  pill.textContent = isAiring ? 'LIVE NOW' : isUpcoming ? 'UPCOMING' : 'ENDED';
  pill.classList.toggle('upcoming', isUpcoming);
  document.getElementById('epgDetailTitle').textContent = prog.title;
  document.getElementById('epgDetailSubtitle').textContent = prog.category || ch.group || '';
  document.getElementById('epgDetailSubtitle').hidden = !(prog.category || ch.group);
  document.getElementById('epgDetailDesc').textContent = prog.description || 'Live TV broadcast schedule entry from XMLTV program guide.';

  const remindBtn = document.getElementById('epgDetailRemindBtn');
  remindBtn.hidden = !isUpcoming;
  remindBtn.innerHTML = isReminded
    ? '<i class="fas fa-bell-slash"></i> Cancel Reminder'
    : '<i class="fas fa-bell"></i> Remind Me (5m before)';

  modal.classList.add('show');
}

function closeEpgProgramDetail() {
  const modal = document.getElementById('epgProgramDetailModal');
  if (modal) modal.classList.remove('show');
  epgDetailContext = null;
}

async function toggleWebProgramReminder(ch, prog) {
  if (!ch || !prog || prog.startTimeMs <= Date.now()) {
    showToast('Only upcoming shows can have reminders.');
    return;
  }
  const existingIdx = showReminders.findIndex(
    (r) => r.channelUrl === ch.url && r.startTimeMs === prog.startTimeMs && r.title === prog.title
  );
  if (existingIdx >= 0) {
    showReminders.splice(existingIdx, 1);
    saveShowRemindersStorage();
    showToast(`Reminder removed for "${prog.title}"`);
  } else {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (_) {}
    }
    const id = `rem_${ch.url.length}_${prog.startTimeMs}_${prog.title.slice(0, 16).replace(/\W+/g, '')}`;
    showReminders.push({
      id,
      channelUrl: ch.url,
      channelName: ch.name,
      channelLogo: ch.logo || DEFAULT_CHANNEL_LOGO,
      title: prog.title,
      startTimeMs: prog.startTimeMs,
      endTimeMs: prog.endTimeMs,
      notified: false,
    });
    saveShowRemindersStorage();
    const minLeft = Math.max(0, Math.round((prog.startTimeMs - Date.now()) / 60000));
    showToast(minLeft <= 5
      ? `Reminder set: "${prog.title}" starts soon!`
      : `Reminder set for 5 min before "${prog.title}"`);
    checkDueShowReminders(Date.now());
  }

  closeEpgProgramDetail();
  if (epgTimelineOpen) {
    if (epgFilterMode === 'reminders') renderEpgRemindersPane();
    else renderEpgTimeline();
  }
}

function tuneToWebChannelObject(ch) {
  if (!ch || !ch.url) return;
  const idx = getCurrentChannelList().findIndex((c) => c.url === ch.url);
  playChannelFromList(ch, idx >= 0 ? idx : 0, true);
}

function tuneToWebReminderChannel(rem) {
  if (!rem) return;
  const matched = getAllLiveCatalogChannels().find((c) => c.url === rem.channelUrl || c.name === rem.channelName)
    || { name: rem.channelName, url: rem.channelUrl, logo: rem.channelLogo || DEFAULT_CHANNEL_LOGO, group: 'Live TV', isLive: true, isMovie: false };
  tuneToWebChannelObject(matched);
}

function showInAppReminderBanner(rem) {
  activeInAppReminder = rem;
  const banner = document.getElementById('epgReminderBanner');
  if (banner) {
    const minLeft = Math.max(0, Math.round((rem.startTimeMs - Date.now()) / 60000));
    document.getElementById('epgRemBannerTitle').textContent = `Starting soon: ${rem.title}`;
    document.getElementById('epgRemBannerSub').textContent = minLeft <= 0
      ? `${rem.channelName} is starting now`
      : `${rem.channelName} starts in ~${minLeft} min (${formatClockHhMm(rem.startTimeMs)})`;
    banner.hidden = false;
    banner.classList.add('alert-pulsing');
  }
  updateEpgHeaderMetaUi();
}

function checkDueShowReminders(nowMs = Date.now()) {
  let changed = false;
  const kept = [];
  showReminders.forEach((rem) => {
    if (nowMs > rem.endTimeMs + 15 * 60 * 1000) {
      changed = true;
      return;
    }
    if (rem.autoChannelSub && !isChannelNotificationEnabled({ url: rem.channelUrl, name: rem.channelName })) {
      changed = true;
      return;
    }
    const triggerAtMs = rem.startTimeMs - EPG_REMINDER_LEAD_MS;
    if (!rem.notified && nowMs >= triggerAtMs && nowMs < rem.endTimeMs) {
      rem.notified = true;
      rem.alertDismissed = false;
      changed = true;
      showInAppReminderBanner(rem);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          const minLeft = Math.max(0, Math.round((rem.startTimeMs - nowMs) / 60000));
          const n = new Notification(`Starting soon: ${rem.title}`, {
            body: minLeft <= 0
              ? `${rem.channelName} is live now`
              : `${rem.channelName} starts in ${minLeft} min (${formatClockHhMm(rem.startTimeMs)})`,
            icon: rem.channelLogo || DEFAULT_CHANNEL_LOGO,
            tag: rem.id,
          });
          n.onclick = () => {
            window.focus();
            tuneToWebReminderChannel(rem);
            n.close();
          };
        } catch (_) {}
      }
    }
    kept.push(rem);
  });

  if (changed) {
    showReminders = kept;
    saveShowRemindersStorage();
    if (epgTimelineOpen && epgFilterMode === 'reminders') renderEpgRemindersPane();
  }
}

function openEpgTimelineModal() {
  const modal = document.getElementById('epgTimelineModal');
  if (!modal) return;
  epgTimelineOpen = true;
  modal.classList.add('show');
  updateEpgHeaderMetaUi();
  if (epgFilterMode === 'reminders') renderEpgRemindersPane();
  else renderEpgTimeline(true);
  if (epgProgramsByChannelKey.size === 0 && !epgLoading) {
    loadEpgForCatalog(false);
  }
}

function closeEpgTimelineModal() {
  const modal = document.getElementById('epgTimelineModal');
  if (modal) modal.classList.remove('show');
  epgTimelineOpen = false;
  closeEpgProgramDetail();
}

function setupEpgEvents() {
  const openBtn = document.getElementById('openEpgGuideBtn');
  if (openBtn) openBtn.onclick = openEpgTimelineModal;

  const modal = document.getElementById('epgTimelineModal');
  const closeBtn = document.getElementById('epgCloseBtn');
  if (closeBtn) closeBtn.onclick = closeEpgTimelineModal;
  if (modal) {
    modal.onclick = (e) => {
      if (e.target === modal) closeEpgTimelineModal();
    };
  }

  const jumpNowBtn = document.getElementById('epgJumpNowBtn');
  if (jumpNowBtn) {
    jumpNowBtn.onclick = () => {
      if (epgFilterMode === 'reminders') {
        epgFilterMode = 'matched';
        document.querySelectorAll('#epgFilterChips .epg-chip').forEach((c) => {
          c.classList.toggle('active', c.dataset.epgFilter === 'matched');
        });
      }
      renderEpgTimeline(true);
    };
  }

  const sourcesBtn = document.getElementById('epgSourcesToggleBtn');
  const sourcesDrawer = document.getElementById('epgSourcesDrawer');
  if (sourcesBtn && sourcesDrawer) {
    sourcesBtn.onclick = () => {
      epgSourcesDrawerOpen = !epgSourcesDrawerOpen;
      sourcesDrawer.hidden = !epgSourcesDrawerOpen;
      sourcesBtn.classList.toggle('active', epgSourcesDrawerOpen);
      if (epgSourcesDrawerOpen) {
        if (epgSources.length === 0) epgSources = buildEpgSourceList();
        renderEpgSourcesList();
      }
    };
  }

  const refreshBtn = document.getElementById('epgRefreshBtn');
  if (refreshBtn) {
    refreshBtn.onclick = () => loadEpgForCatalog(true);
  }

  const addUrlInput = document.getElementById('epgCustomUrlInput');
  const addUrlBtn = document.getElementById('epgCustomUrlAddBtn');
  const handleAddCustomEpgUrl = () => {
    if (!addUrlInput) return;
    const raw = addUrlInput.value.trim();
    if (!/^https?:\/\/.+/i.test(raw)) {
      showToast('Enter a valid http(s) XMLTV URL');
      return;
    }
    if (!customXmltvUrls.includes(raw)) {
      customXmltvUrls.push(raw);
      saveCustomXmltvUrlsStorage();
    }
    addUrlInput.value = '';
    loadEpgForCatalog(true);
  };
  if (addUrlBtn) addUrlBtn.onclick = handleAddCustomEpgUrl;
  if (addUrlInput) {
    addUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAddCustomEpgUrl();
      }
    });
  }

  const searchInput = document.getElementById('epgSearchInput');
  if (searchInput) {
    let epgSearchTimer = null;
    const runEpgSearch = () => {
      clearTimeout(epgSearchTimer);
      epgSearchQuery = searchInput.value || '';
      if (epgFilterMode === 'reminders') renderEpgRemindersPane();
      else renderEpgTimeline(false);
    };
    searchInput.addEventListener('input', () => {
      clearTimeout(epgSearchTimer);
      epgSearchTimer = setTimeout(() => {
        epgSearchTimer = null;
        runEpgSearch();
      }, 250);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runEpgSearch();
      }
    });
  }

  const filterChips = document.getElementById('epgFilterChips');
  if (filterChips) {
    filterChips.querySelectorAll('.epg-chip').forEach((chip) => {
      chip.onclick = () => {
        epgFilterMode = chip.dataset.epgFilter || 'matched';
        filterChips.querySelectorAll('.epg-chip').forEach((c) => c.classList.toggle('active', c === chip));
        if (epgFilterMode === 'reminders') renderEpgRemindersPane();
        else renderEpgTimeline(true);
      };
    });
  }

  const detailModal = document.getElementById('epgProgramDetailModal');
  const detailClose = document.getElementById('epgDetailCloseBtn');
  const detailWatch = document.getElementById('epgDetailWatchBtn');
  const detailRemind = document.getElementById('epgDetailRemindBtn');
  if (detailClose) detailClose.onclick = closeEpgProgramDetail;
  if (detailModal) {
    detailModal.onclick = (e) => {
      if (e.target === detailModal) closeEpgProgramDetail();
    };
  }
  if (detailWatch) {
    detailWatch.onclick = () => {
      if (!epgDetailContext) return;
      const ch = epgDetailContext.ch;
      closeEpgProgramDetail();
      closeEpgTimelineModal();
      tuneToWebChannelObject(ch);
    };
  }
  if (detailRemind) {
    detailRemind.onclick = () => {
      if (!epgDetailContext) return;
      toggleWebProgramReminder(epgDetailContext.ch, epgDetailContext.prog);
    };
  }

  const banner = document.getElementById('epgReminderBanner');
  const bannerWatch = document.getElementById('epgRemBannerWatchBtn');
  const bannerDismiss = document.getElementById('epgRemBannerDismissBtn');
  const clearAlertPulse = () => {
    if (banner) {
      banner.hidden = true;
      banner.classList.remove('alert-pulsing');
    }
    showReminders.forEach((r) => {
      if (r.notified) r.alertDismissed = true;
    });
    activeInAppReminder = null;
    saveShowRemindersStorage();
  };
  if (bannerWatch) {
    bannerWatch.onclick = () => {
      const target = activeInAppReminder;
      clearAlertPulse();
      if (target) tuneToWebReminderChannel(target);
    };
  }
  if (bannerDismiss) {
    bannerDismiss.onclick = clearAlertPulse;
  }

  updateEpgHeaderMetaUi();
}

function startEpgTicker() {
  if (epgReminderTimer) clearInterval(epgReminderTimer);
  if (epgClockTimer) clearInterval(epgClockTimer);
  checkDueShowReminders(Date.now());
  epgReminderTimer = setInterval(() => checkDueShowReminders(Date.now()), 15000);
  epgClockTimer = setInterval(() => {
    updateVisibleChannelCardsEpg();
    if (epgTimelineOpen && epgFilterMode !== 'reminders') {
      renderEpgTimeline(false);
    }
  }, 30000);
}

async function loadGlobalAiKnowledge() {
  try {
    const url = `${getRootPrefix()}data/ai-knowledge.json`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    if (json && typeof json === 'object') {
      globalAiKnowledge = {
        synonyms: json.synonyms && typeof json.synonyms === 'object' ? json.synonyms : {},
        groupKeywords: json.groupKeywords && typeof json.groupKeywords === 'object' ? json.groupKeywords : {},
        learnedQueries: json.learnedQueries && typeof json.learnedQueries === 'object' ? json.learnedQueries : {},
        generatedAt: json.generatedAt || '',
      };
      try {
        localStorage.setItem(AI_KNOWLEDGE_CACHE_KEY, JSON.stringify(globalAiKnowledge));
      } catch (_) {}
      if (typeof window.__admxtvRefreshByokUi === 'function') {
        window.__admxtvRefreshByokUi();
      }
    }
  } catch (_) {}
}

async function init() {
  registerADMxTVServiceWorker();
  bindVideoListeners();
  setupEvents();
  setupUpdateNotifier();
  renderSearchHistory();
  renderContinueWatching();
  updateCloudSyncUi();
  loadStreamStatusSnapshot();
  loadGlobalAiKnowledge();
  startEpgTicker();
  ensureFirebaseInitialized().then((ready) => {
    if (ready) {
      trackWebTrafficEvent('page_view');
      setInterval(() => {
        if (document.visibilityState !== 'hidden') trackWebTrafficEvent('heartbeat');
      }, 90000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') trackWebTrafficEvent('heartbeat');
      });
    }
  });
  await loadPlaylists();
  try {
    const uParams = new URLSearchParams(window.location.search);
    const extPl = uParams.get('playlist') || '';
    const extName = uParams.get('name') || 'Studio Playlist';
    if (/^https?:\/\//i.test(extPl)) {
      await loadCustomPlaylist({ id: `ext_${Date.now()}`, name: extName, url: extPl });
    }
  } catch (_) {}
  renderUpNextQueue();
  startPeriodicStreamPolling();
  initWebFiveTabShell();
  setTimeout(() => {
    document.getElementById('preloader').style.display = 'none';
    document.getElementById('mainApp').style.display = 'flex';
  }, 350);
}

function initWebFiveTabShell() {
  const nav = document.getElementById('webBottomNav');
  if (!nav || !document.body.classList.contains('web-five-tab')) return;

  const VALID_TABS = new Set(['home', 'live', 'saved', 'rewards', 'profile']);
  let savedSubMode = 'favorites';

  const fmtWebSec = (total) => {
    const s = Math.max(0, Math.floor(Number(total) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const syncWebRewardsAndProfile = () => {
    const favCount = (typeof fbUser !== 'undefined' && fbUser && typeof fbSyncState !== 'undefined' && fbSyncState === 'synced' && typeof cloudFavoriteChannels !== 'undefined' && cloudFavoriteChannels.length > 0)
      ? cloudFavoriteChannels.length
      : (typeof favorites !== 'undefined' ? favorites.length : 0);

    const favBadge = document.getElementById('webProfileFavBadge');
    if (favBadge) favBadge.textContent = `${favCount} Favorites`;

    const activeUser = (typeof fbUser !== 'undefined' && fbUser) || window.__ADMXTV_FB_USER__ || null;
    const pName = document.getElementById('webProfileName');
    const pSub = document.getElementById('webProfileSub');
    const pBadge = document.getElementById('webProfileAccountBadge');
    const pAvatar = document.getElementById('webProfileAvatar');
    if (activeUser) {
      const display = activeUser.displayName || activeUser.email || 'Member';
      if (pName) pName.textContent = display;
      if (pSub) pSub.textContent = activeUser.email || `Synced · ${String(activeUser.uid || '').slice(0, 14)}`;
      if (pBadge) {
        pBadge.textContent = 'SYNCED';
        pBadge.className = 'web-status-pill';
      }
      if (pAvatar && activeUser.photoURL) {
        pAvatar.innerHTML = `<img src="${escapeHtml(activeUser.photoURL)}" alt="${escapeHtml(display)}">`;
      }
    } else {
      if (pName) pName.textContent = 'Guest Viewer';
      if (pSub) pSub.textContent = 'Sign in with Google, Email, or Telegram to sync Favorites & Watch Streak.';
      if (pBadge) {
        pBadge.textContent = 'GUEST';
        pBadge.className = 'web-status-pill warn';
      }
      if (pAvatar) pAvatar.innerHTML = '<i class="fas fa-user"></i>';
    }

    const now = new Date();
    const nextMid = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    const rem = Math.max(0, Math.floor((nextMid - now.getTime()) / 1000));
    const utcClock = document.getElementById('webUtcClock');
    if (utcClock) {
      utcClock.textContent = `UTC ${String(Math.floor(rem / 3600)).padStart(2, '0')}:${String(Math.floor((rem % 3600) / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
    }

    let guestSec = 0;
    try {
      const raw = localStorage.getItem('admxtv_streak_guest_timer_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        const today = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
        if (parsed && parsed.utcDate === today) guestSec = Math.max(0, Number(parsed.seconds) || 0);
      }
    } catch (_) {}

    const stkFabNum = document.getElementById('stkFabNum');
    const streakVal = stkFabNum ? String(stkFabNum.textContent || '0').trim() : '0';
    const countEl = document.getElementById('webStreakCount');
    if (countEl) countEl.textContent = streakVal || '0';

    const adFreeEl = document.getElementById('webAdFreeStatus');
    if (adFreeEl && window.ADMxTVStreak && typeof window.ADMxTVStreak.isAdFreeActive === 'function') {
      if (window.ADMxTVStreak.isAdFreeActive()) {
        adFreeEl.textContent = fmtWebSec((window.ADMxTVStreak.getRemainingAdFreeMs?.() || 0) / 1000);
      } else {
        adFreeEl.textContent = 'STANDARD';
      }
    }

    const fillEl = document.getElementById('webSessionFill');
    const timerEl = document.getElementById('webSessionTimer');
    const hintEl = document.getElementById('webStreakSyncHint');
    if (fillEl) fillEl.style.width = `${Math.min(100, Math.round((guestSec / 300) * 100))}%`;
    if (timerEl) timerEl.textContent = `${fmtWebSec(Math.min(300, guestSec))} / 5:00`;
    if (hintEl) hintEl.textContent = activeUser ? 'Cloud Sync Active' : 'Guest Mode · Sign in to Save';
  };

  let webPingBusy = false;
  const pingOneWeb = async (pillId, dotId, url) => {
    const pill = document.getElementById(pillId);
    const dot = document.getElementById(dotId);
    if (pill) { pill.textContent = 'Checking…'; pill.className = 'web-status-pill'; }
    const t0 = Date.now();
    try {
      const res = await fetch(url, { method: 'GET', cache: 'no-store' });
      const ms = Date.now() - t0;
      if (res.ok) {
        if (pill) { pill.textContent = `ONLINE · ${ms}ms`; pill.className = 'web-status-pill'; }
        if (dot) dot.className = 'web-server-dot';
      } else {
        if (pill) { pill.textContent = `HTTP ${res.status}`; pill.className = 'web-status-pill warn'; }
        if (dot) dot.className = 'web-server-dot warn';
      }
    } catch (_) {
      if (pill) { pill.textContent = 'OFFLINE'; pill.className = 'web-status-pill err'; }
      if (dot) dot.className = 'web-server-dot err';
    }
  };

  const pingWebServers = async () => {
    if (webPingBusy) return;
    webPingBusy = true;
    await Promise.all([
      pingOneWeb('webStAxtv', 'webDotAxtv', 'https://axtv.xup.workers.dev/__edge-health'),
      pingOneWeb('webStIpxtv', 'webDotIpxtv', 'https://ipxtv.xup.workers.dev/health'),
      pingOneWeb('webStIpstv', 'webDotIpstv', 'https://ipstv.xup.workers.dev/__edge-health'),
    ]);
    webPingBusy = false;
  };

  const setActiveWebTab = (rawTab, { skipScroll = false } = {}) => {
    const tab = VALID_TABS.has(rawTab) ? rawTab : 'home';
    document.body.setAttribute('data-web-tab', tab);
    nav.querySelectorAll('.web-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.webTab === tab);
    });

    if (tab === 'saved') {
      document.querySelectorAll('[data-saved-mode]').forEach((b) => {
        b.classList.toggle('active', b.dataset.savedMode === savedSubMode);
      });
      if (typeof filterChannels === 'function') filterChannels(savedSubMode, 1);
    } else if ((tab === 'home' || tab === 'live') && (currentCategory === 'favorites' || currentCategory === 'history')) {
      if (typeof filterChannels === 'function') filterChannels('live', 1);
    } else if (tab === 'rewards') {
      syncWebRewardsAndProfile();
      if (webReferralCtrl && typeof webReferralCtrl.refresh === 'function') webReferralCtrl.refresh();
    } else if (tab === 'profile') {
      syncWebRewardsAndProfile();
      pingWebServers();
    }

    if (!skipScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  nav.querySelectorAll('.web-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => setActiveWebTab(btn.dataset.webTab));
  });

  document.querySelectorAll('[data-saved-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      savedSubMode = btn.dataset.savedMode === 'history' ? 'history' : 'favorites';
      document.querySelectorAll('[data-saved-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      if (typeof filterChannels === 'function') filterChannels(savedSubMode, 1);
    });
  });

  document.getElementById('webOpenStreakModalBtn')?.addEventListener('click', () => {
    if (window.ADMxTVStreak && typeof window.ADMxTVStreak.openDashboard === 'function') {
      window.ADMxTVStreak.openDashboard();
    }
  });
  document.getElementById('webProfileSyncBtn')?.addEventListener('click', () => {
    document.getElementById('cloudSyncBtn')?.click();
  });
  document.getElementById('webProfileSettingsBtn')?.addEventListener('click', () => {
    document.getElementById('headerSettingsBtn')?.click();
  });
  document.getElementById('profileOpenEpgBtn')?.addEventListener('click', () => {
    document.getElementById('openEpgGuideBtn')?.click();
  });
  document.getElementById('profileAddPlaylistBtn')?.addEventListener('click', () => {
    document.getElementById('addPlaylistBtn')?.click();
  });
  document.getElementById('webPingServersBtn')?.addEventListener('click', pingWebServers);

  let webReferralCtrl = null;
  if (window.ADMxTVReferralUI && typeof window.ADMxTVReferralUI.create === 'function') {
    const capturedRef = window.ADMxTVReferralUI.capturePendingReferralCode();
    if (capturedRef && typeof showToast === 'function') {
      setTimeout(() => showToast(`Invite code ${capturedRef} ready! Sign in to claim your Welcome Bonus.`), 900);
    }
    webReferralCtrl = window.ADMxTVReferralUI.create({
      container: 'webReferralMount',
      watchStreakPane: 'webRewardsWatchStreakPane',
      source: /Android/i.test(navigator.userAgent || '') ? 'android_web' : 'web',
      initialSubTab: 'refer',
      getIdToken: async () => {
        const u = (typeof fbUser !== 'undefined' && fbUser) || window.__ADMXTV_FB_USER__ || null;
        if (u && typeof u.getIdToken === 'function') {
          return u.getIdToken();
        }
        if (window.ADMxTVStreak && typeof window.ADMxTVStreak.getIdToken === 'function') {
          return window.ADMxTVStreak.getIdToken();
        }
        return '';
      },
      onToast: (msg) => {
        if (typeof showToast === 'function') showToast(msg);
      },
      onSignInClick: () => {
        document.getElementById('webRewardsAuthBtn')?.click();
      }
    });
  }

  window.addEventListener('admxtv:auth-state', () => {
    syncWebRewardsAndProfile();
    if (webReferralCtrl && typeof webReferralCtrl.refresh === 'function') webReferralCtrl.refresh();
  });
  setInterval(syncWebRewardsAndProfile, 1000);

  let homeDash = null;
  if (window.ADMxTVHomeDashboard && typeof window.ADMxTVHomeDashboard.create === 'function') {
    homeDash = window.ADMxTVHomeDashboard.create({
      container: 'webHomeDashboard',
      compact: false,
      dataPrefix: '../data/',
      getChannels: () => ({
        all: typeof allChannels !== 'undefined' ? allChannels : [],
        movies: typeof movieChannels !== 'undefined' ? movieChannels : [],
        favorites: typeof favorites !== 'undefined' ? favorites : [],
        recent: typeof continueWatching !== 'undefined' ? continueWatching : [],
      }),
      onOpenLive: () => setActiveWebTab('live'),
      onSelectCategory: (cat) => {
        setActiveWebTab('live');
        const target = document.querySelector(`[data-category="${cat}"]`);
        if (target && typeof target.click === 'function') target.click();
      },
      onPlayChannel: (ch) => {
        setActiveWebTab('live');
        if (ch && ch.url && typeof playChannelFromList === 'function') {
          playChannelFromList(ch, 0, true);
        }
      },
    });
    window.__ADMXTV_HOME_DASH__ = homeDash;
    // Refresh once background movies finish loading
    setTimeout(() => homeDash && homeDash.refresh(), 2200);
    setTimeout(() => homeDash && homeDash.refresh(), 5500);
  }

  const origHomeTabBtn = nav.querySelector('.web-nav-btn[data-web-tab="home"]');
  origHomeTabBtn?.addEventListener('click', () => {
    if (homeDash) homeDash.refresh();
  });

  const params = new URLSearchParams(window.location.search);
  const tabParam = (params.get('tab') || '').toLowerCase();
  const hashClean = String(window.location.hash || '').replace(/^#/, '').toLowerCase();
  if (VALID_TABS.has(tabParam)) {
    setActiveWebTab(tabParam, { skipScroll: true });
  } else if (hashClean === 'rewards' || hashClean === 'refer' || hashClean === 'leaderboard') {
    setActiveWebTab('rewards', { skipScroll: true });
    if (webReferralCtrl && typeof webReferralCtrl.setSubTab === 'function') {
      webReferralCtrl.setSubTab(hashClean === 'leaderboard' ? 'leaderboard' : 'refer');
    }
  } else {
    setActiveWebTab('live', { skipScroll: true });
  }
  syncWebRewardsAndProfile();
}

init();
