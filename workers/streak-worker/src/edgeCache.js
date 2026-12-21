/**
 * Zero-cost Cloudflare Edge Cache helper (caches.default) for public read routes.
 * Eliminates redundant Firestore reads and Worker CPU without Durable Objects or paid KV.
 * Falls back safely to a no-op when running inside Node.js tests.
 */

const CACHEABLE_PATHS = [
  '/public-config',
  '/config',
  '/web-config',
  '/auth/telegram/config'
];

function getDefaultCache() {
  try {
    if (typeof caches !== 'undefined' && caches && caches.default) {
      return caches.default;
    }
  } catch (_) {}
  return null;
}

export function buildEdgeCacheKey(requestUrl, routePath) {
  const u = new URL(requestUrl);
  // Canonical origin-free key per route so CORS Vary never fragments cache unnecessarily
  return new Request(`${u.origin}${routePath}`, { method: 'GET' });
}

export async function readEdgeCache(requestUrl, routePath) {
  const cache = getDefaultCache();
  if (!cache) return null;
  try {
    const key = buildEdgeCacheKey(requestUrl, routePath);
    const match = await cache.match(key);
    return match || null;
  } catch (_) {
    return null;
  }
}

export async function writeEdgeCache(requestUrl, routePath, payload, ttlSeconds, ctx) {
  const cache = getDefaultCache();
  if (!cache) return false;
  try {
    const key = buildEdgeCacheKey(requestUrl, routePath);
    const res = new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${ttlSeconds}, s-maxage=${ttlSeconds}, stale-while-revalidate=${Math.min(600, ttlSeconds * 2)}`,
        'X-Content-Type-Options': 'nosniff',
        'X-Edge-Cache': 'MISS'
      }
    });
    const putPromise = cache.put(key, res);
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
    return true;
  } catch (_) {
    return false;
  }
}

export function applyCorsToCachedResponse(cachedRes, corsHeaders) {
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('X-Edge-Cache', 'HIT');
  const cc = cachedRes.headers.get('Cache-Control');
  if (cc) headers.set('Cache-Control', cc);
  return new Response(cachedRes.body, {
    status: 200,
    headers
  });
}

export async function purgePublicEdgeCache(originUrl, extraRoutes = []) {
  const cache = getDefaultCache();
  if (!cache) return 0;
  let origin;
  try {
    origin = new URL(originUrl || 'https://ipxtv.xup.workers.dev').origin;
  } catch (_) {
    origin = 'https://ipxtv.xup.workers.dev';
  }
  const routes = Array.from(new Set([...CACHEABLE_PATHS, ...extraRoutes]));
  let purged = 0;
  await Promise.all(
    routes.map(async (routePath) => {
      try {
        const ok = await cache.delete(new Request(`${origin}${routePath}`, { method: 'GET' }));
        if (ok) purged += 1;
      } catch (_) {}
    })
  );
  return purged;
}
