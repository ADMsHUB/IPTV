import { escXml, fmtNum, fmtCompact } from './liveSvg.js';

function statusMeta(status) {
  const s = String(status || 'up').toLowerCase();
  if (s === 'down' || s === 'outage' || s === 'offline') {
    return { key: 'down', label: 'OUTAGE', color: '#f43f5e', soft: 'rgba(244,63,94,0.16)', border: '#fb7185' };
  }
  if (s === 'degraded' || s === 'maintenance' || s === 'warn') {
    return { key: 'degraded', label: 'DEGRADED', color: '#f59e0b', soft: 'rgba(245,158,11,0.16)', border: '#fbbf24' };
  }
  return { key: 'up', label: 'OPERATIONAL', color: '#10b981', soft: 'rgba(16,185,129,0.16)', border: '#34d399' };
}

function findEndpoint(data, id) {
  const list = Array.isArray(data && data.endpoints) ? data.endpoints : [];
  return list.find((e) => e.id === id) || null;
}

function epStatus(ep, fallback = 'up') {
  if (!ep) return fallback;
  return String(ep.status || fallback).toLowerCase();
}

function epLatencyText(ep, fallback = 'Live') {
  if (!ep) return fallback;
  if (ep.latencyMs > 0) return `${ep.latencyMs} ms`;
  if (ep.httpCode > 0) return `HTTP ${ep.httpCode}`;
  return fallback;
}

function iconPath(kind) {
  switch (kind) {
    case 'web':
      return 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 0c2.5 2.7 4 6.2 4 10s-1.5 7.3-4 10c-2.5-2.7-4-6.2-4-10s1.5-7.3 4-10zM2.5 9h19M2.5 15h19';
    case 'tg':
      return 'M21 4L3 11l6.5 2.3L18 7l-6.3 7.8L16.5 19 21 4z';
    case 'android':
      return 'M6 10h12v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7zm2-3a4 4 0 0 1 8 0v1H8V7zm-2 4v5m12-5v5M9 4l1.2 1.5M15 4l-1.2 1.5';
    case 'desktop':
      return 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm4 14h8m-4-2v2';
    case 'edge':
      return 'M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-4zm0 6v8m-4-4h8';
    case 'api':
      return 'M13 2L4 14h6l-1 8 9-12h-6l1-8z';
    case 'proxy':
      return 'M4 8h11l-3-3m8 11H9l3 3M4 16h3m10-8h3';
    case 'shield':
      return 'M12 3l7 3v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3zm-2.5 9l1.8 1.8 3.7-3.8';
    case 'db':
      return 'M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3zm0 0v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6m-16 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6';
    case 'stream':
      return 'M12 12a1 1 0 1 0 0 .01M8.5 8.5a5 5 0 0 0 0 7m7-7a5 5 0 0 1 0 7M5.5 5.5a9.2 9.2 0 0 0 0 13m13-13a9.2 9.2 0 0 1 0 13';
    case 'release':
      return 'M20 12l-8 8-9-9V4h7l10 8zM8 8h.01';
    case 'status':
      return 'M3 12h4l2.5-6 4 12 2.5-6H21';
    default:
      return 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z';
  }
}

