/**
 * Dedicated Cloudflare Pages Advanced Mode router for axtv.pages.dev.
 * Only dynamic routes listed in _routes.json invoke this Worker; all static
 * HTML/CSS/JS/media assets are served directly from Cloudflare Pages CDN.
 */
const DEFAULT_ADMIN_URL = 'https://ipstv.xup.workers.dev';
const DEFAULT_API_URL = 'https://ipxtv.xup.workers.dev';
const DEFAULT_HOMEPAGE_WORKER_URL = 'https://axtv.xup.workers.dev';
const DEFAULT_PROJECT_ID = 'gen-lang-client-0569752142';

function applyPublicHeaders(headers, pathname) {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const existingVary = String(headers.get('Vary') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!existingVary.some((v) => v.toLowerCase() === 'accept-encoding')) {
    existingVary.push('Accept-Encoding');
  }
  headers.set('Vary', existingVary.join(', '));
  if (
    pathname === '/firebase-config.json' ||
    pathname === '/sw.js' ||
    pathname === '/build-info.json' ||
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

async function serveUnifiedAccountPage(url, env, lower) {
  if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    return new Response('Pages ASSETS binding unavailable.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
  const assetUrl = new URL('/account.html', url.origin);
  const assetRes = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));
  if (!assetRes.ok) return assetRes;
  let html = await assetRes.text();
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

const DEFAULT_UPSTREAM_FEEDS = [
  {
    label: 'sports',
    groupFallback: 'Live Sports',
    url: 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u'
  },
  {
    label: 'main',
    groupFallback: 'Live TV',
    url: 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u'
  },
  {
    label: 'movies',
    groupFallback: 'Movies & VOD',
    url: 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u'
  }
];

async function isCloudflare1042Response(res) {
  if (!res) return true;
  if (res.status === 404 || res.status === 522 || res.status === 502 || res.status === 503 || res.status === 530) {
    try {
      const sample = await res.clone().text();
      if (/error code:\s*1042\b/i.test(sample)) return true;
    } catch (_) {}
  }
  return false;
}

async function buildPagesDefaultPlaylist(request, isM3u8, fetchImpl, sourceTag) {
  const filename = isM3u8 ? 'index.m3u8' : 'index.m3u';
  const contentType = isM3u8
    ? 'application/vnd.apple.mpegurl; charset=utf-8'
    : 'audio/x-mpegurl; charset=utf-8';
  const fetched = await Promise.all(
    DEFAULT_UPSTREAM_FEEDS.map(async (src) => {
      try {
        const res = await fetchImpl(src.url, {
          method: 'GET',
          headers: { Accept: 'text/plain,audio/x-mpegurl,*/*', 'User-Agent': 'ADMxTV-PagesEdge/1.0' }
        });
        return { src, text: res && res.ok ? await res.text() : '' };
      } catch (_) {
        return { src, text: '' };
      }
    })
  );
  const out = ['#EXTM3U x-tvg-url="" # ADMxTV Official Default Playlist'];
  const seen = new Set();
  const active = [];
  let count = 0;
  for (const { src, text } of fetched) {
    if (!text) continue;
    const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    let pending = null;
    let addedHere = 0;
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('#EXTINF:')) {
        pending = line;
        continue;
      }
      if (line.startsWith('#')) continue;
      if (!/^(https?|rtmp|rtsp):\/\//i.test(line) || /\s/.test(line)) {
        pending = null;
        continue;
      }
      const key = line.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        const ext = pending || `#EXTINF:-1 group-title="${src.groupFallback}",Live Stream`;
        out.push(ext);
        out.push(line);
        count++;
        addedHere++;
      }
      pending = null;
      if (count >= 2500) break;
    }
    if (addedHere > 0) active.push(src.label);
    if (count >= 2500) break;
  }
  const headers = new Headers({
    'Content-Type': contentType,
    'Content-Disposition': `inline; filename="${filename}"`,
    'Cache-Control': count > 0 ? 'public, max-age=180, s-maxage=180' : 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'X-Proxied-By': 'axtv-pages',
    'X-Playlist-Source': sourceTag,
    'X-Channel-Count': String(count),
    'X-Active-Sources': active.join(',') || 'none'
  });
  const isHead = request && String(request.method || '').toUpperCase() === 'HEAD';
  return new Response(isHead ? null : out.join('\n') + '\n', { status: 200, headers });
}

export async function handlePagesRequest(request, env = {}, fetchImpl = fetch) {
  const url = new URL(request.url);
  const path = url.pathname || '/';
  const lower = path.toLowerCase();
  const adminUrl = String(env.ADMIN_PORTAL_URL || DEFAULT_ADMIN_URL).replace(/\/+$/, '');
  const apiUrl = String(env.STREAK_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');
  const homepageWorkerUrl = String(env.HOMEPAGE_WORKER_URL || DEFAULT_HOMEPAGE_WORKER_URL).replace(/\/+$/, '');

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
    const sourceTag = hasServiceBinding ? 'service-binding' : 'http-proxy';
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
      return buildPagesDefaultPlaylist(request, isM3u8, fetchImpl, is1042 ? 'default-fallback-1042' : 'default-fallback-err');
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
    outHeaders.set('X-Proxied-By', 'axtv-pages');
    outHeaders.set('X-Playlist-Source', sourceTag);
    return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
  }

  // Health check endpoint for CI & IPSTV CORE live monitoring
  if (path === '/__edge-health') {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET,OPTIONS',
          'Cache-Control': 'no-store'
        }
      });
    }
    return new Response(
      JSON.stringify({
        ok: true,
        site: 'axtv.pages.dev',
        platform: 'cloudflare-pages',
        service: 'pages-site',
        timestamp: new Date().toISOString()
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store, max-age=0',
          'Access-Control-Allow-Origin': '*',
          'X-Content-Type-Options': 'nosniff'
        }
      }
    );
  }

  // Legacy /Status/Log/ migrated to IPSTV CORE Admin Portal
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

  // Redirect legacy /AB paths to IPSTV CORE Admin Portal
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

  // Runtime Firebase Web Config when FIREBASE_WEB_API_KEY is bound in Pages env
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

  // Proxy live SVG telemetry badges from primary homepage Worker
  if (lower.startsWith('/live/')) {
    const targetUrl = `${homepageWorkerUrl}${path}${url.search}`;
    const upstream = await fetchImpl(targetUrl, {
      method: request.method,
      headers: {
        Accept: request.headers.get('Accept') || 'image/svg+xml,*/*'
      }
    });
    const headers = new Headers(upstream.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(upstream.body, {
      status: upstream.status,
      headers
    });
  }

  // Unified Account & Security page under /WEB/account, /TG/account, and /account
  if (lowerAccountPath(lower)) {
    return serveUnifiedAccountPage(url, env, lower);
  }

  // Default: serve static asset from Cloudflare Pages CDN
  if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    return new Response('Pages ASSETS binding unavailable.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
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
    return handlePagesRequest(request, env);
  }
};
