'use strict';

const CACHE_VERSION = 'v1.1.53-admxtv';
const CORE_CACHE = `admxtv-core-${CACHE_VERSION}`;
const RUNTIME_CACHE = `admxtv-runtime-${CACHE_VERSION}`;
const META_CACHE = 'admxtv-meta-v1';
const MAX_RUNTIME_ENTRIES = 100;

const SCOPE_URL = (self.registration && self.registration.scope)
  ? self.registration.scope
  : new URL('./', self.location.href).href;

const toScopedUrl = (relPath) => new URL(relPath, SCOPE_URL).href;
const LAST_CHANNEL_META_URL = toScopedUrl('__admxtv_meta__/last-channel.json');

const CORE_ASSETS = [
  toScopedUrl('./'),
  toScopedUrl('index.html'),
  toScopedUrl('portal.css'),
  toScopedUrl('portal.js'),
  toScopedUrl('APPs/'),
  toScopedUrl('APPs/V/'),
  toScopedUrl('RoadMap/'),
  toScopedUrl('Status/'),
  toScopedUrl('Status/Log/'),
  toScopedUrl('WEB/'),
  toScopedUrl('ADsWEB/'),
  toScopedUrl('PrivacyPolicy/'),
  toScopedUrl('TermsAndConditions/'),
  toScopedUrl('DMCA/'),
  toScopedUrl('ADMxTVindex.html'),
  toScopedUrl('styles.css'),
  toScopedUrl('app.js'),
  toScopedUrl('manifest.json'),
  toScopedUrl('404.html'),
  toScopedUrl('assets/icon-192.png'),
  toScopedUrl('assets/icon-512.png'),
  toScopedUrl('assets/aistudio/ADMxTV_Neon_Streaming_Hub_527df586.png'),
  toScopedUrl('assets/admxtv-logo-sm.webp'),
  toScopedUrl('assets/admxtv-logo.webp'),
  toScopedUrl('assets/roadmap-artwork.webp'),
];

const STREAM_MEDIA_EXT_RE = /\.(ts|m4s|mp4|mkv|webm|flv|aac|mp3|mpd)(\?|$)/i;
const MANIFEST_OR_PLAYLIST_RE = /\.(m3u8?|txt|xml)(\?|$)/i;
const FRESH_CODE_OR_DOC_RE = /(\/|\.html|\.js|\.css|\.webmanifest|\/manifest\.json)$/i;

function isMetadataRequest(url) {
  return url.href === LAST_CHANNEL_META_URL;
}

function isFreshDocumentOrCode(request, url) {
  if (url.origin !== self.location.origin) return false;
  if (request.mode === 'navigate') return true;
  return FRESH_CODE_OR_DOC_RE.test(url.pathname);
}

function isCacheableStaticOrCdn(url) {
  if (url.origin === self.location.origin) {
    return !isMetadataRequest(url);
  }
  const host = url.hostname.toLowerCase();
  return (
    host === 'cdn.jsdelivr.net' ||
    host === 'cdnjs.cloudflare.com' ||
    host === 'fonts.googleapis.com' ||
    host === 'fonts.gstatic.com' ||
    host === 'image.tmdb.org' ||
    host === 'cdn-icons-png.flaticon.com' ||
    host === 'avatars.githubusercontent.com' ||
    (host === 'github.com' && url.pathname.toLowerCase() === '/absup.png')
  );
}

function isPlaylistOrManifest(url) {
  if (MANIFEST_OR_PLAYLIST_RE.test(url.pathname + url.search)) {
    return true;
  }
  const host = url.hostname.toLowerCase();
  return host === 'gist.githubusercontent.com' || host === 'raw.githubusercontent.com';
}

