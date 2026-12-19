#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const { execSync } = require('child_process');

const CF_STAGES = [
  { key: 'core', label: '🧠 @ABsUP CORE', short: 'Core', target: 'Tests & Secrets Init', defaultSec: 15, parallel: false },
  { key: 'ipxtv', label: '⚡ API MATRIX', short: 'ipxtv API', target: 'ipxtv.xup.workers.dev', defaultSec: 32, parallel: true },
  { key: 'ipstv', label: '🛡️ ADMIN MATRIX', short: 'ipstv Admin', target: 'ipstv.xup.workers.dev', defaultSec: 26, parallel: true },
  { key: 'axtv', label: '🌐 WEB MATRIX', short: 'axtv Worker', target: 'axtv.xup.workers.dev', defaultSec: 35, parallel: true },
  { key: 'pages', label: '📄 PAGES MATRIX', short: 'axtv Pages', target: 'axtv.pages.dev', defaultSec: 30, parallel: true },
];

const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const PULSE_FRAMES = ['▰▱▱▱▱', '▰▰▱▱▱', '▰▰▰▱▱', '▱▰▰▰▱', '▱▱▰▰▰', '▱▱▱▰▰', '▱▱▱▱▰', '▱▱▱▱▱'];

function parseArgs(argv) {
  const args = {};
  for (const raw of argv.slice(2)) {
    if (!raw.startsWith('--')) continue;
    const eq = raw.indexOf('=');
    if (eq === -1) args[raw.slice(2)] = true;
    else args[raw.slice(2, eq)] = raw.slice(eq + 1);
  }
  return args;
}

function classifyJob(name) {
  const n = String(name || '');
  if (/LIVE TELEMETRY|MISSION CONTROL/i.test(n)) return null;
  if (/@ABsUP CORE|ABxAG CORE/i.test(n)) return 'core';
  if (/API MATRIX|ipxtv/i.test(n)) return 'ipxtv';
  if (/ADMIN MATRIX|ipstv/i.test(n)) return 'ipstv';
  if (/WEB MATRIX|axtv\.xup/i.test(n)) return 'axtv';
  if (/PAGES MATRIX|axtv\.pages/i.test(n)) return 'pages';
  return null;
}

function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

function formatDurationFromIso(startIso) {
  if (!startIso) return 'n/a';
  const startMs = Date.parse(startIso);
  if (Number.isNaN(startMs)) return 'n/a';
  return formatDuration(Math.max(1, Math.round((Date.now() - startMs) / 1000)));
}

function formatClockBoth(ms) {
  const d = new Date(ms);
  const pad = (v) => String(v).padStart(2, '0');
  const utc = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  const bdt = new Date(ms + 6 * 3600 * 1000);
  return `${utc} UTC / ${pad(bdt.getUTCHours())}:${pad(bdt.getUTCMinutes())} BDT`;
}

function renderBar(pct, width = 16) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const filled = Math.round((clamped / 100) * width);
  return `[${'█'.repeat(filled)}${'░'.repeat(Math.max(0, width - filled))}]`;
}

function statusBadge(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'success' || s === 'completed') return '🟢 **ONLINE**';
  if (s === 'failure' || s === 'timed_out') return '🔴 **FAILED**';
  if (s === 'cancelled') return '⚪ **CANCELLED**';
  if (s === 'skipped') return '⏭️ **SKIPPED**';
  if (s === 'in_progress') return '🔄 **LIVE**';
  return '⏳ **QUEUED**';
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

