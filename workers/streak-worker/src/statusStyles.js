/**
 * Self-contained responsive CSS design system for IPxTV Core SSR Status Console.
 * Blends Image 2's sidebar dashboard shell with Image 1's neon cyber topology,
 * asset health rings, and wave analytics. Supports Dark Neon (default) + Light mode.
 */
export function renderStatusStyles() {
  return `
:root{
  --bg:#040914;--bg2:#071122;--surface:#0a1529;--surface2:#0e1d38;--surface3:#122548;
  --line:#193152;--line2:#244875;--text:#eaf3ff;--muted:#87a3c4;--muted2:#6480a3;
  --cyan:#38d6ff;--blue:#3b82f6;--green:#2ee89e;--yellow:#ffca5f;--red:#ff5e7d;--purple:#b07cff;--pink:#ec4899;
  --glow-cyan:0 0 24px rgba(56,214,255,.22);--glow-green:0 0 24px rgba(46,232,158,.18);--glow-purple:0 0 24px rgba(176,124,255,.22);
  --shadow:0 16px 44px rgba(0,0,0,.42);
  --mono:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;
  --sans:Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
  --sidebar-w:236px;
}
[data-theme="light"]{
  --bg:#eef3fb;--bg2:#e3ecf8;--surface:#ffffff;--surface2:#f5f9ff;--surface3:#eaf2fd;
  --line:#d2e0f1;--line2:#b5cae5;--text:#0d1e38;--muted:#4d6584;--muted2:#687f9c;
  --cyan:#0284c7;--blue:#2563eb;--green:#059669;--yellow:#b45309;--red:#dc2626;--purple:#7c3aed;--pink:#db2777;
  --glow-cyan:0 4px 16px rgba(2,132,199,.14);--glow-green:0 4px 16px rgba(5,150,105,.14);--glow-purple:0 4px 16px rgba(124,58,237,.14);
  --shadow:0 10px 30px rgba(15,35,66,.09);
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
html,body{margin:0;padding:0;min-height:100%}
body{
  background:
    radial-gradient(ellipse 65% 40% at 15% 0%,rgba(14,116,184,.18),transparent 58%),
    radial-gradient(ellipse 50% 35% at 88% 8%,rgba(124,58,237,.16),transparent 52%),
    radial-gradient(ellipse 60% 30% at 50% 100%,rgba(16,185,129,.08),transparent 55%),
    var(--bg);
  color:var(--text);font:13.5px/1.5 var(--sans);overflow-x:hidden;
}
[data-theme="light"] body{
  background:
    radial-gradient(ellipse 65% 40% at 15% 0%,rgba(56,189,248,.16),transparent 58%),
    radial-gradient(ellipse 50% 35% at 88% 8%,rgba(168,85,247,.10),transparent 52%),
    var(--bg);
}
a{color:inherit}
code{font-family:var(--mono);font-size:11.5px}
button,select{font-family:inherit;color:inherit}
button:focus-visible,a:focus-visible,select:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--cyan);outline-offset:2px}

.shell{display:flex;min-height:100vh}

/* Sidebar Rail */
.sidebar{
  width:var(--sidebar-w);flex:none;position:sticky;top:0;height:100vh;overflow-y:auto;
  background:linear-gradient(180deg,var(--surface),var(--bg2));
  border-right:1px solid var(--line);display:flex;flex-direction:column;padding:18px 14px 16px;z-index:40;
}
.sb-brand{display:flex;flex-direction:column;align-items:center;text-align:center;padding:8px 6px 16px;border-bottom:1px solid var(--line);margin-bottom:14px}
.sb-logo{
  width:52px;height:52px;border-radius:16px;display:grid;place-items:center;
  background:linear-gradient(135deg,#0c2c52,#241748);border:1px solid var(--line2);
  box-shadow:var(--glow-cyan),var(--glow-purple);margin-bottom:9px;
}
.sb-brand h2{margin:0;font-size:18px;letter-spacing:.4px;font-weight:900}
.sb-brand small{color:var(--cyan);font-size:10px;font-family:var(--mono);letter-spacing:1.2px;margin-top:2px}
.sb-nav{display:flex;flex-direction:column;gap:4px;flex:1}
.sb-link{
  display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:11px;min-height:42px;
  text-decoration:none;color:var(--muted);font-weight:650;font-size:13px;border:1px solid transparent;
  transition:background .16s ease,color .16s ease,border-color .16s ease;
}
.sb-link:hover{background:var(--surface2);color:var(--text)}
.sb-link.active{
  background:linear-gradient(90deg,rgba(56,214,255,.18),rgba(59,130,246,.08));
  border-color:rgba(56,214,255,.42);color:var(--text);box-shadow:inset 3px 0 0 var(--cyan);
}
.sb-ico{width:17px;height:17px;flex:none;opacity:.85}
.sb-link.active .sb-ico{color:var(--cyan);opacity:1}
.sb-foot{
  margin-top:14px;padding:14px 10px 8px;border-top:1px solid var(--line);
  text-align:center;color:var(--muted);font-size:10.5px;position:relative;overflow:hidden;border-radius:12px;
  background:radial-gradient(ellipse at 50% 100%,rgba(56,214,255,.16),transparent 70%);
}
.sb-globe{width:100%;height:56px;display:block;margin-bottom:4px;opacity:.9}
.sb-foot strong{color:var(--cyan);font-family:var(--mono)}
.sb-backdrop{display:none;position:fixed;inset:0;background:rgba(2,6,14,.62);z-index:35}

/* Main Workspace */
.main{flex:1;min-width:0;display:flex;flex-direction:column}
.topbar{
  position:sticky;top:0;z-index:30;display:flex;align-items:center;justify-content:space-between;gap:12px;
  padding:11px 20px;background:rgba(6,13,26,.82);backdrop-filter:blur(14px);
  border-bottom:1px solid var(--line);
}
[data-theme="light"] .topbar{background:rgba(255,255,255,.86)}
.tb-left{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap}
.menu-btn{
  display:none;width:42px;height:42px;padding:0;align-items:center;justify-content:center;
  border-radius:10px;border:1px solid var(--line2);background:var(--surface2);cursor:pointer;
}
.tb-nav{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.tb-link{
  text-decoration:none;font-size:12px;font-weight:700;color:var(--muted);padding:7px 11px;min-height:36px;
  border-radius:9px;display:inline-flex;align-items:center;border:1px solid transparent;transition:.15s ease;
}
.tb-link:hover,.tb-link.active{color:var(--text);background:var(--surface2);border-color:var(--line2)}
.tb-right{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.poll-wrap{
  display:inline-flex;align-items:center;gap:7px;padding:4px 10px;min-height:38px;
  border-radius:10px;border:1px solid var(--line2);background:var(--surface);font-size:11.5px;font-family:var(--mono);
}
.poll-wrap select{background:transparent;border:none;color:var(--text);font-size:11.5px;font-family:var(--mono);font-weight:700;cursor:pointer;padding:2px 2px}
.poll-wrap option{background:#0b162a;color:#eaf3ff}
.live-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 10px var(--green);flex:none}
.ctrl-btn{
  cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;
  padding:6px 12px;border-radius:10px;border:1px solid var(--line2);background:var(--surface);
  font-size:11.5px;font-weight:800;text-decoration:none;transition:.16s ease;white-space:nowrap;
}
.ctrl-btn:hover{border-color:var(--cyan);color:var(--cyan);box-shadow:var(--glow-cyan)}
.ctrl-btn.brand-pill{background:linear-gradient(135deg,#0d3260,#441c78);border-color:rgba(176,124,255,.5);color:#fff}
.ctrl-btn.lang-btn{font-family:var(--mono);min-width:56px}

.content{padding:18px 20px 44px;max-width:1380px;width:100%;margin:0 auto}

/* Hero Banner (Image 2 style + SVG Globe Horizon) */
.hero{
  position:relative;overflow:hidden;border-radius:18px;padding:22px 24px;
  border:1px solid rgba(46,232,158,.36);
  background:linear-gradient(105deg,rgba(8,46,42,.92) 0%,rgba(9,24,48,.94) 48%,rgba(16,28,62,.94) 100%);
  box-shadow:var(--glow-green),var(--shadow);margin-bottom:16px;
}
[data-theme="light"] .hero{background:linear-gradient(105deg,#e6faf2,#eef5ff 55%,#f3eefe);border-color:rgba(5,150,105,.35)}
.hero.warn{border-color:rgba(255,202,95,.46);background:linear-gradient(105deg,rgba(62,44,14,.9),rgba(9,24,48,.95) 56%)}
.hero.down{border-color:rgba(255,94,125,.5);background:linear-gradient(105deg,rgba(68,18,32,.92),rgba(9,24,48,.95) 56%)}
.hero-globe{position:absolute;right:-30px;bottom:-58px;width:430px;height:210px;pointer-events:none;opacity:.88}
.hero-row{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}
.hero-main{display:flex;align-items:center;gap:16px;min-width:0}
.hero-check{
  width:56px;height:56px;flex:none;border-radius:50%;display:grid;place-items:center;
  background:rgba(46,232,158,.14);border:2px solid var(--green);color:var(--green);box-shadow:var(--glow-green);
}
.hero.warn .hero-check{border-color:var(--yellow);color:var(--yellow);background:rgba(255,202,95,.12)}
.hero.down .hero-check{border-color:var(--red);color:var(--red);background:rgba(255,94,125,.14)}
.hero-badge-text{font-size:11px;font-weight:900;font-family:var(--mono);letter-spacing:1.2px;color:var(--green)}
.hero.warn .hero-badge-text{color:var(--yellow)}.hero.down .hero-badge-text{color:var(--red)}
.hero h1{margin:2px 0 4px;font-size:clamp(21px,3vw,29px);letter-spacing:-.2px;line-height:1.15}
.hero p{margin:0;color:var(--muted);font-size:12.5px}
.hero-edge{
  display:flex;align-items:center;gap:13px;padding:10px 15px;border-radius:13px;
  border:1px solid var(--line2);background:rgba(6,15,30,.62);backdrop-filter:blur(8px);
}
[data-theme="light"] .hero-edge{background:rgba(255,255,255,.78)}
.edge-flag{font-size:24px;line-height:1}
.edge-meta small{display:block;font-size:10px;font-family:var(--mono);color:var(--muted);letter-spacing:.7px;text-transform:uppercase}
.edge-meta strong{font-size:17px;font-family:var(--mono);color:var(--text)}
.edge-meta span{display:block;font-size:11px;color:var(--cyan)}
.ssr-chips{position:relative;z-index:2;display:flex;flex-wrap:wrap;gap:7px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08)}
[data-theme="light"] .ssr-chips{border-top-color:var(--line)}
.chip{
  display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;
  background:rgba(7,16,32,.66);border:1px solid var(--line);font-size:11px;font-family:var(--mono);color:var(--muted);
}
[data-theme="light"] .chip{background:rgba(255,255,255,.85)}
.chip strong{color:var(--text)}
.chip.est{border-color:rgba(255,202,95,.42);color:var(--yellow)}

/* KPI Sparkline Cards */
.kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:13px;margin-bottom:16px}
.kpi{
  background:linear-gradient(155deg,var(--surface2),var(--surface));border:1px solid var(--line);
  border-radius:15px;padding:14px 15px;display:flex;flex-direction:column;gap:8px;min-width:0;
  box-shadow:var(--shadow);position:relative;overflow:hidden;
}
.kpi-top{display:flex;align-items:center;gap:10px}
.kpi-ico{
  width:36px;height:36px;border-radius:10px;display:grid;place-items:center;flex:none;
  border:1px solid var(--line2);background:var(--surface3);color:var(--cyan);font-size:15px;
}
.kpi-ico.green{color:var(--green);border-color:rgba(46,232,158,.35)}
.kpi-ico.purple{color:var(--purple);border-color:rgba(176,124,255,.35)}
.kpi-ico.yellow{color:var(--yellow);border-color:rgba(255,202,95,.35)}
.kpi-lbl{font-size:10.5px;font-family:var(--mono);color:var(--muted);text-transform:uppercase;letter-spacing:.6px}
.kpi-bottom{display:flex;align-items:flex-end;justify-content:space-between;gap:8px}
.kpi-val{font-size:23px;font-weight:900;font-variant-numeric:tabular-nums;letter-spacing:-.5px;line-height:1.1}
.kpi-sub{font-size:10.5px;color:var(--muted);font-family:var(--mono);margin-top:3px}
.spark{width:84px;height:34px;flex:none;overflow:visible}

/* Section Card Commons */
.panel{
  background:linear-gradient(160deg,var(--surface2),var(--surface));
  border:1px solid var(--line);border-radius:16px;padding:16px;box-shadow:var(--shadow);min-width:0;
}
.panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:13px;flex-wrap:wrap}
.panel-title{display:flex;align-items:center;gap:8px;min-width:0}
.panel-title h3{margin:0;font-size:14.5px;font-weight:850;letter-spacing:.2px}
.panel-title small{font-size:10.5px;color:var(--muted);font-family:var(--mono)}
.pill-badge{
  display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;
  font-size:10.5px;font-family:var(--mono);font-weight:800;border:1px solid var(--line2);
  background:var(--surface3);color:var(--cyan);white-space:nowrap;
}
.pill-badge.ok{color:var(--green);border-color:rgba(46,232,158,.4);background:rgba(46,232,158,.1)}
.pill-badge.warn{color:var(--yellow);border-color:rgba(255,202,95,.42);background:rgba(255,202,95,.1)}
.pill-badge.down{color:var(--red);border-color:rgba(255,94,125,.42);background:rgba(255,94,125,.12)}

/* Cyber Topology + Right Stack (Image 1) */
.cyber-grid{display:grid;grid-template-columns:1.62fr .88fr;gap:14px;margin-bottom:16px}
.topo-panel{
  border-color:rgba(56,214,255,.32);
  background:radial-gradient(ellipse 65% 60% at 35% 48%,rgba(56,214,255,.09),transparent 65%),radial-gradient(ellipse 50% 50% at 76% 44%,rgba(176,124,255,.1),transparent 62%),var(--surface);
  display:flex;flex-direction:column;
}
.topo-canvas{width:100%;height:330px;display:block;border-radius:12px;background:rgba(4,10,22,.45);border:1px solid var(--line)}
[data-theme="light"] .topo-canvas{background:rgba(241,247,255,.85)}
.topo-edge{fill:none;stroke-width:2;opacity:.75}
.topo-edge.pulse{stroke-dasharray:6 10;animation:packetFlow 2.6s linear infinite}
.topo-edge.rev{animation-direction:reverse;animation-duration:3.2s}
@keyframes packetFlow{from{stroke-dashoffset:64}to{stroke-dashoffset:0}}
.topo-node{cursor:pointer;outline:none}
.topo-node .node-ring{transition:transform .2s ease,filter .2s ease;transform-origin:center;transform-box:fill-box}
.topo-node:hover .node-ring,.topo-node.selected .node-ring{transform:scale(1.1);filter:drop-shadow(0 0 12px currentColor)}
.topo-inspector{
  margin-top:10px;padding:10px 13px;border-radius:11px;border:1px solid var(--line2);
  background:var(--surface2);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
  font-size:12px;
}
.topo-inspector strong{color:var(--cyan);font-family:var(--mono)}
.topo-inspector small{color:var(--muted);font-family:var(--mono)}

.cyber-side{display:flex;flex-direction:column;gap:14px}
.posture-score{font-size:21px;font-weight:900;color:var(--green);font-family:var(--mono)}
.posture-svg{width:100%;height:96px;display:block;margin:6px 0 4px}
.rings-row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}
.ring-card{padding:8px 4px;border-radius:11px;background:var(--surface);border:1px solid var(--line)}
.ring-svg{width:68px;height:68px;display:block;margin:0 auto 4px}
.ring-lbl{font-size:10.5px;color:var(--muted);font-family:var(--mono);display:block}
.ring-val{font-size:12px;font-weight:900;font-family:var(--mono)}

/* Middle 3-col: Services, API Directory, Latency Area Chart */
.mid-grid{display:grid;grid-template-columns:1.1fr 1fr 1.1fr;gap:14px;margin-bottom:16px}
.services-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:9px}
.service{
  background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:11px 12px;
  display:flex;flex-direction:column;gap:7px;transition:border-color .16s ease;
}
.service:hover{border-color:var(--line2)}
.svc-top{display:flex;align-items:center;gap:9px;min-width:0}
.ico{
  width:36px;height:28px;flex:none;border-radius:8px;background:var(--surface3);border:1px solid var(--line2);
  display:grid;place-items:center;color:var(--cyan);font-size:9.5px;font-weight:900;font-family:var(--mono);
}
.servicename{font-weight:800;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.servicedesc{font-size:10.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.state{font-size:10px;font-weight:900;font-family:var(--mono);letter-spacing:.6px;color:var(--green);display:inline-flex;align-items:center;gap:5px}
.state.warn{color:var(--yellow)}.state.down{color:var(--red)}
.dot{width:7px;height:7px;border-radius:50%;display:inline-block;background:currentColor}

/* API Directory */
.ep-filters{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:9px}
.filter-btn{
  cursor:pointer;padding:4px 9px;min-height:28px;border-radius:999px;font-size:10px;font-family:var(--mono);font-weight:800;
  border:1px solid var(--line);background:var(--surface);color:var(--muted);transition:.14s ease;
}
.filter-btn.active,.filter-btn:hover{border-color:var(--cyan);color:var(--cyan);background:var(--surface3)}
.ep-list{display:flex;flex-direction:column;gap:6px;max-height:262px;overflow-y:auto;padding-right:2px}
.ep-row{
  display:grid;grid-template-columns:48px minmax(0,1fr) auto;align-items:center;gap:8px;
  padding:8px 9px;border-radius:10px;border:1px solid var(--line);background:var(--surface);
}
.ep-row.hidden{display:none}
.ep-method{font-family:var(--mono);font-size:9.5px;font-weight:900;text-align:center;padding:3px 4px;border-radius:6px}
.m-get{background:rgba(46,232,158,.14);color:var(--green);border:1px solid rgba(46,232,158,.35)}
.m-post{background:rgba(255,202,95,.14);color:var(--yellow);border:1px solid rgba(255,202,95,.38)}
.m-all{background:rgba(176,124,255,.15);color:var(--purple);border:1px solid rgba(176,124,255,.4)}
.ep-main{min-width:0}
.ep-main code{color:var(--text);font-weight:750;font-size:11px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ep-main small{display:block;color:var(--muted);font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ep-link{text-decoration:none}.ep-link:hover code{color:var(--cyan);text-decoration:underline}
.copy-btn{
  cursor:pointer;padding:4px 8px;min-height:28px;border-radius:7px;font-size:10px;font-family:var(--mono);
  border:1px solid var(--line);background:var(--surface2);color:var(--muted);font-weight:700;
}
.copy-btn:hover{border-color:var(--cyan);color:var(--cyan)}

/* Response Time Area Chart + Request Bars */
.area-wrap{position:relative;width:100%;height:190px;background:rgba(4,10,22,.32);border:1px solid var(--line);border-radius:12px;padding:10px 8px 6px}
[data-theme="light"] .area-wrap{background:rgba(241,247,255,.8)}
.area-svg{width:100%;height:100%;display:block;overflow:visible}
.chart-tip{
  position:absolute;top:10px;right:12px;padding:4px 9px;border-radius:8px;font-family:var(--mono);font-size:10.5px;
  font-weight:800;background:var(--surface3);border:1px solid var(--green);color:var(--green);pointer-events:none;
}
.chartlabels{display:flex;justify-content:space-between;color:var(--muted);font-size:10.5px;font-family:var(--mono);margin-top:7px}
.bars-wrap{height:108px;display:flex;align-items:flex-end;gap:10px;padding:12px 6px 2px;background:rgba(4,10,22,.28);border:1px solid var(--line);border-radius:11px;margin-top:10px}
[data-theme="light"] .bars-wrap{background:rgba(241,247,255,.75)}
.bar-col{flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;height:100%;justify-content:flex-end}
.bar-pill{width:100%;max-width:34px;border-radius:7px 7px 3px 3px;min-height:8px;transition:height .25s ease}
.bar-lbl{font-size:9.5px;font-family:var(--mono);color:var(--muted)}
.bar-num{font-size:10px;font-family:var(--mono);font-weight:800;color:var(--text)}

/* Office + Monitor Details Row (Image 2) */
.office-row{display:grid;grid-template-columns:1.68fr .72fr;gap:14px;margin-bottom:16px}
.office-wrap{border:1px solid rgba(56,214,255,.3);border-radius:16px;overflow:hidden;background:linear-gradient(135deg,var(--surface2),var(--surface));box-shadow:var(--shadow)}
.office-head{padding:14px 16px 10px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.office-head h3{margin:2px 0;font-size:15px}
.office-head p{margin:0;color:var(--muted);font-size:11px}
.office-live{font-size:10px;color:var(--green);letter-spacing:1px;font-weight:900;font-family:var(--mono);white-space:nowrap}
.office-reset-btn{padding:6px 11px;font-size:11px;min-height:34px;border-radius:999px;background:var(--surface3);border:1px solid var(--line2);color:var(--cyan);cursor:pointer}
.office-viewport{position:relative;height:390px;width:100%;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#f1f5f9 0%,#d7e0ea 56%,#b7c4d3 100%);border-top:1px solid var(--line);border-bottom:1px solid var(--line);touch-action:none;cursor:grab;user-select:none}
.office-viewport:active{cursor:grabbing}
#office-gl,#office-fb{position:absolute;inset:0;width:100%;height:100%;display:block}
#office-badges{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.act-badge{position:absolute;top:0;left:0;display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border-radius:999px;border:1px solid #35587a;background:rgba(9,19,34,.88);backdrop-filter:blur(8px);color:#eef6ff;font-size:10.5px;font-weight:750;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.45);transition:opacity .18s ease;min-height:28px;cursor:pointer}
.act-badge .ab-ico{width:8px;height:8px;border-radius:50%;background:#38d6ff;box-shadow:0 0 8px currentColor;flex:none}
.act-badge.kind-server.st-ok{border-color:#2ea877;background:rgba(12,48,36,.92)}.act-badge.kind-server.st-ok .ab-ico{background:#2ee89e}
.act-badge.kind-server.st-warn{border-color:#d1983a;background:rgba(62,45,18,.92)}.act-badge.kind-server.st-warn .ab-ico{background:#ffca5f}
.act-badge.kind-server.st-down{border-color:#d94b63;background:rgba(66,22,32,.92)}.act-badge.kind-server.st-down .ab-ico{background:#ff5e7d}
.act-badge.kind-coding .ab-ico{background:#b07cff}.act-badge.kind-email .ab-ico{background:#2ee89e}.act-badge.kind-calling .ab-ico{background:#34d399}.act-badge.kind-telegram .ab-ico{background:#38bdf8}.act-badge.kind-sync .ab-ico{background:#38d6ff}
.office-hud-top{position:absolute;top:10px;right:10px;z-index:3;display:flex;align-items:center;gap:8px;padding:6px 11px;border-radius:999px;background:rgba(8,18,32,.88);border:1px solid #2b4a69;font-size:10.5px;font-weight:700;color:#d9ecff}
.hud-sep{color:#456787}
.office-stats{position:absolute;left:10px;bottom:10px;z-index:3;width:176px;padding:8px 10px;border-radius:12px;background:rgba(8,18,32,.88);border:1px solid #2b4a69;font-size:10.5px;color:#d9ecff}
.office-stats-title{font-weight:800;font-size:11.5px;margin-bottom:5px;color:#fff;display:flex;justify-content:space-between}
.stat-row{display:flex;align-items:center;justify-content:space-between;width:100%;padding:4px 5px;min-height:26px;border:none;background:transparent;color:#cfe2f5;font-size:10.5px;border-radius:6px;cursor:pointer}
.stat-row:hover{background:#122a44;color:#fff}
.st-lbl{display:inline-flex;align-items:center;gap:6px}.st-dot{width:7px;height:7px;border-radius:50%;display:inline-block}
.office-dock{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:3;display:flex;align-items:center;gap:5px;padding:5px 7px;border-radius:999px;background:rgba(8,18,32,.9);border:1px solid #2d4e70;max-width:calc(100% - 20px);flex-wrap:wrap;justify-content:center}
.dock-btn{padding:5px 9px;font-size:10.5px;font-weight:750;border-radius:999px;border:1px solid #274866;background:#0e2136;color:#d6e9fb;min-height:30px;cursor:pointer}
.dock-btn.active{border-color:#38d6ff;background:#154066;color:#fff}
.dock-auto-wrap{display:inline-flex;align-items:center;gap:7px;padding:4px 9px;border-radius:999px;background:#12427a;border:1px solid #2c78c8;color:#fff;font-size:10.5px;font-weight:750;cursor:pointer;min-height:30px}
.dock-auto-wrap input{position:absolute;opacity:0;width:1px;height:1px}
.dock-switch{width:28px;height:16px;border-radius:999px;background:#1b2c40;position:relative;flex:none}
.dock-switch:after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff;transition:transform .2s ease}
.dock-auto-wrap input:checked+.dock-switch{background:#38bdf8}
.dock-auto-wrap input:checked+.dock-switch:after{transform:translateX(12px)}
.departments{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;padding:10px 14px 8px}
.dept{border:1px solid var(--line);border-radius:10px;padding:8px 9px;background:var(--surface);text-align:left;color:var(--text);cursor:pointer;min-width:0}
.dept.active{border-color:var(--cyan);background:var(--surface3)}
.dept b{display:block;font-size:11px}.dept small{color:var(--muted);font-size:10px}
.dept-info{margin:0 14px 13px;padding:9px 11px;border-radius:9px;background:var(--surface);border:1px solid var(--line);color:var(--muted);font-size:11px}

.region{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);color:var(--muted);font-size:12px}
.region:last-child{border-bottom:none}
.region strong{color:var(--text);font-family:var(--mono);font-size:11.5px;text-align:right}
.est-tag{font-size:9px;font-family:var(--mono);padding:2px 6px;border-radius:999px;background:rgba(255,202,95,.14);border:1px solid rgba(255,202,95,.42);color:var(--yellow);margin-left:5px}

/* Bottom Row: Incidents + Security Standards + Promo Banner */
.bottom-grid{display:grid;grid-template-columns:1.05fr 1.2fr .95fr;gap:14px;margin-bottom:18px}
.incident{border-left:2px solid var(--green);padding:2px 0 2px 11px;margin:9px 0}
.incident.warn{border-left-color:var(--yellow)}.incident.down{border-left-color:var(--red)}
.incident b{font-size:12px;display:block}.incident p{margin:2px 0;color:var(--muted);font-size:10.5px;font-family:var(--mono)}
.sec-badges{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.sec-item{padding:10px 7px;border-radius:11px;background:var(--surface);border:1px solid var(--line);text-align:center}
.sec-item.off{opacity:.6;border-style:dashed}
.sec-item b{display:block;font-size:11px;margin-top:4px}
.sec-item small{display:block;font-size:9.5px;color:var(--muted);font-family:var(--mono);margin-top:2px}
.promo-card{
  position:relative;overflow:hidden;border-radius:16px;padding:18px;border:1px solid rgba(176,124,255,.4);
  background:radial-gradient(ellipse at 90% 10%,rgba(56,214,255,.22),transparent 58%),linear-gradient(135deg,#0d1d42,#231546);
  color:#eef6ff;display:flex;flex-direction:column;justify-content:space-between;gap:12px;box-shadow:var(--glow-purple);
}
.promo-card h3{margin:0;font-size:17px}
.promo-card p{margin:4px 0 0;color:#b8cceb;font-size:11.5px}
.promo-actions{display:flex;gap:8px;flex-wrap:wrap}

.footer{
  margin-top:8px;padding-top:14px;border-top:1px solid var(--line);
  display:flex;justify-content:space-between;gap:12px;color:var(--muted);font-size:11px;flex-wrap:wrap;font-family:var(--mono);
}
.footer a{color:var(--cyan);text-decoration:none}.footer a:hover{text-decoration:underline}

.toast{
  position:fixed;bottom:20px;right:20px;z-index:60;padding:10px 15px;border-radius:11px;
  background:#0c233c;border:1px solid var(--cyan);color:#eaf3ff;font-size:12px;font-family:var(--mono);
  box-shadow:var(--glow-cyan),var(--shadow);opacity:0;transform:translateY(10px);pointer-events:none;
  transition:opacity .18s ease,transform .18s ease;
}
.toast.show{opacity:1;transform:translateY(0)}

@media(prefers-reduced-motion:reduce){
  .topo-edge.pulse{animation:none}
  html{scroll-behavior:auto}
}
@media(max-width:1180px){
  .kpi-grid{grid-template-columns:repeat(2,1fr)}
  .cyber-grid,.office-row{grid-template-columns:1fr}
  .mid-grid{grid-template-columns:1fr 1fr}
  .bottom-grid{grid-template-columns:1fr 1fr}
  .promo-card{grid-column:1 / -1}
}
@media(max-width:900px){
  .sidebar{position:fixed;left:0;top:0;transform:translateX(-102%);transition:transform .22s ease;box-shadow:var(--shadow)}
  .sidebar.open{transform:translateX(0)}
  .sb-backdrop.open{display:block}
  .menu-btn{display:inline-flex}
  .tb-nav{display:none}
  .mid-grid,.bottom-grid{grid-template-columns:1fr}
  .office-viewport{height:350px}
  .office-stats{top:10px;left:10px;bottom:auto;width:154px}
}
@media(max-width:560px){
  .content{padding:12px 12px 34px}
  .topbar{padding:9px 12px}
  .kpi-grid,.services-grid,.departments{grid-template-columns:1fr 1fr}
  .sec-badges{grid-template-columns:repeat(2,1fr)}
  .hero{padding:16px}
  .hero-globe{width:280px;opacity:.45}
  .kpi-val{font-size:19px}
  .spark{width:58px}
  .poll-wrap span.lbl{display:none}
}
`;
}
