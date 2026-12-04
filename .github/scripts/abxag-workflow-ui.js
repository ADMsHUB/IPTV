#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

function parseArgs(argv) {
  const args = {};
  for (const raw of argv.slice(2)) {
    if (!raw.startsWith('--')) continue;
    const eq = raw.indexOf('=');
    if (eq === -1) {
      args[raw.slice(2)] = true;
    } else {
      args[raw.slice(2, eq)] = raw.slice(eq + 1);
    }
  }
  return args;
}

function renderBar(pct, width = 16) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const filled = Math.round((clamped / 100) * width);
  const empty = Math.max(0, width - filled);
  return `[${'█'.repeat(filled)}${'░'.repeat(empty)}]`;
}

function formatDurationFromIso(startIso) {
  if (!startIso) return 'n/a';
  const startMs = Date.parse(startIso);
  if (Number.isNaN(startMs)) return 'n/a';
  const sec = Math.max(1, Math.round((Date.now() - startMs) / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${m}m ${rem}s`;
}

function badge(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'success' || s === 'up' || s === 'operational') return '🟢 **ONLINE**';
  if (s === 'failure' || s === 'down') return '🔴 **FAILED**';
  if (s === 'degraded') return '🟡 **DEGRADED**';
  if (s === 'cancelled') return '⚪ **CANCELLED**';
  if (s === 'skipped') return '⏭️ **SKIPPED**';
  return `🟡 **${String(status || 'UNKNOWN').toUpperCase()}**`;
}

function getRunnerSpecs() {
  try {
    const platMap = { linux: 'Linux', darwin: 'macOS', win32: 'Windows' };
    const plat = platMap[os.platform()] || os.platform();
    const cpus = os.cpus().length || 2;
    const ramGb = (os.totalmem() / 1073741824).toFixed(1);
    return `${plat} ${os.arch()} · ${cpus} vCPU · ${ramGb} GB · Node ${process.version}`;
  } catch {
    return `Node ${process.version}`;
  }
}

function getCommitSubject() {
  try {
    const msg = execSync('git log -1 --pretty=%s', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return msg ? msg.slice(0, 72) : 'Automated Workflow Run';
  } catch {
    return 'Automated Workflow Run';
  }
}

function getSvgUrls() {
  const repo = process.env.GITHUB_REPOSITORY || 'ADMsHUB/IPTV';
  const sha = process.env.GITHUB_SHA || 'AB';
  const base = `https://raw.githubusercontent.com/${repo}/${sha}/.github/assets`;
  return {
    liveRadar: `${base}/abxag-live-radar.svg`,
    scanline: `${base}/abxag-scanline.svg`,
    completeBadge: `${base}/abxag-complete-badge.svg`,
    alertBadge: `${base}/abxag-alert-badge.svg`,
  };
}

function writeSummary(markdown) {
  const target = process.env.GITHUB_STEP_SUMMARY;
  if (!target) {
    process.stdout.write(`${markdown}\n`);
    return;
  }
  fs.appendFileSync(target, `${markdown}\n`, 'utf8');
}

function scanDirectoryBreakdown(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) {
    return { files: 0, bytes: 0, html: 0, scripts: 0, media: 0 };
  }
  let files = 0;
  let bytes = 0;
  let html = 0;
  let scripts = 0;
  let media = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const curr = stack.pop();
    for (const entry of fs.readdirSync(curr, { withFileTypes: true })) {
      const full = path.join(curr, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile()) {
        files += 1;
        bytes += fs.statSync(full).size;
        const lower = entry.name.toLowerCase();
        if (lower.endsWith('.html')) html += 1;
        else if (lower.endsWith('.js') || lower.endsWith('.css') || lower.endsWith('.json')) scripts += 1;
        else if (/\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(lower)) media += 1;
      }
    }
  }
  return { files, bytes, html, scripts, media };
}

function tryFileSizeMb(relPath) {
  try {
    const full = path.resolve(process.cwd(), relPath);
    if (!fs.existsSync(full)) return null;
    const bytes = fs.statSync(full).size;
    return `${(bytes / 1048576).toFixed(2)} MB`;
  } catch {
    return null;
  }
}

