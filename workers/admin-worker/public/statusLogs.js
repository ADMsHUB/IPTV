// StatUS & LogS module for IPSTV CORE (ipstv.xup.workers.dev)
// Combines: (A) full live /Status dashboard design mirror, and
// (B) 100% of the migrated /Status/Log/ real-time audit, diff & site-watch console.
import { esc, safeHref, fmtNum } from './views.js';

const DATA_ORIGINS = ['https://axtv.xup.workers.dev', 'https://axtv.pages.dev'];
const REPO_OWNER = 'ADMsHUB';
const REPO_NAME = 'IPTV';
const AUTO_SWEEP_SEC = 60;

const MONITORED_ENDPOINTS = [
  { id: 'gh_home', name: 'Portal Home (/)', url: 'https://admshub.github.io/IPTV/' },
  { id: 'gh_web', name: 'WEB Player (/WEB)', url: 'https://admshub.github.io/IPTV/WEB/' },
  { id: 'gh_apps', name: 'App Downloads (/APPs)', url: 'https://admshub.github.io/IPTV/APPs/' },
  { id: 'gh_roadmap', name: 'RoadMap (/RoadMap)', url: 'https://admshub.github.io/IPTV/RoadMap/' },
  { id: 'gh_status', name: 'Status Hub (/Status)', url: 'https://admshub.github.io/IPTV/Status/' },
  { id: 'fb_home', name: 'Firebase Hosting', url: 'https://livefyiptv.web.app/' },
  { id: 'gh_api', name: 'GitHub Releases API', url: 'https://api.github.com/repos/ADMsHUB/IPTV/releases?per_page=1', cors: true },
  { id: 'hls_proxy', name: 'HLS Proxy Worker', url: 'https://white-meadow-5b0f.sksuruj345.workers.dev/' }
];

const WATCH_SITE_PATHS = [
  { route: '/', path: '/index.html' },
  { route: '/portal.js', path: '/portal.js' },
  { route: '/portal.css', path: '/portal.css' },
  { route: '/WEB/', path: '/WEB/index.html' },
  { route: '/app.js', path: '/app.js' },
  { route: '/Status/', path: '/Status/index.html' },
  { route: '/data/status.json', path: '/data/status.json' },
  { route: '/data/stream-status.json', path: '/data/stream-status.json' }
];

const DEVICE_META = [
  { key: 'android', label: 'Android / TV', color: '#10b981' },
  { key: 'windows', label: 'Windows', color: '#22d3ee' },
  { key: 'linux', label: 'Linux', color: '#8b5cf6' },
  { key: 'web', label: 'Web Suite', color: '#3b82f6' },
  { key: 'macos', label: 'macOS', color: '#ec4899' },
  { key: 'ios', label: 'iOS', color: '#f59e0b' }
];

const LOGIC_NODES = [
  { id: 'clients', label: 'Clients', tier: 'edge', x: 0.14, y: 0.28, desc: 'Web, /WEB, /TG Mini App, Desktop, iOS & Android apps.', epId: 'gh_home', color: '#22d3ee' },
  { id: 'edge', label: 'CF Workers', tier: 'edge', x: 0.38, y: 0.22, desc: 'axtv, ipstv & ipxtv Cloudflare edge Workers.', epId: 'gh_status', color: '#8b5cf6' },
  { id: 'proxy', label: 'HLS Proxy', tier: 'edge', x: 0.38, y: 0.68, desc: 'Adaptive stream relay & CORS proxy Worker.', epId: 'hls_proxy', color: '#ec4899' },
  { id: 'pages', label: 'GH / Hosting', tier: 'edge', x: 0.64, y: 0.24, desc: 'GitHub Pages, Cloudflare Pages & Firebase Hosting.', epId: 'fb_home', color: '#3b82f6' },
  { id: 'firestore', label: 'Firestore', tier: 'telemetry', x: 0.64, y: 0.68, desc: 'Real-time config, streaks, users & live_event_logs.', epId: 'gh_web', color: '#10b981' },
  { id: 'ci', label: 'GitHub CI', tier: 'telemetry', x: 0.87, y: 0.45, desc: 'Hourly probes, status.json, stream-status & change-logs.', epId: 'gh_api', color: '#f59e0b' }
];

const LOGIC_EDGES = [
  ['clients', 'edge'],
  ['clients', 'proxy'],
  ['edge', 'pages'],
  ['edge', 'firestore'],
  ['proxy', 'firestore'],
  ['pages', 'ci'],
  ['firestore', 'ci']
];

const $ = (id) => document.getElementById(id);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const sl = {
  inited: false,
  timerStarted: false,
  viewMode: 'both',
  adminData: null,
  statusFeed: null,
  streamFeed: null,
  ciSnapshot: null,
  browserProbes: new Map(),
  activeTelPoints: [],
  activeRtPoints: [],
  hiddenRtSeries: new Set(),
  selectedNodeId: null,
  netNodesScreen: [],
  // Logs state
  entryMap: new Map(),
  expandedIds: new Set(),
  commitDiffCache: new Map(),
  siteFingerprints: new Map(),
  lastEndpointState: new Map(),
  prevStreamSig: '',
  activeCat: 'all',
  activeSeverity: 'all',
  searchQuery: '',
  isPaused: false,
  buffered: 0,
  hydrated: false,
  countdownSec: AUTO_SWEEP_SEC,
  ghRateLimitUntil: 0,
  toastFn: () => {}
};

function fmtClock(msOrIso) {
  const d = new Date(msOrIso);
  if (Number.isNaN(d.getTime())) return '--';
  const now = new Date();
  const t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  if (d.toDateString() === now.toDateString()) return t;
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${t}`;
}

function fmtAgo(msOrIso) {
  const ms = new Date(msOrIso).getTime();
  if (!Number.isFinite(ms)) return '--';
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

async function sha256Prefix(text) {
  try {
    if (window.crypto && window.crypto.subtle && typeof TextEncoder === 'function') {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(digest)).slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (_) {}
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

async function fetchPublicJson(path) {
  for (const origin of DATA_ORIGINS) {
    try {
      const res = await fetch(`${origin}${path}?_sl=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) return await res.json();
    } catch (_) {}
  }
  return null;
}

