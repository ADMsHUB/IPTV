/**
 * Bounded, zero-allocation server-side runtime telemetry & security posture helpers
 * for the IPxTV Core SSR Status Console (ipxtv.xup.workers.dev).
 * All counters are fixed scalar numbers — no unbounded arrays or secret values.
 */
import { isRedisConfigured } from './hybridCache.js';

const ISOLATE_STARTED_AT_MS = Date.now();
const counters = {
  requestsTotal: 0,
  status2xx: 0,
  status4xx: 0,
  status5xx: 0,
  healthChecks: 0,
  playlistRequests: 0,
  cacheHits: 0
};

let cachedTrafficSummary = { expiresAtMs: 0, todayHits: 0, topCountry: '', source: 'isolate-estimate' };

const COUNTRY_NAMES = {
  BD: 'Bangladesh',
  IN: 'India',
  US: 'United States',
  GB: 'United Kingdom',
  SG: 'Singapore',
  DE: 'Germany',
  NL: 'Netherlands',
  FR: 'France',
  JP: 'Japan',
  KR: 'South Korea',
  AU: 'Australia',
  CA: 'Canada',
  AE: 'UAE',
  SA: 'Saudi Arabia',
  MY: 'Malaysia',
  PK: 'Pakistan',
  ID: 'Indonesia',
  TH: 'Thailand',
  VN: 'Vietnam',
  BR: 'Brazil'
};

export function resolveCountryInfo(request) {
  const raw = String((request && request.cf && request.cf.country) || '').trim().toUpperCase();
  const code = /^[A-Z]{2}$/.test(raw) && raw !== 'XX' && raw !== 'T1' ? raw : 'GLOBAL';
  const name = COUNTRY_NAMES[code] || (code === 'GLOBAL' ? 'Global Edge' : code);
  return { code, name };
}

export function recordRequestTelemetry({ status = 200, route = '/', cacheHit = false } = {}) {
  counters.requestsTotal += 1;
  if (status >= 500) counters.status5xx += 1;
  else if (status >= 400) counters.status4xx += 1;
  else counters.status2xx += 1;

  if (route === '/health' || route === '/api/health' || route === '/' || route === '/status') {
    counters.healthChecks += 1;
  }
  if (route === '/index.m3u' || route.startsWith('/iptv/') || route.startsWith('/p/')) {
    counters.playlistRequests += 1;
  }
  if (cacheHit) {
    counters.cacheHits += 1;
  }
}

export function resetTelemetryForTests() {
  counters.requestsTotal = 0;
  counters.status2xx = 0;
  counters.status4xx = 0;
  counters.status5xx = 0;
  counters.healthChecks = 0;
  counters.playlistRequests = 0;
  counters.cacheHits = 0;
  cachedTrafficSummary = { expiresAtMs: 0, todayHits: 0, topCountry: '', source: 'isolate-estimate' };
}

export function getIsolateTelemetrySnapshot(nowMs = Date.now()) {
  const uptimeSec = Math.max(1, Math.floor((nowMs - ISOLATE_STARTED_AT_MS) / 1000));
  const total = Math.max(1, counters.requestsTotal);
  const reqPerMin = Number(((counters.requestsTotal / uptimeSec) * 60).toFixed(1));
  const estimatedDailyRequests = Math.max(
    counters.requestsTotal,
    Math.round((counters.requestsTotal / Math.max(30, uptimeSec)) * 86400)
  );
  const successRatePct = Number(((counters.status2xx / total) * 100).toFixed(2));
  const cacheHitRatioPct = counters.requestsTotal > 0
    ? Number(((counters.cacheHits / counters.requestsTotal) * 100).toFixed(1))
    : 0;

  return {
    uptimeSec,
    requestsServed: counters.requestsTotal,
    status2xx: counters.status2xx,
    status4xx: counters.status4xx,
    status5xx: counters.status5xx,
    healthChecks: counters.healthChecks,
    playlistRequests: counters.playlistRequests,
    cacheHits: counters.cacheHits,
    reqPerMin,
    successRatePct,
    cacheHitRatioPct,
    estimatedDailyRequests,
    isEstimateDaily: true
  };
}

