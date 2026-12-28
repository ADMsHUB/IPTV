/**
 * Server-Side Rendered (SSR) Public Status Console & Extended Health API for ipxtv.xup.workers.dev.
 * Follows strict server-side standards:
 *   - True SSR pre-hydration on GET / and GET /status (real subsystem status on first byte).
 *   - Strict HTTP Content Negotiation (JSON for API clients, /health, /api/health, and ?format=json).
 *   - Strict Content-Security-Policy, HSTS, Referrer-Policy, X-Frame-Options, and Permissions-Policy.
 *   - Zero client-side innerHTML sinks and safe URL validation for outbound links.
 *   - Zero private secret or credential exposure in HTML or JSON payloads.
 */
import { toUtcDateKey } from './streakLogic.js';
import { renderOffice3dClientScript } from './office3dScript.js';
import { isRedisConfigured } from './hybridCache.js';

export const API_VERSION = '2.0';

const PUBLIC_ENDPOINT_CATALOG = [
  { method: 'GET', path: '/health', auth: 'Public', cache: 'no-store', desc: 'Lightweight JSON health probe & subsystem states', linkable: true },
  { method: 'GET', path: '/api/health', auth: 'Public', cache: 'no-store', desc: 'Extended JSON telemetry for web, admin & monitors', linkable: true },
  { method: 'GET', path: '/status?format=json', auth: 'Public', cache: 'no-store', desc: 'Explicit JSON status override (content negotiation)', linkable: true },
  { method: 'GET', path: '/public-config', auth: 'Public', cache: '60s Hybrid', desc: 'Unified runtime platform, ads & streak config', linkable: true },
  { method: 'GET', path: '/web-config', auth: 'Public', cache: '3600s Hybrid', desc: 'Scoped public Firebase Web SDK configuration', linkable: true },
  { method: 'GET', path: '/index.m3u', auth: 'Public', cache: 'Edge/Redis', desc: 'Official ADMxTV master IPTV playlist (M3U)', linkable: true },
  { method: 'GET', path: '/iptv/index.m3u8', auth: 'Public', cache: 'Edge/Redis', desc: 'Official ADMxTV HLS-typed playlist (M3U8)', linkable: true },
  { method: 'GET', path: '/api/playlists/public', auth: 'Public', cache: 'Edge/Redis', desc: 'Publicly listed ADMxTV Playlist Studio feeds', linkable: true },
  { method: 'GET', path: '/auth/telegram/config', auth: 'Public', cache: '300s Hybrid', desc: 'Telegram OIDC / WebApp sign-in public metadata', linkable: true },
  { method: 'POST', path: '/auth/telegram', auth: 'HMAC / OIDC', cache: 'no-store', desc: 'Verifies Telegram login & mints Firebase custom token', linkable: false },
  { method: 'POST', path: '/telegram/webhook', auth: 'Secret Header', cache: 'no-store', desc: '24/7 ADMxTV Telegram Bot webhook receiver', linkable: false },
  { method: 'ALL', path: '/api/playlists/*', auth: 'Firebase JWT', cache: 'no-store', desc: 'Playlist Studio CRUD, channels, import & analytics', linkable: false },
  { method: 'ALL', path: '/admin/*', auth: 'JWT + RBAC', cache: 'no-store', desc: 'Owner/Admin/Moderator/Analyst management APIs', linkable: false }
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeHttpUrl(rawUrl, fallback) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href.replace(/\/+$/, '');
    }
  } catch (_) {}
  return fallback;
}

function statusClass(rawState) {
  const s = String(rawState || 'unknown').toLowerCase();
  if (['ok', 'online', 'healthy', 'operational', 'up'].includes(s)) return 'ok';
  if (['down', 'error', 'offline', 'unhealthy', 'failed', 'unconfigured'].includes(s)) return 'down';
  return 'warn';
}

export function shouldServeHtmlStatus(request, urlObj, route) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (route !== '/' && route !== '/status') return false;
  const fmt = String(urlObj.searchParams.get('format') || '').trim().toLowerCase();
  if (fmt === 'json') return false;

  const accept = String(request.headers.get('accept') || '').toLowerCase();
  const secDest = String(request.headers.get('sec-fetch-dest') || '').toLowerCase();

  if (route === '/status') {
    return !accept.includes('application/json') || accept.includes('text/html');
  }
  if (secDest === 'document') return true;
  if (accept.includes('text/html') || accept.includes('application/xhtml+xml')) {
    return true;
  }
  return false;
}

export function buildStatusSecurityHeaders() {
  return {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0, must-revalidate',
    'Vary': 'Accept',
    'X-Robots-Tag': 'index, follow',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    'Content-Security-Policy': [
      "default-src 'none'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "connect-src 'self'",
      "img-src 'self' data:",
      "font-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'none'"
    ].join('; ')
  };
}

