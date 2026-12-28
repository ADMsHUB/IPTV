import { handleLiveSvgRoute } from './liveSvg.js';
import { buildDefaultPlaylistResponse, isCloudflare1042Response } from './defaultPlaylist.js';

const DEFAULT_ADMIN_URL = 'https://ipstv.xup.workers.dev';
const DEFAULT_API_URL = 'https://ipxtv.xup.workers.dev';
const DEFAULT_PROJECT_ID = 'gen-lang-client-0569752142';

const ADMIN_CORS_PATHS = new Set([
  '/',
  '/index.html',
  '/portal.js',
  '/portal.css',
  '/web/',
  '/web/index.html',
  '/app.js',
  '/status/',
  '/status/index.html'
]);

function isAllowedAdminCorsOrigin(origin, adminUrl) {
  if (!origin) return false;
  return (
    origin === adminUrl ||
    origin === DEFAULT_ADMIN_URL ||
    origin === 'https://axtv.pages.dev' ||
    /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.asia-southeast1\.run\.app$/i.test(origin)
  );
}

function shouldAllowAdminCors(lowerPath) {
  return (
    lowerPath.startsWith('/data/') && lowerPath.endsWith('.json')
  ) || ADMIN_CORS_PATHS.has(lowerPath);
}

function mergeVaryHeader(headers, token) {
  const existing = String(headers.get('Vary') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!existing.some((v) => v.toLowerCase() === token.toLowerCase())) {
    existing.push(token);
  }
  headers.set('Vary', existing.join(', '));
}

function applyPublicHeaders(headers, pathname) {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  mergeVaryHeader(headers, 'Accept-Encoding');
  if (
    pathname === '/firebase-config.json' ||
    pathname === '/sw.js' ||
    lowerAccountPath(pathname)
  ) {
    headers.set('Cache-Control', 'no-store, max-age=0');
  }
  if (String(pathname || '').toLowerCase().startsWith('/tg')) {
    headers.set(
      'Content-Security-Policy',
      "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://t.me;"
    );
  }
}

function lowerAccountPath(pathname) {
  const lp = String(pathname || '').toLowerCase().replace(/\/+$/, '');
  return (
    lp === '/account' ||
    lp === '/account.html' ||
    lp === '/web/account' ||
    lp === '/web/account.html' ||
    lp === '/tg/account' ||
    lp === '/tg/account.html'
  );
}

