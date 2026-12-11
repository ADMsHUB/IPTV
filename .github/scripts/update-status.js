'use strict';

const fs = require('fs');
const path = require('path');

const REPO_OWNER = 'ADMsHUB';
const REPO_NAME = 'IPTV';
const STATUS_FILE = path.resolve(__dirname, '..', '..', 'public', 'data', 'status.json');
const ANDROID_STATUS_FILE = path.resolve(
  __dirname,
  '..',
  '..',
  'app',
  'src',
  'main',
  'assets',
  'web',
  'data',
  'status.json'
);
const FIRESTORE_DOC_BASE =
  'https://firestore.googleapis.com/v1/projects/gen-lang-client-0569752142/databases/ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79/documents';

const ENDPOINTS = [
  { id: 'gh_home', name: 'GitHub Pages Home (/)', url: 'https://admshub.github.io/IPTV/' },
  { id: 'gh_web', name: 'GitHub Pages WEB (/WEB)', url: 'https://admshub.github.io/IPTV/WEB/' },
  { id: 'gh_apps', name: 'GitHub Pages APPs (/APPs)', url: 'https://admshub.github.io/IPTV/APPs/' },
  { id: 'gh_roadmap', name: 'GitHub Pages RoadMap (/RoadMap)', url: 'https://admshub.github.io/IPTV/RoadMap/' },
  { id: 'gh_status', name: 'GitHub Pages Status (/Status)', url: 'https://admshub.github.io/IPTV/Status/' },
  { id: 'fb_home', name: 'Firebase Hosting (livefyiptv.web.app)', url: 'https://livefyiptv.web.app/' },
  { id: 'gh_api', name: 'GitHub Releases API', url: `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=1` },
  { id: 'hls_proxy', name: 'HLS Proxy Worker', url: 'https://white-meadow-5b0f.sksuruj345.workers.dev/' },
];

const EMPTY_TRAFFIC = {
  pageViews: 0,
  uniqueSessions: 0,
  engagedSessions: 0,
  streamPlays: 0,
  downloads: 0,
  signIns: 0,
  totalEvents: 0,
  pageHome: 0,
  pageWeb: 0,
  pageApps: 0,
  pageVersions: 0,
  pageRoadmap: 0,
  pageStatus: 0,
  pageLegal: 0,
};

function decodeFirestoreFields(fields) {
  const out = {};
  if (!fields || typeof fields !== 'object') return out;
  for (const [key, val] of Object.entries(fields)) {
    if (!val || typeof val !== 'object') continue;
    if ('integerValue' in val) out[key] = Number(val.integerValue) || 0;
    else if ('doubleValue' in val) out[key] = Number(val.doubleValue) || 0;
    else if ('stringValue' in val) out[key] = String(val.stringValue);
    else if ('booleanValue' in val) out[key] = Boolean(val.booleanValue);
    else if ('timestampValue' in val) out[key] = String(val.timestampValue);
  }
  return out;
}

