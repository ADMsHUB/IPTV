/**
 * Official ADMxTV Default Playlist Assembler (Edge Fallback).
 * Used when Worker-to-Worker HTTP proxying encounters Cloudflare Error 1042
 * or when the upstream API Service Binding is unavailable.
 */
export const DEFAULT_UPSTREAM_FEEDS = [
  {
    label: 'sports',
    groupFallback: 'Live Sports',
    url: 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u'
  },
  {
    label: 'main',
    groupFallback: 'Live TV',
    url: 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u'
  },
  {
    label: 'movies',
    groupFallback: 'Movies & VOD',
    url: 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u'
  }
];

const MAX_CHANNELS = 2500;
const FETCH_TIMEOUT_MS = 7500;
const DEFAULT_CACHE_TTL_SEC = 180;

function isValidStreamUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s || s.length > 2000 || /[\s\r\n]/.test(s)) return false;
  return /^(https?|rtmp|rtsp):\/\//i.test(s);
}

function cleanGroup(raw, fallback) {
  const g = String(raw || '').replace(/[\r\n"]/g, ' ').trim();
  return g || fallback || 'Live TV';
}

function extractAttr(extinfLine, key) {
  const re = new RegExp(`${key}\\s*=\\s*"([^"]*)"`, 'i');
  const m = String(extinfLine || '').match(re);
  return m ? m[1].trim() : '';
}

function extractTitle(extinfLine) {
  let inQuotes = false;
  let lastComma = -1;
  for (let i = 0; i < extinfLine.length; i++) {
    const ch = extinfLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) lastComma = i;
  }
  const title = lastComma >= 0 ? extinfLine.slice(lastComma + 1).trim() : '';
  return title.replace(/[\r\n]+/g, ' ').trim() || 'Channel';
}

function parseSimpleM3u(rawText, groupFallback) {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const items = [];
  let pendingExtinf = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF:')) {
      pendingExtinf = line;
      continue;
    }
    if (line.startsWith('#')) continue;
    if (!isValidStreamUrl(line)) {
      pendingExtinf = null;
      continue;
    }
    const name = pendingExtinf ? extractTitle(pendingExtinf) : 'Live Stream';
    const groupTitle = cleanGroup(pendingExtinf ? extractAttr(pendingExtinf, 'group-title') : '', groupFallback);
    const logo = pendingExtinf ? extractAttr(pendingExtinf, 'tvg-logo') : '';
    const tvgId = pendingExtinf ? extractAttr(pendingExtinf, 'tvg-id') : '';
    items.push({ name, groupTitle, logo, tvgId, streamUrl: line });
    pendingExtinf = null;
    if (items.length >= MAX_CHANNELS) break;
  }
  return items;
}

function formatAttrVal(val) {
  return String(val || '').replace(/[\r\n"]/g, ' ').trim();
}

function serializeDefaultM3u(channels) {
  const out = ['#EXTM3U x-tvg-url="" # ADMxTV Official Default Playlist'];
  for (const ch of channels) {
    const attrs = [];
    if (ch.tvgId) attrs.push(`tvg-id="${formatAttrVal(ch.tvgId)}"`);
    if (ch.logo) attrs.push(`tvg-logo="${formatAttrVal(ch.logo)}"`);
    attrs.push(`group-title="${formatAttrVal(ch.groupTitle || 'Live TV')}"`);
    out.push(`#EXTINF:-1 ${attrs.join(' ')},${formatAttrVal(ch.name || 'Channel')}`);
    out.push(ch.streamUrl);
  }
  return out.join('\n') + '\n';
}

async function fetchTextWithTimeout(fetchImpl, url) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'text/plain,audio/x-mpegurl,*/*', 'User-Agent': 'ADMxTV-PlaylistEdge/1.0' },
      signal: controller ? controller.signal : undefined
    });
    if (!res || !res.ok) return '';
    return await res.text();
  } catch (_) {
    return '';
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function isCloudflare1042Response(res) {
  if (!res) return true;
  if (res.status === 404 || res.status === 522 || res.status === 502 || res.status === 503 || res.status === 530) {
    try {
      const sample = await res.clone().text();
      if (/error code:\s*1042\b/i.test(sample)) return true;
    } catch (_) {}
  }
  return false;
}

export async function buildDefaultPlaylistResponse({
  request,
  isM3u8 = false,
  fetchImpl = fetch,
  sourceTag = 'default-fallback',
  proxiedBy = 'axtv-worker',
  ttlSeconds = DEFAULT_CACHE_TTL_SEC
} = {}) {
  const filename = isM3u8 ? 'index.m3u8' : 'index.m3u';
  const contentType = isM3u8
    ? 'application/vnd.apple.mpegurl; charset=utf-8'
    : 'audio/x-mpegurl; charset=utf-8';

  const fetched = await Promise.all(
    DEFAULT_UPSTREAM_FEEDS.map(async (src) => ({
      src,
      text: await fetchTextWithTimeout(fetchImpl, src.url)
    }))
  );

  const merged = [];
  const seen = new Set();
  const activeSources = [];

  for (const { src, text } of fetched) {
    if (!text) continue;
    const parsed = parseSimpleM3u(text, src.groupFallback);
    if (!parsed.length) continue;
    activeSources.push(src.label);
    for (const ch of parsed) {
      const key = ch.streamUrl.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(ch);
      if (merged.length >= MAX_CHANNELS) break;
    }
    if (merged.length >= MAX_CHANNELS) break;
  }

  const body = serializeDefaultM3u(merged);
  const headers = new Headers({
    'Content-Type': contentType,
    'Content-Disposition': `inline; filename="${filename}"`,
    'Cache-Control': merged.length > 0 ? `public, max-age=${ttlSeconds}, s-maxage=${ttlSeconds}` : 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'X-Proxied-By': proxiedBy,
    'X-Playlist-Source': sourceTag,
    'X-Channel-Count': String(merged.length),
    'X-Active-Sources': activeSources.join(',') || 'none'
  });

  const isHead = request && String(request.method || '').toUpperCase() === 'HEAD';
  return new Response(isHead ? null : body, { status: 200, headers });
}
