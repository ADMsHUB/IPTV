'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DEFAULT_OUT_FILE = path.join(PUBLIC_DIR, 'data', 'roadmap.json');
const ANDROID_OUT_FILE = path.join(ROOT_DIR, 'app', 'src', 'main', 'assets', 'web', 'data', 'roadmap.json');
const STATUS_FILE = path.join(PUBLIC_DIR, 'data', 'status.json');
const CHANGE_LOGS_FILE = path.join(PUBLIC_DIR, 'data', 'change-logs.json');

const REPO_OWNER = 'ADMsHUB';
const REPO_NAME = 'IPTV';
const MAX_GIT_SCAN = 160;
const MAX_RECENT_UPDATES = 50;

const AUTO_SYNC_PREFIXES = [
  'chore(roadmap):',
  'chore(status):',
  'chore(stream-status):',
  'chore(ai-knowledge):',
  'chore(logs):',
  'chore(telemetry):',
  'chore(contributors):',
  'chore(data):',
  'chore: update repository authors',
];

const DEFAULT_MILESTONES = [
  {
    id: 'streaming-engine',
    version: 'v1.0.0',
    title: 'Multi-Format Streaming Engine & Ad-Free UI',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-play',
    platforms: ['Web', 'Android', 'Desktop', 'iOS'],
    desc: 'Adaptive HLS.js, FLV.js, DASH, and MP4 playback with Picture-in-Picture, Sleep Timer, and Parental PIN lock.',
  },
  {
    id: 'smart-resume',
    version: 'v1.0.5',
    title: 'Smart Resume & Channel History',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-history',
    platforms: ['Web', 'Android', 'Desktop', 'iOS'],
    desc: 'Resume playback instantly from recent channels with persistent session continuity across launches.',
  },
  {
    id: 'cloud-favorites',
    version: 'v1.1.0',
    title: 'Google Cloud Favorites Sync & Security Rules',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-cloud',
    platforms: ['Web', 'Android', 'Desktop', 'iOS'],
    desc: 'Zero-trust Firestore favorites synchronization powered by Google Sign-In and Android Credential Manager.',
  },
  {
    id: 'tv-dpad',
    version: 'v1.1.01',
    title: 'TV D-Pad & Keyboard Navigation',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-gamepad',
    platforms: ['Web', 'Android', 'Smart TV'],
    desc: 'Remote directional navigation, numeric channel zapping shortcuts, and responsive focus cues for big screens.',
  },
  {
    id: 'portal-pwa',
    version: 'v1.1.02',
    title: 'Multi-Route Portal, Zero-Install Web PWA & In-Logo Preview',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-window-maximize',
    platforms: ['Web', 'Desktop'],
    desc: 'Installable PWA web player with unified portal navigation and compact hover live preview inside channel logos.',
  },
  {
    id: 'apps-status',
    version: 'v1.1.02',
    title: 'Six-Platform Distribution Hub & Live Status Monitor',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-wave-square',
    platforms: ['Android', 'Desktop', 'iOS', 'Web'],
    desc: 'Automated GitHub Releases hub for all six platforms alongside 90-check uptime tracking and live browser probes.',
  },
  {
    id: 'xmltv-epg',
    version: 'v1.1.5',
    title: 'Interactive XMLTV EPG Timeline & 5-Min Reminders',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-calendar-alt',
    platforms: ['Web', 'Android', 'Smart TV'],
    desc: 'Parses playlist url-tvg, public EPG feeds, and custom links with live show progress and 5-minute pre-show alerts.',
  },
  {
    id: 'unified-account-v2',
    version: 'v1.1.69',
    title: 'Unified Account Identity v2.0 & Migration Center',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-user-shield',
    platforms: ['Web', 'Android', 'TG'],
    desc: 'Permanent UID across Email, Google, and Telegram with 8-char random usernames, 72h wait, conflict merge popup, and /WEB/account & /TG/account routing.',
  },
  {
    id: 'auto-roadmap',
    version: 'v1.1.70',
    title: 'Automated Push-Synced RoadMap Pipeline',
    status: 'shipped',
    statusLabel: 'Shipped',
    progress: 100,
    icon: 'fa-code-branch',
    platforms: ['Web', 'Android'],
    desc: 'Every code push automatically refreshes RoadMap telemetry and publishes live updates across Web and Android assets.',
  },
  {
    id: 'continue-watching-sync',
    version: 'v1.2.0',
    title: 'Cross-Device Continue Watching Sync',
    status: 'progress',
    statusLabel: 'In Progress',
    progress: 65,
    icon: 'fa-sync-alt',
    platforms: ['Web', 'Android', 'Desktop', 'iOS'],
    desc: 'Synchronize playback positions and recent stream state across phone, desktop, and browser sessions via Firestore.',
  },
  {
    id: 'leanback-tv',
    version: 'v1.2.2',
    title: 'Android TV & Google TV Leanback Interface',
    status: 'progress',
    statusLabel: 'In Progress',
    progress: 55,
    icon: 'fa-tv',
    platforms: ['Android', 'Smart TV'],
    desc: 'Dedicated 10-foot Leanback home channels, remote quick-guide overlays, and smoother living-room TV ergonomics.',
  },
  {
    id: 'ai-discovery',
    version: 'v1.2.5',
    title: 'AI-Powered Discovery & Schedule Intelligence',
    status: 'progress',
    statusLabel: 'In Progress',
    progress: 50,
    icon: 'fa-wand-magic-sparkles',
    platforms: ['Web', 'Android', 'Desktop', 'iOS'],
    desc: 'Smart channel recommendations, natural-language program lookup, and curated live sports & event surfacing.',
  },
  {
    id: 'multiview-wall',
    version: 'v1.3.0',
    title: 'Smart Multi-View Picture Wall',
    status: 'planned',
    statusLabel: 'Planned',
    progress: 20,
    icon: 'fa-table-cells-large',
    platforms: ['Web', 'Desktop', 'Smart TV'],
    desc: 'Monitor up to four live channels simultaneously in a customizable split-screen grid with quick audio focus.',
  },
  {
    id: 'wireless-cast',
    version: 'v1.3.2',
    title: 'Wireless Hardware Cast (Chromecast & AirPlay)',
    status: 'planned',
    statusLabel: 'Planned',
    progress: 15,
    icon: 'fa-tower-broadcast',
    platforms: ['Web', 'Android', 'iOS', 'Smart TV'],
    desc: 'One-tap wireless playback handoff to living-room TVs and streaming dongles from mobile or browser.',
  },
];

