/**
 * ADMxTV Interactive Live Ecosystem Architecture Map for ipxtv.xup.workers.dev.
 * Mirrors https://axtv.xup.workers.dev/live/interactive with full layer filters,
 * animated packet trails, smart floating tooltips, connected-path tracing,
 * slide-over detail drawer, keyboard/touch accessibility, and ZERO innerHTML sinks.
 */

function escXml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeHttpUrl(rawUrl, fallback) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch (_) {}
  return fallback;
}

function statusMeta(status) {
  const s = String(status || 'operational').toLowerCase();
  if (['down', 'outage', 'offline', 'error', 'failed', 'unhealthy'].includes(s)) {
    return { key: 'down', label: 'OUTAGE', color: '#f43f5e', soft: 'rgba(244,63,94,0.16)', border: '#fb7185' };
  }
  if (['degraded', 'maintenance', 'warn', 'checking', 'standby', 'unconfigured'].includes(s)) {
    return { key: 'degraded', label: s === 'unconfigured' ? 'PENDING' : 'DEGRADED', color: '#f59e0b', soft: 'rgba(245,158,11,0.16)', border: '#fbbf24' };
  }
  return { key: 'up', label: 'OPERATIONAL', color: '#10b981', soft: 'rgba(16,185,129,0.16)', border: '#34d399' };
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

export function buildEcosystemModel(snap = {}, env = {}) {
  const portalBase = safeHttpUrl(env && env.PUBLIC_PORTAL_URL, 'https://axtv.xup.workers.dev').replace(/\/+$/, '');
  const adminBase = safeHttpUrl(env && env.ADMIN_PORTAL_URL, 'https://ipstv.xup.workers.dev').replace(/\/+$/, '');
  const svcs = snap.services || {};
  const iso = snap.isolateMetrics || {};
  const colo = String(snap.colo || 'EDGE');
  const cacheTier = String(snap.cacheTier || 'edge+ram');
  const reqsText = String(iso.requestsServed ?? 0);
  const plText = String(iso.playlistRequests ?? 0);

  const nodes = [
    {
      id: 'web_suite', name: 'Web Suite (/WEB)', shortName: 'Web Suite', layer: 'clients', layerLabel: 'Client Surface',
      icon: 'web', accent: '#22d3ee', serviceKey: 'edge', status: svcs.edge || 'operational',
      role: 'Browser-based Live TV player & installable PWA with instant Guest Mode.',
      description: 'Serves the unified HLS web player, playlist loader, favorites sync, and adaptive portal across desktop and mobile browsers without requiring sign-in.',
      href: `${portalBase}/WEB/`, hrefLabel: 'Open Web Player', x: 42, y: 82, w: 220, h: 78,
      metrics: [{ label: 'Edge POP', value: colo }, { label: 'Mode', value: 'PWA + Guest' }, { label: 'Playlist API', value: 'M3U / M3U8' }]
    },
    {
      id: 'tg_miniapp', name: 'Telegram Mini App (/TG)', shortName: 'Telegram Mini App', layer: 'clients', layerLabel: 'Client Surface',
      icon: 'tg', accent: '#38bdf8', serviceKey: 'storage', status: svcs.storage || 'operational',
      role: '5-tab embedded Telegram WebApp for live TV, streaks & account sync.',
      description: 'Runs inside Telegram WebApp with HMAC-SHA256 initData verification, live TV browsing, daily watch streaks, and bot deep links.',
      href: `${portalBase}/TG/`, hrefLabel: 'Open Mini App', x: 42, y: 186, w: 220, h: 78,
      metrics: [{ label: 'Bot Vault', value: statusMeta(svcs.storage).label }, { label: 'Auth', value: 'HMAC / OIDC' }, { label: 'Edge POP', value: colo }]
    },
    {
      id: 'android_tv', name: 'Android & Smart TV', shortName: 'Android / TV App', layer: 'clients', layerLabel: 'Client Surface',
      icon: 'android', accent: '#10b981', serviceKey: 'api', status: svcs.api || 'operational',
      role: 'Native Kotlin, Jetpack Compose & Media3 streaming app.',
      description: 'Built for handheld phones, tablets, and Android TV remotes with offline web-asset fallback, playlist studio sync, and Watch Streaks.',
      href: `${portalBase}/APPs/`, hrefLabel: 'Download App', x: 42, y: 290, w: 220, h: 78,
      metrics: [{ label: 'API Status', value: statusMeta(svcs.api).label }, { label: 'Media Stack', value: 'Media3 HLS' }, { label: 'Sync', value: 'Firestore' }]
    },
    {
      id: 'desktop_ios', name: 'Playlist Studio & Web', shortName: 'Playlist Studio', layer: 'clients', layerLabel: 'Client Surface',
      icon: 'desktop', accent: '#a78bfa', serviceKey: 'api', status: svcs.api || 'operational',
      role: 'Public /PlayList hub & personal /Studio M3U playlist builder.',
      description: 'Lets viewers copy official ADMxTV M3U/M3U8 links or create, customize, and share their own /p/{id}/index.m3u IPTV playlists.',
      href: `${portalBase}/PlayList/`, hrefLabel: 'Open /PlayList', x: 42, y: 394, w: 220, h: 78,
      metrics: [{ label: 'M3U Requests', value: plText }, { label: 'Endpoints', value: '/index.m3u*' }, { label: 'Cache', value: cacheTier }]
    },
    {
      id: 'axtv_edge', name: 'axtv Edge Portal', shortName: 'axtv Edge Worker', layer: 'edge', layerLabel: 'Edge & API',
      icon: 'edge', accent: '#22d3ee', serviceKey: 'edge', status: svcs.edge || 'operational',
      role: 'Primary Cloudflare Worker serving portal assets, CSP, M3U & live SVGs.',
      description: 'Connects to ipxtv internally via Service Binding (API_WORKER -> ipxtv) to eliminate Error 1042 and falls back to the built-in default playlist if needed.',
      href: `${portalBase}/`, hrefLabel: 'Visit axtv Portal', x: 440, y: 82, w: 240, h: 80,
      metrics: [{ label: 'Edge POP', value: colo }, { label: 'Binding', value: 'API_WORKER' }, { label: 'Security', value: 'Strict CSP' }]
    },
    {
      id: 'ipxtv_api', name: 'ipxtv Core API & SSR', shortName: 'ipxtv Bot & API', layer: 'edge', layerLabel: 'Edge & API',
      icon: 'api', accent: '#8b5cf6', serviceKey: 'api', status: svcs.api || 'operational',
      role: 'Serverless API for Telegram Webhook, OAuth, Watch Streaks & SSR Status.',
      description: 'Verifies Firebase JWT and Telegram HMAC/OIDC tokens, awards UTC-verified streak passes, serves M3U feeds, and renders this SSR console.',
      href: '/health', hrefLabel: 'Check /health JSON', x: 440, y: 186, w: 240, h: 80,
      metrics: [{ label: 'Isolate Reqs', value: reqsText }, { label: 'Success Rate', value: `${iso.successRatePct ?? 100}%` }, { label: 'API Version', value: `v${snap.apiVersion || '2.0'}` }]
    },
    {
      id: 'hybrid_cache', name: '3-Tier Hybrid Cache', shortName: 'Hybrid Cache', layer: 'edge', layerLabel: 'Edge & API',
      icon: 'proxy', accent: '#f59e0b', serviceKey: 'kv', status: svcs.kv || 'operational',
      role: 'RAM Map + optional Upstash Redis + Cloudflare Edge Cache API.',
      description: 'Accelerates /public-config, /web-config, /auth/telegram/config, and M3U playlist delivery with instant invalidation on admin updates.',
      href: '/public-config', hrefLabel: 'Inspect Config', x: 440, y: 290, w: 240, h: 80,
      metrics: [{ label: 'Active Tier', value: cacheTier }, { label: 'Hit Ratio', value: `${iso.cacheHitRatioPct ?? 0}%` }, { label: 'Hits', value: String(iso.cacheHits ?? 0) }]
    },
    {
      id: 'ipstv_admin', name: 'Admin Control Center', shortName: 'ipstv Admin RBAC', layer: 'edge', layerLabel: 'Edge & API',
      icon: 'shield', accent: '#ec4899', serviceKey: 'auth', status: svcs.auth || 'operational',
      role: 'Role-gated control panel for playlists, ads, maintenance & logs.',
      description: 'Enforces Owner/Admin/Moderator/Analyst RBAC over Firebase Auth tokens with strict noindex isolation and Telegram audit mirroring.',
      href: `${adminBase}/`, hrefLabel: 'Open Admin', x: 440, y: 394, w: 240, h: 80,
      metrics: [{ label: 'Access Control', value: 'RBAC + JWT' }, { label: 'Auth State', value: statusMeta(svcs.auth).label }, { label: 'Vault Sync', value: statusMeta(svcs.storage).label }]
    },
    {
      id: 'firestore_db', name: 'Cloud Firestore Live', shortName: 'Firestore Live DB', layer: 'data', layerLabel: 'Data & Health',
      icon: 'db', accent: '#10b981', serviceKey: 'db', status: svcs.db || 'operational',
      role: 'Real-time cloud store for playlists, traffic stats, users & streaks.',
      description: 'Accessed from ipxtv over signed Service Account REST API with atomic transactions, batch helpers, and strict zero-trust Firestore rules.',
      href: '#services', hrefLabel: 'View Subsystems', x: 848, y: 82, w: 230, h: 78,
      metrics: [{ label: 'Status', value: statusMeta(svcs.db).label }, { label: 'Protocol', value: 'REST v1 JWT' }, { label: 'Mode', value: snap.firebaseConfigured ? 'Connected' : 'Pending' }]
    },
    {
      id: 'stream_probe', name: 'Playlist & M3U Delivery', shortName: 'M3U Playlist Feeds', layer: 'data', layerLabel: 'Data & Health',
      icon: 'stream', accent: '#22d3ee', serviceKey: 'api', status: svcs.api || 'operational',
      role: 'Master /index.m3u, /iptv/index.m3u8 & user /p/{id}/index.m3u feeds.',
      description: 'Merges official sports, main TV, and movies sources with deduplication, geo-time analytics, and resilient Edge fallback against Error 1042.',
      href: `${portalBase}/index.m3u`, hrefLabel: 'Open Master M3U', x: 848, y: 186, w: 230, h: 78,
      metrics: [{ label: 'Playlist Hits', value: plText }, { label: 'Fallback', value: 'Built-in Edge' }, { label: 'Format', value: 'M3U / M3U8' }]
    },
    {
      id: 'tg_vault', name: 'Telegram Vault & Bot', shortName: 'Telegram Vault v2', layer: 'data', layerLabel: 'Data & Health',
      icon: 'release', accent: '#f472b6', serviceKey: 'storage', status: svcs.storage || 'operational',
      role: 'Encrypted Envelope v2 chunk storage, support tickets & alerts.',
      description: 'Processes 24/7 Telegram Bot commands, dispatches admin audit alerts to topic threads, and stores chunked backups safely.',
      href: '/telegram/webhook', hrefLabel: 'Webhook Readiness', x: 848, y: 290, w: 230, h: 78,
      metrics: [{ label: 'Vault Status', value: statusMeta(svcs.storage).label }, { label: 'Encryption', value: 'Envelope v2' }, { label: 'Mode', value: '24/7 Worker' }]
    },
    {
      id: 'status_svgs', name: 'Interactive Live SVGs', shortName: 'Status & Live SVGs', layer: 'data', layerLabel: 'Data & Health',
      icon: 'status', accent: '#34d399', serviceKey: 'edge', status: svcs.edge || 'operational',
      role: 'Public /live/interactive explorer & dynamic telemetry badges.',
      description: 'Aggregates endpoint health, Security Posture checks, Asset Health rings, and latency history into zero-cache SSR HTML and SVG maps.',
      href: `${portalBase}/live/interactive`, hrefLabel: 'Open Full Map', x: 848, y: 394, w: 230, h: 78,
      metrics: [{ label: 'Security', value: `${(snap.securityPosture && snap.securityPosture.scorePct) || 80}%` }, { label: 'POP', value: colo }, { label: 'UTC', value: String(snap.utcDate || 'Live') }]
    }
  ];

  for (const n of nodes) {
    const sm = statusMeta(n.status);
    n.statusKey = sm.key;
    n.statusLabel = sm.label;
    n.statusColor = sm.color;
    n.statusSoft = sm.soft;
  }

  const edges = [
    { id: 'e_web_axtv', from: 'web_suite', to: 'axtv_edge', label: 'HTTPS / Assets', color: '#22d3ee', dur: '2.6s' },
    { id: 'e_web_cache', from: 'web_suite', to: 'hybrid_cache', label: 'M3U / Config', color: '#f59e0b', dur: '3.1s' },
    { id: 'e_tg_axtv', from: 'tg_miniapp', to: 'axtv_edge', label: 'WebApp UI', color: '#38bdf8', dur: '2.9s' },
    { id: 'e_tg_api', from: 'tg_miniapp', to: 'ipxtv_api', label: 'HMAC initData', color: '#8b5cf6', dur: '2.3s' },
    { id: 'e_and_api', from: 'android_tv', to: 'ipxtv_api', label: 'Streak Sync', color: '#10b981', dur: '2.7s' },
    { id: 'e_and_cache', from: 'android_tv', to: 'hybrid_cache', label: 'Media3 Feed', color: '#10b981', dur: '3.4s' },
    { id: 'e_desk_axtv', from: 'desktop_ios', to: 'axtv_edge', label: 'Studio Shell', color: '#a78bfa', dur: '3.5s' },
    { id: 'e_desk_adm', from: 'desktop_ios', to: 'ipstv_admin', label: 'Admin Policy', color: '#ec4899', dur: '3.2s' },
    { id: 'e_axtv_fs', from: 'axtv_edge', to: 'firestore_db', label: 'Live Counters', color: '#22d3ee', dur: '2.4s' },
    { id: 'e_axtv_svg', from: 'axtv_edge', to: 'status_svgs', label: '/live/interactive', color: '#34d399', dur: '2.8s' },
    { id: 'e_api_fs', from: 'ipxtv_api', to: 'firestore_db', label: 'Auth & Streaks', color: '#8b5cf6', dur: '2.2s' },
    { id: 'e_api_svg', from: 'ipxtv_api', to: 'status_svgs', label: '/health Probe', color: '#a78bfa', dur: '3.0s' },
    { id: 'e_cache_stream', from: 'hybrid_cache', to: 'stream_probe', label: 'Cached M3U', color: '#f59e0b', dur: '2.9s' },
    { id: 'e_adm_fs', from: 'ipstv_admin', to: 'firestore_db', label: 'RBAC Controls', color: '#ec4899', dur: '3.6s' },
    { id: 'e_adm_vault', from: 'ipstv_admin', to: 'tg_vault', label: 'Audit Alerts', color: '#f472b6', dur: '3.8s' },
    { id: 'e_stream_svg', from: 'stream_probe', to: 'status_svgs', label: 'Geo Telemetry', color: '#22d3ee', dur: '2.5s' },
    { id: 'e_vault_svg', from: 'tg_vault', to: 'status_svgs', label: 'Vault Status', color: '#f472b6', dur: '3.3s' }
  ];

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const builtEdges = edges.map((e) => {
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    const x1 = a.x + a.w;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const dx = Math.max(46, Math.abs(x2 - x1) * 0.5);
    return { ...e, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` };
  });

  return { nodes, edges: builtEdges };
}

export function renderInteractiveEcosystemCss() {
  return `
.eco-panel{border-color:rgba(34,211,238,.36);background:linear-gradient(160deg,var(--surface2),var(--surface));margin:0;min-width:0;overflow:hidden;position:relative;isolation:isolate}
.eco-controls{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.eco-chip{cursor:pointer;min-height:32px;padding:0 11px;border-radius:9px;border:1px solid var(--line2);background:var(--surface);color:var(--muted);font-size:11px;font-weight:750;font-family:var(--mono);display:inline-flex;align-items:center;gap:5px;text-decoration:none;transition:.16s ease}
.eco-chip:hover,.eco-chip:focus-visible{border-color:var(--cyan);color:var(--text);outline:none}
.eco-chip[aria-pressed="true"]{border-color:var(--cyan);background:rgba(34,211,238,.16);color:var(--cyan)}
.eco-stage{border-radius:14px;border:1px solid var(--line);background:#050b18;padding:8px;overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}
#ipxtvInteractiveSvg{width:100%;min-width:740px;height:auto;display:block}
#ipxtvInteractiveSvg .edge-flow{animation:ecoFlow linear infinite}
@keyframes ecoFlow{to{stroke-dashoffset:-26}}
#ipxtvInteractiveSvg .pulse-ring{transform-box:fill-box;transform-origin:center;animation:ecoPulse 2.2s ease-out infinite}
@keyframes ecoPulse{0%{transform:scale(.75);opacity:.75}70%{transform:scale(1.65);opacity:0}100%{transform:scale(1.65);opacity:0}}
#ipxtvInteractiveSvg .arch-node{cursor:pointer;outline:none;transition:opacity .2s ease,transform .2s ease;transform-box:fill-box;transform-origin:center}
#ipxtvInteractiveSvg .arch-node .node-bg{transition:stroke .2s ease,fill .2s ease,stroke-width .2s ease}
#ipxtvInteractiveSvg .arch-node:hover .node-bg,#ipxtvInteractiveSvg .arch-node:focus-visible .node-bg,#ipxtvInteractiveSvg .arch-node.is-active .node-bg,#ipxtvInteractiveSvg .arch-node.is-connected .node-bg{fill:#132648;stroke:var(--node-accent,#22d3ee);stroke-width:2.2}
#ipxtvInteractiveSvg .arch-node.is-dimmed{opacity:.24}
#ipxtvInteractiveSvg .arch-edge{transition:opacity .2s ease}
#ipxtvInteractiveSvg .arch-edge.is-dimmed{opacity:.12}
#ipxtvInteractiveSvg .arch-edge.is-highlighted .edge-halo{stroke-opacity:.5;stroke-width:5.5}
#ipxtvInteractiveSvg .arch-edge.is-highlighted .edge-flow{stroke-opacity:1;stroke-width:2.4}
#ipxtvInteractiveSvg.is-paused .edge-flow,#ipxtvInteractiveSvg.is-paused .pulse-ring{animation-play-state:paused!important}
#ipxtvInteractiveSvg.is-paused .edge-particle{display:none}
.eco-tooltip{position:fixed;z-index:95;width:min(300px,calc(100vw - 24px));background:rgba(9,17,34,.96);backdrop-filter:blur(14px);border:1px solid rgba(34,211,238,.55);border-radius:14px;padding:12px 13px;box-shadow:0 18px 42px rgba(0,0,0,.6);pointer-events:none;opacity:0;transform:translateY(6px);transition:opacity .15s ease,transform .15s ease;color:#f1f5f9}
.eco-tooltip.is-visible{opacity:1;transform:translateY(0)}
.eco-tooltip.is-pinned{pointer-events:auto}
.eco-tt-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.eco-tt-title{font-size:13.5px;font-weight:800;margin:0;color:#f8fafc}
.eco-tt-badge{font-size:9.5px;font-weight:800;font-family:var(--mono);padding:3px 7px;border-radius:999px;white-space:nowrap}
.eco-tt-role{font-size:11.5px;color:#cbd5e1;margin:6px 0 8px;line-height:1.45}
.eco-tt-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:8px}
.eco-tt-m{background:rgba(15,29,54,.92);border:1px solid #1f3251;border-radius:8px;padding:5px 7px}
.eco-tt-m span{display:block;font-size:9.5px;color:#94a3b8}
.eco-tt-m strong{display:block;font-size:11.5px;color:#f8fafc;font-family:var(--mono)}
.eco-tt-foot{display:flex;align-items:center;justify-content:space-between;font-size:10.5px;color:#22d3ee;font-weight:700}
.eco-open-btn{border:1px solid #22d3ee;background:rgba(34,211,238,.16);color:#cffafe;border-radius:7px;padding:4px 9px;font-size:10.5px;font-weight:750;cursor:pointer}
.eco-backdrop{position:fixed;inset:0;z-index:100;background:rgba(2,6,18,.62);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity .2s ease}
.eco-backdrop.is-open{opacity:1;pointer-events:auto}
.eco-drawer{position:fixed;top:0;right:0;bottom:0;z-index:110;width:min(420px,100vw);background:#081124;color:#f8fafc;border-left:1px solid #1f385c;padding:20px;overflow-y:auto;transform:translateX(100%);transition:transform .24s cubic-bezier(.22,1,.36,1);box-shadow:-20px 0 50px rgba(0,0,0,.55)}
.eco-drawer.is-open{transform:translateX(0)}
.eco-drawer-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}
.eco-drawer-close{min-width:40px;min-height:40px;border-radius:10px;border:1px solid #244068;background:#0e1d38;color:#f8fafc;font-size:18px;cursor:pointer}
.eco-drawer-desc{font-size:13px;color:#cbd5e1;line-height:1.6;margin:10px 0 14px}
.eco-drawer-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:14px}
.eco-drawer-stat{background:#0e1c36;border:1px solid #1f385c;border-radius:10px;padding:9px 11px}
.eco-drawer-stat span{display:block;font-size:10px;color:#94a3b8;font-family:var(--mono);text-transform:uppercase}
.eco-drawer-stat strong{display:block;font-size:14px;color:#f8fafc;font-family:var(--mono);margin-top:2px}
.eco-conn-list{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px}
.eco-conn-chip{border:1px solid #244068;background:#0f2040;color:#e2e8f0;padding:6px 10px;border-radius:9px;font-size:11.5px;font-weight:700;cursor:pointer}
.eco-conn-chip:hover,.eco-conn-chip:focus-visible{border-color:#22d3ee;color:#cffafe;outline:none}
.eco-drawer-cta{display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:44px;margin-top:16px;border-radius:11px;background:linear-gradient(135deg,#06b6d4,#6366f1);color:#fff;font-weight:800;text-decoration:none;font-size:13px}
@media(prefers-reduced-motion:reduce){#ipxtvInteractiveSvg .edge-flow,#ipxtvInteractiveSvg .pulse-ring{animation:none!important}#ipxtvInteractiveSvg .edge-particle{display:none}}
@media(max-width:640px){.eco-drawer{top:auto;left:0;right:0;bottom:0;width:100vw;max-height:82vh;border-left:none;border-top:1px solid #1f385c;border-radius:18px 18px 0 0;transform:translateY(100%)}.eco-drawer.is-open{transform:translateY(0)}}
`;
}

export function renderInteractiveEcosystemSvg(snap = {}, env = {}) {
  const { nodes, edges } = buildEcosystemModel(snap, env);
  const st = statusMeta(snap.status || 'operational');
  const safeColo = escXml(snap.colo || 'EDGE');
  const safeUtc = escXml(snap.utcDate || 'Live UTC');

  const edgeSvg = edges.map((e, i) => `
    <g class="arch-edge" data-edge="${escXml(e.id)}" data-from="${escXml(e.from)}" data-to="${escXml(e.to)}">
      <title>${escXml(e.label)} (${escXml(e.from)} → ${escXml(e.to)})</title>
      <path d="${e.d}" fill="none" stroke="${escXml(e.color)}" stroke-opacity="0.18" stroke-width="3" stroke-linecap="round" class="edge-halo"/>
      <path id="eco_p_${escXml(e.id)}" d="${e.d}" fill="none" stroke="${escXml(e.color)}" stroke-opacity="0.64" stroke-width="1.65" stroke-dasharray="6 7" stroke-linecap="round" class="edge-flow" style="animation-duration:${escXml(e.dur)}"/>
      <circle r="3" fill="${escXml(e.color)}" class="edge-particle">
        <animateMotion dur="${escXml(e.dur)}" repeatCount="indefinite" begin="${(i * 0.19).toFixed(2)}s">
          <mpath href="#eco_p_${escXml(e.id)}"/>
        </animateMotion>
      </circle>
    </g>`).join('');

  const nodeSvg = nodes.map((n) => {
    const shortMetric = n.metrics[0] ? n.metrics[0].value : n.statusLabel;
    const cx = n.x + 24;
    const cy = n.y + n.h / 2;
    return `
    <g class="arch-node" data-node="${escXml(n.id)}" data-layer="${escXml(n.layer)}" data-status="${escXml(n.statusKey)}"
       tabindex="0" role="button" aria-label="${escXml(n.name + ' — ' + n.statusLabel)}" aria-expanded="false"
       style="--node-accent:${escXml(n.accent)};--node-status:${escXml(n.statusColor)};">
      <rect class="node-bg" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14" fill="#0b1528" stroke="#1f3251" stroke-width="1.4"/>
      <rect x="${n.x + 1}" y="${n.y + 14}" width="3.5" height="${n.h - 28}" rx="2" fill="${escXml(n.accent)}"/>
      <rect x="${cx - 12}" y="${cy - 16}" width="32" height="32" rx="9" fill="#101f3b" stroke="${escXml(n.accent)}" stroke-opacity="0.48" stroke-width="1"/>
      <g transform="translate(${cx - 6},${cy - 10}) scale(0.84)" fill="none" stroke="${escXml(n.accent)}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="${iconPath(n.icon)}"/>
      </g>
      <text x="${n.x + 54}" y="${n.y + 30}" fill="#f8fafc" font-size="13" font-weight="750">${escXml(n.shortName)}</text>
      <text x="${n.x + 54}" y="${n.y + 47}" fill="#94a3b8" font-size="10.2" font-weight="500">${escXml(n.layerLabel)}</text>
      <text x="${n.x + 54}" y="${n.y + 64}" fill="${escXml(n.accent)}" font-size="10.8" font-weight="700" font-family="ui-monospace,Consolas,monospace">${escXml(shortMetric)}</text>
      <g class="node-status-dot" transform="translate(${n.x + n.w - 18},${n.y + 18})">
        <circle r="7.5" fill="${escXml(n.statusColor)}" fill-opacity="0.18" class="pulse-ring"/>
        <circle r="3.6" fill="${escXml(n.statusColor)}"/>
      </g>
    </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" id="ipxtvInteractiveSvg" width="1120" height="532" viewBox="0 0 1120 532" role="group" aria-label="ADMxTV Interactive Live Ecosystem Architecture Map">
  <defs>
    <linearGradient id="ecoBg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#050a16"/><stop offset="50%" stop-color="#0a1326"/><stop offset="100%" stop-color="#0e1630"/></linearGradient>
    <linearGradient id="ecoBorder" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22d3ee" stop-opacity="0.65"/><stop offset="50%" stop-color="#8b5cf6" stop-opacity="0.65"/><stop offset="100%" stop-color="#10b981" stop-opacity="0.6"/></linearGradient>
    <pattern id="ecoGrid" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#334155" fill-opacity="0.32"/></pattern>
  </defs>
  <rect x="1" y="1" width="1118" height="530" rx="18" fill="url(#ecoBg)" stroke="url(#ecoBorder)" stroke-width="1.5"/>
  <rect x="1" y="1" width="1118" height="530" rx="18" fill="url(#ecoGrid)"/>
  <g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">
    <circle cx="30" cy="30" r="5" fill="${escXml(st.color)}"/>
    <circle cx="30" cy="30" r="9" fill="${escXml(st.color)}" fill-opacity="0.22" class="pulse-ring"/>
    <text x="46" y="35" fill="#f8fafc" font-size="14" font-weight="800" letter-spacing="0.4">ADMxTV LIVE ECOSYSTEM MAP</text>
    <text x="278" y="35" fill="#94a3b8" font-size="11.2" font-weight="600">Edge POP: ${safeColo} · SSR Live · ${safeUtc}</text>
    <rect x="948" y="17" width="146" height="26" rx="13" fill="#0d1b33" stroke="${escXml(st.border)}" stroke-width="1"/>
    <text x="1021" y="34" text-anchor="middle" fill="${escXml(st.color)}" font-size="10.8" font-weight="800" letter-spacing="0.8">${escXml(st.label)}</text>
    <text x="42" y="68" fill="#64748b" font-size="10.4" font-weight="700" letter-spacing="0.9">01 · CLIENTS &amp; SURFACES</text>
    <text x="440" y="68" fill="#64748b" font-size="10.4" font-weight="700" letter-spacing="0.9">02 · CLOUDFLARE EDGE &amp; APIS</text>
    <text x="848" y="68" fill="#64748b" font-size="10.4" font-weight="700" letter-spacing="0.9">03 · DATA, PLAYLISTS &amp; VAULT</text>
  </g>
  <g class="arch-edges">${edgeSvg}</g>
  <g class="arch-nodes" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif">${nodeSvg}</g>
  <g font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="10.5" fill="#94a3b8">
    <circle cx="48" cy="504" r="4" fill="#10b981"/><text x="58" y="508">Operational</text>
    <circle cx="142" cy="504" r="4" fill="#f59e0b"/><text x="152" y="508">Degraded / Pending</text>
    <circle cx="282" cy="504" r="4" fill="#f43f5e"/><text x="292" y="508">Outage</text>
    <text x="1078" y="508" text-anchor="end" fill="#64748b">Hover / Focus / Tap nodes for Smart Tooltips · Click for Details Drawer</text>
  </g>
</svg>`;
}

export function renderInteractiveEcosystemSection(snap = {}, env = {}, options = {}) {
  const portalBase = safeHttpUrl(env && env.PUBLIC_PORTAL_URL, 'https://axtv.xup.workers.dev').replace(/\/+$/, '');
  const fullMapUrl = `${portalBase}/live/interactive`;
  const standalone = Boolean(options.standalone);
  return `
  <section class="panel eco-panel" id="ecosystem" aria-label="ADMxTV Interactive Live Ecosystem Architecture">
    <div class="panel-head">
      <div class="panel-title">
        <h3 data-i18n="eco_title">Interactive Live Ecosystem</h3>
        <small data-i18n="eco_sub">Hover to trace connections · Click nodes for live detail drawer</small>
      </div>
      <div class="eco-controls" role="toolbar" aria-label="Interactive ecosystem filters">
        <button type="button" class="eco-chip" data-eco-filter="all" aria-pressed="true">All</button>
        <button type="button" class="eco-chip" data-eco-filter="clients" aria-pressed="false">Clients</button>
        <button type="button" class="eco-chip" data-eco-filter="edge" aria-pressed="false">Edge &amp; API</button>
        <button type="button" class="eco-chip" data-eco-filter="data" aria-pressed="false">Data &amp; Health</button>
        <button type="button" class="eco-chip" id="ecoMotionBtn" aria-pressed="false">Pause Motion</button>
        <button type="button" class="eco-chip" id="ecoResetBtn">Reset</button>
        ${standalone ? `<a class="eco-chip" href="/">← Status Console</a>` : `<a class="eco-chip" href="${escXml(fullMapUrl)}" target="_blank" rel="noopener noreferrer">Open Full Map ↗</a>`}
      </div>
    </div>
    <div class="eco-stage">${renderInteractiveEcosystemSvg(snap, env)}</div>
  </section>
  ${standalone ? `<div class="eco-tooltip" id="ecoTooltip" role="tooltip" aria-hidden="true"></div>
  <div class="eco-backdrop" id="ecoBackdrop"></div>
  <aside class="eco-drawer" id="ecoDrawer" role="dialog" aria-modal="true" aria-labelledby="ecoDrawerTitle" aria-hidden="true"></aside>` : ''}`;
}

export function renderInteractiveEcosystemClientScript(snap = {}, env = {}) {
  const model = buildEcosystemModel(snap, env);
  const safeJson = JSON.stringify(model)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');

  return `
(function () {
  const ecoSvg = document.getElementById('ipxtvInteractiveSvg');
  const tooltip = document.getElementById('ecoTooltip');
  const drawer = document.getElementById('ecoDrawer');
  const backdrop = document.getElementById('ecoBackdrop');
  const motionBtn = document.getElementById('ecoMotionBtn');
  if (!ecoSvg || !tooltip || !drawer || !backdrop) return;

  const model = ${safeJson};
  const nodesById = new Map((model.nodes || []).map((n) => [n.id, n]));
  const edges = model.edges || [];
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = { activeId: null, pinnedId: null, paused: Boolean(reduced), filter: 'all', lastFocus: null };

  function safeHref(u) {
    try {
      const p = new URL(String(u || ''), location.origin);
      if (p.protocol === 'https:' || p.protocol === 'http:') return p.href;
    } catch (_) {}
    return '/';
  }

  function statusLook(raw) {
    const s = String(raw || 'operational').toLowerCase();
    if (['down', 'outage', 'offline', 'error', 'failed', 'unhealthy'].includes(s)) {
      return { key: 'down', label: 'OUTAGE', color: '#f43f5e', soft: 'rgba(244,63,94,0.16)' };
    }
    if (['degraded', 'maintenance', 'warn', 'checking', 'standby', 'unconfigured'].includes(s)) {
      return { key: 'degraded', label: s === 'unconfigured' ? 'PENDING' : 'DEGRADED', color: '#f59e0b', soft: 'rgba(245,158,11,0.16)' };
    }
    return { key: 'up', label: 'OPERATIONAL', color: '#10b981', soft: 'rgba(16,185,129,0.16)' };
  }

  function applyMotion() {
    ecoSvg.classList.toggle('is-paused', st.paused);
    if (motionBtn) {
      motionBtn.setAttribute('aria-pressed', st.paused ? 'true' : 'false');
      motionBtn.textContent = st.paused ? 'Resume Motion' : 'Pause Motion';
    }
  }

  function applyHighlight(nodeId) {
    st.activeId = nodeId;
    const allNodes = ecoSvg.querySelectorAll('.arch-node');
    const allEdges = ecoSvg.querySelectorAll('.arch-edge');
    if (!nodeId) {
      allNodes.forEach((el) => {
        const match = st.filter === 'all' || el.getAttribute('data-layer') === st.filter;
        el.classList.remove('is-active', 'is-connected');
        el.classList.toggle('is-dimmed', !match);
      });
      allEdges.forEach((el) => {
        const f = nodesById.get(el.getAttribute('data-from'));
        const t = nodesById.get(el.getAttribute('data-to'));
        const match = st.filter === 'all' || (f && f.layer === st.filter) || (t && t.layer === st.filter);
        el.classList.remove('is-highlighted');
        el.classList.toggle('is-dimmed', !match);
      });
      return;
    }
    const nSet = new Set([nodeId]);
    const eSet = new Set();
    edges.forEach((e) => {
      if (e.from === nodeId || e.to === nodeId) { eSet.add(e.id); nSet.add(e.from); nSet.add(e.to); }
    });
    allNodes.forEach((el) => {
      const id = el.getAttribute('data-node');
      el.classList.toggle('is-active', id === nodeId);
      el.classList.toggle('is-connected', id !== nodeId && nSet.has(id));
      el.classList.toggle('is-dimmed', !nSet.has(id));
    });
    allEdges.forEach((el) => {
      const hit = eSet.has(el.getAttribute('data-edge'));
      el.classList.toggle('is-highlighted', hit);
      el.classList.toggle('is-dimmed', !hit);
    });
  }

  function placeTooltip(cx, cy, anchor) {
    const m = 12;
    const r = tooltip.getBoundingClientRect();
    const tw = r.width || 290, th = r.height || 170;
    let x = cx + 14, y = cy + 14;
    if (anchor && cx === 0 && cy === 0) {
      const ar = anchor.getBoundingClientRect();
      x = ar.right + 10; y = ar.top;
    }
    if (x + tw + m > window.innerWidth) x = Math.max(m, cx - tw - 14);
    if (x + tw + m > window.innerWidth) x = window.innerWidth - tw - m;
    if (x < m) x = m;
    if (y + th + m > window.innerHeight) y = Math.max(m, window.innerHeight - th - m);
    if (y < m) y = m;
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
  }

  function mkBadge(text, color, soft) {
    const b = document.createElement('span');
    b.className = 'eco-tt-badge';
    b.textContent = text;
    b.style.color = color;
    b.style.background = soft;
    b.style.border = '1px solid ' + color;
    return b;
  }

  function showTooltip(nodeId, cx, cy, pinned) {
    const n = nodesById.get(nodeId);
    if (!n) return;
    const head = document.createElement('div'); head.className = 'eco-tt-head';
    const title = document.createElement('h4'); title.className = 'eco-tt-title'; title.textContent = n.name;
    head.append(title, mkBadge(n.statusLabel, n.statusColor, n.statusSoft));

    const role = document.createElement('div'); role.className = 'eco-tt-role'; role.textContent = n.role;
    const grid = document.createElement('div'); grid.className = 'eco-tt-metrics';
    (n.metrics || []).slice(0, 2).forEach((m) => {
      const box = document.createElement('div'); box.className = 'eco-tt-m';
      const k = document.createElement('span'); k.textContent = m.label;
      const v = document.createElement('strong'); v.textContent = m.value;
      box.append(k, v); grid.append(box);
    });
    const foot = document.createElement('div'); foot.className = 'eco-tt-foot';
    const hint = document.createElement('span'); hint.textContent = pinned ? 'Tap Details to expand' : 'Click / Enter for details';
    foot.append(hint);
    if (pinned) {
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'eco-open-btn'; btn.textContent = 'Details';
      btn.addEventListener('click', (ev) => { ev.stopPropagation(); openDrawer(nodeId); });
      foot.append(btn);
    }
    tooltip.replaceChildren(head, role, grid, foot);
    tooltip.classList.add('is-visible');
    tooltip.classList.toggle('is-pinned', Boolean(pinned));
    tooltip.setAttribute('aria-hidden', 'false');
    placeTooltip(cx, cy, ecoSvg.querySelector('[data-node="' + nodeId + '"]'));
  }

  function hideTooltip() {
    tooltip.classList.remove('is-visible', 'is-pinned');
    tooltip.setAttribute('aria-hidden', 'true');
    st.pinnedId = null;
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    ecoSvg.querySelectorAll('.arch-node').forEach((el) => el.setAttribute('aria-expanded', 'false'));
    applyHighlight(null);
    if (st.lastFocus && typeof st.lastFocus.focus === 'function') st.lastFocus.focus();
  }

  function openDrawer(nodeId) {
    const n = nodesById.get(nodeId);
    if (!n) return;
    st.lastFocus = document.activeElement;
    hideTooltip();
    applyHighlight(nodeId);
    ecoSvg.querySelectorAll('.arch-node').forEach((el) => {
      el.setAttribute('aria-expanded', el.getAttribute('data-node') === nodeId ? 'true' : 'false');
    });

    const head = document.createElement('div'); head.className = 'eco-drawer-head';
    const meta = document.createElement('div');
    const title = document.createElement('h3'); title.id = 'ecoDrawerTitle'; title.style.margin = '8px 0 0'; title.style.fontSize = '19px'; title.textContent = n.name;
    meta.append(mkBadge(n.statusLabel + ' · ' + n.layerLabel, n.statusColor, n.statusSoft), title);
    const closeBtn = document.createElement('button'); closeBtn.type = 'button'; closeBtn.className = 'eco-drawer-close'; closeBtn.setAttribute('aria-label', 'Close details'); closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closeDrawer);
    head.append(meta, closeBtn);

    const desc = document.createElement('p'); desc.className = 'eco-drawer-desc'; desc.textContent = n.description;
    const mTitle = document.createElement('div'); mTitle.style.fontSize = '10.5px'; mTitle.style.fontFamily = 'ui-monospace,monospace'; mTitle.style.color = '#94a3b8'; mTitle.style.marginBottom = '6px'; mTitle.textContent = 'LIVE METRICS';
    const grid = document.createElement('div'); grid.className = 'eco-drawer-grid';
    (n.metrics || []).forEach((m) => {
      const box = document.createElement('div'); box.className = 'eco-drawer-stat';
      const k = document.createElement('span'); k.textContent = m.label;
      const v = document.createElement('strong'); v.textContent = m.value;
      box.append(k, v); grid.append(box);
    });

    const cTitle = document.createElement('div'); cTitle.style.fontSize = '10.5px'; cTitle.style.fontFamily = 'ui-monospace,monospace'; cTitle.style.color = '#94a3b8'; cTitle.textContent = 'CONNECTED NODES';
    const cList = document.createElement('div'); cList.className = 'eco-conn-list';
    edges.forEach((e) => {
      if (e.from !== nodeId && e.to !== nodeId) return;
      const otherId = e.from === nodeId ? e.to : e.from;
      const other = nodesById.get(otherId);
      if (!other) return;
      const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'eco-conn-chip';
      chip.textContent = (e.from === nodeId ? '→ ' : '← ') + other.shortName + ' (' + e.label + ')';
      chip.addEventListener('click', () => openDrawer(other.id));
      cList.append(chip);
    });

    const cta = document.createElement('a'); cta.className = 'eco-drawer-cta'; cta.href = safeHref(n.href);
    if (/^https?:\\/\\//.test(String(n.href || ''))) { cta.target = '_blank'; cta.rel = 'noopener noreferrer'; }
    cta.textContent = n.hrefLabel || 'Open';

    drawer.replaceChildren(head, desc, mTitle, grid, cTitle, cList, cta);
    drawer.classList.add('is-open');
    backdrop.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    closeBtn.focus();
  }

  ecoSvg.querySelectorAll('.arch-node').forEach((el) => {
    const id = el.getAttribute('data-node');
    el.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType === 'touch') return;
      applyHighlight(id);
      showTooltip(id, ev.clientX, ev.clientY, false);
    });
    el.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'touch' || st.pinnedId) return;
      placeTooltip(ev.clientX, ev.clientY, el);
    });
    el.addEventListener('pointerleave', (ev) => {
      if (ev.pointerType === 'touch' || st.pinnedId) return;
      if (!drawer.classList.contains('is-open')) applyHighlight(null);
      hideTooltip();
    });
    el.addEventListener('focus', () => {
      applyHighlight(id);
      showTooltip(id, 0, 0, false);
    });
    el.addEventListener('blur', () => {
      if (!drawer.classList.contains('is-open')) applyHighlight(null);
      hideTooltip();
    });
    el.addEventListener('click', (ev) => {
      if (ev.pointerType === 'touch' && st.pinnedId !== id) {
        st.pinnedId = id;
        applyHighlight(id);
        showTooltip(id, ev.clientX, ev.clientY, true);
        return;
      }
      openDrawer(id);
    });
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openDrawer(id); }
    });
  });

  document.querySelectorAll('[data-eco-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      st.filter = btn.getAttribute('data-eco-filter') || 'all';
      document.querySelectorAll('[data-eco-filter]').forEach((b) => {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      hideTooltip();
      applyHighlight(null);
    });
  });

  const resetBtn = document.getElementById('ecoResetBtn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      st.filter = 'all';
      document.querySelectorAll('[data-eco-filter]').forEach((b) => {
        b.setAttribute('aria-pressed', b.getAttribute('data-eco-filter') === 'all' ? 'true' : 'false');
      });
      hideTooltip();
      applyHighlight(null);
      if (drawer.classList.contains('is-open')) closeDrawer();
    });
  }

  if (motionBtn) {
    motionBtn.addEventListener('click', () => { st.paused = !st.paused; applyMotion(); });
  }
  backdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
  });

  function openCustomDrawer(spec) {
    st.lastFocus = document.activeElement;
    hideTooltip();
    const s = spec || {};
    const look = statusLook(s.status || 'operational');
    const head = document.createElement('div'); head.className = 'eco-drawer-head';
    const meta = document.createElement('div');
    const title = document.createElement('h3'); title.id = 'ecoDrawerTitle'; title.style.margin = '8px 0 0'; title.style.fontSize = '19px'; title.textContent = s.title || 'Details';
    meta.append(mkBadge(s.badge || look.label, s.badgeColor || look.color, s.badgeSoft || look.soft), title);
    const closeBtn = document.createElement('button'); closeBtn.type = 'button'; closeBtn.className = 'eco-drawer-close'; closeBtn.setAttribute('aria-label', 'Close details'); closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closeDrawer);
    head.append(meta, closeBtn);

    const nodesToShow = [head];
    if (s.description) {
      const desc = document.createElement('p'); desc.className = 'eco-drawer-desc'; desc.textContent = s.description;
      nodesToShow.push(desc);
    }
    if (Array.isArray(s.metrics) && s.metrics.length) {
      const mTitle = document.createElement('div'); mTitle.style.fontSize = '10.5px'; mTitle.style.fontFamily = 'ui-monospace,monospace'; mTitle.style.color = '#94a3b8'; mTitle.style.marginBottom = '6px'; mTitle.textContent = 'TELEMETRY';
      const grid = document.createElement('div'); grid.className = 'eco-drawer-grid';
      s.metrics.forEach((m) => {
        const box = document.createElement('div'); box.className = 'eco-drawer-stat';
        const k = document.createElement('span'); k.textContent = m.label;
        const v = document.createElement('strong'); v.textContent = m.value;
        box.append(k, v); grid.append(box);
      });
      nodesToShow.push(mTitle, grid);
    }
    if (Array.isArray(s.checks) && s.checks.length) {
      const cWrap = document.createElement('div'); cWrap.className = 'drawer-check-list';
      s.checks.forEach((chk) => {
        const row = document.createElement('div'); row.className = 'drawer-check-row';
        const left = document.createElement('div');
        const b = document.createElement('b'); b.textContent = chk.label || '';
        const sm = document.createElement('small'); sm.textContent = chk.detail || '';
        left.append(b, sm);
        const tag = mkBadge(chk.active ? 'ACTIVE' : 'PENDING', chk.active ? '#10b981' : '#f59e0b', chk.active ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.16)');
        row.append(left, tag); cWrap.append(row);
      });
      nodesToShow.push(cWrap);
    }
    if (s.probePath) {
      const pRow = document.createElement('div'); pRow.className = 'drawer-probe-row';
      const pBtn = document.createElement('button'); pBtn.type = 'button'; pBtn.className = 'drawer-probe-btn'; pBtn.textContent = '⚡ Run Live Probe';
      const pOut = document.createElement('span'); pOut.className = 'drawer-probe-out'; pOut.textContent = '';
      pBtn.addEventListener('click', async () => {
        pBtn.disabled = true; pOut.textContent = 'Probing ' + s.probePath + '…';
        const t0 = performance.now();
        try {
          const r = await fetch(s.probePath, { cache: 'no-store' });
          const ms = Math.max(1, Math.round(performance.now() - t0));
          pOut.style.color = r.ok ? '#34d399' : '#fbbf24';
          pOut.textContent = 'HTTP ' + r.status + ' · ' + ms + ' ms';
        } catch (err) {
          pOut.style.color = '#fb7185';
          pOut.textContent = 'Failed: ' + (err && err.message ? err.message : 'network');
        } finally {
          pBtn.disabled = false;
        }
      });
      pRow.append(pBtn, pOut);
      nodesToShow.push(pRow);
    }
    if (s.href) {
      const cta = document.createElement('a'); cta.className = 'eco-drawer-cta'; cta.href = safeHref(s.href);
      if (/^https?:\\/\\//.test(String(s.href || ''))) { cta.target = '_blank'; cta.rel = 'noopener noreferrer'; }
      cta.textContent = s.hrefLabel || 'Open';
      nodesToShow.push(cta);
    }
    drawer.replaceChildren.apply(drawer, nodesToShow);
    drawer.classList.add('is-open');
    backdrop.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    closeBtn.focus();
  }

  window.__IPXTV_DRAWER__ = { openCustom: openCustomDrawer, openEcoNode: openDrawer, close: closeDrawer };

  window.__IPXTV_ECOSYSTEM__ = {
    openNode: openDrawer,
    syncHealth(data) {
      const svcs = (data && data.services) || {};
      const iso = (data && data.isolateMetrics) || {};
      nodesById.forEach((n, id) => {
        const nextSt = statusLook(svcs[n.serviceKey] || n.status || 'operational');
        n.status = nextSt.key;
        n.statusKey = nextSt.key;
        n.statusLabel = nextSt.label;
        n.statusColor = nextSt.color;
        n.statusSoft = nextSt.soft;
        if (id === 'ipxtv_api' && n.metrics[0]) n.metrics[0].value = String(iso.requestsServed ?? n.metrics[0].value);
        if (id === 'hybrid_cache' && n.metrics[1]) n.metrics[1].value = String(iso.cacheHitRatioPct ?? 0) + '%';
        if (id === 'stream_probe' && n.metrics[0]) n.metrics[0].value = String(iso.playlistRequests ?? 0);
        const nodeEl = ecoSvg.querySelector('[data-node="' + id + '"]');
        if (nodeEl) {
          nodeEl.setAttribute('data-status', n.statusKey);
          nodeEl.querySelectorAll('.node-status-dot circle').forEach((c) => c.setAttribute('fill', n.statusColor));
          const texts = nodeEl.querySelectorAll('text');
          if (texts[2] && n.metrics[0]) texts[2].textContent = n.metrics[0].value;
        }
      });
    }
  };

  applyMotion();
})();
`;
}

export function renderStandaloneInteractivePageHtml(snap = {}, env = {}) {
  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#040914">
<title>ADMxTV Interactive Live Architecture SVG</title>
<style>
:root{--bg:#040914;--surface:#0a1529;--surface2:#0e1d38;--line:#193152;--line2:#244875;--text:#eaf3ff;--muted:#87a3c4;--cyan:#38d6ff}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(circle at 20% 0%,#101d3b 0%,var(--bg) 55%);color:var(--text);font:14px/1.5 ui-sans-serif,-apple-system,Segoe UI,sans-serif;min-height:100vh}
.wrap{max-width:1240px;margin:0 auto;padding:22px 18px 42px}
.panel{border:1px solid var(--line);border-radius:18px;padding:16px}
.panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}
.panel-title h3{margin:0;font-size:18px}.panel-title small{color:var(--muted);font-family:ui-monospace,monospace;font-size:11px}
${renderInteractiveEcosystemCss()}
</style>
</head>
<body>
<main class="wrap">
  ${renderInteractiveEcosystemSection(snap, env, { standalone: true })}
</main>
<script>
${renderInteractiveEcosystemClientScript(snap, env)}
</script>
</body>
</html>`;
}