async function probeEndpoint(ep) {
  const started = performance.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5500);
  try {
    const res = await fetch(ep.url, {
      method: 'GET',
      mode: ep.cors ? 'cors' : 'no-cors',
      cache: 'no-store',
      signal: ctrl.signal
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    const httpCode = res.type === 'opaque' ? 200 : res.status;
    const ok = res.type === 'opaque' || (res.status >= 200 && res.status < 405);
    const status = !ok ? 'down' : latencyMs >= 1600 ? 'degraded' : 'up';
    return { id: ep.id, status, httpCode, latencyMs };
  } catch (_) {
    return { id: ep.id, status: 'down', httpCode: 0, latencyMs: Math.max(1, Math.round(performance.now() - started)) };
  } finally {
    clearTimeout(timer);
  }
}

function renderSpark(svgId, values, color, w = 110, h = 34) {
  const svg = $(svgId);
  if (!svg) return;
  const clean = (Array.isArray(values) ? values : []).map(Number).filter(Number.isFinite);
  if (!clean.length) {
    svg.innerHTML = `<line x1="3" y1="${h / 2}" x2="${w - 3}" y2="${h / 2}" stroke="${color}" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="3 3"/>`;
    return;
  }
  const s = clean.length === 1 ? [clean[0], clean[0]] : clean;
  const min = Math.min(...s);
  const max = Math.max(...s);
  const span = Math.max(1, max - min);
  const pad = 5;
  const pts = s.map((v, i) => {
    const x = 3 + (i / (s.length - 1)) * (w - 6);
    const y = max === min ? h / 2 : pad + (h - pad * 2) * (1 - (v - min) / span);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const last = pts[pts.length - 1].split(',');
  svg.innerHTML = `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2.7" fill="${color}"/>`;
}

function renderShareBarSpark(svgId, parts) {
  const svg = $(svgId);
  if (!svg) return;
  const total = parts.reduce((a, p) => a + Math.max(0, Number(p.v || 0)), 0);
  if (total <= 0) return renderSpark(svgId, [], '#22d3ee');
  let x = 3;
  const rects = parts
    .filter((p) => Number(p.v) > 0)
    .map((p) => {
      const width = Math.max(2, (Number(p.v) / total) * 104);
      const r = `<rect x="${x.toFixed(1)}" y="13" width="${width.toFixed(1)}" height="8" rx="3" fill="${p.c}"/>`;
      x += width;
      return r;
    })
    .join('');
  svg.innerHTML = `<rect x="3" y="13" width="104" height="8" rx="4" fill="rgba(255,255,255,0.08)"/>${rects}`;
}

function setRing(ringId, pctId, subId, pct, sub, color) {
  const ring = $(ringId);
  const p = clamp(Math.round(Number(pct) || 0), 0, 100);
  if (ring) {
    ring.style.setProperty('--pct', `${p}%`);
    if (color) ring.style.setProperty('--ring-c', color);
  }
  if ($(pctId)) $(pctId).textContent = `${p}%`;
  if ($(subId)) $(subId).textContent = sub;
}

function getHistoryUpPct(h) {
  if (!h) return 100;
  if (typeof h.upCount === 'number' && typeof h.totalCount === 'number' && h.totalCount > 0) {
    return clamp(Math.round((h.upCount / h.totalCount) * 100), 0, 100);
  }
  if (typeof h.uptime === 'number') return clamp(Math.round(h.uptime), 0, 100);
  return h.status === 'down' ? 0 : h.status === 'degraded' ? 75 : 100;
}

function renderStatusDashboard() {
  const feed = sl.statusFeed || {};
  const streams = sl.streamFeed || {};
  const adm = sl.adminData || {};
  const pm = adm.publicMetrics || {};
  const tm = adm.trafficMetrics || {};
  const stats = adm.stats || {};
  const buckets = Array.isArray(adm.buckets) ? adm.buckets : [];
  const history = Array.isArray(feed.history) ? feed.history : [];
  const ciEndpoints = Array.isArray(feed.endpoints) ? feed.endpoints : [];
  const ciById = new Map(ciEndpoints.map((e) => [e.id, e]));

  // Endpoints up + banner
  let upCount = 0;
  let latSum = 0;
  let latN = 0;
  MONITORED_ENDPOINTS.forEach((ep) => {
    const live = sl.browserProbes.get(ep.id);
    const ci = ciById.get(ep.id);
    const st = live ? live.status : ci ? ci.status : 'up';
    if (st === 'up') upCount += 1;
    const ms = live ? live.latencyMs : ci ? ci.latencyMs : 0;
    if (ms > 0 && st !== 'down') { latSum += ms; latN += 1; }
  });
  const avgLat = latN > 0 ? Math.round(latSum / latN) : (history.length ? Number(history[history.length - 1].avgLatencyMs || 0) : 0);
  const uptimeVal = Number(feed.uptimePercent || 0);
  const banner = $('slOverallBanner');
  if (banner) {
    banner.className = `sl-banner${upCount === 0 ? ' down' : upCount < MONITORED_ENDPOINTS.length ? ' warn' : ''}`;
  }
  if ($('slOverallHeading')) {
    $('slOverallHeading').textContent =
      upCount === MONITORED_ENDPOINTS.length
        ? 'All Systems Operational'
        : upCount >= MONITORED_ENDPOINTS.length - 2
        ? 'Partial Degradation Detected'
        : 'Service Disruption Detected';
  }
  if ($('slUptimePct')) $('slUptimePct').textContent = uptimeVal > 0 ? `${uptimeVal.toFixed(2)}%` : '--';
  if ($('slLastChecked')) {
    $('slLastChecked').textContent = feed.generatedAt
      ? `Last CI sync: ${fmtClock(feed.generatedAt)} · ${upCount}/${MONITORED_ENDPOINTS.length} endpoints operational`
      : 'Syncing live Firestore telemetry, GitHub Releases API & CI probes…';
  }

  // Real-Time Traffic KPIs
  const rtVisitors = Number(stats.onlineSessions || tm.realtimeVisitors || 0);
  const uniqueUsers = Math.max(Number(tm.uniqueUsers || 0), Number(stats.totalUsers || 0), Number(pm.totalUsers || 0));
  const sumBv = buckets.reduce((a, b) => a + Number(b.pageViews || 0), 0);
  const pageViews = Math.max(Number(tm.totalPageViews || 0), Number(pm.totalPageViews || 0), sumBv);
  const bouncePct = Number(tm.bounceRate ?? 0);
  if ($('slRtVisitors')) $('slRtVisitors').textContent = fmtNum(rtVisitors);
  if ($('slRtUnique')) $('slRtUnique').textContent = fmtNum(uniqueUsers);
  if ($('slRtUniqueSub')) $('slRtUniqueSub').textContent = `${fmtNum(stats.trackedUsers || 0)} tracked streaks`;
  if ($('slRtPageViews')) $('slRtPageViews').textContent = fmtNum(pageViews);
  if ($('slRtPageViewsSub')) $('slRtPageViewsSub').textContent = `${buckets.length} active buckets`;
  if ($('slRtBounce')) $('slRtBounce').textContent = tm.bounceRate !== undefined ? `${Math.round(bouncePct)}%` : '—';
  if ($('slRtSyncText')) $('slRtSyncText').textContent = adm.stats ? 'Live Admin + CI Sync' : 'CI Snapshot Sync';
  renderSpark('slSparkVisitors', buckets.slice(-14).map((b) => Number(b.totalEvents || 0)), '#22d3ee', 112, 44);

  // Top pages breakdown
  const routesObj = tm.topPages || pm.topPages || null;
  let routeRows = [];
  if (routesObj && typeof routesObj === 'object') {
    routeRows = Object.entries(routesObj).map(([route, count]) => ({ route, count: Number(count || 0) }));
  } else if (Array.isArray(adm.liveEvents) && adm.liveEvents.length) {
    const map = new Map();
    adm.liveEvents.forEach((ev) => {
      const r = `/${String(ev.route || 'home').replace(/^\/+/, '')}`;
      map.set(r, (map.get(r) || 0) + 1);
    });
    routeRows = Array.from(map.entries()).map(([route, count]) => ({ route, count }));
  }
  routeRows.sort((a, b) => b.count - a.count);
  const totalRouteViews = routeRows.reduce((a, r) => a + r.count, 0) || 1;
  const pagesMode = $('slTopPagesMode')?.value || 'views';
  if ($('slTopPagesList')) {
    $('slTopPagesList').innerHTML = routeRows.length
      ? routeRows
          .slice(0, 6)
          .map((r) => {
            const pct = Math.round((r.count / totalRouteViews) * 100);
            const right = pagesMode === 'share' ? `${pct}%` : fmtNum(r.count);
            return `<div class="sl-page-row"><div class="sl-page-meta"><span>${esc(r.route)}</span><b>${esc(right)}</b></div><div class="sl-page-track"><div class="sl-page-fill" style="width:${Math.max(4, pct)}%"></div></div></div>`;
          })
          .join('')
      : '<div class="sl-empty-sm">No route breakdowns recorded yet.</div>';
  }
  const totalEvents = Math.max(Number(tm.totalEvents || 0), buckets.reduce((a, b) => a + Number(b.totalEvents || 0), 0));
  if ($('slTotalEventsMeta')) $('slTotalEventsMeta').textContent = `${fmtNum(totalEvents)} total tracked events`;

  // Telemetry 4 Sparkline KPIs
  const signedIn = Number(stats.totalUsers || pm.signedInUsers || 0);
  const guests = Number(pm.guestUsers || 0);
  if ($('slStatUsers')) $('slStatUsers').textContent = fmtNum(signedIn + guests);
  if ($('slStatGuests')) $('slStatGuests').textContent = fmtNum(guests);
  if ($('slStatCloud')) $('slStatCloud').textContent = fmtNum(signedIn);
  renderShareBarSpark('slSparkUsers', [{ v: guests, c: '#22d3ee' }, { v: signedIn, c: '#10b981' }]);

  const stSum = streams.summary || {};
  const stTotal = Number(stSum.total || 0);
  const stLive = Number(stSum.live || 0);
  if ($('slStatStreams')) $('slStatStreams').textContent = stTotal > 0 ? `${fmtNum(stLive)} / ${fmtNum(stTotal)}` : '--';
  if ($('slStatStreamsSub')) $('slStatStreamsSub').textContent = stTotal > 0 ? `${fmtNum(stSum.maintenance || 0)} maint · ${fmtNum(stSum.offline || 0)} offline` : 'Waiting stream-status.json';
  renderShareBarSpark('slSparkStreams', [
    { v: stSum.live || 0, c: '#10b981' },
    { v: stSum.maintenance || 0, c: '#f59e0b' },
    { v: stSum.offline || 0, c: 'rgba(236,72,153,0.45)' }
  ]);

  const gh = feed.github || {};
  const ghDl = Number(gh.totalReleaseDownloads || 0);
  const portalDl = Math.max(Number(pm.totalDownloads || 0), Number(tm.totalDownloads || 0));
  const totalDl = ghDl + portalDl;
  if ($('slStatDownloads')) $('slStatDownloads').textContent = fmtNum(totalDl);
  if ($('slStatGhDl')) $('slStatGhDl').textContent = fmtNum(ghDl);
  if ($('slStatPortalDl')) $('slStatPortalDl').textContent = fmtNum(portalDl);
  renderSpark('slSparkDownloads', buckets.slice(-12).map((b) => Number(b.downloads || 0)), '#ec4899');

  if ($('slStatUptime')) $('slStatUptime').textContent = uptimeVal > 0 ? `${uptimeVal.toFixed(1)}%` : '--';
  if ($('slStatLatencySub')) $('slStatLatencySub').textContent = `Latest avg latency: ${avgLat > 0 ? `${avgLat} ms` : '--'}`;
  renderSpark('slSparkLatency', history.slice(-16).map((h) => Number(h.avgLatencyMs || 0)), '#10b981');

  // 4 Health Rings
  const epPct = Math.round((upCount / MONITORED_ENDPOINTS.length) * 100);
  const stPct = stTotal > 0 ? Math.round((stLive / stTotal) * 100) : 0;
  const speedPct = avgLat > 0 ? clamp(Math.round(100 - avgLat / 18), 15, 100) : 0;
  setRing('slRingEp', 'slRingEpPct', 'slRingEpSub', epPct, `${upCount}/${MONITORED_ENDPOINTS.length} operational`, '#22d3ee');
  setRing('slRingSt', 'slRingStPct', 'slRingStSub', stPct, stTotal ? `${stLive}/${stTotal} live` : 'No stream data', '#8b5cf6');
  setRing('slRingUp', 'slRingUpPct', 'slRingUpSub', uptimeVal, `${history.length} CI checks`, '#10b981');
  setRing('slRingSp', 'slRingSpPct', 'slRingSpSub', speedPct, avgLat ? `${avgLat} ms avg` : 'Measuring…', '#ec4899');
  if ($('slHealthPill')) {
    const cls = epPct >= 90 ? 'up' : epPct >= 60 ? 'degraded' : 'down';
    $('slHealthPill').className = `sl-tag ${cls}`;
    $('slHealthPill').textContent = epPct >= 90 ? 'HEALTHY' : epPct >= 60 ? 'DEGRADED' : 'ATTENTION';
  }

  // 8 Service Availability Cards
  if ($('slServiceGrid')) {
    $('slServiceGrid').innerHTML = MONITORED_ENDPOINTS.map((ep) => {
      const live = sl.browserProbes.get(ep.id);
      const ci = ciById.get(ep.id);
      const eff = live ? live.status : ci ? ci.status : 'degraded';
      const tagTxt = eff === 'up' ? 'Operational' : eff === 'down' ? 'Error' : live ? 'Slow' : 'Probing';
      const tagCls = eff === 'up' ? 'up' : eff === 'down' ? 'down' : 'degraded';
      const liveMs = live ? `${live.latencyMs} ms` : 'Measuring…';
      const ciMs = ci ? `${ci.latencyMs} ms (HTTP ${ci.httpCode})` : 'Waiting CI';
      const latNum = live ? live.latencyMs : ci ? ci.latencyMs : 150;
      const pct = eff === 'down' ? 16 : clamp(Math.round(100 - latNum / 15), 24, 98);
      const grad = eff === 'down' ? 'linear-gradient(90deg,#ec4899,#f59e0b)' : eff === 'degraded' ? 'linear-gradient(90deg,#f59e0b,#ec4899)' : 'linear-gradient(90deg,#22d3ee,#8b5cf6)';
      return `<div class="sl-service-card"><div class="sl-service-top"><span class="sl-service-name">${esc(ep.name)}</span><span class="sl-tag ${tagCls}">${tagTxt}</span></div><div class="sl-service-meta"><span>Live: <b style="color:#fff">${esc(liveMs)}</b></span><span>CI: ${esc(ciMs)}</span></div><div class="sl-latency-bar"><i style="width:${pct}%;background:${grad}"></i></div></div>`;
    }).join('');
  }

  // Uptime Timeline (latest 45 checks)
  const bars = history.slice(-45);
  const incidents = bars.filter((h) => getHistoryUpPct(h) < 100);
  if ($('slUptimeBars')) {
    $('slUptimeBars').innerHTML = bars.length
      ? bars
          .map((h) => {
            const p = getHistoryUpPct(h);
            const cls = p === 0 ? 'down' : p < 100 ? 'degraded' : '';
            const height = clamp(Math.round(35 + (p / 100) * 65), 35, 100);
            const tip = `${fmtClock(h.timestamp || h.ts)} · ${p}% up · ${Number(h.avgLatencyMs || 0)}ms`;
            return `<div class="sl-up-bar ${cls}" style="height:${height}%" title="${esc(tip)}"></div>`;
          })
          .join('')
      : '<div class="sl-empty-sm">Waiting for CI check history…</div>';
  }
  if ($('slIncidentsBadge')) {
    $('slIncidentsBadge').className = `sl-tag ${incidents.length === 0 ? 'up' : 'degraded'}`;
    $('slIncidentsBadge').textContent = `${incidents.length} Incident${incidents.length === 1 ? '' : 's'}`;
  }
  if ($('slChecksCount')) $('slChecksCount').textContent = fmtNum(history.length);
  if ($('slOutageCount')) $('slOutageCount').textContent = fmtNum(history.filter((h) => getHistoryUpPct(h) < 100).length);
  if (bars.length) {
    if ($('slTimeStart')) $('slTimeStart').textContent = fmtClock(bars[0].timestamp || bars[0].ts);
    if ($('slTimeEnd')) $('slTimeEnd').textContent = fmtClock(bars[bars.length - 1].timestamp || bars[bars.length - 1].ts);
  }

  // HUD
  if ($('slHudUp')) $('slHudUp').textContent = `${upCount} / ${MONITORED_ENDPOINTS.length}`;
  if ($('slHudRtt')) $('slHudRtt').textContent = avgLat > 0 ? `${avgLat} ms` : '--';
  if ($('slHudFeeds')) $('slHudFeeds').textContent = stTotal > 0 ? `${fmtNum(stLive)} live` : '--';
  if ($('slHudTag')) $('slHudTag').textContent = gh.latestTag || '--';

  // Recent Incidents & Events
  const incItems = [];
  history
    .slice()
    .reverse()
    .filter((h) => getHistoryUpPct(h) < 100 || Number(h.avgLatencyMs || 0) >= 600)
    .slice(0, 6)
    .forEach((h) => {
      const p = getHistoryUpPct(h);
      incItems.push({
        title: p < 100 ? `Availability dip (${p}% up)` : `Elevated latency (${Number(h.avgLatencyMs)} ms)`,
        meta: fmtClock(h.timestamp || h.ts),
        cls: p === 0 ? 'down' : 'degraded'
      });
    });
  if (gh.latestTag) {
    incItems.push({ title: `Latest release published: ${gh.latestTag}`, meta: `${fmtNum(ghDl)} total release downloads`, cls: 'up' });
  }
  if ($('slIncidentsList')) {
    $('slIncidentsList').innerHTML = incItems.length
      ? incItems
          .map((it) => `<div class="sl-incident-item"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${esc(it.title)}</b><span class="sl-tag ${it.cls}">${it.cls === 'up' ? 'INFO' : it.cls}</span></div><small>${esc(it.meta)}</small></div>`)
          .join('')
      : '<div class="sl-empty-sm">Zero anomalies recorded in recent checks.</div>';
  }

  // Per-Device Donut
  const ghPer = gh.perPlatformDownloads || {};
  const deviceVals = DEVICE_META.map((m) => ({
    ...m,
    val: Number(ghPer[m.key] || 0) + Number(pm[`${m.key}Downloads`] || 0)
  }));
  const devTotal = deviceVals.reduce((a, d) => a + d.val, 0);
  if ($('slDonutTotal')) $('slDonutTotal').textContent = fmtNum(devTotal);
  if ($('slDeviceDonut')) {
    if (devTotal > 0) {
      let deg = 0;
      const stops = deviceVals
        .filter((d) => d.val > 0)
        .map((d) => {
          const next = deg + (d.val / devTotal) * 360;
          const part = `${d.color} ${deg.toFixed(1)}deg ${next.toFixed(1)}deg`;
          deg = next;
          return part;
        });
      $('slDeviceDonut').style.background = `conic-gradient(${stops.join(', ')})`;
    } else {
      $('slDeviceDonut').style.background = 'conic-gradient(#1e293b 0deg 360deg)';
    }
  }
  if ($('slDeviceLegend')) {
    $('slDeviceLegend').innerHTML = deviceVals
      .map((d) => {
        const pct = devTotal > 0 ? Math.round((d.val / devTotal) * 100) : 0;
        return `<div class="sl-donut-row"><span class="sl-donut-lbl"><i class="sl-donut-dot" style="background:${d.color}"></i>${esc(d.label)}</span><b>${fmtNum(d.val)} (${pct}%)</b></div>`;
      })
      .join('');
  }

  // Catalog & Platform Health Bars
  const catRows = [
    { label: 'Live IPTV Streams Ratio', pct: stPct, right: stTotal ? `${fmtNum(stLive)}/${fmtNum(stTotal)}` : '--', grad: 'linear-gradient(90deg,#10b981,#22d3ee)' },
    { label: 'Endpoint Availability', pct: epPct, right: `${upCount}/${MONITORED_ENDPOINTS.length}`, grad: 'linear-gradient(90deg,#22d3ee,#8b5cf6)' },
    { label: 'Recorded Uptime SLA', pct: Math.round(uptimeVal), right: uptimeVal ? `${uptimeVal.toFixed(2)}%` : '--', grad: 'linear-gradient(90deg,#8b5cf6,#ec4899)' },
    { label: 'Response Speed Score', pct: speedPct, right: avgLat ? `${avgLat} ms` : '--', grad: 'linear-gradient(90deg,#ec4899,#f59e0b)' }
  ];
  if ($('slCatalogBars')) {
    $('slCatalogBars').innerHTML = catRows
      .map((r) => `<div class="sl-page-row"><div class="sl-page-meta"><span>${esc(r.label)}</span><b>${esc(r.right)}</b></div><div class="sl-page-track"><div class="sl-page-fill" style="width:${clamp(r.pct, 0, 100)}%;background:${r.grad}"></div></div></div>`)
      .join('');
  }

  drawRtChart();
  drawTelChart();
  drawNetworkMap();
}

function drawRtChart() {
  const canvas = $('slRtCanvas');
  const wrap = $('slRtChartWrap');
  if (!canvas || !wrap || !wrap.clientWidth) return;
  const ctx = canvas.getContext('2d');
  const w = wrap.clientWidth;
  const h = wrap.clientHeight || 224;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const buckets = Array.isArray(sl.adminData?.buckets) ? sl.adminData.buckets : [];
  const tf = $('slRtTimeframe')?.value || '1h';
  if ($('slRtWinLabel')) $('slRtWinLabel').textContent = tf === '24h' ? '(Last 24h)' : '(Past Hour)';
  const list = tf === '24h' ? buckets.slice(-24) : buckets.slice(-12);
  sl.activeRtPoints = [];

  if (!list.length) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Listening for live event buckets…', w / 2, h / 2);
    return;
  }

  const mode = $('slRtSeriesMode')?.value || 'all';
  const defs = [
    { key: 'totalEvents', color: '#ec4899', show: mode !== 'streams' },
    { key: 'pageViews', color: '#22d3ee', show: mode !== 'events' },
    { key: 'streamPlays', color: '#10b981', show: mode !== 'events' },
    { key: 'downloads', color: '#a855f7', show: mode === 'all' || mode === 'events' },
    { key: 'signIns', color: '#f59e0b', show: mode === 'all' || mode === 'events' }
  ].filter((d) => d.show && !sl.hiddenRtSeries.has(d.key));

  const maxVal = Math.max(2, ...list.flatMap((b) => defs.map((d) => Number(b[d.key] || 0))));
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const cw = Math.max(60, w - padL - padR);
  const ch = Math.max(60, h - padT - padB);

  ctx.strokeStyle = 'rgba(139,92,246,0.14)';
  ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  for (let i = 0; i <= 4; i += 1) {
    const y = padT + (ch * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(maxVal * (1 - i / 4))), padL - 6, y + 3);
  }

  defs.forEach((d) => {
    ctx.beginPath();
    list.forEach((b, i) => {
      const x = list.length === 1 ? padL + cw / 2 : padL + (cw * i) / (list.length - 1);
      const y = padT + ch * (1 - clamp(Number(b[d.key] || 0) / maxVal, 0, 1));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 2.1;
    ctx.stroke();
  });

  sl.activeRtPoints = list.map((b, i) => ({
    x: list.length === 1 ? padL + cw / 2 : padL + (cw * i) / (list.length - 1),
    y: padT + ch * 0.45,
    raw: b
  }));
}

function drawTelChart() {
  const canvas = $('slTelCanvas');
  const wrap = $('slTelWrap');
  if (!canvas || !wrap || !wrap.clientWidth) return;
  const ctx = canvas.getContext('2d');
  const w = wrap.clientWidth;
  const h = wrap.clientHeight || 224;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const raw = Array.isArray(sl.statusFeed?.history) ? sl.statusFeed.history : [];
  const range = $('slTelRange')?.value || 'all';
  const list =
    range === '24'
      ? raw.slice(-24)
      : range === '7d'
      ? raw.filter((e) => Date.now() - Date.parse(e.timestamp || e.ts || '') <= 7 * 86400000)
      : raw;
  const data = list.length ? list : raw.slice(-24);
  if ($('slTelPointsMeta')) $('slTelPointsMeta').textContent = `${data.length} check${data.length === 1 ? '' : 's'} plotted`;
  sl.activeTelPoints = [];

  if (!data.length) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Loading recorded CI telemetry history…', w / 2, h / 2);
    return;
  }

  const series = data.length === 1 ? [data[0], data[0]] : data;
  const padL = 44;
  const padR = 40;
  const padT = 16;
  const padB = 26;
  const cw = Math.max(80, w - padL - padR);
  const ch = Math.max(80, h - padT - padB);
  const maxLat = Math.ceil(Math.max(200, ...series.map((e) => Number(e.avgLatencyMs || 0))) / 100) * 100;

  ctx.strokeStyle = 'rgba(139,92,246,0.14)';
  ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  for (let i = 0; i <= 4; i += 1) {
    const y = padT + (ch * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(maxLat * (1 - i / 4))}ms`, padL - 6, y + 3);
    ctx.fillStyle = '#10b981';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(100 * (1 - i / 4))}%`, w - padR + 5, y + 3);
  }

  const pts = series.map((e, i) => {
    const x = padL + (cw * i) / Math.max(1, series.length - 1);
    const lat = Number(e.avgLatencyMs || 0);
    const up = getHistoryUpPct(e);
    return {
      x,
      lat,
      up,
      yLat: padT + ch * (1 - clamp(lat / maxLat, 0, 1)),
      yUp: padT + ch * (1 - clamp(up / 100, 0, 1)),
      raw: e
    };
  });
  sl.activeTelPoints = pts;

  const grad = ctx.createLinearGradient(0, padT, 0, padT + ch);
  grad.addColorStop(0, 'rgba(34,211,238,0.25)');
  grad.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.yLat) : ctx.lineTo(p.x, p.yLat)));
  ctx.lineTo(pts[pts.length - 1].x, padT + ch);
  ctx.lineTo(pts[0].x, padT + ch);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.setLineDash([4, 3]);
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.yUp) : ctx.lineTo(p.x, p.yUp)));
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.yLat) : ctx.lineTo(p.x, p.yLat)));
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2.3;
  ctx.stroke();
}