function safeReadJson(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (_) {}
  return fallback;
}

function isAutoSyncCommit(message) {
  const lower = String(message || '').trim().toLowerCase();
  if (!lower) return true;
  if (lower.includes('[skip roadmap]')) return true;
  return AUTO_SYNC_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function isMetadataOnlyCommit(filePaths) {
  if (!Array.isArray(filePaths) || filePaths.length === 0) return false;
  return filePaths.every((p) => {
    const clean = String(p || '').trim().toLowerCase();
    return (
      clean === 'authors.md' ||
      /^(public|app\/src\/main\/assets\/web)\/data\/(status|stream-status|ai-knowledge|change-logs|roadmap)\.json$/.test(clean)
    );
  });
}

function detectCategory(message) {
  const msg = String(message || '').trim();
  const lower = msg.toLowerCase();
  const convMatch = lower.match(/^([a-z]+)(\([^)]*\))?!?:\s*/);
  const prefix = convMatch ? convMatch[1] : '';

  if (prefix === 'feat' || /\b(add|added|launch|introduce|new feature)\b/.test(lower)) {
    if (/\b(security|auth|token|rules|encryption|verify|zero-trust)\b/.test(lower)) return 'security';
    return 'feat';
  }
  if (prefix === 'fix' || prefix === 'hotfix' || /\b(fix|fixed|bug|repair|resolve|patch|blank|crash)\b/.test(lower)) {
    return 'fix';
  }
  if (prefix === 'security' || prefix === 'sec' || /\b(security|harden|vuln|xss|csrf|firestore\.rules|secret)\b/.test(lower)) {
    return 'security';
  }
  if (prefix === 'style' || prefix === 'ui' || /\b(ui|ux|design|layout|theme|css|animation|polish|redesign)\b/.test(lower)) {
    return 'ui';
  }
  if (prefix === 'perf' || /\b(perf|optimiz|speed|cache|latency|bundle)\b/.test(lower)) {
    return 'perf';
  }
  if (prefix === 'refactor' || /\b(refactor|cleanup|clean up|restructure|modular)\b/.test(lower)) {
    return 'refactor';
  }
  if (prefix === 'docs' || /\b(docs|readme|prd|documentation)\b/.test(lower)) {
    return 'docs';
  }
  if (prefix === 'ci' || prefix === 'build' || /\b(workflow|github actions|deploy|build|release)\b/.test(lower)) {
    return 'ci';
  }
  return 'chore';
}

