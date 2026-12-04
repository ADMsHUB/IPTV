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

let tmdbCache = JSON.parse(localStorage.getItem('sf_tmdb') || '{}');
let favorites = JSON.parse(localStorage.getItem('sf_fav') || '[]');
let recentlyWatched = JSON.parse(localStorage.getItem('sf_recent') || '[]');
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

const FIREBASE_BASE_CONFIG = {
  authDomain: 'livefyiptv.firebaseapp.com',
  projectId: 'gen-lang-client-0569752142',
  storageBucket: 'gen-lang-client-0569752142.firebasestorage.app',
  messagingSenderId: '393236362373',
  appId: '1:393236362373:web:bd930b5b9c1ff63bf725ec',
};
const FIRESTORE_DATABASE_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
let resolvedFirebaseConfigPromise = null;

function resolveFirebaseWebConfig() {
  if (resolvedFirebaseConfigPromise) return resolvedFirebaseConfigPromise;
  resolvedFirebaseConfigPromise = (async () => {
    const injected = typeof window !== 'undefined' ? window.__ADMXTV_FIREBASE_CONFIG__ : null;
    if (injected && injected.apiKey) {
      return { ...FIREBASE_BASE_CONFIG, ...injected, authDomain: 'livefyiptv.firebaseapp.com' };
    }

    const candidates = [`${getRootPrefix()}firebase-config.json`];
    const host = typeof location !== 'undefined' ? (location.hostname || '').toLowerCase() : '';
    if (host.endsWith('.web.app') || host.endsWith('.firebaseapp.com')) {
      candidates.unshift('/__/firebase/init.json');
    } else {
      candidates.push('https://gen-lang-client-0569752142.web.app/__/firebase/init.json');
      candidates.push('https://livefyiptv.web.app/__/firebase/init.json');
    }

    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        const json = await res.json();
        if (json && typeof json.apiKey === 'string' && json.apiKey.trim()) {
          return { ...FIREBASE_BASE_CONFIG, ...json, authDomain: 'livefyiptv.firebaseapp.com' };
        }
      } catch (_) {}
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

  const rootPrefix = getRootPrefix();
  const swPath = `${rootPrefix}sw.js`;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register(swPath, { scope: rootPrefix })
      .then((reg) => {
        if (reg && reg.waiting) {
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
      })
      .catch(() => {});
  }, { once: true });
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

function parseM3U(text, isLive, isMovie) {
  const channels = [];
  const normalized = text.replace(/#EXTINF:/g, '\n#EXTINF:').replace(/#EXTM3U/g, '\n#EXTM3U');
  const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);

  for (let i = 0; i < lines.length; i++) {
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
      isLive: Boolean(isLive),
      isMovie: Boolean(isMovie),
      hasLogo: hasRealLogo,
    });
  }
  return channels;
}

async function fetchTextWithProxyFallback(url) {
  try {
    const res = await fetch(url);
    if (res.ok) return await res.text();
  } catch (_) {}
  if (!PROXY_URL) return '';
  try {
    const proxied = await fetch(`${PROXY_URL}?url=${encodeURIComponent(url)}`);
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
      const res = await fetch(url);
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

    document.querySelectorAll('.category-nav li').forEach((li) => li.classList.remove('active'));
    document.querySelectorAll('.playlist-card').forEach((c) => c.classList.toggle('active', c.dataset.id === playlist.id));
  } catch (_) {
    statusEl.innerHTML = '<i class="fas fa-times-circle" style="color:#ff0000"></i> Failed to load playlist';
  }
}

