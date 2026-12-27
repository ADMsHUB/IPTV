/**
 * Hybrid Multi-Tier Cache for ADMxTV (ipxtv Worker):
 * Tier 1: In-isolate RAM Map (bounded LRU/TTL, microsecond hits)
 * Tier 2: Optional Upstash Redis REST API (via UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN secrets)
 * Tier 3: Cloudflare Edge Cache (caches.default via edgeCache.js)
 *
 * Always degrades gracefully to Edge/Firestore on Redis timeout or missing credentials.
 */
import {
  readEdgeCache,
  writeEdgeCache,
  purgePublicEdgeCache
} from './edgeCache.js';

const RAM_CACHE_MAX_ENTRIES = 128;
const REDIS_TIMEOUT_MS = 1200;
const ramStore = new Map();

export function isRedisConfigured(env) {
  const url = String((env && env.UPSTASH_REDIS_REST_URL) || '').trim();
  const token = String((env && env.UPSTASH_REDIS_REST_TOKEN) || '').trim();
  return /^https:\/\/[a-z0-9.-]+/i.test(url) && token.length >= 10;
}

function cachePrefix(env) {
  const pid = String((env && env.FIREBASE_PROJECT_ID) || 'admxtv').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return `admxtv:v1:${pid || 'default'}:`;
}

export function buildHybridKey(routeOrKey, env) {
  const clean = String(routeOrKey || '').trim().replace(/^\/+/, '');
  return `${cachePrefix(env)}${clean}`;
}

export function clearRamCacheForTests() {
  ramStore.clear();
}

function ramGet(fullKey, nowMs = Date.now()) {
  const entry = ramStore.get(fullKey);
  if (!entry) return null;
  if (entry.expiresAtMs <= nowMs) {
    ramStore.delete(fullKey);
    return null;
  }
  // Touch entry for simple LRU ordering
  ramStore.delete(fullKey);
  ramStore.set(fullKey, entry);
  return entry.value;
}

function ramSet(fullKey, value, ttlSeconds, nowMs = Date.now()) {
  const ttlMs = Math.max(1000, Math.floor(Number(ttlSeconds) || 60) * 1000);
  if (ramStore.has(fullKey)) ramStore.delete(fullKey);
  while (ramStore.size >= RAM_CACHE_MAX_ENTRIES) {
    const oldest = ramStore.keys().next().value;
    if (oldest === undefined) break;
    ramStore.delete(oldest);
  }
  ramStore.set(fullKey, { value, expiresAtMs: nowMs + ttlMs });
}

function ramDelete(fullKey) {
  ramStore.delete(fullKey);
}

async function redisCommand(env, args, fetchImpl = fetch) {
  if (!isRedisConfigured(env)) return { ok: false, skipped: true };
  const baseUrl = String(env.UPSTASH_REDIS_REST_URL).trim().replace(/\/+$/, '');
  const token = String(env.UPSTASH_REDIS_REST_TOKEN).trim();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REDIS_TIMEOUT_MS);
  try {
    const res = await fetchImpl(baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args),
      signal: ctrl.signal
    });
    if (!res.ok) return { ok: false, status: res.status };
    const data = await res.json();
    return { ok: true, result: data?.result ?? null };
  } catch (_) {
    return { ok: false, error: 'timeout_or_network' };
  } finally {
    clearTimeout(timer);
  }
}

export async function readHybridCache(key, {
  requestUrl = '',
  edgeRoute = '',
  ttlSeconds = 60,
  env = {},
  fetchImpl = fetch
} = {}) {
  const fullKey = buildHybridKey(key, env);

  // Tier 1: Isolate RAM
  const inRam = ramGet(fullKey);
  if (inRam !== null) {
    return { hit: true, tier: 'ram', value: inRam, cachedResponse: null };
  }

  // Tier 2: Optional Upstash Redis REST
  if (isRedisConfigured(env)) {
    const r = await redisCommand(env, ['GET', fullKey], fetchImpl);
    if (r.ok && typeof r.result === 'string' && r.result.length) {
      try {
        const parsed = JSON.parse(r.result);
        ramSet(fullKey, parsed, Math.min(60, ttlSeconds));
        return { hit: true, tier: 'redis', value: parsed, cachedResponse: null };
      } catch (_) {}
    }
  }

  // Tier 3: Cloudflare Edge Cache
  if (requestUrl && edgeRoute) {
    const edgeMatch = await readEdgeCache(requestUrl, edgeRoute);
    if (edgeMatch) {
      return { hit: true, tier: 'edge', value: null, cachedResponse: edgeMatch };
    }
  }

  return { hit: false, tier: 'miss', value: null, cachedResponse: null };
}

export async function writeHybridCache(key, value, {
  ttlSeconds = 60,
  requestUrl = '',
  edgeRoute = '',
  env = {},
  ctx = null,
  fetchImpl = fetch
} = {}) {
  const fullKey = buildHybridKey(key, env);
  const ttl = Math.max(5, Math.floor(Number(ttlSeconds) || 60));
  ramSet(fullKey, value, ttl);

  const tasks = [];
  if (isRedisConfigured(env)) {
    const serialized = JSON.stringify(value);
    tasks.push(redisCommand(env, ['SET', fullKey, serialized, 'EX', String(ttl)], fetchImpl).catch(() => {}));
  }
  if (requestUrl && edgeRoute) {
    tasks.push(writeEdgeCache(requestUrl, edgeRoute, value, ttl, ctx).catch(() => {}));
  }

  const combined = Promise.all(tasks);
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(combined);
  } else {
    await combined;
  }
}

export async function invalidateHybridCache(keys = [], {
  originUrl = '',
  extraEdgeRoutes = [],
  env = {},
  ctx = null,
  fetchImpl = fetch
} = {}) {
  const fullKeys = (Array.isArray(keys) ? keys : [keys])
    .filter(Boolean)
    .map((k) => buildHybridKey(k, env));

  for (const fk of fullKeys) ramDelete(fk);

  const tasks = [purgePublicEdgeCache(originUrl, extraEdgeRoutes).catch(() => 0)];
  if (fullKeys.length && isRedisConfigured(env)) {
    tasks.push(redisCommand(env, ['DEL', ...fullKeys], fetchImpl).catch(() => {}));
  }
  const combined = Promise.all(tasks);
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(combined);
  } else {
    await combined;
  }
}