function drawNetworkMap() {
  const canvas = $('slNetCanvas');
  const stage = $('slMapStage');
  if (!canvas || !stage || !stage.clientWidth) return;
  const ctx = canvas.getContext('2d');
  const w = stage.clientWidth;
  const h = stage.clientHeight || 260;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const filter = $('slNetFilter')?.value || 'all';
  const nodes = LOGIC_NODES.filter((n) => filter === 'all' || n.tier === filter);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const ciById = new Map(((sl.statusFeed && sl.statusFeed.endpoints) || []).map((e) => [e.id, e]));

  // Subtle grid
  ctx.strokeStyle = 'rgba(139,92,246,0.08)';
  for (let gx = 0; gx < w; gx += 36) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
  for (let gy = 0; gy < h; gy += 36) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

  LOGIC_EDGES.forEach(([aId, bId]) => {
    const a = byId.get(aId);
    const b = byId.get(bId);
    if (!a || !b) return;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.strokeStyle = 'rgba(34,211,238,0.34)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });

  sl.netNodesScreen = nodes.map((n) => {
    const px = n.x * w;
    const py = n.y * h;
    const live = sl.browserProbes.get(n.epId);
    const ci = ciById.get(n.epId);
    const dotColor = live?.status === 'down' ? '#ef4444' : live?.status === 'degraded' ? '#f59e0b' : n.color;

    ctx.beginPath();
    ctx.arc(px, py, 21, 0, Math.PI * 2);
    ctx.fillStyle = `${dotColor}22`;
    ctx.fill();
    ctx.lineWidth = sl.selectedNodeId === n.id ? 2.6 : 1.6;
    ctx.strokeStyle = dotColor;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(n.label, px, py + 33);
    const msText = live ? `${live.latencyMs}ms` : ci ? `${ci.latencyMs}ms` : '';
    if (msText) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 9.5px ui-monospace, monospace';
      ctx.fillText(msText, px, py + 45);
    }
    return { ...n, px, py };
  });
}

// ---------- LOGS CONSOLE (100% migrated /Status/Log/) ----------
function upsertLog(entry, markFresh = true) {
  if (!entry || !entry.id) return false;
  const existed = sl.entryMap.has(entry.id);
  const tsMs = new Date(entry.timestamp).getTime() || Date.now();
  sl.entryMap.set(entry.id, { ...entry, tsMs, fresh: !existed && sl.hydrated && markFresh });
  if (sl.entryMap.size > 340) {
    const keep = Array.from(sl.entryMap.values()).sort((a, b) => b.tsMs - a.tsMs).slice(0, 280);
    sl.entryMap.clear();
    keep.forEach((it) => sl.entryMap.set(it.id, it));
  }
  return !existed;
}

function renderUnifiedDiff(patch) {
  return String(patch || '')
    .split('\n')
    .map((line) => {
      const e = esc(line);
      if (line.startsWith('@@')) return `<span class="sl-diff-hunk">${e}</span>`;
      if (line.startsWith('+') && !line.startsWith('+++')) return `<span class="sl-diff-add">${e}</span>`;
      if (line.startsWith('-') && !line.startsWith('---')) return `<span class="sl-diff-del">${e}</span>`;
      return `<span style="display:block">${e || ' '}</span>`;
    })
    .join('');
}

function renderCommitDrawer(entry) {
  const cached = entry.sha ? sl.commitDiffCache.get(entry.sha) : null;
  const files = cached?.files?.length ? cached.files : (Array.isArray(entry.files) ? entry.files : []);
  const stats = entry.totalAdditions || entry.totalDeletions
    ? `<span style="color:#6ee7b7">+${entry.totalAdditions || 0}</span> / <span style="color:#fca5a5">-${entry.totalDeletions || 0}</span> across ${files.length || entry.filesCount || 0} file(s)`
    : `${files.length || entry.filesCount || 0} file(s) changed`;
  const ghUrl = safeHref(entry.url);

  let body = '';
  if (!files.length && entry.sha && !sl.commitDiffCache.has(entry.sha)) {
    body = '<div style="padding:10px 0;font-size:11.5px;color:#94a3b8">Fetching exact per-file diff from GitHub Commits API…</div>';
  } else if (!files.length) {
    body = '<div style="padding:8px 0;font-size:11.5px;color:#94a3b8">No inline text diff available for this entry.</div>';
  } else {
    body = files
      .map((f) => {
        const st = String(f.status || 'modified').toUpperCase();
        const c = st === 'ADDED' ? '#34d399' : st === 'REMOVED' ? '#f87171' : '#a5f3fc';
        return `<div class="sl-diff-card"><div class="sl-diff-head"><div><b style="color:${c}">[${esc(st)}]</b> <span style="color:#f8fafc;word-break:break-all">${esc(f.path || f.filename || 'file')}</span></div><span><span style="color:#34d399">+${Number(f.additions) || 0}</span> <span style="color:#f87171;margin-left:5px">-${Number(f.deletions) || 0}</span></span></div>${f.patch ? `<pre class="sl-diff-pre">${renderUnifiedDiff(f.patch)}</pre>` : ''}</div>`;
      })
      .join('');
  }

  return `<div class="sl-drawer-meta"><div><b>Commit:</b> <code>${esc(entry.sha || entry.chip)}</code> · <b>Author:</b> ${esc(entry.actor || 'ABsUP')} · ${stats}</div><div class="sl-inline-controls"><button type="button" class="btn sm" data-sl-copy="${esc(entry.sha || '')}">Copy SHA</button>${ghUrl ? `<a class="btn sm" href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer">View on GitHub</a>` : ''}</div></div>${body}`;
}

function renderGenericDrawer(entry) {
  const refUrl = safeHref(entry.url);
  const payload = JSON.stringify(entry.raw || { id: entry.id, category: entry.categoryLabel, severity: entry.severity, title: entry.title, detail: entry.detail, actor: entry.actor, timestamp: entry.timestamp }, null, 2);
  return `<div class="sl-drawer-meta"><div><b>Origin:</b> ${esc(entry.categoryLabel)} · <b>Actor:</b> ${esc(entry.actor || 'system')} · <b>Time:</b> ${esc(entry.timestamp || '')}</div>${refUrl ? `<a class="btn sm" href="${esc(refUrl)}" target="_blank" rel="noopener noreferrer">Open Reference</a>` : ''}</div><div class="sl-diff-card"><div class="sl-diff-head"><span style="color:var(--cyan)">Structured Event Payload</span><span>${esc(entry.chip || entry.id)}</span></div><pre class="sl-diff-pre">${esc(payload)}</pre></div>`;
}

async function ensureCommitDiffLoaded(entry) {
  if (!entry?.sha || sl.commitDiffCache.has(entry.sha)) return;
  if (Array.isArray(entry.files) && entry.files.some((f) => f.patch)) {
    sl.commitDiffCache.set(entry.sha, { files: entry.files });
    return;
  }
  if (Date.now() < sl.ghRateLimitUntil) return;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/commits/${encodeURIComponent(entry.sha)}`, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (res.status === 403 || res.status === 429) { sl.ghRateLimitUntil = Date.now() + 300000; return; }
    if (!res.ok) return;
    const data = await res.json();
    const files = (Array.isArray(data.files) ? data.files : []).map((f) => ({
      path: f.filename,
      status: f.status || 'modified',
      additions: Number(f.additions) || 0,
      deletions: Number(f.deletions) || 0,
      patch: f.patch || ''
    }));
    sl.commitDiffCache.set(entry.sha, { files });
    entry.files = files;
    entry.filesCount = files.length;
    if (data.stats) {
      entry.totalAdditions = data.stats.additions;
      entry.totalDeletions = data.stats.deletions;
    }
    renderLogs(true);
  } catch (_) {}
}

function getFilteredLogs() {
  const q = sl.searchQuery.trim().toLowerCase();
  return Array.from(sl.entryMap.values())
    .sort((a, b) => b.tsMs - a.tsMs)
    .filter((it) => {
      if (sl.activeCat !== 'all' && it.category !== sl.activeCat) return false;
      if (sl.activeSeverity !== 'all' && it.severity !== sl.activeSeverity) return false;
      if (!q) return true;
      const filesStr = Array.isArray(it.files) ? it.files.map((f) => f.path || f.filename || '').join(' ') : '';
      return `${it.title} ${it.detail} ${it.actor} ${it.chip} ${it.sha || ''} ${filesStr} ${it.categoryLabel}`.toLowerCase().includes(q);
    });
}

function updateLogKpis() {
  const all = Array.from(sl.entryMap.values()).sort((a, b) => b.tsMs - a.tsMs);
  const counts = { all: all.length, code: 0, ci: 0, event: 0, probe: 0 };
  let latestCode = null;
  let latestCi = null;
  let ciOk = 0;
  all.forEach((it) => {
    if (it.category in counts) counts[it.category] += 1;
    if (it.category === 'code' && !latestCode) latestCode = it;
    if (it.category === 'ci') { if (!latestCi) latestCi = it; if (it.severity === 'success') ciOk += 1; }
  });
  if ($('slCatAll')) $('slCatAll').textContent = counts.all;
  if ($('slCatCode')) $('slCatCode').textContent = counts.code;
  if ($('slCatCi')) $('slCatCi').textContent = counts.ci;
  if ($('slCatEvent')) $('slCatEvent').textContent = counts.event;
  if ($('slCatProbe')) $('slCatProbe').textContent = counts.probe;
  if ($('slLogKpiTotal')) $('slLogKpiTotal').textContent = fmtNum(counts.all);
  if ($('slLogKpiTotalSub')) $('slLogKpiTotalSub').textContent = `${counts.code} code · ${counts.ci} CI · ${counts.event} events`;
  if (latestCode && $('slLogKpiCommit')) {
    $('slLogKpiCommit').textContent = latestCode.chip || 'Updated';
    $('slLogKpiCommitSub').textContent = `${fmtAgo(latestCode.tsMs)} — ${String(latestCode.title || '').slice(0, 34)}`;
  }
  if ($('slLogKpiCi')) {
    $('slLogKpiCi').textContent = latestCi ? (latestCi.severity === 'success' ? 'HEALTHY' : latestCi.severity.toUpperCase()) : 'READY';
    $('slLogKpiCiSub').textContent = latestCi ? `${ciOk}/${counts.ci} recent runs passed` : 'Awaiting workflow runs';
  }
  const evTotal = Math.max(Number(sl.adminData?.trafficMetrics?.totalEvents || 0), counts.event);
  if ($('slLogKpiEvents')) $('slLogKpiEvents').textContent = fmtNum(evTotal);
  if ($('slLogKpiEventsSub')) $('slLogKpiEventsSub').textContent = `${(sl.adminData?.liveEvents || []).length} live · ${(sl.adminData?.auditLogs || []).length} audit`;
}

function updateLogBadge() {
  const badge = $('slLogBadge');
  const txt = $('slLogBadgeText');
  const btn = $('slLogPauseBtn');
  if (!badge || !txt || !btn) return;
  badge.classList.toggle('is-paused', sl.isPaused);
  if (sl.isPaused) {
    txt.textContent = sl.buffered > 0 ? `PAUSED (+${sl.buffered} QUEUED)` : 'LIVE STREAM PAUSED';
    btn.textContent = `▶ Resume${sl.buffered > 0 ? ` (+${sl.buffered})` : ''}`;
  } else {
    txt.textContent = `LIVE STREAMING · AUTO ${AUTO_SWEEP_SEC}s`;
    btn.textContent = '⏸ Pause Live';
  }
}

function renderLogs(force = false) {
  updateLogKpis();
  updateLogBadge();
  if (sl.isPaused && !force) return;
  const list = getFilteredLogs();
  if ($('slLogVisibleCount')) $('slLogVisibleCount').textContent = `${list.length} visible entries`;
  if ($('slLogLastSync')) $('slLogLastSync').textContent = `Last synced: ${fmtClock(Date.now())}`;
  const container = $('slLogList');
  if (!container) return;
  if (!list.length) {
    container.innerHTML = '<div class="sl-empty-state">No log entries match your current filter or search query.</div>';
    return;
  }
  container.innerHTML = list
    .slice(0, 150)
    .map((e) => {
      const open = sl.expandedIds.has(e.id);
      const catCls = e.category === 'code' ? 'cat-code' : e.category === 'ci' ? 'cat-ci' : e.category === 'event' ? 'cat-event' : 'cat-probe';
      const sevLbl = e.severity === 'success' ? 'OK' : e.severity === 'warning' ? 'WARN' : e.severity === 'critical' ? 'ERR' : 'INFO';
      const drawer = open ? (e.category === 'code' && e.sha ? renderCommitDrawer(e) : renderGenericDrawer(e)) : '';
      return `<article class="sl-log-entry${open ? ' is-open' : ''}${e.fresh ? ' is-fresh' : ''}" data-sl-id="${esc(e.id)}"><button type="button" class="sl-log-row" aria-expanded="${open}"><span class="sl-log-ts">${esc(fmtClock(e.tsMs))}</span><span class="sl-src-pill ${catCls}">${esc(e.categoryLabel)}</span><span class="sl-sev-pill sev-${esc(e.severity || 'info')}">${sevLbl}</span><div class="sl-log-msg"><div class="sl-log-title">${esc(e.title)}</div><div class="sl-log-sub">${esc(e.detail)}</div></div><div class="sl-log-meta">${e.chip ? `<span class="sl-mono-chip">${esc(e.chip)}</span>` : ''}<span class="sl-log-chev">▾</span></div></button><div class="sl-log-drawer">${drawer}</div></article>`;
    })
    .join('');
}

function ingestCiSnapshot(snap) {
  if (!snap || typeof snap !== 'object') return;
  sl.ciSnapshot = snap;
  (Array.isArray(snap.commits) ? snap.commits : []).forEach((c) => {
    if (!c?.sha) return;
    if (Array.isArray(c.files) && c.files.some((f) => f.patch)) sl.commitDiffCache.set(c.sha, { files: c.files });
    const added = upsertLog({
      id: `commit_${c.sha}`,
      category: 'code',
      categoryLabel: 'Code Commit',
      severity: c.totalDeletions > c.totalAdditions && c.totalDeletions > 40 ? 'warning' : 'success',
      title: c.message || `Commit ${c.shortSha}`,
      detail: `${c.author || 'ABsUP'} changed ${c.filesCount || (c.files ? c.files.length : 0)} file(s) (+${c.totalAdditions || 0} / -${c.totalDeletions || 0})`,
      actor: c.author || 'ABsUP',
      chip: c.shortSha || c.sha.slice(0, 7),
      sha: c.sha,
      filesCount: c.filesCount || (c.files ? c.files.length : 0),
      totalAdditions: c.totalAdditions || 0,
      totalDeletions: c.totalDeletions || 0,
      files: Array.isArray(c.files) ? c.files : [],
      url: c.url,
      timestamp: c.date || snap.generatedAt,
      raw: c
    });
    if (added && sl.hydrated && sl.isPaused) sl.buffered += 1;
  });
  (Array.isArray(snap.workflowRuns) ? snap.workflowRuns : []).forEach((r) => {
    if (!r?.id) return;
    const conc = String(r.conclusion || r.status || 'completed').toLowerCase();
    const sev = conc === 'success' ? 'success' : conc === 'failure' || conc === 'cancelled' ? 'critical' : 'info';
    upsertLog({
      id: `ci_${r.id}`,
      category: 'ci',
      categoryLabel: 'GitHub Actions',
      severity: sev,
      title: `${r.name || 'Workflow'} — ${conc.toUpperCase()}`,
      detail: `${r.displayTitle || r.name} · ${r.event || 'push'} on ${r.branch || 'AB'}`,
      actor: r.actor || 'ABsUP',
      chip: r.headSha || 'CI',
      url: r.url,
      timestamp: r.updatedAt || r.createdAt || snap.generatedAt,
      raw: r
    });
  });
  (Array.isArray(snap.probeTransitions) ? snap.probeTransitions : []).forEach((t) => {
    if (!t?.id) return;
    upsertLog({
      id: `tr_${t.id}`,
      category: 'probe',
      categoryLabel: t.kind === 'stream_health' ? 'Stream Probe' : 'Endpoint Probe',
      severity: t.severity || 'info',
      title: t.target || 'Service Transition',
      detail: t.detail || 'Health state updated',
      actor: '@ABsUP CI',
      chip: t.kind === 'stream_health' ? 'STREAMS' : 'HTTP',
      timestamp: t.timestamp || snap.generatedAt,
      raw: t
    });
  });
}

async function pollGitHubLive() {
  if (Date.now() < sl.ghRateLimitUntil) return;
  try {
    const [cRes, rRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/commits?per_page=12`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } }),
      fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/actions/runs?per_page=10`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } })
    ]);
    if (cRes.status === 403 || rRes.status === 403 || cRes.status === 429) sl.ghRateLimitUntil = Date.now() + 300000;
    if (cRes.ok) {
      const commits = await cRes.json();
      (Array.isArray(commits) ? commits : []).forEach((c) => {
        const sha = String(c?.sha || '');
        if (!sha || sl.entryMap.has(`commit_${sha}`)) return;
        const msg = String(c.commit?.message || '').split('\n')[0];
        const author = c.author?.login || c.commit?.author?.name || 'ABsUP';
        const added = upsertLog({
          id: `commit_${sha}`,
          category: 'code',
          categoryLabel: 'Live Commit',
          severity: 'success',
          title: msg || `Commit ${sha.slice(0, 7)}`,
          detail: `${author} pushed new commit — click row to inspect diff`,
          actor: author,
          chip: sha.slice(0, 7),
          sha,
          files: [],
          url: c.html_url,
          timestamp: c.commit?.author?.date || new Date().toISOString(),
          raw: c
        });
        if (added && sl.isPaused) sl.buffered += 1;
      });
    }
    if (rRes.ok) {
      const data = await rRes.json();
      (Array.isArray(data.workflow_runs) ? data.workflow_runs : []).forEach((r) => {
        if (!r?.id) return;
        const conc = String(r.conclusion || r.status || 'in_progress').toLowerCase();
        const sev = conc === 'success' ? 'success' : conc === 'failure' || conc === 'cancelled' ? 'critical' : 'info';
        upsertLog({
          id: `ci_${r.id}`,
          category: 'ci',
          categoryLabel: 'GitHub Actions',
          severity: sev,
          title: `${r.name || 'Workflow'} — ${conc.toUpperCase()}`,
          detail: `${r.display_title || r.name} · ${r.event || 'push'} on ${r.head_branch || 'AB'}`,
          actor: r.actor?.login || 'ABsUP',
          chip: String(r.head_sha || '').slice(0, 7) || 'CI',
          url: r.html_url,
          timestamp: r.updated_at || r.created_at || new Date().toISOString(),
          raw: r
        });
      });
    }
  } catch (_) {}
}

async function sweepSiteHashes() {
  const baseline = Array.isArray(sl.ciSnapshot?.siteBaseline) ? sl.ciSnapshot.siteBaseline : [];
  let watchedOk = 0;
  await Promise.all(
    WATCH_SITE_PATHS.map(async (target) => {
      try {
        const res = await fetch(`https://axtv.xup.workers.dev${target.path}?_w=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const text = await res.text();
        watchedOk += 1;
        const hash = await sha256Prefix(text);
        const bytes = text.length;
        const prev = sl.siteFingerprints.get(target.route);
        if (!prev) {
          sl.siteFingerprints.set(target.route, { hash, bytes });
          const base = baseline.find((b) => b.route === target.route);
          if (base?.sha256Prefix && base.sha256Prefix !== hash && Math.abs((base.bytes || 0) - bytes) > 0) {
            const delta = bytes - (base.bytes || bytes);
            const sign = delta >= 0 ? `+${delta}` : `${delta}`;
            upsertLog({
              id: `drift_base_${target.route}_${hash}`,
              category: 'code',
              categoryLabel: 'Live Site Change',
              severity: 'warning',
              title: `Live deployment differs on ${target.route}`,
              detail: `Baseline ${base.sha256Prefix} → live ${hash} (${sign} bytes)`,
              actor: 'Site Integrity Watch',
              chip: `${sign} B`,
              timestamp: new Date().toISOString(),
              raw: { route: target.route, baseline: base, liveHash: hash, liveBytes: bytes }
            });
          }
        } else if (prev.hash !== hash) {
          const delta = bytes - prev.bytes;
          const sign = delta >= 0 ? `+${delta}` : `${delta}`;
          sl.siteFingerprints.set(target.route, { hash, bytes });
          const added = upsertLog({
            id: `drift_live_${target.route}_${hash}_${Date.now()}`,
            category: 'code',
            categoryLabel: 'Live Site Change',
            severity: 'warning',
            title: `Micro-change detected on ${target.route}`,
            detail: `Fingerprint changed ${prev.hash} → ${hash} (${sign} bytes live)`,
            actor: 'Live Site Watcher',
            chip: `${sign} B`,
            timestamp: new Date().toISOString(),
            raw: { route: target.route, prevHash: prev.hash, newHash: hash, byteDelta: delta }
          });
          if (added && sl.isPaused) sl.buffered += 1;
        }
      } catch (_) {}
    })
  );
  if ($('slSiteWatchLabel')) $('slSiteWatchLabel').textContent = `Site hash watch: ${watchedOk}/${WATCH_SITE_PATHS.length} live targets guarded`;
}