async function fetchFirestoreDoc(docPath) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${FIRESTORE_DOC_BASE}/${docPath}`, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'User-Agent': 'ADMxTV-StatusMonitor/1.0' },
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !json.fields) return null;
    return decodeFirestoreFields(json.fields);
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function getUtcBucketInfo(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hour = String(d.getUTCHours()).padStart(2, '0');
  const min5 = String(Math.floor(d.getUTCMinutes() / 5) * 5).padStart(2, '0');
  return {
    bucketKey: `b_${year}${month}${day}${hour}${min5}`,
    bucketIso: `${year}-${month}-${day}T${hour}:${min5}:00.000Z`,
    hourIso: `${year}-${month}-${day}T${hour}:00:00.000Z`,
  };
}

function classifyAssetPlatform(name) {
  const lower = String(name || '').toLowerCase();
  if (lower.endsWith('.apk') || lower.endsWith('.aab') || lower.endsWith('.xapk')) return 'android';
  if (lower.endsWith('.exe') || lower.endsWith('.msi') || lower.includes('-win-')) return 'windows';
  if (lower.endsWith('.dmg') || lower.includes('-mac-') || lower.includes('macos')) return 'macos';
  if (lower.endsWith('.appimage') || lower.endsWith('.deb') || lower.includes('-linux-')) return 'linux';
  if (lower.endsWith('.ipa') || lower.includes('-ios-')) return 'ios';
  if (lower.includes('-web') && lower.endsWith('.zip')) return 'web';
  return null;
}

async function probeEndpoint(ep) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  const start = Date.now();
  try {
    const res = await fetch(ep.url, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'User-Agent': 'ADMxTV-StatusMonitor/1.0' },
    });
    const latencyMs = Math.max(1, Date.now() - start);
    const up = res.ok || res.status < 500;
    return {
      id: ep.id,
      name: ep.name,
      url: ep.url,
      status: up ? (latencyMs > 3000 ? 'degraded' : 'up') : 'down',
      httpCode: res.status,
      latencyMs,
    };
  } catch (_) {
    return {
      id: ep.id,
      name: ep.name,
      url: ep.url,
      status: 'down',
      httpCode: 0,
      latencyMs: Math.max(1, Date.now() - start),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGitHubStats() {
  const perPlatformDownloads = { android: 0, windows: 0, macos: 0, linux: 0, ios: 0, web: 0 };
  let totalReleaseDownloads = 0;
  let latestTag = 'v1.1.02';

  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ADMxTV-StatusMonitor/1.0',
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }
    const res = await fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=30`, { headers });
    if (res.ok) {
      const releases = await res.json();
      if (Array.isArray(releases) && releases.length > 0) {
        latestTag = releases[0].tag_name || latestTag;
        releases.forEach((rel) => {
          (rel.assets || []).forEach((asset) => {
            const count = Number(asset.download_count) || 0;
            totalReleaseDownloads += count;
            const plat = classifyAssetPlatform(asset.name);
            if (plat) perPlatformDownloads[plat] += count;
          });
        });
      }
    }
  } catch (_) {}

  return { latestTag, totalReleaseDownloads, perPlatformDownloads };
}

async function fetchFirestoreAnalyticsSnapshot(prevAnalytics) {
  const prevTraffic = (prevAnalytics && prevAnalytics.traffic) || {};
  const liveDoc = await fetchFirestoreDoc('traffic_metrics/live');
  const traffic = { ...EMPTY_TRAFFIC };
  Object.keys(EMPTY_TRAFFIC).forEach((k) => {
    const liveVal = liveDoc && Number.isFinite(Number(liveDoc[k])) ? Number(liveDoc[k]) : 0;
    const prevVal = Number(prevTraffic[k]) || 0;
    traffic[k] = Math.max(prevVal, liveVal);
  });

  // Fetch past 12 five-minute buckets (1 hour window)
  const alignedMs = Math.floor(Date.now() / 300000) * 300000;
  const targetInfos = [];
  for (let i = 11; i >= 0; i -= 1) {
    targetInfos.push(getUtcBucketInfo(new Date(alignedMs - i * 300000)));
  }

  const bucketDocs = await Promise.all(
    targetInfos.map(async (info) => {
      const doc = await fetchFirestoreDoc(`activity_buckets/${info.bucketKey}`);
      return {
        bucketKey: info.bucketKey,
        bucketIso: info.bucketIso,
        hourIso: info.hourIso,
        totalEvents: Number(doc && doc.totalEvents) || 0,
        pageViews: Number(doc && doc.pageViews) || 0,
        streamPlays: Number(doc && doc.streamPlays) || 0,
        downloads: Number(doc && doc.downloads) || 0,
        signIns: Number(doc && doc.signIns) || 0,
        activeSessions: Number(doc && doc.activeSessions) || 0,
      };
    })
  );

  // Merge archived hourly buckets (up to 48h) with freshly aggregated UTC hour totals
  const hourlyMap = new Map();
  const prevHourly = Array.isArray(prevAnalytics && prevAnalytics.hourlyBuckets)
    ? prevAnalytics.hourlyBuckets
    : [];
  prevHourly.forEach((h) => {
    if (h && h.hourIso) {
      hourlyMap.set(h.hourIso, {
        hourIso: h.hourIso,
        totalEvents: Number(h.totalEvents) || 0,
        pageViews: Number(h.pageViews) || 0,
        streamPlays: Number(h.streamPlays) || 0,
        downloads: Number(h.downloads) || 0,
        signIns: Number(h.signIns) || 0,
        activeSessions: Number(h.activeSessions) || 0,
      });
    }
  });

  const freshHourSums = new Map();
  bucketDocs.forEach((b) => {
    const acc = freshHourSums.get(b.hourIso) || {
      hourIso: b.hourIso,
      totalEvents: 0,
      pageViews: 0,
      streamPlays: 0,
      downloads: 0,
      signIns: 0,
      activeSessions: 0,
    };
    acc.totalEvents += b.totalEvents;
    acc.pageViews += b.pageViews;
    acc.streamPlays += b.streamPlays;
    acc.downloads += b.downloads;
    acc.signIns += b.signIns;
    acc.activeSessions = Math.max(acc.activeSessions, b.activeSessions);
    freshHourSums.set(b.hourIso, acc);
  });

  freshHourSums.forEach((fresh, hourIso) => {
    const existing = hourlyMap.get(hourIso) || {
      hourIso,
      totalEvents: 0,
      pageViews: 0,
      streamPlays: 0,
      downloads: 0,
      signIns: 0,
      activeSessions: 0,
    };
    hourlyMap.set(hourIso, {
      hourIso,
      totalEvents: Math.max(existing.totalEvents, fresh.totalEvents),
      pageViews: Math.max(existing.pageViews, fresh.pageViews),
      streamPlays: Math.max(existing.streamPlays, fresh.streamPlays),
      downloads: Math.max(existing.downloads, fresh.downloads),
      signIns: Math.max(existing.signIns, fresh.signIns),
      activeSessions: Math.max(existing.activeSessions, fresh.activeSessions),
    });
  });

  const hourlyBuckets = Array.from(hourlyMap.values())
    .sort((a, b) => a.hourIso.localeCompare(b.hourIso))
    .slice(-48);

  return {
    syncedAt: new Date().toISOString(),
    syncedBy: '@ABsUP',
    traffic,
    recentBuckets: bucketDocs.map(({ hourIso, ...rest }) => rest),
    hourlyBuckets,
  };
}

