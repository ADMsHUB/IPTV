const DEFAULT_PROJECT_ID = 'gen-lang-client-0569752142';
const DEFAULT_API_URL = 'https://ipxtv.xup.workers.dev';
const DEFAULT_PUBLIC_PORTAL_URL = 'https://axtv.xup.workers.dev';
const DEFAULT_HEALTH_ALLOWED_ORIGINS = [
  'https://ipstv.xup.workers.dev',
  'https://axtv.xup.workers.dev',
  'https://axtv.pages.dev',
  'https://admshub.github.io',
  'https://livefyiptv.web.app',
  'https://livefyiptv.firebaseapp.com',
  'https://appassets.androidplatform.net'
];

function isAllowedHealthCorsOrigin(origin, publicPortalUrl) {
  const o = String(origin || '').trim();
  if (!o) return false;
  if (publicPortalUrl && o === publicPortalUrl) return true;
  if (DEFAULT_HEALTH_ALLOWED_ORIGINS.includes(o)) return true;
  return (
    /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.asia-southeast1\.run\.app$/i.test(o) ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(o)
  );
}

let accessCertCache = {
  teamDomain: '',
  keysByKid: new Map(),
  expiresAtMs: 0
};

function applyAdminSecurityHeaders(headers, { includeVaryEncoding = false } = {}) {
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'; object-src 'none'");
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  headers.set('Cache-Control', 'no-store, max-age=0');
  if (includeVaryEncoding) {
    const existing = String(headers.get('Vary') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!existing.some((v) => v.toLowerCase() === 'accept-encoding')) {
      existing.push('Accept-Encoding');
    }
    headers.set('Vary', existing.join(', '));
  }
}

function base64UrlToUint8Array(input) {
  const str = String(input || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const binary = atob(str + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function decodeJwtSegment(segment) {
  return JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(segment)));
}

function normalizeTeamDomain(raw) {
  const cleaned = String(raw || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (!/^[a-z0-9.-]+\.cloudflareaccess\.com$/.test(cleaned)) return '';
  return cleaned;
}

async function fetchAccessJwks(teamDomain, forceRefresh = false) {
  const nowMs = Date.now();
  if (
    !forceRefresh &&
    accessCertCache.teamDomain === teamDomain &&
    accessCertCache.keysByKid.size > 0 &&
    nowMs < accessCertCache.expiresAtMs
  ) {
    return accessCertCache.keysByKid;
  }
  const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs HTTP ${res.status}`);
  const data = await res.json();
  const map = new Map();
  if (data && Array.isArray(data.keys)) {
    for (const k of data.keys) {
      if (k && k.kid && k.kty === 'RSA') map.set(k.kid, k);
    }
  }
  accessCertCache = { teamDomain, keysByKid: map, expiresAtMs: nowMs + 3600 * 1000 };
  return map;
}

export async function verifyCloudflareAccessJwt(token, teamDomain, expectedAud, nowMs = Date.now()) {
  if (!token || !teamDomain || !expectedAud) return false;
  const parts = String(token).split('.');
  if (parts.length !== 3) return false;

  let header;
  let payload;
  try {
    header = decodeJwtSegment(parts[0]);
    payload = decodeJwtSegment(parts[1]);
  } catch (_) {
    return false;
  }

  if (!header || header.alg !== 'RS256' || !header.kid) return false;
  const nowSec = Math.floor(nowMs / 1000);
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!auds.includes(expectedAud)) return false;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 5) return false;

  try {
    let keys = await fetchAccessJwks(teamDomain, false);
    let jwk = keys.get(header.kid);
    if (!jwk) {
      keys = await fetchAccessJwks(teamDomain, true);
      jwk = keys.get(header.kid);
    }
    if (!jwk) return false;

    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    return await crypto.subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      key,
      base64UrlToUint8Array(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
  } catch (_) {
    return false;
  }
}

export async function handleAdminRequest(request, env = {}) {
  const url = new URL(request.url);
  const path = url.pathname || '/';
  const lower = path.toLowerCase();

  // Always serve robots.txt disallowing indexing
  if (path === '/robots.txt') {
    const headers = new Headers({ 'Content-Type': 'text/plain; charset=utf-8' });
    applyAdminSecurityHeaders(headers);
    return new Response('User-agent: *\nDisallow: /\n', { status: 200, headers });
  }

  // Optional Cloudflare Access Zero Trust gate (activates only when both vars are set)
  const teamDomain = normalizeTeamDomain(env.ACCESS_TEAM_DOMAIN);
  const accessAud = String(env.ACCESS_AUD || '').trim();
  if (teamDomain && accessAud) {
    const jwt = request.headers.get('cf-access-jwt-assertion') || '';
    const accessOk = await verifyCloudflareAccessJwt(jwt, teamDomain, accessAud);
    if (!accessOk) {
      const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
      applyAdminSecurityHeaders(headers);
      return new Response(
        JSON.stringify({ ok: false, error: 'Cloudflare Access Zero Trust verification required.' }),
        { status: 403, headers }
      );
    }
  }

  // Normalize /AB -> /
  if (lower === '/ab' || lower.startsWith('/ab/')) {
    const headers = new Headers({ Location: '/' });
    applyAdminSecurityHeaders(headers);
    return new Response(null, { status: 301, headers });
  }

  // Serve dynamic /firebase-config.json when FIREBASE_WEB_API_KEY is configured in Worker env/secrets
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
        adminPortalUrl: 'https://ipstv.xup.workers.dev'
      };
      const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
      applyAdminSecurityHeaders(headers);
      return new Response(JSON.stringify(body, null, 2), { status: 200, headers });
    }
  }

  if (path === '/__edge-health') {
    const publicPortalUrl = String(env.PUBLIC_PORTAL_URL || DEFAULT_PUBLIC_PORTAL_URL).trim().replace(/\/+$/, '');
    const reqOrigin = request.headers.get('origin') || '';
    const headers = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Methods': 'GET,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    if (isAllowedHealthCorsOrigin(reqOrigin, publicPortalUrl)) {
      headers.set('Access-Control-Allow-Origin', reqOrigin);
      headers.set('Vary', 'Origin');
    }
    applyAdminSecurityHeaders(headers);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    return new Response(
      JSON.stringify({
        ok: true,
        worker: 'ipstv',
        role: 'admin-portal',
        apiOrigin: String(env.STREAK_API_URL || DEFAULT_API_URL),
        zeroTrustEnabled: Boolean(teamDomain && accessAud)
      }),
      { status: 200, headers }
    );
  }

  if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    const headers = new Headers({ 'Content-Type': 'text/plain; charset=utf-8' });
    applyAdminSecurityHeaders(headers);
    return new Response('Admin static assets binding not configured.', { status: 503, headers });
  }

  const assetRes = await env.ASSETS.fetch(request);
  const headers = new Headers(assetRes.headers);
  applyAdminSecurityHeaders(headers, { includeVaryEncoding: true });
  return new Response(assetRes.body, {
    status: assetRes.status,
    statusText: assetRes.statusText,
    headers
  });
}

export default {
  fetch(request, env) {
    return handleAdminRequest(request, env);
  }
};