async function serveUnifiedAccountPage(request, url, env, lower) {
  if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    return new Response('Static assets binding not configured.', { status: 503 });
  }
  const assetUrl = new URL('/account.html', url.origin);
  const assetRes = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));
  if (!assetRes.ok) return assetRes;
  let html = await assetRes.text();
  // Rewrite relative asset/auth references to root-relative so /WEB/account and /TG/account load cleanly
  html = html
    .replace(/href="\.\/account\.css/g, 'href="/account.css')
    .replace(/src="\.\/account\.js/g, 'src="/account.js')
    .replace(/href="\.\/auth\.html/g, 'href="/auth.html');
  const headers = new Headers(assetRes.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store, max-age=0');
  applyPublicHeaders(headers, lower.startsWith('/tg/') ? '/tg/account' : '/account');
  return new Response(html, { status: 200, headers });
}

export async function handleHomepageRequest(request, env = {}, options = {}) {
  const url = new URL(request.url);
  const path = url.pathname || '/';
  const lower = path.toLowerCase();
  const adminUrl = String(env.ADMIN_PORTAL_URL || DEFAULT_ADMIN_URL).replace(/\/+$/, '');
  const apiUrl = String(env.STREAK_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');
  const reqOrigin = request.headers.get('origin') || '';
  const fetchImpl = options.fetchImpl || options.fetchFn || fetch;

  // Proxy ADMxTV public & user-published M3U/M3U8 feeds (/index.m3u, /iptv/index.m3u*, /p/:id/*)
  if (
    lower === '/index.m3u' ||
    lower === '/iptv/index.m3u' ||
    lower === '/iptv/index.m3u8' ||
    /^\/p\/[a-z0-9_-]+\/(index\.m3u8?|meta)$/i.test(lower)
  ) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS',
          'Access-Control-Allow-Headers': 'Authorization,Content-Type',
          'Cache-Control': 'no-store'
        }
      });
    }
    const isPlatformFeed = lower === '/index.m3u' || lower === '/iptv/index.m3u' || lower === '/iptv/index.m3u8';
    const isM3u8 = lower.endsWith('.m3u8');
    const targetUrl = `${apiUrl}${path}${url.search}`;
    const fwdHeaders = new Headers();
    const auth = request.headers.get('Authorization');
    if (auth) fwdHeaders.set('Authorization', auth);
    const accept = request.headers.get('Accept');
    if (accept) fwdHeaders.set('Accept', accept);
    const ua = request.headers.get('User-Agent');
    if (ua) fwdHeaders.set('User-Agent', ua);
    const viewerCountry = String((request.cf && request.cf.country) || request.headers.get('CF-IPCountry') || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(viewerCountry)) fwdHeaders.set('X-Viewer-Country', viewerCountry);
    fwdHeaders.set('X-Forwarded-Host', url.hostname);

    const hasServiceBinding = Boolean(env.API_WORKER && typeof env.API_WORKER.fetch === 'function');
    let upstream = null;
    let sourceTag = hasServiceBinding ? 'service-binding' : 'http-proxy';

    try {
      if (hasServiceBinding) {
        upstream = await env.API_WORKER.fetch(new Request(targetUrl, { method: request.method, headers: fwdHeaders }));
      } else {
        upstream = await fetchImpl(targetUrl, { method: request.method, headers: fwdHeaders });
      }
    } catch (_) {
      upstream = null;
    }

    const is1042 = await isCloudflare1042Response(upstream);
    if ((!upstream || is1042) && isPlatformFeed) {
      return buildDefaultPlaylistResponse({
        request,
        isM3u8,
        fetchImpl,
        sourceTag: is1042 ? 'default-fallback-1042' : 'default-fallback-err',
        proxiedBy: 'axtv-worker'
      });
    }
    if (!upstream) {
      return new Response('#EXTM3U\n# Upstream playlist service temporarily unavailable.\n', {
        status: 502,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store'
        }
      });
    }

    const outHeaders = new Headers(upstream.headers);
    outHeaders.set('X-Content-Type-Options', 'nosniff');
    outHeaders.set('X-Proxied-By', 'axtv-worker');
    outHeaders.set('X-Playlist-Source', sourceTag);
    return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
  }

  if (lower.startsWith('/live/')) {
    const svgRes = await handleLiveSvgRoute(path, request, env, options);
    if (svgRes) return svgRes;
  }

  // Unified Account & Security page under /WEB/account, /TG/account, and /account
  if (lowerAccountPath(lower)) {
    return serveUnifiedAccountPage(request, url, env, lower);
  }

  // /Status/Log/ has been fully migrated into IPSTV CORE (ipstv.xup.workers.dev)
  if (lower === '/status/log' || lower.startsWith('/status/log/')) {
    return new Response('', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }

  // Redirect legacy /AB admin paths cleanly to the dedicated Admin Portal
  if (lower === '/ab' || lower.startsWith('/ab/')) {
    return new Response(null, {
      status: 301,
      headers: {
        Location: `${adminUrl}/`,
        'Cache-Control': 'public, max-age=300',
        'X-Robots-Tag': 'noindex, nofollow'
      }
    });
  }

  // Runtime Firebase Web Config when FIREBASE_WEB_API_KEY is configured in Worker env/secrets
  if (path === '/firebase-config.json') {
    const apiKey = String(env.FIREBASE_WEB_API_KEY || '').trim();
    if (/^AIza[0-9A-Za-z_-]{20,}$/.test(apiKey)) {
      const projectId = String(env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID).trim();
      const body = {
        apiKey,
        authDomain: String(env.FIREBASE_AUTH_DOMAIN || 'livefyiptv.firebaseapp.com').trim(),
        projectId,
        storageBucket: String(env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`).trim(),
        messagingSenderId: String(env.FIREBASE_MESSAGING_SENDER_ID || '393236362373').trim(),
        appId: String(env.FIREBASE_APP_ID || '1:393236362373:web:bd930b5b9c1ff63bf725ec').trim(),
        streakApiUrl: String(env.STREAK_API_URL || DEFAULT_API_URL).trim(),
        adminPortalUrl: adminUrl
      };
      return new Response(JSON.stringify(body, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store, max-age=0',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin'
        }
      });
    }
  }

  // Lightweight edge health check (CORS-enabled for IPSTV Core live probe)
  if (path === '/__edge-health') {
    const healthHeaders = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Methods': 'GET,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };
    if (isAllowedAdminCorsOrigin(reqOrigin, adminUrl)) {
      healthHeaders['Access-Control-Allow-Origin'] = reqOrigin;
      healthHeaders['Vary'] = 'Origin';
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: healthHeaders });
    }
    return new Response(
      JSON.stringify({
        ok: true,
        worker: 'axtv',
        apiOrigin: String(env.STREAK_API_URL || DEFAULT_API_URL),
        adminOrigin: adminUrl
      }),
      { status: 200, headers: healthHeaders }
    );
  }

  // CORS preflight for telemetry JSON & SHA-256 site watch files requested by IPSTV Core
  if (request.method === 'OPTIONS' && shouldAllowAdminCors(lower) && isAllowedAdminCorsOrigin(reqOrigin, adminUrl)) {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': reqOrigin,
        'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Vary': 'Origin',
        'Cache-Control': 'no-store'
      }
    });
  }

  if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    return new Response('Static assets binding not configured.', { status: 503 });
  }

  const assetRes = await env.ASSETS.fetch(request);
  const headers = new Headers(assetRes.headers);
  applyPublicHeaders(headers, path);
  if (shouldAllowAdminCors(lower) && isAllowedAdminCorsOrigin(reqOrigin, adminUrl)) {
    headers.set('Access-Control-Allow-Origin', reqOrigin);
    mergeVaryHeader(headers, 'Origin');
    if (lower.startsWith('/data/')) {
      headers.set('Cache-Control', 'no-cache');
    }
  }
  return new Response(assetRes.body, {
    status: assetRes.status,
    statusText: assetRes.statusText,
    headers
  });
}

export default {
  fetch(request, env) {
    return handleHomepageRequest(request, env);
  }
};