async function main() {
  let prev = { history: [] };
  try {
    if (fs.existsSync(STATUS_FILE)) {
      prev = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
    }
  } catch (_) {
    prev = { history: [] };
  }

  const [endpoints, github, analytics] = await Promise.all([
    Promise.all(ENDPOINTS.map(probeEndpoint)),
    fetchGitHubStats(),
    fetchFirestoreAnalyticsSnapshot(prev.analytics || null),
  ]);

  const upCount = endpoints.filter((e) => e.status === 'up').length;
  const downCount = endpoints.filter((e) => e.status === 'down').length;
  const avgLatencyMs = Math.round(endpoints.reduce((a, b) => a + b.latencyMs, 0) / Math.max(1, endpoints.length));
  const overallStatus = downCount === 0 ? 'operational' : upCount > 0 ? 'degraded' : 'down';

  const history = Array.isArray(prev.history) ? prev.history.slice(-89) : [];
  history.push({
    timestamp: new Date().toISOString(),
    status: overallStatus === 'operational' ? 'up' : overallStatus,
    avgLatencyMs,
    upCount,
    totalCount: endpoints.length,
  });

  const healthyRuns = history.filter((h) => h.status === 'up').length;
  const uptimePercent = Number(((healthyRuns / Math.max(1, history.length)) * 100).toFixed(2));

  const nextPayload = {
    generatedAt: new Date().toISOString(),
    overallStatus,
    uptimePercent,
    endpoints,
    github,
    analytics,
    history,
  };

  const jsonOut = `${JSON.stringify(nextPayload, null, 2)}\n`;
  fs.mkdirSync(path.dirname(STATUS_FILE), { recursive: true });
  fs.writeFileSync(STATUS_FILE, jsonOut, 'utf8');

  if (fs.existsSync(path.dirname(ANDROID_STATUS_FILE))) {
    fs.writeFileSync(ANDROID_STATUS_FILE, jsonOut, 'utf8');
  }

  console.log(
    `Updated ${STATUS_FILE}: ${overallStatus}, uptime=${uptimePercent}%, downloads=${github.totalReleaseDownloads}, pageViews=${analytics.traffic.pageViews}, events=${analytics.traffic.totalEvents}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