function detectPlatforms(filePaths, message) {
  const tags = new Set();
  const lowerMsg = String(message || '').toLowerCase();
  const joined = (filePaths || []).map((p) => String(p || '').toLowerCase()).join('\n');

  if (/(^|\/)public\/tg\/|\/tg\//.test(joined) || /\b\/?tg\b|telegram/.test(lowerMsg)) tags.add('TG');
  if (/(^|\/)public\/web\/|\/web\/|home-dashboard|portal\./.test(joined) || /\b\/?web\b|pwa/.test(lowerMsg)) tags.add('Web');
  if (/account\.(html|css|js)|accountroutes|migrationengine|auth\.html/.test(joined) || /\baccount\b|uid|username|provider|merge/.test(lowerMsg)) tags.add('Account');
  if (/app\/src\/main\/java\/|\.kt$|\.gradle|android/.test(joined) || /\bandroid\b|apk|leanback/.test(lowerMsg)) tags.add('Android');
  if (/workers\//.test(joined) || /\bworker\b|cloudflare|axtv|ipxtv|ipstv/.test(lowerMsg)) tags.add('Worker');
  if (/roadmap\//.test(joined) || /roadmap/.test(lowerMsg)) tags.add('RoadMap');
  if (/status\/|interactive-map|stream-status/.test(joined) || /\bstatus\b|monitor/.test(lowerMsg)) tags.add('Status');
  if (/\.github\/|workflows\//.test(joined) || /\bci\b|workflow|actions/.test(lowerMsg)) tags.add('CI');
  if (/firestore\.rules|security/.test(joined) || /\bsecurity\b|rules/.test(lowerMsg)) tags.add('Security');

  if (tags.size === 0) tags.add('Core');
  return Array.from(tags).slice(0, 4);
}

function sanitizeCommitUrl(sha) {
  const clean = String(sha || '').trim();
  if (!/^[a-f0-9]{7,40}$/i.test(clean)) return '';
  return `https://github.com/${REPO_OWNER}/${REPO_NAME}/commit/${clean}`;
}

function cleanSubject(subject) {
  return String(subject || '').replace(/\s+/g, ' ').trim().slice(0, 180);
}

function collectCurrentBranch() {
  if (process.env.GITHUB_REF_NAME) return String(process.env.GITHUB_REF_NAME).trim();
  try {
    const out = execFileSync('git', ['branch', '--show-current'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (out) return out;
  } catch (_) {}
  const changeLogs = safeReadJson(CHANGE_LOGS_FILE, null);
  if (changeLogs && typeof changeLogs.branch === 'string' && changeLogs.branch.trim()) {
    return changeLogs.branch.trim();
  }
  return 'AB';
}

function collectLatestTag() {
  try {
    const tag = execFileSync('git', ['describe', '--tags', '--abbrev=0'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (tag) return tag;
  } catch (_) {}
  const status = safeReadJson(STATUS_FILE, null);
  if (status && status.github && status.github.latestTag) {
    return String(status.github.latestTag).trim();
  }
  return 'v1.1.06';
}

function collectCommitsFromGit() {
  try {
    const logOut = execFileSync(
      'git',
      [
        'log',
        '-n',
        String(MAX_GIT_SCAN),
        '--no-merges',
        '--numstat',
        '--format=__COMMIT__%x1f%H%x1f%an%x1f%cI%x1f%s',
      ],
      {
        cwd: ROOT_DIR,
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'ignore'],
      }
    );
    const commits = [];
    const blocks = logOut.split('__COMMIT__\x1f').slice(1);
    for (const block of blocks) {
      const lines = block.split('\n');
      const meta = (lines[0] || '').split('\x1f');
      const sha = (meta[0] || '').trim();
      const author = (meta[1] || 'ABsUP').trim();
      const date = (meta[2] || '').trim();
      const message = cleanSubject(meta[3] || '');
      if (!/^[a-f0-9]{7,40}$/i.test(sha)) continue;

      const filePaths = [];
      let additions = 0;
      let deletions = 0;
      for (let i = 1; i < lines.length; i += 1) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = line.split('\t');
        if (parts.length < 3) continue;
        additions += parts[0] === '-' ? 0 : (Number(parts[0]) || 0);
        deletions += parts[1] === '-' ? 0 : (Number(parts[1]) || 0);
        filePaths.push(parts.slice(2).join('\t').trim());
      }

      commits.push({
        sha,
        shortSha: sha.slice(0, 7),
        author: author.slice(0, 60),
        date,
        message,
        filesCount: filePaths.length,
        additions,
        deletions,
        filePaths,
      });
    }
    return commits;
  } catch (_) {
    return [];
  }
}

function collectCommitsFromChangeLogs() {
  const data = safeReadJson(CHANGE_LOGS_FILE, null);
  if (!data || !Array.isArray(data.commits)) return [];
  return data.commits
    .filter((c) => c && typeof c.sha === 'string' && /^[a-f0-9]{7,40}$/i.test(c.sha))
    .map((c) => ({
      sha: c.sha.trim(),
      shortSha: c.sha.trim().slice(0, 7),
      author: String(c.author || 'ABsUP').trim().slice(0, 60),
      date: String(c.date || '').trim(),
      message: cleanSubject(c.message || ''),
      filesCount: Number(c.filesCount) || (Array.isArray(c.files) ? c.files.length : 0),
      additions: Number(c.totalAdditions) || 0,
      deletions: Number(c.totalDeletions) || 0,
      filePaths: Array.isArray(c.files) ? c.files.map((f) => String(f && f.path ? f.path : '')) : [],
    }));
}

function mergeMilestones(existingMilestones) {
  const byId = new Map();
  for (const m of DEFAULT_MILESTONES) {
    byId.set(m.id, { ...m });
  }
  if (Array.isArray(existingMilestones)) {
    for (const m of existingMilestones) {
      if (!m || typeof m.id !== 'string' || !m.id.trim()) continue;
      if (!byId.has(m.id)) {
        byId.set(m.id, {
          id: m.id.trim(),
          version: String(m.version || 'v1.x'),
          title: String(m.title || 'Milestone'),
          status: ['shipped', 'progress', 'planned'].includes(m.status) ? m.status : 'planned',
          statusLabel: String(m.statusLabel || 'Planned'),
          progress: Math.max(0, Math.min(100, Number(m.progress) || 0)),
          icon: String(m.icon || 'fa-star'),
          platforms: Array.isArray(m.platforms) ? m.platforms.map(String) : ['Web'],
          desc: String(m.desc || ''),
        });
      }
    }
  }
  return Array.from(byId.values());
}

function buildUpdateEntry(raw) {
  const filePaths = Array.isArray(raw.filePaths) ? raw.filePaths : [];
  const platforms = filePaths.length > 0
    ? detectPlatforms(filePaths, raw.message)
    : (Array.isArray(raw.platforms) && raw.platforms.length > 0 ? raw.platforms.slice(0, 4).map(String) : detectPlatforms([], raw.message));
  return {
    sha: raw.sha,
    shortSha: raw.shortSha || raw.sha.slice(0, 7),
    author: raw.author || 'ABsUP',
    date: raw.date || '',
    message: cleanSubject(raw.message),
    category: detectCategory(raw.message),
    platforms,
    url: sanitizeCommitUrl(raw.sha),
    filesCount: Number(raw.filesCount) || filePaths.length,
    additions: Number(raw.additions) || 0,
    deletions: Number(raw.deletions) || 0,
  };
}

function buildRoadmapData(existing, source) {
  const rawGitCommits = source === 'git' ? collectCommitsFromGit() : [];
  const rawCommits = rawGitCommits.length > 0 ? rawGitCommits : collectCommitsFromChangeLogs();
  const dataSource = rawGitCommits.length > 0 ? 'git' : (rawCommits.length > 0 ? 'change-logs' : 'seed');

  const seen = new Set();
  const recentUpdates = [];
  let skippedAutoSync = 0;

  // Include new commits first, then merge any previously saved updates without duplicating
  const combined = [...rawCommits];
  if (existing && Array.isArray(existing.recentUpdates)) {
    for (const prev of existing.recentUpdates) {
      if (prev && typeof prev.sha === 'string' && /^[a-f0-9]{7,40}$/i.test(prev.sha)) {
        combined.push({
          sha: prev.sha,
          shortSha: prev.shortSha || prev.sha.slice(0, 7),
          author: prev.author || 'ABsUP',
          date: prev.date || '',
          message: prev.message || '',
          platforms: Array.isArray(prev.platforms) ? prev.platforms : [],
          filesCount: prev.filesCount || 0,
          additions: prev.additions || 0,
          deletions: prev.deletions || 0,
          filePaths: [],
        });
      }
    }
  }

  for (const raw of combined) {
    const sha = String(raw.sha || '').trim().toLowerCase();
    if (!sha || seen.has(sha)) continue;
    seen.add(sha);
    if (isAutoSyncCommit(raw.message) || isMetadataOnlyCommit(raw.filePaths)) {
      skippedAutoSync += 1;
      continue;
    }
    recentUpdates.push(buildUpdateEntry({ ...raw, sha }));
  }

  recentUpdates.sort((a, b) => {
    const ta = Date.parse(a.date || '') || 0;
    const tb = Date.parse(b.date || '') || 0;
    return tb - ta;
  });

  const trimmedUpdates = recentUpdates.slice(0, MAX_RECENT_UPDATES);
  const milestones = mergeMilestones(existing && existing.milestones);

  const byCategory = {};
  for (const item of trimmedUpdates) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
  }

  const shipped = milestones.filter((m) => m.status === 'shipped').length;
  const inProgress = milestones.filter((m) => m.status === 'progress').length;
  const planned = milestones.filter((m) => m.status === 'planned').length;
  const avgProgress = milestones.length
    ? Math.round(milestones.reduce((acc, m) => acc + (Number(m.progress) || 0), 0) / milestones.length)
    : 0;

  const latestVersion = collectLatestTag();
  const branch = collectCurrentBranch();
  const latestCommit = trimmedUpdates.length > 0 ? {
    sha: trimmedUpdates[0].sha,
    shortSha: trimmedUpdates[0].shortSha,
    date: trimmedUpdates[0].date,
    message: trimmedUpdates[0].message,
    author: trimmedUpdates[0].author,
    url: trimmedUpdates[0].url,
  } : null;

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    repo: `${REPO_OWNER}/${REPO_NAME}`,
    branch,
    source: dataSource,
    syncedBy: '@ABsUP',
    latestVersion,
    latestCommit,
    stats: {
      totalMilestones: milestones.length,
      shipped,
      inProgress,
      planned,
      avgProgress,
      totalUpdates: trimmedUpdates.length,
      totalTrackedCommits: recentUpdates.length,
      skippedAutoSync,
      byCategory,
    },
    milestones,
    recentUpdates: trimmedUpdates,
  };
}

function runSelfTest() {
  const sample = buildRoadmapData(null, 'fallback');
  if (!Array.isArray(sample.milestones) || sample.milestones.length < 10) {
    throw new Error('Self-test failed: expected at least 10 milestones');
  }
  if (detectCategory('feat(account): add merge flow') !== 'feat') {
    throw new Error('Self-test failed: feat category mismatch');
  }
  if (detectCategory('fix(sw): avoid redirect blank screen') !== 'fix') {
    throw new Error('Self-test failed: fix category mismatch');
  }
  if (!isAutoSyncCommit('chore(roadmap): auto-update pushed commits')) {
    throw new Error('Self-test failed: auto-sync filter mismatch');
  }
  if (sanitizeCommitUrl('not-a-sha') !== '') {
    throw new Error('Self-test failed: invalid SHA URL was not rejected');
  }
  console.log(`roadmap self-test passed (${sample.milestones.length} milestones, ${sample.recentUpdates.length} updates)`);
}

function main() {
  if (process.argv.includes('--self-test')) {
    runSelfTest();
    return;
  }

  const existing = safeReadJson(DEFAULT_OUT_FILE, null);
  const payload = buildRoadmapData(existing, 'git');
  const serialized = `${JSON.stringify(payload, null, 2)}\n`;

  for (const outPath of [DEFAULT_OUT_FILE, ANDROID_OUT_FILE]) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, serialized, 'utf8');
  }

  console.log(
    `Updated roadmap.json (${payload.source}): ${payload.stats.totalMilestones} milestones, ` +
    `${payload.stats.totalUpdates} recent push updates (branch=${payload.branch}, latest=${payload.latestVersion})`
  );
}

main();