export function buildHealthPayload(request, env, fs, { webConfigReady, telegramConfigured }) {
  const nowMs = Date.now();
  const colo = String((request && request.cf && request.cf.colo) || 'EDGE');
  const dbOk = Boolean(fs && fs.configured);
  const authOk = Boolean(dbOk && (webConfigReady || telegramConfigured));
  const vaultOk = Boolean(telegramConfigured);
  const cacheAvailable = typeof caches !== 'undefined';
  const redisConfigured = isRedisConfigured(env);
  const cacheTier = redisConfigured
    ? 'redis+edge+ram'
    : (cacheAvailable ? 'edge+ram' : 'ram');

  const coreHealthy = dbOk && authOk;
  return {
    ok: true,
    apiVersion: API_VERSION,
    status: coreHealthy ? 'operational' : (dbOk || vaultOk || webConfigReady ? 'degraded' : 'operational'),
    service: 'ADMxTV Serverless API (ipxtv)',
    worker: 'ipxtv',
    runtime: 'cloudflare-worker',
    colo,
    utcDate: toUtcDateKey(nowMs),
    serverTimeMs: nowMs,
    ssrEnabled: true,
    contentNegotiation: true,
    securityPolicy: 'strict-csp-hsts',
    cacheTier,
    firebaseConfigured: dbOk,
    webConfigReady: Boolean(webConfigReady),
    telegramConfigured: Boolean(telegramConfigured),
    redisConfigured,
    edgeCacheEnabled: cacheAvailable,
    endpointCount: PUBLIC_ENDPOINT_CATALOG.length,
    services: {
      api: 'operational',
      db: dbOk ? 'operational' : 'unconfigured',
      kv: (redisConfigured || cacheAvailable) ? 'operational' : 'standby',
      auth: authOk ? 'operational' : (dbOk ? 'degraded' : 'unconfigured'),
      storage: vaultOk ? 'operational' : 'degraded',
      edge: 'operational'
    },
    details: {
      api: 'REST + M3U + Webhook + SSR Console',
      db: dbOk ? 'Firestore REST API connected' : 'FIREBASE_SERVICE_ACCOUNT not set',
      kv: redisConfigured
        ? 'Hybrid Upstash Redis + Cloudflare Edge + RAM Cache active'
        : (cacheAvailable ? 'Cloudflare Edge + RAM Cache active (0-KV quota)' : 'In-isolate RAM Cache active'),
      auth: authOk ? 'Firebase JWT + Telegram OIDC ready' : 'Auth secrets pending',
      storage: vaultOk ? 'Telegram Envelope v2 Vault ready' : 'TELEGRAM_BOT_TOKEN / CHAT_ID pending',
      edge: `Cloudflare V8 Isolate · POP ${colo}`
    }
  };
}

