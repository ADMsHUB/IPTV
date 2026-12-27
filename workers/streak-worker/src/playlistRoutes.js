import {
  CHANNELS_PER_CHUNK,
  MAX_CHANNELS_HARD_CAP,
  sanitizeText,
  makeStableId,
  isValidStreamUrl,
  isValidLogoUrl,
  normalizeChannelRecord,
  parseM3U,
  serializeM3U,
  validatePlaylist,
  deriveCategoriesFromChannels,
  packChannelChunks,
  unpackChannelChunks
} from './playlistEngine.js';
import { readHybridCache, writeHybridCache, invalidateHybridCache } from './hybridCache.js';
import { dispatchTelegramEvent } from './vaultRoutes.js';
import { verifyFirebaseIdToken } from './firebaseAuth.js';

export const DEFAULT_UPSTREAM_FEEDS = {
  sportsUrl: 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u',
  mainUrl: 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u',
  moviesUrl: 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u'
};

export const DEFAULT_PLAYLIST_CONTROL = {
  studioEnabled: true,
  platformFeedMode: 'default_merged', // 'default_merged' | 'custom_override'
  includeSports: true,
  includeMain: true,
  includeMovies: true,
  customOverrideUrl: '',
  extraChannelsM3u: '',
  feedCacheTtlSec: 120,
  maxPlaylistsPerUser: 25,
  maxChannelsPerPlaylist: 2500
};

const MAX_REMOTE_PLAYLIST_BYTES = 2 * 1024 * 1024;
const REMOTE_FETCH_TIMEOUT_MS = 8000;
const MAX_REDIRECT_HOPS = 3;
const PLAYLIST_PUBLIC_ORIGIN = 'https://axtv.xup.workers.dev';
const PLAYLIST_PAGES_ORIGIN = 'https://axtv.pages.dev';
const PLAYLIST_API_ORIGIN = 'https://ipxtv.xup.workers.dev';

const COUNTRY_NAMES = {
  BD: 'Bangladesh',
  IN: 'India',
  PK: 'Pakistan',
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  AE: 'United Arab Emirates',
  SA: 'Saudi Arabia',
  QA: 'Qatar',
  KW: 'Kuwait',
  OM: 'Oman',
  MY: 'Malaysia',
  SG: 'Singapore',
  ID: 'Indonesia',
  DE: 'Germany',
  FR: 'France',
  IT: 'Italy',
  ES: 'Spain',
  NL: 'Netherlands',
  JP: 'Japan',
  KR: 'South Korea',
  BR: 'Brazil',
  TR: 'Turkey',
  EG: 'Egypt',
  XX: 'Unknown / Direct'
};

function clampInt(val, min, max, fallback) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function isValidDocId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(id);
}

async function sha256Hex(input) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(input || '')));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateShareToken() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (!sa || sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * SSRF Guard for remote M3U/M3U8 URL fetches.
 * Blocks private RFC1918, loopback, link-local, metadata endpoints, internal hostnames, and IPv6 literals.
 */
export function isSafeRemoteUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s || s.length > 800 || /[\s\r\n<>"']/.test(s)) return false;
  let u;
  try {
    u = new URL(s);
  } catch (_) {
    return false;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  if (u.username || u.password) return false;

  const host = String(u.hostname || '').toLowerCase().replace(/\.+$/, '');
  if (!host) return false;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === 'ip6-localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    return false;
  }
  // Reject IPv6 brackets/colons and single-number / hex / octal IP representations
  if (host.startsWith('[') || host.includes(':')) return false;
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return false;

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const nums = [Number(ipv4[1]), Number(ipv4[2]), Number(ipv4[3]), Number(ipv4[4])];
    if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    // Reject leading zero octets (octal ambiguity)
    if (ipv4.slice(1).some((part) => part.length > 1 && part.startsWith('0'))) return false;
    const [a, b] = nums;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 169 && b === 254) return false; // Link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 192 && b === 0 && (nums[2] === 0 || nums[2] === 2)) return false;
    if (a === 198 && (b === 18 || b === 19 || b === 51)) return false;
    if (a === 203 && b === 0 && nums[2] === 113) return false;
    if (a >= 224) return false;
  }

  return host.includes('.') || Boolean(ipv4);
}

export async function safeFetchRemotePlaylist(rawUrl, { fetchImpl = fetch, maxBytes = MAX_REMOTE_PLAYLIST_BYTES } = {}) {
  let currentUrl = String(rawUrl || '').trim();
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    if (!isSafeRemoteUrl(currentUrl)) {
      return { ok: false, status: 400, error: 'Blocked or invalid remote playlist URL (SSRF policy).' };
    }
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), REMOTE_FETCH_TIMEOUT_MS) : null;
    try {
      const res = await fetchImpl(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'ADMxTV-Playlist-Fetcher/1.0',
          Accept: 'audio/x-mpegurl, application/vnd.apple.mpegurl, text/plain, */*'
        },
        signal: ctrl ? ctrl.signal : undefined
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location') || '';
        if (!loc) return { ok: false, status: 502, error: 'Remote redirect missing Location header.' };
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }
      if (!res.ok) {
        return { ok: false, status: 502, error: `Upstream playlist returned HTTP ${res.status}.` };
      }
      const cl = Number(res.headers.get('content-length') || 0);
      if (cl > maxBytes) {
        return { ok: false, status: 413, error: 'Remote playlist exceeds 2 MB size limit.' };
      }
      const text = await res.text();
      if (text.length > maxBytes) {
        return { ok: false, status: 413, error: 'Remote playlist exceeds 2 MB size limit.' };
      }
      return { ok: true, url: currentUrl, text };
    } catch (err) {
      const msg = err && err.name === 'AbortError'
        ? 'Remote playlist fetch timed out (8s).'
        : 'Failed to fetch remote playlist URL.';
      return { ok: false, status: 502, error: msg };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return { ok: false, status: 508, error: 'Too many HTTP redirects while fetching remote playlist.' };
}

export async function loadPlaylistControl(fs) {
  if (!fs || !fs.configured) return { ...DEFAULT_PLAYLIST_CONTROL };
  const snap = await fs.getDocument('systemConfig/playlistControl').catch(() => ({ exists: false }));
  if (!snap || !snap.exists) return { ...DEFAULT_PLAYLIST_CONTROL };
  const d = snap.data() || {};
  return {
    studioEnabled: d.studioEnabled !== false,
    platformFeedMode: d.platformFeedMode === 'custom_override' ? 'custom_override' : 'default_merged',
    includeSports: d.includeSports !== false,
    includeMain: d.includeMain !== false,
    includeMovies: d.includeMovies !== false,
    customOverrideUrl: String(d.customOverrideUrl || '').trim().slice(0, 600),
    extraChannelsM3u: String(d.extraChannelsM3u || '').slice(0, 32000),
    feedCacheTtlSec: clampInt(d.feedCacheTtlSec, 15, 3600, 120),
    maxPlaylistsPerUser: clampInt(d.maxPlaylistsPerUser, 1, 200, 25),
    maxChannelsPerPlaylist: clampInt(d.maxChannelsPerPlaylist, 10, MAX_CHANNELS_HARD_CAP, 2500),
    updatedBy: String(d.updatedBy || ''),
    updatedAt: d.updatedAt || ''
  };
}

export function validatePlaylistControlInput(input) {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid playlist control configuration payload.' };
  }
  const mode = input.platformFeedMode === 'custom_override' ? 'custom_override' : 'default_merged';
  const customUrl = String(input.customOverrideUrl || '').trim().slice(0, 600);
  if (mode === 'custom_override' && (!customUrl || !isSafeRemoteUrl(customUrl))) {
    return { ok: false, error: 'Custom override mode requires a valid public HTTP/HTTPS M3U URL.' };
  }
  if (customUrl && !isSafeRemoteUrl(customUrl)) {
    return { ok: false, error: 'Custom override URL failed SSRF safety check.' };
  }
  const extraM3u = String(input.extraChannelsM3u || '').slice(0, 32000);
  return {
    ok: true,
    value: {
      studioEnabled: input.studioEnabled !== false,
      platformFeedMode: mode,
      includeSports: input.includeSports !== false,
      includeMain: input.includeMain !== false,
      includeMovies: input.includeMovies !== false,
      customOverrideUrl: customUrl,
      extraChannelsM3u: extraM3u,
      feedCacheTtlSec: clampInt(input.feedCacheTtlSec, 15, 3600, 120),
      maxPlaylistsPerUser: clampInt(input.maxPlaylistsPerUser, 1, 200, 25),
      maxChannelsPerPlaylist: clampInt(input.maxChannelsPerPlaylist, 10, MAX_CHANNELS_HARD_CAP, 2500)
    }
  };
}

function resolveCountryCode(request) {
  const candidates = [
    request.headers.get('X-Viewer-Country'),
    request.cf && request.cf.country,
    request.headers.get('CF-IPCountry')
  ];
  for (const raw of candidates) {
    const code = String(raw || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(code) && code !== 'T1') return code;
  }
  return 'XX';
}

function trimTopMapEntries(mapObj, maxKeys = 120) {
  const entries = Object.entries(mapObj || {})
    .map(([k, v]) => [String(k).slice(0, 12), Math.max(0, Number(v) || 0)])
    .filter(([k, v]) => k && v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxKeys);
  const out = {};
  for (const [k, v] of entries) out[k] = v;
  return out;
}

function createEmptyHourlyMap() {
  const out = {};
  for (let h = 0; h < 24; h++) {
    out[`h${String(h).padStart(2, '0')}`] = 0;
  }
  return out;
}