function shouldBypassCache(request, url) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  if (url.origin === self.location.origin && url.pathname.endsWith('/sw.js')) return true;
  if (url.pathname.startsWith('/__/')) return true;
  if (url.pathname.endsWith('/data/status.json') || url.pathname === '/data/status.json') return true;
  if (url.pathname.endsWith('/data/stream-status.json') || url.pathname === '/data/stream-status.json') return true;
  if (url.pathname.endsWith('/data/change-logs.json') || url.pathname === '/data/change-logs.json') return true;
  if (url.pathname.endsWith('/data/ai-knowledge.json') || url.pathname === '/data/ai-knowledge.json') return true;
  if (url.pathname.endsWith('/firebase-config.json') || url.pathname === '/firebase-config.json') return true;
  if (url.pathname === '/auth' || url.pathname.startsWith('/auth/') || url.pathname === '/auth.html') return true;
  if (request.headers.has('range')) return true;
  if (STREAM_MEDIA_EXT_RE.test(url.pathname + url.search)) return true;

  const host = url.hostname.toLowerCase();
  if (
    host.includes('firestore.googleapis.com') ||
    host.includes('identitytoolkit.googleapis.com') ||
    host.includes('securetoken.googleapis.com') ||
    host.includes('generativelanguage.googleapis.com') ||
    host.includes('firebasevertexai.googleapis.com') ||
    host.includes('firebaseai.googleapis.com') ||
    host === 'www.googleapis.com' ||
    host === 'api.github.com' ||
    host === 'js.onclckvd.com' ||
    host.endsWith('.onclckvd.com') ||
    host.endsWith('.netdeliveryservice.com') ||
    host === 'vast.yomeno.xyz' ||
    host.endsWith('.yomeno.xyz') ||
    host.endsWith('.bartcons.com') ||
    host.endsWith('.mcpuwpsh.com') ||
    host === 'telegram.org' ||
    host.endsWith('.telegram.org') ||
    host === 'libtl.com' ||
    host.endsWith('.libtl.com') ||
    host === 's.magsrv.com' ||
    host.endsWith('.magsrv.com') ||
    host === 'bid.onclckstr.com' ||
    host.endsWith('.onclckstr.com') ||
    host === 'youradexchange.com' ||
    host.endsWith('.youradexchange.com') ||
    host === 'hilltopads.com' ||
    host.endsWith('.hilltopads.com') ||
    host === 'juvenilechoice.com' ||
    host.endsWith('.juvenilechoice.com') ||
    host === 'smooth-survey.com' ||
    host.endsWith('.smooth-survey.com') ||
    host === 'dismal-library.pro' ||
    host.endsWith('.dismal-library.pro') ||
    host === 'irresponsible-smoke.com' ||
    host.endsWith('.irresponsible-smoke.com') ||
    host === 'imasdk.googleapis.com' ||
    host.endsWith('.imasdk.googleapis.com') ||
    host.endsWith('.sensitiveclick.com') ||
    host.endsWith('.bxcdn.net') ||
    url.pathname.includes('tma.js') ||
    url.pathname.includes('vast.php') ||
    url.pathname.includes('select.php') ||
    url.pathname === '/vast' ||
    url.searchParams.has('spot_id') ||
    url.searchParams.has('idz') ||
    url.searchParams.has('katds_ep') ||
    url.pathname.includes('vregister.php') ||
    url.pathname.includes('click.php') ||
    url.pathname.includes('monetag-postback') ||
    url.pathname.includes('monetagPostback')
  ) {
    return true;
  }
  return false;
}

function canonicalSameOriginKey(url) {
  return `${url.origin}${url.pathname}`;
}

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    const excess = keys.length - maxEntries;
    await Promise.all(keys.slice(0, excess).map((req) => cache.delete(req)));
  } catch (_) {}
}

async function fetchWithNoCacheTimeout(request, url, timeoutMs, sameOriginOnly) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    let fetchReq = request;
    if (sameOriginOnly) {
      fetchReq = new Request(url.href, {
        method: 'GET',
        cache: 'no-cache',
        credentials: 'same-origin',
        signal: controller ? controller.signal : undefined,
      });
    } else {
      try {
        fetchReq = new Request(request, {
          cache: 'no-cache',
          signal: controller ? controller.signal : undefined,
        });
      } catch (_) {
        fetchReq = request;
      }
    }
    return await fetch(fetchReq);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function storeLastChannelMetadata(payload) {
  if (!payload || typeof payload !== 'object' || !payload.url) return false;
  const cache = await caches.open(META_CACHE);
  const body = JSON.stringify({
    ...payload,
    cachedAt: Date.now(),
  });
  const response = new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
  await cache.put(new Request(LAST_CHANNEL_META_URL), response);
  return true;
}

async function readLastChannelMetadata() {
  const cache = await caches.open(META_CACHE);
  const match = await cache.match(LAST_CHANNEL_META_URL);
  if (!match) return null;
  try {
    return await match.json();
  } catch (_) {
    return null;
  }
}