function renderWorkflowCard({ title, subtitle, status = 'success', pct = 100, duration = 'n/a', metrics = [], rows = [], headers = ['MODULE / CHECK', 'TARGET', 'DETAILS'], notes = [] }) {
  const svgs = getSvgUrls();
  const isAlert = String(status).toLowerCase() === 'failure';
  const banner = isAlert ? svgs.alertBadge : (pct >= 100 ? svgs.completeBadge : svgs.liveRadar);
  const bar = renderBar(pct, 16);
  const repo = process.env.GITHUB_REPOSITORY || 'ADMsHUB/IPTV';
  const branch = process.env.GITHUB_REF_NAME || 'AB';
  const sha = process.env.GITHUB_SHA || '';
  const shortSha = sha ? sha.slice(0, 8) : 'local';
  const commitCell = sha ? `[\`${shortSha}\`](https://github.com/${repo}/commit/${sha})` : `\`${shortSha}\``;

  const lines = [
    `# ${title}`,
    '',
    `<p align="center"><img src="${banner}" width="100%" alt="ABxAG Telemetry" /></p>`,
    '',
    '```text',
    '╔══════════════════════════════════════════╗',
    `║ ${subtitle.padEnd(40).slice(0, 40)} ║`,
    '╚══════════════════════════════════════════╝',
    '```',
    '',
    '| TELEMETRY | VALUE |',
    '|:--|:--|',
    `| **Progress & Time** | \`${bar} ${Math.round(pct)}%\` · \`${duration}\` |`,
    `| **Repository & Branch** | \`${repo}\` (\`${branch}\`) |`,
    `| **Commit** | ${commitCell} — *${getCommitSubject()}* |`,
    `| **Runner** | \`${getRunnerSpecs()}\` |`,
  ];

  for (const m of metrics) {
    lines.push(`| **${m.label}** | ${m.value} |`);
  }

  lines.push('');
  lines.push(`<p align="center"><img src="${svgs.scanline}" width="100%" alt="" /></p>`);
  lines.push('');

  if (rows.length > 0) {
    lines.push(`| ${headers[0]} | ${headers[1]} | ${headers[2]} |`);
    lines.push('|:--|:--|:--:|');
    for (const r of rows) {
      lines.push(`| ${r.col1} | ${r.col2} | ${r.col3} |`);
    }
    lines.push('');
  }

  if (notes.length > 0) {
    for (const n of notes) {
      lines.push(`- ${n}`);
    }
    lines.push('');
  }

  lines.push('<sub>🧬 ABxAG TELEMETRY ENGINE · ADMsHUB/IPTV · Authored & Maintained with @ABsUP</sub>');
  lines.push('');
  return lines.join('\n');
}

function handleCiCheckpoint(args) {
  const moduleName = args.module || 'CI MODULE';
  const target = args.target || 'Verification';
  const status = args.status || 'success';
  const pct = Number(args.pct || 33);
  const duration = formatDurationFromIso(args.started);

  const metrics = [];
  const rows = [{ col1: moduleName, col2: target, col3: badge(status) }];

  if (moduleName.includes('ANDROID')) {
    const apk = tryFileSizeMb('app/build/outputs/apk/debug/app-debug.apk');
    const aab = tryFileSizeMb('app/build/outputs/bundle/debug/app-debug.aab');
    const xapk = tryFileSizeMb('dist/ADMxTV-ci-android.xapk');
    if (apk) rows.push({ col1: '📦 Debug APK', col2: 'app-debug.apk', col3: `\`${apk}\`` });
    if (aab) rows.push({ col1: '📦 Debug AAB', col2: 'app-debug.aab', col3: `\`${aab}\`` });
    if (xapk) rows.push({ col1: '📦 Debug XAPK', col2: 'ADMxTV-ci-android.xapk', col3: `\`${xapk}\`` });
  }

  writeSummary(renderWorkflowCard({
    title: `🧪 ABxAG CI // ${moduleName}`,
    subtitle: 'ADMxTV CI VERIFICATION CHECKPOINT',
    status,
    pct,
    duration,
    metrics,
    rows,
  }));
}