export async function recordPlaylistTraffic(fs, request, {
  target = 'platform', // 'platform' | 'user'
  playlistId = 'platform_default',
  playlistName = 'ADMxTV Platform Feed',
  status = 200,
  cacheTier = 'miss',
  nowMs = Date.now()
} = {}) {
  if (!fs || !fs.configured) return;
  const country = resolveCountryCode(request);
  const d = new Date(nowMs);
  const utcDate = d.toISOString().slice(0, 10);
  const utcHour = d.getUTCHours();
  const hourKey = `h${String(utcHour).padStart(2, '0')}`;
  const bdtHour = (utcHour + 6) % 24;
  const reqHost = (() => {
    try {
      const fwd = String(request.headers.get('X-Forwarded-Host') || '').trim();
      return (fwd || new URL(request.url).hostname || 'ipxtv.xup.workers.dev').slice(0, 80);
    } catch (_) {
      return 'ipxtv.xup.workers.dev';
    }
  })();

  try {
    await fs.runTransaction(async (tx) => {
      const livePath = 'playlistTraffic/live';
      const dailyPath = `playlistTrafficDaily/${utcDate}`;
      const [liveSnap, dailySnap] = await Promise.all([
        tx.get(livePath),
        tx.get(dailyPath)
      ]);

      const live = liveSnap.exists ? (liveSnap.data() || {}) : {};
      const countries = { ...(live.countries && typeof live.countries === 'object' ? live.countries : {}) };
      countries[country] = (Number(countries[country]) || 0) + 1;
      const hourlyUtc = { ...createEmptyHourlyMap(), ...(live.hourlyUtc && typeof live.hourlyUtc === 'object' ? live.hourlyUtc : {}) };
      hourlyUtc[hourKey] = (Number(hourlyUtc[hourKey]) || 0) + 1;

      const byPlaylist = { ...(live.byPlaylist && typeof live.byPlaylist === 'object' ? live.byPlaylist : {}) };
      const pidKey = String(playlistId || 'platform_default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'platform_default';
      byPlaylist[pidKey] = (Number(byPlaylist[pidKey]) || 0) + 1;

      const prevRecent = Array.isArray(live.recent) ? live.recent : [];
      const recentEntry = {
        ts: nowMs,
        utcIso: d.toISOString(),
        country,
        hourUtc: utcHour,
        bdtHour,
        target,
        playlistId: pidKey,
        playlistName: sanitizeText(playlistName, 80),
        host: reqHost,
        cacheTier: String(cacheTier || 'miss').slice(0, 20),
        status: Number(status || 200)
      };
      const recent = [recentEntry, ...prevRecent].slice(0, 40);

      tx.set(livePath, {
        totalRequests: (Number(live.totalRequests) || 0) + 1,
        platformRequests: (Number(live.platformRequests) || 0) + (target === 'platform' ? 1 : 0),
        userPlaylistRequests: (Number(live.userPlaylistRequests) || 0) + (target === 'user' ? 1 : 0),
        countries: trimTopMapEntries(countries, 120),
        hourlyUtc,
        byPlaylist: trimTopMapEntries(byPlaylist, 80),
        recent,
        updatedAtMs: nowMs
      }, { serverTimestampFields: ['updatedAt'] });

      const daily = dailySnap.exists ? (dailySnap.data() || {}) : {};
      const dCountries = { ...(daily.countries && typeof daily.countries === 'object' ? daily.countries : {}) };
      dCountries[country] = (Number(dCountries[country]) || 0) + 1;
      const dHourly = { ...createEmptyHourlyMap(), ...(daily.hourlyUtc && typeof daily.hourlyUtc === 'object' ? daily.hourlyUtc : {}) };
      dHourly[hourKey] = (Number(dHourly[hourKey]) || 0) + 1;

      tx.set(dailyPath, {
        date: utcDate,
        totalRequests: (Number(daily.totalRequests) || 0) + 1,
        platformRequests: (Number(daily.platformRequests) || 0) + (target === 'platform' ? 1 : 0),
        userPlaylistRequests: (Number(daily.userPlaylistRequests) || 0) + (target === 'user' ? 1 : 0),
        countries: trimTopMapEntries(dCountries, 120),
        hourlyUtc: dHourly,
        updatedAtMs: nowMs
      }, { serverTimestampFields: ['updatedAt'] });
    });

    if (target === 'user' && isValidDocId(playlistId)) {
      await fs.runTransaction(async (tx) => {
        const plPath = `userPlaylists/${playlistId}`;
        const snap = await tx.get(plPath);
        if (!snap.exists) return;
        const dCur = snap.data() || {};
        tx.update(plPath, {
          hitCount: (Number(dCur.hitCount) || 0) + 1,
          lastServedAtMs: nowMs
        });
      }).catch(() => {});
    }
  } catch (_) {}
}

function scheduleBackground(ctx, promise) {
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(promise.catch(() => {}));
  } else {
    return promise.catch(() => {});
  }
}

async function readM3UCachePayload(cacheKey, opts) {
  const hit = await readHybridCache(cacheKey, opts);
  if (!hit || !hit.hit) return { hit: false, tier: 'miss', payload: null };
  if (hit.value && typeof hit.value === 'object' && typeof hit.value.m3u === 'string') {
    return { hit: true, tier: hit.tier || 'ram', payload: hit.value };
  }
  if (hit.cachedResponse) {
    try {
      const parsed = await hit.cachedResponse.json();
      if (parsed && typeof parsed.m3u === 'string') {
        return { hit: true, tier: hit.tier || 'edge', payload: parsed };
      }
    } catch (_) {}
  }
  return { hit: false, tier: 'miss', payload: null };
}

function buildPlaylistResponse(m3uText, {
  isPrivate = false,
  ttlSeconds = 120,
  cacheTier = 'miss',
  filename = 'index.m3u',
  contentType = 'audio/x-mpegurl; charset=utf-8',
  extraHeaders = {}
} = {}) {
  const headers = {
    'Content-Type': contentType,
    'Content-Disposition': `inline; filename="${filename}"`,
    'X-Content-Type-Options': 'nosniff',
    'X-Cache-Tier': cacheTier,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Vary': isPrivate ? 'Authorization, Accept-Encoding' : 'Accept-Encoding',
    ...extraHeaders
  };
  if (isPrivate) {
    headers['Cache-Control'] = 'private, no-store, max-age=0';
    headers['X-Robots-Tag'] = 'noindex, nofollow, noarchive';
  } else {
    const ttl = Math.max(15, Math.floor(Number(ttlSeconds) || 120));
    headers['Cache-Control'] = `public, max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}`;
  }
  return new Response(m3uText, { status: 200, headers });
}

function normalizeCategories(raw) {
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch (_) {
      list = [];
    }
  }
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const c = list[i] || {};
    const name = sanitizeText(c.name || '', 80);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const logo = String(c.logoUrl || '').trim();
    out.push({
      id: sanitizeText(c.id || '', 64) || makeStableId('cat'),
      name,
      logoUrl: logo && isValidLogoUrl(logo) ? logo.slice(0, 600) : '',
      sortOrder: out.length
    });
  }
  return out;
}

async function loadPlaylistChunks(fs, playlistId) {
  const docs = await fs.runQuery({
    parentPath: `userPlaylists/${playlistId}`,
    structuredQuery: {
      from: [{ collectionId: 'chunks' }],
      limit: 50
    }
  });
  return unpackChannelChunks(docs.map((d) => d.data() || {}));
}

async function savePlaylistChunks(fs, playlistId, channels) {
  const existingDocs = await fs.runQuery({
    parentPath: `userPlaylists/${playlistId}`,
    structuredQuery: {
      from: [{ collectionId: 'chunks' }],
      limit: 50
    }
  });
  const packed = packChannelChunks(channels, CHANNELS_PER_CHUNK);
  const ops = packed.map((chunk) => ({
    path: `userPlaylists/${playlistId}/chunks/c_${String(chunk.chunkIndex).padStart(4, '0')}`,
    data: {
      chunkIndex: chunk.chunkIndex,
      count: chunk.count,
      itemsJson: chunk.itemsJson
    },
    serverTimestampFields: ['updatedAt']
  }));
  if (ops.length) await fs.batchSet(ops);

  const keepIds = new Set(packed.map((c) => `c_${String(c.chunkIndex).padStart(4, '0')}`));
  const obsoleteNames = existingDocs
    .filter((d) => !keepIds.has(d.id))
    .map((d) => d.name)
    .filter(Boolean);
  if (obsoleteNames.length) {
    await fs.batchDelete(obsoleteNames).catch(() => {});
  }
}

function summarizePlaylistDoc(doc, includePrivateMeta = false) {
  const d = doc.data ? (doc.data() || {}) : (doc || {});
  const id = doc.id || d.id || '';
  const visibility = ['public', 'unlisted', 'private'].includes(d.visibility) ? d.visibility : 'public';
  let validationSummary = null;
  if (typeof d.validationSummaryJson === 'string' && d.validationSummaryJson) {
    try { validationSummary = JSON.parse(d.validationSummaryJson); } catch (_) {}
  } else if (d.validationSummary && typeof d.validationSummary === 'object') {
    validationSummary = d.validationSummary;
  }

  const out = {
    id,
    name: String(d.name || 'Untitled Playlist'),
    description: String(d.description || ''),
    epgUrl: String(d.epgUrl || ''),
    visibility,
    status: String(d.status || 'draft'),
    featured: Boolean(d.featured),
    channelCount: Number(d.channelCount || 0),
    enabledCount: Number(d.enabledCount || 0),
    categoryCount: Number(d.categoryCount || 0),
    version: Number(d.version || 1),
    hitCount: Number(d.hitCount || 0),
    lastServedAtMs: Number(d.lastServedAtMs || 0),
    createdAtMs: Number(d.createdAtMs || 0),
    updatedAtMs: Number(d.updatedAtMs || 0),
    publishedAtMs: Number(d.publishedAtMs || 0),
    categories: normalizeCategories(d.categoriesJson || d.categories || []),
    validationSummary,
    urls: {
      m3u: `${PLAYLIST_PUBLIC_ORIGIN}/p/${id}/index.m3u`,
      m3u8: `${PLAYLIST_PUBLIC_ORIGIN}/p/${id}/index.m3u8`,
      pagesM3u: `${PLAYLIST_PAGES_ORIGIN}/p/${id}/index.m3u`,
      apiM3u: `${PLAYLIST_API_ORIGIN}/p/${id}/index.m3u`
    }
  };
  if (includePrivateMeta) {
    out.ownerUid = String(d.ownerUid || '');
    out.ownerEmail = String(d.ownerEmail || '');
    out.ownerName = String(d.ownerName || '');
    out.hasShareToken = Boolean(d.shareTokenHash);
    out.disabledReason = String(d.disabledReason || '');
  }
  return out;
}