async function runFullSweep(manual = false) {
  if (manual) sl.toastFn('Syncing StatUS & LogS live feeds…');
  const [stJson, streamJson, ciJson] = await Promise.all([
    fetchPublicJson('/data/status.json'),
    fetchPublicJson('/data/stream-status.json'),
    fetchPublicJson('/data/change-logs.json')
  ]);
  if (stJson) sl.statusFeed = stJson;
  if (streamJson) {
    sl.streamFeed = streamJson;
    const s = streamJson.summary || {};
    const sig = `${s.total}:${s.live}:${s.maintenance}:${s.offline}`;
    if (!sl.prevStreamSig) {
      sl.prevStreamSig = sig;
      upsertLog({
        id: 'stream_baseline_snapshot',
        category: 'probe',
        categoryLabel: 'Stream Monitor',
        severity: s.offline > s.live ? 'warning' : 'info',
        title: `IPTV Stream Health Snapshot (${s.total || 0} channels monitored)`,
        detail: `Live: ${s.live || 0} · Maintenance: ${s.maintenance || 0} · Offline: ${s.offline || 0}`,
        actor: 'Stream Health Probe',
        chip: `${s.live || 0} LIVE`,
        timestamp: streamJson.generatedAt || new Date().toISOString(),
        raw: s
      }, false);
    } else if (sl.prevStreamSig !== sig) {
      sl.prevStreamSig = sig;
      upsertLog({
        id: `stream_delta_${Date.now()}`,
        category: 'probe',
        categoryLabel: 'Stream Transition',
        severity: 'warning',
        title: `Channel health updated (${s.live || 0} live / ${s.offline || 0} offline)`,
        detail: `Total ${s.total || 0} · Live ${s.live || 0} · Maint ${s.maintenance || 0} · Offline ${s.offline || 0}`,
        actor: 'Stream Health Probe',
        chip: `${s.live || 0} LIVE`,
        timestamp: streamJson.generatedAt || new Date().toISOString(),
        raw: s
      });
    }
  }
  if (ciJson) ingestCiSnapshot(ciJson);

  await Promise.all([
    Promise.all(
      MONITORED_ENDPOINTS.map(async (ep) => {
        const res = await probeEndpoint(ep);
        const prev = sl.lastEndpointState.get(ep.id);
        sl.browserProbes.set(ep.id, res);
        sl.lastEndpointState.set(ep.id, res);
        if (!prev) {
          upsertLog({
            id: `ep_init_${ep.id}`,
            category: 'probe',
            categoryLabel: 'Endpoint Check',
            severity: res.status === 'up' ? 'success' : res.status === 'degraded' ? 'warning' : 'critical',
            title: `${ep.name} — ${res.status.toUpperCase()}`,
            detail: `Live probe responded in ${res.latencyMs}ms (HTTP ${res.httpCode})`,
            actor: 'Browser Edge Probe',
            chip: `${res.latencyMs}ms`,
            url: ep.url,
            timestamp: new Date().toISOString(),
            raw: res
          }, false);
        } else if (prev.status !== res.status || Math.abs(res.latencyMs - prev.latencyMs) >= 1200) {
          upsertLog({
            id: `ep_flip_${ep.id}_${Date.now()}`,
            category: 'probe',
            categoryLabel: 'Endpoint Transition',
            severity: res.status === 'up' ? 'success' : res.status === 'degraded' ? 'warning' : 'critical',
            title: `${ep.name}: ${prev.status.toUpperCase()} → ${res.status.toUpperCase()}`,
            detail: `Latency shifted ${prev.latencyMs}ms → ${res.latencyMs}ms (HTTP ${res.httpCode})`,
            actor: 'Browser Edge Probe',
            chip: `${res.latencyMs}ms`,
            url: ep.url,
            timestamp: new Date().toISOString(),
            raw: { previous: prev, current: res }
          });
        }
      })
    ),
    pollGitHubLive(),
    sweepSiteHashes()
  ]);

  sl.hydrated = true;
  renderStatusDashboard();
  renderLogs();
  if (manual) sl.toastFn('StatUS & LogS synchronized.');
}