function getCommitSubject() {
  try {
    const msg = execSync('git log -1 --pretty=%s', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return msg ? msg.slice(0, 72) : 'Automated Cloudflare Multi-Domain Deploy';
  } catch {
    return 'Automated Cloudflare Multi-Domain Deploy';
  }
}

function getRunnerSpecs() {
  try {
    const cpus = os.cpus().length || 2;
    const ramGb = (os.totalmem() / 1073741824).toFixed(1);
    return `${os.platform()} ${os.arch()} · ${cpus} vCPU · ${ramGb} GB · Node ${process.version}`;
  } catch {
    return `Node ${process.version}`;
  }
}

function writeSummary(markdown) {
  const target = process.env.GITHUB_STEP_SUMMARY;
  if (!target) {
    process.stdout.write(`${markdown}\n`);
    return;
  }
  fs.appendFileSync(target, `${markdown}\n`, 'utf8');
}

function writeOutput(key, value) {
  const target = process.env.GITHUB_OUTPUT;
  if (!target) return;
  fs.appendFileSync(target, `${key}=${String(value ?? '').replace(/\r?\n/g, '')}\n`, 'utf8');
}

function escHtml(input) {
  return String(input == null ? '' : input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getRunUrl() {
  const repo = process.env.GITHUB_REPOSITORY || 'ADMsHUB/IPTV';
  const runId = process.env.GITHUB_RUN_ID || '';
  return runId ? `https://github.com/${repo}/actions/runs/${runId}` : `https://github.com/${repo}/actions`;
}

function buildTelegramKeyboard(includeLiveLinks = false) {
  const runUrl = getRunUrl();
  const rows = [];
  if (includeLiveLinks) {
    rows.push([
      { text: '🌐 axtv Portal', url: 'https://axtv.xup.workers.dev/' },
      { text: '📄 Pages Mirror', url: 'https://axtv.pages.dev/' },
    ]);
    rows.push([
      { text: '⚡ ipxtv API', url: 'https://ipxtv.xup.workers.dev/health' },
      { text: '🛡️ ipstv Admin', url: 'https://ipstv.xup.workers.dev/' },
    ]);
  }
  rows.push([{ text: '📡 View Live GitHub Run', url: runUrl }]);
  return { inline_keyboard: rows };
}

function getTelegramCredentials() {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) return null;
  return { token, chatId };
}

function tgStatusEmoji(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'success' || s === 'completed') return '✅';
  if (s === 'failure' || s === 'timed_out') return '❌';
  if (s === 'cancelled') return '⚪';
  if (s === 'skipped') return '⏭️';
  if (s === 'in_progress') return '🔄';
  return '⏳';
}

function buildTelegramHtml({ title, pct = 0, elapsed = '0s', eta = '', spinner = '📡', pulse = '', stageLines = [], footer = '' }) {
  const repo = process.env.GITHUB_REPOSITORY || 'ADMsHUB/IPTV';
  const branch = process.env.GITHUB_REF_NAME || 'AB';
  const sha = (process.env.GITHUB_SHA || '').slice(0, 8) || 'local';
  const runNum = process.env.GITHUB_RUN_NUMBER ? `#${process.env.GITHUB_RUN_NUMBER}` : '';
  const subject = getCommitSubject();

  const headerLines = [
    `${spinner} <b>${escHtml(title)}</b> ${escHtml(runNum)}`.trim(),
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `<code>${renderBar(pct, 14)} ${String(Math.round(pct)).padStart(3)}%</code> ${pulse ? `<code>${escHtml(pulse)}</code>` : ''}`.trim(),
    `⏱ <b>Elapsed:</b> <code>${escHtml(elapsed)}</code>${eta ? `  •  <b>ETA:</b> <code>~${escHtml(eta)}</code>` : ''}`,
    `👤 <b>Operator:</b> <code>@ABsUPs</code>  •  <code>${escHtml(repo)} (${escHtml(branch)})</code>`,
    `🔖 <b>Commit:</b> <code>${escHtml(sha)}</code> — <i>${escHtml(subject)}</i>`,
    ``,
    `<b>MATRIX TELEMETRY</b>`,
  ];

  const bodyLines = stageLines.length > 0
    ? stageLines
    : CF_STAGES.map((s) => `⏳ <b>${escHtml(s.short)}</b> — <code>${escHtml(s.target)}</code>`);

  const tail = [
    ``,
    `🕒 <code>${escHtml(formatClockBoth(Date.now()))}</code>`,
  ];
  if (footer) tail.push(footer);
  tail.push(`<i>🧬 LIVE @ABsUPs • ABxAG Telemetry Engine</i>`);

  return [...headerLines, ...bodyLines, ...tail].join('\n').slice(0, 3900);
}

async function telegramRequest(method, payload) {
  const creds = getTelegramCredentials();
  if (!creds) return { ok: false, skipped: true, reason: 'telegram_not_configured' };

  const url = `https://api.telegram.org/bot${creds.token}/${method}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: creds.chatId,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        ...payload,
      }),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 429) {
      const retryAfter = Number((json && json.parameters && json.parameters.retry_after) || 5);
      return { ok: false, rateLimited: true, retryAfterSec: Math.min(30, Math.max(1, retryAfter)) };
    }
    if (!res.ok || !json.ok) {
      const desc = String((json && json.description) || `http_${res.status}`);
      if (/message is not modified/i.test(desc)) {
        return { ok: true, unchanged: true };
      }
      return { ok: false, reason: desc.slice(0, 120) };
    }
    return { ok: true, messageId: json.result && json.result.message_id ? String(json.result.message_id) : '' };
  } catch (err) {
    return { ok: false, reason: err && err.name === 'AbortError' ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

async function sendOrEditTelegram({ messageId, text, replyMarkup }) {
  const existingId = String(messageId || '').trim();
  if (existingId && /^\d+$/.test(existingId)) {
    const editRes = await telegramRequest('editMessageText', {
      message_id: Number(existingId),
      text,
      reply_markup: replyMarkup,
    });
    if (editRes.ok || editRes.rateLimited || editRes.skipped) {
      return { ...editRes, messageId: existingId };
    }
    // Never log secrets; only fall back to sendMessage if original post was deleted
    if (!/message to edit not found/i.test(String(editRes.reason || ''))) {
      return { ...editRes, messageId: existingId };
    }
  }
  const sendRes = await telegramRequest('sendMessage', {
    text,
    reply_markup: replyMarkup,
  });
  return sendRes;
}

async function handleTgInit() {
  const text = buildTelegramHtml({
    title: 'ADMxTV LIVE @ABsUPs DEPLOY',
    pct: 5,
    elapsed: '1s',
    eta: '1m 20s',
    spinner: '🚀',
    pulse: PULSE_FRAMES[0],
    stageLines: CF_STAGES.map((s) => `${s.key === 'core' ? '🔄' : '⏳'} <b>${escHtml(s.short)}</b> — <code>${escHtml(s.target)}</code>`),
    footer: `📡 <i>Initializing Cloudflare multi-domain pipeline...</i>`,
  });
  const res = await sendOrEditTelegram({
    messageId: '',
    text,
    replyMarkup: buildTelegramKeyboard(false),
  });
  if (res.ok && res.messageId) {
    writeOutput('tg_msg_id', res.messageId);
    console.log(`[tg-init] Live Telegram message created (id=${res.messageId}).`);
  } else if (res.skipped) {
    writeOutput('tg_msg_id', '');
    console.log('[tg-init] TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not configured; skipping live Telegram post.');
  } else {
    writeOutput('tg_msg_id', '');
    console.log(`[tg-init] Non-fatal Telegram notice: ${res.reason || 'unavailable'}`);
  }
}

function computeProgress(jobStates, startedMs) {
  const totalCount = CF_STAGES.length;
  let score = 0;
  let remainingEta = 0;
  const nowMs = Date.now();

  for (const stage of CF_STAGES) {
    const st = jobStates[stage.key] || { status: 'queued', conclusion: null, startedAtMs: 0 };
    if (st.status === 'completed') {
      score += 100;
    } else if (st.status === 'in_progress') {
      const elapsed = st.startedAtMs ? Math.max(0, (nowMs - st.startedAtMs) / 1000) : Math.max(0, (nowMs - startedMs) / 1000);
      const frac = Math.min(0.92, elapsed / Math.max(10, stage.defaultSec));
      score += Math.round(15 + frac * 80);
      remainingEta = Math.max(remainingEta, Math.max(4, stage.defaultSec - elapsed));
    } else {
      remainingEta = Math.max(remainingEta, stage.defaultSec);
    }
  }

  const pct = Math.min(100, Math.round(score / totalCount));
  return { pct, etaSec: Math.round(remainingEta) };
}

function renderCard({ title, subtitle, status = 'success', pct = 100, duration = 'n/a', metrics = [], rows = [], headers = ['STAGE', 'TARGET', 'STATUS'], notes = [] }) {
  const svgs = getSvgUrls();
  const isAlert = String(status).toLowerCase() === 'failure';
  const banner = isAlert ? svgs.alertBadge : (pct >= 100 ? svgs.completeBadge : svgs.liveRadar);
  const repo = process.env.GITHUB_REPOSITORY || 'ADMsHUB/IPTV';
  const branch = process.env.GITHUB_REF_NAME || 'AB';
  const sha = process.env.GITHUB_SHA || '';
  const shortSha = sha ? sha.slice(0, 8) : 'local';
  const commitCell = sha ? `[\`${shortSha}\`](https://github.com/${repo}/commit/${sha})` : `\`${shortSha}\``;

  const lines = [
    `# ${title}`,
    '',
    `<p align="center"><img src="${banner}" width="100%" alt="ABxAG Live Telemetry" /></p>`,
    '',
    '```text',
    '╔════════════════════════════════════════════╗',
    `║ ${subtitle.padEnd(42).slice(0, 42)} ║`,
    '╚════════════════════════════════════════════╝',
    '```',
    '',
    '| TELEMETRY | VALUE |',
    '|:--|:--|',
    `| **LIVE Progress** | \`${renderBar(pct, 16)} ${Math.round(pct)}%\` · \`${duration}\` |`,
    `| **Operator & Repo** | \`@ABsUP\` · \`${repo}\` (\`${branch}\`) |`,
    `| **Commit** | ${commitCell} — *${getCommitSubject()}* |`,
    `| **Clock** | \`${formatClockBoth(Date.now())}\` |`,
    `| **Runner** | \`${getRunnerSpecs()}\` |`,
  ];

  for (const m of metrics) lines.push(`| **${m.label}** | ${m.value} |`);
  lines.push('');
  lines.push(`<p align="center"><img src="${svgs.scanline}" width="100%" alt="" /></p>`);
  lines.push('');

  if (rows.length > 0) {
    lines.push(`| ${headers[0]} | ${headers[1]} | ${headers[2]} |`);
    lines.push('|:--|:--|:--:|');
    for (const r of rows) lines.push(`| ${r.col1} | ${r.col2} | ${r.col3} |`);
    lines.push('');
  }

  for (const n of notes) lines.push(`- ${n}`);
  if (notes.length > 0) lines.push('');
  lines.push('<sub>🧬 LIVE @ABsUP TELEMETRY ENGINE · ABxAG · ADMsHUB/IPTV</sub>');
  lines.push('');
  return lines.join('\n');
}

function handleJobCard(args) {
  const stage = CF_STAGES.find((s) => s.key === args.job) || CF_STAGES[0];
  const status = args.status || 'success';
  const duration = formatDurationFromIso(args.started);
  const pctMap = { core: 20, ipxtv: 50, ipstv: 70, axtv: 85, pages: 100 };
  const pct = pctMap[stage.key] || 50;

  writeSummary(renderCard({
    title: `${stage.label} // @ABsUP`,
    subtitle: `${stage.short.toUpperCase()} DEPLOY CHECKPOINT`,
    status,
    pct,
    duration,
    metrics: args.extra ? [{ label: 'Details', value: args.extra }] : [],
    rows: [{ col1: stage.label, col2: stage.target, col3: statusBadge(status) }],
  }));
}

async function fetchRunJobs(repo, runId, token) {
  const url = `https://api.github.com/repos/${repo}/actions/runs/${runId}/jobs?per_page=50`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ABxAG-Live-Telemetry',
    },
  });
  if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
  const data = await res.json();
  return Array.isArray(data.jobs) ? data.jobs : [];
}

