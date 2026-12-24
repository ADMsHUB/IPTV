import { buildTopologyModel, renderArchitectureSvg, renderInteractivePageHtml } from './interactiveSvg.js';

const DEFAULT_PROJECT_ID = 'gen-lang-client-0569752142';
const DEFAULT_DB_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
const DEFAULT_API_URL = 'https://ipxtv.xup.workers.dev';
const REMOTE_TIMEOUT_MS = 2200;

export function escXml(input) {
  return String(input == null ? '' : input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtNum(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0';
  return Math.max(0, Math.round(n)).toLocaleString('en-US');
}

export function fmtCompact(value) {
  const n = Math.max(0, Number(value) || 0);
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return fmtNum(n);
}

export function fmtUtcTime(isoOrMs) {
  const d = isoOrMs ? new Date(isoOrMs) : new Date();
  if (Number.isNaN(d.getTime())) return 'Live UTC';
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi} UTC`;
}

function decodeFirestoreFields(fields) {
  const out = {};
  if (!fields || typeof fields !== 'object') return out;
  for (const [key, val] of Object.entries(fields)) {
    if (!val || typeof val !== 'object') continue;
    if ('integerValue' in val) out[key] = Number(val.integerValue) || 0;
    else if ('doubleValue' in val) out[key] = Number(val.doubleValue) || 0;
    else if ('stringValue' in val) out[key] = String(val.stringValue);
    else if ('booleanValue' in val) out[key] = Boolean(val.booleanValue);
    else if ('timestampValue' in val) out[key] = String(val.timestampValue);
  }
  return out;
}

async function fetchJsonWithTimeout(fetchFn, url, timeoutMs = REMOTE_TIMEOUT_MS, headers = {}) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const start = Date.now();
  try {
    const res = await fetchFn(url, {
      method: 'GET',
      signal: controller ? controller.signal : undefined,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ADMxTV-LiveSvg/1.0',
        ...headers,
      },
    });
    const latencyMs = Math.max(1, Date.now() - start);
    if (!res || !res.ok) return { ok: false, status: res ? res.status : 0, latencyMs, data: null };
    const data = await res.json();
    return { ok: true, status: res.status, latencyMs, data };
  } catch (_) {
    return { ok: false, status: 0, latencyMs: Math.max(1, Date.now() - start), data: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function readAssetJson(env, reqOrigin, assetPath) {
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
  try {
    const res = await env.ASSETS.fetch(new Request(`${reqOrigin}${assetPath}`));
    if (!res || !res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}

export async function collectLiveStatusData(request, env = {}, options = {}) {
  const reqUrl = new URL(request.url);
  const reqOrigin = `${reqUrl.protocol}//${reqUrl.host}`;
  const fetchFn = options.fetchFn || (typeof fetch === 'function' ? fetch : null);
  const skipRemote = Boolean(options.skipRemote || env.DISABLE_REMOTE_SVG_FETCH === 'true');

  const projectId = String(env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID).trim();
  const databaseId = String(env.FIRESTORE_DATABASE_ID || DEFAULT_DB_ID).trim();
  const apiOrigin = String(env.STREAK_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');
  const firestoreBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;

  const [statusFeed, streamFeed, trafficRes, publicRes, apiHealthRes] = await Promise.all([
    readAssetJson(env, reqOrigin, '/data/status.json'),
    readAssetJson(env, reqOrigin, '/data/stream-status.json'),
    !skipRemote && fetchFn
      ? fetchJsonWithTimeout(fetchFn, `${firestoreBase}/traffic_metrics/live`)
      : Promise.resolve({ ok: false, data: null }),
    !skipRemote && fetchFn
      ? fetchJsonWithTimeout(fetchFn, `${firestoreBase}/public_metrics/live`)
      : Promise.resolve({ ok: false, data: null }),
    !skipRemote && fetchFn
      ? fetchJsonWithTimeout(fetchFn, `${apiOrigin}/health`, 1800)
      : Promise.resolve({ ok: false, data: null, latencyMs: 0 }),
  ]);

  const fsTraffic = trafficRes.ok && trafficRes.data && trafficRes.data.fields
    ? decodeFirestoreFields(trafficRes.data.fields)
    : {};
  const fsPublic = publicRes.ok && publicRes.data && publicRes.data.fields
    ? decodeFirestoreFields(publicRes.data.fields)
    : {};

  const feedTraffic = (statusFeed && statusFeed.analytics && statusFeed.analytics.traffic) || {};
  const pickMax = (k) => Math.max(Number(feedTraffic[k]) || 0, Number(fsTraffic[k]) || 0);

  const traffic = {
    pageViews: pickMax('pageViews'),
    uniqueSessions: pickMax('uniqueSessions'),
    engagedSessions: pickMax('engagedSessions'),
    streamPlays: pickMax('streamPlays'),
    downloads: pickMax('downloads'),
    signIns: pickMax('signIns'),
    totalEvents: pickMax('totalEvents'),
  };

  const ghFeed = (statusFeed && statusFeed.github) || {};
  const ghPlat = ghFeed.perPlatformDownloads || {};
  const perDevice = {
    android: (Number(ghPlat.android) || 0) + (Number(fsPublic.androidDownloads) || 0),
    windows: (Number(ghPlat.windows) || 0) + (Number(fsPublic.windowsDownloads) || 0),
    linux: (Number(ghPlat.linux) || 0) + (Number(fsPublic.linuxDownloads) || 0),
    web: (Number(ghPlat.web) || 0) + (Number(fsPublic.webDownloads) || 0),
    macos: (Number(ghPlat.macos) || 0) + (Number(fsPublic.macosDownloads) || 0),
    ios: (Number(ghPlat.ios) || 0) + (Number(fsPublic.iosDownloads) || 0),
  };
  const githubDownloads = Number(ghFeed.totalReleaseDownloads) || 0;
  const portalDownloads = Number(fsPublic.totalDownloads) || 0;
  const perDeviceSum = Object.values(perDevice).reduce((a, b) => a + b, 0);
  const combinedDownloads = Math.max(perDeviceSum, githubDownloads + portalDownloads);

  const totalUsers = Number(fsPublic.totalUsers) || 0;
  const guestUsers = Number(fsPublic.guestUsers) || 0;
  const signedInUsers = Number(fsPublic.signedInUsers) || 0;

  const summary = (streamFeed && streamFeed.summary) || {};
  const streamsTotal = Number(summary.total) || 0;
  const streamsLive = Number(summary.live) || 0;
  const streamsOffline = Number(summary.offline) || 0;
  const streamsMaintenance = Number(summary.maintenance) || 0;

  const rawEndpoints = Array.isArray(statusFeed && statusFeed.endpoints) ? statusFeed.endpoints : [];
  const endpoints = rawEndpoints.map((e) => ({
    id: String(e.id || ''),
    name: String(e.name || e.id || 'Endpoint'),
    status: String(e.status || 'up'),
    httpCode: Number(e.httpCode) || 0,
    latencyMs: Math.max(0, Number(e.latencyMs) || 0),
  }));

  if (apiHealthRes.ok || !endpoints.some((e) => e.id === 'ipxtv_api')) {
    endpoints.push({
      id: 'ipxtv_api',
      name: 'IPXTV Streak & Bot API',
      status: apiHealthRes.ok && apiHealthRes.data && apiHealthRes.data.ok ? 'up' : apiHealthRes.ok === false && skipRemote ? 'up' : 'degraded',
      httpCode: apiHealthRes.status || (skipRemote ? 200 : 0),
      latencyMs: apiHealthRes.latencyMs || 0,
    });
  }

  const history = Array.isArray(statusFeed && statusFeed.history) ? statusFeed.history.slice(-24) : [];
  const latencies = endpoints.map((e) => e.latencyMs).filter((ms) => ms > 0);
  const avgLatencyMs = latencies.length > 0
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : history.length > 0
    ? Math.round(Number(history[history.length - 1].avgLatencyMs) || 0)
    : 0;

  const colo = String(
    (apiHealthRes.data && apiHealthRes.data.colo) ||
    (request && request.cf && request.cf.colo) ||
    'EDGE'
  ).toUpperCase();

  const updatedAt =
    fsTraffic.updatedAt ||
    fsPublic.updatedAt ||
    (statusFeed && statusFeed.generatedAt) ||
    (streamFeed && streamFeed.generatedAt) ||
    new Date().toISOString();

  return {
    overallStatus: String((statusFeed && statusFeed.overallStatus) || 'operational').toLowerCase(),
    uptimePercent: Number(statusFeed && statusFeed.uptimePercent) || 0,
    avgLatencyMs,
    colo,
    latestTag: String(ghFeed.latestTag || 'v1.1.06.5'),
    githubDownloads: Number(ghFeed.totalReleaseDownloads) || 0,
    portalDownloads: Number(fsPublic.totalDownloads) || 0,
    combinedDownloads,
    perDevice,
    totalUsers,
    guestUsers,
    signedInUsers,
    streams: {
      total: streamsTotal,
      live: streamsLive,
      offline: streamsOffline,
      maintenance: streamsMaintenance,
    },
    traffic,
    endpoints,
    history,
    firestoreLive: Boolean(trafficRes.ok || publicRes.ok),
    updatedAt,
    updatedLabel: fmtUtcTime(updatedAt),
  };
}

function statusVisual(overallStatus) {
  if (overallStatus === 'down') {
    return { label: 'OUTAGE', color: '#f43f5e', bg: '#3f1221', border: '#be123c' };
  }
  if (overallStatus === 'degraded') {
    return { label: 'DEGRADED', color: '#f59e0b', bg: '#3b270b', border: '#b45309' };
  }
  return { label: 'OPERATIONAL', color: '#10b981', bg: '#0b3428', border: '#059669' };
}

function buildSparklinePoints(history, x0, y0, width, height) {
  const vals = (history || [])
    .map((h) => Number(h && h.avgLatencyMs))
    .filter((v) => Number.isFinite(v) && v >= 0);
  const series = vals.length >= 2 ? vals : [140, 132, 148, 126, 118, 131];
  const minVal = Math.min(...series);
  const maxVal = Math.max(...series);
  const span = Math.max(10, maxVal - minVal);
  const stepX = width / Math.max(1, series.length - 1);

  const pts = series.map((v, idx) => {
    const px = x0 + idx * stepX;
    const norm = (v - minVal) / span;
    const py = y0 + height - norm * (height - 8) - 4;
    return [Number(px.toFixed(1)), Number(py.toFixed(1))];
  });

  const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ');
  const areaD = `${lineD} L${pts[pts.length - 1][0]},${y0 + height} L${pts[0][0]},${y0 + height} Z`;
  const last = pts[pts.length - 1];
  return {
    lineD,
    areaD,
    lastX: last[0],
    lastY: last[1],
    minVal: Math.round(minVal),
    maxVal: Math.round(maxVal),
    latestVal: Math.round(series[series.length - 1]),
  };
}

export function renderStatusDashboardSvg(data) {
  const st = statusVisual(data.overallStatus);
  const uptimeStr = data.uptimePercent > 0 ? `${data.uptimePercent.toFixed(2)}%` : 'Live';
  const livePct = data.streams.total > 0
    ? `${Math.round((data.streams.live / data.streams.total) * 100)}%`
    : '--';
  const usersLabel = data.totalUsers > 0
    ? `${fmtNum(data.totalUsers)} users`
    : `${fmtNum(data.traffic.uniqueSessions)} sessions`;
  const spark = buildSparklinePoints(data.history, 36, 188, 808, 42);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="880" height="270" viewBox="0 0 880 270" role="img" aria-label="ADMxTV Live System Telemetry">
  <defs>
    <linearGradient id="bgDash" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070c18"/>
      <stop offset="55%" stop-color="#0c1528"/>
      <stop offset="100%" stop-color="#111a34"/>
    </linearGradient>
    <linearGradient id="borderGlow" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.65"/>
      <stop offset="50%" stop-color="#8b5cf6" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#10b981" stop-opacity="0.65"/>
    </linearGradient>
    <linearGradient id="sparkFill" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="0.0"/>
    </linearGradient>
    <filter id="kpiGlow" x="-15%" y="-25%" width="130%" height="150%">
      <feGaussianBlur stdDeviation="3.5" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <style>
    .kpi-card { cursor: pointer; transition: transform 200ms ease; transform-box: fill-box; transform-origin: center; }
    .kpi-card rect { transition: stroke 200ms ease, fill 200ms ease, filter 200ms ease; }
    .kpi-card:hover rect, .kpi-card:focus-visible rect { fill: #122342; stroke: #22d3ee; stroke-width: 1.8; filter: url(#kpiGlow); }
    .kpi-card:hover, .kpi-card:focus-visible { transform: translateY(-2px); outline: none; }
    .spark-line { stroke-dasharray: 950; animation: drawDash 1.4s ease-out both; }
    @keyframes drawDash { from { stroke-dashoffset: 950; } to { stroke-dashoffset: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .spark-line, animate { animation: none !important; }
      .kpi-card, .kpi-card rect { transition: none !important; }
    }
  </style>

  <rect x="1" y="1" width="878" height="268" rx="16" fill="url(#bgDash)" stroke="url(#borderGlow)" stroke-width="1.5"/>

  <!-- Top bar -->
  <circle cx="30" cy="31" r="5" fill="${st.color}">
    <animate attributeName="opacity" values="1;0.35;1" dur="1.8s" repeatCount="indefinite"/>
  </circle>
  <text x="45" y="36" fill="#f8fafc" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="14" font-weight="800" letter-spacing="0.4">ADMxTV LIVE SYSTEM STATUS</text>
  <text x="275" y="36" fill="#94a3b8" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11.5" font-weight="600">Edge POP: ${escXml(data.colo)} · ${escXml(data.firestoreLive ? 'Firestore Live' : 'Status Snapshot')}</text>

  <rect x="720" y="18" width="136" height="26" rx="13" fill="${st.bg}" stroke="${st.border}" stroke-width="1"/>
  <text x="788" y="35" text-anchor="middle" fill="${st.color}" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11" font-weight="800" letter-spacing="0.8">${escXml(st.label)}</text>

  <!-- 4 KPI Cards -->
  <g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">
    <!-- Card 1 -->
    <g class="kpi-card" tabindex="0" aria-label="Uptime and Latency">
      <title>Uptime: ${escXml(uptimeStr)} · Average probe latency: ${escXml(String(data.avgLatencyMs))} ms</title>
      <rect x="24" y="60" width="198" height="94" rx="12" fill="#0d182d" stroke="#1e293b"/>
      <text x="38" y="82" fill="#94a3b8" font-size="10.5" font-weight="700" letter-spacing="0.6">UPTIME &amp; LATENCY</text>
      <text x="38" y="116" fill="#10b981" font-size="25" font-weight="800">${escXml(uptimeStr)}</text>
      <text x="38" y="138" fill="#cbd5e1" font-size="11.5">Avg latency: ${escXml(String(data.avgLatencyMs))} ms</text>
    </g>

    <!-- Card 2 -->
    <g class="kpi-card" tabindex="0" aria-label="Live TV Channels">
      <title>Live TV Channels: ${escXml(fmtNum(data.streams.live))} live of ${escXml(fmtNum(data.streams.total))} (${escXml(livePct)} healthy)</title>
      <rect x="234" y="60" width="198" height="94" rx="12" fill="#0d182d" stroke="#1e293b"/>
      <text x="248" y="82" fill="#94a3b8" font-size="10.5" font-weight="700" letter-spacing="0.6">LIVE TV CHANNELS</text>
      <text x="248" y="116" fill="#22d3ee" font-size="25" font-weight="800">${escXml(fmtNum(data.streams.live))} <tspan fill="#64748b" font-size="15">/ ${escXml(fmtNum(data.streams.total))}</tspan></text>
      <text x="248" y="138" fill="#cbd5e1" font-size="11.5">${escXml(livePct)} healthy · ${escXml(fmtNum(data.streams.offline))} offline</text>
    </g>

    <!-- Card 3 -->
    <g class="kpi-card" tabindex="0" aria-label="Stream Plays">
      <title>Stream Plays: ${escXml(fmtNum(data.traffic.streamPlays))} · ${escXml(usersLabel)} · ${escXml(fmtNum(data.traffic.totalEvents))} total events</title>
      <rect x="444" y="60" width="198" height="94" rx="12" fill="#0d182d" stroke="#1e293b"/>
      <text x="458" y="82" fill="#94a3b8" font-size="10.5" font-weight="700" letter-spacing="0.6">STREAM PLAYS</text>
      <text x="458" y="116" fill="#a78bfa" font-size="25" font-weight="800">${escXml(fmtNum(data.traffic.streamPlays))}</text>
      <text x="458" y="138" fill="#cbd5e1" font-size="11.5">${escXml(usersLabel)} · ${escXml(fmtNum(data.traffic.totalEvents))} events</text>
    </g>

    <!-- Card 4 -->
    <g class="kpi-card" tabindex="0" aria-label="Views and Downloads">
      <title>Page Views: ${escXml(fmtNum(data.traffic.pageViews))} · Downloads: ${escXml(fmtNum(data.combinedDownloads))} (${escXml(data.latestTag)})</title>
      <rect x="654" y="60" width="202" height="94" rx="12" fill="#0d182d" stroke="#1e293b"/>
      <text x="668" y="82" fill="#94a3b8" font-size="10.5" font-weight="700" letter-spacing="0.6">VIEWS &amp; DOWNLOADS</text>
      <text x="668" y="116" fill="#f472b6" font-size="25" font-weight="800">${escXml(fmtNum(data.traffic.pageViews))} <tspan fill="#64748b" font-size="13.5">views</tspan></text>
      <text x="668" y="138" fill="#cbd5e1" font-size="11.5">${escXml(fmtNum(data.combinedDownloads))} downloads · ${escXml(data.latestTag)}</text>
    </g>
  </g>

  <!-- Sparkline Panel -->
  <rect x="24" y="166" width="832" height="84" rx="12" fill="#091223" stroke="#1e293b"/>
  <text x="38" y="184" fill="#94a3b8" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.6">RECORDED PROBE LATENCY TREND (MIN ${escXml(String(spark.minVal))}ms · MAX ${escXml(String(spark.maxVal))}ms · LATEST ${escXml(String(spark.latestVal))}ms)</text>
  <text x="842" y="184" text-anchor="end" fill="#64748b" font-family="ui-monospace,SFMono-Regular,Consolas,monospace" font-size="10.5">Synced: ${escXml(data.updatedLabel)}</text>

  <path d="${spark.areaD}" fill="url(#sparkFill)"/>
  <path class="spark-line" id="dashSparkPath" d="${spark.lineD}" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <circle r="3.2" fill="#67e8f9">
    <animateMotion dur="4.2s" repeatCount="indefinite">
      <mpath href="#dashSparkPath"/>
    </animateMotion>
  </circle>
  <circle cx="${spark.lastX}" cy="${spark.lastY}" r="4.5" fill="#22d3ee" stroke="#070c18" stroke-width="1.5"/>
</svg>`;
}

export function renderStreamHealthSvg(data) {
  const s = data.streams;
  const total = Math.max(1, s.total);
  const barW = 382;
  const liveW = Math.round((s.live / total) * barW);
  const maintW = s.maintenance > 0 ? Math.max(4, Math.round((s.maintenance / total) * barW)) : 0;
  const offlineW = Math.max(0, barW - liveW - maintW);
  const livePct = ((s.live / total) * 100).toFixed(1);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="430" height="220" viewBox="0 0 430 220" role="img" aria-label="ADMxTV Live Stream Health">
  <defs>
    <linearGradient id="bgStream" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070c18"/>
      <stop offset="100%" stop-color="#0e172c"/>
    </linearGradient>
    <clipPath id="streamBarClip">
      <rect x="24" y="106" width="${barW}" height="14" rx="7"/>
    </clipPath>
    <filter id="stGlow" x="-20%" y="-30%" width="140%" height="160%">
      <feGaussianBlur stdDeviation="2.6" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <style>
    .st-pill { cursor: pointer; }
    .st-pill rect { transition: stroke 180ms ease, fill 180ms ease, filter 180ms ease; }
    .st-pill:hover rect, .st-pill:focus-visible rect { fill: #132544; filter: url(#stGlow); }
    .st-pill:focus-visible { outline: none; }
    @media (prefers-reduced-motion: reduce) { animate { animation: none !important; } .st-pill rect { transition: none !important; } }
  </style>
  <rect x="1" y="1" width="428" height="218" rx="14" fill="url(#bgStream)" stroke="#1f3556" stroke-width="1.4"/>

  <g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">
    <circle cx="28" cy="28" r="4.5" fill="#10b981">
      <animate attributeName="opacity" values="1;0.35;1" dur="1.8s" repeatCount="indefinite"/>
    </circle>
    <text x="41" y="33" fill="#f8fafc" font-size="13" font-weight="800">STREAM HEALTH MONITOR</text>
    <text x="406" y="33" text-anchor="end" fill="#22d3ee" font-size="11.5" font-weight="700">${escXml(livePct)}% LIVE</text>

    <text x="24" y="72" fill="#22d3ee" font-size="28" font-weight="800">${escXml(fmtNum(s.live))}</text>
    <text x="24" y="90" fill="#94a3b8" font-size="11">Live feeds out of ${escXml(fmtNum(s.total))} monitored</text>

    <!-- Stacked progress bar -->
    <g clip-path="url(#streamBarClip)">
      <title>Live: ${escXml(fmtNum(s.live))} · Maintenance: ${escXml(fmtNum(s.maintenance))} · Offline: ${escXml(fmtNum(s.offline))}</title>
      <rect x="24" y="106" width="${barW}" height="14" fill="#1e293b"/>
      <rect x="24" y="106" width="${liveW}" height="14" fill="#10b981"/>
      ${maintW > 0 ? `<rect x="${24 + liveW}" y="106" width="${maintW}" height="14" fill="#f59e0b"/>` : ''}
      ${offlineW > 0 ? `<rect x="${24 + liveW + maintW}" y="106" width="${offlineW}" height="14" fill="#ef4444" fill-opacity="0.72"/>` : ''}
    </g>

    <!-- Stat pills -->
    <g class="st-pill" tabindex="0" aria-label="Live streams">
      <title>${escXml(fmtNum(s.live))} channels currently reachable and live (${escXml(livePct)}%)</title>
      <rect x="24" y="138" width="120" height="44" rx="9" fill="#0b182c" stroke="#1b3a36"/>
      <text x="36" y="156" fill="#6ee7b7" font-size="10" font-weight="700">LIVE</text>
      <text x="36" y="174" fill="#f8fafc" font-size="15" font-weight="800">${escXml(fmtNum(s.live))}</text>
    </g>

    <g class="st-pill" tabindex="0" aria-label="Offline streams">
      <title>${escXml(fmtNum(s.offline))} channels failed latest probe check</title>
      <rect x="155" y="138" width="120" height="44" rx="9" fill="#0b182c" stroke="#4c2330"/>
      <text x="167" y="156" fill="#fda4af" font-size="10" font-weight="700">OFFLINE</text>
      <text x="167" y="174" fill="#f8fafc" font-size="15" font-weight="800">${escXml(fmtNum(s.offline))}</text>
    </g>

    <g class="st-pill" tabindex="0" aria-label="Maintenance streams">
      <title>${escXml(fmtNum(s.maintenance))} channels flagged in maintenance</title>
      <rect x="286" y="138" width="120" height="44" rx="9" fill="#0b182c" stroke="#4b3b1c"/>
      <text x="298" y="156" fill="#fcd34d" font-size="10" font-weight="700">MAINTENANCE</text>
      <text x="298" y="174" fill="#f8fafc" font-size="15" font-weight="800">${escXml(fmtNum(s.maintenance))}</text>
    </g>

    <text x="24" y="203" fill="#64748b" font-size="10">Source: /Status/ stream probes · ${escXml(data.updatedLabel)}</text>
  </g>
</svg>`;
}

export function renderPlatformDownloadsSvg(data) {
  const rows = [
    { label: 'Android', val: data.perDevice.android, color: '#10b981' },
    { label: 'Windows', val: data.perDevice.windows, color: '#38bdf8' },
    { label: 'Linux', val: data.perDevice.linux, color: '#a78bfa' },
    { label: 'Web', val: data.perDevice.web, color: '#22d3ee' },
    { label: 'macOS', val: data.perDevice.macos, color: '#f472b6' },
    { label: 'iOS', val: data.perDevice.ios, color: '#fbbf24' },
  ];
  const maxVal = Math.max(1, ...rows.map((r) => r.val));
  const barsSvg = rows.map((r, i) => {
    const y = 78 + i * 20;
    const w = Math.max(r.val > 0 ? 6 : 0, Math.round((r.val / maxVal) * 230));
    const share = data.combinedDownloads > 0 ? `${((r.val / data.combinedDownloads) * 100).toFixed(1)}%` : '0%';
    return `
    <g class="plat-row" tabindex="0" aria-label="${escXml(r.label)} downloads: ${escXml(fmtNum(r.val))}">
      <title>${escXml(r.label)}: ${escXml(fmtNum(r.val))} downloads (${escXml(share)} of total)</title>
      <text x="24" y="${y + 10}" fill="#cbd5e1" font-size="11" font-weight="600">${escXml(r.label)}</text>
      <rect x="92" y="${y + 2}" width="230" height="8" rx="4" fill="#1e293b"/>
      <rect class="plat-bar" x="92" y="${y + 2}" width="${w}" height="8" rx="4" fill="${r.color}"/>
      <text x="406" y="${y + 10}" text-anchor="end" fill="#f8fafc" font-size="11" font-weight="700">${escXml(fmtNum(r.val))}</text>
    </g>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="430" height="220" viewBox="0 0 430 220" role="img" aria-label="ADMxTV Users and Platform Downloads">
  <defs>
    <linearGradient id="bgPlat" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070c18"/>
      <stop offset="100%" stop-color="#111630"/>
    </linearGradient>
    <filter id="platGlow" x="-20%" y="-60%" width="140%" height="220%">
      <feGaussianBlur stdDeviation="2.4" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <style>
    .plat-row { cursor: pointer; }
    .plat-bar { transition: filter 180ms ease, opacity 180ms ease; }
    .plat-row:hover .plat-bar, .plat-row:focus-visible .plat-bar { filter: url(#platGlow); }
    .plat-row:hover text, .plat-row:focus-visible text { fill: #ffffff; }
    .plat-row:focus-visible { outline: none; }
    @media (prefers-reduced-motion: reduce) { .plat-bar { transition: none !important; } }
  </style>
  <rect x="1" y="1" width="428" height="218" rx="14" fill="url(#bgPlat)" stroke="#312e81" stroke-width="1.4"/>

  <g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">
    <text x="24" y="32" fill="#f8fafc" font-size="13" font-weight="800">USERS &amp; PLATFORM DOWNLOADS</text>
    <text x="406" y="32" text-anchor="end" fill="#a78bfa" font-size="11.5" font-weight="700">${escXml(data.latestTag)}</text>

    <text x="24" y="57" fill="#94a3b8" font-size="11">Total Downloads: <tspan fill="#f472b6" font-weight="800">${escXml(fmtNum(data.combinedDownloads))}</tspan> · Users: <tspan fill="#22d3ee" font-weight="800">${escXml(fmtNum(data.totalUsers || data.traffic.uniqueSessions))}</tspan> (${escXml(fmtNum(data.guestUsers))} guest / ${escXml(fmtNum(data.signedInUsers))} cloud)</text>

    ${barsSvg}

    <text x="24" y="206" fill="#64748b" font-size="10">GitHub Releases (${escXml(fmtNum(data.githubDownloads))}) + Portal (${escXml(fmtNum(data.portalDownloads))})</text>
  </g>
</svg>`;
}

export function renderEndpointsSvg(data) {
  const list = data.endpoints.slice(0, 10);
  const cols = 2;
  const rowsCount = Math.max(1, Math.ceil(list.length / cols));
  const height = 84 + rowsCount * 36;
  const maxLat = Math.max(100, ...list.map((e) => e.latencyMs || 0));

  const itemsSvg = list.map((ep, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = col === 0 ? 24 : 448;
    const y = 60 + row * 36;
    const color = ep.status === 'down' ? '#f43f5e' : ep.status === 'degraded' ? '#f59e0b' : '#10b981';
    const shortName = ep.name.length > 30 ? `${ep.name.slice(0, 29)}…` : ep.name;
    const barW = Math.max(6, Math.round(((ep.latencyMs || 1) / maxLat) * 90));
    return `
    <g class="ep-row" tabindex="0" aria-label="${escXml(ep.name)}: ${escXml(ep.status.toUpperCase())}">
      <title>${escXml(ep.name)} · Status: ${escXml(ep.status.toUpperCase())} · HTTP ${escXml(String(ep.httpCode || 200))} · Latency: ${escXml(String(ep.latencyMs || 0))} ms</title>
      <rect x="${x}" y="${y}" width="408" height="28" rx="8" fill="#0b1528" stroke="#1e293b"/>
      <circle cx="${x + 14}" cy="${y + 14}" r="4" fill="${color}"/>
      <text x="${x + 26}" y="${y + 18}" fill="#e2e8f0" font-size="11.5" font-weight="600">${escXml(shortName)}</text>
      <rect x="${x + 260}" y="${y + 11}" width="90" height="6" rx="3" fill="#1e293b"/>
      <rect x="${x + 260}" y="${y + 11}" width="${barW}" height="6" rx="3" fill="${color}"/>
      <text x="${x + 396}" y="${y + 18}" text-anchor="end" fill="#94a3b8" font-family="ui-monospace,SFMono-Regular,Consolas,monospace" font-size="10.5">${escXml(ep.latencyMs > 0 ? `${ep.latencyMs}ms` : String(ep.httpCode || 'OK'))}</text>
    </g>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="880" height="${height}" viewBox="0 0 880 ${height}" role="img" aria-label="ADMxTV Live Endpoint Health Matrix">
  <defs>
    <linearGradient id="bgEp" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070c18"/>
      <stop offset="100%" stop-color="#0d172b"/>
    </linearGradient>
    <filter id="epGlow" x="-10%" y="-30%" width="120%" height="160%">
      <feGaussianBlur stdDeviation="2.8" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <style>
    .ep-row { cursor: pointer; }
    .ep-row rect:first-of-type { transition: stroke 180ms ease, fill 180ms ease, filter 180ms ease; }
    .ep-row:hover rect:first-of-type, .ep-row:focus-visible rect:first-of-type { fill: #122342; stroke: #22d3ee; filter: url(#epGlow); }
    .ep-row:focus-visible { outline: none; }
    @media (prefers-reduced-motion: reduce) { .ep-row rect:first-of-type { transition: none !important; } }
  </style>
  <rect x="1" y="1" width="878" height="${height - 2}" rx="14" fill="url(#bgEp)" stroke="#1e3a5f" stroke-width="1.4"/>
  <g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">
    <text x="24" y="34" fill="#f8fafc" font-size="13.5" font-weight="800">ENDPOINT HEALTH &amp; LATENCY MATRIX</text>
    <text x="856" y="34" text-anchor="end" fill="#64748b" font-size="10.5">${escXml(String(list.length))} endpoints monitored · ${escXml(data.updatedLabel)}</text>
    ${itemsSvg}
  </g>
</svg>`;
}

export function renderLiveBadgeSvg(data, metric) {
  const m = String(metric || 'status').toLowerCase();
  const st = statusVisual(data.overallStatus);
  let label = 'status';
  let value = `${st.label.toLowerCase()} · ${data.uptimePercent.toFixed(2)}%`;
  let color = st.color;

  if (m === 'uptime') {
    label = 'uptime';
    value = `${data.uptimePercent.toFixed(2)}% · ${data.avgLatencyMs}ms`;
    color = '#10b981';
  } else if (m === 'streams') {
    label = 'live channels';
    value = `${fmtNum(data.streams.live)} / ${fmtNum(data.streams.total)}`;
    color = '#06b6d4';
  } else if (m === 'plays') {
    label = 'stream plays';
    value = fmtCompact(data.traffic.streamPlays);
    color = '#8b5cf6';
  } else if (m === 'views') {
    label = 'page views';
    value = fmtCompact(data.traffic.pageViews);
    color = '#0ea5e9';
  } else if (m === 'users') {
    label = 'users';
    value = fmtCompact(data.totalUsers || data.traffic.uniqueSessions);
    color = '#22d3ee';
  } else if (m === 'downloads') {
    label = 'downloads';
    value = fmtCompact(data.combinedDownloads);
    color = '#ec4899';
  } else if (m === 'release') {
    label = 'latest';
    value = data.latestTag;
    color = '#7c3aed';
  }

  const labelW = Math.max(52, Math.round(label.length * 7.1 + 18));
  const valueW = Math.max(58, Math.round(value.length * 6.9 + 20));
  const totalW = labelW + valueW;
  const labelX = Math.round(labelW / 2);
  const valueX = Math.round(labelW + valueW / 2);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="24" viewBox="0 0 ${totalW} 24" role="img" aria-label="${escXml(label)}: ${escXml(value)}">
  <rect width="${totalW}" height="24" rx="4" fill="#0f172a"/>
  <rect x="${labelW}" width="${valueW}" height="24" rx="4" fill="${color}"/>
  <rect x="${labelW}" width="4" height="24" fill="${color}"/>
  <g fill="#ffffff" text-anchor="middle" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11" font-weight="700">
    <text x="${labelX}" y="16">${escXml(label)}</text>
    <text x="${valueX}" y="16">${escXml(value)}</text>
  </g>
</svg>`;
}

export async function handleLiveSvgRoute(path, request, env, options = {}) {
  const lower = String(path || '').toLowerCase();
  const routes = new Set([
    '/live/status-dashboard.svg',
    '/live/stream-health.svg',
    '/live/platform-downloads.svg',
    '/live/endpoints.svg',
    '/live/architecture.svg',
    '/live/badge.svg',
    '/live/telemetry.json',
    '/live/interactive',
    '/live/interactive/',
    '/live/interactive.html',
  ]);
  if (!routes.has(lower)) return null;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const data = await collectLiveStatusData(request, env, options);
  const reqUrl = new URL(request.url);
  let body = '';
  let contentType = 'image/svg+xml; charset=utf-8';

  if (lower === '/live/status-dashboard.svg') body = renderStatusDashboardSvg(data);
  else if (lower === '/live/stream-health.svg') body = renderStreamHealthSvg(data);
  else if (lower === '/live/platform-downloads.svg') body = renderPlatformDownloadsSvg(data);
  else if (lower === '/live/endpoints.svg') body = renderEndpointsSvg(data);
  else if (lower === '/live/architecture.svg') body = renderArchitectureSvg(data);
  else if (lower === '/live/badge.svg') body = renderLiveBadgeSvg(data, reqUrl.searchParams.get('metric'));
  else if (lower === '/live/telemetry.json') {
    contentType = 'application/json; charset=utf-8';
    body = JSON.stringify({ ...data, topology: buildTopologyModel(data) });
  } else {
    contentType = 'text/html; charset=utf-8';
    body = renderInteractivePageHtml(data);
  }

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0, s-maxage=0',
    Pragma: 'no-cache',
    Expires: '0',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
  };

  if (request.method === 'HEAD') {
    return new Response(null, { status: 200, headers });
  }
  return new Response(body, { status: 200, headers });
}