export function buildTopologyModel(data) {
  const safe = data || {};
  const streams = safe.streams || { total: 0, live: 0, offline: 0, maintenance: 0 };
  const traffic = safe.traffic || {};
  const epHome = findEndpoint(safe, 'gh_home');
  const epWeb = findEndpoint(safe, 'gh_web');
  const epApps = findEndpoint(safe, 'gh_apps');
  const epStatusPage = findEndpoint(safe, 'gh_status');
  const epFb = findEndpoint(safe, 'fb_home');
  const epGhApi = findEndpoint(safe, 'gh_api');
  const epHls = findEndpoint(safe, 'hls_proxy');
  const epApi = findEndpoint(safe, 'ipxtv_api');
  const livePct = streams.total > 0 ? `${((streams.live / streams.total) * 100).toFixed(1)}%` : '--';

  const nodes = [
    // Column 1 — Clients & Surfaces (x: 42)
    {
      id: 'web_suite',
      name: 'Web Suite (/WEB)',
      shortName: 'Web Suite',
      layer: 'clients',
      layerLabel: 'Client Surface',
      icon: 'web',
      accent: '#22d3ee',
      status: epStatus(epWeb),
      role: 'Browser-based Live TV player & installable PWA with instant Guest Mode.',
      description: 'Serves the unified HLS web player, playlist loader, favorites sync, and adaptive portal across desktop and mobile browsers without requiring sign-in.',
      href: 'https://axtv.xup.workers.dev/WEB/',
      hrefLabel: 'Open Web Player',
      x: 42, y: 82, w: 220, h: 78,
      metrics: [
        { label: 'Probe Latency', value: epLatencyText(epWeb) },
        { label: 'Page Views', value: fmtNum(traffic.pageViews) },
        { label: 'Stream Plays', value: fmtCompact(traffic.streamPlays) },
      ],
    },
    {
      id: 'tg_miniapp',
      name: 'Telegram Mini App (/TG)',
      shortName: 'Telegram Mini App',
      layer: 'clients',
      layerLabel: 'Client Surface',
      icon: 'tg',
      accent: '#38bdf8',
      status: epStatus(epApi),
      role: '5-tab embedded Telegram WebApp for live TV, streaks & account sync.',
      description: 'Runs inside Telegram WebApp iframe with HMAC-SHA256 initData verification, live TV browsing, daily watch streaks, and bot deep links.',
      href: 'https://axtv.xup.workers.dev/TG/',
      hrefLabel: 'Open Mini App',
      x: 42, y: 186, w: 220, h: 78,
      metrics: [
        { label: 'Bot API Status', value: statusMeta(epStatus(epApi)).label },
        { label: 'Sign-Ins', value: fmtNum(traffic.signIns) },
        { label: 'Live Channels', value: `${fmtNum(streams.live)} / ${fmtNum(streams.total)}` },
      ],
    },
    {
      id: 'android_tv',
      name: 'Android & Smart TV',
      shortName: 'Android / TV App',
      layer: 'clients',
      layerLabel: 'Client Surface',
      icon: 'android',
      accent: '#10b981',
      status: epStatus(epApps),
      role: 'Native Kotlin, Jetpack Compose & Media3 streaming app.',
      description: 'Built for handheld phones, tablets, and Android TV remotes with offline web-asset fallback, playlist management, and Watch Streak sync.',
      href: 'https://axtv.xup.workers.dev/APPs/',
      hrefLabel: 'Download App',
      x: 42, y: 290, w: 220, h: 78,
      metrics: [
        { label: 'Latest Build', value: safe.latestTag || 'v1.1.06.5' },
        { label: 'Android Downloads', value: fmtNum(safe.perDevice && safe.perDevice.android) },
        { label: 'Portal Latency', value: epLatencyText(epApps) },
      ],
    },
    {
      id: 'desktop_ios',
      name: 'Desktop, macOS & iOS',
      shortName: 'Desktop & iOS',
      layer: 'clients',
      layerLabel: 'Client Surface',
      icon: 'desktop',
      accent: '#a78bfa',
      status: epStatus(epHome),
      role: 'Cross-platform Electron desktop & SwiftUI/WKWebView iOS shells.',
      description: 'Shares the unified ADMxTV web player and Firestore sync layer across Windows, Linux, macOS, and iOS devices.',
      href: 'https://axtv.xup.workers.dev/APPs/',
      hrefLabel: 'All Platforms',
      x: 42, y: 394, w: 220, h: 78,
      metrics: [
        { label: 'Windows', value: fmtNum(safe.perDevice && safe.perDevice.windows) },
        { label: 'Linux', value: fmtNum(safe.perDevice && safe.perDevice.linux) },
        { label: 'macOS / iOS', value: `${fmtNum(safe.perDevice && safe.perDevice.macos)} / ${fmtNum(safe.perDevice && safe.perDevice.ios)}` },
      ],
    },

    // Column 2 — Cloudflare Edge Gateway & APIs (x: 440)
    {
      id: 'axtv_edge',
      name: 'axtv Edge Portal',
      shortName: 'axtv Edge Worker',
      layer: 'edge',
      layerLabel: 'Edge & API',
      icon: 'edge',
      accent: '#22d3ee',
      status: safe.overallStatus === 'down' ? 'down' : safe.overallStatus === 'degraded' ? 'degraded' : 'up',
      role: 'Primary Cloudflare Worker serving portal assets, CSP, CORS & live SVGs.',
      description: 'Handles /TG/ iframe CSP, /data/*.json CORS, dynamic /firebase-config.json, /live/*.svg telemetry cards, and this interactive explorer at the edge.',
      href: 'https://axtv.xup.workers.dev/',
      hrefLabel: 'Visit axtv Portal',
      x: 440, y: 82, w: 240, h: 80,
      metrics: [
        { label: 'Edge POP', value: safe.colo || 'EDGE' },
        { label: 'Uptime', value: safe.uptimePercent > 0 ? `${safe.uptimePercent.toFixed(2)}%` : 'Live' },
        { label: 'Avg Latency', value: `${safe.avgLatencyMs || 0} ms` },
      ],
    },
    {
      id: 'ipxtv_api',
      name: 'ipxtv Streak & Bot API',
      shortName: 'ipxtv Bot & API',
      layer: 'edge',
      layerLabel: 'Edge & API',
      icon: 'api',
      accent: '#8b5cf6',
      status: epStatus(epApi),
      role: 'Serverless API for Telegram Webhook, OAuth, Watch Streaks & Ad-Free passes.',
      description: 'Verifies Firebase ID tokens and Telegram HMAC signatures, awards UTC-verified streak passes, and serves /health telemetry from Cloudflare Edge.',
      href: 'https://ipxtv.xup.workers.dev/health',
      hrefLabel: 'Check API Health',
      x: 440, y: 186, w: 240, h: 80,
      metrics: [
        { label: 'API Latency', value: epLatencyText(epApi) },
        { label: 'HTTP Code', value: epApi && epApi.httpCode ? String(epApi.httpCode) : '200' },
        { label: 'Edge POP', value: safe.colo || 'EDGE' },
      ],
    },
    {
      id: 'hls_proxy',
      name: 'HLS Stream Proxy',
      shortName: 'HLS Proxy Worker',
      layer: 'edge',
      layerLabel: 'Edge & API',
      icon: 'proxy',
      accent: '#f59e0b',
      status: epStatus(epHls),
      role: 'Edge CORS & playlist relay for compatible live HLS streams.',
      description: 'Normalizes cross-origin headers and playlist requests so browser players can load supported live feeds reliably without CORS failures.',
      href: 'https://axtv.xup.workers.dev/Status/',
      hrefLabel: 'View Probe Status',
      x: 440, y: 290, w: 240, h: 80,
      metrics: [
        { label: 'Probe Latency', value: epLatencyText(epHls) },
        { label: 'HTTP Response', value: epHls && epHls.httpCode ? String(epHls.httpCode) : 'OK' },
        { label: 'Live Streams', value: fmtNum(streams.live) },
      ],
    },
    {
      id: 'ipstv_admin',
      name: 'Firebase Mirror & Core',
      shortName: 'Hosting & Admin',
      layer: 'edge',
      layerLabel: 'Edge & API',
      icon: 'shield',
      accent: '#ec4899',
      status: epStatus(epFb),
      role: 'Redundant Firebase Hosting mirror & role-gated Admin Control Center.',
      description: 'Keeps livefyiptv.web.app serving portal mirrors alongside the hardened noindex admin panel (ipstv.xup.workers.dev) for ads, maintenance & logs.',
      href: 'https://livefyiptv.web.app/',
      hrefLabel: 'Open Mirror',
      x: 440, y: 394, w: 240, h: 80,
      metrics: [
        { label: 'Mirror Latency', value: epLatencyText(epFb) },
        { label: 'HTTP Code', value: epFb && epFb.httpCode ? String(epFb.httpCode) : '200' },
        { label: 'Access Control', value: 'RBAC + noindex' },
      ],
    },

    // Column 3 — Data, Telemetry & Monitoring (x: 848)
    {
      id: 'firestore_db',
      name: 'Cloud Firestore Live',
      shortName: 'Firestore Live DB',
      layer: 'data',
      layerLabel: 'Data & Health',
      icon: 'db',
      accent: '#10b981',
      status: safe.firestoreLive ? 'up' : 'degraded',
      role: 'Real-time cloud store for traffic counters, users, favorites & streaks.',
      description: 'Stores public read-only aggregates (traffic_metrics/live, public_metrics/live) and authenticated per-user sync records with strict Firestore security rules.',
      href: 'https://axtv.xup.workers.dev/Status/',
      hrefLabel: 'Live Metrics',
      x: 848, y: 82, w: 230, h: 78,
      metrics: [
        { label: 'Sync Mode', value: safe.firestoreLive ? 'Firestore Live' : 'Snapshot Cache' },
        { label: 'Users', value: fmtNum(safe.totalUsers || traffic.uniqueSessions) },
        { label: 'Total Events', value: fmtNum(traffic.totalEvents) },
      ],
    },
    {
      id: 'stream_probe',
      name: 'Stream Probe Monitor',
      shortName: 'Stream Probes',
      layer: 'data',
      layerLabel: 'Data & Health',
      icon: 'stream',
      accent: streams.live > 0 ? '#22d3ee' : '#f59e0b',
      status: streams.total > 0 && streams.live / streams.total < 0.3 ? 'degraded' : 'up',
      role: 'Automated IPTV channel availability & latency checker.',
      description: 'Continuously classifies monitored channels into live, offline, and maintenance buckets written to /data/stream-status.json for players and SVG badges.',
      href: 'https://axtv.xup.workers.dev/Status/',
      hrefLabel: 'Inspect Channels',
      x: 848, y: 186, w: 230, h: 78,
      metrics: [
        { label: 'Live / Total', value: `${fmtNum(streams.live)} / ${fmtNum(streams.total)}` },
        { label: 'Health Ratio', value: livePct },
        { label: 'Offline / Maint', value: `${fmtNum(streams.offline)} / ${fmtNum(streams.maintenance)}` },
      ],
    },
    {
      id: 'gh_releases',
      name: 'GitHub Releases API',
      shortName: 'GitHub Releases',
      layer: 'data',
      layerLabel: 'Data & Health',
      icon: 'release',
      accent: '#f472b6',
      status: epStatus(epGhApi),
      role: 'Multi-platform release distribution & download telemetry source.',
      description: 'Tracks APK, Windows, Linux, macOS, and iOS release assets and merges GitHub download totals with live portal download counters.',
      href: 'https://github.com/ADMsHUB/IPTV/releases',
      hrefLabel: 'View Releases',
      x: 848, y: 290, w: 230, h: 78,
      metrics: [
        { label: 'Latest Tag', value: safe.latestTag || 'v1.1.06.5' },
        { label: 'Combined DL', value: fmtNum(safe.combinedDownloads) },
        { label: 'API Latency', value: epLatencyText(epGhApi) },
      ],
    },
    {
      id: 'status_svgs',
      name: 'Status Hub & Live SVGs',
      shortName: 'Status & Live SVGs',
      layer: 'data',
      layerLabel: 'Data & Health',
      icon: 'status',
      accent: '#34d399',
      status: epStatus(epStatusPage),
      role: 'Public status dashboard, dynamic README SVGs & live JSON telemetry.',
      description: 'Aggregates endpoint latency, uptime history, Firestore counters, and stream health into /Status/ and zero-cache /live/*.svg visuals.',
      href: 'https://axtv.xup.workers.dev/Status/',
      hrefLabel: 'Open Status Hub',
      x: 848, y: 394, w: 230, h: 78,
      metrics: [
        { label: 'Monitored', value: `${(safe.endpoints || []).length} endpoints` },
        { label: 'Recorded Uptime', value: safe.uptimePercent > 0 ? `${safe.uptimePercent.toFixed(2)}%` : 'Live' },
        { label: 'Updated', value: safe.updatedLabel || 'Live UTC' },
      ],
    },
  ];

  // Attach computed status colors & labels
  for (const n of nodes) {
    const sm = statusMeta(n.status);
    n.statusKey = sm.key;
    n.statusLabel = sm.label;
    n.statusColor = sm.color;
    n.statusSoft = sm.soft;
  }

  const edges = [
    { id: 'e_web_axtv', from: 'web_suite', to: 'axtv_edge', label: 'HTTPS / Assets', color: '#22d3ee', dur: '2.6s' },
    { id: 'e_web_hls', from: 'web_suite', to: 'hls_proxy', label: 'HLS Playlist', color: '#f59e0b', dur: '3.1s' },
    { id: 'e_tg_axtv', from: 'tg_miniapp', to: 'axtv_edge', label: 'WebApp UI', color: '#38bdf8', dur: '2.9s' },
    { id: 'e_tg_api', from: 'tg_miniapp', to: 'ipxtv_api', label: 'HMAC initData', color: '#8b5cf6', dur: '2.3s' },
    { id: 'e_and_api', from: 'android_tv', to: 'ipxtv_api', label: 'Streak Sync', color: '#10b981', dur: '2.7s' },
    { id: 'e_and_hls', from: 'android_tv', to: 'hls_proxy', label: 'Media3 Stream', color: '#10b981', dur: '3.4s' },
    { id: 'e_desk_axtv', from: 'desktop_ios', to: 'axtv_edge', label: 'Shared Shell', color: '#a78bfa', dur: '3.5s' },
    { id: 'e_desk_fb', from: 'desktop_ios', to: 'ipstv_admin', label: 'Hosting Mirror', color: '#ec4899', dur: '3.2s' },
    { id: 'e_axtv_fs', from: 'axtv_edge', to: 'firestore_db', label: 'Live Counters', color: '#22d3ee', dur: '2.4s' },
    { id: 'e_axtv_svg', from: 'axtv_edge', to: 'status_svgs', label: 'no-store SVGs', color: '#34d399', dur: '2.8s' },
    { id: 'e_api_fs', from: 'ipxtv_api', to: 'firestore_db', label: 'Auth & Streaks', color: '#8b5cf6', dur: '2.2s' },
    { id: 'e_api_svg', from: 'ipxtv_api', to: 'status_svgs', label: '/health Probe', color: '#a78bfa', dur: '3.0s' },
    { id: 'e_hls_stream', from: 'hls_proxy', to: 'stream_probe', label: 'Channel Check', color: '#f59e0b', dur: '2.9s' },
    { id: 'e_fb_fs', from: 'ipstv_admin', to: 'firestore_db', label: 'RBAC Controls', color: '#ec4899', dur: '3.6s' },
    { id: 'e_fb_rel', from: 'ipstv_admin', to: 'gh_releases', label: 'Release Sync', color: '#f472b6', dur: '3.8s' },
    { id: 'e_stream_svg', from: 'stream_probe', to: 'status_svgs', label: 'stream-status', color: '#22d3ee', dur: '2.5s' },
    { id: 'e_rel_svg', from: 'gh_releases', to: 'status_svgs', label: 'Download Totals', color: '#f472b6', dur: '3.3s' },
  ];

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const builtEdges = edges.map((e) => {
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    const x1 = a.x + a.w;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;

    let d;
    if (a.layer === b.layer) {
      // Same-column curved arc on the outer right side
      const bend = 48;
      d = `M${x1},${y1} C${x1 + bend},${y1} ${x2 + b.w + bend},${y2} ${x2 + b.w},${y2}`;
    } else {
      const dx = Math.max(46, Math.abs(x2 - x1) * 0.5);
      d = `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
    }
    return { ...e, d };
  });

  return { nodes, edges: builtEdges };
}

export function renderArchitectureSvg(data, options = {}) {
  const embedded = Boolean(options.embedded);
  const { nodes, edges } = buildTopologyModel(data);
  const st = statusMeta(data && data.overallStatus);
  const safeUpdated = escXml((data && data.updatedLabel) || 'Live UTC');
  const safeColo = escXml((data && data.colo) || 'EDGE');

  const edgeSvg = edges.map((e, i) => `
    <g class="arch-edge" data-edge="${escXml(e.id)}" data-from="${escXml(e.from)}" data-to="${escXml(e.to)}">
      <title>${escXml(e.label)} (${escXml(e.from)} → ${escXml(e.to)})</title>
      <path d="${e.d}" fill="none" stroke="${escXml(e.color)}" stroke-opacity="0.18" stroke-width="3" stroke-linecap="round" class="edge-halo"/>
      <path id="p_${escXml(e.id)}" d="${e.d}" fill="none" stroke="${escXml(e.color)}" stroke-opacity="0.62" stroke-width="1.65" stroke-dasharray="6 7" stroke-linecap="round" class="edge-flow" style="animation-duration:${escXml(e.dur)}"/>
      <circle r="3" fill="${escXml(e.color)}" class="edge-particle" filter="url(#softGlow)">
        <animateMotion dur="${escXml(e.dur)}" repeatCount="indefinite" begin="${(i * 0.19).toFixed(2)}s">
          <mpath href="#p_${escXml(e.id)}"/>
        </animateMotion>
      </circle>
    </g>`).join('');

  const nodeSvg = nodes.map((n) => {
    const primaryMetric = n.metrics[0] ? `${n.metrics[0].label}: ${n.metrics[0].value}` : '';
    const secondaryMetric = n.metrics[1] ? `${n.metrics[1].label}: ${n.metrics[1].value}` : '';
    const aria = `${n.name} — ${n.statusLabel}. ${n.role} ${primaryMetric}. Press Enter for details.`;
    const cx = n.x + 24;
    const cy = n.y + n.h / 2;
    const shortMetric = n.metrics[0] ? `${n.metrics[0].value}` : n.statusLabel;

    return `
    <g class="arch-node" data-node="${escXml(n.id)}" data-layer="${escXml(n.layer)}" data-status="${escXml(n.statusKey)}"
       tabindex="0" role="button" aria-label="${escXml(aria)}" aria-expanded="false"
       style="--node-accent:${escXml(n.accent)};--node-status:${escXml(n.statusColor)};">
      <title>${escXml(n.name)} (${escXml(n.statusLabel)}) — ${escXml(n.role)} | ${escXml(primaryMetric)}${secondaryMetric ? ' · ' + escXml(secondaryMetric) : ''}</title>
      <rect class="node-bg" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14" fill="#0b1528" stroke="#1f3251" stroke-width="1.4"/>
      <rect class="node-accent-bar" x="${n.x + 1}" y="${n.y + 14}" width="3.5" height="${n.h - 28}" rx="2" fill="${escXml(n.accent)}"/>
      <rect x="${cx - 12}" y="${cy - 16}" width="32" height="32" rx="9" fill="#101f3b" stroke="${escXml(n.accent)}" stroke-opacity="0.45" stroke-width="1"/>
      <g transform="translate(${cx - 6},${cy - 10}) scale(0.84)" fill="none" stroke="${escXml(n.accent)}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="${iconPath(n.icon)}"/>
      </g>
      <text x="${n.x + 54}" y="${n.y + 30}" fill="#f8fafc" font-size="13" font-weight="750" class="node-title">${escXml(n.shortName)}</text>
      <text x="${n.x + 54}" y="${n.y + 47}" fill="#94a3b8" font-size="10.2" font-weight="500">${escXml(n.layerLabel)}</text>
      <text x="${n.x + 54}" y="${n.y + 64}" fill="${escXml(n.accent)}" font-size="10.8" font-weight="700" font-family="ui-monospace,SFMono-Regular,Consolas,monospace">${escXml(shortMetric)}</text>
      <g class="node-status-dot" transform="translate(${n.x + n.w - 18},${n.y + 18})">
        <circle r="7.5" fill="${escXml(n.statusColor)}" fill-opacity="0.18" class="pulse-ring"/>
        <circle r="3.6" fill="${escXml(n.statusColor)}"/>
      </g>
    </g>`;
  }).join('');

  return `${embedded ? '' : '<?xml version="1.0" encoding="UTF-8"?>\n'}<svg xmlns="http://www.w3.org/2000/svg" ${embedded ? 'id="admxtvInteractiveSvg"' : ''} width="1120" height="532" viewBox="0 0 1120 532" role="${embedded ? 'group' : 'img'}" aria-label="ADMxTV Interactive Live Ecosystem Architecture Map">
  <defs>
    <linearGradient id="archBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#050a16"/>
      <stop offset="50%" stop-color="#0a1326"/>
      <stop offset="100%" stop-color="#0e1630"/>
    </linearGradient>
    <linearGradient id="archBorder" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.6"/>
      <stop offset="50%" stop-color="#8b5cf6" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#10b981" stop-opacity="0.6"/>
    </linearGradient>
    <pattern id="archGrid" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="1" fill="#334155" fill-opacity="0.32"/>
    </pattern>
    <filter id="softGlow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="2.6" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <filter id="nodeGlow" x="-25%" y="-35%" width="150%" height="170%">
      <feGaussianBlur stdDeviation="5.5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <style>
    .edge-flow { animation: archFlow linear infinite; }
    @keyframes archFlow { to { stroke-dashoffset: -26; } }
    .pulse-ring { transform-box: fill-box; transform-origin: center; animation: archPulse 2.2s ease-out infinite; }
    @keyframes archPulse {
      0% { transform: scale(0.75); opacity: 0.75; }
      70% { transform: scale(1.65); opacity: 0.0; }
      100% { transform: scale(1.65); opacity: 0.0; }
    }
    .arch-node { cursor: pointer; outline: none; transition: opacity 220ms ease, transform 220ms ease; transform-box: fill-box; transform-origin: center; }
    .arch-node .node-bg { transition: stroke 220ms ease, fill 220ms ease, stroke-width 220ms ease, filter 220ms ease; }
    .arch-node:hover .node-bg,
    .arch-node:focus-visible .node-bg,
    .arch-node.is-active .node-bg,
    .arch-node.is-connected .node-bg {
      fill: #122342;
      stroke: var(--node-accent, #22d3ee);
      stroke-width: 2.1;
      filter: url(#nodeGlow);
    }
    .arch-node:hover, .arch-node:focus-visible, .arch-node.is-active {
      transform: translateY(-2px) scale(1.018);
    }
    .arch-node.is-dimmed { opacity: 0.24; }
    .arch-edge { transition: opacity 220ms ease; }
    .arch-edge.is-dimmed { opacity: 0.12; }
    .arch-edge.is-highlighted .edge-halo { stroke-opacity: 0.48; stroke-width: 5.5; }
    .arch-edge.is-highlighted .edge-flow { stroke-opacity: 1; stroke-width: 2.4; }
    .is-paused .edge-flow,
    .is-paused .pulse-ring { animation-play-state: paused !important; }
    .is-paused .edge-particle { display: none; }
    @media (prefers-reduced-motion: reduce) {
      .edge-flow, .pulse-ring { animation: none !important; }
      .edge-particle { display: none; }
      .arch-node, .arch-node .node-bg, .arch-edge { transition: none !important; }
    }
  </style>

  <rect x="1" y="1" width="1118" height="530" rx="18" fill="url(#archBg)" stroke="url(#archBorder)" stroke-width="1.5"/>
  <rect x="1" y="1" width="1118" height="530" rx="18" fill="url(#archGrid)"/>

  <!-- Header -->
  <g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">
    <circle cx="30" cy="30" r="5" fill="${escXml(st.color)}"/>
    <circle cx="30" cy="30" r="9" fill="${escXml(st.color)}" fill-opacity="0.22" class="pulse-ring"/>
    <text x="46" y="35" fill="#f8fafc" font-size="14" font-weight="800" letter-spacing="0.4">ADMxTV LIVE ECOSYSTEM MAP</text>
    <text x="278" y="35" fill="#94a3b8" font-size="11.2" font-weight="600">Edge POP: ${safeColo} · ${(data && data.firestoreLive) ? 'Firestore Live' : 'Status Snapshot'} · Updated ${safeUpdated}</text>

    <rect x="948" y="17" width="146" height="26" rx="13" fill="#0d1b33" stroke="${escXml(st.border)}" stroke-width="1"/>
    <text x="1021" y="34" text-anchor="middle" fill="${escXml(st.color)}" font-size="10.8" font-weight="800" letter-spacing="0.8">${escXml(st.label)}</text>

    <!-- Column headers -->
    <text x="42" y="68" fill="#64748b" font-size="10.4" font-weight="700" letter-spacing="0.9">01 · CLIENTS &amp; SURFACES</text>
    <text x="440" y="68" fill="#64748b" font-size="10.4" font-weight="700" letter-spacing="0.9">02 · CLOUDFLARE EDGE &amp; APIS</text>
    <text x="848" y="68" fill="#64748b" font-size="10.4" font-weight="700" letter-spacing="0.9">03 · DATA, PROBES &amp; RELEASES</text>
  </g>

  <!-- Edges -->
  <g class="arch-edges">${edgeSvg}</g>

  <!-- Nodes -->
  <g class="arch-nodes" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">${nodeSvg}</g>

  <!-- Footer Legend -->
  <g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="10.5" fill="#94a3b8">
    <circle cx="48" cy="504" r="4" fill="#10b981"/>
    <text x="58" y="508">Operational</text>
    <circle cx="142" cy="504" r="4" fill="#f59e0b"/>
    <text x="152" y="508">Degraded / Maintenance</text>
    <circle cx="298" cy="504" r="4" fill="#f43f5e"/>
    <text x="308" y="508">Outage</text>
    <text x="1078" y="508" text-anchor="end" fill="#64748b">Hover / Focus / Tap nodes for Smart Tooltips · Click for Details</text>
  </g>
</svg>`;
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderInteractivePageHtml(data) {
  const topology = buildTopologyModel(data);
  const inlineSvg = renderArchitectureSvg(data, { embedded: true });
  const initialPayload = safeJsonForScript({
    overallStatus: data.overallStatus,
    uptimePercent: data.uptimePercent,
    avgLatencyMs: data.avgLatencyMs,
    colo: data.colo,
    updatedLabel: data.updatedLabel,
    firestoreLive: Boolean(data.firestoreLive),
    streams: data.streams,
    combinedDownloads: data.combinedDownloads,
    totalUsers: data.totalUsers || (data.traffic && data.traffic.uniqueSessions) || 0,
    topology,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#050a16">
  <title>ADMxTV Interactive Live Architecture SVG</title>
  <style>
    :root {
      --bg: #040814;
      --panel: #0b1427;
      --panel-soft: rgba(11, 20, 39, 0.88);
      --border: #1e2f4d;
      --text: #f8fafc;
      --muted: #94a3b8;
      --cyan: #22d3ee;
      --emerald: #10b981;
      --amber: #f59e0b;
      --rose: #f43f5e;
      --violet: #8b5cf6;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: radial-gradient(circle at 20% 0%, #101d3b 0%, var(--bg) 55%); color: var(--text); font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; min-height: 100vh; }
    .shell { max-width: 1220px; margin: 0 auto; padding: 20px 18px 40px; }
    .topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 16px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand-dot { width: 11px; height: 11px; border-radius: 999px; background: var(--emerald); box-shadow: 0 0 14px var(--emerald); }
    .brand h1 { margin: 0; font-size: clamp(18px, 2.4vw, 24px); font-weight: 800; letter-spacing: -0.02em; }
    .brand p { margin: 2px 0 0; font-size: 13px; color: var(--muted); }
    .controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .btn, .chip {
      appearance: none; border: 1px solid var(--border); background: var(--panel); color: var(--text);
      min-height: 40px; padding: 0 13px; border-radius: 10px; font-size: 12.5px; font-weight: 700;
      cursor: pointer; display: inline-flex; align-items: center; gap: 6px; text-decoration: none;
      transition: border-color 180ms ease, background 180ms ease, box-shadow 180ms ease, transform 180ms ease;
    }
    .btn:hover, .chip:hover, .btn:focus-visible, .chip:focus-visible {
      border-color: var(--cyan); background: #122342; box-shadow: 0 0 0 2px rgba(34,211,238,0.18); outline: none;
    }
    .chip[aria-pressed="true"] { border-color: var(--cyan); background: rgba(34,211,238,0.16); color: #cffafe; }
    .stage-wrap {
      position: relative; background: #060c1a; border: 1px solid var(--border); border-radius: 20px;
      padding: 12px; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,0.45);
    }
    .svg-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
    #admxtvInteractiveSvg { width: 100%; min-width: 780px; height: auto; display: block; }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; margin-bottom: 14px; }
    .kpi { background: var(--panel-soft); border: 1px solid var(--border); border-radius: 14px; padding: 12px 14px; }
    .kpi-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); font-weight: 700; }
    .kpi-val { font-size: 20px; font-weight: 800; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .tooltip {
      position: fixed; z-index: 60; width: min(310px, calc(100vw - 24px));
      background: rgba(9, 17, 34, 0.96); backdrop-filter: blur(14px);
      border: 1px solid rgba(34, 211, 238, 0.5); border-radius: 14px; padding: 13px 14px;
      box-shadow: 0 18px 42px rgba(0,0,0,0.6), 0 0 24px rgba(34,211,238,0.16);
      pointer-events: none; opacity: 0; transform: translateY(6px) scale(0.98);
      transition: opacity 150ms ease, transform 150ms ease;
    }
    .tooltip.is-visible { opacity: 1; transform: translateY(0) scale(1); }
    .tooltip.is-pinned { pointer-events: auto; }
    .tt-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .tt-title { font-size: 14px; font-weight: 800; margin: 0; }
    .tt-badge { font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 999px; letter-spacing: 0.06em; }
    .tt-role { font-size: 12px; color: #cbd5e1; margin: 7px 0 8px; line-height: 1.45; }
    .tt-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-bottom: 8px; }
    .tt-m { background: rgba(15, 29, 54, 0.9); border: 1px solid #1f3251; border-radius: 8px; padding: 6px 8px; }
    .tt-m-k { font-size: 10px; color: var(--muted); }
    .tt-m-v { font-size: 12px; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .tt-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--cyan); font-weight: 700; }
    .tt-open-btn { border: 1px solid var(--cyan); background: rgba(34,211,238,0.16); color: #cffafe; border-radius: 8px; padding: 5px 9px; font-size: 11px; font-weight: 700; cursor: pointer; }
    .drawer-backdrop { position: fixed; inset: 0; z-index: 70; background: rgba(2, 6, 18, 0.56); backdrop-filter: blur(4px); opacity: 0; pointer-events: none; transition: opacity 200ms ease; }
    .drawer-backdrop.is-open { opacity: 1; pointer-events: auto; }
    .drawer {
      position: fixed; top: 0; right: 0; bottom: 0; z-index: 80; width: min(410px, 100vw);
      background: #081022; border-left: 1px solid var(--border); padding: 20px;
      overflow-y: auto; transform: translateX(100%); transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
      box-shadow: -20px 0 50px rgba(0,0,0,0.55);
    }
    .drawer.is-open { transform: translateX(0); }
    .drawer-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
    .drawer-title { margin: 4px 0 0; font-size: 20px; font-weight: 800; }
    .drawer-close { min-width: 44px; min-height: 44px; border-radius: 12px; border: 1px solid var(--border); background: var(--panel); color: var(--text); font-size: 18px; cursor: pointer; }
    .drawer-desc { font-size: 13.5px; color: #cbd5e1; line-height: 1.6; margin: 12px 0 16px; }
    .drawer-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin-bottom: 16px; }
    .drawer-stat { background: #0d1830; border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; }
    .drawer-stat span { display: block; font-size: 10.5px; color: var(--muted); font-weight: 700; text-transform: uppercase; }
    .drawer-stat strong { display: block; font-size: 15px; margin-top: 3px; }
    .drawer-section-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); font-weight: 800; margin: 16px 0 8px; }
    .conn-list { display: flex; flex-wrap: wrap; gap: 8px; }
    .conn-chip {
      border: 1px solid var(--border); background: #0e1c36; color: var(--text);
      padding: 7px 11px; border-radius: 10px; font-size: 12px; font-weight: 700; cursor: pointer;
    }
    .conn-chip:hover, .conn-chip:focus-visible { border-color: var(--cyan); outline: none; }
    .drawer-cta { display: inline-flex; align-items: center; justify-content: center; width: 100%; min-height: 46px; margin-top: 18px; border-radius: 12px; background: linear-gradient(135deg, #06b6d4, #6366f1); color: #fff; font-weight: 800; text-decoration: none; font-size: 13.5px; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); border: 0; }
    @media (prefers-reduced-motion: reduce) {
      .tooltip, .drawer, .drawer-backdrop, .btn, .chip { transition: none !important; }
    }
    @media (max-width: 640px) {
      .drawer { top: auto; left: 0; right: 0; bottom: 0; width: 100vw; max-height: 82vh; border-left: none; border-top: 1px solid var(--border); border-radius: 20px 20px 0 0; transform: translateY(100%); }
      .drawer.is-open { transform: translateY(0); }
    }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-dot" id="liveDot" aria-hidden="true"></span>
        <div>
          <h1>ADMxTV Interactive Live Architecture</h1>
          <p>Hover or focus for smart tooltips · Select to trace connections · Click or press Enter for full details</p>
        </div>
      </div>
      <div class="controls" role="toolbar" aria-label="Interactive diagram controls">
        <button type="button" class="chip" data-filter="all" aria-pressed="true">All</button>
        <button type="button" class="chip" data-filter="clients" aria-pressed="false">Clients</button>
        <button type="button" class="chip" data-filter="edge" aria-pressed="false">Edge &amp; API</button>
        <button type="button" class="chip" data-filter="data" aria-pressed="false">Data &amp; Health</button>
        <button type="button" class="btn" id="toggleMotionBtn" aria-pressed="false">Pause Motion</button>
        <button type="button" class="btn" id="refreshBtn">Refresh Live</button>
        <a class="btn" href="https://axtv.xup.workers.dev/Status/">Status Hub</a>
      </div>
    </header>

    <section class="kpi-strip" aria-label="Live summary metrics">
      <div class="kpi"><div class="kpi-label">Overall Status</div><div class="kpi-val" id="kpiStatus">--</div></div>
      <div class="kpi"><div class="kpi-label">Recorded Uptime</div><div class="kpi-val" id="kpiUptime">--</div></div>
      <div class="kpi"><div class="kpi-label">Live Channels</div><div class="kpi-val" id="kpiStreams">--</div></div>
      <div class="kpi"><div class="kpi-label">Total Downloads</div><div class="kpi-val" id="kpiDownloads">--</div></div>
      <div class="kpi"><div class="kpi-label">Edge POP &amp; Sync</div><div class="kpi-val" id="kpiColo">--</div></div>
    </section>

    <main class="stage-wrap" id="svgStage">
      <div class="svg-scroll">${inlineSvg}</div>
    </main>
  </div>

  <div class="tooltip" id="smartTooltip" role="tooltip" aria-hidden="true"></div>
  <div class="drawer-backdrop" id="drawerBackdrop"></div>
  <aside class="drawer" id="detailDrawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle" aria-hidden="true"></aside>
  <div class="sr-only" id="liveAnnouncer" aria-live="polite"></div>

  <script id="initialTelemetry" type="application/json">${initialPayload}</script>
  <script>
  (function () {
    const initial = JSON.parse(document.getElementById('initialTelemetry').textContent);
    const svg = document.getElementById('admxtvInteractiveSvg');
    const tooltip = document.getElementById('smartTooltip');
    const drawer = document.getElementById('detailDrawer');
    const backdrop = document.getElementById('drawerBackdrop');
    const announcer = document.getElementById('liveAnnouncer');
    const motionBtn = document.getElementById('toggleMotionBtn');
    const refreshBtn = document.getElementById('refreshBtn');
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let state = {
      data: initial,
      nodesById: new Map(),
      edges: [],
      activeId: null,
      pinnedTouchId: null,
      paused: Boolean(prefersReduced),
      filter: 'all',
      lastFocused: null,
    };

    function esc(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function indexModel(d) {
      state.data = d;
      state.nodesById = new Map((d.topology.nodes || []).map((n) => [n.id, n]));
      state.edges = d.topology.edges || [];
      document.getElementById('kpiStatus').textContent = String(d.overallStatus || 'operational').toUpperCase();
      document.getElementById('kpiUptime').textContent = d.uptimePercent > 0 ? d.uptimePercent.toFixed(2) + '%' : 'Live';
      document.getElementById('kpiStreams').textContent = (d.streams.live || 0).toLocaleString() + ' / ' + (d.streams.total || 0).toLocaleString();
      document.getElementById('kpiDownloads').textContent = (d.combinedDownloads || 0).toLocaleString();
      document.getElementById('kpiColo').textContent = (d.colo || 'EDGE') + (d.firestoreLive ? ' · Live' : ' · Snap');
      const dot = document.getElementById('liveDot');
      const c = d.overallStatus === 'down' ? '#f43f5e' : d.overallStatus === 'degraded' ? '#f59e0b' : '#10b981';
      dot.style.background = c;
      dot.style.boxShadow = '0 0 14px ' + c;
      for (const n of d.topology.nodes || []) {
        const el = svg.querySelector('[data-node="' + n.id + '"]');
        if (!el) continue;
        el.setAttribute('data-status', n.statusKey);
        el.style.setProperty('--node-status', n.statusColor);
        const circles = el.querySelectorAll('.node-status-dot circle');
        circles.forEach((cir) => cir.setAttribute('fill', n.statusColor));
        const texts = el.querySelectorAll('text');
        if (texts[2] && n.metrics[0]) texts[2].textContent = n.metrics[0].value;
      }
    }

    function applyMotionState() {
      svg.classList.toggle('is-paused', state.paused);
      motionBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
      motionBtn.textContent = state.paused ? 'Resume Motion' : 'Pause Motion';
    }

    function getConnected(nodeId) {
      const nodeIds = new Set([nodeId]);
      const edgeIds = new Set();
      for (const e of state.edges) {
        if (e.from === nodeId || e.to === nodeId) {
          edgeIds.add(e.id);
          nodeIds.add(e.from);
          nodeIds.add(e.to);
        }
      }
      return { nodeIds, edgeIds };
    }

    function applyHighlight(nodeId) {
      state.activeId = nodeId;
      const allNodes = svg.querySelectorAll('.arch-node');
      const allEdges = svg.querySelectorAll('.arch-edge');
      if (!nodeId) {
        allNodes.forEach((el) => {
          const match = state.filter === 'all' || el.getAttribute('data-layer') === state.filter;
          el.classList.remove('is-active', 'is-connected');
          el.classList.toggle('is-dimmed', !match);
        });
        allEdges.forEach((el) => {
          const f = state.nodesById.get(el.getAttribute('data-from'));
          const t = state.nodesById.get(el.getAttribute('data-to'));
          const match = state.filter === 'all' || (f && f.layer === state.filter) || (t && t.layer === state.filter);
          el.classList.remove('is-highlighted');
          el.classList.toggle('is-dimmed', !match);
        });
        return;
      }
      const { nodeIds, edgeIds } = getConnected(nodeId);
      allNodes.forEach((el) => {
        const id = el.getAttribute('data-node');
        el.classList.toggle('is-active', id === nodeId);
        el.classList.toggle('is-connected', id !== nodeId && nodeIds.has(id));
        el.classList.toggle('is-dimmed', !nodeIds.has(id));
      });
      allEdges.forEach((el) => {
        const id = el.getAttribute('data-edge');
        const hit = edgeIds.has(id);
        el.classList.toggle('is-highlighted', hit);
        el.classList.toggle('is-dimmed', !hit);
      });
    }

    function positionTooltip(clientX, clientY, anchorEl) {
      const margin = 12;
      const rect = tooltip.getBoundingClientRect();
      const tw = rect.width || 300;
      const th = rect.height || 180;
      let x = clientX + 16;
      let y = clientY + 16;
      if (anchorEl && (clientX === 0 && clientY === 0)) {
        const r = anchorEl.getBoundingClientRect();
        x = r.right + 12;
        y = r.top;
      }
      if (x + tw + margin > window.innerWidth) x = Math.max(margin, clientX - tw - 16);
      if (x + tw + margin > window.innerWidth) x = window.innerWidth - tw - margin;
      if (x < margin) x = margin;
      if (y + th + margin > window.innerHeight) y = Math.max(margin, window.innerHeight - th - margin);
      if (y < margin) y = margin;
      tooltip.style.left = x + 'px';
      tooltip.style.top = y + 'px';
    }

    function showTooltip(nodeId, clientX, clientY, pinned) {
      const n = state.nodesById.get(nodeId);
      if (!n) return;
      const mHtml = (n.metrics || []).slice(0, 2).map((m) =>
        '<div class="tt-m"><div class="tt-m-k">' + esc(m.label) + '</div><div class="tt-m-v">' + esc(m.value) + '</div></div>'
      ).join('');
      tooltip.innerHTML =
        '<div class="tt-head"><h3 class="tt-title">' + esc(n.name) + '</h3>' +
        '<span class="tt-badge" style="color:' + esc(n.statusColor) + ';background:' + esc(n.statusSoft) + ';border:1px solid ' + esc(n.statusColor) + ';">' + esc(n.statusLabel) + '</span></div>' +
        '<div class="tt-role">' + esc(n.role) + '</div>' +
        '<div class="tt-metrics">' + mHtml + '</div>' +
        '<div class="tt-foot"><span>' + (pinned ? 'Tap Details to expand' : 'Click / Enter for details') + '</span>' +
        (pinned ? '<button type="button" class="tt-open-btn" data-open-detail="' + esc(n.id) + '">Details</button>' : '') +
        '</div>';
      tooltip.classList.add('is-visible');
      tooltip.classList.toggle('is-pinned', Boolean(pinned));
      tooltip.setAttribute('aria-hidden', 'false');
      const anchor = svg.querySelector('[data-node="' + nodeId + '"]');
      positionTooltip(clientX, clientY, anchor);
      const openBtn = tooltip.querySelector('[data-open-detail]');
      if (openBtn) {
        openBtn.addEventListener('click', (ev) => { ev.stopPropagation(); openDrawer(nodeId); });
      }
    }

    function hideTooltip() {
      tooltip.classList.remove('is-visible', 'is-pinned');
      tooltip.setAttribute('aria-hidden', 'true');
      state.pinnedTouchId = null;
    }

    function openDrawer(nodeId) {
      const n = state.nodesById.get(nodeId);
      if (!n) return;
      state.lastFocused = document.activeElement;
      hideTooltip();
      applyHighlight(nodeId);
      svg.querySelectorAll('.arch-node').forEach((el) => {
        el.setAttribute('aria-expanded', el.getAttribute('data-node') === nodeId ? 'true' : 'false');
      });
      const neighbors = state.edges
        .filter((e) => e.from === nodeId || e.to === nodeId)
        .map((e) => {
          const otherId = e.from === nodeId ? e.to : e.from;
          const dir = e.from === nodeId ? '→ ' : '← ';
          const other = state.nodesById.get(otherId);
          return other ? { id: other.id, text: dir + other.shortName + ' (' + e.label + ')' } : null;
        }).filter(Boolean);

      drawer.innerHTML =
        '<div class="drawer-head"><div>' +
        '<span class="tt-badge" style="color:' + esc(n.statusColor) + ';background:' + esc(n.statusSoft) + ';border:1px solid ' + esc(n.statusColor) + ';">' + esc(n.statusLabel) + ' · ' + esc(n.layerLabel) + '</span>' +
        '<h2 class="drawer-title" id="drawerTitle">' + esc(n.name) + '</h2></div>' +
        '<button type="button" class="drawer-close" id="drawerCloseBtn" aria-label="Close details">&times;</button></div>' +
        '<p class="drawer-desc">' + esc(n.description) + '</p>' +
        '<div class="drawer-section-title">Live Metrics</div>' +
        '<div class="drawer-grid">' + (n.metrics || []).map((m) => '<div class="drawer-stat"><span>' + esc(m.label) + '</span><strong>' + esc(m.value) + '</strong></div>').join('') + '</div>' +
        '<div class="drawer-section-title">Connected Components (' + neighbors.length + ')</div>' +
        '<div class="conn-list">' + neighbors.map((c) => '<button type="button" class="conn-chip" data-jump="' + esc(c.id) + '">' + esc(c.text) + '</button>').join('') + '</div>' +
        '<a class="drawer-cta" href="' + esc(n.href) + '" target="_blank" rel="noopener noreferrer">' + esc(n.hrefLabel || 'Open Resource') + ' ↗</a>';

      backdrop.classList.add('is-open');
      drawer.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      announcer.textContent = n.name + ' details opened. Status: ' + n.statusLabel;

      const closeBtn = document.getElementById('drawerCloseBtn');
      if (closeBtn) {
        closeBtn.addEventListener('click', closeDrawer);
        closeBtn.focus();
      }
      drawer.querySelectorAll('[data-jump]').forEach((btn) => {
        btn.addEventListener('click', () => openDrawer(btn.getAttribute('data-jump')));
      });
    }

    function closeDrawer() {
      drawer.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      svg.querySelectorAll('.arch-node').forEach((el) => el.setAttribute('aria-expanded', 'false'));
      applyHighlight(null);
      if (state.lastFocused && typeof state.lastFocused.focus === 'function') {
        state.lastFocused.focus();
      }
    }

    function bindNodes() {
      const nodeEls = Array.from(svg.querySelectorAll('.arch-node'));
      nodeEls.forEach((el, idx) => {
        const id = el.getAttribute('data-node');
        el.addEventListener('pointerenter', (ev) => {
          if (ev.pointerType === 'touch') return;
          applyHighlight(id);
          showTooltip(id, ev.clientX, ev.clientY, false);
        });
        el.addEventListener('pointermove', (ev) => {
          if (ev.pointerType === 'touch') return;
          positionTooltip(ev.clientX, ev.clientY, el);
        });
        el.addEventListener('pointerleave', (ev) => {
          if (ev.pointerType === 'touch') return;
          hideTooltip();
          if (!drawer.classList.contains('is-open')) applyHighlight(null);
        });
        el.addEventListener('focus', () => {
          applyHighlight(id);
          showTooltip(id, 0, 0, false);
        });
        el.addEventListener('blur', () => {
          if (!state.pinnedTouchId && !drawer.classList.contains('is-open')) {
            hideTooltip();
            applyHighlight(null);
          }
        });
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const isTouch = window.matchMedia && window.matchMedia('(hover: none)').matches;
          if (isTouch && state.pinnedTouchId !== id) {
            state.pinnedTouchId = id;
            applyHighlight(id);
            const r = el.getBoundingClientRect();
            showTooltip(id, r.left + r.width / 2, r.bottom, true);
            return;
          }
          openDrawer(id);
        });
        el.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            openDrawer(id);
          } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
            ev.preventDefault();
            nodeEls[(idx + 1) % nodeEls.length].focus();
          } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
            ev.preventDefault();
            nodeEls[(idx - 1 + nodeEls.length) % nodeEls.length].focus();
          }
        });
      });
    }

    document.addEventListener('click', (ev) => {
      if (!tooltip.contains(ev.target) && !ev.target.closest('.arch-node')) {
        hideTooltip();
        if (!drawer.classList.contains('is-open')) applyHighlight(null);
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        hideTooltip();
        if (drawer.classList.contains('is-open')) closeDrawer();
        else applyHighlight(null);
      }
    });
    backdrop.addEventListener('click', closeDrawer);
    motionBtn.addEventListener('click', () => {
      state.paused = !state.paused;
      applyMotionState();
    });
    document.querySelectorAll('[data-filter]').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.filter = chip.getAttribute('data-filter');
        document.querySelectorAll('[data-filter]').forEach((c) => c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'));
        hideTooltip();
        applyHighlight(null);
      });
    });
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.disabled = true;
      refreshBtn.textContent = 'Syncing...';
      try {
        const res = await fetch('/live/telemetry.json?t=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
          const next = await res.json();
          indexModel(next);
          announcer.textContent = 'Live telemetry refreshed.';
        }
      } catch (_) {}
      refreshBtn.disabled = false;
      refreshBtn.textContent = 'Refresh Live';
    });

    indexModel(initial);
    applyMotionState();
    bindNodes();
  })();
  </script>
</body>
</html>`;
}