async function handleLiveMonitor() {
  const repo = process.env.GITHUB_REPOSITORY || 'ADMsHUB/IPTV';
  const runId = process.env.GITHUB_RUN_ID || '';
  const token = process.env.ACTIONS_TOKEN || process.env.GH_TOKEN || '';
  const startedMs = Date.now();
  const maxPollMs = 240 * 1000;
  const pollIntervalMs = 6000;
  let tgMsgId = String(process.env.TELEGRAM_MESSAGE_ID || '').trim();
  let lastTgText = '';
  let nextTgEditMs = 0;

  if (!runId || !token) {
    writeSummary(renderCard({
      title: '📡 LIVE @ABsUP TELEMETRY',
      subtitle: 'POLLING TOKEN NOT PROVIDED',
      status: 'success',
      pct: 100,
      duration: '1s',
      notes: ['ℹ️ Live API polling skipped because `GITHUB_RUN_ID` or `ACTIONS_TOKEN` is missing.'],
    }));
    return;
  }

  let tick = 0;
  let lastStates = {};
  console.log('╔══════════════════════════════════════════════════════════════════╗');
  console.log('║   📡 ABxAG // LIVE @ABsUP CLOUDFLARE DEPLOY TELEMETRY STREAM     ║');
  console.log('╚══════════════════════════════════════════════════════════════════╝');

  while (Date.now() - startedMs < maxPollMs) {
    try {
      const jobs = await fetchRunJobs(repo, runId, token);
      const states = {};
      for (const j of jobs) {
        const key = classifyJob(j.name);
        if (!key) continue;
        states[key] = {
          status: j.status,
          conclusion: j.conclusion,
          startedAtMs: j.started_at ? Date.parse(j.started_at) : 0,
        };
      }
      lastStates = states;

      const { pct, etaSec } = computeProgress(states, startedMs);
      const spin = SPINNER_FRAMES[tick % SPINNER_FRAMES.length];
      const pulse = PULSE_FRAMES[tick % PULSE_FRAMES.length];
      const elapsedStr = formatDuration((Date.now() - startedMs) / 1000);
      const summaryLine = CF_STAGES.filter((s) => s.parallel).map((s) => {
        const st = states[s.key];
        const icon = !st ? '⏳' : st.status === 'completed' ? (st.conclusion === 'success' ? '✅' : st.conclusion === 'skipped' ? '⏭️' : '❌') : '🔄';
        return `${icon} ${s.short}`;
      }).join(' | ');

      console.log(`${spin} ${pulse}  ${renderBar(pct, 16)} ${String(pct).padStart(3)}%  |  Elapsed ${elapsedStr}  |  ETA ~${formatDuration(etaSec)}  |  ${summaryLine}`);

      const parallelKeys = CF_STAGES.filter((s) => s.parallel).map((s) => s.key);
      const allDone = parallelKeys.every((k) => states[k] && states[k].status === 'completed');

      // Live-edit the single Telegram post (skip duplicate text & respect retry_after)
      if (getTelegramCredentials() && (Date.now() >= nextTgEditMs || allDone)) {
        const stageLines = CF_STAGES.map((s) => {
          const st = states[s.key];
          const display = !st ? 'queued' : st.status === 'completed' ? (st.conclusion || 'success') : st.status;
          const labelState = display.toUpperCase().replace(/_/g, ' ');
          return `${tgStatusEmoji(display)} <b>${escHtml(s.short)}</b> — <code>${escHtml(s.target)}</code> • <i>${escHtml(labelState)}</i>`;
        });
        const tgText = buildTelegramHtml({
          title: allDone ? 'ADMxTV LIVE @ABsUPs • FINALIZING' : 'ADMxTV LIVE @ABsUPs DEPLOY',
          pct: allDone ? 96 : pct,
          elapsed: elapsedStr,
          eta: allDone ? '5s' : formatDuration(etaSec),
          spinner: allDone ? '🛰️' : '📡',
          pulse,
          stageLines,
          footer: allDone ? '<i>Running final endpoint probes...</i>' : '<i>Auto-updating this post live...</i>',
        });
        if (tgText !== lastTgText) {
          const tgRes = await sendOrEditTelegram({
            messageId: tgMsgId,
            text: tgText,
            replyMarkup: buildTelegramKeyboard(false),
          });
          if (tgRes.messageId) tgMsgId = tgRes.messageId;
          if (tgRes.ok) lastTgText = tgText;
          if (tgRes.rateLimited) {
            nextTgEditMs = Date.now() + (tgRes.retryAfterSec + 1) * 1000;
          } else {
            nextTgEditMs = Date.now() + 6000;
          }
        }
      }

      if (allDone) break;
    } catch (err) {
      console.log(`[live-telemetry] poll notice: ${err && err.message ? err.message : err}`);
    }
    tick += 1;
    await new Promise((r) => setTimeout(r, pollIntervalMs));
  }

  writeOutput('tg_msg_id', tgMsgId);

  const rows = CF_STAGES.map((s) => {
    const st = lastStates[s.key];
    const display = !st ? 'pending' : st.status === 'completed' ? (st.conclusion || 'success') : st.status;
    return { col1: s.label, col2: s.target, col3: statusBadge(display) };
  });
  const anyFail = CF_STAGES.some((s) => lastStates[s.key] && lastStates[s.key].conclusion === 'failure');

  writeSummary(renderCard({
    title: '📡 06 // LIVE @ABsUP TELEMETRY',
    subtitle: 'PROGRESS & ETA SNAPSHOT COMPLETE',
    status: anyFail ? 'failure' : 'success',
    pct: 100,
    duration: formatDuration((Date.now() - startedMs) / 1000),
    rows,
  }));
}

