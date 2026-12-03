#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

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

function renderBar(pct, width = 22) {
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
  if (s === 'success' || s === 'up' || s === 'operational') return '🟢 **ONLINE · SUCCESS**';
  if (s === 'failure' || s === 'down') return '🔴 **CRITICAL · FAILED**';
  if (s === 'degraded') return '🟡 **DEGRADED**';
  if (s === 'cancelled') return '⚪ **ABORTED · CANCELLED**';
  if (s === 'skipped') return '⏭️ **BYPASSED · SKIPPED**';
  return `🟡 **${String(status || 'UNKNOWN').toUpperCase()}**`;
}

function getSvgUrls() {
  const repo = process.env.GITHUB_REPOSITORY || 'ADMsHUB/IPTV';
  const sha = process.env.GITHUB_SHA || 'AB';
  const base = `https://raw.githubusercontent.com/${repo}/${sha}/.github/assets`;
  return {
    liveRadar: `${base}/nexus-live-radar.svg`,
    scanline: `${base}/nexus-scanline.svg`,
    completeBadge: `${base}/nexus-complete-badge.svg`,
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

function countFilesAndBytes(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) return { files: 0, bytes: 0 };
  let files = 0;
  let bytes = 0;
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
      }
    }
  }
  return { files, bytes };
}

function renderWorkflowCard({ title, subtitle, status = 'success', pct = 100, duration = 'n/a', rows = [], notes = [] }) {
  const svgs = getSvgUrls();
  const banner = pct >= 100 && status !== 'failure' ? svgs.completeBadge : svgs.liveRadar;
  const bar = renderBar(pct, 22);
  const repo = process.env.GITHUB_REPOSITORY || 'ADMsHUB/IPTV';
  const branch = process.env.GITHUB_REF_NAME || 'AB';
  const sha = (process.env.GITHUB_SHA || '').slice(0, 12) || 'local';

  const lines = [
    `# ${title}`,
    '',
    `<p align="center"><img src="${banner}" alt="NEXUS Telemetry" /></p>`,
    '',
    '```text',
    '╔══════════════════════════════════════════════════════════════╗',
    `║  ${subtitle.padEnd(58).slice(0, 58)}  ║`,
    '╚══════════════════════════════════════════════════════════════╝',
    `  SYSTEM       : ADMxTV (${repo})`,
    `  BRANCH       : ${branch}`,
    `  PROGRESS     : ${bar} ${Math.round(pct)}%`,
    `  DURATION     : ${duration}`,
    `  COMMIT       : ${sha}`,
    '```',
    '',
    `<p align="center"><img src="${svgs.scanline}" alt="" /></p>`,
    '',
  ];

  if (rows.length > 0) {
    lines.push('| MODULE / CHECK | TARGET | STATUS |');
    lines.push('|:--|:--|:--:|');
    for (const r of rows) {
      lines.push(`| ${r.module} | ${r.target} | ${r.status} |`);
    }
    lines.push('');
  }

  if (notes.length > 0) {
    for (const n of notes) {
      lines.push(`- ${n}`);
    }
    lines.push('');
  }

  lines.push('<sub>🧬 NEXUS AI CORE · ADMsHUB/IPTV · Engineered with @ABsUP</sub>');
  lines.push('');
  return lines.join('\n');
}

function handleCiCheckpoint(args) {
  const moduleName = args.module || 'CI MODULE';
  const target = args.target || 'Verification';
  const status = args.status || 'success';
  const pct = Number(args.pct || 33);
  const duration = formatDurationFromIso(args.started);

  writeSummary(renderWorkflowCard({
    title: `🧪 NEXUS CI // ${moduleName}`,
    subtitle: 'ADMxTV CONTINUOUS INTEGRATION CHECKPOINT',
    status,
    pct,
    duration,
    rows: [{ module: moduleName, target, status: badge(status) }],
  }));
}

function handleCiSummary() {
  const web = process.env.RES_WEB || 'success';
  const android = process.env.RES_ANDROID || 'success';
  const ios = process.env.RES_IOS || 'success';
  const anyFail = [web, android, ios].includes('failure');
  const duration = formatDurationFromIso(process.env.CI_STARTED);

  writeSummary(renderWorkflowCard({
    title: '🛰️ NEXUS // CI MISSION CONTROL',
    subtitle: 'MULTI-PLATFORM VERIFICATION DIAGNOSTICS',
    status: anyFail ? 'failure' : 'success',
    pct: 100,
    duration,
    rows: [
      { module: '🌐 01 // WEB & DESKTOP', target: 'JS Syntax + Electron Pack', status: badge(web) },
      { module: '🤖 02 // ANDROID CI', target: 'APK · AAB · XAPK Debug', status: badge(android) },
      { module: '📱 03 // iOS CI', target: 'XcodeGen · Unsigned IPA', status: badge(ios) },
    ],
    notes: [
      anyFail
        ? '🔴 **One or more platform checks failed.** Inspect the failing matrix job above.'
        : '🟢 **All 3 platform verification pipelines passed cleanly.**',
    ],
  }));
}