async function staleWhileRevalidate(request, url, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreSearch: url.origin === self.location.origin });
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone())
          .then(() => {
            if (cacheName === RUNTIME_CACHE) {
              return trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES);
            }
            return null;
          })
          .catch(() => {});
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }
  const fresh = await networkPromise;
  if (fresh) return fresh;
  return new Response('', { status: 504, statusText: 'Offline' });
}

async function networkFirstFresh(request, url, cacheName, timeoutMs, sameOriginOnly) {
  const cache = await caches.open(cacheName);
  const cacheKey = sameOriginOnly ? canonicalSameOriginKey(url) : request;
  try {
    const response = await fetchWithNoCacheTimeout(request, url, timeoutMs, sameOriginOnly);
    if (response && (response.ok || response.type === 'opaque')) {
      cache.put(cacheKey, response.clone())
        .then(() => {
          if (cacheName === RUNTIME_CACHE) {
            return trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES);
          }
          return null;
        })
        .catch(() => {});
    }
    return response;
  } catch (_) {
    const cached = await cache.match(cacheKey, { ignoreSearch: sameOriginOnly });
    if (cached) return cached;
    if (sameOriginOnly && request.mode === 'navigate') {
      const normalizedSlash = url.pathname.endsWith('/')
        ? `${url.origin}${url.pathname}index.html`
        : `${url.origin}${url.pathname}/`;
      const alt = await cache.match(normalizedSlash, { ignoreSearch: true });
      if (alt) return alt;
    }
    throw new Error('Network and cache unavailable');
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CORE_CACHE)
      .then((cache) =>
        Promise.allSettled(
          CORE_ASSETS.map((assetUrl) =>
            fetch(assetUrl, { cache: 'no-cache' }).then((res) => {
              if (res && res.ok) {
                return cache.put(assetUrl, res);
              }
              return null;
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keepCaches = new Set([CORE_CACHE, RUNTIME_CACHE, META_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !keepCaches.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CLEAR_PORTAL_CACHES') {
    event.waitUntil(
      Promise.all([
        caches.delete(CORE_CACHE),
        caches.delete(RUNTIME_CACHE),
      ])
        .then(() => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: true });
          }
        })
        .catch(() => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: false });
          }
        })
    );
    return;
  }

  if (data.type === 'CACHE_LAST_CHANNEL_META') {
    event.waitUntil(
      storeLastChannelMetadata(data.payload)
        .then((ok) => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok });
          }
        })
        .catch(() => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: false });
          }
        })
    );
    return;
  }

  if (data.type === 'GET_LAST_CHANNEL_META') {
    event.waitUntil(
      readLastChannelMetadata()
        .then((payload) => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: true, payload });
          }
        })
        .catch(() => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: false, payload: null });
          }
        })
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (isMetadataRequest(url) && request.method === 'GET') {
    event.respondWith(
      readLastChannelMetadata().then((payload) =>
        new Response(JSON.stringify(payload || null), {
          status: 200,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        })
      )
    );
    return;
  }

  if (shouldBypassCache(request, url)) return;

  if (isFreshDocumentOrCode(request, url)) {
    event.respondWith(
      networkFirstFresh(request, url, CORE_CACHE, 4500, true).catch(async () => {
        if (request.mode === 'navigate') {
          const core = await caches.open(CORE_CACHE);
          return (
            (await core.match(toScopedUrl('index.html'))) ||
            (await core.match(toScopedUrl('./'))) ||
            new Response('Offline', { status: 503, statusText: 'Offline' })
          );
        }
        return new Response('', { status: 504, statusText: 'Offline' });
      })
    );
    return;
  }

  if (isPlaylistOrManifest(url)) {
    event.respondWith(
      networkFirstFresh(request, url, RUNTIME_CACHE, 6000, false).catch(() =>
        new Response('', { status: 504, statusText: 'Offline' })
      )
    );
    return;
  }

  if (isCacheableStaticOrCdn(url)) {
    const cacheTarget = url.origin === self.location.origin ? CORE_CACHE : RUNTIME_CACHE;
    event.respondWith(staleWhileRevalidate(request, url, cacheTarget));
  }
});
