/**
 * Clean standalone builder for Cloudflare Pages (axtv.pages.dev).
 * Stages a fresh workers/pages-site/dist/ bundle from public/ with:
 * - _worker.js (Advanced Mode edge router)
 * - _routes.json (limits Worker invocations strictly to dynamic paths)
 * - build-info.json (fresh build metadata stamp)
 * - firebase-config.json (only when valid AIza... FIREBASE_WEB_API_KEY is supplied)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SOURCE_DIR = path.join(REPO_ROOT, 'public');
const DIST_DIR = path.join(__dirname, 'dist');
const WORKER_SRC = path.join(__dirname, '_worker.js');
const FIREBASE_EXAMPLE = path.join(SOURCE_DIR, 'firebase-config.example.json');

const ROUTES_MANIFEST = {
  version: 1,
  include: [
    '/__edge-health',
    '/AB',
    '/AB/*',
    '/ab',
    '/ab/*',
    '/Status/Log',
    '/Status/Log/*',
    '/status/log',
    '/status/log/*',
    '/firebase-config.json',
    '/live/*',
    '/account',
    '/account.html',
    '/WEB/account',
    '/WEB/account/*',
    '/web/account',
    '/web/account/*',
    '/TG/account',
    '/TG/account/*',
    '/tg/account',
    '/tg/account/*',
    '/index.m3u',
    '/iptv/index.m3u',
    '/iptv/index.m3u8',
    '/p/*'
  ],
  exclude: []
};

export function buildPagesSite({
  sourceDir = SOURCE_DIR,
  distDir = DIST_DIR,
  workerSrc = WORKER_SRC,
  firebaseApiKey = process.env.FIREBASE_WEB_API_KEY || '',
  commitSha = process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || 'local',
  branch = process.env.PAGES_BRANCH || process.env.GITHUB_REF_NAME || process.env.CF_PAGES_BRANCH || 'main'
} = {}) {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`Pages source directory not found: ${sourceDir}`);
  }
  if (!fs.existsSync(path.join(sourceDir, 'index.html'))) {
    throw new Error(`Missing index.html in source directory: ${sourceDir}`);
  }

  // Fresh rebuild: remove stale dist/ first
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  // Copy static site assets cleanly
  fs.cpSync(sourceDir, distDir, {
    recursive: true,
    dereference: true
  });

  // Ensure no accidental local firebase-config.json leaks from sourceDir
  const outFbConfig = path.join(distDir, 'firebase-config.json');
  fs.rmSync(outFbConfig, { force: true });

  // Stage public firebase-config.json only when a valid Firebase Web API key is provided
  const cleanKey = String(firebaseApiKey || '').trim();
  if (/^AIza[0-9A-Za-z_-]{20,}$/.test(cleanKey) && fs.existsSync(FIREBASE_EXAMPLE)) {
    const cfg = JSON.parse(fs.readFileSync(FIREBASE_EXAMPLE, 'utf8'));
    cfg.apiKey = cleanKey;
    cfg.streakApiUrl = 'https://ipxtv.xup.workers.dev';
    cfg.adminPortalUrl = 'https://ipstv.xup.workers.dev';
    fs.writeFileSync(outFbConfig, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  }

  // Install Pages Advanced Mode router + minimal _routes.json (saves free-tier requests)
  if (fs.existsSync(workerSrc)) {
    fs.copyFileSync(workerSrc, path.join(distDir, '_worker.js'));
  }
  fs.writeFileSync(
    path.join(distDir, '_routes.json'),
    JSON.stringify(ROUTES_MANIFEST, null, 2) + '\n',
    'utf8'
  );

  // Stamp build metadata so live deployments can be verified easily
  const buildInfo = {
    site: 'axtv.pages.dev',
    platform: 'cloudflare-pages',
    source: 'workers/pages-site',
    branch: String(branch || 'main'),
    commit: String(commitSha || 'local').slice(0, 12),
    firebaseConfigured: fs.existsSync(outFbConfig),
    builtAt: new Date().toISOString()
  };
  fs.writeFileSync(
    path.join(distDir, 'build-info.json'),
    JSON.stringify(buildInfo, null, 2) + '\n',
    'utf8'
  );

  // Count output files for clear build logs
  let fileCount = 0;
  let totalBytes = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        fileCount++;
        totalBytes += fs.statSync(full).size;
      }
    }
  };
  walk(distDir);

  return { distDir, fileCount, totalBytes, buildInfo };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const result = buildPagesSite();
  const mb = (result.totalBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `[pages-site] Built ${result.fileCount} files (${mb} MB) → ${result.distDir} (branch=${result.buildInfo.branch}, commit=${result.buildInfo.commit}, firebase=${result.buildInfo.firebaseConfigured})`
  );
}