function setViewMode(mode) {
  sl.viewMode = mode;
  document.querySelectorAll('.sl-mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.slView === mode));
  if ($('slStatusPane')) $('slStatusPane').classList.toggle('hidden', mode === 'logs');
  if ($('slLogsPane')) $('slLogsPane').classList.toggle('hidden', mode === 'status');
  if (mode !== 'logs') {
    setTimeout(() => { drawRtChart(); drawTelChart(); drawNetworkMap(); }, 30);
  }
}

function bindEvents() {
  document.querySelectorAll('.sl-mode-tab').forEach((b) => (b.onclick = () => setViewMode(b.dataset.slView)));
  if ($('slJumpLogsBtn')) $('slJumpLogsBtn').onclick = () => { setViewMode('logs'); $('slLogsPane')?.scrollIntoView({ behavior: 'smooth' }); };
  if ($('slReprobeBtn')) $('slReprobeBtn').onclick = () => runFullSweep(true);
  if ($('slLogSyncBtn')) $('slLogSyncBtn').onclick = () => { sl.countdownSec = AUTO_SWEEP_SEC; runFullSweep(true); };
  if ($('slLogPauseBtn')) $('slLogPauseBtn').onclick = () => { sl.isPaused = !sl.isPaused; if (!sl.isPaused) sl.buffered = 0; renderLogs(true); };
  if ($('slRtSeriesMode')) $('slRtSeriesMode').onchange = drawRtChart;
  if ($('slRtTimeframe')) $('slRtTimeframe').onchange = drawRtChart;
  if ($('slTopPagesMode')) $('slTopPagesMode').onchange = renderStatusDashboard;
  if ($('slTelRange')) $('slTelRange').onchange = drawTelChart;
  if ($('slNetFilter')) $('slNetFilter').onchange = drawNetworkMap;
  if ($('slPopupCloseBtn')) $('slPopupCloseBtn').onclick = () => { sl.selectedNodeId = null; $('slNodePopup')?.classList.add('hidden'); drawNetworkMap(); };

  document.querySelectorAll('[data-sl-series]').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.slSeries;
      if (sl.hiddenRtSeries.has(k)) sl.hiddenRtSeries.delete(k);
      else sl.hiddenRtSeries.add(k);
      btn.setAttribute('aria-pressed', String(!sl.hiddenRtSeries.has(k)));
      drawRtChart();
    };
  });

  if ($('slLogCatPills')) {
    $('slLogCatPills').addEventListener('click', (e) => {
      const btn = e.target.closest('.sl-cat-pill[data-sl-cat]');
      if (!btn) return;
      sl.activeCat = btn.dataset.slCat || 'all';
      document.querySelectorAll('.sl-cat-pill').forEach((p) => p.classList.toggle('active', p === btn));
      renderLogs(true);
    });
  }
  if ($('slLogSeverity')) $('slLogSeverity').onchange = (e) => { sl.activeSeverity = e.target.value || 'all'; renderLogs(true); };
  if ($('slLogSearch')) $('slLogSearch').oninput = (e) => { sl.searchQuery = e.target.value || ''; renderLogs(true); };

  if ($('slLogExportBtn')) {
    $('slLogExportBtn').onclick = () => {
      const items = getFilteredLogs().map(({ tsMs, fresh, ...rest }) => rest);
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), count: items.length, logs: items }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ipstv-status-logs-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      sl.toastFn(`Exported ${items.length} log entries.`);
    };
  }

  if ($('slLogList')) {
    $('slLogList').addEventListener('click', async (e) => {
      const copyBtn = e.target.closest('[data-sl-copy]');
      if (copyBtn) {
        const text = copyBtn.dataset.slCopy || '';
        if (text && navigator.clipboard) navigator.clipboard.writeText(text).then(() => sl.toastFn(`Copied ${text.slice(0, 10)}`)).catch(() => {});
        return;
      }
      const row = e.target.closest('.sl-log-row');
      if (!row) return;
      const art = row.closest('.sl-log-entry[data-sl-id]');
      const id = art?.dataset.slId;
      if (!id) return;
      if (sl.expandedIds.has(id)) {
        sl.expandedIds.delete(id);
        renderLogs(true);
      } else {
        sl.expandedIds.add(id);
        renderLogs(true);
        const entry = sl.entryMap.get(id);
        if (entry?.category === 'code' && entry.sha) await ensureCommitDiffLoaded(entry);
      }
    });
  }

  // Telemetry chart hover tooltip
  const telCanvas = $('slTelCanvas');
  const telTip = $('slTelTooltip');
  if (telCanvas && telTip) {
    telCanvas.addEventListener('mousemove', (e) => {
      if (!sl.activeTelPoints.length) return;
      const rect = telCanvas.getBoundingClientRect();
      const rx = e.clientX - rect.left;
      const best = sl.activeTelPoints.reduce((a, b) => (Math.abs(rx - b.x) < Math.abs(rx - a.x) ? b : a));
      telTip.innerHTML = `<b>${esc(fmtClock(best.raw.timestamp || best.raw.ts))}</b><br>Latency: <b style="color:#22d3ee">${best.lat} ms</b><br>Up: <b style="color:#10b981">${best.up}%</b>`;
      telTip.style.left = `${clamp(best.x, 70, rect.width - 70)}px`;
      telTip.style.top = `${clamp(best.yLat, 50, rect.height - 10)}px`;
      telTip.classList.add('visible');
    });
    telCanvas.addEventListener('mouseleave', () => telTip.classList.remove('visible'));
  }

  // Interactive network node click popup
  const netCanvas = $('slNetCanvas');
  if (netCanvas) {
    netCanvas.addEventListener('click', (e) => {
      const rect = netCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = sl.netNodesScreen.find((n) => Math.hypot(mx - n.px, my - n.py) <= 24);
      if (!hit) return;
      sl.selectedNodeId = hit.id;
      const live = sl.browserProbes.get(hit.epId);
      const ci = ((sl.statusFeed && sl.statusFeed.endpoints) || []).find((ep) => ep.id === hit.epId);
      if ($('slPopupTitle')) $('slPopupTitle').textContent = hit.label;
      if ($('slPopupTier')) $('slPopupTier').textContent = hit.tier === 'edge' ? 'Clients & Edge Tier' : 'Firestore & CI Tier';
      if ($('slPopupDesc')) $('slPopupDesc').textContent = hit.desc;
      if ($('slPopupLive')) $('slPopupLive').textContent = live ? `${live.latencyMs} ms (${live.status})` : 'Probing…';
      if ($('slPopupCi')) $('slPopupCi').textContent = ci ? `${ci.latencyMs} ms (HTTP ${ci.httpCode})` : '—';
      $('slNodePopup')?.classList.remove('hidden');
      drawNetworkMap();
    });
  }

  window.addEventListener('resize', () => {
    if ($('statuslogs')?.classList.contains('active')) {
      drawRtChart();
      drawTelChart();
      drawNetworkMap();
    }
  });
}

