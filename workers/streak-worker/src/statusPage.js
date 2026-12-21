/**
 * Public Web View ("IPXTV CORE — Server Status") & Extended Health Payload for ipxtv.xup.workers.dev.
 * Preserves 100% JSON API backwards-compatibility via strict HTTP Content Negotiation:
 *   - Browser navigation (Accept: text/html on GET / or GET /status without ?format=json) receives HTML UI.
 *   - API clients, /health, /api/health, and non-HTML requests always receive JSON.
 */
import { toUtcDateKey } from './streakLogic.js';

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
    services: {
      api: 'operational',
      db: dbOk ? 'operational' : 'unconfigured',
      kv: cacheAvailable ? 'operational' : 'standby',
      auth: authOk ? 'operational' : (dbOk ? 'degraded' : 'unconfigured'),
      storage: vaultOk ? 'operational' : 'degraded',
      edge: 'operational'
    },
    details: {
      db: dbOk ? 'Firestore REST API connected' : 'FIREBASE_SERVICE_ACCOUNT not set',
      kv: cacheAvailable ? 'Cloudflare Edge Cache active (0-KV quota)' : 'Edge Cache standby',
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
.office-head{padding:18px 20px 10px;display:flex;justify-content:space-between;align-items:center;gap:12px}.office-head h3{margin:3px 0;font-size:17px}.office-head p{margin:0;color:var(--muted);font-size:11px}
.office-live{font-size:10px;color:var(--green);letter-spacing:1px;font-weight:900;white-space:nowrap}.office-scene{position:relative;padding:0 12px 10px;overflow:hidden}
.office-scene svg{display:block;width:100%;height:auto;min-height:220px}
.office-floor{fill:#102a40;stroke:#2b4d69;stroke-width:2}.wall{fill:#0d2035;stroke:#28445e;stroke-width:2}.window{fill:#102d47;stroke:#2c6688;stroke-width:2}.desk{fill:#24445d;stroke:#3a6685;stroke-width:2}.screen{fill:#071521;stroke:#3c7898;stroke-width:2}
.person{transform-box:fill-box;transform-origin:center bottom;animation:workerBob 2.8s ease-in-out infinite}.person.delay1{animation-delay:-.8s}.person.delay2{animation-delay:-1.4s}.person.delay3{animation-delay:-2s}
.packet{stroke-dasharray:5 9;animation:flow 2s linear infinite}.float-tag{animation:float 3s ease-in-out infinite}.office-caption{padding:0 20px 16px;display:flex;justify-content:space-between;gap:12px;align-items:center;color:var(--muted);font-size:11px}.departments{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:0 18px 15px}.dept{border:1px solid #25445e;border-radius:11px;padding:10px;background:#0c1b2c;text-align:left;color:var(--text);min-width:0;display:block}.dept.active{border-color:var(--cyan);background:#10304a;box-shadow:inset 0 0 0 1px #55d8ff22}.dept b{display:block;font-size:11px}.dept small{color:var(--muted);font-size:10px}.dept-info{margin:0 18px 17px;padding:11px 13px;border-radius:10px;background:#0a1726;border:1px solid #1d3852;color:#b9cde0;font-size:11px;min-height:43px}
@keyframes workerBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes flow{to{stroke-dashoffset:-28}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@media(max-width:700px){.departments{grid-template-columns:repeat(2,1fr)}.office-head{align-items:flex-start;flex-direction:column}.office-caption{align-items:flex-start;flex-direction:column}.office-scene svg{min-height:180px}}
@media(prefers-reduced-motion:reduce){.person,.packet,.float-tag{animation:none!important}}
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

<section class="office-wrap" aria-label="Animated IPXTV office">
  <div class="office-head">
    <div>
      <div class="eyebrow">INSIDE THE IPXTV OFFICE</div>
      <h3>Meet the teams behind the service</h3>
      <p>একটি অ্যানিমেটেড অফিসের মাধ্যমে দেখুন—প্রতিটি বিভাগ কীভাবে IPXTV সচল রাখে।</p>
    </div>
    <div class="office-live"><span class="live-dot"></span> WORKFLOW IN MOTION</div>
  </div>
  <div class="office-scene">
    <svg viewBox="0 0 1000 330" role="img" aria-label="2D animated illustration of teams operating IPXTV">
      <defs><linearGradient id="glass" x2="0" y2="1"><stop stop-color="#16466a"/><stop offset="1" stop-color="#0b2034"/></linearGradient></defs>
      <rect x="8" y="8" width="984" height="300" rx="18" class="wall"/>
      <path d="M8 270H992V308H8Z" class="office-floor"/>
      <rect x="35" y="28" width="220" height="100" rx="8" class="window"/><path d="M145 28V128M35 78H255" stroke="#2c6688" stroke-width="2"/>
      <circle cx="80" cy="55" r="15" fill="#55d8ff" opacity=".13"/><circle cx="210" cy="98" r="22" fill="#a994ff" opacity=".12"/>
      <text x="500" y="44" fill="#bfeeff" font-size="17" text-anchor="middle" font-weight="800" letter-spacing="4">IPXTV • TECHNOLOGY OPERATIONS</text>
      <g class="float-tag"><rect x="755" y="25" width="190" height="34" rx="17" fill="#103d37" stroke="#2d8b70"/><circle cx="774" cy="42" r="4" fill="#43e0a0"/><text x="787" y="46" fill="#8ff2c8" font-size="11">SYSTEMS RUNNING</text></g>
      <g><rect x="55" y="190" width="205" height="13" rx="4" class="desk"/><rect x="82" y="118" width="78" height="58" rx="5" class="screen"/><path d="M91 132h56M91 143h39M91 154h48" stroke="#55d8ff" stroke-width="3" class="packet"/><rect x="175" y="137" width="55" height="38" rx="4" class="screen"/><path d="M185 149h34M185 159h26" stroke="#43e0a0" stroke-width="3"/>
        <g class="person"><circle cx="166" cy="151" r="13" fill="#e8b28a"/><path d="M151 147q4-22 25-12l5 12" fill="#263b5b"/><path d="M149 171q17-16 34 0l10 20h-56z" fill="#3b83bd"/><path d="M153 175l-8 17M178 174l9 12" stroke="#e8b28a" stroke-width="7" stroke-linecap="round"/></g>
        <text x="155" y="225" fill="#c9e7f7" font-size="12" text-anchor="middle" font-weight="700">OPERATIONS</text><text x="155" y="241" fill="#789ab5" font-size="10" text-anchor="middle">Service monitoring</text>
      </g>
      <g><rect x="295" y="190" width="205" height="13" rx="4" class="desk"/><rect x="330" y="116" width="94" height="61" rx="5" class="screen"/><path d="M341 130h53M341 141h38M341 152h58M341 163h30" stroke="#a994ff" stroke-width="3"/><rect x="438" y="137" width="42" height="40" rx="4" class="screen"/><path d="M446 148h25M446 158h20" stroke="#55d8ff" stroke-width="2"/>
        <g class="person delay1"><circle cx="418" cy="151" r="13" fill="#c98e68"/><path d="M405 147q2-20 25-13l4 13" fill="#202b47"/><path d="M400 171q18-17 36 0l11 20h-58z" fill="#7864c9"/><path d="M404 175l-8 16M432 174l10 13" stroke="#c98e68" stroke-width="7" stroke-linecap="round"/></g>
        <text x="397" y="225" fill="#c9e7f7" font-size="12" text-anchor="middle" font-weight="700">DEVELOPMENT</text><text x="397" y="241" fill="#789ab5" font-size="10" text-anchor="middle">Code &amp; API updates</text>
      </g>
      <g><rect x="535" y="190" width="205" height="13" rx="4" class="desk"/><rect x="565" y="117" width="86" height="60" rx="5" class="screen"/><path d="M608 127l19 7v15q-2 14-19 20q-17-6-19-20v-15z" fill="#153d3b" stroke="#43e0a0" stroke-width="2"/><path d="M599 149l7 7 13-15" fill="none" stroke="#43e0a0" stroke-width="3"/><rect x="666" y="135" width="55" height="42" rx="4" class="screen"/><path d="M675 147h36M675 158h25" stroke="#43e0a0" stroke-width="2"/>
        <g class="person delay2"><circle cx="653" cy="151" r="13" fill="#e0aa82"/><path d="M640 147q3-20 24-12l4 12" fill="#39425a"/><path d="M635 171q18-17 36 0l10 20h-57z" fill="#258c81"/><path d="M640 175l-8 16M667 174l9 13" stroke="#e0aa82" stroke-width="7" stroke-linecap="round"/></g>
        <text x="637" y="225" fill="#c9e7f7" font-size="12" text-anchor="middle" font-weight="700">SECURITY</text><text x="637" y="241" fill="#789ab5" font-size="10" text-anchor="middle">Threat &amp; access checks</text>
      </g>
      <g><rect x="775" y="190" width="180" height="13" rx="4" class="desk"/><rect x="793" y="125" width="70" height="52" rx="5" class="screen"/><path d="M803 139h50M803 150h39M803 161h44" stroke="#55d8ff" stroke-width="3"/><circle cx="902" cy="145" r="25" fill="#123b54" stroke="#55d8ff"/><path d="M891 145q0-12 11-12t11 12v8h-8v-8h-6v8h-8z" fill="#55d8ff"/>
        <g class="person delay3"><circle cx="875" cy="151" r="13" fill="#b97955"/><path d="M862 147q4-20 25-12l4 12" fill="#1f2940"/><path d="M857 171q18-17 36 0l10 20h-57z" fill="#c17b4e"/><path d="M862 175l-8 16M889 174l9 13" stroke="#b97955" stroke-width="7" stroke-linecap="round"/></g>
        <text x="865" y="225" fill="#c9e7f7" font-size="12" text-anchor="middle" font-weight="700">SUPPORT</text><text x="865" y="241" fill="#789ab5" font-size="10" text-anchor="middle">User help &amp; response</text>
      </g>
      <path d="M255 278H295M500 278H535M740 278H775" stroke="#55d8ff" stroke-width="2" class="packet" fill="none"/>
      <text x="500" y="294" fill="#6f9bb8" font-size="9" text-anchor="middle" letter-spacing="2">CONNECTED TEAMS • ONE PLATFORM</text>
    </svg>
  </div>
  <div class="office-caption"><span>চারটি টিম একসঙ্গে কাজ করে—সার্ভিস সচল, নিরাপদ ও ব্যবহারবান্ধব রাখতে।</span><span>2D MOTION • LIVE EDGE TELEMETRY</span></div>
  <div class="departments">
    <button type="button" class="dept active" data-team="ops"><b>01 / Operations</b><small>সার্ভার পর্যবেক্ষণ</small></button>
    <button type="button" class="dept" data-team="dev"><b>02 / Development</b><small>কোড ও API উন্নয়ন</small></button>
    <button type="button" class="dept" data-team="sec"><b>03 / Security</b><small>নিরাপত্তা যাচাই</small></button>
    <button type="button" class="dept" data-team="support"><b>04 / Support</b><small>ব্যবহারকারী সহায়তা</small></button>
  </div>
  <div class="dept-info" id="dept-info" aria-live="polite">Operations Team: সার্ভারের স্বাস্থ্য, API response এবং uptime পর্যবেক্ষণ করে। কোনো সমস্যা হলে Incident তৈরি করে।</div>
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
document.querySelectorAll('.dept').forEach((btn) => btn.addEventListener('click', () => {
  document.querySelectorAll('.dept').forEach((x) => x.classList.remove('active'));
  btn.classList.add('active');
  const copy = {
    ops: 'Operations Team: সার্ভারের স্বাস্থ্য, API response এবং uptime পর্যবেক্ষণ করে। কোনো সমস্যা হলে Incident তৈরি করে।',
    dev: 'Development Team: API, ওয়েবসাইটের ফিচার, বাগ ফিক্স ও নতুন আপডেট তৈরি এবং পরীক্ষা করে।',
    sec: 'Security Team: Login, permission, suspicious activity ও নিরাপত্তা সতর্কতা পর্যবেক্ষণ করে।',
    support: 'Support Team: ব্যবহারকারীর সমস্যা, রিপোর্ট ও সহায়তার অনুরোধ গ্রহণ করে সংশ্লিষ্ট বিভাগে পাঠায়।'
  };
  document.getElementById('dept-info').textContent = copy[btn.dataset.team] || copy.ops;
}));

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
    pushEvent(good ? 'Health check passed' : 'Health check degraded', 'HTTP ' + r.status + ' • ' + ms + ' ms • Edge ' + (data.colo || 'CF'), good ? 'ok' : 'warn');
  } catch (e) {
    $('overall').textContent = '● CHECK FAILED';
    $('overall').className = 'statusbadge down';
    $('headline').textContent = 'Unable to verify server health';
    $('updated').textContent = 'Health endpoint unavailable: ' + e.message;
    setServiceState('api', 'offline');
    $('result').textContent = 'Failed';
    $('lastcheck').textContent = new Date().toLocaleTimeString();
    pushEvent('Health check failed', e.message + ' • ' + new Date().toLocaleTimeString(), 'down');
  }
  const mins = Math.floor((Date.now() - start) / 60000);
  $('session-sub').textContent = 'Session uptime: ' + mins + 'm';
  $('clock').textContent = new Date().toLocaleTimeString();
}

$('refresh').addEventListener('click', checkHealth);
drawChart();
checkHealth();
setInterval(checkHealth, 30000);
setInterval(() => { $('clock').textContent = new Date().toLocaleTimeString(); }, 1000);
</script>
</body>
</html>`;
}
