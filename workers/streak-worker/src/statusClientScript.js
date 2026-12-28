/**
 * Self-contained client-side interactivity script for IPxTV Core Status Console.
 * Uses strictly safe DOM APIs (createElement, createElementNS, textContent, replaceChildren)
 * with ZERO innerHTML/outerHTML/document.write sinks.
 */
export function renderStatusClientScript(initialSnapshot = {}) {
  const safeInitJson = JSON.stringify({
    status: String(initialSnapshot.status || 'operational'),
    colo: String(initialSnapshot.colo || 'EDGE'),
    country: String(initialSnapshot.country || 'GLOBAL'),
    countryName: String(initialSnapshot.countryName || 'Global Edge'),
    cacheTier: String(initialSnapshot.cacheTier || 'edge+ram'),
    services: initialSnapshot.services || {},
    details: initialSnapshot.details || {},
    isolateMetrics: initialSnapshot.isolateMetrics || {},
    securityPosture: initialSnapshot.securityPosture || { scorePct: 80, activeCount: 8, totalCount: 10 },
    assetHealth: initialSnapshot.assetHealth || { serversPct: 100, dataCachePct: 80, authSecPct: 80 }
  }).replace(/</g, '\\u003c');

  return `
const INIT_STATE = ${safeInitJson};
const start = Date.now();
const STORE_HIST = 'ipxtv_health_history_v2';
const STORE_THEME = 'ipxtv_theme_v1';
const STORE_LANG = 'ipxtv_lang_v1';
const STORE_POLL = 'ipxtv_poll_ms_v1';

let latencyHistory = [];
try {
  const saved = JSON.parse(sessionStorage.getItem(STORE_HIST) || '[]');
  if (Array.isArray(saved)) latencyHistory = saved.filter((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0).slice(-24);
} catch (_) {}

const I18N = {
  en: {
    nav_dashboard: 'Dashboard', nav_topology: 'Topology', nav_services: 'Services',
    nav_api: 'API Directory', nav_perf: 'Performance', nav_office: '3D Office',
    nav_security: 'Security', nav_incidents: 'Incidents', nav_about: 'About IPxTV',
    tb_home: 'Home', tb_docs: 'API Docs', tb_support: 'Support', poll_label: 'Polling',
    poll_paused: 'Paused', refresh: '↻ Refresh',
    hero_ok_badge: '● ALL SYSTEMS OPERATIONAL', hero_warn_badge: '● SERVICE DEGRADED',
    hero_down_badge: '● SERVICE DISRUPTION',
    hero_ok_head: 'All server-side systems operational',
    hero_warn_head: 'Core online · Optional services pending',
    hero_down_head: 'One or more core services unavailable',
    edge_loc: 'Edge Location',
    kpi_latency: 'API Response Latency', kpi_runtime: 'Worker Success Rate',
    kpi_requests: 'Isolate Requests', kpi_last: 'Last Check',
    topo_title: 'Live Network Topology', topo_sub: 'Real-time packet paths & node health',
    nav_eco: 'Live Ecosystem', eco_title: 'Interactive Live Ecosystem',
    eco_sub: 'Hover to trace connections · Click nodes for live detail drawer',
    posture_title: 'Security Posture', asset_title: 'Asset Health',
    ring_servers: 'Core & Edge', ring_data: 'Data & Cache', ring_auth: 'Auth & Sec',
    svc_title: 'Service Components', svc_sub: 'SSR pre-hydrated • Live sync',
    api_title: 'Public API & Playlist Directory',
    perf_title: 'Response Time History', req_title: 'Request & Status Overview',
    office_title: 'IPxTV Technology Office (3D Live Workspace)',
    office_desc: '18 staff, Server Room, Coffee Corner, Coding, Email, Telegram and Call activity in real-time 3D.',
    mon_title: 'Monitor Details', inc_title: 'Incident Timeline',
    sec_title: 'Security Standards',
    promo_title: 'Next Generation IPTV Edge',
    promo_desc: 'Zero-KV Hybrid Cache, Service Binding M3U delivery, and Telegram Envelope v2 Vault.',
    copy: 'Copy', copied: 'Copied!'
  },
  bn: {
    nav_dashboard: 'ড্যাশবোর্ড', nav_topology: 'টপোলজি', nav_services: 'সার্ভিসসমূহ',
    nav_api: 'API ডিরেক্টরি', nav_perf: 'পারফরম্যান্স', nav_office: '৩ডি অফিস',
    nav_security: 'নিরাপত্তা', nav_incidents: 'ঘটনাবলি', nav_about: 'IPxTV সম্পর্কে',
    tb_home: 'হোম', tb_docs: 'API ডক্স', tb_support: 'সাপোর্ট', poll_label: 'পোলিং',
    poll_paused: 'বিরতি', refresh: '↻ রিফ্রেশ',
    hero_ok_badge: '● সব সিস্টেম সচল রয়েছে', hero_warn_badge: '● আংশিক সীমিত সেবা',
    hero_down_badge: '● সার্ভিস বিঘ্নিত',
    hero_ok_head: 'সকল সার্ভার-সাইড সিস্টেম স্বাভাবিকভাবে চলছে',
    hero_warn_head: 'মূল সিস্টেম সচল · কিছু ঐচ্ছিক সেবা বাকি',
    hero_down_head: 'এক বা একাধিক মূল সেবা পাওয়া যাচ্ছে না',
    edge_loc: 'এজ লোকেশন',
    kpi_latency: 'API রেসপন্স লেটেন্সি', kpi_runtime: 'সফল রিকোয়েস্ট হার',
    kpi_requests: 'আইসোলেট রিকোয়েস্ট', kpi_last: 'সর্বশেষ যাচাই',
    topo_title: 'লাইভ নেটওয়ার্ক টপোলজি', topo_sub: 'রিয়েল-টাইম প্যাকেট ও নোড স্ট্যাটাস',
    nav_eco: 'লাইভ ইকোসিস্টেম', eco_title: 'ইন্টারঅ্যাকটিভ লাইভ ইকোসিস্টেম',
    eco_sub: 'কানেকশন দেখতে হোভার করুন · বিস্তারিত দেখতে নোডে ক্লিক করুন',
    posture_title: 'সিকিউরিটি স্কোর', asset_title: 'অ্যাসেট হেলথ',
    ring_servers: 'কোর ও এজ', ring_data: 'ডেটা ও ক্যাশ', ring_auth: 'অথ ও সিকিউরিটি',
    svc_title: 'সার্ভিস কম্পোনেন্টসমূহ', svc_sub: 'SSR প্রি-হাইড্রেটেড • লাইভ সিঙ্ক',
    api_title: 'পাবলিক API ও প্লেলিস্ট ডিরেক্টরি',
    perf_title: 'রেসপন্স টাইম হিস্ট্রি', req_title: 'রিকোয়েস্ট ও স্ট্যাটাস চিত্র',
    office_title: 'IPxTV টেকনোলজি অফিস (৩ডি লাইভ ওয়ার্কস্পেস)',
    office_desc: '১৮ জন কর্মী, সার্ভার রুম, কোডিং, ইমেইল, টেলিগ্রাম ও কল অ্যাক্টিভিটি রিয়েল-টাইম ৩ডি ভিউতে দেখুন।',
    mon_title: 'মনিটর বিবরণ', inc_title: 'ইনসিডেন্ট টাইমলাইন',
    sec_title: 'নিরাপত্তা মানদণ্ড',
    promo_title: 'পরবর্তী প্রজন্মের IPTV এজ',
    promo_desc: 'জিরো-KV হাইব্রিড ক্যাশ, Service Binding M3U ডেলিভারি ও টেলিগ্রাম ভল্ট সুরক্ষা।',
    copy: 'কপি', copied: 'কপি হয়েছে!'
  }
};

const NODE_META = {
  edge: { title: 'Edge POP & Viewers', proto: 'HTTPS / HTTP3 · TLS 1.3', serviceKey: 'edge' },
  core: { title: 'IPxTV Core Worker', proto: 'Cloudflare V8 Isolate · SSR v2', serviceKey: 'api' },
  cache: { title: 'Hybrid Cache', proto: 'RAM + Upstash Redis + Edge Cache', serviceKey: 'kv' },
  db: { title: 'Firestore Database', proto: 'REST API v1 · Service Account JWT', serviceKey: 'db' },
  auth: { title: 'Auth & OIDC Guard', proto: 'Firebase JWT · Telegram HMAC/OIDC', serviceKey: 'auth' },
  vault: { title: 'Telegram Vault', proto: 'Envelope v2 Encrypted Chunks', serviceKey: 'storage' },
  bot: { title: 'Telegram Bot Webhook', proto: '24/7 Bot Commands & Support Desk', serviceKey: 'storage' },
  playlist: { title: 'Playlist M3U Engine', proto: 'Service Binding API_WORKER -> ipxtv', serviceKey: 'api' }
};

let currentLang = 'en';
let currentTheme = 'dark';
let pollMs = 30000;
let pollTimer = null;
let lastHealthData = INIT_STATE;
let selectedNodeId = 'core';

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const t = $('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
}

function applyTheme(next) {
  currentTheme = next === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', currentTheme);
  const btn = $('theme-toggle');
  if (btn) btn.textContent = currentTheme === 'light' ? '☾ Dark' : '☀ Light';
  try { localStorage.setItem(STORE_THEME, currentTheme); } catch (_) {}
}

function applyLang(next) {
  currentLang = next === 'bn' ? 'bn' : 'en';
  document.documentElement.lang = currentLang;
  const dict = I18N[currentLang];
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key && dict[key]) el.textContent = dict[key];
  });
  const btn = $('lang-toggle');
  if (btn) btn.textContent = currentLang === 'en' ? 'EN / বাং' : 'বাং / EN';
  updateHeroText(lastHealthData);
  try { localStorage.setItem(STORE_LANG, currentLang); } catch (_) {}
}

function statusBucket(val) {
  const s = String(val || 'unknown').toLowerCase();
  if (['ok', 'online', 'healthy', 'operational', 'up'].includes(s)) return 'ok';
  if (['down', 'error', 'offline', 'unhealthy', 'failed', 'unconfigured'].includes(s)) return 'down';
  return 'warn';
}

function updateHeroText(data) {
  const dict = I18N[currentLang];
  const st = statusBucket((data && data.status) || 'operational');
  const hero = $('hero-banner');
  const badge = $('overall');
  const headline = $('headline');
  if (hero) {
    hero.classList.remove('warn', 'down');
    if (st !== 'ok') hero.classList.add(st);
  }
  if (badge) {
    badge.textContent = st === 'ok' ? dict.hero_ok_badge : (st === 'down' ? dict.hero_down_badge : dict.hero_warn_badge);
  }
  if (headline) {
    headline.textContent = st === 'ok' ? dict.hero_ok_head : (st === 'down' ? dict.hero_down_head : dict.hero_warn_head);
  }
}

function setServiceState(id, value) {
  const el = $(id + '-state');
  if (!el) return;
  const s = String(value || 'unknown').toLowerCase();
  const cls = statusBucket(s);
  el.className = 'state ' + (cls === 'ok' ? '' : cls);
  const dot = document.createElement('span');
  dot.className = 'dot';
  el.replaceChildren(dot, document.createTextNode(s.toUpperCase()));
}

function pushEvent(title, detail, level = 'ok') {
  const events = $('events');
  if (!events) return;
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

function updateRing(ringId, valId, pct) {
  const clean = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const circle = $(ringId);
  const lbl = $(valId);
  const circumference = 2 * Math.PI * 26;
  if (circle) {
    circle.setAttribute('stroke-dasharray', String(circumference.toFixed(1)));
    circle.setAttribute('stroke-dashoffset', String((circumference * (1 - clean / 100)).toFixed(1)));
  }
  if (lbl) lbl.textContent = clean + '%';
}

function updateTopologyVisuals(data) {
  const svcs = (data && data.services) || {};
  const colorMap = { ok: 'var(--green)', warn: 'var(--yellow)', down: 'var(--red)' };
  Object.keys(NODE_META).forEach((nodeId) => {
    const meta = NODE_META[nodeId];
    const st = statusBucket(svcs[meta.serviceKey] || 'operational');
    const g = document.querySelector('[data-node-id="' + nodeId + '"]');
    if (g) {
      g.classList.toggle('selected', nodeId === selectedNodeId);
      const ring = g.querySelector('.node-ring');
      if (ring) ring.setAttribute('stroke', colorMap[st]);
    }
  });
  const sel = NODE_META[selectedNodeId] || NODE_META.core;
  const stText = String(svcs[sel.serviceKey] || 'operational').toUpperCase();
  const detailText = (data && data.details && data.details[sel.serviceKey]) || sel.proto;
  if ($('insp-title')) $('insp-title').textContent = sel.title;
  if ($('insp-proto')) $('insp-proto').textContent = sel.proto + ' · ' + detailText;
  if ($('insp-state')) {
    const b = statusBucket(svcs[sel.serviceKey] || 'operational');
    $('insp-state').textContent = stText;
    $('insp-state').className = 'pill-badge ' + b;
  }
}

function drawLatencyAreaChart() {
  const svg = $('area-svg');
  if (!svg) return;
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const ns = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(ns, 'defs');
  const grad = document.createElementNS(ns, 'linearGradient');
  grad.setAttribute('id', 'areaFillGrad');
  grad.setAttribute('x1', '0'); grad.setAttribute('y1', '0');
  grad.setAttribute('x2', '0'); grad.setAttribute('y2', '1');
  const s1 = document.createElementNS(ns, 'stop'); s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', '#38d6ff'); s1.setAttribute('stop-opacity', '0.45');
  const s2 = document.createElementNS(ns, 'stop'); s2.setAttribute('offset', '100%'); s2.setAttribute('stop-color', '#b07cff'); s2.setAttribute('stop-opacity', '0.02');
  grad.append(s1, s2);
  const lineGrad = document.createElementNS(ns, 'linearGradient');
  lineGrad.setAttribute('id', 'areaLineGrad');
  const l1 = document.createElementNS(ns, 'stop'); l1.setAttribute('offset', '0%'); l1.setAttribute('stop-color', '#38d6ff');
  const l2 = document.createElementNS(ns, 'stop'); l2.setAttribute('offset', '100%'); l2.setAttribute('stop-color', '#b07cff');
  lineGrad.append(l1, l2);
  defs.append(grad, lineGrad);
  svg.append(defs);

  const w = 420, h = 150, pad = 12;
  // Grid lines
  for (let i = 0; i <= 3; i++) {
    const gy = pad + ((h - pad * 2) * i) / 3;
    const gl = document.createElementNS(ns, 'line');
    gl.setAttribute('x1', '0'); gl.setAttribute('y1', String(gy));
    gl.setAttribute('x2', String(w)); gl.setAttribute('y2', String(gy));
    gl.setAttribute('stroke', 'rgba(135,163,196,0.18)');
    gl.setAttribute('stroke-dasharray', '3 5');
    svg.append(gl);
  }

  const samples = latencyHistory.length > 1 ? latencyHistory.slice(-24) : (latencyHistory.length === 1 ? [latencyHistory[0], latencyHistory[0]] : [40, 40]);
  const maxV = Math.max(80, ...samples);
  const pts = samples.map((v, i) => ({
    x: (i / Math.max(1, samples.length - 1)) * w,
    y: h - pad - Math.max(4, (v / maxV) * (h - pad * 2)),
    v
  }));

  let lineD = 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cx = ((prev.x + pts[i].x) / 2).toFixed(1);
    lineD += ' C ' + cx + ' ' + prev.y.toFixed(1) + ', ' + cx + ' ' + pts[i].y.toFixed(1) + ', ' + pts[i].x.toFixed(1) + ' ' + pts[i].y.toFixed(1);
  }
  const areaD = lineD + ' L ' + w + ' ' + h + ' L 0 ' + h + ' Z';
  const area = document.createElementNS(ns, 'path');
  area.setAttribute('d', areaD);
  area.setAttribute('fill', 'url(#areaFillGrad)');
  const line = document.createElementNS(ns, 'path');
  line.setAttribute('d', lineD);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'url(#areaLineGrad)');
  line.setAttribute('stroke-width', '2.8');
  line.setAttribute('stroke-linecap', 'round');
  svg.append(area, line);

  const last = pts[pts.length - 1];
  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('cx', last.x.toFixed(1));
  dot.setAttribute('cy', last.y.toFixed(1));
  dot.setAttribute('r', '5');
  dot.setAttribute('fill', '#2ee89e');
  dot.setAttribute('stroke', '#040914');
  dot.setAttribute('stroke-width', '2');
  svg.append(dot);

  const tip = $('chart-tip');
  if (tip) tip.textContent = latencyHistory.length ? (last.v + ' ms · Now') : 'Recording…';
  const left = $('chart-left');
  if (left) left.textContent = latencyHistory.length + ' real sample' + (latencyHistory.length === 1 ? '' : 's') + ' (max ' + maxV + ' ms)';
}

function drawStatusBars(iso) {
  const wrap = $('req-bars');
  if (!wrap) return;
  wrap.replaceChildren();
  const s2 = Number(iso.status2xx || 0);
  const s4 = Number(iso.status4xx || 0);
  const s5 = Number(iso.status5xx || 0);
  const ch = Number(iso.cacheHits || 0);
  const pl = Number(iso.playlistRequests || 0);
  const rows = [
    { lbl: '2xx OK', val: s2, grad: 'linear-gradient(180deg,#2ee89e,#0d9488)' },
    { lbl: '4xx', val: s4, grad: 'linear-gradient(180deg,#ffca5f,#d97706)' },
    { lbl: '5xx', val: s5, grad: 'linear-gradient(180deg,#ff5e7d,#be123c)' },
    { lbl: 'Cache', val: ch, grad: 'linear-gradient(180deg,#38d6ff,#2563eb)' },
    { lbl: 'M3U', val: pl, grad: 'linear-gradient(180deg,#b07cff,#7c3aed)' }
  ];
  const maxV = Math.max(1, ...rows.map((r) => r.val));
  rows.forEach((r) => {
    const col = document.createElement('div'); col.className = 'bar-col';
    const num = document.createElement('span'); num.className = 'bar-num'; num.textContent = String(r.val);
    const bar = document.createElement('div'); bar.className = 'bar-pill';
    bar.style.height = Math.max(10, Math.round((r.val / maxV) * 66)) + 'px';
    bar.style.background = r.grad;
    const lbl = document.createElement('span'); lbl.className = 'bar-lbl'; lbl.textContent = r.lbl;
    col.append(num, bar, lbl);
    wrap.append(col);
  });
}

function updateSparkline(id, values, color) {
  const path = $(id);
  if (!path) return;
  const arr = values && values.length > 1 ? values : [10, 14, 12, 18, 16, 22];
  const max = Math.max(1, ...arr);
  const min = Math.min(...arr);
  const span = Math.max(1, max - min);
  const w = 84, h = 30;
  const d = arr.map((v, i) => {
    const x = (i / (arr.length - 1)) * w;
    const y = h - 3 - ((v - min) / span) * (h - 6);
    return (i === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y.toFixed(1);
  }).join(' ');
  path.setAttribute('d', d);
  if (color) path.setAttribute('stroke', color);
}

const deptCopy = {
  all: 'সম্পূর্ণ IPXTV ৩ডি টেক অফিস: ১৮ জন কর্মী (৮ ডেভেলপার, ৪ ডিজাইনার, ৩ মার্কেটার ও ৩ সাপোর্ট), Server Room এবং Coffee Corner একসাথে সচল রয়েছে।',
  ops: 'Operations & Server Room: সার্ভার র‍্যাকের LED, API latency এবং লাইভ সিস্টেম স্বাস্থ্য পর্যবেক্ষণ করে।',
  dev: 'Development & Design Team (১২ জন): API, ওয়েবসাইটের ফিচার, ৩ডি ইউআই ও নতুন আপডেট তৈরি করে।',
  sec: 'Email & Growth Security: Login, permission, Email Sent ভেরিফিকেশন ও নিরাপত্তা সতর্কতা পর্যবেক্ষণ করে।',
  support: 'Support, Voice & Telegram Desk: ব্যবহারকারীর কল, রিপোর্ট ও Telegram Reply অনুরোধ গ্রহণ করে।'
};
window.__focusOfficeDept = function focusOfficeDept(team) {
  const key = team || 'all';
  document.querySelectorAll('.dept').forEach((x) => x.classList.toggle('active', x.dataset.team === key));
  const infoEl = $('dept-info');
  if (infoEl) infoEl.textContent = deptCopy[key] || deptCopy.ops;
  if (window.__IPXTV_OFFICE__ && typeof window.__IPXTV_OFFICE__.focusTeam === 'function') {
    window.__IPXTV_OFFICE__.focusTeam(key);
  }
};

function formatNumber(n) {
  const num = Number(n) || 0;
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return String(num);
}

async function checkHealth() {
  const t = performance.now();
  try {
    const r = await fetch('/api/health', { cache: 'no-store', headers: { Accept: 'application/json' } });
    const ms = Math.max(1, Math.round(performance.now() - t));
    if ($('latency')) $('latency').textContent = ms + ' ms';
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    lastHealthData = data;
    updateHeroText(data);
    if ($('updated')) $('updated').textContent = 'Last live check: ' + new Date().toLocaleTimeString() + (data.colo ? ' · Edge ' + data.colo : '');

    const checks = data.services || {};
    const details = data.details || {};
    ['api', 'db', 'kv', 'auth', 'storage', 'edge'].forEach((k) => {
      if (checks[k]) setServiceState(k, checks[k]);
      const descEl = $(k + '-desc');
      if (descEl && details[k]) descEl.textContent = details[k];
    });

    const iso = data.isolateMetrics || {};
    if ($('success-rate')) $('success-rate').textContent = Number(iso.successRatePct ?? 100).toFixed(1) + '%';
    if ($('iso-reqs')) $('iso-reqs').textContent = formatNumber(iso.requestsServed || 0);
    if ($('iso-reqs-sub')) $('iso-reqs-sub').textContent = 'Est. 24h: ~' + formatNumber(iso.estimatedDailyRequests || 0);
    if ($('mon-reqs')) $('mon-reqs').textContent = formatNumber(iso.requestsServed || 0);
    if ($('mon-est-24h')) $('mon-est-24h').textContent = '~' + formatNumber(iso.estimatedDailyRequests || 0);
    if ($('mon-cache-ratio')) $('mon-cache-ratio').textContent = Number(iso.cacheHitRatioPct || 0).toFixed(1) + '%';
    if ($('mon-uptime')) $('mon-uptime').textContent = Math.max(1, Math.floor((Number(iso.uptimeSec) || 60) / 60)) + 'm';
    if ($('result')) $('result').textContent = 'HTTP ' + r.status + ' (' + String(data.status || 'operational').toUpperCase() + ')';
    if (data.colo) {
      if ($('colo')) $('colo').textContent = data.colo;
      if ($('edge-code')) $('edge-code').textContent = data.colo;
    }
    if ($('lastcheck')) $('lastcheck').textContent = new Date().toLocaleTimeString();

    const sp = data.securityPosture || {};
    if ($('posture-score')) $('posture-score').textContent = (sp.scorePct || 80) + '% Secure';
    if ($('posture-sub')) $('posture-sub').textContent = (sp.activeCount || 0) + ' / ' + (sp.totalCount || 10) + ' edge safeguards active';

    const ah = data.assetHealth || {};
    updateRing('ring-servers', 'ring-servers-val', ah.serversPct ?? 100);
    updateRing('ring-data', 'ring-data-val', ah.dataCachePct ?? 80);
    updateRing('ring-auth', 'ring-auth-val', ah.authSecPct ?? 80);

    latencyHistory.push(ms);
    latencyHistory = latencyHistory.slice(-24);
    try { sessionStorage.setItem(STORE_HIST, JSON.stringify(latencyHistory)); } catch (_) {}
    drawLatencyAreaChart();
    drawStatusBars(iso);
    updateSparkline('spark-latency', latencyHistory.slice(-8), 'var(--cyan)');
    updateSparkline('spark-reqs', [Math.max(1, (iso.requestsServed || 1) - 4), Math.max(1, (iso.requestsServed || 1) - 2), iso.requestsServed || 1, iso.requestsServed || 1], 'var(--purple)');
    updateTopologyVisuals(data);

    const good = statusBucket(data.status || 'operational') === 'ok';
    const hudDot = $('hud-live-dot');
    if (hudDot) hudDot.style.background = good ? '#2ee89e' : '#ffca5f';
    if (window.__IPXTV_ECOSYSTEM__ && typeof window.__IPXTV_ECOSYSTEM__.syncHealth === 'function') {
      window.__IPXTV_ECOSYSTEM__.syncHealth(data);
    }
    if (window.__IPXTV_OFFICE__ && typeof window.__IPXTV_OFFICE__.syncHealth === 'function') {
      window.__IPXTV_OFFICE__.syncHealth(data);
    }
    pushEvent(good ? 'Health check passed' : 'Health check degraded', 'HTTP ' + r.status + ' • ' + ms + ' ms • POP ' + (data.colo || 'EDGE'), good ? 'ok' : 'warn');
  } catch (e) {
    lastHealthData = { ...(lastHealthData || {}), status: 'offline' };
    updateHeroText(lastHealthData);
    setServiceState('api', 'offline');
    if ($('result')) $('result').textContent = 'Check failed';
    if ($('lastcheck')) $('lastcheck').textContent = new Date().toLocaleTimeString();
    const hudDot = $('hud-live-dot');
    if (hudDot) hudDot.style.background = '#ff5e7d';
    if (window.__IPXTV_OFFICE__ && typeof window.__IPXTV_OFFICE__.syncHealth === 'function') {
      window.__IPXTV_OFFICE__.syncHealth({ status: 'offline' });
    }
    pushEvent('Health check failed', e.message + ' • ' + new Date().toLocaleTimeString(), 'down');
  }
  const mins = Math.floor((Date.now() - start) / 60000);
  if ($('session-sub')) $('session-sub').textContent = 'Session: ' + mins + 'm';
  if ($('clock')) $('clock').textContent = new Date().toLocaleTimeString();
}

function schedulePolling(ms) {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  pollMs = Number(ms);
  const dot = $('poll-dot');
  if (pollMs > 0) {
    pollTimer = setInterval(checkHealth, pollMs);
    if (dot) dot.style.background = 'var(--green)';
  } else if (dot) {
    dot.style.background = 'var(--yellow)';
  }
  try { localStorage.setItem(STORE_POLL, String(pollMs)); } catch (_) {}
}

// Wire controls
try {
  const savedTheme = localStorage.getItem(STORE_THEME);
  if (savedTheme === 'light' || savedTheme === 'dark') applyTheme(savedTheme);
  const savedLang = localStorage.getItem(STORE_LANG);
  if (savedLang === 'bn' || savedLang === 'en') applyLang(savedLang);
  const savedPoll = localStorage.getItem(STORE_POLL);
  if (savedPoll !== null && ['0', '5000', '15000', '30000', '60000'].includes(savedPoll)) {
    pollMs = Number(savedPoll);
    if ($('poll-select')) $('poll-select').value = savedPoll;
  }
} catch (_) {}

if ($('theme-toggle')) $('theme-toggle').addEventListener('click', () => applyTheme(currentTheme === 'dark' ? 'light' : 'dark'));
if ($('lang-toggle')) $('lang-toggle').addEventListener('click', () => applyLang(currentLang === 'en' ? 'bn' : 'en'));
if ($('poll-select')) $('poll-select').addEventListener('change', (e) => schedulePolling(e.target.value));
if ($('refresh')) $('refresh').addEventListener('click', checkHealth);

// Mobile sidebar drawer
const sidebar = $('sidebar');
const backdrop = $('sb-backdrop');
const toggleSidebar = (open) => {
  if (sidebar) sidebar.classList.toggle('open', open);
  if (backdrop) backdrop.classList.toggle('open', open);
};
if ($('menu-btn')) $('menu-btn').addEventListener('click', () => toggleSidebar(!(sidebar && sidebar.classList.contains('open'))));
if (backdrop) backdrop.addEventListener('click', () => toggleSidebar(false));
document.querySelectorAll('.sb-link, .tb-link').forEach((link) => {
  link.addEventListener('click', () => {
    const href = link.getAttribute('href') || '';
    if (href.startsWith('#')) {
      document.querySelectorAll('.sb-link').forEach((x) => x.classList.toggle('active', x.getAttribute('href') === href));
      toggleSidebar(false);
    }
  });
});

// Topology node selection
document.querySelectorAll('.topo-node').forEach((node) => {
  const select = () => {
    selectedNodeId = node.getAttribute('data-node-id') || 'core';
    updateTopologyVisuals(lastHealthData);
  };
  node.addEventListener('click', select);
  node.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(); }
  });
});

// API directory filters & copy buttons
document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.getAttribute('data-filter') || 'all';
    document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.ep-row').forEach((row) => {
      const m = row.getAttribute('data-method') || '';
      const a = row.getAttribute('data-auth') || '';
      const show = mode === 'all' || (mode === 'protected' ? a !== 'Public' : m === mode);
      row.classList.toggle('hidden', !show);
    });
  });
});

document.querySelectorAll('.copy-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const path = btn.getAttribute('data-copy') || '/';
    const url = location.origin + path;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      }
      showToast(I18N[currentLang].copied + ' ' + path);
    } catch (_) {
      showToast(url);
    }
  });
});

document.querySelectorAll('.dept, .stat-row').forEach((btn) => btn.addEventListener('click', () => {
  window.__focusOfficeDept(btn.dataset.team);
}));
if ($('office-reset-view')) $('office-reset-view').addEventListener('click', () => window.__focusOfficeDept('all'));

// Initial paint
updateTopologyVisuals(INIT_STATE);
drawLatencyAreaChart();
drawStatusBars(INIT_STATE.isolateMetrics || {});
updateSparkline('spark-runtime', [98, 99, 99, 100, 100, 100], 'var(--green)');
updateSparkline('spark-last', [42, 46, 41, 49, 44, 52], 'var(--yellow)');
checkHealth();
schedulePolling(pollMs);
setInterval(() => { if ($('clock')) $('clock').textContent = new Date().toLocaleTimeString(); }, 1000);
`;
}
