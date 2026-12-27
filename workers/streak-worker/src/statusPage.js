/**
 * Public Web View ("IPXTV CORE — Server Status") & Extended Health Payload for ipxtv.xup.workers.dev.
 * Preserves 100% JSON API backwards-compatibility via strict HTTP Content Negotiation:
 *   - Browser navigation (Accept: text/html on GET / or GET /status without ?format=json) receives HTML UI.
 *   - API clients, /health, /api/health, and non-HTML requests always receive JSON.
 */
import { toUtcDateKey } from './streakLogic.js';
import { renderOffice3dClientScript } from './office3dScript.js';
import { isRedisConfigured } from './hybridCache.js';

export function shouldServeHtmlStatus(request, urlObj, route) {
  if (request.method !== 'GET') return false;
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

export function buildHealthPayload(request, env, fs, { webConfigReady, telegramConfigured }) {
  const nowMs = Date.now();
  const colo = String((request && request.cf && request.cf.colo) || 'EDGE');
  const dbOk = Boolean(fs && fs.configured);
  const authOk = Boolean(dbOk && (webConfigReady || telegramConfigured));
  const vaultOk = Boolean(telegramConfigured);
  const cacheAvailable = typeof caches !== 'undefined';
  const redisConfigured = isRedisConfigured(env);

  const coreHealthy = dbOk && authOk;
  return {
    ok: true,
    status: coreHealthy ? 'operational' : (dbOk || vaultOk || webConfigReady ? 'degraded' : 'operational'),
    service: 'ADMxTV Serverless API (ipxtv)',
    worker: 'ipxtv',
    runtime: 'cloudflare-worker',
    colo,
    utcDate: toUtcDateKey(nowMs),
    serverTimeMs: nowMs,
    firebaseConfigured: dbOk,
    webConfigReady: Boolean(webConfigReady),
    telegramConfigured: Boolean(telegramConfigured),
    redisConfigured,
    edgeCacheEnabled: cacheAvailable,
    services: {
      api: 'operational',
      db: dbOk ? 'operational' : 'unconfigured',
      kv: (redisConfigured || cacheAvailable) ? 'operational' : 'standby',
      auth: authOk ? 'operational' : (dbOk ? 'degraded' : 'unconfigured'),
      storage: vaultOk ? 'operational' : 'degraded',
      edge: 'operational'
    },
    details: {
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

export function renderIpxtvStatusHtml(request, env) {
  const host = (() => {
    try {
      return new URL(request.url).host || 'ipxtv.xup.workers.dev';
    } catch (_) {
      return 'ipxtv.xup.workers.dev';
    }
  })();
  const colo = String((request && request.cf && request.cf.colo) || 'CLOUDFLARE EDGE');
  const portalUrl = String((env && env.PUBLIC_PORTAL_URL) || 'https://axtv.xup.workers.dev').trim();
  const adminUrl = String((env && env.ADMIN_PORTAL_URL) || 'https://ipstv.xup.workers.dev').trim();

  const escapeAttr = (v) => String(v || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#07111f">
<title>IPXTV CORE — Server Status</title>
<style>
:root{--bg:#07111f;--panel:#0d1b2d;--panel2:#102238;--line:#1d3550;--text:#e8f3ff;--muted:#8ba4bd;--cyan:#55d8ff;--green:#43e0a0;--yellow:#ffc86b;--red:#ff6d83;--purple:#a994ff}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 15% -10%,#123454 0,transparent 40%),radial-gradient(ellipse at 90% 5%,#22204a 0,transparent 32%),var(--bg);color:var(--text);font:14px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif}
.wrap{max-width:1240px;margin:auto;padding:28px 22px 50px}.top{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-bottom:28px}.brand{display:flex;align-items:center;gap:13px}.logo{width:44px;height:44px;border:1px solid #2c6688;border-radius:14px;display:grid;place-items:center;color:var(--cyan);font-weight:900;font-size:20px;background:#0c2940;box-shadow:0 0 28px #27bfff22}.eyebrow{color:var(--cyan);font-size:10px;letter-spacing:2.4px;font-weight:800}.brand h1{font-size:19px;margin:1px 0 0;letter-spacing:.5px}.topright{display:flex;align-items:center;gap:10px}.pill{border:1px solid var(--line);background:#0c1a2b;padding:8px 12px;border-radius:999px;color:var(--muted);font-size:11px;white-space:nowrap}.live-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--green);margin-right:7px;box-shadow:0 0 10px var(--green)}button,.navlink{cursor:pointer;border:1px solid #28506e;background:#102a40;color:var(--text);border-radius:10px;padding:9px 13px;font-weight:700;text-decoration:none;font-size:13px;display:inline-flex;align-items:center;gap:6px}button:hover,.navlink:hover{border-color:var(--cyan);color:var(--cyan)}
.hero{border:1px solid #244663;border-radius:20px;padding:25px;background:linear-gradient(115deg,#102a42dd,#111b35dd);position:relative;overflow:hidden;box-shadow:0 18px 60px #0003}.hero:after{content:"";position:absolute;width:250px;height:250px;border:1px solid #55d8ff22;border-radius:50%;right:-60px;top:-130px;box-shadow:0 0 0 30px #55d8ff08,0 0 0 65px #55d8ff05}.herohead{display:flex;justify-content:space-between;align-items:center;gap:20px;position:relative;z-index:1}.hero h2{font-size:clamp(24px,4vw,34px);margin:5px 0}.hero p{margin:0;color:var(--muted)}.statusbadge{padding:9px 13px;border-radius:999px;background:#123c32;color:var(--green);border:1px solid #286c58;font-size:11px;font-weight:900;letter-spacing:1px;white-space:nowrap}.statusbadge.warn{background:#44351d;color:var(--yellow);border-color:#765b2b}.statusbadge.down{background:#451f2b;color:var(--red);border-color:#783448}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:13px;margin:17px 0}.card{background:linear-gradient(145deg,#0f2034,#0b192a);border:1px solid var(--line);border-radius:15px;padding:17px;min-width:0}.label{color:var(--muted);font-size:11px;letter-spacing:.7px;text-transform:uppercase}.value{font-size:25px;font-weight:800;margin:7px 0 2px;letter-spacing:-.6px}.sub{font-size:11px;color:var(--muted)}.accent{color:var(--cyan)}.section{display:flex;justify-content:space-between;align-items:end;margin:28px 0 12px}.section h3{margin:0;font-size:16px}.section span{font-size:11px;color:var(--muted)}.services{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.service{display:flex;align-items:center;justify-content:space-between;gap:15px;background:#0c1b2d;border:1px solid var(--line);border-radius:13px;padding:14px 16px}.serviceleft{display:flex;align-items:center;gap:12px;min-width:0}.ico{width:38px;height:34px;flex:none;border-radius:10px;background:#142d44;display:grid;place-items:center;color:var(--cyan);font-weight:800;font-size:11px}.servicename{font-weight:750}.servicedesc{font-size:11px;color:var(--muted)}.state{font-size:10px;font-weight:900;letter-spacing:.7px;color:var(--green);white-space:nowrap}.state.warn{color:var(--yellow)}.state.down{color:var(--red)}.dot{width:7px;height:7px;border-radius:50%;display:inline-block;background:currentColor;margin-right:6px}
.twocol{display:grid;grid-template-columns:1.3fr .7fr;gap:13px}.chartbox{height:155px;display:flex;align-items:end;gap:7px;padding:15px 4px 0}.bar{flex:1;min-width:4px;border-radius:5px 5px 2px 2px;background:linear-gradient(0deg,#1679a6,#55d8ff);opacity:.85;position:relative;transition:height .25s ease}.bar:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,#fff2,transparent)}.chartlabels{display:flex;justify-content:space-between;color:var(--muted);font-size:10px;margin-top:8px}.region{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #1b3046;color:var(--muted);font-size:12px}.region strong{color:var(--text)}.incident{border-left:2px solid var(--green);padding:2px 0 2px 13px;margin:12px 0}.incident.warn{border-left-color:var(--yellow)}.incident.down{border-left-color:var(--red)}.incident b{font-size:12px}.incident p{margin:3px 0;color:var(--muted);font-size:11px}.footer{margin-top:24px;padding-top:17px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:15px;color:var(--muted);font-size:11px;flex-wrap:wrap}.footer a{color:var(--cyan);text-decoration:none}.footer a:hover{text-decoration:underline}.notice{margin-top:15px;border:1px solid #224461;background:#0c1b2b;border-radius:12px;padding:12px 14px;color:var(--muted);font-size:11.5px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.notice strong{color:var(--cyan)}
@media(max-width:800px){.grid{grid-template-columns:repeat(2,1fr)}.twocol{grid-template-columns:1fr}.herohead{align-items:flex-start;flex-direction:column}.top{align-items:flex-start}.topright{flex-wrap:wrap;justify-content:flex-end}}
@media(max-width:520px){.wrap{padding:18px 13px 35px}.services{grid-template-columns:1fr}.pill{display:none}.value{font-size:22px}.footer{flex-direction:column}}

.office-wrap{margin:22px 0 8px;border:1px solid #254663;border-radius:19px;overflow:hidden;background:linear-gradient(135deg,#0c1d30,#111b35);box-shadow:0 18px 55px #0003}
.office-head{padding:18px 20px 12px;display:flex;justify-content:space-between;align-items:center;gap:12px}.office-head h3{margin:3px 0;font-size:17px}.office-head p{margin:0;color:var(--muted);font-size:11px}
.office-live{font-size:10px;color:var(--green);letter-spacing:1px;font-weight:900;white-space:nowrap}
.office-reset-btn{padding:6px 11px;font-size:11px;border-radius:999px;background:#0f253b;border:1px solid #2b4e6f;color:var(--cyan)}
.office-viewport{position:relative;height:490px;width:100%;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#f1f5f9 0%,#d7e0ea 56%,#b7c4d3 100%);border-top:1px solid #294966;border-bottom:1px solid #294966;touch-action:none;cursor:grab;user-select:none}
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
.stat-row{display:flex;align-items:center;justify-content:space-between;width:100%;padding:4px 6px;border:none;background:transparent;color:#cfe2f5;font-size:11px;border-radius:7px;cursor:pointer;text-align:left}
.stat-row:hover{background:#122a44;color:#fff}
.st-lbl{display:inline-flex;align-items:center;gap:7px}.st-dot{width:8px;height:8px;border-radius:50%;display:inline-block}
.office-dock{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:3;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:999px;background:rgba(8,18,32,.88);border:1px solid #2d4e70;backdrop-filter:blur(10px);max-width:calc(100% - 24px);flex-wrap:wrap;justify-content:center;box-shadow:0 10px 30px rgba(0,0,0,.5)}
.dock-btn{padding:6px 11px;font-size:11px;font-weight:750;border-radius:999px;border:1px solid #274866;background:#0e2136;color:#d6e9fb;min-height:34px}
.dock-btn.active{border-color:var(--cyan);background:#154066;color:#fff;box-shadow:0 0 12px #55d8ff33}
.dock-auto-wrap{display:inline-flex;align-items:center;gap:8px;padding:4px 10px;border-radius:999px;background:#12427a;border:1px solid #2c78c8;color:#fff;font-size:11px;font-weight:750;cursor:pointer;min-height:34px}
.dock-auto-wrap input{position:absolute;opacity:0;width:1px;height:1px}
.dock-switch{width:30px;height:17px;border-radius:999px;background:#1b2c40;position:relative;transition:background .2s ease;flex:none}
.dock-switch:after{content:"";position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:transform .2s ease}
.dock-auto-wrap input:checked+.dock-switch{background:#38bdf8}
.dock-auto-wrap input:checked+.dock-switch:after{transform:translateX(13px)}
.office-caption{padding:10px 20px 14px;display:flex;justify-content:space-between;gap:12px;align-items:center;color:var(--muted);font-size:11px}.departments{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:0 18px 15px}.dept{border:1px solid #25445e;border-radius:11px;padding:10px;background:#0c1b2c;text-align:left;color:var(--text);min-width:0;display:block}.dept.active{border-color:var(--cyan);background:#10304a;box-shadow:inset 0 0 0 1px #55d8ff22}.dept b{display:block;font-size:11px}.dept small{color:var(--muted);font-size:10px}.dept-info{margin:0 18px 17px;padding:11px 13px;border-radius:10px;background:#0a1726;border:1px solid #1d3852;color:#b9cde0;font-size:11px;min-height:43px}
@media(max-width:900px){.office-viewport{height:390px}.office-stats{top:10px;left:10px;bottom:auto;width:154px;padding:8px 10px}}
@media(max-width:700px){.departments{grid-template-columns:repeat(2,1fr)}.office-head{align-items:flex-start;flex-direction:column}.office-caption{align-items:flex-start;flex-direction:column}.office-viewport{height:360px}.office-hud-top{top:10px;right:10px;font-size:10px;padding:5px 9px;gap:6px}.dock-btn{padding:5px 8px;font-size:10px}.dock-auto-wrap{font-size:10px;padding:4px 8px}}
</style>
</head>
<body><main class="wrap">
<header class="top">
  <div class="brand">
    <div class="logo">IP</div>
    <div>
      <div class="eyebrow">IPXTV • INFRASTRUCTURE</div>
      <h1>CORE STATUS CENTER</h1>
    </div>
  </div>
  <div class="topright">
    <div class="pill"><span class="live-dot"></span>LIVE MONITORING</div>
    <a class="navlink" href="${escapeAttr(portalUrl)}">Portal</a>
    <button id="refresh" type="button">↻ Refresh</button>
  </div>
</header>

<section class="hero">
  <div class="herohead">
    <div>
      <div class="eyebrow">GLOBAL SERVICE HEALTH</div>
      <h2 id="headline">Checking systems…</h2>
      <p id="updated">Querying ${escapeAttr(host)} live edge runtime…</p>
    </div>
    <div class="statusbadge warn" id="overall">● CHECKING</div>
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

<section class="grid">
  <div class="card"><div class="label">API Response</div><div class="value accent" id="latency">— ms</div><div class="sub">Live /api/health round trip</div></div>
  <div class="card"><div class="label">Worker Runtime</div><div class="value" id="runtime">Cloudflare</div><div class="sub">Zero Durable Objects · Free Tier</div></div>
  <div class="card"><div class="label">Edge POP &amp; Uptime</div><div class="value" id="uptime">${escapeAttr(colo)}</div><div class="sub" id="session-sub">Session uptime: 0m</div></div>
  <div class="card"><div class="label">Last Check</div><div class="value" id="lastcheck">—</div><div class="sub">Auto refresh every 30 seconds</div></div>
</section>

<div class="section"><h3>Service Components</h3><span>Live Worker subsystem checks</span></div>
<section class="services" id="services">
  <div class="service"><div class="serviceleft"><div class="ico">API</div><div><div class="servicename">Core API</div><div class="servicedesc" id="api-desc">/api/health &amp; Streak Engine</div></div></div><div class="state warn" id="api-state"><span class="dot"></span>WAITING</div></div>
  <div class="service"><div class="serviceleft"><div class="ico">DB</div><div><div class="servicename">Firestore Database</div><div class="servicedesc" id="db-desc">Backend REST connection</div></div></div><div class="state warn" id="db-state"><span class="dot"></span>CHECKING</div></div>
  <div class="service"><div class="serviceleft"><div class="ico">CACHE</div><div><div class="servicename">Edge Cache</div><div class="servicedesc" id="kv-desc">Cloudflare Cache API (0-KV)</div></div></div><div class="state warn" id="kv-state"><span class="dot"></span>CHECKING</div></div>
  <div class="service"><div class="serviceleft"><div class="ico">AUTH</div><div><div class="servicename">Authentication</div><div class="servicedesc" id="auth-desc">Firebase JWT &amp; Telegram OIDC</div></div></div><div class="state warn" id="auth-state"><span class="dot"></span>CHECKING</div></div>
  <div class="service"><div class="serviceleft"><div class="ico">VAULT</div><div><div class="servicename">Telegram Vault</div><div class="servicedesc" id="storage-desc">Envelope v2 chunked storage</div></div></div><div class="state warn" id="storage-state"><span class="dot"></span>CHECKING</div></div>
  <div class="service"><div class="serviceleft"><div class="ico">CDN</div><div><div class="servicename">Edge Network</div><div class="servicedesc" id="edge-desc">Cloudflare Edge V8 Isolate</div></div></div><div class="state warn" id="edge-state"><span class="dot"></span>CHECKING</div></div>
</section>

<div class="section"><h3>Performance &amp; Activity</h3><span>Real measured health latency</span></div>
<section class="twocol">
  <div class="card">
    <div class="label">Response Time History</div>
    <div class="chartbox" id="chart"></div>
    <div class="chartlabels"><span id="chart-left">Waiting for samples</span><span>Now</span></div>
  </div>
  <div class="card">
    <div class="label">Monitor Details</div>
    <div class="region"><span>Target</span><strong>${escapeAttr(host)}</strong></div>
    <div class="region"><span>JSON Health API</span><strong>/health · /api/health</strong></div>
    <div class="region"><span>Check interval</span><strong>30 seconds</strong></div>
    <div class="region"><span>Edge POP</span><strong id="colo">${escapeAttr(colo)}</strong></div>
    <div class="region"><span>Last result</span><strong id="result">Pending</strong></div>
  </div>
</section>

<div class="section"><h3>Incident Timeline</h3><span>Latest monitor events</span></div>
<section class="card" id="events"><div class="incident"><b>Monitor initialized</b><p>Querying live Cloudflare Worker subsystem health…</p></div></section>

<div class="notice">
  <div><strong>API Backwards Compatibility:</strong> All endpoints on <code>${escapeAttr(host)}</code> (<code>/health</code>, <code>/api/health</code>, <code>/public-config</code>, <code>/web-config</code>, <code>/auth/telegram</code>, <code>/telegram/webhook</code>, and <code>/?format=json</code>) remain 100% JSON-compatible at all times.</div>
  <a class="navlink" href="/health" target="_blank" rel="noopener">View /health JSON</a>
</div>

<footer class="footer">
  <span>IPXTV CORE STATUS • Public service health • UI based on @ABsUP status architecture</span>
  <span>Auto refresh: 30s • <a href="${escapeAttr(portalUrl)}">Portal</a> · <a href="${escapeAttr(adminUrl)}">Admin</a> • <span id="clock">—</span></span>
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
  el.innerHTML = '<span class="dot"></span>' + s.toUpperCase();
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
  c.innerHTML = '';
  const slice = history.slice(-24);
  if (slice.length === 0) {
    c.innerHTML = '<div style="width:100%;text-align:center;color:var(--muted);font-size:12px;align-self:center">Recording live latency samples…</div>';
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
  $('overall').textContent = '● CHECKING';
  $('overall').className = 'statusbadge warn';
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
    $('headline').textContent = good ? 'All systems operational' : 'Service partially degraded';
    $('updated').textContent = 'Last live check: ' + new Date().toLocaleString() + (data.colo ? ' · Edge ' + data.colo : '');

    setServiceState('api', (data.services && data.services.api) || 'operational');
    const checks = data.services || {};
    const details = data.details || {};
    ['db', 'kv', 'auth', 'storage', 'edge'].forEach((k) => {
      setServiceState(k, checks[k] || 'unknown');
      const descEl = $(k + '-desc');
      if (descEl && details[k]) descEl.textContent = details[k];
    });

    $('result').textContent = 'HTTP ' + r.status + ' (' + overall.toUpperCase() + ')';
    $('runtime').textContent = data.runtime || 'Cloudflare Worker';
    if (data.colo) {
      $('colo').textContent = data.colo;
      $('uptime').textContent = data.colo;
    }
    $('lastcheck').textContent = new Date().toLocaleTimeString();
    $('lastcheck').style.fontSize = '20px';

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