function handlePagesBuild(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const stats = countFilesAndBytes('_site');
  const mb = (stats.bytes / 1048576).toFixed(2);
  const fbConfigured = process.env.FB_CONFIGURED === 'true' ? '🟢 Injected' : '⚪ Example Fallback';

  writeSummary(renderWorkflowCard({
    title: '📦 NEXUS PAGES // STAGE COMPLETE',
    subtitle: 'GITHUB PAGES STATIC BUNDLE READY',
    status,
    pct: 50,
    duration,
    rows: [
      { module: '🌐 Static Web Matrix', target: `${stats.files} files (${mb} MB)`, status: badge(status) },
      { module: '🔐 Firebase Web Config', target: 'Runtime Config Injection', status: fbConfigured },
    ],
  }));
}

function handlePagesDeploy(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const url = args.url || 'https://admshub.github.io/IPTV/';

  writeSummary(renderWorkflowCard({
    title: '🌍 NEXUS // GITHUB PAGES LIVE',
    subtitle: 'PRODUCTION EDGE DEPLOYMENT COMPLETE',
    status,
    pct: 100,
    duration,
    rows: [
      { module: '🚀 GitHub Pages Edge', target: `[Open Live Site](${url})`, status: badge(status) },
    ],
    notes: [
      `🌐 **Live URL:** ${url}`,
    ],
  }));
}

function handleFirebaseDeploy(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const saReady = process.env.SA_CONFIGURED === 'true';
  const fbKeyReady = process.env.FB_CONFIGURED === 'true';

  writeSummary(renderWorkflowCard({
    title: '🔥 NEXUS // FIREBASE HOSTING',
    subtitle: 'CLOUD CDN DEPLOYMENT TELEMETRY',
    status,
    pct: 100,
    duration,
    rows: [
      {
        module: '🔥 Hosting Channel (live)',
        target: '[livefyiptv.web.app](https://livefyiptv.web.app/)',
        status: saReady ? badge(status) : '⏭️ **BYPASSED · NO SERVICE ACCOUNT**',
      },
      {
        module: '🔐 Runtime Web Config',
        target: 'FIREBASE_WEB_API_KEY',
        status: fbKeyReady ? '🟢 **INJECTED**' : '⚪ **DEFAULT EXAMPLE**',
      },
    ],
    notes: [
      '📡 Mirror URLs: `https://livefyiptv.web.app` · `https://livefyiptv.firebaseapp.com`',
    ],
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

  const rows = [];
  const notes = [];
  if (data && Array.isArray(data.endpoints)) {
    for (const ep of data.endpoints) {
      const epBadge = ep.status === 'up'
        ? `🟢 UP (${ep.httpCode} · ${ep.latencyMs}ms)`
        : ep.status === 'degraded'
          ? `🟡 DEGRADED (${ep.httpCode} · ${ep.latencyMs}ms)`
          : `🔴 DOWN (${ep.httpCode})`;
      rows.push({
        module: ep.name,
        target: ep.url,
        status: epBadge,
      });
    }
    const dl = data.github ? data.github.totalReleaseDownloads : 0;
    const latest = data.github ? data.github.latestTag : 'n/a';
    notes.push(`📊 **Overall Health:** ${badge(data.overallStatus)} · **Uptime:** \`${data.uptimePercent}%\` · **Latest Release:** \`${latest}\` · **Total Downloads:** \`${dl}\``);
  } else {
    rows.push({ module: '📡 Endpoint Probe', target: 'public/data/status.json', status: badge(status) });
  }

  writeSummary(renderWorkflowCard({
    title: '📡 NEXUS // LIVE STATUS PULSE',
    subtitle: 'ENDPOINT HEALTH & RELEASE ANALYTICS',
    status,
    pct: 100,
    duration,
    rows,
    notes,
  }));
}

function handleAttributionSummary(args) {
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const changed = process.env.AUTHORS_CHANGED === 'true';

  writeSummary(renderWorkflowCard({
    title: '🧬 NEXUS // AUTHOR ATTRIBUTION',
    subtitle: '@ABsUP PRIMARY AUTHOR IDENTITY SYNC',
    status,
    pct: 100,
    duration,
    rows: [
      { module: '👤 Primary Author', target: '[@ABsUP](https://github.com/ABsUP)', status: badge(status) },
      { module: '📄 AUTHORS.md', target: changed ? 'Updated & Pushed' : 'Already Synchronized', status: changed ? '🟢 **COMMITTED**' : '🟢 **IN SYNC**' },
    ],
  }));
}

function runSelfTest() {
  const assert = require('assert');
  const card = renderWorkflowCard({
    title: '🧪 TEST',
    subtitle: 'SUBTITLE',
    status: 'success',
    pct: 100,
    duration: '12s',
    rows: [{ module: 'A', target: 'B', status: badge('success') }],
  });
  assert(card.includes('100%') && card.includes('nexus-complete-badge.svg'));
  console.log('nexus-workflow-ui.js self-test passed!');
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
    console.error('[nexus-workflow-ui] Non-fatal notice:', err && err.message ? err.message : err);
    process.exit(0);
  }
}
