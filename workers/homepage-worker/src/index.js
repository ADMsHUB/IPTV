const DEFAULT_ADMIN_URL = 'https://ipstv.xup.workers.dev';
const DEFAULT_API_URL = 'https://ipxtv.xup.workers.dev';
const DEFAULT_PROJECT_ID = 'gen-lang-client-0569752142';

function applyPublicHeaders(headers, pathname) {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (pathname === '/firebase-config.json' || pathname === '/sw.js') {
    headers.set('Cache-Control', 'no-store, max-age=0');
  }
  if (String(pathname || '').toLowerCase().startsWith('/tg')) {
    headers.set(
      'Content-Security-Policy',
      "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://t.me;"
    );
  }
}

export async function handleHomepageRequest(request, env = {}) {
  const url = new URL(request.url);
  const path = url.pathname || '/';
  const lower = path.toLowerCase();
  const adminUrl = String(env.ADMIN_PORTAL_URL || DEFAULT_ADMIN_URL).replace(/\/+$/, '');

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
    const reqOrigin = request.headers.get('origin') || '';
    const healthHeaders = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Methods': 'GET,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };
    if (
      reqOrigin === adminUrl ||
      reqOrigin === 'https://ipstv.xup.workers.dev' ||
      reqOrigin === 'https://axtv.pages.dev' ||
      /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.asia-southeast1\.run\.app$/i.test(reqOrigin)
    ) {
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

  if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    return new Response('Static assets binding not configured.', { status: 503 });
  }

  const assetRes = await env.ASSETS.fetch(request);
  const headers = new Headers(assetRes.headers);
  applyPublicHeaders(headers, path);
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