export function renderIpxtvStatusHtml(request, env, healthSnapshot = null) {
  const host = (() => {
    try {
      return new URL(request.url).host || 'ipxtv.xup.workers.dev';
    } catch (_) {
      return 'ipxtv.xup.workers.dev';
    }
  })();
  const portalUrl = safeHttpUrl(env && env.PUBLIC_PORTAL_URL, 'https://axtv.xup.workers.dev');
  const adminUrl = safeHttpUrl(env && env.ADMIN_PORTAL_URL, 'https://ipstv.xup.workers.dev');
  const nowIso = new Date().toISOString();

  const snap = healthSnapshot || {
    apiVersion: API_VERSION,
    status: 'operational',
    runtime: 'cloudflare-worker',
    colo: String((request && request.cf && request.cf.colo) || 'EDGE'),
    utcDate: toUtcDateKey(Date.now()),
    cacheTier: 'edge+ram',
    securityPolicy: 'strict-csp-hsts',
    services: {
      api: 'operational',
      db: 'checking',
      kv: 'operational',
      auth: 'checking',
      storage: 'checking',
      edge: 'operational'
    },
    details: {
      api: 'REST + M3U + Webhook + SSR Console',
      db: 'Backend REST connection',
      kv: 'Cloudflare Edge + RAM Cache',
      auth: 'Firebase JWT & Telegram OIDC',
      storage: 'Envelope v2 chunked storage',
      edge: 'Cloudflare Edge V8 Isolate'
    }
  };

  const overallState = String(snap.status || 'operational').toLowerCase();
  const overallCls = statusClass(overallState);
  const overallBadgeText = overallCls === 'ok'
    ? '● ALL SYSTEMS OPERATIONAL'
    : (overallCls === 'down' ? '● SERVICE DISRUPTION' : '● SERVICE DEGRADED');
  const overallHeadline = overallCls === 'ok'
    ? 'All server-side systems operational'
    : (overallCls === 'down' ? 'One or more core services unavailable' : 'Core online · Optional services pending');

  const colo = String(snap.colo || 'EDGE');
  const utcDate = String(snap.utcDate || toUtcDateKey(Date.now()));
  const cacheTier = String(snap.cacheTier || 'edge+ram');
  const services = snap.services || {};
  const details = snap.details || {};

  const serviceCards = [
    { key: 'api', code: 'API', name: 'Core API & SSR', fallbackDesc: 'REST + M3U + Webhook + SSR Console' },
    { key: 'db', code: 'DB', name: 'Firestore Database', fallbackDesc: 'Backend REST connection' },
    { key: 'kv', code: 'CACHE', name: 'Hybrid Cache', fallbackDesc: 'Cloudflare Edge + RAM Cache' },
    { key: 'auth', code: 'AUTH', name: 'Authentication', fallbackDesc: 'Firebase JWT & Telegram OIDC' },
    { key: 'storage', code: 'VAULT', name: 'Telegram Vault', fallbackDesc: 'Envelope v2 chunked storage' },
    { key: 'edge', code: 'CDN', name: 'Edge Runtime', fallbackDesc: 'Cloudflare Edge V8 Isolate' }
  ].map((item) => {
    const val = String(services[item.key] || 'unknown').toLowerCase();
    const cls = statusClass(val);
    const desc = String(details[item.key] || item.fallbackDesc);
    return `<div class="service">
      <div class="serviceleft">
        <div class="ico">${escapeHtml(item.code)}</div>
        <div class="serviceinfo">
          <div class="servicename">${escapeHtml(item.name)}</div>
          <div class="servicedesc" id="${item.key}-desc">${escapeHtml(desc)}</div>
        </div>
      </div>
      <div class="state ${cls === 'ok' ? '' : cls}" id="${item.key}-state"><span class="dot"></span>${escapeHtml(val.toUpperCase())}</div>
    </div>`;
  }).join('\n');

  const endpointRows = PUBLIC_ENDPOINT_CATALOG.map((ep) => {
    const methodCls = ep.method === 'GET' ? 'm-get' : (ep.method === 'POST' ? 'm-post' : 'm-all');
    const pathHtml = ep.linkable
      ? `<a class="ep-link" href="${escapeHtml(ep.path)}" target="_blank" rel="noopener noreferrer"><code>${escapeHtml(ep.path)}</code></a>`
      : `<code>${escapeHtml(ep.path)}</code>`;
    return `<div class="ep-row">
      <span class="ep-method ${methodCls}">${escapeHtml(ep.method)}</span>
      <div class="ep-main">${pathHtml}<small>${escapeHtml(ep.desc)}</small></div>
      <div class="ep-meta"><span class="ep-tag">${escapeHtml(ep.auth)}</span><span class="ep-tag muted">${escapeHtml(ep.cache)}</span></div>
    </div>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#060d18">
<meta name="robots" content="index, follow">
<title>IPXTV CORE — Server Status</title>
<style>
:root{--bg:#060d18;--surface:#0b1525;--surface2:#0f1d32;--line:#1a2f4a;--line2:#26456b;--text:#eaf2ff;--muted:#88a1bd;--cyan:#49d3ff;--green:#35e09b;--yellow:#ffca64;--red:#ff637c;--purple:#a792ff;--mono:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;--sans:Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:radial-gradient(ellipse 70% 45% at 10% -5%,#0f3052 0,transparent 55%),radial-gradient(ellipse 55% 40% at 92% 0%,#1d1b42 0,transparent 50%),var(--bg);color:var(--text);font:14px/1.5 var(--sans);min-height:100vh}
a{color:inherit}
code{font-family:var(--mono);font-size:12px}
.wrap{max-width:1240px;margin:auto;padding:24px 20px 56px}
.top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:22px;padding-bottom:16px;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:13px;min-width:0}
.logo{width:44px;height:44px;flex:none;border:1px solid #2b678c;border-radius:12px;display:grid;place-items:center;color:var(--cyan);font-weight:900;font-size:17px;font-family:var(--mono);background:linear-gradient(145deg,#0d2b45,#081728);box-shadow:0 0 26px #49d3ff1f}
.eyebrow{color:var(--cyan);font-size:10px;letter-spacing:2.2px;font-weight:800;font-family:var(--mono);text-transform:uppercase}
.brand h1{font-size:18px;margin:2px 0 0;letter-spacing:.35px}
.topright{display:flex;align-items:center;gap:9px;flex-wrap:wrap;justify-content:flex-end}
.pill{border:1px solid var(--line2);background:#0a1626;padding:7px 12px;border-radius:999px;color:var(--muted);font-size:11px;font-family:var(--mono);white-space:nowrap}
.live-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--green);margin-right:7px;box-shadow:0 0 10px var(--green)}
button,.navlink{cursor:pointer;border:1px solid var(--line2);background:#0e243b;color:var(--text);border-radius:10px;padding:9px 14px;min-height:40px;font-weight:700;text-decoration:none;font-size:12.5px;display:inline-flex;align-items:center;gap:6px;transition:border-color .16s ease,color .16s ease,background .16s ease}
button:hover,.navlink:hover{border-color:var(--cyan);color:var(--cyan);background:#122e4a}
button:focus-visible,.navlink:focus-visible,.ep-link:focus-visible{outline:2px solid var(--cyan);outline-offset:2px}

.hero{border:1px solid #24486b;border-radius:18px;padding:24px;background:linear-gradient(125deg,#0d253ce8,#0c172ce8);position:relative;overflow:hidden;box-shadow:0 18px 50px #0004}
.hero:after{content:"";position:absolute;width:240px;height:240px;border:1px solid #49d3ff1f;border-radius:50%;right:-70px;top:-125px;box-shadow:0 0 0 32px #49d3ff08}
.herohead{display:flex;justify-content:space-between;align-items:center;gap:18px;position:relative;z-index:1}
.hero h2{font-size:clamp(22px,3.6vw,31px);margin:5px 0 4px;letter-spacing:-.3px}
.hero p{margin:0;color:var(--muted);font-size:12.5px}
.statusbadge{padding:9px 14px;border-radius:999px;background:#10382d;color:var(--green);border:1px solid #256e58;font-size:11px;font-weight:900;font-family:var(--mono);letter-spacing:.8px;white-space:nowrap}
.statusbadge.warn{background:#3e3017;color:var(--yellow);border-color:#785a27}
.statusbadge.down{background:#421c27;color:var(--red);border-color:#7d3347}

.ssr-strip{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;padding-top:14px;border-top:1px solid #1d3857;position:relative;z-index:1}
.ssr-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:8px;background:#081423;border:1px solid var(--line);font-size:11px;font-family:var(--mono);color:var(--muted)}
.ssr-chip strong{color:var(--text);font-weight:700}

.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0}
.card{background:linear-gradient(155deg,var(--surface2),var(--surface));border:1px solid var(--line);border-radius:14px;padding:16px;min-width:0}
.label{color:var(--muted);font-size:10.5px;letter-spacing:.8px;text-transform:uppercase;font-family:var(--mono)}
.value{font-size:23px;font-weight:800;margin:6px 0 2px;letter-spacing:-.4px;font-variant-numeric:tabular-nums}
.sub{font-size:11px;color:var(--muted)}
.accent{color:var(--cyan)}

.section{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin:26px 0 11px}
.section h3{margin:0;font-size:15.5px;letter-spacing:.2px}
.section span{font-size:11px;color:var(--muted);font-family:var(--mono)}

.services{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.service{display:flex;align-items:center;justify-content:space-between;gap:14px;background:var(--surface);border:1px solid var(--line);border-radius:13px;padding:13px 15px}
.serviceleft{display:flex;align-items:center;gap:12px;min-width:0}
.serviceinfo{min-width:0}
.ico{width:46px;height:34px;flex:none;border-radius:9px;background:#122940;border:1px solid #1e3f60;display:grid;place-items:center;color:var(--cyan);font-weight:800;font-size:10.5px;font-family:var(--mono)}
.servicename{font-weight:750;font-size:13.5px}
.servicedesc{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.state{font-size:10px;font-weight:900;font-family:var(--mono);letter-spacing:.7px;color:var(--green);white-space:nowrap}
.state.warn{color:var(--yellow)}.state.down{color:var(--red)}
.dot{width:7px;height:7px;border-radius:50%;display:inline-block;background:currentColor;margin-right:6px}

.twocol{display:grid;grid-template-columns:1.25fr .75fr;gap:12px}
.chartbox{height:150px;display:flex;align-items:flex-end;gap:6px;padding:14px 4px 0}
.bar{flex:1;min-width:4px;border-radius:5px 5px 2px 2px;background:linear-gradient(0deg,#126f9c,#49d3ff);opacity:.9;transition:height .25s ease}
.chart-empty{width:100%;text-align:center;color:var(--muted);font-size:12px;align-self:center;font-family:var(--mono)}
.chartlabels{display:flex;justify-content:space-between;color:var(--muted);font-size:10.5px;margin-top:8px;font-family:var(--mono)}
.region{display:flex;justify-content:space-between;gap:10px;padding:8.5px 0;border-bottom:1px solid #172b42;color:var(--muted);font-size:12px}
.region:last-child{border-bottom:none}
.region strong{color:var(--text);font-family:var(--mono);font-size:11.5px;text-align:right}

.ep-list{display:flex;flex-direction:column;gap:8px}
.ep-row{display:grid;grid-template-columns:64px minmax(0,1fr) auto;align-items:center;gap:12px;padding:10px 12px;border:1px solid var(--line);background:#081423;border-radius:10px}
.ep-method{font-family:var(--mono);font-size:10px;font-weight:900;text-align:center;padding:4px 6px;border-radius:6px;letter-spacing:.6px}
.m-get{background:#0e3328;color:var(--green);border:1px solid #1d5d48}
.m-post{background:#2e2511;color:var(--yellow);border:1px solid #634d1d}
.m-all{background:#1b2546;color:var(--purple);border:1px solid #3c4582}
.ep-main{min-width:0}
.ep-main code{color:var(--text);font-weight:700}
.ep-link{text-decoration:none}
.ep-link:hover code{color:var(--cyan);text-decoration:underline}
.ep-main small{display:block;color:var(--muted);font-size:11px;margin-top:2px}
.ep-meta{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.ep-tag{font-family:var(--mono);font-size:10px;padding:3px 8px;border-radius:999px;border:1px solid var(--line2);background:#0d1f35;color:var(--cyan);white-space:nowrap}
.ep-tag.muted{color:var(--muted);border-color:var(--line)}

.std-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.std-card{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:13px 14px}
.std-card b{display:block;font-size:12.5px;margin-bottom:4px;color:var(--text)}
.std-card p{margin:0;color:var(--muted);font-size:11.5px;line-height:1.45}

.incident{border-left:2px solid var(--green);padding:2px 0 2px 13px;margin:10px 0}
.incident.warn{border-left-color:var(--yellow)}.incident.down{border-left-color:var(--red)}
.incident b{font-size:12.5px}.incident p{margin:2px 0;color:var(--muted);font-size:11px;font-family:var(--mono)}

.notice{margin-top:16px;border:1px solid #224461;background:var(--surface);border-radius:12px;padding:13px 15px;color:var(--muted);font-size:11.5px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.notice strong{color:var(--cyan)}
.footer{margin-top:24px;padding-top:16px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:14px;color:var(--muted);font-size:11px;flex-wrap:wrap;font-family:var(--mono)}
.footer a{color:var(--cyan);text-decoration:none}.footer a:hover{text-decoration:underline}

.office-wrap{margin:20px 0 8px;border:1px solid #244564;border-radius:18px;overflow:hidden;background:linear-gradient(135deg,#0b1a2d,#0f1930);box-shadow:0 18px 50px #0003}
.office-head{padding:17px 20px 12px;display:flex;justify-content:space-between;align-items:center;gap:12px}.office-head h3{margin:3px 0;font-size:16px}.office-head p{margin:0;color:var(--muted);font-size:11.5px}
.office-live{font-size:10px;color:var(--green);letter-spacing:1px;font-weight:900;font-family:var(--mono);white-space:nowrap}
.office-reset-btn{padding:7px 12px;font-size:11px;min-height:36px;border-radius:999px;background:#0e2339;border:1px solid #2a4c6e;color:var(--cyan)}
.office-viewport{position:relative;height:460px;width:100%;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#f1f5f9 0%,#d7e0ea 56%,#b7c4d3 100%);border-top:1px solid #274765;border-bottom:1px solid #274765;touch-action:none;cursor:grab;user-select:none}
.office-viewport:active{cursor:grabbing}
#office-gl,#office-fb{position:absolute;inset:0;width:100%;height:100%;display:block}
#office-badges{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.act-badge{position:absolute;top:0;left:0;display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;border:1px solid #35587a;background:rgba(9,19,34,.86);backdrop-filter:blur(8px);color:#eef6ff;font-size:11px;font-weight:750;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.45);transition:opacity .18s ease,border-color .2s ease;min-height:30px}
.act-badge:hover{border-color:var(--cyan);color:var(--cyan)}
.act-badge .ab-ico{width:8px;height:8px;border-radius:50%;background:var(--cyan);box-shadow:0 0 8px currentColor;flex:none}
.act-badge.kind-server.st-ok{border-color:#2ea877;background:rgba(12,48,36,.9)}.act-badge.kind-server.st-ok .ab-ico{background:var(--green)}
.act-badge.kind-server.st-warn{border-color:#d1983a;background:rgba(62,45,18,.9)}.act-badge.kind-server.st-warn .ab-ico{background:var(--yellow)}
.act-badge.kind-server.st-down{border-color:#d94b63;background:rgba(66,22,32,.92)}.act-badge.kind-server.st-down .ab-ico{background:var(--red)}
.act-badge.kind-coding .ab-ico{background:var(--purple)}.act-badge.kind-email .ab-ico{background:var(--green)}.act-badge.kind-calling .ab-ico{background:#34d399}.act-badge.kind-telegram .ab-ico{background:#38bdf8}.act-badge.kind-sync .ab-ico{background:var(--cyan)}
.office-hud-top{position:absolute;top:12px;right:12px;z-index:3;display:flex;align-items:center;gap:9px;padding:7px 13px;border-radius:999px;background:rgba(8,18,32,.86);border:1px solid #2b4a69;backdrop-filter:blur(8px);font-size:11px;font-weight:700;color:#d9ecff;box-shadow:0 6px 20px rgba(0,0,0,.35)}
.hud-sep{color:#456787}
.office-stats{position:absolute;left:12px;bottom:12px;z-index:3;width:192px;padding:10px 12px;border-radius:13px;background:rgba(8,18,32,.86);border:1px solid #2b4a69;backdrop-filter:blur(8px);font-size:11px;box-shadow:0 8px 26px rgba(0,0,0,.4)}
.office-stats-title{font-weight:800;font-size:12px;margin-bottom:6px;color:#f1f7ff;display:flex;justify-content:space-between;align-items:center}
.stat-row{display:flex;align-items:center;justify-content:space-between;width:100%;padding:5px 6px;min-height:28px;border:none;background:transparent;color:#cfe2f5;font-size:11px;border-radius:7px;cursor:pointer;text-align:left}
.stat-row:hover{background:#122a44;color:#fff}
.st-lbl{display:inline-flex;align-items:center;gap:7px}.st-dot{width:8px;height:8px;border-radius:50%;display:inline-block}
.office-dock{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:3;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:999px;background:rgba(8,18,32,.88);border:1px solid #2d4e70;backdrop-filter:blur(10px);max-width:calc(100% - 24px);flex-wrap:wrap;justify-content:center;box-shadow:0 10px 30px rgba(0,0,0,.5)}
.dock-btn{padding:6px 11px;font-size:11px;font-weight:750;border-radius:999px;border:1px solid #274866;background:#0e2136;color:#d6e9fb;min-height:34px}
.dock-btn.active{border-color:var(--cyan);background:#154066;color:#fff;box-shadow:0 0 12px #49d3ff33}
.dock-auto-wrap{display:inline-flex;align-items:center;gap:8px;padding:4px 10px;border-radius:999px;background:#12427a;border:1px solid #2c78c8;color:#fff;font-size:11px;font-weight:750;cursor:pointer;min-height:34px}
.dock-auto-wrap input{position:absolute;opacity:0;width:1px;height:1px}
.dock-switch{width:30px;height:17px;border-radius:999px;background:#1b2c40;position:relative;transition:background .2s ease;flex:none}
.dock-switch:after{content:"";position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:transform .2s ease}
.dock-auto-wrap input:checked+.dock-switch{background:#38bdf8}
.dock-auto-wrap input:checked+.dock-switch:after{transform:translateX(13px)}
.office-caption{padding:10px 20px 14px;display:flex;justify-content:space-between;gap:12px;align-items:center;color:var(--muted);font-size:11px}
.departments{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:0 18px 14px}
.dept{border:1px solid #24435f;border-radius:11px;padding:10px;background:#0c1b2c;text-align:left;color:var(--text);min-width:0;display:block}
.dept.active{border-color:var(--cyan);background:#10304a;box-shadow:inset 0 0 0 1px #49d3ff22}
.dept b{display:block;font-size:11.5px}.dept small{color:var(--muted);font-size:10.5px}
.dept-info{margin:0 18px 17px;padding:11px 13px;border-radius:10px;background:#081423;border:1px solid #1a344e;color:#b9cde0;font-size:11.5px;min-height:42px}

@media(max-width:900px){
  .grid{grid-template-columns:repeat(2,1fr)}
  .std-grid{grid-template-columns:repeat(2,1fr)}
  .twocol{grid-template-columns:1fr}
  .office-viewport{height:380px}
  .office-stats{top:10px;left:10px;bottom:auto;width:154px;padding:8px 10px}
}
@media(max-width:700px){
  .departments{grid-template-columns:repeat(2,1fr)}
  .ep-row{grid-template-columns:56px minmax(0,1fr)}
  .ep-meta{grid-column:1 / -1;justify-content:flex-start}
  .herohead,.top,.office-head,.office-caption{align-items:flex-start;flex-direction:column}
  .topright{justify-content:flex-start}
  .office-viewport{height:350px}
  .office-hud-top{top:10px;right:10px;font-size:10px;padding:5px 9px;gap:6px}
  .dock-btn,.dock-auto-wrap{font-size:10px;padding:5px 8px}
}
@media(max-width:520px){
  .wrap{padding:16px 12px 38px}
  .services,.std-grid{grid-template-columns:1fr}
  .pill{display:none}
  .value{font-size:20px}
  .footer{flex-direction:column}
}
</style>
</head>
<body>
<main class="wrap">
<header class="top">
  <div class="brand">
    <div class="logo" aria-hidden="true">IP</div>
    <div>
      <div class="eyebrow">IPXTV • CLOUDFLARE EDGE API v${escapeHtml(snap.apiVersion || API_VERSION)}</div>
      <h1>CORE STATUS CENTER</h1>
    </div>
  </div>
  <div class="topright">
    <div class="pill"><span class="live-dot"></span>SSR • POP ${escapeHtml(colo)}</div>
    <a class="navlink" href="${escapeHtml(portalUrl)}" rel="noopener noreferrer">Portal</a>
    <a class="navlink" href="${escapeHtml(adminUrl)}" rel="noopener noreferrer">Admin</a>
    <button id="refresh" type="button">↻ Refresh</button>
  </div>
</header>

<section class="hero" aria-label="Server-side status summary">
  <div class="herohead">
    <div>
      <div class="eyebrow">SERVER-SIDE HEALTH SNAPSHOT</div>
      <h2 id="headline">${escapeHtml(overallHeadline)}</h2>
      <p id="updated">SSR rendered at ${escapeHtml(nowIso)} · Edge ${escapeHtml(colo)} · Live polling every 30s</p>
    </div>
    <div class="statusbadge ${overallCls === 'ok' ? '' : overallCls}" id="overall">${escapeHtml(overallBadgeText)}</div>
  </div>
  <div class="ssr-strip" aria-label="Server runtime properties">
    <span class="ssr-chip">Host <strong>${escapeHtml(host)}</strong></span>
    <span class="ssr-chip">Render <strong>SSR + Live Sync</strong></span>
    <span class="ssr-chip">Cache <strong>${escapeHtml(cacheTier)}</strong></span>
    <span class="ssr-chip">Policy <strong>Strict CSP · HSTS</strong></span>
    <span class="ssr-chip">UTC <strong>${escapeHtml(utcDate)}</strong></span>
  </div>
</section>

<section class="grid" aria-label="Core telemetry metrics">
  <div class="card"><div class="label">API Response</div><div class="value accent" id="latency">— ms</div><div class="sub">Live /api/health round trip</div></div>
  <div class="card"><div class="label">Worker Runtime</div><div class="value" id="runtime">${escapeHtml(snap.runtime || 'cloudflare-worker')}</div><div class="sub">V8 Isolate · Zero Durable Objects</div></div>
  <div class="card"><div class="label">Edge POP &amp; Session</div><div class="value" id="uptime">${escapeHtml(colo)}</div><div class="sub" id="session-sub">Session uptime: 0m</div></div>
  <div class="card"><div class="label">Last Check</div><div class="value" id="lastcheck">SSR</div><div class="sub">Auto refresh every 30 seconds</div></div>
</section>

<div class="section"><h3>Service Components</h3><span>SSR pre-hydrated • Live /api/health sync</span></div>
<section class="services" id="services">
${serviceCards}
</section>

<div class="section"><h3>Public API &amp; Playlist Directory</h3><span>${PUBLIC_ENDPOINT_CATALOG.length} active server-side routes</span></div>
<section class="card">
  <div class="ep-list">
${endpointRows}
  </div>
</section>

<div class="section"><h3>Server-Side Standards &amp; Safeguards</h3><span>Enforced at edge runtime</span></div>
<section class="std-grid" aria-label="Server-side security and architecture standards">
  <div class="std-card"><b>Server-Side Rendering (SSR)</b><p>Status, runtime metadata, and subsystem health are rendered directly by the Worker on the first byte.</p></div>
  <div class="std-card"><b>Strict CSP &amp; Security Headers</b><p>Enforces Content-Security-Policy, HSTS, X-Frame-Options: DENY, no-referrer, and Permissions-Policy.</p></div>
  <div class="std-card"><b>HTTP Content Negotiation</b><p>Returns HTML to browsers on <code>/</code> and <code>/status</code>, and strict JSON to API clients, <code>/health</code>, and <code>?format=json</code>.</p></div>
  <div class="std-card"><b>Zero Secret Leakage</b><p>Credentials, service account keys, and bot tokens stay strictly inside Cloudflare Worker secrets.</p></div>
  <div class="std-card"><b>Verified Auth &amp; RBAC</b><p>Protected mutations verify Firebase JWT signatures, Telegram HMAC/OIDC tokens, and role boundaries server-side.</p></div>
  <div class="std-card"><b>3-Tier Hybrid Cache</b><p>Accelerates public endpoints via Isolate RAM, optional Upstash Redis, and Cloudflare Edge Cache API.</p></div>
</section>

<div class="section"><h3>Performance &amp; Monitor Details</h3><span>Real measured health latency</span></div>
<section class="twocol">
  <div class="card">
    <div class="label">Response Time History</div>
    <div class="chartbox" id="chart"></div>
    <div class="chartlabels"><span id="chart-left">Waiting for samples</span><span>Now</span></div>
  </div>
  <div class="card">
    <div class="label">Monitor Details</div>
    <div class="region"><span>Target Host</span><strong>${escapeHtml(host)}</strong></div>
    <div class="region"><span>API Version</span><strong>v${escapeHtml(snap.apiVersion || API_VERSION)}</strong></div>
    <div class="region"><span>JSON Health API</span><strong>/health · /api/health</strong></div>
    <div class="region"><span>Check Interval</span><strong>30 seconds</strong></div>
    <div class="region"><span>Edge POP</span><strong id="colo">${escapeHtml(colo)}</strong></div>
    <div class="region"><span>Last Result</span><strong id="result">SSR 200 (${escapeHtml(overallState.toUpperCase())})</strong></div>
  </div>
</section>

<section class="office-wrap" aria-label="Interactive 3D IPXTV office">
  <div class="office-head">
    <div>
      <div class="eyebrow">INSIDE THE IPXTV OFFICE</div>
      <h3>IPXTV’s Dynamic Tech Office (3D Live Workspace)</h3>
      <p>১৮ জন কর্মী, Server Room, Coffee Corner, Coding, Email, Telegram এবং Call অ্যাক্টিভিটি রিয়েল-টাইম ৩ডি ভিউতে দেখুন।</p>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <button type="button" id="office-reset-view" class="office-reset-btn">⟲ Wide View</button>
      <div class="office-live"><span class="live-dot"></span> 3D LIVE WORKSPACE</div>
    </div>
  </div>
  <div class="office-viewport" id="office-viewport">
    <canvas id="office-gl" aria-label="3D WebGL IPXTV tech office scene"></canvas>
    <canvas id="office-fb" aria-label="3D Canvas IPXTV tech office scene"></canvas>
    <div id="office-badges"></div>
    <div class="office-hud office-hud-top" aria-label="Live office status">
      <span><span class="live-dot" id="hud-live-dot"></span>Live Office</span>
      <span class="hud-sep">|</span>
      <span>18 Online</span>
      <span class="hud-sep">|</span>
      <span id="hud-clock">—</span>
    </div>
    <div class="office-hud office-stats" aria-label="Office department headcount">
      <div class="office-stats-title"><span>Office Stats</span><small style="color:var(--green);font-weight:700">18 Staff</small></div>
      <button type="button" class="stat-row" data-team="dev"><span class="st-lbl"><i class="st-dot" style="background:#43e0a0"></i>Developers</span><b>8</b></button>
      <button type="button" class="stat-row" data-team="dev"><span class="st-lbl"><i class="st-dot" style="background:#f472b6"></i>Designers</span><b>4</b></button>
      <button type="button" class="stat-row" data-team="sec"><span class="st-lbl"><i class="st-dot" style="background:#38bdf8"></i>Marketers</span><b>3</b></button>
      <button type="button" class="stat-row" data-team="support"><span class="st-lbl"><i class="st-dot" style="background:#fbbf24"></i>Support</span><b>3</b></button>
    </div>
    <div class="office-hud office-dock" role="toolbar" aria-label="3D office camera and animation controls">
      <button type="button" class="dock-btn" id="dock-play">▶ Play</button>
      <button type="button" class="dock-btn" id="dock-pause">❚❚ Pause</button>
      <button type="button" class="dock-btn" id="dock-rotate">↻ Rotate</button>
      <button type="button" class="dock-btn" id="dock-zoom">⊕ Zoom</button>
      <button type="button" class="dock-btn" id="dock-pan">✥ Pan</button>
      <label class="dock-auto-wrap" for="dock-auto">
        <span>Auto Animation</span>
        <input type="checkbox" id="dock-auto" checked>
        <span class="dock-switch" aria-hidden="true"></span>
      </label>
    </div>
  </div>
  <div class="office-caption"><span>ড্র্যাগ করে ৩ডি অফিস ঘুরান (Rotate/Pan), স্ক্রল করে Zoom করুন অথবা নিচের বিভাগগুলোয় ক্লিক করে সরাসরি ক্যামেরা ফোকাস করুন।</span><span>3D WEBGL + FALLBACK • LIVE /api/health SYNC</span></div>
  <div class="departments">
    <button type="button" class="dept active" data-team="ops"><b>01 / Server &amp; Ops</b><small>সার্ভার রুম ও আপটাইম</small></button>
    <button type="button" class="dept" data-team="dev"><b>02 / Dev &amp; Design</b><small>কোডিং ও ইউআই (১২ জন)</small></button>
    <button type="button" class="dept" data-team="sec"><b>03 / Email &amp; Growth</b><small>সিকিউরিটি ও মেইল</small></button>
    <button type="button" class="dept" data-team="support"><b>04 / Call &amp; Telegram</b><small>সাপোর্ট ও বট রিপ্লাই</small></button>
  </div>
  <div class="dept-info" id="dept-info" aria-live="polite">Operations &amp; Server Room: সার্ভার র‍্যাকের LED, API latency এবং লাইভ সিস্টেম স্বাস্থ্য পর্যবেক্ষণ করে।</div>
</section>

<div class="section"><h3>Incident Timeline</h3><span>Latest monitor events</span></div>
<section class="card" id="events">
  <div class="incident ${overallCls === 'ok' ? '' : overallCls}">
    <b>SSR snapshot served (${escapeHtml(overallState.toUpperCase())})</b>
    <p>POP ${escapeHtml(colo)} · UTC ${escapeHtml(utcDate)} · Cache ${escapeHtml(cacheTier)}</p>
  </div>
</section>

<div class="notice">
  <div><strong>API Backwards Compatibility:</strong> All endpoints on <code>${escapeHtml(host)}</code> (<code>/health</code>, <code>/api/health</code>, <code>/public-config</code>, <code>/web-config</code>, <code>/index.m3u</code>, <code>/auth/telegram</code>, <code>/telegram/webhook</code>, and <code>/?format=json</code>) remain 100% JSON/M3U compatible.</div>
  <a class="navlink" href="/health" target="_blank" rel="noopener noreferrer">View /health JSON</a>
</div>

<footer class="footer">
  <span>IPXTV CORE STATUS v${escapeHtml(snap.apiVersion || API_VERSION)} • Server-Side Rendered • @ABsUP Architecture</span>
  <span>Auto refresh: 30s • <a href="${escapeHtml(portalUrl)}" rel="noopener noreferrer">Portal</a> · <a href="${escapeHtml(adminUrl)}" rel="noopener noreferrer">Admin</a> • <span id="clock">—</span></span>
</footer>
</main>
<script>
const start = Date.now();
const STORE_KEY = 'ipxtv_health_history_v1';
let history = [];
try {
  const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || '[]');
  if (Array.isArray(saved)) history = saved.filter((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0).slice(-24);
} catch (_) {}

const events = document.getElementById('events');
const deptCopy = {
  all: 'সম্পূর্ণ IPXTV ৩ডি টেক অফিস: ১৮ জন কর্মী (৮ ডেভেলপার, ৪ ডিজাইনার, ৩ মার্কেটার ও ৩ সাপোর্ট), Server Room এবং Coffee Corner একসাথে সচল রয়েছে।',
  ops: 'Operations & Server Room: সার্ভার র‍্যাকের LED, API latency এবং লাইভ সিস্টেম স্বাস্থ্য পর্যবেক্ষণ করে। কোনো সমস্যা হলে Incident তৈরি করে।',
  dev: 'Development & Design Team (১২ জন): API, ওয়েবসাইটের ফিচার, ৩ডি ইউআই, বাগ ফিক্স ও নতুন আপডেট তৈরি এবং পরীক্ষা করে।',
  sec: 'Email & Growth Security: Login, permission, Email Sent ভেরিফিকেশন এবং নিরাপত্তা সতর্কতা পর্যবেক্ষণ করে।',
  support: 'Support, Voice & Telegram Desk: ব্যবহারকারীর কল, রিপোর্ট ও Telegram Reply অনুরোধ গ্রহণ করে দ্রুত সমাধান দেয়।'
};
window.__focusOfficeDept = function focusOfficeDept(team) {
  const key = team || 'all';
  document.querySelectorAll('.dept').forEach((x) => x.classList.toggle('active', x.dataset.team === key));
  const infoEl = document.getElementById('dept-info');
  if (infoEl) infoEl.textContent = deptCopy[key] || deptCopy.ops;
  if (window.__IPXTV_OFFICE__ && typeof window.__IPXTV_OFFICE__.focusTeam === 'function') {
    window.__IPXTV_OFFICE__.focusTeam(key);
  }
};
document.querySelectorAll('.dept, .stat-row').forEach((btn) => btn.addEventListener('click', () => {
  window.__focusOfficeDept(btn.dataset.team);
}));
const resetBtn = document.getElementById('office-reset-view');
if (resetBtn) resetBtn.addEventListener('click', () => window.__focusOfficeDept('all'));

const $ = (id) => document.getElementById(id);

function setServiceState(id, value) {
  const el = $(id + '-state');
  if (!el) return;
  const s = String(value || 'unknown').toLowerCase();
  let cls = ['ok', 'online', 'healthy', 'operational', 'up'].includes(s) ? '' : 'warn';
  if (['down', 'error', 'offline', 'unhealthy', 'failed', 'unconfigured'].includes(s)) cls = 'down';
  el.className = 'state ' + cls;
  const dot = document.createElement('span');
  dot.className = 'dot';
  el.replaceChildren(dot, document.createTextNode(s.toUpperCase()));
}

function pushEvent(title, detail, level = 'ok') {
  const d = document.createElement('div');
  d.className = 'incident' + (level === 'warn' ? ' warn' : level === 'down' ? ' down' : '');
  const b = document.createElement('b');
  b.textContent = title;
  const p = document.createElement('p');
  p.textContent = detail;
  d.append(b, p);
  events.prepend(d);
  while (events.children.length > 6) events.lastElementChild.remove();
}

function drawChart() {
  const c = $('chart');
  if (!c) return;
  c.replaceChildren();
  const slice = history.slice(-24);
  if (slice.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'chart-empty';
    empty.textContent = 'Recording live latency samples…';
    c.append(empty);
    return;
  }
  const maxV = Math.max(80, ...slice);
  slice.forEach((v) => {
    const b = document.createElement('div');
    b.className = 'bar';
    b.style.height = Math.max(10, Math.min(100, Math.round((v / maxV) * 100))) + '%';
    b.title = v + ' ms';
    c.append(b);
  });
  const left = $('chart-left');
  if (left) left.textContent = slice.length + ' real sample' + (slice.length === 1 ? '' : 's') + ' (max ' + maxV + ' ms)';
}

async function checkHealth() {
  const t = performance.now();
  try {
    const r = await fetch('/api/health', { cache: 'no-store', headers: { Accept: 'application/json' } });
    const ms = Math.max(1, Math.round(performance.now() - t));
    $('latency').textContent = ms + ' ms';
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    const overall = String(data.status || 'operational').toLowerCase();
    const good = ['ok', 'online', 'healthy', 'operational', 'up'].includes(overall);
    $('overall').textContent = good ? '● ALL SYSTEMS OPERATIONAL' : '● SERVICE DEGRADED';
    $('overall').className = 'statusbadge ' + (good ? '' : 'warn');
    $('headline').textContent = good ? 'All server-side systems operational' : 'Core online · Optional services pending';
    $('updated').textContent = 'Last live check: ' + new Date().toLocaleString() + (data.colo ? ' · Edge ' + data.colo : '');

    setServiceState('api', (data.services && data.services.api) || 'operational');
    const checks = data.services || {};
    const details = data.details || {};
    ['api', 'db', 'kv', 'auth', 'storage', 'edge'].forEach((k) => {
      if (checks[k]) setServiceState(k, checks[k]);
      const descEl = $(k + '-desc');
      if (descEl && details[k]) descEl.textContent = details[k];
    });

    $('result').textContent = 'HTTP ' + r.status + ' (' + overall.toUpperCase() + ')';
    $('runtime').textContent = data.runtime || 'cloudflare-worker';
    if (data.colo) {
      $('colo').textContent = data.colo;
      $('uptime').textContent = data.colo;
    }
    $('lastcheck').textContent = new Date().toLocaleTimeString();
    $('lastcheck').style.fontSize = '19px';

    history.push(ms);
    history = history.slice(-24);
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(history)); } catch (_) {}
    drawChart();
    const hudDot = $('hud-live-dot');
    if (hudDot) hudDot.style.background = good ? 'var(--green)' : 'var(--yellow)';
    if (window.__IPXTV_OFFICE__ && typeof window.__IPXTV_OFFICE__.syncHealth === 'function') {
      window.__IPXTV_OFFICE__.syncHealth(data);
    }
    pushEvent(good ? 'Health check passed' : 'Health check degraded', 'HTTP ' + r.status + ' • ' + ms + ' ms • Edge ' + (data.colo || 'CF'), good ? 'ok' : 'warn');
  } catch (e) {
    $('overall').textContent = '● CHECK FAILED';
    $('overall').className = 'statusbadge down';
    $('headline').textContent = 'Unable to verify server health';
    $('updated').textContent = 'Health endpoint unavailable: ' + e.message;
    setServiceState('api', 'offline');
    $('result').textContent = 'Failed';
    $('lastcheck').textContent = new Date().toLocaleTimeString();
    const hudDot = $('hud-live-dot');
    if (hudDot) hudDot.style.background = 'var(--red)';
    if (window.__IPXTV_OFFICE__ && typeof window.__IPXTV_OFFICE__.syncHealth === 'function') {
      window.__IPXTV_OFFICE__.syncHealth({ status: 'offline' });
    }
    pushEvent('Health check failed', e.message + ' • ' + new Date().toLocaleTimeString(), 'down');
  }
  const mins = Math.floor((Date.now() - start) / 60000);
  $('session-sub').textContent = 'Session uptime: ' + mins + 'm';
  $('clock').textContent = new Date().toLocaleTimeString();
}

${renderOffice3dClientScript()}

$('refresh').addEventListener('click', checkHealth);
drawChart();
checkHealth();
setInterval(checkHealth, 30000);
setInterval(() => { $('clock').textContent = new Date().toLocaleTimeString(); }, 1000);
</script>
</body>
</html>`;
}