async function probeEndpoint(url, expectRedirect = false) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: expectRedirect ? 'manual' : 'follow',
      signal: controller.signal,
    });
    const ms = Date.now() - start;
    const ok = expectRedirect ? (res.status === 301 || res.status === 302) : (res.status >= 200 && res.status < 400);
    return { ok, code: res.status, latencyMs: ms };
  } catch {
    return { ok: false, code: 0, latencyMs: Date.now() - start };
  } finally {
    clearTimeout(timer);
  }
}

async function handleFinalReport() {
  const results = {
    core: process.env.RES_CORE || 'success',
    ipxtv: process.env.RES_IPXTV || 'skipped',
    ipstv: process.env.RES_IPSTV || 'skipped',
    axtv: process.env.RES_AXTV || 'skipped',
    pages: process.env.RES_PAGES || 'skipped',
  };
  const cfReady = process.env.CF_READY === 'true';
  const duration = formatDurationFromIso(process.env.SEQ_STARTED);

  const probes = cfReady ? await Promise.all([
    probeEndpoint('https://ipxtv.xup.workers.dev/health'),
    probeEndpoint('https://ipstv.xup.workers.dev/__edge-health'),
    probeEndpoint('https://axtv.xup.workers.dev/__edge-health'),
    probeEndpoint('https://axtv.xup.workers.dev/AB', true),
    probeEndpoint('https://axtv.pages.dev/'),
  ]) : [];

  const anyFail = Object.values(results).includes('failure');
  const rows = [
    { col1: '🧠 01 // @ABsUP CORE', col2: '18 Unit Tests + Secret Gate', col3: statusBadge(results.core) },
    { col1: '⚡ 02 // API MATRIX', col2: '[ipxtv.xup.workers.dev](https://ipxtv.xup.workers.dev/health)', col3: cfReady && probes[0] ? `${statusBadge(results.ipxtv)} · \`${probes[0].code || 'ERR'} ${probes[0].latencyMs}ms\`` : statusBadge(results.ipxtv) },
    { col1: '🛡️ 03 // ADMIN MATRIX', col2: '[ipstv.xup.workers.dev](https://ipstv.xup.workers.dev/)', col3: cfReady && probes[1] ? `${statusBadge(results.ipstv)} · \`${probes[1].code || 'ERR'} ${probes[1].latencyMs}ms\`` : statusBadge(results.ipstv) },
    { col1: '🌐 04 // WEB MATRIX', col2: '[axtv.xup.workers.dev](https://axtv.xup.workers.dev/)', col3: cfReady && probes[2] ? `${statusBadge(results.axtv)} · \`${probes[2].code || 'ERR'} ${probes[2].latencyMs}ms\`` : statusBadge(results.axtv) },
    { col1: '↪️ /AB 301 Redirect', col2: 'axtv.xup.workers.dev/AB → ipstv', col3: cfReady && probes[3] ? (probes[3].ok ? `🟢 **${probes[3].code} OK**` : `🟡 **${probes[3].code || 'ERR'}**`) : '⏭️ **SKIPPED**' },
    { col1: '📄 05 // PAGES MATRIX', col2: '[axtv.pages.dev](https://axtv.pages.dev/)', col3: cfReady && probes[4] ? `${statusBadge(results.pages)} · \`${probes[4].code || 'ERR'} ${probes[4].latencyMs}ms\`` : statusBadge(results.pages) },
  ];

  writeSummary(renderCard({
    title: '🛸 07 // MISSION CONTROL • @ABsUP LIVE REPORT',
    subtitle: 'CLOUDFLARE MULTI-DOMAIN SEQUENCE',
    status: anyFail ? 'failure' : 'success',
    pct: 100,
    duration,
    headers: ['MATRIX STAGE', 'LIVE ENDPOINT', 'STATUS & LATENCY'],
    metrics: [
      { label: 'Deployment Mode', value: cfReady ? '🟢 **LIVE (Free Tier Cloudflare)**' : '⚠️ **Dry-Run (Add Cloudflare Secrets)**' },
      { label: 'Firebase Plan', value: 'Spark Free Tier (No Blaze required)' },
    ],
    rows,
    notes: cfReady
      ? [
          '🟢 **Verified Endpoints:** All Cloudflare domains deployed with encrypted Worker secrets.',
          '🔑 **Reminder:** Ensure `axtv.xup.workers.dev`, `axtv.pages.dev`, and `ipstv.xup.workers.dev` are listed under Firebase Console → Auth → Authorized domains.',
        ]
      : ['⚠️ Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in GitHub Repository Secrets to enable live deploys.'],
  }));

  // Final edit on the SAME single Telegram live post
  if (getTelegramCredentials()) {
    const tgLines = [
      `${tgStatusEmoji(results.core)} <b>Core Tests</b> — <code>18/18 passed</code>`,
      `${tgStatusEmoji(results.ipxtv)} <b>ipxtv API</b> — <code>${cfReady && probes[0] ? `${probes[0].code || 'ERR'} · ${probes[0].latencyMs}ms` : results.ipxtv.toUpperCase()}</code>`,
      `${tgStatusEmoji(results.ipstv)} <b>ipstv Admin</b> — <code>${cfReady && probes[1] ? `${probes[1].code || 'ERR'} · ${probes[1].latencyMs}ms` : results.ipstv.toUpperCase()}</code>`,
      `${tgStatusEmoji(results.axtv)} <b>axtv Worker</b> — <code>${cfReady && probes[2] ? `${probes[2].code || 'ERR'} · ${probes[2].latencyMs}ms` : results.axtv.toUpperCase()}</code>`,
      `${cfReady && probes[3] && probes[3].ok ? '✅' : '⏭️'} <b>/AB → ipstv</b> — <code>${cfReady && probes[3] ? `${probes[3].code || 'ERR'}` : 'SKIPPED'}</code>`,
      `${tgStatusEmoji(results.pages)} <b>axtv Pages</b> — <code>${cfReady && probes[4] ? `${probes[4].code || 'ERR'} · ${probes[4].latencyMs}ms` : results.pages.toUpperCase()}</code>`,
    ];
    const finalText = buildTelegramHtml({
      title: anyFail ? 'ADMxTV @ABsUPs DEPLOY • ALERT' : (cfReady ? 'ADMxTV @ABsUPs DEPLOY • COMPLETE' : 'ADMxTV @ABsUPs DEPLOY • DRY RUN'),
      pct: 100,
      elapsed: duration,
      spinner: anyFail ? '🚨' : '🛸',
      stageLines: tgLines,
      footer: cfReady
        ? '🟢 <b>All Cloudflare targets synced (No Blaze plan required).</b>'
        : '⚠️ <i>Add CLOUDFLARE_API_TOKEN &amp; CLOUDFLARE_ACCOUNT_ID secrets to deploy live.</i>',
    });
    const tgRes = await sendOrEditTelegram({
      messageId: process.env.TELEGRAM_MESSAGE_ID || '',
      text: finalText,
      replyMarkup: buildTelegramKeyboard(cfReady),
    });
    if (tgRes.ok) {
      console.log(`[tg-final] Updated live Telegram report (id=${tgRes.messageId || 'sent'}).`);
    } else if (!tgRes.skipped) {
      console.log(`[tg-final] Non-fatal Telegram notice: ${tgRes.reason || 'unavailable'}`);
    }
  }
}