function handleCiSummary() {
  const web = process.env.RES_WEB || 'success';
  const android = process.env.RES_ANDROID || 'success';
  const ios = process.env.RES_IOS || 'success';
  const anyFail = [web, android, ios].includes('failure');
  const duration = formatDurationFromIso(process.env.CI_STARTED);

  writeSummary(renderWorkflowCard({
    title: '🛰️ ABxAG // CI MISSION CONTROL',
    subtitle: 'MULTI-PLATFORM CI VERIFICATION',
    status: anyFail ? 'failure' : 'success',
    pct: 100,
    duration,
    rows: [
      { col1: '🌐 01 // WEB & DESKTOP', col2: 'JS Lint + Self-Tests + Electron Pack', col3: badge(web) },
      { col1: '🤖 02 // ANDROID CI', col2: 'Debug APK · AAB · XAPK', col3: badge(android) },
      { col1: '📱 03 // iOS CI', col2: 'XcodeGen · Unsigned Release IPA', col3: badge(ios) },
    ],
    notes: [
      anyFail
        ? '🔴 **Action Required:** One or more verification jobs failed — inspect the failed job log above.'
        : '🟢 **Verified:** All 3 platform CI pipelines passed cleanly and are release-ready.',
    ],
  }));
}

function handlePagesBuild(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const stats = scanDirectoryBreakdown('_site');
  const mb = (stats.bytes / 1048576).toFixed(2);
  const fbConfigured = process.env.FB_CONFIGURED === 'true' ? '🟢 Injected' : '⚪ Example Fallback';

  writeSummary(renderWorkflowCard({
    title: '📦 ABxAG PAGES // STAGE READY',
    subtitle: 'GITHUB PAGES STATIC BUNDLE',
    status,
    pct: 50,
    duration,
    metrics: [
      { label: 'Bundle Size', value: `\`${stats.files} files\` (**${mb} MB**)` },
      { label: 'Composition', value: `${stats.html} HTML · ${stats.scripts} JS/CSS/JSON · ${stats.media} Media` },
    ],
    rows: [
      { col1: '🌐 Static Web Matrix', col2: `_site (${mb} MB)`, col3: badge(status) },
      { col1: '🔐 Firebase Web Config', col2: 'Runtime API Key Injection', col3: fbConfigured },
    ],
  }));
}

function handlePagesDeploy(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const baseUrl = (args.url || 'https://admshub.github.io/IPTV/').replace(/\/?$/, '/');

  writeSummary(renderWorkflowCard({
    title: '🌍 ABxAG // GITHUB PAGES LIVE',
    subtitle: 'PRODUCTION EDGE DEPLOYMENT',
    status,
    pct: 100,
    duration,
    metrics: [
      { label: 'Primary URL', value: `[${baseUrl}](${baseUrl})` },
    ],
    rows: [
      { col1: '🏠 Portal Home', col2: baseUrl, col3: badge(status) },
      { col1: '📺 Live Web Player', col2: `${baseUrl}WEB/`, col3: `[Open](${baseUrl}WEB/)` },
      { col1: '📱 Multi-Platform Apps', col2: `${baseUrl}APPs/`, col3: `[Open](${baseUrl}APPs/)` },
      { col1: '📡 System Status', col2: `${baseUrl}Status/`, col3: `[Open](${baseUrl}Status/)` },
      { col1: '🗺️ Product RoadMap', col2: `${baseUrl}RoadMap/`, col3: `[Open](${baseUrl}RoadMap/)` },
    ],
  }));
}