async function invalidatePlaylistFeedCaches(playlistId, { env = {}, ctx = null, includePlatform = false } = {}) {
  const keys = [];
  const routes = [];
  if (playlistId) {
    keys.push(`pl:pub:${playlistId}`);
    routes.push(`/p/${playlistId}/index.m3u`, `/p/${playlistId}/index.m3u8`);
  }
  if (includePlatform) {
    keys.push('pl:platform-feed');
    routes.push('/index.m3u', '/iptv/index.m3u', '/iptv/index.m3u8');
  }
  if (!keys.length) return;
  await invalidateHybridCache(keys, {
    originUrl: PLAYLIST_API_ORIGIN,
    extraEdgeRoutes: routes,
    env,
    ctx
  }).catch(() => {});
}

async function assemblePlatformPlaylistText(ctrlCfg, fetchImpl = fetch) {
  if (ctrlCfg.platformFeedMode === 'custom_override' && ctrlCfg.customOverrideUrl) {
    const res = await safeFetchRemotePlaylist(ctrlCfg.customOverrideUrl, { fetchImpl });
    if (res.ok && res.text) {
      const parsed = parseM3U(res.text, { maxChannels: MAX_CHANNELS_HARD_CAP });
      let combined = parsed.channels;
      if (ctrlCfg.extraChannelsM3u.trim()) {
        const extraParsed = parseM3U(ctrlCfg.extraChannelsM3u, { maxChannels: 500 });
        combined = [...extraParsed.channels, ...combined];
      }
      return {
        m3u: serializeM3U({ name: 'ADMxTV IPTV' }, combined),
        count: combined.length,
        sources: ['custom_override']
      };
    }
  }

  const sourcesToFetch = [];
  if (ctrlCfg.includeSports !== false) {
    sourcesToFetch.push({ label: 'sports', groupFallback: 'Live Sports', url: DEFAULT_UPSTREAM_FEEDS.sportsUrl });
  }
  if (ctrlCfg.includeMain !== false) {
    sourcesToFetch.push({ label: 'main', groupFallback: 'Live TV', url: DEFAULT_UPSTREAM_FEEDS.mainUrl });
  }
  if (ctrlCfg.includeMovies !== false) {
    sourcesToFetch.push({ label: 'movies', groupFallback: 'Movies & VOD', url: DEFAULT_UPSTREAM_FEEDS.moviesUrl });
  }

  const merged = [];
  const seenUrl = new Set();
  const activeSources = [];

  if (ctrlCfg.extraChannelsM3u.trim()) {
    const extraParsed = parseM3U(ctrlCfg.extraChannelsM3u, { maxChannels: 500 });
    for (const ch of extraParsed.channels) {
      const key = String(ch.streamUrl || '').trim().toLowerCase();
      if (key && !seenUrl.has(key)) {
        seenUrl.add(key);
        merged.push({ ...ch, sortOrder: merged.length });
      }
    }
    if (extraParsed.channels.length) activeSources.push('admin_extra');
  }

  const fetched = await Promise.all(
    sourcesToFetch.map(async (src) => {
      const r = await safeFetchRemotePlaylist(src.url, { fetchImpl }).catch(() => ({ ok: false }));
      return { src, res: r };
    })
  );

  for (const { src, res } of fetched) {
    if (!res || !res.ok || !res.text) continue;
    activeSources.push(src.label);
    const parsed = parseM3U(res.text, { maxChannels: MAX_CHANNELS_HARD_CAP });
    for (const ch of parsed.channels) {
      const key = String(ch.streamUrl || '').trim().toLowerCase();
      if (!key || seenUrl.has(key)) continue;
      seenUrl.add(key);
      merged.push({
        ...ch,
        groupTitle: (!ch.groupTitle || ch.groupTitle === 'Uncategorized') ? src.groupFallback : ch.groupTitle,
        sortOrder: merged.length
      });
      if (merged.length >= MAX_CHANNELS_HARD_CAP) break;
    }
    if (merged.length >= MAX_CHANNELS_HARD_CAP) break;
  }

  return {
    m3u: serializeM3U({ name: 'ADMxTV IPTV Official Feed' }, merged),
    count: merged.length,
    sources: activeSources
  };
}

/**
 * Handles public playlist delivery endpoints BEFORE Firebase Auth gate in index.js.
 * Returns null if route does not match any public playlist route.
 */