export function syncStatusLogsFromAdminData(adminData) {
  if (!adminData) return;
  sl.adminData = adminData;
  (Array.isArray(adminData.liveEvents) ? adminData.liveEvents : []).forEach((ev) => {
    const type = String(ev.eventType || 'interaction');
    upsertLog({
      id: `fs_${ev.id || `${ev.createdAt}_${type}`}`,
      category: type === 'probe_change' ? 'probe' : 'event',
      categoryLabel: type === 'probe_change' ? 'Probe Transition' : 'Live Event',
      severity: type === 'sign_in' || type === 'download' || type === 'stream_play' ? 'success' : type === 'probe_change' ? 'warning' : 'info',
      title: ev.label || `Event (${type})`,
      detail: `${ev.detail || ''} · route: /${ev.route || ''}`,
      actor: `${String(ev.platform || 'web').toUpperCase()} client`,
      chip: type.toUpperCase(),
      timestamp: ev.createdAt || new Date().toISOString(),
      raw: ev
    });
  });
  (Array.isArray(adminData.auditLogs) ? adminData.auditLogs : []).forEach((l) => {
    upsertLog({
      id: `audit_${l.id || `${l.createdAt}_${l.action}`}`,
      category: 'event',
      categoryLabel: 'Admin Audit',
      severity: String(l.action || '').includes('revoke') || String(l.action || '').includes('remove') ? 'warning' : 'info',
      title: `Audit: ${l.action || 'mutation'}`,
      detail: `${l.actorEmail || l.actorUid || 'admin'} · ${l.detail || l.reason || l.targetUid || ''}`,
      actor: l.actorEmail || l.actorUid || 'admin',
      chip: 'AUDIT',
      timestamp: l.createdAt || new Date().toISOString(),
      raw: l
    });
  });
  if (sl.inited) {
    renderStatusDashboard();
    renderLogs();
  }
}

export function onStatusLogsShown() {
  if (!sl.inited) {
    sl.inited = true;
    bindEvents();
  }
  drawRtChart();
  drawTelChart();
  drawNetworkMap();
  if (!sl.hydrated) {
    runFullSweep(false);
  }
  if (!sl.timerStarted) {
    sl.timerStarted = true;
    setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (!$('statuslogs')?.classList.contains('active')) return;
      sl.countdownSec -= 1;
      if (sl.countdownSec <= 0) {
        sl.countdownSec = AUTO_SWEEP_SEC;
        runFullSweep(false);
      }
      if ($('slLogCountdown')) $('slLogCountdown').textContent = `Next sweep: ${sl.countdownSec}s`;
    }, 1000);
  }
}

export function initStatusLogs({ toast }) {
  if (typeof toast === 'function') sl.toastFn = toast;
}