export function buildSecurityPosture({ dbOk, authOk, vaultOk, redisConfigured, edgeCacheEnabled }) {
  const checks = [
    { id: 'csp', label: 'Strict CSP', active: true, detail: 'default-src none · zero external origins' },
    { id: 'hsts', label: 'HSTS Preload', active: true, detail: 'max-age=31536000 · HTTPS enforced' },
    { id: 'frame', label: 'Frame Guard', active: true, detail: 'X-Frame-Options: DENY' },
    { id: 'referrer', label: 'No-Referrer', active: true, detail: 'Referrer-Policy: no-referrer' },
    { id: 'secrets', label: 'Secret Isolation', active: true, detail: 'Server-side Worker env only' },
    { id: 'cors', label: 'Allowlist CORS', active: true, detail: 'Explicit origin validation' },
    { id: 'db', label: 'Firestore Auth', active: Boolean(dbOk), detail: dbOk ? 'Service Account JWT ready' : 'Pending secret' },
    { id: 'auth', label: 'JWT + OIDC', active: Boolean(authOk), detail: authOk ? 'Firebase + Telegram verified' : 'Pending auth config' },
    { id: 'vault', label: 'Telegram Vault', active: Boolean(vaultOk), detail: vaultOk ? 'Envelope v2 encrypted chunks' : 'Pending bot secret' },
    { id: 'cache', label: 'Hybrid Cache', active: Boolean(redisConfigured || edgeCacheEnabled), detail: redisConfigured ? 'Redis + Edge + RAM' : 'Edge + RAM active' }
  ];
  const activeCount = checks.filter((c) => c.active).length;
  const scorePct = Math.round((activeCount / checks.length) * 100);
  return {
    scorePct,
    activeCount,
    totalCount: checks.length,
    checks
  };
}

export function buildAssetHealthRings(services = {}, securityPosture = { scorePct: 80 }) {
  const scoreOf = (val) => {
    const s = String(val || 'unknown').toLowerCase();
    if (['ok', 'online', 'healthy', 'operational', 'up'].includes(s)) return 100;
    if (['degraded', 'standby', 'checking', 'warn'].includes(s)) return 65;
    if (['unconfigured'].includes(s)) return 40;
    return 0;
  };
  const serversPct = Math.round((scoreOf(services.api) + scoreOf(services.edge)) / 2);
  const dataCachePct = Math.round((scoreOf(services.db) + scoreOf(services.kv) + scoreOf(services.storage)) / 3);
  const authSecPct = Math.round((scoreOf(services.auth) + Number(securityPosture.scorePct || 0)) / 2);
  return {
    serversPct,
    dataCachePct,
    authSecPct
  };
}

export function buildTrafficSummary(env, isolateMetrics, countryInfo) {
  const nowMs = Date.now();
  const hasRedis = isRedisConfigured(env);
  if (cachedTrafficSummary.expiresAtMs > nowMs) {
    return {
      source: cachedTrafficSummary.source,
      todayHits: cachedTrafficSummary.todayHits || isolateMetrics.estimatedDailyRequests,
      topCountry: cachedTrafficSummary.topCountry || countryInfo.code,
      isEstimate: cachedTrafficSummary.source !== 'firestore-cached',
      redisActive: hasRedis
    };
  }
  return {
    source: 'isolate-estimate',
    todayHits: isolateMetrics.estimatedDailyRequests,
    topCountry: countryInfo.code,
    isEstimate: true,
    redisActive: hasRedis
  };
}

export function setCachedTrafficSummary({ todayHits, topCountry, ttlMs = 60000 }) {
  cachedTrafficSummary = {
    expiresAtMs: Date.now() + ttlMs,
    todayHits: Math.max(0, Math.floor(Number(todayHits) || 0)),
    topCountry: String(topCountry || '').toUpperCase().slice(0, 8),
    source: 'firestore-cached'
  };
}