export async function handlePublicPlaylistRoute({
  route,
  request,
  urlObj,
  env = {},
  fs = null,
  ctx = null,
  projectId = '',
  bootstrapAdminEmail = '',
  corsHeaders = {},
  jsonResponse,
  fetchImpl = fetch
}) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;

  const lower = String(route || '/').toLowerCase();

  // 1. Platform Default Playlist: /index.m3u, /iptv/index.m3u, /iptv/index.m3u8
  if (lower === '/index.m3u' || lower === '/iptv/index.m3u' || lower === '/iptv/index.m3u8') {
    const isM3u8 = lower.endsWith('.m3u8');
    const filename = isM3u8 ? 'index.m3u8' : 'index.m3u';
    const contentType = isM3u8
      ? 'application/vnd.apple.mpegurl; charset=utf-8'
      : 'audio/x-mpegurl; charset=utf-8';

    const ctrlCfg = await loadPlaylistControl(fs);
    const cacheKey = 'pl:platform-feed';
    const edgeRoute = '/index.m3u';
    const cached = await readM3UCachePayload(cacheKey, {
      requestUrl: request.url,
      edgeRoute,
      ttlSeconds: ctrlCfg.feedCacheTtlSec,
      env
    });

    if (cached.hit && cached.payload) {
      const bg = recordPlaylistTraffic(fs, request, {
        target: 'platform',
        playlistId: 'platform_default',
        playlistName: 'ADMxTV Official Playlist',
        status: 200,
        cacheTier: cached.tier
      });
      if (bg && typeof bg.then === 'function') scheduleBackground(ctx, bg);
      const res = buildPlaylistResponse(cached.payload.m3u, {
        isPrivate: false,
        ttlSeconds: ctrlCfg.feedCacheTtlSec,
        cacheTier: cached.tier,
        filename,
        contentType,
        extraHeaders: { 'X-Channel-Count': String(cached.payload.count || 0) }
      });
      return request.method === 'HEAD' ? new Response(null, { status: 200, headers: res.headers }) : res;
    }

    const built = await assemblePlatformPlaylistText(ctrlCfg, fetchImpl);
    const cachePayload = {
      m3u: built.m3u,
      count: built.count,
      sources: built.sources,
      generatedAtMs: Date.now()
    };
    await writeHybridCache(cacheKey, cachePayload, {
      ttlSeconds: ctrlCfg.feedCacheTtlSec,
      requestUrl: request.url,
      edgeRoute,
      env,
      ctx
    });

    const bg = recordPlaylistTraffic(fs, request, {
      target: 'platform',
      playlistId: 'platform_default',
      playlistName: 'ADMxTV Official Playlist',
      status: 200,
      cacheTier: 'miss'
    });
    if (bg && typeof bg.then === 'function') scheduleBackground(ctx, bg);

    const res = buildPlaylistResponse(built.m3u, {
      isPrivate: false,
      ttlSeconds: ctrlCfg.feedCacheTtlSec,
      cacheTier: 'miss',
      filename,
      contentType,
      extraHeaders: { 'X-Channel-Count': String(built.count || 0) }
    });
    return request.method === 'HEAD' ? new Response(null, { status: 200, headers: res.headers }) : res;
  }

  // 2. Public Community Directory: GET /api/playlists/public
  if (lower === '/api/playlists/public') {
    if (!fs || !fs.configured) {
      return jsonResponse({ ok: true, playlists: [] }, 200, corsHeaders);
    }
    const q = sanitizeText(urlObj.searchParams.get('search') || '', 80).toLowerCase();
    const limit = clampInt(urlObj.searchParams.get('limit'), 1, 100, 40);
    const docs = await fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'userPlaylists' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'EQUAL',
            value: { stringValue: 'published' }
          }
        },
        limit: 120
      }
    }).catch(() => []);

    const items = docs
      .map((d) => summarizePlaylistDoc(d, false))
      .filter((item) => item.visibility === 'public' && item.channelCount > 0)
      .filter((item) => !q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q))
      .sort((a, b) => (b.featured - a.featured) || (b.hitCount - a.hitCount) || (b.updatedAtMs - a.updatedAtMs))
      .slice(0, limit);

    return jsonResponse({ ok: true, playlists: items, total: items.length }, 200, {
      ...corsHeaders,
      'Cache-Control': 'public, max-age=60, s-maxage=60'
    });
  }

  // 3. User-Published Feed or Public Meta: /p/:id/index.m3u | /p/:id/index.m3u8 | /p/:id/meta
  const userFeedMatch = lower.match(/^\/p\/([a-z0-9_-]+)\/(index\.m3u8?|meta)$/);
  if (!userFeedMatch) return null;

  const rawIdSegment = route.split('/')[2] || '';
  const targetType = userFeedMatch[2];
  if (!isValidDocId(rawIdSegment)) {
    return new Response('#EXTM3U\n# Playlist ID invalid.\n', {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
  if (!fs || !fs.configured) {
    return jsonResponse({ ok: false, error: 'Backend storage not configured.' }, 503, corsHeaders);
  }

  const snap = await fs.getDocument(`userPlaylists/${rawIdSegment}`);
  if (!snap.exists) {
    return targetType === 'meta'
      ? jsonResponse({ ok: false, error: 'Playlist not found.' }, 404, corsHeaders)
      : new Response('#EXTM3U\n# Playlist not found.\n', {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'text/plain; charset=utf-8' }
        });
  }

  const pl = snap.data() || {};
  if (pl.status === 'disabled') {
    return jsonResponse({ ok: false, code: 'PLAYLIST_DISABLED', error: 'This playlist has been disabled by moderation.' }, 403, corsHeaders);
  }

  const previewFlag = urlObj.searchParams.get('preview') === '1';
  const authHeader = request.headers.get('authorization') || '';
  let callerDecoded = null;
  let callerIsOwnerOrAdmin = false;

  if (authHeader) {
    callerDecoded = await verifyFirebaseIdToken(authHeader, projectId).catch(() => null);
    if (callerDecoded && callerDecoded.uid) {
      if (callerDecoded.uid === pl.ownerUid || (callerDecoded.email === bootstrapAdminEmail && callerDecoded.email_verified === true)) {
        callerIsOwnerOrAdmin = true;
      } else {
        const adm = await fs.getDocument(`admins/${callerDecoded.uid}`).catch(() => ({ exists: false }));
        if (adm.exists) callerIsOwnerOrAdmin = true;
      }
    }
  }

  if (pl.status !== 'published' && !(previewFlag && callerIsOwnerOrAdmin)) {
    return jsonResponse({ ok: false, code: 'NOT_PUBLISHED', error: 'Playlist is not published yet.' }, 404, corsHeaders);
  }

  const visibility = ['public', 'unlisted', 'private'].includes(pl.visibility) ? pl.visibility : 'public';
  if (visibility === 'private') {
    if (!callerDecoded) {
      return jsonResponse({ ok: false, code: 'AUTH_REQUIRED', error: 'Authentication required for private playlist.' }, 401, {
        ...corsHeaders,
        'Cache-Control': 'private, no-store, max-age=0'
      });
    }
    if (!callerIsOwnerOrAdmin) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'You do not have access to this private playlist.' }, 403, {
        ...corsHeaders,
        'Cache-Control': 'private, no-store, max-age=0'
      });
    }
  } else if (visibility === 'unlisted' && !callerIsOwnerOrAdmin) {
    const providedToken = String(urlObj.searchParams.get('token') || '').trim();
    const providedHash = providedToken ? await sha256Hex(providedToken) : '';
    if (!providedToken || !pl.shareTokenHash || !constantTimeEqual(providedHash, pl.shareTokenHash)) {
      return jsonResponse({ ok: false, code: 'INVALID_SHARE_TOKEN', error: 'Valid share token required for unlisted playlist.' }, 403, {
        ...corsHeaders,
        'Cache-Control': 'no-store'
      });
    }
  }

  if (targetType === 'meta') {
    const channels = await loadPlaylistChunks(fs, rawIdSegment);
    const activeChannels = channels.filter((c) => c.enabled !== false);
    const summary = summarizePlaylistDoc(snap, callerIsOwnerOrAdmin);
    return jsonResponse(
      {
        ok: true,
        playlist: summary,
        channels: activeChannels.map((c) => ({
          id: c.id,
          name: c.name,
          streamUrl: c.streamUrl,
          logoUrl: c.logoUrl,
          groupTitle: c.groupTitle,
          tvgId: c.tvgId,
          language: c.language,
          country: c.country
        }))
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': visibility === 'public' && !previewFlag ? 'public, max-age=60' : 'private, no-store, max-age=0'
      }
    );
  }

  const isM3u8 = targetType === 'index.m3u8';
  const filename = isM3u8 ? 'index.m3u8' : 'index.m3u';
  const contentType = isM3u8
    ? 'application/vnd.apple.mpegurl; charset=utf-8'
    : 'audio/x-mpegurl; charset=utf-8';
  const isPrivateFeed = visibility === 'private' || previewFlag;
  const ctrlCfg = await loadPlaylistControl(fs);
  const ttl = ctrlCfg.feedCacheTtlSec || 120;

  if (!isPrivateFeed && visibility === 'public') {
    const cacheKey = `pl:pub:${rawIdSegment}`;
    const cached = await readM3UCachePayload(cacheKey, {
      requestUrl: request.url,
      edgeRoute: `/p/${rawIdSegment}/${filename}`,
      ttlSeconds: ttl,
      env
    });
    if (cached.hit && cached.payload) {
      const bg = recordPlaylistTraffic(fs, request, {
        target: 'user',
        playlistId: rawIdSegment,
        playlistName: pl.name || rawIdSegment,
        status: 200,
        cacheTier: cached.tier
      });
      if (bg && typeof bg.then === 'function') scheduleBackground(ctx, bg);
      const res = buildPlaylistResponse(cached.payload.m3u, {
        isPrivate: false,
        ttlSeconds: ttl,
        cacheTier: cached.tier,
        filename,
        contentType,
        extraHeaders: { 'X-Playlist-Version': String(pl.version || 1) }
      });
      return request.method === 'HEAD' ? new Response(null, { status: 200, headers: res.headers }) : res;
    }
  }

  const channels = await loadPlaylistChunks(fs, rawIdSegment);
  const m3uText = serializeM3U({ name: pl.name, epgUrl: pl.epgUrl }, channels, { includeDisabled: false });

  if (!isPrivateFeed && visibility === 'public') {
    await writeHybridCache(
      `pl:pub:${rawIdSegment}`,
      { m3u: m3uText, count: channels.filter((c) => c.enabled !== false).length, version: pl.version || 1 },
      {
        ttlSeconds: ttl,
        requestUrl: request.url,
        edgeRoute: `/p/${rawIdSegment}/${filename}`,
        env,
        ctx
      }
    );
  }

  const bg = recordPlaylistTraffic(fs, request, {
    target: 'user',
    playlistId: rawIdSegment,
    playlistName: pl.name || rawIdSegment,
    status: 200,
    cacheTier: isPrivateFeed ? 'bypass' : 'miss'
  });
  if (bg && typeof bg.then === 'function') scheduleBackground(ctx, bg);

  const res = buildPlaylistResponse(m3uText, {
    isPrivate: isPrivateFeed,
    ttlSeconds: ttl,
    cacheTier: isPrivateFeed ? 'bypass' : 'miss',
    filename,
    contentType,
    extraHeaders: { 'X-Playlist-Version': String(pl.version || 1) }
  });
  return request.method === 'HEAD' ? new Response(null, { status: 200, headers: res.headers }) : res;
}

async function resolveOwnerPlaylist(fs, playlistId, uid, isAdmin = false) {
  if (!isValidDocId(playlistId)) {
    return { error: 'Invalid playlist ID.', status: 400 };
  }
  const snap = await fs.getDocument(`userPlaylists/${playlistId}`);
  if (!snap.exists) {
    return { error: 'Playlist not found.', status: 404 };
  }
  const d = snap.data() || {};
  if (d.ownerUid !== uid && !isAdmin) {
    return { error: 'Forbidden: you do not own this playlist.', status: 403 };
  }
  return { snap, data: d };
}

/**
 * Authenticated Studio API routes (`/api/playlists*`, `/api/channels/*`).
 */