function handleFirebaseDeploy(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const channel = args.channel || 'live';
  const deployUrl = args.url || 'https://livefyiptv.web.app/';
  const rulesSynced = args.rules === 'true';
  const tag = args.tag || '';
  const httpCode = args.http || '';
  const provisioned = args.provision || '';
  const saReady = process.env.SA_CONFIGURED === 'true';
  const fbKeyReady = process.env.FB_CONFIGURED === 'true';
  const stats = scanDirectoryBreakdown('public');
  const mb = (stats.bytes / 1048576).toFixed(2);
  const isLive = channel === 'live';

  const rows = [
    {
      col1: isLive ? '🔥 Primary Edge' : `🧪 Preview (${channel})`,
      col2: deployUrl,
      col3: saReady ? (httpCode ? `${badge(status)} (\`HTTP ${httpCode}\`)` : badge(status)) : '⏭️ **NO SERVICE ACCOUNT**',
    },
  ];

  if (isLive) {
    rows.push({
      col1: '🔥 Mirror Edge',
      col2: 'https://livefyiptv.firebaseapp.com/',
      col3: saReady ? '🟢 **SYNCED**' : '⏭️ **SKIPPED**',
    });
  }

  if (provisioned) {
    rows.push({
      col1: '🧩 Firebase Web App',
      col2: 'ADMxTV Web App + Hosting Site',
      col3: provisioned === 'ok' ? '🟢 **VERIFIED**' : '🟡 **CHECK**',
    });
  }

  rows.push({
    col1: '🔐 Runtime Web Config',
    col2: 'FIREBASE_WEB_API_KEY / SDK Auto-Config',
    col3: fbKeyReady ? '🟢 **INJECTED**' : (saReady ? '🟢 **AUTO-SDK**' : '⚪ **EXAMPLE**'),
  });

  if (rulesSynced) {
    rows.push({
      col1: '🛡️ Firestore Rules',
      col2: 'firestore.rules',
      col3: saReady ? '🟢 **DEPLOYED**' : '⏭️ **SKIPPED**',
    });
  }

  const metrics = [
    { label: 'Firebase Project', value: `\`gen-lang-client-0569752142\` (\`${channel}\` channel)` },
    { label: 'Hosting Site', value: '`livefyiptv` (`public/`)' },
    { label: 'Public Payload', value: `\`${stats.files} files\` (**${mb} MB** · ${stats.html} HTML · ${stats.scripts} JS/CSS/JSON)` },
  ];
  if (tag) {
    metrics.unshift({ label: 'Web App Build', value: `\`ADMxTV ${tag}\`` });
  }

  writeSummary(renderWorkflowCard({
    title: isLive ? '🔥 FIREBASE WEB APP // ABxAG' : `🧪 FIREBASE WEB APP // PR PREVIEW (${channel})`,
    subtitle: isLive ? 'FIREBASE WEB APP BUILD & DEPLOY' : 'EPHEMERAL PR / STAGING PREVIEW',
    status,
    pct: 100,
    duration,
    metrics,
    rows,
    notes: saReady
      ? [`🌐 **Live Endpoint:** [${deployUrl}](${deployUrl})`]
      : ['⚠️ **Setup Needed:** Add `FIREBASE_SERVICE_ACCOUNT` in GitHub Repository Secrets so the workflow can create/verify the Firebase Web App and deploy to `livefyiptv.web.app`.'],
  }));
}

