/**
 * IPxTV Core — Advanced SSR Server Status Console for ipxtv.xup.workers.dev.
 * Blends the sidebar command dashboard shell with the live animated neon network
 * topology, asset health rings, security posture wave, and interactive 3D Tech Office.
 */
import { toUtcDateKey } from './streakLogic.js';
import { renderOffice3dClientScript } from './office3dScript.js';
import { isRedisConfigured } from './hybridCache.js';
import {
  resolveCountryInfo,
  getIsolateTelemetrySnapshot,
  buildSecurityPosture,
  buildAssetHealthRings,
  buildTrafficSummary
} from './statusTelemetry.js';
import { renderStatusStyles } from './statusStyles.js';
import { renderStatusClientScript } from './statusClientScript.js';
import {
  renderInteractiveEcosystemCss,
  renderInteractiveEcosystemSection,
  renderInteractiveEcosystemClientScript
} from './interactiveEcosystem.js';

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

function countryFlagEmoji(code) {
  const c = String(code || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '🌐';
  return String.fromCodePoint(127397 + c.charCodeAt(0), 127397 + c.charCodeAt(1));
}

function fmtCompact(n) {
  const num = Number(n) || 0;
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return String(num);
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
  const countryInfo = resolveCountryInfo(request);
  const dbOk = Boolean(fs && fs.configured);
  const authOk = Boolean(dbOk && (webConfigReady || telegramConfigured));
  const vaultOk = Boolean(telegramConfigured);
  const cacheAvailable = typeof caches !== 'undefined';
  const redisConfigured = isRedisConfigured(env);
  const cacheTier = redisConfigured
    ? 'redis+edge+ram'
    : (cacheAvailable ? 'edge+ram' : 'ram');

  const services = {
    api: 'operational',
    db: dbOk ? 'operational' : 'unconfigured',
    kv: (redisConfigured || cacheAvailable) ? 'operational' : 'standby',
    auth: authOk ? 'operational' : (dbOk ? 'degraded' : 'unconfigured'),
    storage: vaultOk ? 'operational' : 'degraded',
    edge: 'operational'
  };
  const securityPosture = buildSecurityPosture({ dbOk, authOk, vaultOk, redisConfigured, edgeCacheEnabled: cacheAvailable });
  const assetHealth = buildAssetHealthRings(services, securityPosture);
  const isolateMetrics = getIsolateTelemetrySnapshot(nowMs);
  const trafficSummary = buildTrafficSummary(env, isolateMetrics, countryInfo);

  const coreHealthy = dbOk && authOk;
  return {
    ok: true,
    apiVersion: API_VERSION,
    status: coreHealthy ? 'operational' : (dbOk || vaultOk || webConfigReady ? 'degraded' : 'operational'),
    service: 'ADMxTV Serverless API (ipxtv)',
    worker: 'ipxtv',
    runtime: 'cloudflare-worker',
    colo,
    country: countryInfo.code,
    countryName: countryInfo.name,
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
    isolateMetrics,
    trafficSummary,
    securityPosture,
    assetHealth,
    services,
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

function renderLogoSvg() {
  return `<svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <defs><linearGradient id="ipxLogoG" x1="0" y1="0" x2="32" y2="32"><stop stop-color="#38d6ff"/><stop offset="1" stop-color="#b07cff"/></linearGradient></defs>
    <path d="M8 6.5L25.5 16L8 25.5V6.5Z" stroke="url(#ipxLogoG)" stroke-width="2.6" stroke-linejoin="round" fill="rgba(56,214,255,0.14)"/>
    <path d="M13 12.2L20 16L13 19.8V12.2Z" fill="#2ee89e"/>
  </svg>`;
}

function renderGlobeSvg(className, gradId) {
  return `<svg class="${className}" viewBox="0 0 420 200" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="${gradId}" cx="50%" cy="100%" r="72%">
        <stop offset="0%" stop-color="#38d6ff" stop-opacity="0.46"/>
        <stop offset="52%" stop-color="#3b82f6" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#b07cff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="210" cy="215" rx="195" ry="155" fill="url(#${gradId})" stroke="#38d6ff" stroke-opacity="0.45" stroke-width="1.4"/>
    <ellipse cx="210" cy="215" rx="135" ry="155" stroke="#38d6ff" stroke-opacity="0.24" stroke-dasharray="4 6"/>
    <ellipse cx="210" cy="215" rx="70" ry="155" stroke="#b07cff" stroke-opacity="0.26" stroke-dasharray="3 5"/>
    <path d="M35 155 Q210 112 385 155" stroke="#2ee89e" stroke-opacity="0.34" stroke-width="1.2"/>
    <path d="M68 118 Q210 82 352 118" stroke="#38d6ff" stroke-opacity="0.28" stroke-width="1.1"/>
    <circle cx="150" cy="122" r="3" fill="#2ee89e"/><circle cx="268" cy="112" r="3.4" fill="#38d6ff"/><circle cx="315" cy="144" r="2.6" fill="#b07cff"/>
  </svg>`;
}

function renderTopologySvg() {
  return `<svg class="topo-canvas" viewBox="0 0 760 330" role="img" aria-label="Interactive live network topology graph">
    <defs>
      <linearGradient id="edgeCyan" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#38d6ff"/><stop offset="1" stop-color="#2ee89e"/></linearGradient>
      <linearGradient id="edgeMag" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#38d6ff"/><stop offset="1" stop-color="#b07cff"/></linearGradient>
    </defs>
    <!-- Animated bi-directional packet trails -->
    <path class="topo-edge pulse" d="M 105 165 C 165 165, 195 165, 270 165" stroke="url(#edgeCyan)"/>
    <path class="topo-edge pulse rev" d="M 105 165 C 185 110, 210 86, 270 86" stroke="#38d6ff"/>
    <path class="topo-edge pulse" d="M 270 165 C 335 165, 365 88, 450 88" stroke="url(#edgeCyan)"/>
    <path class="topo-edge pulse rev" d="M 270 165 C 340 165, 380 165, 450 165" stroke="url(#edgeMag)"/>
    <path class="topo-edge pulse" d="M 270 165 C 340 165, 370 246, 450 246" stroke="url(#edgeMag)"/>
    <path class="topo-edge pulse" d="M 450 88 C 530 88, 565 104, 650 104" stroke="#2ee89e"/>
    <path class="topo-edge pulse rev" d="M 450 165 C 530 165, 565 104, 650 104" stroke="#38d6ff"/>
    <path class="topo-edge pulse" d="M 450 246 C 530 246, 565 224, 650 224" stroke="#b07cff"/>
    <path class="topo-edge pulse rev" d="M 270 86 C 345 86, 375 88, 450 88" stroke="#38d6ff"/>

    <!-- Nodes -->
    <g class="topo-node" data-node-id="edge" tabindex="0" transform="translate(105,165)">
      <circle class="node-ring" r="32" fill="rgba(56,214,255,0.12)" stroke="#2ee89e" stroke-width="2.4"/>
      <text y="5" text-anchor="middle" fill="#eaf3ff" font-size="13" font-weight="900" font-family="ui-monospace,monospace">POP</text>
      <text y="52" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">Edge POP</text>
    </g>
    <g class="topo-node" data-node-id="playlist" tabindex="0" transform="translate(270,86)">
      <circle class="node-ring" r="28" fill="rgba(56,214,255,0.12)" stroke="#38d6ff" stroke-width="2.2"/>
      <text y="5" text-anchor="middle" fill="#eaf3ff" font-size="12" font-weight="900" font-family="ui-monospace,monospace">M3U</text>
      <text y="47" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">Playlist Engine</text>
    </g>
    <g class="topo-node selected" data-node-id="core" tabindex="0" transform="translate(270,165)">
      <circle class="node-ring" r="38" fill="rgba(56,214,255,0.18)" stroke="#2ee89e" stroke-width="3"/>
      <text y="5" text-anchor="middle" fill="#eaf3ff" font-size="13" font-weight="900" font-family="ui-monospace,monospace">IPxTV</text>
      <text y="56" text-anchor="middle" fill="var(--cyan)" font-size="11.5" font-weight="800">Core Worker</text>
    </g>
    <g class="topo-node" data-node-id="cache" tabindex="0" transform="translate(450,88)">
      <circle class="node-ring" r="30" fill="rgba(46,232,158,0.14)" stroke="#2ee89e" stroke-width="2.4"/>
      <text y="5" text-anchor="middle" fill="#eaf3ff" font-size="11.5" font-weight="900" font-family="ui-monospace,monospace">CACHE</text>
      <text y="49" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">Hybrid Cache</text>
    </g>
    <g class="topo-node" data-node-id="auth" tabindex="0" transform="translate(450,165)">
      <circle class="node-ring" r="30" fill="rgba(176,124,255,0.16)" stroke="#b07cff" stroke-width="2.4"/>
      <text y="5" text-anchor="middle" fill="#eaf3ff" font-size="11.5" font-weight="900" font-family="ui-monospace,monospace">AUTH</text>
      <text y="49" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">JWT &amp; OIDC</text>
    </g>
    <g class="topo-node" data-node-id="vault" tabindex="0" transform="translate(450,246)">
      <circle class="node-ring" r="30" fill="rgba(176,124,255,0.15)" stroke="#b07cff" stroke-width="2.4"/>
      <text y="5" text-anchor="middle" fill="#eaf3ff" font-size="11" font-weight="900" font-family="ui-monospace,monospace">VAULT</text>
      <text y="49" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">TG Vault v2</text>
    </g>
    <g class="topo-node" data-node-id="db" tabindex="0" transform="translate(650,104)">
      <circle class="node-ring" r="32" fill="rgba(56,214,255,0.14)" stroke="#2ee89e" stroke-width="2.4"/>
      <text y="5" text-anchor="middle" fill="#eaf3ff" font-size="12" font-weight="900" font-family="ui-monospace,monospace">DB</text>
      <text y="51" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">Firestore REST</text>
    </g>
    <g class="topo-node" data-node-id="bot" tabindex="0" transform="translate(650,224)">
      <circle class="node-ring" r="28" fill="rgba(236,72,153,0.14)" stroke="#ec4899" stroke-width="2.2"/>
      <text y="5" text-anchor="middle" fill="#eaf3ff" font-size="12" font-weight="900" font-family="ui-monospace,monospace">BOT</text>
      <text y="47" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">Telegram Bot</text>
    </g>
  </svg>`;
}

function renderRingCard({ id, valId, label, i18nKey, pct, stroke, group }) {
  const clean = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const c = 2 * Math.PI * 26;
  const offset = (c * (1 - clean / 100)).toFixed(1);
  return `<button type="button" class="ring-card" data-ring-group="${escapeHtml(group)}" aria-label="Highlight ${escapeHtml(label)} services">
    <svg class="ring-svg" viewBox="0 0 68 68" aria-hidden="true">
      <circle cx="34" cy="34" r="26" fill="none" stroke="rgba(135,163,196,0.22)" stroke-width="6"/>
      <circle id="${id}" cx="34" cy="34" r="26" fill="none" stroke="${stroke}" stroke-width="6"
        stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset}"
        transform="rotate(-90 34 34)"/>
      <text id="${valId}" x="34" y="38" text-anchor="middle" fill="currentColor" font-size="12" font-weight="900" font-family="ui-monospace,monospace">${clean}%</text>
    </svg>
    <span class="ring-lbl" data-i18n="${i18nKey}">${escapeHtml(label)}</span>
  </button>`;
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

  const fallbackCountry = resolveCountryInfo(request);
  const snap = healthSnapshot || {
    apiVersion: API_VERSION,
    status: 'operational',
    runtime: 'cloudflare-worker',
    colo: String((request && request.cf && request.cf.colo) || 'EDGE'),
    country: fallbackCountry.code,
    countryName: fallbackCountry.name,
    utcDate: toUtcDateKey(Date.now()),
    cacheTier: 'edge+ram',
    isolateMetrics: getIsolateTelemetrySnapshot(),
    securityPosture: buildSecurityPosture({ dbOk: false, authOk: false, vaultOk: false, redisConfigured: false, edgeCacheEnabled: true }),
    assetHealth: { serversPct: 100, dataCachePct: 70, authSecPct: 70 },
    services: { api: 'operational', db: 'checking', kv: 'operational', auth: 'checking', storage: 'checking', edge: 'operational' },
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
  const countryCode = String(snap.country || 'GLOBAL');
  const countryName = String(snap.countryName || 'Global Edge');
  const flag = countryFlagEmoji(countryCode);
  const utcDate = String(snap.utcDate || toUtcDateKey(Date.now()));
  const cacheTier = String(snap.cacheTier || 'edge+ram');
  const iso = snap.isolateMetrics || getIsolateTelemetrySnapshot();
  const sp = snap.securityPosture || { scorePct: 80, activeCount: 8, totalCount: 10, checks: [] };
  const ah = snap.assetHealth || { serversPct: 100, dataCachePct: 80, authSecPct: 80 };
  const services = snap.services || {};
  const details = snap.details || {};

  const serviceCards = [
    { key: 'api', code: 'API', name: 'Core API / SSR', fallbackDesc: 'REST + M3U + SSR Console' },
    { key: 'db', code: 'DB', name: 'Firestore DB', fallbackDesc: 'Backend REST connection' },
    { key: 'kv', code: 'CACHE', name: 'Hybrid Cache', fallbackDesc: 'Cloudflare Edge + RAM Cache' },
    { key: 'auth', code: 'AUTH', name: 'Authentication', fallbackDesc: 'Firebase JWT & Telegram OIDC' },
    { key: 'storage', code: 'VAULT', name: 'Telegram Vault', fallbackDesc: 'Envelope v2 chunked storage' },
    { key: 'edge', code: 'CDN', name: 'Edge Runtime', fallbackDesc: 'Cloudflare Edge V8 Isolate' }
  ].map((item) => {
    const val = String(services[item.key] || 'unknown').toLowerCase();
    const cls = statusClass(val);
    const desc = String(details[item.key] || item.fallbackDesc);
    return `<button type="button" class="service" data-service-key="${escapeHtml(item.key)}" aria-label="Inspect ${escapeHtml(item.name)}">
      <div class="svc-top">
        <div class="ico">${escapeHtml(item.code)}</div>
        <div style="min-width:0">
          <div class="servicename">${escapeHtml(item.name)}</div>
          <div class="servicedesc" id="${item.key}-desc">${escapeHtml(desc)}</div>
        </div>
      </div>
      <div class="svc-foot">
        <div class="state ${cls === 'ok' ? '' : cls}" id="${item.key}-state"><span class="dot"></span>${escapeHtml(val.toUpperCase())}</div>
        <span class="svc-cta">Inspect →</span>
      </div>
    </button>`;
  }).join('\n');

  const endpointRows = PUBLIC_ENDPOINT_CATALOG.map((ep) => {
    const methodCls = ep.method === 'GET' ? 'm-get' : (ep.method === 'POST' ? 'm-post' : 'm-all');
    const pathHtml = ep.linkable
      ? `<a class="ep-link" href="${escapeHtml(ep.path)}" target="_blank" rel="noopener noreferrer"><code>${escapeHtml(ep.path)}</code></a>`
      : `<code>${escapeHtml(ep.path)}</code>`;
    const searchHay = `${ep.method} ${ep.path} ${ep.auth} ${ep.desc}`.toLowerCase();
    return `<div class="ep-row" data-method="${escapeHtml(ep.method)}" data-auth="${escapeHtml(ep.auth)}" data-search="${escapeHtml(searchHay)}">
      <span class="ep-method ${methodCls}">${escapeHtml(ep.method)}</span>
      <div class="ep-main">${pathHtml}<small>${escapeHtml(ep.desc)}</small></div>
      <button type="button" class="copy-btn" data-copy="${escapeHtml(ep.path)}" data-i18n="copy">Copy</button>
    </div>`;
  }).join('\n');

  const secCards = (sp.checks || []).map((c) => `
    <button type="button" class="sec-item ${c.active ? '' : 'off'}" data-sec-id="${escapeHtml(c.id || c.label)}" data-sec-state="${c.active ? 'active' : 'pending'}">
      <span style="font-size:15px" aria-hidden="true">${c.active ? '🛡️' : '⏳'}</span>
      <b>${escapeHtml(c.label)}</b>
      <small>${c.active ? 'Active' : 'Pending'}</small>
    </button>`).join('');

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#040914">
<meta name="robots" content="index, follow">
<title>IPXTV CORE — Server Status</title>
<style>${renderStatusStyles()}${renderInteractiveEcosystemCss()}</style>
</head>
<body>
<div class="shell">
  <div class="sb-backdrop" id="sb-backdrop"></div>
  <aside class="sidebar" id="sidebar" aria-label="Primary status navigation">
    <div class="sb-brand">
      <div class="sb-logo">${renderLogoSvg()}</div>
      <h2>IPxTV</h2>
      <small>CORE STATUS v${escapeHtml(snap.apiVersion || API_VERSION)}</small>
    </div>
    <nav class="sb-nav">
      <a class="sb-link active" href="#dashboard"><span class="sb-ico">▣</span><span data-i18n="nav_dashboard">Dashboard</span></a>
      <a class="sb-link" href="#ecosystem"><span class="sb-ico">◈</span><span data-i18n="nav_eco">Live Ecosystem</span></a>
      <a class="sb-link" href="#topology"><span class="sb-ico">⬡</span><span data-i18n="nav_topology">Topology</span></a>
      <a class="sb-link" href="#services"><span class="sb-ico">⊞</span><span data-i18n="nav_services">Services</span></a>
      <a class="sb-link" href="#directory"><span class="sb-ico">⟨/⟩</span><span data-i18n="nav_api">API Directory</span></a>
      <a class="sb-link" href="#performance"><span class="sb-ico">∿</span><span data-i18n="nav_perf">Performance</span></a>
      <a class="sb-link" href="#office"><span class="sb-ico">⬢</span><span data-i18n="nav_office">3D Office</span></a>
      <a class="sb-link" href="#security"><span class="sb-ico">◈</span><span data-i18n="nav_security">Security</span></a>
      <a class="sb-link" href="#incidents"><span class="sb-ico">△</span><span data-i18n="nav_incidents">Incidents</span></a>
      <a class="sb-link" href="${escapeHtml(portalUrl)}" rel="noopener noreferrer"><span class="sb-ico">◎</span><span data-i18n="nav_about">About IPxTV</span></a>
    </nav>
    <div class="sb-foot">
      ${renderGlobeSvg('sb-globe', 'sbGlobeGrad')}
      <div>Powered by Cloudflare</div>
      <div>Created By <strong>@ABsUP</strong></div>
    </div>
  </aside>

  <div class="main">
    <header class="topbar">
      <div class="tb-left">
        <button type="button" class="menu-btn" id="menu-btn" aria-label="Toggle navigation menu">☰</button>
        <nav class="tb-nav" aria-label="Quick links">
          <a class="tb-link active" href="#dashboard" data-i18n="tb_home">Home</a>
          <a class="tb-link" href="#ecosystem" data-i18n="nav_eco">Live Ecosystem</a>
          <a class="tb-link" href="#services" data-i18n="nav_services">Services</a>
          <a class="tb-link" href="#directory" data-i18n="tb_docs">API Docs</a>
          <a class="tb-link" href="#office" data-i18n="nav_office">3D Office</a>
          <a class="tb-link" href="${escapeHtml(adminUrl)}" rel="noopener noreferrer" data-i18n="tb_support">Support</a>
        </nav>
      </div>
      <div class="tb-right">
        <label class="poll-wrap" for="poll-select">
          <span class="live-dot" id="poll-dot"></span>
          <span class="lbl" data-i18n="poll_label">Polling</span>
          <select id="poll-select" aria-label="Live polling interval">
            <option value="5000">5s</option>
            <option value="15000">15s</option>
            <option value="30000" selected>30s</option>
            <option value="60000">60s</option>
            <option value="0" data-i18n="poll_paused">Paused</option>
          </select>
        </label>
        <button type="button" class="ctrl-btn lang-btn" id="lang-toggle" aria-label="Switch language">EN / বাং</button>
        <button type="button" class="ctrl-btn" id="theme-toggle" aria-label="Toggle color theme">☀ Light</button>
        <button type="button" class="ctrl-btn" id="refresh" data-i18n="refresh">↻ Refresh</button>
        <a class="ctrl-btn brand-pill" href="${escapeHtml(portalUrl)}" rel="noopener noreferrer">IPxTV</a>
      </div>
    </header>

    <main class="content" id="dashboard">
      <section class="hero ${overallCls === 'ok' ? '' : overallCls}" id="hero-banner" aria-label="Global operational status">
        ${renderGlobeSvg('hero-globe', 'heroGlobeGrad')}
        <div class="hero-row">
          <div class="hero-main">
            <div class="hero-check" aria-hidden="true">${overallCls === 'ok' ? '✓' : (overallCls === 'down' ? '!' : '▲')}</div>
            <div style="min-width:0">
              <div class="hero-badge-text" id="overall">${escapeHtml(overallBadgeText)}</div>
              <h1 id="headline">${escapeHtml(overallHeadline)}</h1>
              <p id="updated">SSR rendered at ${escapeHtml(nowIso)} · Edge ${escapeHtml(colo)}</p>
            </div>
          </div>
          <button type="button" class="hero-edge" id="hero-edge-btn" aria-label="Inspect Edge POP telemetry">
            <span class="edge-flag" aria-hidden="true">${escapeHtml(flag)}</span>
            <div class="edge-meta">
              <small data-i18n="edge_loc">Edge Location</small>
              <strong id="edge-code">${escapeHtml(colo)}</strong>
              <span>${escapeHtml(countryName)}</span>
            </div>
          </button>
        </div>
        <div class="ssr-chips">
          <button type="button" class="chip" data-hero-chip="host">Host <strong>${escapeHtml(host)}</strong></button>
          <button type="button" class="chip" data-hero-chip="ssr">Render <strong>SSR + Live Sync</strong></button>
          <button type="button" class="chip" data-hero-chip="cache">Cache <strong>${escapeHtml(cacheTier)}</strong></button>
          <button type="button" class="chip" data-hero-chip="policy">Policy <strong>Strict CSP · HSTS</strong></button>
          <button type="button" class="chip" data-hero-chip="utc">UTC <strong>${escapeHtml(utcDate)}</strong></button>
          <button type="button" class="chip est" data-hero-chip="est">Est. 24h Traffic <strong id="hero-est-chip">~${escapeHtml(fmtCompact(iso.estimatedDailyRequests))}</strong></button>
        </div>
      </section>

      <section class="kpi-grid" aria-label="Live performance metrics">
        <button type="button" class="kpi" data-kpi="latency">
          <div class="kpi-top"><div class="kpi-ico">⚡</div><span class="kpi-lbl" data-i18n="kpi_latency">API Response Latency</span></div>
          <div class="kpi-bottom">
            <div style="min-width:0"><div class="kpi-val" id="latency">— ms</div><div class="kpi-sub">Live /api/health probe</div></div>
            <svg class="spark" viewBox="0 0 84 30" aria-hidden="true"><path id="spark-latency" d="M 0 22 L 84 12" fill="none" stroke="var(--cyan)" stroke-width="2.2" stroke-linecap="round"/></svg>
          </div>
        </button>
        <button type="button" class="kpi" data-kpi="runtime">
          <div class="kpi-top"><div class="kpi-ico green">▣</div><span class="kpi-lbl" data-i18n="kpi_runtime">Worker Success Rate</span></div>
          <div class="kpi-bottom">
            <div style="min-width:0"><div class="kpi-val" id="success-rate">${escapeHtml(String(iso.successRatePct ?? 100))}%</div><div class="kpi-sub">Cloudflare V8 Isolate</div></div>
            <svg class="spark" viewBox="0 0 84 30" aria-hidden="true"><path id="spark-runtime" d="M 0 18 L 84 6" fill="none" stroke="var(--green)" stroke-width="2.2" stroke-linecap="round"/></svg>
          </div>
        </button>
        <button type="button" class="kpi" data-kpi="requests">
          <div class="kpi-top"><div class="kpi-ico purple">◈</div><span class="kpi-lbl" data-i18n="kpi_requests">Isolate Requests</span></div>
          <div class="kpi-bottom">
            <div style="min-width:0"><div class="kpi-val" id="iso-reqs">${escapeHtml(fmtCompact(iso.requestsServed))}</div><div class="kpi-sub" id="iso-reqs-sub">Est. 24h: ~${escapeHtml(fmtCompact(iso.estimatedDailyRequests))}</div></div>
            <svg class="spark" viewBox="0 0 84 30" aria-hidden="true"><path id="spark-reqs" d="M 0 26 L 84 8" fill="none" stroke="var(--purple)" stroke-width="2.2" stroke-linecap="round"/></svg>
          </div>
        </button>
        <button type="button" class="kpi" data-kpi="lastcheck">
          <div class="kpi-top"><div class="kpi-ico yellow">◷</div><span class="kpi-lbl" data-i18n="kpi_last">Last Check</span></div>
          <div class="kpi-bottom">
            <div style="min-width:0"><div class="kpi-val" id="lastcheck" style="font-size:18px">SSR</div><div class="kpi-sub" id="session-sub">Tap to re-check now</div></div>
            <svg class="spark" viewBox="0 0 84 30" aria-hidden="true"><path id="spark-last" d="M 0 20 L 84 10" fill="none" stroke="var(--yellow)" stroke-width="2.2" stroke-linecap="round"/></svg>
          </div>
        </button>
      </section>

      ${renderInteractiveEcosystemSection(snap, env)}

      <section class="cyber-grid" id="topology">
        <div class="panel topo-panel">
          <div class="panel-head">
            <div class="panel-title">
              <h3 data-i18n="topo_title">Live Network Topology</h3>
              <small data-i18n="topo_sub">Real-time packet paths &amp; node health</small>
            </div>
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
              <button type="button" class="pill-badge" id="topo-motion-btn" aria-pressed="false">Pause Flow</button>
              <span class="pill-badge ok"><span class="live-dot"></span>Real-Time Status</span>
            </div>
          </div>
          ${renderTopologySvg()}
          <div class="topo-inspector" aria-live="polite">
            <div style="min-width:0"><strong id="insp-title">IPxTV Core Worker</strong><br><small id="insp-proto">Cloudflare V8 Isolate · SSR v2</small></div>
            <div class="insp-actions">
              <button type="button" class="pill-badge" id="insp-open-btn">Open Details →</button>
              <span class="pill-badge ok" id="insp-state">OPERATIONAL</span>
            </div>
          </div>
        </div>

        <div class="cyber-side">
          <div class="panel posture-card" id="posture-card" role="button" tabindex="0" aria-label="Open full security posture checklist">
            <div class="panel-head" style="margin-bottom:6px">
              <div class="panel-title"><h3 data-i18n="posture_title">Security Posture</h3></div>
              <span class="posture-score" id="posture-score">${escapeHtml(String(sp.scorePct))}% Secure</span>
            </div>
            <small style="color:var(--muted);font-family:var(--mono)" id="posture-sub">${escapeHtml(String(sp.activeCount))} / ${escapeHtml(String(sp.totalCount))} edge safeguards active</small>
            <svg class="posture-svg" viewBox="0 0 320 96" aria-hidden="true">
              <defs><linearGradient id="postG" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#b07cff"/><stop offset="0.55" stop-color="#38d6ff"/><stop offset="1" stop-color="#2ee89e"/></linearGradient></defs>
              <path d="M 0 76 C 40 62, 65 72, 105 52 C 145 34, 175 60, 215 38 C 255 18, 285 32, 320 14 L 320 96 L 0 96 Z" fill="url(#postG)" fill-opacity="0.18"/>
              <path d="M 0 76 C 40 62, 65 72, 105 52 C 145 34, 175 60, 215 38 C 255 18, 285 32, 320 14" fill="none" stroke="url(#postG)" stroke-width="2.6" stroke-linecap="round"/>
            </svg>
            <span class="posture-hint">View all ${escapeHtml(String(sp.totalCount))} safeguards →</span>
          </div>

          <div class="panel">
            <div class="panel-head" style="margin-bottom:10px">
              <div class="panel-title"><h3 data-i18n="asset_title">Asset Health</h3></div>
              <span class="pill-badge">Tap Ring</span>
            </div>
            <div class="rings-row">
              ${renderRingCard({ id: 'ring-servers', valId: 'ring-servers-val', label: 'Core & Edge', i18nKey: 'ring_servers', pct: ah.serversPct, stroke: 'var(--cyan)', group: 'servers' })}
              ${renderRingCard({ id: 'ring-data', valId: 'ring-data-val', label: 'Data & Cache', i18nKey: 'ring_data', pct: ah.dataCachePct, stroke: 'var(--purple)', group: 'data' })}
              ${renderRingCard({ id: 'ring-auth', valId: 'ring-auth-val', label: 'Auth & Sec', i18nKey: 'ring_auth', pct: ah.authSecPct, stroke: 'var(--green)', group: 'auth' })}
            </div>
          </div>
        </div>
      </section>

      <section class="mid-grid">
        <div class="panel" id="services">
          <div class="panel-head">
            <div class="panel-title"><h3 data-i18n="svc_title">Service Components</h3></div>
            <span class="pill-badge ${overallCls}" data-i18n="svc_sub">SSR pre-hydrated • Live sync</span>
          </div>
          <div class="services-grid">
            ${serviceCards}
          </div>
        </div>

        <div class="panel" id="directory">
          <div class="panel-head">
            <div class="panel-title"><h3 data-i18n="api_title">Public API &amp; Playlist Directory</h3></div>
            <a class="pill-badge" href="/health" target="_blank" rel="noopener noreferrer">JSON →</a>
          </div>
          <div class="ep-toolbar">
            <div class="ep-search-wrap">
              <input type="search" id="ep-search" class="ep-search" placeholder="Filter endpoints (/health, m3u, auth…)" aria-label="Search API endpoints">
              <span class="pill-badge" id="ep-count">${PUBLIC_ENDPOINT_CATALOG.length}/${PUBLIC_ENDPOINT_CATALOG.length}</span>
            </div>
            <div class="ep-filters" role="group" aria-label="Filter API endpoints">
              <button type="button" class="filter-btn active" data-filter="all">ALL</button>
              <button type="button" class="filter-btn" data-filter="GET">GET</button>
              <button type="button" class="filter-btn" data-filter="POST">POST</button>
              <button type="button" class="filter-btn" data-filter="protected">Protected</button>
            </div>
          </div>
          <div class="ep-list" id="ep-list">
            ${endpointRows}
            <div class="ep-empty" id="ep-empty" hidden>No matching endpoints found.</div>
          </div>
        </div>

        <div class="panel" id="performance">
          <div class="panel-head">
            <div class="panel-title"><h3 data-i18n="perf_title">Response Time History</h3></div>
            <button type="button" class="pill-badge" id="perf-probe-btn">↻ Probe Now</button>
          </div>
          <div class="perf-inner">
            <div>
              <div class="area-wrap">
                <div class="chart-tip" id="chart-tip">Recording…</div>
                <svg class="area-svg" id="area-svg" viewBox="0 0 420 150" preserveAspectRatio="none" aria-label="Response latency history chart"></svg>
              </div>
              <div class="chartlabels" style="margin-top:6px"><span id="chart-left">Waiting for samples</span><span>Now</span></div>
            </div>
            <div>
              <div style="font-size:11px;font-family:var(--mono);color:var(--muted);margin-bottom:6px" data-i18n="req_title">Request &amp; Status Overview</div>
              <div class="bars-wrap" id="req-bars" aria-label="Isolate status and cache distribution"></div>
              <div class="req-detail" id="req-detail">Tap any bar for percentage share</div>
            </div>
          </div>
        </div>
      </section>

      <section class="office-row" id="office">
        <div class="office-wrap" aria-label="Interactive 3D IPXTV office">
          <div class="office-head">
            <div>
              <div style="font-size:10px;font-family:var(--mono);color:var(--cyan);letter-spacing:1.8px;font-weight:800">INSIDE THE IPXTV OFFICE</div>
              <h3 data-i18n="office_title">IPxTV Technology Office (3D Live Workspace)</h3>
              <p data-i18n="office_desc">18 staff, Server Room, Coffee Corner, Coding, Email, Telegram and Call activity in real-time 3D.</p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <button type="button" id="office-reset-view" class="office-reset-btn">⟲ Wide View</button>
              <div class="office-live"><span class="live-dot"></span> 3D LIVE</div>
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
              <div class="office-stats-title"><span>Office Stats</span><small style="color:#2ee89e">18 Staff</small></div>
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
          <div class="departments">
            <button type="button" class="dept active" data-team="ops"><b>01 / Server &amp; Ops</b><small>Server Room &amp; Health</small></button>
            <button type="button" class="dept" data-team="dev"><b>02 / Dev &amp; Design</b><small>12 Staff Coding</small></button>
            <button type="button" class="dept" data-team="sec"><b>03 / Email &amp; Growth</b><small>Security &amp; Mail</small></button>
            <button type="button" class="dept" data-team="support"><b>04 / Call &amp; Telegram</b><small>Bot &amp; Support Desk</small></button>
          </div>
          <div class="dept-info" id="dept-info" aria-live="polite">Operations &amp; Server Room: সার্ভার র‍্যাকের LED, API latency এবং লাইভ সিস্টেম স্বাস্থ্য পর্যবেক্ষণ করে।</div>
        </div>

        <div class="panel" id="monitor-panel">
          <div class="panel-head">
            <div class="panel-title"><h3 data-i18n="mon_title">Monitor Details</h3></div>
            <span class="pill-badge">v${escapeHtml(snap.apiVersion || API_VERSION)}</span>
          </div>
          <div class="mon-list">
            <button type="button" class="region" data-mon-copy="${escapeHtml(host)}"><span>Target Host</span><strong>${escapeHtml(host)}</strong></button>
            <button type="button" class="region" data-mon-action="edge"><span>Edge POP</span><strong id="colo">${escapeHtml(colo)}</strong></button>
            <button type="button" class="region" data-mon-action="uptime"><span>Isolate Uptime</span><strong id="mon-uptime">${Math.max(1, Math.floor((Number(iso.uptimeSec) || 60) / 60))}m</strong></button>
            <button type="button" class="region" data-mon-action="requests"><span>Requests Served</span><strong id="mon-reqs">${escapeHtml(fmtCompact(iso.requestsServed))}</strong></button>
            <button type="button" class="region" data-mon-action="est"><span>Est. Daily Traffic <span class="est-tag">EST</span></span><strong id="mon-est-24h">~${escapeHtml(fmtCompact(iso.estimatedDailyRequests))}</strong></button>
            <button type="button" class="region" data-mon-action="cache"><span>Cache Hit Ratio</span><strong id="mon-cache-ratio">${escapeHtml(String(iso.cacheHitRatioPct || 0))}%</strong></button>
            <button type="button" class="region" data-mon-action="cache"><span>Cache Tier</span><strong>${escapeHtml(cacheTier)}</strong></button>
            <button type="button" class="region" data-mon-copy="/api/health"><span>JSON Health API</span><strong>/health · /api/health</strong></button>
            <button type="button" class="region" data-mon-action="refresh"><span>Last Result</span><strong id="result">SSR 200 (${escapeHtml(overallState.toUpperCase())})</strong></button>
          </div>
        </div>
      </section>

      <section class="bottom-grid">
        <div class="panel" id="incidents">
          <div class="panel-head">
            <div class="panel-title"><h3 data-i18n="inc_title">Incident Timeline</h3></div>
            <button type="button" class="pill-badge" id="inc-clear-btn">Clear Log</button>
          </div>
          <div class="ep-filters" role="group" aria-label="Filter incidents" style="margin-bottom:8px">
            <button type="button" class="filter-btn active" data-inc-filter="all">All</button>
            <button type="button" class="filter-btn" data-inc-filter="ok">OK</button>
            <button type="button" class="filter-btn" data-inc-filter="warn">Warn</button>
            <button type="button" class="filter-btn" data-inc-filter="down">Down</button>
          </div>
          <div class="inc-list" id="events">
            <button type="button" class="incident ${overallCls === 'ok' ? '' : overallCls}" data-inc-level="${overallCls}">
              <b>SSR snapshot served (${escapeHtml(overallState.toUpperCase())})</b>
              <p>POP ${escapeHtml(colo)} · UTC ${escapeHtml(utcDate)} · Cache ${escapeHtml(cacheTier)}</p>
            </button>
          </div>
        </div>

        <div class="panel" id="security">
          <div class="panel-head">
            <div class="panel-title"><h3 data-i18n="sec_title">Server-Side Standards &amp; Safeguards</h3></div>
            <span class="pill-badge ok">Strict CSP · HSTS</span>
          </div>
          <div class="ep-filters" role="group" aria-label="Filter safeguards" style="margin-bottom:8px">
            <button type="button" class="filter-btn active" data-sec-filter="all">All (${escapeHtml(String((sp.checks || []).length))})</button>
            <button type="button" class="filter-btn" data-sec-filter="active">Active (${escapeHtml(String(sp.activeCount))})</button>
            <button type="button" class="filter-btn" data-sec-filter="pending">Pending (${escapeHtml(String(Math.max(0, (sp.checks || []).length - (sp.activeCount || 0))))})</button>
          </div>
          <div class="sec-badges">
            ${secCards}
          </div>
        </div>

        <div class="promo-card">
          <div>
            <div style="font-size:10px;font-family:var(--mono);letter-spacing:1.6px;color:#38d6ff;font-weight:800">ADMxTV EDGE PLATFORM</div>
            <h3 data-i18n="promo_title">Next Generation IPTV Edge</h3>
            <p data-i18n="promo_desc">Zero-KV Hybrid Cache, Service Binding M3U delivery, and Telegram Envelope v2 Vault.</p>
          </div>
          <div class="promo-actions">
            <a class="ctrl-btn brand-pill" href="${escapeHtml(portalUrl)}/PlayList/" rel="noopener noreferrer">M3U Playlists</a>
            <a class="ctrl-btn" style="color:#fff;border-color:rgba(255,255,255,.25);background:rgba(255,255,255,.08)" href="/live/interactive" target="_blank" rel="noopener noreferrer">Live Map ↗</a>
            <a class="ctrl-btn" style="color:#fff;border-color:rgba(255,255,255,.25);background:rgba(255,255,255,.08)" href="/health" target="_blank" rel="noopener noreferrer">View /health JSON</a>
          </div>
        </div>
      </section>

      <footer class="footer">
        <span>IPXTV CORE STATUS v${escapeHtml(snap.apiVersion || API_VERSION)} • Powered by Cloudflare · Firebase · Telegram</span>
        <span>Created By <a href="${escapeHtml(portalUrl)}" rel="noopener noreferrer">@ABsUP</a> · <a href="${escapeHtml(adminUrl)}" rel="noopener noreferrer">Admin</a> · <span id="clock">—</span></span>
      </footer>
    </main>
  </div>
</div>
<div class="eco-tooltip" id="ecoTooltip" role="tooltip" aria-hidden="true"></div>
<div class="eco-backdrop" id="ecoBackdrop"></div>
<aside class="eco-drawer" id="ecoDrawer" role="dialog" aria-modal="true" aria-labelledby="ecoDrawerTitle" aria-hidden="true"></aside>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script>
${renderStatusClientScript(snap)}
${renderInteractiveEcosystemClientScript(snap, env)}
${renderOffice3dClientScript()}
</script>
</body>
</html>`;
}