export async function handleStudioPlaylistRoute({
  route,
  request,
  urlObj,
  body = {},
  decoded,
  uid,
  env = {},
  fs,
  ctx = null,
  corsHeaders = {},
  jsonResponse,
  bootstrapAdminEmail = '',
  writeAuditLog = null,
  fetchImpl = fetch
}) {
  const isUserPlaylistRoute =
    route === '/api/playlists' ||
    route.startsWith('/api/playlists/') ||
    route.startsWith('/api/channels/');
  if (!isUserPlaylistRoute) return null;

  const ctrlCfg = await loadPlaylistControl(fs);
  const isBootstrapOwner = decoded && decoded.email === bootstrapAdminEmail && decoded.email_verified === true;
  const adminSnap = isBootstrapOwner ? { exists: true } : await fs.getDocument(`admins/${uid}`).catch(() => ({ exists: false }));
  const callerIsAdmin = Boolean(isBootstrapOwner || adminSnap.exists);

  if (!ctrlCfg.studioEnabled && !callerIsAdmin && request.method !== 'GET') {
    return jsonResponse({ ok: false, code: 'STUDIO_DISABLED', error: 'Playlist Studio creation/editing is temporarily paused by admin.' }, 403, corsHeaders);
  }

  // GET /api/playlists — List current user's playlists
  if (request.method === 'GET' && route === '/api/playlists') {
    const docs = await fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'userPlaylists' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'ownerUid' },
            op: 'EQUAL',
            value: { stringValue: uid }
          }
        },
        limit: 100
      }
    }).catch(() => []);

    const items = docs
      .map((d) => summarizePlaylistDoc(d, true))
      .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));

    return jsonResponse(
      {
        ok: true,
        playlists: items,
        limits: {
          studioEnabled: ctrlCfg.studioEnabled,
          maxPlaylistsPerUser: ctrlCfg.maxPlaylistsPerUser,
          maxChannelsPerPlaylist: ctrlCfg.maxChannelsPerPlaylist
        }
      },
      200,
      corsHeaders
    );
  }

  // POST /api/playlists — Create a new playlist
  if (request.method === 'POST' && route === '/api/playlists') {
    const existing = await fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'userPlaylists' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'ownerUid' },
            op: 'EQUAL',
            value: { stringValue: uid }
          }
        },
        limit: ctrlCfg.maxPlaylistsPerUser + 5
      }
    }).catch(() => []);

    if (existing.length >= ctrlCfg.maxPlaylistsPerUser && !callerIsAdmin) {
      return jsonResponse(
        { ok: false, code: 'QUOTA_EXCEEDED', error: `Playlist limit reached (${ctrlCfg.maxPlaylistsPerUser}).` },
        403,
        corsHeaders
      );
    }

    const name = sanitizeText(body.name || 'My Custom Playlist', 120);
    if (!name) return jsonResponse({ ok: false, error: 'Playlist name is required.' }, 400, corsHeaders);

    const description = sanitizeText(body.description || '', 400);
    const epgUrlRaw = String(body.epgUrl || '').trim();
    const epgUrl = epgUrlRaw && isValidLogoUrl(epgUrlRaw) ? epgUrlRaw.slice(0, 600) : '';
    const visibility = ['public', 'unlisted', 'private'].includes(body.visibility) ? body.visibility : 'private';

    let initialChannels = Array.isArray(body.channels)
      ? body.channels.slice(0, ctrlCfg.maxChannelsPerPlaylist).map((c, idx) => normalizeChannelRecord(c, idx))
      : [];
    if (typeof body.rawM3u === 'string' && body.rawM3u.trim()) {
      const parsed = parseM3U(body.rawM3u, { maxChannels: ctrlCfg.maxChannelsPerPlaylist });
      initialChannels = parsed.channels;
    }

    const categories = deriveCategoriesFromChannels(body.categories || [], initialChannels);
    const validation = validatePlaylist({ name }, initialChannels);
    const id = makeStableId('pl');
    const nowMs = Date.now();
    let shareToken = '';
    let shareTokenHash = '';
    if (visibility === 'unlisted') {
      shareToken = generateShareToken();
      shareTokenHash = await sha256Hex(shareToken);
    }

    const docData = {
      id,
      name,
      description,
      epgUrl,
      ownerUid: uid,
      ownerEmail: String(decoded.email || '').slice(0, 160),
      ownerName: sanitizeText(decoded.name || (decoded.email ? decoded.email.split('@')[0] : ''), 80),
      visibility,
      status: 'draft',
      featured: false,
      shareTokenHash,
      channelCount: initialChannels.length,
      enabledCount: initialChannels.filter((c) => c.enabled !== false).length,
      categoryCount: categories.length,
      categoriesJson: JSON.stringify(categories),
      version: 1,
      hitCount: 0,
      lastServedAtMs: 0,
      validationSummaryJson: JSON.stringify(validation.summary),
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      publishedAtMs: 0
    };

    await fs.setDocument(`userPlaylists/${id}`, docData, { serverTimestampFields: ['createdAt', 'updatedAt'] });
    if (initialChannels.length > 0) {
      await savePlaylistChunks(fs, id, initialChannels);
    }

    return jsonResponse(
      {
        ok: true,
        playlist: summarizePlaylistDoc({ id, data: () => docData }, true),
        channels: initialChannels,
        validation,
        ...(shareToken ? { shareToken } : {})
      },
      201,
      corsHeaders
    );
  }

  // PATCH/DELETE /api/channels/:channelId (shortcut edit/delete by channelId + playlistId)
  const chanMatch = route.match(/^\/api\/channels\/([a-zA-Z0-9_-]+)$/);
  if (chanMatch && (request.method === 'PATCH' || request.method === 'DELETE')) {
    const channelId = chanMatch[1];
    const playlistId = String(body.playlistId || urlObj.searchParams.get('playlistId') || '').trim();
    const owned = await resolveOwnerPlaylist(fs, playlistId, uid, callerIsAdmin);
    if (owned.error) return jsonResponse({ ok: false, error: owned.error }, owned.status, corsHeaders);

    const existingChannels = await loadPlaylistChunks(fs, playlistId);
    const idx = existingChannels.findIndex((c) => c.id === channelId);
    if (idx === -1) return jsonResponse({ ok: false, error: 'Channel not found in playlist.' }, 404, corsHeaders);

    let nextChannels;
    if (request.method === 'DELETE') {
      nextChannels = existingChannels.filter((c) => c.id !== channelId).map((c, i) => ({ ...c, sortOrder: i }));
    } else {
      const merged = normalizeChannelRecord({ ...existingChannels[idx], ...body, id: channelId }, idx);
      nextChannels = existingChannels.slice();
      nextChannels[idx] = merged;
    }

    const categories = deriveCategoriesFromChannels(normalizeCategories(owned.data.categoriesJson), nextChannels);
    const validation = validatePlaylist({ name: owned.data.name }, nextChannels);
    const nowMs = Date.now();
    await savePlaylistChunks(fs, playlistId, nextChannels);
    await fs.updateDocument(`userPlaylists/${playlistId}`, {
      channelCount: nextChannels.length,
      enabledCount: nextChannels.filter((c) => c.enabled !== false).length,
      categoryCount: categories.length,
      categoriesJson: JSON.stringify(categories),
      validationSummaryJson: JSON.stringify(validation.summary),
      updatedAtMs: nowMs
    }, { serverTimestampFields: ['updatedAt'] });
    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });

    return jsonResponse({
      ok: true,
      channels: nextChannels,
      categories,
      validation
    }, 200, corsHeaders);
  }

  // /api/playlists/:id/...
  const plMatch = route.match(/^\/api\/playlists\/([a-zA-Z0-9_-]+)(?:\/(.*))?$/);
  if (!plMatch) return null;
  const playlistId = plMatch[1];
  const subPath = plMatch[2] || '';

  // Clone allows cloning either own playlist OR any public published playlist
  if (request.method === 'POST' && subPath === 'clone') {
    if (!isValidDocId(playlistId)) return jsonResponse({ ok: false, error: 'Invalid playlist ID.' }, 400, corsHeaders);
    const srcSnap = await fs.getDocument(`userPlaylists/${playlistId}`);
    if (!srcSnap.exists) return jsonResponse({ ok: false, error: 'Source playlist not found.' }, 404, corsHeaders);
    const src = srcSnap.data() || {};
    const canClone = src.ownerUid === uid || callerIsAdmin || (src.status === 'published' && src.visibility === 'public');
    if (!canClone) return jsonResponse({ ok: false, error: 'Forbidden to clone this playlist.' }, 403, corsHeaders);

    const mine = await fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'userPlaylists' }],
        where: { fieldFilter: { field: { fieldPath: 'ownerUid' }, op: 'EQUAL', value: { stringValue: uid } } },
        limit: ctrlCfg.maxPlaylistsPerUser + 5
      }
    }).catch(() => []);
    if (mine.length >= ctrlCfg.maxPlaylistsPerUser && !callerIsAdmin) {
      return jsonResponse({ ok: false, error: `Playlist limit reached (${ctrlCfg.maxPlaylistsPerUser}).` }, 403, corsHeaders);
    }

    const srcChannels = await loadPlaylistChunks(fs, playlistId);
    const clonedChannels = srcChannels.slice(0, ctrlCfg.maxChannelsPerPlaylist).map((c, idx) => ({
      ...c,
      id: makeStableId('ch'),
      sortOrder: idx
    }));
    const newName = sanitizeText(body.name || `${src.name || 'Playlist'} (Copy)`, 120);
    const categories = deriveCategoriesFromChannels(normalizeCategories(src.categoriesJson), clonedChannels);
    const validation = validatePlaylist({ name: newName }, clonedChannels);
    const newId = makeStableId('pl');
    const nowMs = Date.now();
    const docData = {
      id: newId,
      name: newName,
      description: String(src.description || ''),
      epgUrl: String(src.epgUrl || ''),
      ownerUid: uid,
      ownerEmail: String(decoded.email || '').slice(0, 160),
      ownerName: sanitizeText(decoded.name || (decoded.email ? decoded.email.split('@')[0] : ''), 80),
      visibility: 'private',
      status: 'draft',
      featured: false,
      shareTokenHash: '',
      channelCount: clonedChannels.length,
      enabledCount: clonedChannels.filter((c) => c.enabled !== false).length,
      categoryCount: categories.length,
      categoriesJson: JSON.stringify(categories),
      version: 1,
      hitCount: 0,
      lastServedAtMs: 0,
      validationSummaryJson: JSON.stringify(validation.summary),
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      publishedAtMs: 0
    };
    await fs.setDocument(`userPlaylists/${newId}`, docData, { serverTimestampFields: ['createdAt', 'updatedAt'] });
    if (clonedChannels.length) await savePlaylistChunks(fs, newId, clonedChannels);
    return jsonResponse({
      ok: true,
      playlist: summarizePlaylistDoc({ id: newId, data: () => docData }, true),
      channels: clonedChannels
    }, 201, corsHeaders);
  }

  const owned = await resolveOwnerPlaylist(fs, playlistId, uid, callerIsAdmin);
  if (owned.error) return jsonResponse({ ok: false, error: owned.error }, owned.status, corsHeaders);

  // GET /api/playlists/:id — Load full workspace state
  if (request.method === 'GET' && !subPath) {
    const [channels, versionDocs] = await Promise.all([
      loadPlaylistChunks(fs, playlistId),
      fs.runQuery({
        parentPath: `userPlaylists/${playlistId}`,
        structuredQuery: { from: [{ collectionId: 'versions' }], limit: 25 }
      }).catch(() => [])
    ]);
    const categories = deriveCategoriesFromChannels(normalizeCategories(owned.data.categoriesJson), channels);
    const validation = validatePlaylist({ name: owned.data.name }, channels);
    const versions = versionDocs
      .map((d) => {
        const vd = d.data() || {};
        return {
          version: Number(vd.version || 0),
          name: String(vd.name || ''),
          channelCount: Number(vd.channelCount || 0),
          enabledCount: Number(vd.enabledCount || 0),
          visibility: String(vd.visibility || 'public'),
          note: String(vd.note || ''),
          createdAtMs: Number(vd.createdAtMs || 0),
          createdBy: String(vd.createdBy || '')
        };
      })
      .sort((a, b) => b.version - a.version);

    return jsonResponse(
      {
        ok: true,
        playlist: summarizePlaylistDoc(owned.snap, true),
        channels,
        categories,
        validation,
        versions
      },
      200,
      corsHeaders
    );
  }

  // PATCH /api/playlists/:id — Update playlist metadata / categories / visibility / shareToken
  if (request.method === 'PATCH' && !subPath) {
    const updates = {};
    if (body.name !== undefined) {
      const cleanName = sanitizeText(body.name, 120);
      if (!cleanName) return jsonResponse({ ok: false, error: 'Playlist name cannot be empty.' }, 400, corsHeaders);
      updates.name = cleanName;
    }
    if (body.description !== undefined) updates.description = sanitizeText(body.description, 400);
    if (body.epgUrl !== undefined) {
      const e = String(body.epgUrl || '').trim();
      if (e && !isValidLogoUrl(e)) return jsonResponse({ ok: false, error: 'Invalid EPG XMLTV URL.' }, 400, corsHeaders);
      updates.epgUrl = e.slice(0, 600);
    }
    if (body.visibility !== undefined) {
      if (!['public', 'unlisted', 'private'].includes(body.visibility)) {
        return jsonResponse({ ok: false, error: 'visibility must be public, unlisted, or private.' }, 400, corsHeaders);
      }
      updates.visibility = body.visibility;
    }
    if (body.categories !== undefined) {
      const cats = normalizeCategories(body.categories);
      updates.categoriesJson = JSON.stringify(cats);
      updates.categoryCount = cats.length;
    }

    let issuedShareToken = '';
    const nextVis = updates.visibility || owned.data.visibility || 'private';
    if (body.regenerateToken === true || (nextVis === 'unlisted' && !owned.data.shareTokenHash)) {
      issuedShareToken = generateShareToken();
      updates.shareTokenHash = await sha256Hex(issuedShareToken);
    }
    updates.updatedAtMs = Date.now();
    await fs.updateDocument(`userPlaylists/${playlistId}`, updates, { serverTimestampFields: ['updatedAt'] });
    const freshSnap = await fs.getDocument(`userPlaylists/${playlistId}`);
    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });

    return jsonResponse(
      {
        ok: true,
        playlist: summarizePlaylistDoc(freshSnap, true),
        ...(issuedShareToken ? { shareToken: issuedShareToken } : {})
      },
      200,
      corsHeaders
    );
  }

  // DELETE /api/playlists/:id — Delete playlist & subcollections
  if (request.method === 'DELETE' && !subPath) {
    const [chunkDocs, verDocs] = await Promise.all([
      fs.runQuery({ parentPath: `userPlaylists/${playlistId}`, structuredQuery: { from: [{ collectionId: 'chunks' }], limit: 60 } }).catch(() => []),
      fs.runQuery({ parentPath: `userPlaylists/${playlistId}`, structuredQuery: { from: [{ collectionId: 'versions' }], limit: 60 } }).catch(() => [])
    ]);
    const namesToDelete = [...chunkDocs, ...verDocs].map((d) => d.name).filter(Boolean);
    if (namesToDelete.length) await fs.batchDelete(namesToDelete).catch(() => {});
    await fs.deleteDocument(`userPlaylists/${playlistId}`);
    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });
    return jsonResponse({ ok: true, deletedId: playlistId }, 200, corsHeaders);
  }

  // POST /api/playlists/:id/import — Parse uploaded M3U/rawText/remoteUrl; preview or apply
  if (request.method === 'POST' && subPath === 'import') {
    const mode = ['preview', 'append', 'merge', 'replace'].includes(body.mode) ? body.mode : 'preview';
    let sourceText = typeof body.rawText === 'string' ? body.rawText : '';
    let resolvedUrl = '';
    if (!sourceText.trim() && body.sourceUrl) {
      const fetched = await safeFetchRemotePlaylist(body.sourceUrl, { fetchImpl });
      if (!fetched.ok) {
        return jsonResponse({ ok: false, error: fetched.error }, fetched.status || 400, corsHeaders);
      }
      sourceText = fetched.text;
      resolvedUrl = fetched.url;
    }

    const parsed = parseM3U(sourceText, { maxChannels: ctrlCfg.maxChannelsPerPlaylist });
    if (!parsed.ok && parsed.channels.length === 0) {
      return jsonResponse({ ok: false, error: (parsed.errors[0] && parsed.errors[0].message) || 'No channels parsed.', parsed }, 400, corsHeaders);
    }

    const selectedIds = Array.isArray(body.selectedIds) ? new Set(body.selectedIds.map(String)) : null;
    const incomingChannels = selectedIds
      ? parsed.channels.filter((c) => selectedIds.has(c.id))
      : parsed.channels;

    if (mode === 'preview') {
      return jsonResponse(
        {
          ok: true,
          mode: 'preview',
          sourceUrl: resolvedUrl,
          headerValid: parsed.headerValid,
          headerMeta: parsed.headerMeta,
          channels: incomingChannels,
          categories: parsed.categories,
          errors: parsed.errors,
          warnings: parsed.warnings
        },
        200,
        corsHeaders
      );
    }

    const existingChannels = mode === 'replace' ? [] : await loadPlaylistChunks(fs, playlistId);
    const seenUrls = new Set(existingChannels.map((c) => String(c.streamUrl || '').trim().toLowerCase()));
    let nextChannels = existingChannels.slice();

    for (const ch of incomingChannels) {
      if (nextChannels.length >= ctrlCfg.maxChannelsPerPlaylist) break;
      const key = String(ch.streamUrl || '').trim().toLowerCase();
      if (mode === 'merge' && key && seenUrls.has(key)) continue;
      seenUrls.add(key);
      nextChannels.push(normalizeChannelRecord({ ...ch, id: makeStableId('ch'), sortOrder: nextChannels.length }, nextChannels.length));
    }

    nextChannels = nextChannels.map((c, idx) => ({ ...c, sortOrder: idx }));
    const categories = deriveCategoriesFromChannels(
      mode === 'replace' ? [] : normalizeCategories(owned.data.categoriesJson),
      nextChannels
    );
    const validation = validatePlaylist({ name: owned.data.name }, nextChannels);
    const nextEpg = (!owned.data.epgUrl && parsed.headerMeta && parsed.headerMeta.epgUrl)
      ? parsed.headerMeta.epgUrl
      : String(owned.data.epgUrl || '');

    await savePlaylistChunks(fs, playlistId, nextChannels);
    await fs.updateDocument(`userPlaylists/${playlistId}`, {
      epgUrl: nextEpg,
      channelCount: nextChannels.length,
      enabledCount: nextChannels.filter((c) => c.enabled !== false).length,
      categoryCount: categories.length,
      categoriesJson: JSON.stringify(categories),
      validationSummaryJson: JSON.stringify(validation.summary),
      updatedAtMs: Date.now()
    }, { serverTimestampFields: ['updatedAt'] });
    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });

    return jsonResponse(
      {
        ok: true,
        mode,
        addedCount: nextChannels.length - (mode === 'replace' ? 0 : existingChannels.length),
        channels: nextChannels,
        categories,
        validation
      },
      200,
      corsHeaders
    );
  }

  // POST /api/playlists/:id/channels — Add channel or category/order manipulation
  if (request.method === 'POST' && subPath === 'channels') {
    const action = String(body.action || 'add');
    let channels = await loadPlaylistChunks(fs, playlistId);
    let categories = normalizeCategories(owned.data.categoriesJson);

    if (action === 'add') {
      if (channels.length >= ctrlCfg.maxChannelsPerPlaylist) {
        return jsonResponse({ ok: false, error: `Channel limit reached (${ctrlCfg.maxChannelsPerPlaylist}).` }, 403, corsHeaders);
      }
      const ch = normalizeChannelRecord({ ...body, id: makeStableId('ch'), sortOrder: channels.length }, channels.length);
      if (!isValidStreamUrl(ch.streamUrl)) {
        return jsonResponse({ ok: false, error: 'Valid stream URL (http/https/rtmp/rtsp/udp/rtp) is required.' }, 400, corsHeaders);
      }
      channels.push(ch);
      categories = deriveCategoriesFromChannels(categories, channels);
    } else if (action === 'reorder' && Array.isArray(body.orderedIds)) {
      const byId = new Map(channels.map((c) => [c.id, c]));
      const reordered = [];
      for (const idItem of body.orderedIds) {
        const found = byId.get(String(idItem));
        if (found) {
          reordered.push(found);
          byId.delete(String(idItem));
        }
      }
      for (const leftover of byId.values()) reordered.push(leftover);
      channels = reordered.map((c, idx) => ({ ...c, sortOrder: idx }));
    } else if (action === 'rename_category') {
      const fromName = sanitizeText(body.fromName, 80);
      const toName = sanitizeText(body.toName, 80);
      if (!fromName || !toName) return jsonResponse({ ok: false, error: 'Both fromName and toName are required.' }, 400, corsHeaders);
      channels = channels.map((c) => c.groupTitle.toLowerCase() === fromName.toLowerCase() ? { ...c, groupTitle: toName } : c);
      categories = categories.map((cat) => cat.name.toLowerCase() === fromName.toLowerCase()
        ? { ...cat, name: toName, ...(body.logoUrl !== undefined ? { logoUrl: String(body.logoUrl || '').trim() } : {}) }
        : cat);
      categories = deriveCategoriesFromChannels(categories, channels);
    } else if (action === 'delete_category') {
      const targetName = sanitizeText(body.name, 80);
      if (!targetName) return jsonResponse({ ok: false, error: 'Category name is required.' }, 400, corsHeaders);
      channels = channels.map((c) => c.groupTitle.toLowerCase() === targetName.toLowerCase()
        ? { ...c, groupTitle: 'Uncategorized' }
        : c);
      categories = categories.filter((cat) => cat.name.toLowerCase() !== targetName.toLowerCase());
      categories = deriveCategoriesFromChannels(categories, channels);
    } else {
      return jsonResponse({ ok: false, error: 'Unsupported channels action.' }, 400, corsHeaders);
    }

    const validation = validatePlaylist({ name: owned.data.name }, channels);
    await savePlaylistChunks(fs, playlistId, channels);
    await fs.updateDocument(`userPlaylists/${playlistId}`, {
      channelCount: channels.length,
      enabledCount: channels.filter((c) => c.enabled !== false).length,
      categoryCount: categories.length,
      categoriesJson: JSON.stringify(categories),
      validationSummaryJson: JSON.stringify(validation.summary),
      updatedAtMs: Date.now()
    }, { serverTimestampFields: ['updatedAt'] });
    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });

    return jsonResponse({ ok: true, channels, categories, validation }, 200, corsHeaders);
  }

  // POST /api/playlists/:id/channels/bulk — Bulk enable/disable/move/delete/replace_all
  if (request.method === 'POST' && subPath === 'channels/bulk') {
    const action = String(body.action || '');
    let channels = await loadPlaylistChunks(fs, playlistId);
    const ids = new Set(Array.isArray(body.channelIds) ? body.channelIds.map(String) : []);

    if (action === 'enable' || action === 'disable') {
      const flag = action === 'enable';
      channels = channels.map((c) => (ids.size === 0 || ids.has(c.id)) ? { ...c, enabled: flag } : c);
    } else if (action === 'move_category') {
      const groupTitle = sanitizeText(body.groupTitle || 'Uncategorized', 80) || 'Uncategorized';
      channels = channels.map((c) => ids.has(c.id) ? { ...c, groupTitle } : c);
    } else if (action === 'delete') {
      channels = channels.filter((c) => !ids.has(c.id)).map((c, idx) => ({ ...c, sortOrder: idx }));
    } else if (action === 'replace_all' && Array.isArray(body.channels)) {
      channels = body.channels
        .slice(0, ctrlCfg.maxChannelsPerPlaylist)
        .map((c, idx) => normalizeChannelRecord({ ...c, sortOrder: idx }, idx));
    } else {
      return jsonResponse({ ok: false, error: 'Invalid bulk channel action.' }, 400, corsHeaders);
    }

    const categories = deriveCategoriesFromChannels(normalizeCategories(owned.data.categoriesJson), channels);
    const validation = validatePlaylist({ name: owned.data.name }, channels);
    await savePlaylistChunks(fs, playlistId, channels);
    await fs.updateDocument(`userPlaylists/${playlistId}`, {
      channelCount: channels.length,
      enabledCount: channels.filter((c) => c.enabled !== false).length,
      categoryCount: categories.length,
      categoriesJson: JSON.stringify(categories),
      validationSummaryJson: JSON.stringify(validation.summary),
      updatedAtMs: Date.now()
    }, { serverTimestampFields: ['updatedAt'] });
    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });

    return jsonResponse({ ok: true, channels, categories, validation }, 200, corsHeaders);
  }

  // POST /api/playlists/:id/validate — Validate & persist summary
  if (request.method === 'POST' && subPath === 'validate') {
    const channels = await loadPlaylistChunks(fs, playlistId);
    const validation = validatePlaylist({ name: owned.data.name }, channels);
    await fs.updateDocument(`userPlaylists/${playlistId}`, {
      validationSummaryJson: JSON.stringify(validation.summary),
      updatedAtMs: Date.now()
    }, { serverTimestampFields: ['updatedAt'] }).catch(() => {});
    return jsonResponse({ ok: true, validation }, 200, corsHeaders);
  }

  // POST /api/playlists/:id/publish — Snapshot version, publish live .m3u/.m3u8 URLs, purge cache
  if (request.method === 'POST' && subPath === 'publish') {
    const channels = await loadPlaylistChunks(fs, playlistId);
    const validation = validatePlaylist({ name: owned.data.name }, channels);
    if (!validation.ok) {
      return jsonResponse(
        { ok: false, code: 'VALIDATION_FAILED', error: 'Fix playlist errors before publishing.', validation },
        400,
        corsHeaders
      );
    }
    if (validation.summary.enabledCount === 0) {
      return jsonResponse(
        { ok: false, code: 'NO_ENABLED_CHANNELS', error: 'Enable at least one valid channel before publishing.', validation },
        400,
        corsHeaders
      );
    }

    const nextVersion = Math.max(1, Number(owned.data.version || 0) + (owned.data.publishedAtMs ? 1 : 0));
    const visibility = ['public', 'unlisted', 'private'].includes(body.visibility)
      ? body.visibility
      : (owned.data.visibility || 'public');
    let issuedToken = '';
    let shareTokenHash = String(owned.data.shareTokenHash || '');
    if (visibility === 'unlisted' && (!shareTokenHash || body.regenerateToken === true)) {
      issuedToken = generateShareToken();
      shareTokenHash = await sha256Hex(issuedToken);
    }

    const nowMs = Date.now();
    const note = sanitizeText(body.note || `Published v${nextVersion}`, 160);
    const m3uSnapshot = serializeM3U({ name: owned.data.name, epgUrl: owned.data.epgUrl }, channels, { includeDisabled: false });

    await fs.setDocument(
      `userPlaylists/${playlistId}/versions/v_${nextVersion}`,
      {
        version: nextVersion,
        name: owned.data.name,
        description: owned.data.description || '',
        epgUrl: owned.data.epgUrl || '',
        visibility,
        categoriesJson: owned.data.categoriesJson || '[]',
        channelCount: channels.length,
        enabledCount: validation.summary.enabledCount,
        note,
        m3uSnapshot: m3uSnapshot.slice(0, 750000),
        createdAtMs: nowMs,
        createdBy: String(decoded.email || uid).slice(0, 120)
      },
      { serverTimestampFields: ['createdAt'] }
    );

    const updates = {
      status: 'published',
      visibility,
      shareTokenHash,
      version: nextVersion,
      channelCount: channels.length,
      enabledCount: validation.summary.enabledCount,
      validationSummaryJson: JSON.stringify(validation.summary),
      publishedAtMs: nowMs,
      updatedAtMs: nowMs
    };
    await fs.updateDocument(`userPlaylists/${playlistId}`, updates, { serverTimestampFields: ['updatedAt'] });
    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });

    // Best-effort Telegram Vault event (never blocks user response)
    const tgPromise = dispatchTelegramEvent(fs, env, {
      severity: 'info',
      type: 'playlist_published',
      category: 'playlists',
      title: `Playlist Published: ${owned.data.name}`,
      message: `ID: ${playlistId}\nVisibility: ${visibility}\nChannels: ${validation.summary.enabledCount} active / ${channels.length} total\nVersion: v${nextVersion}`,
      targetUid: uid
    });
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(tgPromise.catch(() => {}));

    const freshSnap = await fs.getDocument(`userPlaylists/${playlistId}`);
    const summary = summarizePlaylistDoc(freshSnap, true);
    if (issuedToken) {
      summary.urls.m3u = `${summary.urls.m3u}?token=${issuedToken}`;
      summary.urls.m3u8 = `${summary.urls.m3u8}?token=${issuedToken}`;
      summary.urls.pagesM3u = `${summary.urls.pagesM3u}?token=${issuedToken}`;
      summary.urls.apiM3u = `${summary.urls.apiM3u}?token=${issuedToken}`;
    }

    return jsonResponse(
      {
        ok: true,
        playlist: summary,
        validation,
        ...(issuedToken ? { shareToken: issuedToken } : {})
      },
      200,
      corsHeaders
    );
  }

  // GET /api/playlists/:id/versions — List published snapshots
  if (request.method === 'GET' && subPath === 'versions') {
    const versionDocs = await fs.runQuery({
      parentPath: `userPlaylists/${playlistId}`,
      structuredQuery: { from: [{ collectionId: 'versions' }], limit: 30 }
    }).catch(() => []);
    const versions = versionDocs
      .map((d) => {
        const vd = d.data() || {};
        return {
          version: Number(vd.version || 0),
          name: String(vd.name || ''),
          visibility: String(vd.visibility || 'public'),
          channelCount: Number(vd.channelCount || 0),
          enabledCount: Number(vd.enabledCount || 0),
          note: String(vd.note || ''),
          createdAtMs: Number(vd.createdAtMs || 0),
          createdBy: String(vd.createdBy || '')
        };
      })
      .sort((a, b) => b.version - a.version);
    return jsonResponse({ ok: true, versions }, 200, corsHeaders);
  }

  // POST /api/playlists/:id/restore/:version — Rollback to stored version snapshot
  const restoreMatch = subPath.match(/^restore\/([0-9]{1,5})$/);
  if (request.method === 'POST' && restoreMatch) {
    const verNum = Number(restoreMatch[1]);
    const verSnap = await fs.getDocument(`userPlaylists/${playlistId}/versions/v_${verNum}`);
    if (!verSnap.exists) {
      return jsonResponse({ ok: false, error: `Version v${verNum} snapshot not found.` }, 404, corsHeaders);
    }
    const vd = verSnap.data() || {};
    const parsed = parseM3U(String(vd.m3uSnapshot || ''), { maxChannels: ctrlCfg.maxChannelsPerPlaylist });
    const restoredChannels = parsed.channels;
    const categories = deriveCategoriesFromChannels(normalizeCategories(vd.categoriesJson), restoredChannels);
    const validation = validatePlaylist({ name: vd.name || owned.data.name }, restoredChannels);
    const nextVersion = Number(owned.data.version || 1) + 1;
    const nowMs = Date.now();

    await savePlaylistChunks(fs, playlistId, restoredChannels);
    await fs.updateDocument(`userPlaylists/${playlistId}`, {
      name: vd.name || owned.data.name,
      description: vd.description || owned.data.description || '',
      epgUrl: vd.epgUrl || '',
      channelCount: restoredChannels.length,
      enabledCount: validation.summary.enabledCount,
      categoryCount: categories.length,
      categoriesJson: JSON.stringify(categories),
      validationSummaryJson: JSON.stringify(validation.summary),
      version: nextVersion,
      updatedAtMs: nowMs
    }, { serverTimestampFields: ['updatedAt'] });
    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });

    if (writeAuditLog) {
      await writeAuditLog(fs, {
        actorUid: uid,
        actorEmail: decoded.email || '',
        action: 'playlist_version_restored',
        targetUid: owned.data.ownerUid,
        detail: `Restored playlist ${playlistId} from v${verNum} into v${nextVersion}`
      }).catch(() => {});
    }

    const freshSnap = await fs.getDocument(`userPlaylists/${playlistId}`);
    return jsonResponse(
      {
        ok: true,
        playlist: summarizePlaylistDoc(freshSnap, true),
        channels: restoredChannels,
        categories,
        validation
      },
      200,
      corsHeaders
    );
  }

  return null;
}