function renderCustomPlaylists() {
  const section = document.getElementById('customPlaylistsSection');
  const scroll = document.getElementById('customPlaylistsScroll');
  if (customPlaylists.length === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';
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

  if (sortedList.length === 0) {
    channelGrid.innerHTML = '<div class="no-channels-msg"><i class="fas fa-inbox"></i> No channels match this view</div>';
    paginationEl.classList.remove('show');
    return;
  }

  let itemsToShow = sortedList;
  let totalPages = 1;
  currentPage = 1;

  if (sortedList.length > ITEMS_PER_PAGE) {
    totalPages = Math.ceil(sortedList.length / ITEMS_PER_PAGE);
    currentPage = Math.min(Math.max(1, page), totalPages);
    itemsToShow = sortedList.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
    paginationEl.classList.add('show');
    document.getElementById('pageInfo').textContent = `${currentPage}/${totalPages}`;
    document.getElementById('prevPageBtn').disabled = currentPage <= 1;
    document.getElementById('nextPageBtn').disabled = currentPage >= totalPages;
  } else {
    paginationEl.classList.remove('show');
  }

  const pageOffset = (currentPage - 1) * ITEMS_PER_PAGE;

  itemsToShow.forEach((ch, offsetIdx) => {
    const viewIdx = pageOffset + offsetIdx;
    const isFav = isFavoriteName(ch.name);
    const isActive = Boolean(currentVideoUrl && currentVideoUrl === ch.url);
    const isPreviewed = Boolean(previewedChannel && previewedChannel.url === ch.url);
    const safeName = escapeHtml(ch.name);
    const safeGroup = escapeHtml(ch.group || (ch.isMovie ? 'Movies' : ch.isLive ? 'Sports' : 'General'));

    const card = document.createElement('div');
    card.tabIndex = 0;
    card.dataset.realIdx = viewIdx;
    card.dataset.url = ch.url;

    if (isMovies || ch.isMovie) {
      const resumePct = getResumePercent(ch.url);
      card.className = 'movie-item' + (isActive ? ' active-channel' : '') + (isPreviewed ? ' preview-highlight' : '');
      const ratingHtml = ch.tmdbRating
        ? `<span style="position:absolute;top:8px;right:38px;background:rgba(0,0,0,.75);color:#f5c518;font-size:9px;font-weight:700;padding:3px 6px;border-radius:4px"><i class="fas fa-star" style="font-size:8px"></i> ${escapeHtml(ch.tmdbRating)}</span>`
        : '';
      const yearHtml = ch.tmdbYear ? `<span style="font-size:9px;color:#cbd5e1;display:block;margin-top:2px">${escapeHtml(ch.tmdbYear)}</span>` : '';
      card.innerHTML = `
        <button class="movie-fav-btn ${isFav ? 'active' : ''}" data-name="${safeName}" aria-label="Favorite ${safeName}"><i class="fas fa-heart"></i></button>
        <span class="movie-number">#${viewIdx + 1}</span>
        ${ratingHtml}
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
        playChannelFromList(ch, viewIdx);
      };
    } else {
      card.className = 'channel-item' + (isActive ? ' active-channel' : '') + (isPreviewed ? ' preview-highlight' : '');
      card.innerHTML = `
        <button class="channel-fav-btn ${isFav ? 'active' : ''}" data-name="${safeName}" aria-label="Favorite ${safeName}"><i class="fas fa-heart"></i></button>
        <span class="channel-number">#${viewIdx + 1}</span>
        <div class="channel-logo-wrap">
          <img src="${escapeHtml(ch.logo)}" alt="${safeName}" loading="lazy" onerror="this.src='${DEFAULT_CHANNEL_LOGO}'">
        </div>
        <div class="channel-title">${safeName}</div>
        <div class="channel-group">${safeGroup}</div>`;
      card.onclick = (e) => {
        if (suppressNextCardClick) {
          suppressNextCardClick = false;
          return;
        }
        if (e.target.closest('.channel-fav-btn')) { toggleFavorite(ch.name); return; }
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
    section.classList.remove('show');
    return;
  }
  section.classList.add('show');

  valid.slice(0, 15).forEach((entry) => {
    const resolved = resolveContinueCatalogItem(entry);
    const isMovie = Boolean(resolved.isMovie || entry.isMovie);
    const logo = resolved.logo || entry.logo || (isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO);
    const resumePct = isMovie ? Math.round(getResumePercent(resolved.url || entry.url)) : 0;
    const isActive = Boolean(currentVideoUrl && currentVideoUrl === (resolved.url || entry.url));

    const card = document.createElement('div');
    card.className = 'continue-card' + (isActive ? ' active-channel' : '');
    card.tabIndex = 0;
    card.innerHTML = `
      <div class="continue-thumb ${isMovie ? 'is-movie' : ''}">
        <img src="${escapeHtml(logo)}" alt="${escapeHtml(resolved.name)}" onerror="this.src='${isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO}'">
      </div>
      <div class="continue-meta">
        <div class="continue-name">${escapeHtml(resolved.name)}</div>
        <div class="continue-sub">
          <span class="continue-badge ${isMovie ? 'movie' : 'live'}">${isMovie ? 'MOVIE' : 'LIVE'}</span>
          <span>${resumePct > 0 ? `${resumePct}%` : escapeHtml(resolved.group || (isMovie ? 'Movies' : 'TV'))}</span>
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
    headerLabel.textContent = fbUser ? 'Synced' : 'Sync';
    headerBtn.title = fbUser
      ? `Synced as ${fbUser.email || 'Google User'} (Click to Sign Out)`
      : 'Sign in with Google to sync Favorites across devices';
  }

  if (settingsLabel && settingsBadge) {
    if (fbUser) {
      settingsLabel.textContent = `Cloud Sync: ${fbUser.email || 'Google Account'}`;
      settingsBadge.textContent = 'SIGN OUT';
      settingsBadge.classList.add('on');
    } else {
      settingsLabel.textContent = 'Cloud Favorites Sync (Google)';
      settingsBadge.textContent = 'SIGN IN';
      settingsBadge.classList.remove('on');
    }
  }

  if (!banner) return;
  if (currentCategory !== 'favorites' && !fbUser) {
    banner.style.display = 'none';
    return;
  }

  if (currentCategory === 'favorites' || fbSyncState === 'error') {
    banner.style.display = 'flex';
    banner.className = 'favorites-sync-banner' + (fbSyncState === 'synced' ? ' synced' : fbSyncState === 'error' ? ' error' : '');
    if (fbSyncState === 'synced' && fbUser) {
      banner.innerHTML = `
        <span><i class="fas fa-check-circle" style="color:#16c784;margin-right:6px"></i>Synced across devices (${escapeHtml(fbUser.email || 'Google')})</span>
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
    } else {
      await fsMod.updateDoc(userRef, {
        platform,
        lastSeenAt: fsMod.serverTimestamp(),
      });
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
  const mode = localStorage.getItem('sf_preview_mode');
  return mode === 'popup' || mode === 'logo' ? mode : 'top';
}

function getActivePreviewTargets() {
  const mode = getPreviewPlacement();
  if (mode === 'logo') {
    return {
      videoEl: document.getElementById('inlinePreviewVideo'),
      wrapEl: document.getElementById('inlineCardPreviewHost'),
      loaderEl: document.getElementById('inlinePreviewLoader'),
      badgeEl: document.getElementById('inlinePreviewBadge'),
      muteBtnEl: document.getElementById('inlinePreviewMuteBtn'),
    };
  }
  return {
    videoEl: document.getElementById('spcPreviewVideo'),
    wrapEl: document.getElementById('spcThumbWrap'),
    loaderEl: document.getElementById('spcPreviewLoader'),
    badgeEl: document.getElementById('spcTypeBadge'),
    muteBtnEl: document.getElementById('spcMuteBtn'),
  };
}

function syncInlineCardPreviewMount() {
  const hostEl = document.getElementById('inlineCardPreviewHost');
  const stagingEl = document.getElementById('inlinePreviewStaging');
  const closeBtnEl = document.getElementById('inlinePreviewCloseBtn');
  if (!hostEl || !stagingEl) return;

  const mode = getPreviewPlacement();
  const isOther = Boolean(previewedChannel && (!activePlayingChannel || previewedChannel.url !== activePlayingChannel.url));

  document.querySelectorAll('.channel-item.inline-previewing, .movie-item.inline-previewing').forEach((el) => {
    el.classList.remove('inline-previewing');
  });

  if (mode !== 'logo' || !isOther || !previewedChannel) {
    if (hostEl.parentElement !== stagingEl) stagingEl.appendChild(hostEl);
    if (closeBtnEl) closeBtnEl.hidden = true;
    return;
  }

  let matchedCard = null;
  document.querySelectorAll('#channelGrid .channel-item, #channelGrid .movie-item').forEach((card) => {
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
  const targetParent = matchedCard.classList.contains('channel-item')
    ? (matchedCard.querySelector('.channel-logo-wrap') || matchedCard)
    : matchedCard;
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
  const mode = getPreviewPlacement();
  const slotEl = document.getElementById('sidebarPreviewSlot');
  const popupBackdropEl = document.getElementById('previewPopupBackdrop');
  const cardEl = document.getElementById('sidebarPreviewCard');
  const thumbWrap = document.getElementById('spcThumbWrap');
  const thumbImg = document.getElementById('spcThumbImg');
  const badgeEl = document.getElementById('spcTypeBadge');
  const statusEl = document.getElementById('spcStatusLabel');
  const clearBtn = document.getElementById('spcClearBtn');
  const titleEl = document.getElementById('spcTitle');
  const subEl = document.getElementById('spcSub');
  const watchBtn = document.getElementById('spcWatchBtn');
  const muteBtn = document.getElementById('spcMuteBtn');
  if (!cardEl || !titleEl || !subEl) return;

  const target = previewedChannel || activePlayingChannel;
  const hasExplicit = Boolean(previewedChannel);
  const isOther = Boolean(previewedChannel && (!activePlayingChannel || previewedChannel.url !== activePlayingChannel.url));

  cardEl.classList.toggle('mode-popup', mode === 'popup');
  if (mode === 'popup') {
    if (popupBackdropEl && cardEl.parentElement !== popupBackdropEl) {
      popupBackdropEl.appendChild(cardEl);
    }
    const showPopup = hasExplicit;
    if (popupBackdropEl) {
      popupBackdropEl.hidden = !showPopup;
      popupBackdropEl.classList.toggle('pinned', showPopup && isPreviewPinned);
    }
    cardEl.hidden = !showPopup;
  } else if (mode === 'logo') {
    if (slotEl && cardEl.parentElement !== slotEl) {
      slotEl.appendChild(cardEl);
    }
    if (popupBackdropEl) {
      popupBackdropEl.hidden = true;
      popupBackdropEl.classList.remove('pinned');
    }
    cardEl.hidden = true;
  } else {
    if (slotEl && cardEl.parentElement !== slotEl) {
      slotEl.appendChild(cardEl);
    }
    if (popupBackdropEl) {
      popupBackdropEl.hidden = true;
      popupBackdropEl.classList.remove('pinned');
    }
    cardEl.hidden = false;
  }

  cardEl.classList.toggle('previewing', isOther || isPreviewPinned);
  if (clearBtn) clearBtn.hidden = !hasExplicit;
  if (watchBtn) watchBtn.hidden = !isOther;
  if (!isOther && muteBtn) muteBtn.hidden = true;

  document.querySelectorAll('.channel-item, .movie-item').forEach((item) => {
    item.classList.toggle(
      'preview-highlight',
      Boolean(previewedChannel && item.dataset.url === previewedChannel.url)
    );
  });

  syncInlineCardPreviewMount();

  if (!target) {
    stopSidebarVideoPreview();
    if (statusEl) {
      statusEl.textContent = 'CHANNEL PREVIEW';
      statusEl.classList.remove('previewing');
    }
    titleEl.textContent = 'Select or hover a channel';
    subEl.textContent = 'Hover or hold any card to play live preview';
    if (badgeEl) {
      badgeEl.textContent = 'LIVE';
      badgeEl.classList.remove('vod');
    }
    if (thumbWrap) thumbWrap.classList.remove('is-movie', 'video-ready');
    if (thumbImg) thumbImg.src = DEFAULT_CHANNEL_LOGO;
    return;
  }

  if (statusEl) {
    statusEl.textContent = isPreviewPinned ? 'PINNED PREVIEW' : (isOther ? 'PREVIEWING' : 'NOW WATCHING');
    statusEl.classList.toggle('previewing', isOther || isPreviewPinned);
  }
  if (badgeEl) {
    if (isOther && previewVideoReady && previewVideoUrl === target.url) {
      badgeEl.textContent = 'PREVIEW';
      badgeEl.classList.remove('vod');
    } else {
      badgeEl.textContent = target.isMovie ? 'VOD' : 'LIVE';
      badgeEl.classList.toggle('vod', Boolean(target.isMovie));
    }
  }
  if (thumbWrap) thumbWrap.classList.toggle('is-movie', Boolean(target.isMovie));
  if (thumbImg) {
    thumbImg.onerror = () => {
      thumbImg.src = target.isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO;
    };
    thumbImg.src = target.logo || (target.isMovie ? DEFAULT_MOVIE_POSTER : DEFAULT_CHANNEL_LOGO);
  }
  titleEl.textContent = target.name || 'Live Channel';
  const parts = [target.group || (target.isMovie ? 'Movies' : 'Live TV')];
  if (target.tmdbYear) parts.push(target.tmdbYear);
  if (target.tmdbRating) parts.push(`★ ${target.tmdbRating}`);
  subEl.textContent = parts.join(' • ');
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
      fbSyncState = 'signed_out';
      fbSyncError = 'Firebase Web config unavailable on this host.';
      updateCloudSyncUi();
      return false;
    }
    const [appMod, authMod, fsMod] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js'),
    ]);
    const app = appMod.getApps().length > 0 ? appMod.getApp() : appMod.initializeApp(fbConfig);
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
    const shouldSignOut = skipConfirm || (typeof window.confirm === 'function'
      ? window.confirm(`Signed in as ${fbUser.email || 'Google User'}. Sign out of Cloud Sync?`)
      : true);
    if (shouldSignOut) {
      await fbSdk.authMod.signOut(fbAuth);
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

  const ready = await ensureFirebaseInitialized();
  if (!ready || !fbSdk || !fbAuth) {
    showToast('Cloud Sync unavailable offline');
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
  continueWatching = continueWatching.slice(0, 15);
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
  updateCloudSyncUi();

  if (!getSearchQuery() && category === 'movies' && !moviesLoaded) {
    channelGrid.innerHTML = '<div class="no-channels-msg"><i class="fas fa-spinner fa-spin"></i> Loading movie library...</div>';
    document.getElementById('paginationContainer').classList.remove('show');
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

  nowPlayingName.textContent = ch.name;
  nowPlayingBadge.textContent = ch.isMovie ? 'MOVIE' : 'LIVE';
  nowPlayingBadge.style.color = ch.isMovie ? '#f5a623' : '#16c784';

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
  loadStream(ch.url, isMoviePlaying);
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
}
function closeAddPlaylistModal() { document.getElementById('addPlaylistModal').classList.remove('show'); }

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
  const brandLink = document.getElementById('brandReloadLink');
  if (brandLink) {
    brandLink.onclick = (e) => {
      if (window.AndroidADMxTV || window.admxtvUpdater) {
        e.preventDefault();
        location.reload();
      }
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

  // Optional Android WebView AI bridge integration
  if (window.AndroidADMxTV) {
    const aiSearchBtn = document.getElementById('aiSearchBtn');
    const analyzeBtn = document.getElementById('analyzeStreamBtn');
    aiSearchBtn.style.display = 'inline-flex';
    analyzeBtn.style.display = 'inline-flex';
    aiSearchBtn.onclick = () => {
      const q = document.getElementById('channelSearch').value.trim();
      window.AndroidADMxTV.openAiSearch(q);
    };
    analyzeBtn.onclick = () => {
      const list = getCurrentChannelList();
      const ch = list[currentIndex];
      window.AndroidADMxTV.analyzeCurrentChannel(ch ? ch.name : 'Live Stream', ch ? ch.group : 'TV');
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
    sf_lock: 'false',
    sf_preview_mode: 'top',
  };
  Object.entries(defaults).forEach(([k, v]) => {
    if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
  });

  function updateSettingBadge(id, key) {
    const on = localStorage.getItem(key) === 'true';
    const badge = document.getElementById(id);
    badge.textContent = on ? 'ON' : 'OFF';
    badge.classList.toggle('on', on);
  }
  function updatePreviewPositionUi() {
    const mode = getPreviewPlacement();
    document.querySelectorAll('#previewPositionButtons .setting-seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.previewMode === mode);
    });
  }
  function updateAllSettings() {
    updateSettingBadge('autoSkipStatus', 'sf_autoskip');
    updateSettingBadge('autoPlayStatus', 'sf_autoplay');
    updateSettingBadge('watermarkStatus', 'sf_watermark');
    updateSettingBadge('lowDataStatus', 'sf_lowdata');
    updateSettingBadge('clockStatus', 'sf_clock');
    updateSettingBadge('lockStatus', 'sf_lock');
    updatePreviewPositionUi();
    document.getElementById('watermark').style.display = localStorage.getItem('sf_watermark') === 'true' ? '' : 'none';
    document.getElementById('playerClock').classList.toggle('show', localStorage.getItem('sf_clock') === 'true');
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
  document.querySelectorAll('#previewPositionButtons .setting-seg-btn').forEach((btn) => {
    btn.onclick = () => {
      const mode = btn.dataset.previewMode;
      if (mode !== 'top' && mode !== 'popup' && mode !== 'logo') return;
      localStorage.setItem('sf_preview_mode', mode);
      stopSidebarVideoPreview();
      updatePreviewPositionUi();
      renderSidebarPreview();
      if (previewedChannel && (!activePlayingChannel || previewedChannel.url !== activePlayingChannel.url)) {
        startSidebarVideoPreview(previewedChannel, 0);
      }
      const modeNames = { top: 'Above Channels', popup: 'Center Popup', logo: 'In Card Logo' };
      showToast(`Preview mode: ${modeNames[mode] || mode}`);
    };
  });
  document.getElementById('lowDataToggle').onclick = () => {
    const on = toggleKey('sf_lowdata', 'Low data mode');
    if (hlsPlayer) hlsPlayer.currentLevel = on ? 0 : -1;
  };

  document.getElementById('lockToggle').onclick = () => {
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
    tmdbCache = {};
    showToast('Poster cache cleared');
  };
  const clearContinueHistory = () => {
    localStorage.removeItem('sf_continue_watching');
    localStorage.removeItem('sf_recent');
    localStorage.removeItem('sf_positions');
    continueWatching = [];
    recentlyWatched = [];
    playbackPositions = {};
    renderContinueWatching();
    showToast('Continue Watching cleared');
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
      if (previewedChannel && getPreviewPlacement() !== 'top') clearSidebarPreview();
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

  // Swipe channel zap on touch
  let touchStartX = 0;
  playerBox.addEventListener('touchstart', (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
  playerBox.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 95 && !isMoviePlaying) {
      const list = getCurrentChannelList();
      if (dx > 0 && currentIndex > 0) playChannel(currentIndex - 1);
      else if (dx < 0 && currentIndex < list.length - 1) playChannel(currentIndex + 1);
    }
  }, { passive: true });

  // Categories, sort, pagination, search
  const searchInput = document.getElementById('channelSearch');
  document.querySelectorAll('.category-nav li').forEach((li) => {
    li.onclick = () => {
      if (searchInput.value) searchInput.value = '';
      filterChannels(li.dataset.category, 1);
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
    const totalPages = Math.ceil(displayedChannels.length / ITEMS_PER_PAGE);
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
  const doSearch = () => {
    refreshCurrentChannelGrid(1);
  };
  document.getElementById('searchBtn').onclick = doSearch;
  searchInput.addEventListener('input', doSearch);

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

  // Sleep Timer
  let sleepTick = null;
  let sleepRemaining = 0;
  const updSleep = () => {
    document.getElementById('sleepCountdown').textContent = `${Math.floor(sleepRemaining / 60)}:${String(sleepRemaining % 60).padStart(2, '0')}`;
  };
  document.getElementById('sleepCancel').onclick = () => document.getElementById('sleepModal').classList.remove('show');
  document.querySelectorAll('.sleep-opt').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.sleep-opt').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const min = parseInt(btn.dataset.min, 10);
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
            video.pause();
            showToast('Sleep timer expired');
          } else updSleep();
        }, 1000);
        showToast(`Sleep timer: ${min} min`);
      }
      document.getElementById('sleepModal').classList.remove('show');
    };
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

  // Fullscreen drawer
  document.addEventListener('fullscreenchange', () => {
    document.querySelector('#fullScreenBtn i').className = document.fullscreenElement ? 'fas fa-compress' : 'fas fa-expand';
    if (!document.fullscreenElement) document.getElementById('fsDrawer').classList.remove('open');
  });
  document.getElementById('fsDrawerToggle').onclick = (e) => {
    e.stopPropagation();
    const drawer = document.getElementById('fsDrawer');
    drawer.classList.toggle('open');
    if (drawer.classList.contains('open')) populateFsDrawer();
  };
  document.getElementById('fsDrawerClose').onclick = () => document.getElementById('fsDrawer').classList.remove('open');
  document.getElementById('fsDrawerSearch').addEventListener('input', (e) => populateFsDrawer(e.target.value.toLowerCase().trim()));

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

window.__admxtvCleanup = () => {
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

async function init() {
  registerADMxTVServiceWorker();
  bindVideoListeners();
  setupEvents();
  setupUpdateNotifier();
  renderContinueWatching();
  updateCloudSyncUi();
  if (!window.AndroidADMxTV) {
    ensureFirebaseInitialized();
  }
  await loadPlaylists();
  setTimeout(() => {
    document.getElementById('preloader').style.display = 'none';
    document.getElementById('mainApp').style.display = 'flex';
  }, 350);
}

init();
