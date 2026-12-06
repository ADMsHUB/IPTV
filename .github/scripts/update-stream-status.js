'use strict';

const fs = require('fs');
const path = require('path');

const OUT_FILE = path.resolve(__dirname, '..', '..', 'public', 'data', 'stream-status.json');
const ANDROID_OUT_FILE = path.resolve(
  __dirname,
  '..',
  '..',
  'app',
  'src',
  'main',
  'assets',
  'web',
  'data',
  'stream-status.json'
);

const PLAYLIST_SOURCES = [
  {
    id: 'sports_live',
    url: 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u',
  },
  {
    id: 'main_tv',
    url: 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u',
  },
  {
    id: 'movies_vod',
    url: 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u',
  },
];

const PROXY_URL = 'https://white-meadow-5b0f.sksuruj345.workers.dev';
const MAX_CHANNELS_TO_PROBE = 420;
const CONCURRENCY = 24;
const PROBE_TIMEOUT_MS = 4200;

function parseM3uUrls(content) {
  const lines = String(content || '').split(/\r?\n/);
  const urls = [];
  let pendingName = '';
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF:')) {
      const commaIdx = line.lastIndexOf(',');
      pendingName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '';
    } else if (/^https?:\/\//i.test(line)) {
      urls.push({ url: line, name: pendingName || 'Channel' });
      pendingName = '';
    }
  }
  return urls;
}

async function fetchPlaylist(sourceUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(sourceUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'User-Agent': 'ADMxTV-StreamHealthMonitor/1.1' },
    });
    if (res.ok) return await res.text();
  } catch (_) {
    // Fallback to proxy below
  } finally {
    clearTimeout(timer);
  }

  const proxyCtrl = new AbortController();
  const proxyTimer = setTimeout(() => proxyCtrl.abort(), 12000);
  try {
    const res = await fetch(`${PROXY_URL}/?url=${encodeURIComponent(sourceUrl)}`, {
      method: 'GET',
      signal: proxyCtrl.signal,
      headers: { 'User-Agent': 'ADMxTV-StreamHealthMonitor/1.1' },
    });
    if (res.ok) return await res.text();
  } catch (_) {
    return '';
  } finally {
    clearTimeout(proxyTimer);
  }
  return '';
}

function classifyHttpStatus(code, contentType, snippet) {
  const lowerBody = String(snippet || '').toLowerCase();
  const lowerType = String(contentType || '').toLowerCase();
  if (
    code === 429 ||
    code === 502 ||
    code === 503 ||
    code === 504 ||
    (code >= 500 && code < 600) ||
    lowerBody.includes('maintenance') ||
    lowerBody.includes('temporarily unavailable')
  ) {
    return 'maintenance';
  }
  if (code >= 200 && code < 400) {
    if (lowerType.includes('text/html') && !lowerBody.includes('#extm3u')) {
      return lowerBody.includes('404') || lowerBody.includes('not found') ? 'offline' : 'live';
    }
    return 'live';
  }
  if (code === 401 || code === 403 || code === 405) {
    // Some CDN/token streams reject generic HEAD/probe bots while streaming via browser headers
    return 'live';
  }
  return 'offline';
}

async function singleHttpProbe(targetUrl, method) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  const start = Date.now();
  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (compatible; ADMxTV-HealthMonitor/1.1)',
      Accept: '*/*',
    };
    if (method === 'GET') {
      headers.Range = 'bytes=0-512';
    }
    const res = await fetch(targetUrl, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers,
    });
    const latencyMs = Math.max(1, Date.now() - start);
    const contentType = res.headers.get('content-type') || '';
    let snippet = '';
    if (method === 'GET' && res.body) {
      try {
        const reader = res.body.getReader();
        const { value } = await reader.read();
        if (value) {
          snippet = Buffer.from(value).toString('utf8').slice(0, 280);
        }
        reader.cancel().catch(() => {});
      } catch (_) {}
    }
    return { ok: true, code: res.status, latencyMs, contentType, snippet };
  } catch (err) {
    return {
      ok: false,
      code: 0,
      latencyMs: Math.max(1, Date.now() - start),
      error: err && err.name ? err.name : 'ERR',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function probeStream(entry) {
  let attempt = await singleHttpProbe(entry.url, 'HEAD');
  if (!attempt.ok || attempt.code === 405 || attempt.code === 403 || attempt.code === 400 || attempt.code >= 500) {
    const getAttempt = await singleHttpProbe(entry.url, 'GET');
    if (getAttempt.ok || !attempt.ok) {
      attempt = getAttempt;
    }
  }

  let status = 'offline';
  if (attempt.ok) {
    status = classifyHttpStatus(attempt.code, attempt.contentType, attempt.snippet);
  }

  return {
    url: entry.url,
    status,
    code: attempt.code || 0,
    latencyMs: attempt.latencyMs,
    checkedAt: new Date().toISOString(),
  };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () => next());
  await Promise.all(workers);
  return results;
}

async function main() {
  const seen = new Set();
  const candidates = [];

  const texts = await Promise.all(PLAYLIST_SOURCES.map((s) => fetchPlaylist(s.url)));
  texts.forEach((txt) => {
    const parsed = parseM3uUrls(txt);
    for (const item of parsed) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        candidates.push(item);
      }
      if (candidates.length >= MAX_CHANNELS_TO_PROBE) break;
    }
  });

  // Preserve previously probed records if a playlist temporarily fails to fetch
  let previousChannels = {};
  try {
    if (fs.existsSync(OUT_FILE)) {
      const prev = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
      if (prev && prev.channels && typeof prev.channels === 'object') {
        previousChannels = prev.channels;
      }
    }
  } catch (_) {}

  const probed = candidates.length > 0
    ? await runPool(candidates, CONCURRENCY, probeStream)
    : [];

  const channels = candidates.length > 0 ? {} : previousChannels;
  let live = 0;
  let offline = 0;
  let maintenance = 0;

  if (probed.length > 0) {
    for (const r of probed) {
      channels[r.url] = {
        status: r.status,
        code: r.code,
        latencyMs: r.latencyMs,
        checkedAt: r.checkedAt,
      };
    }
  }

  Object.values(channels).forEach((entry) => {
    if (!entry || !entry.status) return;
    if (entry.status === 'live') live += 1;
    else if (entry.status === 'maintenance') maintenance += 1;
    else offline += 1;
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    summary: {
      total: Object.keys(channels).length,
      live,
      offline,
      maintenance,
    },
    channels,
  };

  const json = `${JSON.stringify(payload, null, 2)}\n`;
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, json, 'utf8');

  if (fs.existsSync(path.resolve(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'web'))) {
    fs.mkdirSync(path.dirname(ANDROID_OUT_FILE), { recursive: true });
    fs.writeFileSync(ANDROID_OUT_FILE, json, 'utf8');
  }

  console.log(
    `Stream health snapshot updated: total=${payload.summary.total}, live=${live}, offline=${offline}, maintenance=${maintenance}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