/**
 * IPSTV Admin PlayList Control Center API (`/admin/playlists/*`).
 */
export async function handlePlaylistAdminRoute({
  route,
  request,
  urlObj,
  body = {},
  decoded,
  uid,
  env = {},
  fs,
  ctx = null,
  corsHeaders = {},
  jsonResponse,
  requireRole,
  writeAuditLog
}) {
  if (!route.startsWith('/admin/playlists')) return null;

  // GET /admin/playlists/overview — Platform KPIs, Geo Countries, 24h Traffic, Config & Moderation list
  if (request.method === 'GET' && route === '/admin/playlists/overview') {
    const denied = requireRole('analyst');
    if (denied) return denied;

    const search = sanitizeText((urlObj && urlObj.searchParams.get('search')) || '', 80).toLowerCase();
    const statusFilter = sanitizeText((urlObj && urlObj.searchParams.get('status')) || 'all', 24).toLowerCase();
    const visibilityFilter = sanitizeText((urlObj && urlObj.searchParams.get('visibility')) || 'all', 24).toLowerCase();
    const page = clampInt(urlObj && urlObj.searchParams.get('page'), 1, 1000, 1);
    const limit = clampInt(urlObj && urlObj.searchParams.get('limit'), 5, 100, 20);

    const [ctrlCfg, liveSnap, dailyDocs, userPlDocs] = await Promise.all([
      loadPlaylistControl(fs),
      fs.getDocument('playlistTraffic/live').catch(() => ({ exists: false })),
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'playlistTrafficDaily' }],
          limit: 14
        }
      }).catch(() => []),
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'userPlaylists' }],
          limit: 250
        }
      }).catch(() => [])
    ]);

    const live = liveSnap && liveSnap.exists ? (liveSnap.data() || {}) : {};
    const totalReq = Number(live.totalRequests || 0);
    const countriesMap = (live.countries && typeof live.countries === 'object') ? live.countries : {};
    const countryBreakdown = Object.entries(countriesMap)
      .map(([code, hits]) => {
        const count = Number(hits || 0);
        return {
          code,
          name: COUNTRY_NAMES[code] || code,
          hits: count,
          sharePct: totalReq > 0 ? Math.round((count / totalReq) * 1000) / 10 : 0
        };
      })
      .filter((c) => c.hits > 0)
      .sort((a, b) => b.hits - a.hits);

    const hourlyRaw = { ...createEmptyHourlyMap(), ...(live.hourlyUtc && typeof live.hourlyUtc === 'object' ? live.hourlyUtc : {}) };
    const hourlySeries = [];
    let peakHourUtc = 0;
    let peakHits = -1;
    for (let h = 0; h < 24; h++) {
      const key = `h${String(h).padStart(2, '0')}`;
      const hits = Number(hourlyRaw[key] || 0);
      const bdtHour = (h + 6) % 24;
      if (hits > peakHits) {
        peakHits = hits;
        peakHourUtc = h;
      }
      hourlySeries.push({
        hourUtc: h,
        hourUtcLabel: `${String(h).padStart(2, '0')}:00`,
        hourBdt: bdtHour,
        hourBdtLabel: `${String(bdtHour).padStart(2, '0')}:00`,
        hits
      });
    }

    const dailySeries = dailyDocs
      .map((d) => {
        const row = d.data() || {};
        return {
          date: String(row.date || d.id || ''),
          totalRequests: Number(row.totalRequests || 0),
          platformRequests: Number(row.platformRequests || 0),
          userPlaylistRequests: Number(row.userPlaylistRequests || 0)
        };
      })
      .filter((d) => d.date)
      .sort((a, b) => a.date.localeCompare(b.date));

    const allPlaylists = userPlDocs.map((d) => summarizePlaylistDoc(d, true));
    const filtered = allPlaylists
      .filter((p) => {
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (visibilityFilter !== 'all' && p.visibility !== visibilityFilter) return false;
        if (search) {
          const hay = `${p.name} ${p.id} ${p.ownerEmail} ${p.ownerUid}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.hitCount - a.hitCount) || (b.updatedAtMs - a.updatedAtMs));

    const offset = (page - 1) * limit;
    const pagedPlaylists = filtered.slice(offset, offset + limit);

    return jsonResponse(
      {
        ok: true,
        config: ctrlCfg,
        kpis: {
          totalRequests: totalReq,
          platformRequests: Number(live.platformRequests || 0),
          userPlaylistRequests: Number(live.userPlaylistRequests || 0),
          uniqueCountries: countryBreakdown.length,
          topCountry: countryBreakdown[0] || { code: 'XX', name: 'No traffic yet', hits: 0, sharePct: 0 },
          peakHourUtc: {
            hourUtc: peakHourUtc,
            utcLabel: `${String(peakHourUtc).padStart(2, '0')}:00 UTC`,
            bdtLabel: `${String((peakHourUtc + 6) % 24).padStart(2, '0')}:00 BDT`,
            hits: Math.max(0, peakHits)
          },
          totalPlaylists: allPlaylists.length,
          publishedPlaylists: allPlaylists.filter((p) => p.status === 'published').length,
          totalUserChannels: allPlaylists.reduce((sum, p) => sum + (p.channelCount || 0), 0)
        },
        countries: countryBreakdown,
        hourlySeries,
        dailySeries,
        recentRequests: Array.isArray(live.recent) ? live.recent.slice(0, 30) : [],
        playlists: pagedPlaylists,
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / limit))
        }
      },
      200,
      corsHeaders
    );
  }

  // POST /admin/playlists/config — Update Platform /index.m3u & Studio Quotas
  if (request.method === 'POST' && route === '/admin/playlists/config') {
    const denied = requireRole('admin');
    if (denied) return denied;

    const validated = validatePlaylistControlInput(body);
    if (!validated.ok) {
      return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders);
    }

    await fs.setDocument(
      'systemConfig/playlistControl',
      {
        ...validated.value,
        updatedBy: decoded.email || uid
      },
      { serverTimestampFields: ['updatedAt'] }
    );
    await invalidatePlaylistFeedCaches('', { env, ctx, includePlatform: true });

    if (writeAuditLog) {
      await writeAuditLog(fs, {
        actorUid: uid,
        actorEmail: decoded.email || '',
        action: 'playlist_control_updated',
        detail: `mode=${validated.value.platformFeedMode}, studio=${validated.value.studioEnabled}, ttl=${validated.value.feedCacheTtlSec}s`
      }).catch(() => {});
    }

    return jsonResponse({ ok: true, config: validated.value }, 200, corsHeaders);
  }

  // POST /admin/playlists/moderate — Moderate user playlists or purge caches
  if (request.method === 'POST' && route === '/admin/playlists/moderate') {
    const action = sanitizeText(body.action || '', 40);
    const playlistId = sanitizeText(body.playlistId || '', 80);
    const reason = sanitizeText(body.reason || '', 240);

    if (action === 'purge_platform_cache') {
      const denied = requireRole('moderator');
      if (denied) return denied;
      await invalidatePlaylistFeedCaches('', { env, ctx, includePlatform: true });
      return jsonResponse({ ok: true, action }, 200, corsHeaders);
    }

    if (!isValidDocId(playlistId)) {
      return jsonResponse({ ok: false, error: 'Valid playlistId is required.' }, 400, corsHeaders);
    }

    const snap = await fs.getDocument(`userPlaylists/${playlistId}`);
    if (!snap.exists) {
      return jsonResponse({ ok: false, error: 'Playlist not found.' }, 404, corsHeaders);
    }
    const cur = snap.data() || {};

    if (action === 'purge_cache') {
      const denied = requireRole('moderator');
      if (denied) return denied;
      await invalidatePlaylistFeedCaches(playlistId, { env, ctx });
      return jsonResponse({ ok: true, playlistId, action }, 200, corsHeaders);
    }

    if (action === 'inspect') {
      const denied = requireRole('analyst');
      if (denied) return denied;
      const channels = await loadPlaylistChunks(fs, playlistId);
      const preview = serializeM3U({ name: cur.name, epgUrl: cur.epgUrl }, channels, { includeDisabled: false });
      return jsonResponse(
        {
          ok: true,
          playlist: summarizePlaylistDoc(snap, true),
          channelCount: channels.length,
          m3uPreview: preview.slice(0, 12000)
        },
        200,
        corsHeaders
      );
    }

    const denied = requireRole('admin');
    if (denied) return denied;

    if (action === 'disable') {
      await fs.updateDocument(`userPlaylists/${playlistId}`, {
        status: 'disabled',
        disabledReason: reason || 'Disabled by administrator',
        updatedAtMs: Date.now()
      }, { serverTimestampFields: ['updatedAt'] });
    } else if (action === 'enable') {
      await fs.updateDocument(`userPlaylists/${playlistId}`, {
        status: cur.publishedAtMs ? 'published' : 'draft',
        disabledReason: '',
        updatedAtMs: Date.now()
      }, { serverTimestampFields: ['updatedAt'] });
    } else if (action === 'unpublish') {
      await fs.updateDocument(`userPlaylists/${playlistId}`, {
        status: 'draft',
        updatedAtMs: Date.now()
      }, { serverTimestampFields: ['updatedAt'] });
    } else if (action === 'feature' || action === 'unfeature') {
      await fs.updateDocument(`userPlaylists/${playlistId}`, {
        featured: action === 'feature',
        updatedAtMs: Date.now()
      }, { serverTimestampFields: ['updatedAt'] });
    } else if (action === 'delete') {
      const [chunkDocs, verDocs] = await Promise.all([
        fs.runQuery({ parentPath: `userPlaylists/${playlistId}`, structuredQuery: { from: [{ collectionId: 'chunks' }], limit: 60 } }).catch(() => []),
        fs.runQuery({ parentPath: `userPlaylists/${playlistId}`, structuredQuery: { from: [{ collectionId: 'versions' }], limit: 60 } }).catch(() => [])
      ]);
      const names = [...chunkDocs, ...verDocs].map((d) => d.name).filter(Boolean);
      if (names.length) await fs.batchDelete(names).catch(() => {});
      await fs.deleteDocument(`userPlaylists/${playlistId}`);
    } else {
      return jsonResponse({ ok: false, error: 'Unsupported moderation action.' }, 400, corsHeaders);
    }

    await invalidatePlaylistFeedCaches(playlistId, { env, ctx });
    if (writeAuditLog) {
      await writeAuditLog(fs, {
        actorUid: uid,
        actorEmail: decoded.email || '',
        action: `playlist_admin_${action}`,
        targetUid: cur.ownerUid || '',
        reason,
        detail: `Playlist ${playlistId} (${cur.name || ''})`
      }).catch(() => {});
    }

    return jsonResponse({ ok: true, playlistId, action }, 200, corsHeaders);
  }

  return jsonResponse({ ok: false, error: 'Admin playlist route not found.' }, 404, corsHeaders);
}