function handleStatusSummary(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const statusFile = path.resolve(process.cwd(), 'public', 'data', 'status.json');
  let data = null;
  try {
    if (fs.existsSync(statusFile)) {
      data = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
    }
  } catch {
    data = null;
  }

  const metrics = [];
  const rows = [];
  const notes = [];

  if (data && Array.isArray(data.endpoints)) {
    const latencies = data.endpoints.filter((e) => e.latencyMs > 0).map((e) => e.latencyMs);
    const avgMs = latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;
    const fastestMs = latencies.length > 0 ? Math.min(...latencies) : 0;
    const slowestMs = latencies.length > 0 ? Math.max(...latencies) : 0;

    metrics.push({ label: 'Overall Health', value: `${badge(data.overallStatus)} · **Uptime:** \`${data.uptimePercent}%\`` });
    metrics.push({ label: 'Latency Stats', value: `Fastest \`${fastestMs}ms\` · Avg \`${avgMs}ms\` · Slowest \`${slowestMs}ms\`` });

    for (const ep of data.endpoints) {
      const epBadge = ep.status === 'up'
        ? `🟢 UP (${ep.httpCode} · ${ep.latencyMs}ms)`
        : ep.status === 'degraded'
          ? `🟡 DEGRADED (${ep.httpCode} · ${ep.latencyMs}ms)`
          : `🔴 DOWN (${ep.httpCode})`;
      rows.push({ col1: ep.name, col2: ep.url, col3: epBadge });
    }

    if (data.github) {
      const p = data.github.perPlatformDownloads || {};
      metrics.push({
        label: 'Release Analytics',
        value: `Latest \`${data.github.latestTag || 'n/a'}\` · **${data.github.totalReleaseDownloads || 0}** total downloads`,
      });
      notes.push(
        `📦 **Downloads by Platform:** Android \`${p.android || 0}\` · Windows \`${p.windows || 0}\` · macOS \`${p.macos || 0}\` · Linux \`${p.linux || 0}\` · iOS \`${p.ios || 0}\` · Web \`${p.web || 0}\``
      );
    }
  } else {
    rows.push({ col1: '📡 Endpoint Probe', col2: 'public/data/status.json', col3: badge(status) });
  }

  writeSummary(renderWorkflowCard({
    title: '📡 ABxAG // LIVE STATUS PULSE',
    subtitle: 'ENDPOINT HEALTH & ANALYTICS',
    status,
    pct: 100,
    duration,
    metrics,
    rows,
    headers: ['ENDPOINT', 'URL', 'STATUS & LATENCY'],
    notes,
  }));
}

function handleAttributionSummary(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const changed = process.env.AUTHORS_CHANGED === 'true';

  writeSummary(renderWorkflowCard({
    title: '🧬 ABxAG // AUTHOR ATTRIBUTION',
    subtitle: '@ABsUP IDENTITY SYNCHRONIZATION',
    status,
    pct: 100,
    duration,
    metrics: [
      { label: 'Primary Author', value: '[@ABsUP](https://github.com/ABsUP) (`278271922+ABsUP@users.noreply.github.com`)' },
    ],
    rows: [
      { col1: '👤 Identity Verification', col2: 'GitHub User Lookup (@ABsUP)', col3: badge(status) },
      { col1: '📄 AUTHORS.md Sync', col2: changed ? 'Updated & Pushed' : 'Already Up-to-Date', col3: changed ? '🟢 **COMMITTED**' : '🟢 **IN SYNC**' },
    ],
  }));
}

function runSelfTest() {
  const assert = require('assert');
  const card = renderWorkflowCard({
    title: '🧪 ABxAG TEST',
    subtitle: 'RESPONSIVE SUBTITLE',
    status: 'success',
    pct: 100,
    duration: '12s',
    rows: [{ col1: 'A', col2: 'B', col3: badge('success') }],
  });
  assert(card.includes('100%') && card.includes('abxag-complete-badge.svg') && card.includes('width="100%"') && card.includes('ABxAG'));
  console.log('abxag-workflow-ui.js self-test passed!');
}

function main() {
  const args = parseArgs(process.argv);
  if (args['self-test']) {
    runSelfTest();
    return;
  }
  const mode = args.mode || '';
  if (mode === 'ci-checkpoint') handleCiCheckpoint(args);
  else if (mode === 'ci-summary') handleCiSummary();
  else if (mode === 'pages-build') handlePagesBuild(args);
  else if (mode === 'pages-deploy') handlePagesDeploy(args);
  else if (mode === 'firebase-deploy') handleFirebaseDeploy(args);
  else if (mode === 'status-summary') handleStatusSummary(args);
  else if (mode === 'attribution-summary') handleAttributionSummary(args);
  else throw new Error(`Unknown mode: ${mode}`);
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    if (process.argv.includes('--self-test')) {
      console.error(err);
      process.exit(1);
    }
    console.error('[abxag-workflow-ui] Non-fatal notice:', err && err.message ? err.message : err);
    process.exit(0);
  }
}