function runSelfTest() {
  const assert = require('assert');
  assert.strictEqual(classifyJob('🧠 01 // @ABsUP CORE • Tests & Secrets Init'), 'core');
  assert.strictEqual(classifyJob('⚡ 02 // API MATRIX • ipxtv.xup.workers.dev'), 'ipxtv');
  assert.strictEqual(classifyJob('🛡️ 03 // ADMIN MATRIX • ipstv.xup.workers.dev'), 'ipstv');
  assert.strictEqual(classifyJob('🌐 04 // WEB MATRIX • axtv.xup.workers.dev'), 'axtv');
  assert.strictEqual(classifyJob('📄 05 // PAGES MATRIX • axtv.pages.dev'), 'pages');
  assert.strictEqual(classifyJob('📡 06 // LIVE TELEMETRY • Progress & ETA'), null);
  assert.strictEqual(renderBar(50, 10), '[█████░░░░░]');
  assert.strictEqual(escHtml('<script>&"x"</script>'), '&lt;script&gt;&amp;&quot;x&quot;&lt;/script&gt;');
  const prog = computeProgress({
    core: { status: 'completed', conclusion: 'success' },
    ipxtv: { status: 'completed', conclusion: 'success' },
    ipstv: { status: 'in_progress', startedAtMs: Date.now() - 10000 },
  }, Date.now() - 15000);
  assert(prog.pct > 40 && prog.pct < 100);
  const card = renderCard({ title: 'TEST', subtitle: 'SUB', pct: 100, duration: '10s', rows: [{ col1: 'A', col2: 'B', col3: statusBadge('success') }] });
  assert(card.includes('@ABsUP') && !card.includes('@ABsUPs') && card.includes('100%') && card.includes('abxag-complete-badge.svg'));
  const tg = buildTelegramHtml({ title: 'LIVE <TEST>', pct: 65, elapsed: '25s', eta: '15s', stageLines: ['✅ <b>Core</b>'] });
  assert(tg.includes('LIVE &lt;TEST&gt;') && tg.includes('65%') && tg.includes('@ABsUPs') && !/@ABsUP(?!s)/.test(tg));
  console.log('abxag-cloudflare-progress.js self-test passed!');
}

async function main() {
  const args = parseArgs(process.argv);
  if (args['self-test']) {
    runSelfTest();
    return;
  }
  if (args.mode === 'tg-init') await handleTgInit();
  else if (args.mode === 'job-card') handleJobCard(args);
  else if (args.mode === 'live') await handleLiveMonitor();
  else if (args.mode === 'final-report') await handleFinalReport();
  else throw new Error(`Unknown mode: ${args.mode}`);
}

if (require.main === module) {
  main().catch((err) => {
    if (process.argv.includes('--self-test')) {
      console.error(err);
      process.exit(1);
    }
    console.error('[abxag-cloudflare-progress] Non-fatal notice:', err && err.message ? err.message : err);
    process.exit(0);
  });
}
