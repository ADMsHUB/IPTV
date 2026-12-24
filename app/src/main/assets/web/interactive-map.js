(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function iconPath(kind) {
    switch (kind) {
      case 'web': return 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 0c2.5 2.7 4 6.2 4 10s-1.5 7.3-4 10c-2.5-2.7-4-6.2-4-10s1.5-7.3 4-10zM2.5 9h19M2.5 15h19';
      case 'tg': return 'M21 4L3 11l6.5 2.3L18 7l-6.3 7.8L16.5 19 21 4z';
      case 'android': return 'M6 10h12v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7zm2-3a4 4 0 0 1 8 0v1H8V7zm-2 4v5m12-5v5M9 4l1.2 1.5M15 4l-1.2 1.5';
      case 'desktop': return 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm4 14h8m-4-2v2';
      case 'edge': return 'M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-4zm0 6v8m-4-4h8';
      case 'api': return 'M13 2L4 14h6l-1 8 9-12h-6l1-8z';
      case 'proxy': return 'M4 8h11l-3-3m8 11H9l3 3M4 16h3m10-8h3';
      case 'shield': return 'M12 3l7 3v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3zm-2.5 9l1.8 1.8 3.7-3.8';
      case 'db': return 'M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3zm0 0v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6m-16 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6';
      case 'stream': return 'M12 12a1 1 0 1 0 0 .01M8.5 8.5a5 5 0 0 0 0 7m7-7a5 5 0 0 1 0 7M5.5 5.5a9.2 9.2 0 0 0 0 13m13-13a9.2 9.2 0 0 1 0 13';
      case 'release': return 'M20 12l-8 8-9-9V4h7l10 8zM8 8h.01';
      case 'status': return 'M3 12h4l2.5-6 4 12 2.5-6H21';
      default: return 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z';
    }
  }

  function statusMeta(status) {
    const s = String(status || 'up').toLowerCase();
    if (s === 'down' || s === 'outage' || s === 'offline') {
      return { key: 'down', label: 'OUTAGE', color: '#f43f5e', soft: 'rgba(244,63,94,0.16)' };
    }
    if (s === 'degraded' || s === 'maintenance' || s === 'warn') {
      return { key: 'degraded', label: 'DEGRADED', color: '#f59e0b', soft: 'rgba(245,158,11,0.16)' };
    }
    return { key: 'up', label: 'OPERATIONAL', color: '#10b981', soft: 'rgba(16,185,129,0.16)' };
  }

  function fmtNum(v) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)).toLocaleString('en-US') : '0';
  }

  function buildFallbackTopology(statusFeed, streamFeed) {
    const st = statusFeed || {};
    const eps = Array.isArray(st.endpoints) ? st.endpoints : [];
    const byId = {};
    eps.forEach((e) => { byId[e.id] = e; });
    const sum = (streamFeed && streamFeed.summary) || { total: 0, live: 0, offline: 0, maintenance: 0 };
    const traffic = (st.analytics && st.analytics.traffic) || {};
    const gh = st.github || {};
    const plat = gh.perPlatformDownloads || {};
    const lat = (id, fb) => (byId[id] && byId[id].latencyMs > 0 ? byId[id].latencyMs + ' ms' : fb || 'Live');
    const es = (id) => (byId[id] && byId[id].status) || 'up';

    const nodes = [
      { id: 'web_suite', name: 'Web Suite (/WEB)', shortName: 'Web Suite', layer: 'clients', layerLabel: 'Client Surface', icon: 'web', accent: '#22d3ee', status: es('gh_web'), role: 'Browser-based Live TV player & installable PWA with Guest Mode.', description: 'Unified HLS web player, playlist loader, favorites sync, and adaptive portal across browsers.', href: 'https://axtv.xup.workers.dev/WEB/', hrefLabel: 'Open Web Player', x: 42, y: 82, w: 220, h: 78, metrics: [{ label: 'Probe Latency', value: lat('gh_web') }, { label: 'Page Views', value: fmtNum(traffic.pageViews) }, { label: 'Stream Plays', value: fmtNum(traffic.streamPlays) }] },
      { id: 'tg_miniapp', name: 'Telegram Mini App (/TG)', shortName: 'Telegram Mini App', layer: 'clients', layerLabel: 'Client Surface', icon: 'tg', accent: '#38bdf8', status: 'up', role: '5-tab embedded Telegram WebApp for live TV, streaks & sync.', description: 'Runs inside Telegram WebApp iframe with HMAC-SHA256 verification and live channels.', href: 'https://axtv.xup.workers.dev/TG/', hrefLabel: 'Open Mini App', x: 42, y: 186, w: 220, h: 78, metrics: [{ label: 'Live Channels', value: fmtNum(sum.live) + ' / ' + fmtNum(sum.total) }, { label: 'Sign-Ins', value: fmtNum(traffic.signIns) }] },
      { id: 'android_tv', name: 'Android & Smart TV', shortName: 'Android / TV App', layer: 'clients', layerLabel: 'Client Surface', icon: 'android', accent: '#10b981', status: es('gh_apps'), role: 'Native Kotlin, Jetpack Compose & Media3 streaming app.', description: 'Built for phones, tablets, and Android TV remotes with offline web fallback and streaks.', href: 'https://axtv.xup.workers.dev/APPs/', hrefLabel: 'Download App', x: 42, y: 290, w: 220, h: 78, metrics: [{ label: 'Latest Build', value: gh.latestTag || 'Latest' }, { label: 'Android DL', value: fmtNum(plat.android) }, { label: 'Portal Latency', value: lat('gh_apps') }] },
      { id: 'desktop_ios', name: 'Desktop, macOS & iOS', shortName: 'Desktop & iOS', layer: 'clients', layerLabel: 'Client Surface', icon: 'desktop', accent: '#a78bfa', status: es('gh_home'), role: 'Electron desktop & SwiftUI/WKWebView iOS shells.', description: 'Cross-platform builds sharing the unified ADMxTV player and cloud sync.', href: 'https://axtv.xup.workers.dev/APPs/', hrefLabel: 'All Platforms', x: 42, y: 394, w: 220, h: 78, metrics: [{ label: 'Windows', value: fmtNum(plat.windows) }, { label: 'Linux', value: fmtNum(plat.linux) }, { label: 'macOS / iOS', value: fmtNum(plat.macos) + ' / ' + fmtNum(plat.ios) }] },

      { id: 'axtv_edge', name: 'axtv Edge Portal', shortName: 'axtv Edge Worker', layer: 'edge', layerLabel: 'Edge & API', icon: 'edge', accent: '#22d3ee', status: st.overallStatus === 'down' ? 'down' : st.overallStatus === 'degraded' ? 'degraded' : 'up', role: 'Primary Cloudflare Worker for portal assets, CSP, CORS & live SVGs.', description: 'Serves /TG/ CSP, /data/*.json CORS, dynamic config, live SVG badges, and the interactive map.', href: 'https://axtv.xup.workers.dev/', hrefLabel: 'Visit axtv Portal', x: 440, y: 82, w: 240, h: 80, metrics: [{ label: 'Recorded Uptime', value: st.uptimePercent ? st.uptimePercent.toFixed(2) + '%' : 'Live' }, { label: 'Overall', value: String(st.overallStatus || 'operational').toUpperCase() }] },
      { id: 'ipxtv_api', name: 'ipxtv Streak & Bot API', shortName: 'ipxtv Bot & API', layer: 'edge', layerLabel: 'Edge & API', icon: 'api', accent: '#8b5cf6', status: 'up', role: 'Serverless API for Telegram bot webhook, OAuth & watch streaks.', description: 'Verifies Firebase ID tokens and Telegram HMAC signatures to award UTC-verified passes.', href: 'https://ipxtv.xup.workers.dev/health', hrefLabel: 'Check API Health', x: 440, y: 186, w: 240, h: 80, metrics: [{ label: 'Endpoint', value: 'ipxtv.xup.workers.dev' }, { label: 'Status', value: 'OPERATIONAL' }] },
      { id: 'hls_proxy', name: 'HLS Stream Proxy', shortName: 'HLS Proxy Worker', layer: 'edge', layerLabel: 'Edge & API', icon: 'proxy', accent: '#f59e0b', status: es('hls_proxy'), role: 'Edge CORS & playlist relay for compatible live HLS streams.', description: 'Normalizes cross-origin headers so browser players load live feeds reliably.', href: 'https://axtv.xup.workers.dev/Status/', hrefLabel: 'View Probe Status', x: 440, y: 290, w: 240, h: 80, metrics: [{ label: 'Probe Latency', value: lat('hls_proxy') }, { label: 'Live Streams', value: fmtNum(sum.live) }] },
      { id: 'ipstv_admin', name: 'Firebase Mirror & Core', shortName: 'Hosting & Admin', layer: 'edge', layerLabel: 'Edge & API', icon: 'shield', accent: '#ec4899', status: es('fb_home'), role: 'Firebase Hosting mirror & RBAC Admin Control Center.', description: 'Serves livefyiptv.web.app mirror alongside the noindex admin panel.', href: 'https://livefyiptv.web.app/', hrefLabel: 'Open Mirror', x: 440, y: 394, w: 240, h: 80, metrics: [{ label: 'Mirror Latency', value: lat('fb_home') }, { label: 'Access Control', value: 'RBAC + noindex' }] },

      { id: 'firestore_db', name: 'Cloud Firestore Live', shortName: 'Firestore Live DB', layer: 'data', layerLabel: 'Data & Health', icon: 'db', accent: '#10b981', status: 'up', role: 'Real-time store for traffic counters, users, favorites & streaks.', description: 'Stores public read-only aggregates and authenticated per-user sync records.', href: 'https://axtv.xup.workers.dev/Status/', hrefLabel: 'Live Metrics', x: 848, y: 82, w: 230, h: 78, metrics: [{ label: 'Total Events', value: fmtNum(traffic.totalEvents) }, { label: 'Sessions', value: fmtNum(traffic.uniqueSessions) }] },
      { id: 'stream_probe', name: 'Stream Probe Monitor', shortName: 'Stream Probes', layer: 'data', layerLabel: 'Data & Health', icon: 'stream', accent: '#22d3ee', status: 'up', role: 'Automated IPTV channel availability & latency checker.', description: 'Classifies channels into live, offline, and maintenance buckets in stream-status.json.', href: 'https://axtv.xup.workers.dev/Status/', hrefLabel: 'Inspect Channels', x: 848, y: 186, w: 230, h: 78, metrics: [{ label: 'Live / Total', value: fmtNum(sum.live) + ' / ' + fmtNum(sum.total) }, { label: 'Offline / Maint', value: fmtNum(sum.offline) + ' / ' + fmtNum(sum.maintenance) }] },
      { id: 'gh_releases', name: 'GitHub Releases API', shortName: 'GitHub Releases', layer: 'data', layerLabel: 'Data & Health', icon: 'release', accent: '#f472b6', status: es('gh_api'), role: 'Multi-platform release distribution & download telemetry.', description: 'Tracks APK, Windows, Linux, macOS, and iOS releases and download counts.', href: 'https://github.com/ADMsHUB/IPTV/releases', hrefLabel: 'View Releases', x: 848, y: 290, w: 230, h: 78, metrics: [{ label: 'Latest Tag', value: gh.latestTag || 'Latest' }, { label: 'Release DL', value: fmtNum(gh.totalReleaseDownloads) }] },
      { id: 'status_svgs', name: 'Status Hub & Live SVGs', shortName: 'Status & Live SVGs', layer: 'data', layerLabel: 'Data & Health', icon: 'status', accent: '#34d399', status: es('gh_status'), role: 'Public status dashboard, dynamic README SVGs & live JSON.', description: 'Aggregates endpoint latency, uptime history, Firestore counters, and stream health.', href: 'https://axtv.xup.workers.dev/Status/', hrefLabel: 'Open Status Hub', x: 848, y: 394, w: 230, h: 78, metrics: [{ label: 'Monitored', value: eps.length + ' endpoints' }, { label: 'Recorded Uptime', value: st.uptimePercent ? st.uptimePercent.toFixed(2) + '%' : 'Live' }] },
    ];

    nodes.forEach((n) => {
      const sm = statusMeta(n.status);
      n.statusKey = sm.key;
      n.statusLabel = sm.label;
      n.statusColor = sm.color;
      n.statusSoft = sm.soft;
    });

    const rawEdges = [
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
    const map = new Map(nodes.map((n) => [n.id, n]));
    const edges = rawEdges.map((e) => {
      const a = map.get(e.from);
      const b = map.get(e.to);
      const x1 = a.x + a.w;
      const y1 = a.y + a.h / 2;
      const x2 = b.x;
      const y2 = b.y + b.h / 2;
      const dx = Math.max(46, Math.abs(x2 - x1) * 0.5);
      return { ...e, d: 'M' + x1 + ',' + y1 + ' C' + (x1 + dx) + ',' + y1 + ' ' + (x2 - dx) + ',' + y2 + ' ' + x2 + ',' + y2 };
    });
    return { nodes, edges };
  }

  function initInteractiveMap() {
    const mount = document.getElementById('interactiveArchitectureMount');
    if (!mount) return;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = {
      topology: { nodes: [], edges: [] },
      nodesById: new Map(),
      paused: Boolean(prefersReduced),
      filter: 'all',
      pinnedTouchId: null,
      lastFocused: null,
    };

    // Create shared overlay elements once on body
    const tooltip = document.createElement('div');
    tooltip.className = 'imap-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.setAttribute('aria-hidden', 'true');
    const backdrop = document.createElement('div');
    backdrop.className = 'imap-backdrop';
    const drawer = document.createElement('aside');
    drawer.className = 'imap-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-hidden', 'true');
    const announcer = document.createElement('div');
    announcer.className = 'imap-sr-only';
    announcer.setAttribute('aria-live', 'polite');
    document.body.appendChild(tooltip);
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    document.body.appendChild(announcer);

    const motionBtn = document.getElementById('imapToggleMotion');
    const refreshBtn = document.getElementById('imapRefreshBtn');
    const filterBtns = Array.from(document.querySelectorAll('[data-imap-filter]'));

    function svgEl() {
      return mount.querySelector('#imapSvg');
    }

    function applyMotion() {
      const svg = svgEl();
      if (svg) svg.classList.toggle('is-paused', state.paused);
      if (motionBtn) {
        motionBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
        motionBtn.textContent = state.paused ? 'Resume Motion' : 'Pause Motion';
      }
    }

    function getConnected(nodeId) {
      const nodeIds = new Set([nodeId]);
      const edgeIds = new Set();
      state.topology.edges.forEach((e) => {
        if (e.from === nodeId || e.to === nodeId) {
          edgeIds.add(e.id);
          nodeIds.add(e.from);
          nodeIds.add(e.to);
        }
      });
      return { nodeIds, edgeIds };
    }

    function applyHighlight(nodeId) {
      const svg = svgEl();
      if (!svg) return;
      const allNodes = svg.querySelectorAll('.imap-node');
      const allEdges = svg.querySelectorAll('.imap-edge');
      if (!nodeId) {
        allNodes.forEach((el) => {
          const ok = state.filter === 'all' || el.getAttribute('data-layer') === state.filter;
          el.classList.remove('is-active', 'is-connected');
          el.classList.toggle('is-dimmed', !ok);
        });
        allEdges.forEach((el) => {
          const f = state.nodesById.get(el.getAttribute('data-from'));
          const t = state.nodesById.get(el.getAttribute('data-to'));
          const ok = state.filter === 'all' || (f && f.layer === state.filter) || (t && t.layer === state.filter);
          el.classList.remove('is-highlighted');
          el.classList.toggle('is-dimmed', !ok);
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
        const hit = edgeIds.has(el.getAttribute('data-edge'));
        el.classList.toggle('is-highlighted', hit);
        el.classList.toggle('is-dimmed', !hit);
      });
    }

    function positionTooltip(clientX, clientY, anchorEl) {
      const margin = 12;
      const r = tooltip.getBoundingClientRect();
      const tw = r.width || 300;
      const th = r.height || 180;
      let x = clientX + 16;
      let y = clientY + 16;
      if (anchorEl && clientX === 0 && clientY === 0) {
        const ar = anchorEl.getBoundingClientRect();
        x = ar.right + 12;
        y = ar.top;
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
        '<div class="imap-tt-cell"><div class="imap-tt-k">' + esc(m.label) + '</div><div class="imap-tt-v">' + esc(m.value) + '</div></div>'
      ).join('');
      tooltip.innerHTML =
        '<div class="imap-tt-head"><h3 class="imap-tt-title">' + esc(n.name) + '</h3>' +
        '<span class="imap-badge" style="color:' + esc(n.statusColor) + ';background:' + esc(n.statusSoft) + ';border:1px solid ' + esc(n.statusColor) + ';">' + esc(n.statusLabel) + '</span></div>' +
        '<div class="imap-tt-role">' + esc(n.role) + '</div>' +
        '<div class="imap-tt-grid">' + mHtml + '</div>' +
        '<div class="imap-tt-foot"><span>' + (pinned ? 'Tap Details to expand' : 'Click / Enter for details') + '</span>' +
        (pinned ? '<button type="button" class="imap-tt-btn" data-imap-open="' + esc(n.id) + '">Details</button>' : '') +
        '</div>';
      tooltip.classList.add('is-visible');
      tooltip.classList.toggle('is-pinned', Boolean(pinned));
      tooltip.setAttribute('aria-hidden', 'false');
      const svg = svgEl();
      positionTooltip(clientX, clientY, svg ? svg.querySelector('[data-node="' + nodeId + '"]') : null);
      const openBtn = tooltip.querySelector('[data-imap-open]');
      if (openBtn) openBtn.addEventListener('click', (ev) => { ev.stopPropagation(); openDrawer(nodeId); });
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
      const svg = svgEl();
      if (svg) svg.querySelectorAll('.imap-node').forEach((el) => el.setAttribute('aria-expanded', el.getAttribute('data-node') === nodeId ? 'true' : 'false'));
      const neighbors = state.topology.edges
        .filter((e) => e.from === nodeId || e.to === nodeId)
        .map((e) => {
          const otherId = e.from === nodeId ? e.to : e.from;
          const dir = e.from === nodeId ? '→ ' : '← ';
          const other = state.nodesById.get(otherId);
          return other ? { id: other.id, text: dir + other.shortName + ' (' + e.label + ')' } : null;
        }).filter(Boolean);

      drawer.innerHTML =
        '<div class="imap-drawer-head"><div>' +
        '<span class="imap-badge" style="color:' + esc(n.statusColor) + ';background:' + esc(n.statusSoft) + ';border:1px solid ' + esc(n.statusColor) + ';">' + esc(n.statusLabel) + ' · ' + esc(n.layerLabel) + '</span>' +
        '<h2 class="imap-drawer-title">' + esc(n.name) + '</h2></div>' +
        '<button type="button" class="imap-drawer-close" id="imapDrawerClose" aria-label="Close details">&times;</button></div>' +
        '<p class="imap-drawer-desc">' + esc(n.description) + '</p>' +
        '<div class="imap-drawer-label">Live Metrics</div>' +
        '<div class="imap-drawer-grid">' + (n.metrics || []).map((m) => '<div class="imap-drawer-stat"><span>' + esc(m.label) + '</span><strong>' + esc(m.value) + '</strong></div>').join('') + '</div>' +
        '<div class="imap-drawer-label">Connected Components (' + neighbors.length + ')</div>' +
        '<div class="imap-conn-list">' + neighbors.map((c) => '<button type="button" class="imap-conn-chip" data-imap-jump="' + esc(c.id) + '">' + esc(c.text) + '</button>').join('') + '</div>' +
        '<a class="imap-drawer-cta" href="' + esc(n.href) + '" target="_blank" rel="noopener noreferrer">' + esc(n.hrefLabel || 'Open Resource') + ' ↗</a>';

      backdrop.classList.add('is-open');
      drawer.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      announcer.textContent = n.name + ' details opened. Status: ' + n.statusLabel;

      const closeBtn = document.getElementById('imapDrawerClose');
      if (closeBtn) {
        closeBtn.addEventListener('click', closeDrawer);
        closeBtn.focus();
      }
      drawer.querySelectorAll('[data-imap-jump]').forEach((btn) => {
        btn.addEventListener('click', () => openDrawer(btn.getAttribute('data-imap-jump')));
      });
    }

    function closeDrawer() {
      drawer.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      const svg = svgEl();
      if (svg) svg.querySelectorAll('.imap-node').forEach((el) => el.setAttribute('aria-expanded', 'false'));
      applyHighlight(null);
      if (state.lastFocused && typeof state.lastFocused.focus === 'function') state.lastFocused.focus();
    }

    function renderSvg() {
      const { nodes, edges } = state.topology;
      const edgeMarkup = edges.map((e, i) =>
        '<g class="imap-edge" data-edge="' + esc(e.id) + '" data-from="' + esc(e.from) + '" data-to="' + esc(e.to) + '">' +
        '<title>' + esc(e.label) + '</title>' +
        '<path d="' + e.d + '" fill="none" stroke="' + esc(e.color) + '" stroke-opacity="0.18" stroke-width="3" stroke-linecap="round" class="imap-edge-halo"/>' +
        '<path id="ip_' + esc(e.id) + '" d="' + e.d + '" fill="none" stroke="' + esc(e.color) + '" stroke-opacity="0.62" stroke-width="1.65" stroke-dasharray="6 7" stroke-linecap="round" class="imap-edge-flow" style="animation-duration:' + esc(e.dur) + '"/>' +
        '<circle r="3" fill="' + esc(e.color) + '" class="imap-particle" filter="url(#imapSoftGlow)">' +
        '<animateMotion dur="' + esc(e.dur) + '" repeatCount="indefinite" begin="' + (i * 0.19).toFixed(2) + 's"><mpath href="#ip_' + esc(e.id) + '"/></animateMotion>' +
        '</circle></g>'
      ).join('');

      const nodeMarkup = nodes.map((n) => {
        const cx = n.x + 24;
        const cy = n.y + n.h / 2;
        const m0 = n.metrics && n.metrics[0] ? n.metrics[0].value : n.statusLabel;
        const aria = n.name + ' — ' + n.statusLabel + '. ' + n.role + ' Press Enter for details.';
        return '<g class="imap-node" data-node="' + esc(n.id) + '" data-layer="' + esc(n.layer) + '" tabindex="0" role="button" aria-label="' + esc(aria) + '" aria-expanded="false" style="--imap-accent:' + esc(n.accent) + ';">' +
          '<rect class="imap-node-bg" x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="14" fill="#0b1528" stroke="#1f3251" stroke-width="1.4"/>' +
          '<rect x="' + (n.x + 1) + '" y="' + (n.y + 14) + '" width="3.5" height="' + (n.h - 28) + '" rx="2" fill="' + esc(n.accent) + '"/>' +
          '<rect x="' + (cx - 12) + '" y="' + (cy - 16) + '" width="32" height="32" rx="9" fill="#101f3b" stroke="' + esc(n.accent) + '" stroke-opacity="0.45"/>' +
          '<g transform="translate(' + (cx - 6) + ',' + (cy - 10) + ') scale(0.84)" fill="none" stroke="' + esc(n.accent) + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' + iconPath(n.icon) + '"/></g>' +
          '<text x="' + (n.x + 54) + '" y="' + (n.y + 30) + '" fill="#f8fafc" font-size="13" font-weight="750">' + esc(n.shortName) + '</text>' +
          '<text x="' + (n.x + 54) + '" y="' + (n.y + 47) + '" fill="#94a3b8" font-size="10.2" font-weight="500">' + esc(n.layerLabel) + '</text>' +
          '<text x="' + (n.x + 54) + '" y="' + (n.y + 64) + '" fill="' + esc(n.accent) + '" font-size="10.8" font-weight="700" font-family="ui-monospace,SFMono-Regular,Consolas,monospace">' + esc(m0) + '</text>' +
          '<g transform="translate(' + (n.x + n.w - 18) + ',' + (n.y + 18) + ')">' +
          '<circle r="7.5" fill="' + esc(n.statusColor) + '" fill-opacity="0.2" class="imap-pulse"/>' +
          '<circle r="3.6" fill="' + esc(n.statusColor) + '"/></g></g>';
      }).join('');

      mount.innerHTML =
        '<svg id="imapSvg" class="imap-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 518" role="group" aria-label="ADMxTV Interactive Live Architecture Map">' +
        '<defs>' +
        '<pattern id="imapGrid" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#334155" fill-opacity="0.3"/></pattern>' +
        '<filter id="imapSoftGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
        '<filter id="imapNodeGlow" x="-25%" y="-35%" width="150%" height="170%"><feGaussianBlur stdDeviation="5.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
        '</defs>' +
        '<rect x="0" y="0" width="1120" height="518" rx="14" fill="#060c1a"/>' +
        '<rect x="0" y="0" width="1120" height="518" rx="14" fill="url(#imapGrid)"/>' +
        '<g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="10.4" font-weight="700" fill="#64748b" letter-spacing="0.9">' +
        '<text x="42" y="54">01 · CLIENTS &amp; SURFACES</text>' +
        '<text x="440" y="54">02 · CLOUDFLARE EDGE &amp; APIS</text>' +
        '<text x="848" y="54">03 · DATA, PROBES &amp; RELEASES</text></g>' +
        '<g>' + edgeMarkup + '</g>' +
        '<g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">' + nodeMarkup + '</g>' +
        '<g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="10.5" fill="#94a3b8">' +
        '<circle cx="48" cy="496" r="4" fill="#10b981"/><text x="58" y="500">Operational</text>' +
        '<circle cx="144" cy="496" r="4" fill="#f59e0b"/><text x="154" y="500">Degraded</text>' +
        '<circle cx="228" cy="496" r="4" fill="#f43f5e"/><text x="238" y="500">Outage</text>' +
        '<text x="1078" y="500" text-anchor="end" fill="#64748b">Hover / Focus / Tap for Smart Tooltips · Click / Enter for Details</text></g>' +
        '</svg>';

      const svg = svgEl();
      const nodeEls = Array.from(svg.querySelectorAll('.imap-node'));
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
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openDrawer(id); }
          else if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') { ev.preventDefault(); nodeEls[(idx + 1) % nodeEls.length].focus(); }
          else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') { ev.preventDefault(); nodeEls[(idx - 1 + nodeEls.length) % nodeEls.length].focus(); }
        });
      });

      applyMotion();
      applyHighlight(null);
    }

    async function loadLiveTopology() {
      // 1) Try Cloudflare edge /live/telemetry.json first when on same origin
      try {
        const res = await fetch('/live/telemetry.json?t=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
          const d = await res.json();
          if (d && d.topology && Array.isArray(d.topology.nodes)) {
            state.topology = d.topology;
            state.nodesById = new Map(d.topology.nodes.map((n) => [n.id, n]));
            renderSvg();
            return;
          }
        }
      } catch (_) {}

      // 2) Fallback directly to local Status JSON feeds (works on GitHub Pages, Firebase & Android WebView)
      try {
        const [stRes, strRes] = await Promise.all([
          fetch('../data/status.json?t=' + Date.now(), { cache: 'no-store' }),
          fetch('../data/stream-status.json?t=' + Date.now(), { cache: 'no-store' }),
        ]);
        const stJson = stRes.ok ? await stRes.json() : {};
        const strJson = strRes.ok ? await strRes.json() : {};
        state.topology = buildFallbackTopology(stJson, strJson);
        state.nodesById = new Map(state.topology.nodes.map((n) => [n.id, n]));
        renderSvg();
      } catch (_) {
        state.topology = buildFallbackTopology({}, {});
        state.nodesById = new Map(state.topology.nodes.map((n) => [n.id, n]));
        renderSvg();
      }
    }

    document.addEventListener('click', (ev) => {
      if (!tooltip.contains(ev.target) && !ev.target.closest('.imap-node')) {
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
    if (motionBtn) {
      motionBtn.addEventListener('click', () => {
        state.paused = !state.paused;
        applyMotion();
      });
    }
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filter = btn.getAttribute('data-imap-filter') || 'all';
        filterBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
        hideTooltip();
        applyHighlight(null);
      });
    });
    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        refreshBtn.disabled = true;
        refreshBtn.textContent = 'Syncing...';
        await loadLiveTopology();
        announcer.textContent = 'Interactive map telemetry refreshed.';
        refreshBtn.disabled = false;
        refreshBtn.textContent = 'Refresh Live';
      });
    }

    loadLiveTopology();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initInteractiveMap);
  } else {
    initInteractiveMap();
  }
})();
