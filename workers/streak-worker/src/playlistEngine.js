/**
 * ADMxTV Reusable M3U / M3U8 Processing Engine
 * Zero UI or runtime-specific dependencies — shared by Cloudflare Workers,
 * Playlist Studio Web UI, and future Android / Desktop integrations.
 *
 * Created By : @ABsUP
 */

export const ENGINE_VERSION = '1.0.0';
export const CHANNELS_PER_CHUNK = 400;
export const MAX_CHANNELS_HARD_CAP = 10000;

const ALLOWED_STREAM_PROTOCOLS = new Set(['http:', 'https:', 'rtmp:', 'rtmps:', 'rtsp:', 'rtsps:', 'udp:', 'rtp:']);
const ALLOWED_IMAGE_PROTOCOLS = new Set(['http:', 'https:']);

export function sanitizeText(value, maxLen = 200) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMultilineDirective(value, maxLen = 300) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function makeStableId(prefix = 'ch') {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

export function isValidStreamUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s || s.length > 2000) return false;
  if (/[\s\r\n<>"']/.test(s)) return false;
  try {
    const u = new URL(s);
    return ALLOWED_STREAM_PROTOCOLS.has(u.protocol);
  } catch (_) {
    return false;
  }
}

export function isValidLogoUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return true; // optional
  if (s.length > 1000 || /[\s\r\n<>"']/.test(s)) return false;
  try {
    const u = new URL(s);
    return ALLOWED_IMAGE_PROTOCOLS.has(u.protocol);
  } catch (_) {
    return false;
  }
}

/**
 * Split `#EXTINF:-1 tvg-name="Foo, Bar" group-title="News",Channel Name`
 * safely so commas inside quotes do not break attribute vs display-title separation.
 */
function splitExtinfLine(line) {
  const raw = String(line || '').slice('#EXTINF:'.length);
  let inQuotes = false;
  let quoteChar = '';
  let commaIdx = -1;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if ((ch === '"' || ch === "'") && raw[i - 1] !== '\\') {
      if (!inQuotes) {
        inQuotes = true;
        quoteChar = ch;
      } else if (quoteChar === ch) {
        inQuotes = false;
        quoteChar = '';
      }
    } else if (ch === ',' && !inQuotes) {
      commaIdx = i;
      break;
    }
  }
  if (commaIdx === -1) {
    return { metaPart: raw.trim(), titlePart: '' };
  }
  return {
    metaPart: raw.slice(0, commaIdx).trim(),
    titlePart: raw.slice(commaIdx + 1).trim()
  };
}

function parseAttributes(metaPart) {
  const attrs = {};
  const unknownAttrs = {};
  const knownKeys = new Set([
    'tvg-id',
    'tvg-name',
    'tvg-logo',
    'group-title',
    'tvg-language',
    'tvg-country',
    'language',
    'country',
    'description',
    'tvg-chno',
    'channel-id',
    'x-tvg-url',
    'url-tvg'
  ]);
  const attrRegex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]+))/g;
  let match;
  while ((match = attrRegex.exec(metaPart)) !== null) {
    const key = String(match[1] || '').toLowerCase();
    const val = match[2] !== undefined ? match[2] : (match[3] !== undefined ? match[3] : (match[4] || ''));
    if (knownKeys.has(key)) {
      attrs[key] = sanitizeText(val, 500);
    } else {
      unknownAttrs[key] = sanitizeText(val, 300);
    }
  }
  return { attrs, unknownAttrs };
}

export function normalizeChannelRecord(input = {}, index = 0) {
  const streamUrl = String(input.streamUrl || input.url || '').trim().slice(0, 2000);
  const name = sanitizeText(input.name || input.tvgName || `Channel ${index + 1}`, 160) || `Channel ${index + 1}`;
  const groupTitle = sanitizeText(input.groupTitle || input.group || 'Uncategorized', 80) || 'Uncategorized';
  const extraDirectives = Array.isArray(input.extraDirectives)
    ? input.extraDirectives.map((d) => sanitizeMultilineDirective(d, 300)).filter(Boolean).slice(0, 8)
    : [];

  return {
    id: sanitizeText(input.id || '', 80) || makeStableId('ch'),
    name,
    streamUrl,
    logoUrl: String(input.logoUrl || input.logo || '').trim().slice(0, 1000),
    groupTitle,
    tvgId: sanitizeText(input.tvgId || '', 120),
    tvgName: sanitizeText(input.tvgName || '', 160),
    language: sanitizeText(input.language || '', 60),
    country: sanitizeText(input.country || '', 60),
    description: sanitizeText(input.description || '', 280),
    enabled: input.enabled !== false,
    sortOrder: Number.isFinite(Number(input.sortOrder)) ? Math.max(0, Math.floor(Number(input.sortOrder))) : index,
    ...(extraDirectives.length ? { extraDirectives } : {})
  };
}

export function parseM3U(rawText, { maxChannels = MAX_CHANNELS_HARD_CAP } = {}) {
  const warnings = [];
  const errors = [];

  if (typeof rawText !== 'string' || !rawText.trim()) {
    return {
      ok: false,
      headerValid: false,
      headerMeta: {},
      channels: [],
      categories: [],
      errors: [{ line: 1, code: 'EMPTY_PLAYLIST', message: 'Playlist input is empty.' }],
      warnings: []
    };
  }

  let clean = rawText.replace(/^\uFEFF/, '');
  clean = clean.replace(/\r\n?/g, '\n');

  const rawLines = clean.split('\n');
  let headerValid = false;
  const headerMeta = {};
  const channels = [];
  const categorySet = new Set();

  let pendingMeta = null;
  let pendingDirectives = [];
  let pendingGroupOverride = '';

  for (let i = 0; i < rawLines.length; i++) {
    const lineNum = i + 1;
    const line = rawLines[i].trim();
    if (!line) continue;

    if (line.toUpperCase().startsWith('#EXTM3U')) {
      headerValid = true;
      const { attrs } = parseAttributes(line.slice('#EXTM3U'.length));
      if (attrs['x-tvg-url'] || attrs['url-tvg']) {
        headerMeta.epgUrl = sanitizeText(attrs['x-tvg-url'] || attrs['url-tvg'], 600);
      }
      continue;
    }

    if (line.startsWith('#EXTINF:')) {
      if (pendingMeta) {
        warnings.push({
          line: pendingMeta.lineNum,
          code: 'ORPHAN_EXTINF',
          message: `Line ${pendingMeta.lineNum}: #EXTINF had no stream URL before next #EXTINF.`
        });
      }
      const { metaPart, titlePart } = splitExtinfLine(line);
      const { attrs } = parseAttributes(metaPart);
      pendingMeta = {
        lineNum,
        attrs,
        title: sanitizeText(titlePart || attrs['tvg-name'] || '', 160),
        extraDirectives: pendingDirectives.slice(0, 8),
        groupOverride: pendingGroupOverride
      };
      pendingDirectives = [];
      pendingGroupOverride = '';
      continue;
    }

    if (line.startsWith('#EXTGRP:')) {
      pendingGroupOverride = sanitizeText(line.slice('#EXTGRP:'.length), 80);
      if (pendingMeta && !pendingMeta.attrs['group-title'] && pendingGroupOverride) {
        pendingMeta.attrs['group-title'] = pendingGroupOverride;
      }
      continue;
    }

    if (line.startsWith('#EXTVLCOPT:') || line.startsWith('#KODIPROP:')) {
      const safeDir = sanitizeMultilineDirective(line, 300);
      if (pendingMeta) {
        pendingMeta.extraDirectives.push(safeDir);
      } else {
        pendingDirectives.push(safeDir);
      }
      continue;
    }

    if (line.startsWith('#')) {
      // Other informational comments / directives are skipped safely
      if (line.startsWith('#EXT-X-')) {
        warnings.push({
          line: lineNum,
          code: 'HLS_MEDIA_DIRECTIVE',
          message: `Line ${lineNum}: Detected HLS media segment directive (${line.slice(0, 40)}).`
        });
      }
      continue;
    }

    // Stream URL line
    if (channels.length >= maxChannels) {
      warnings.push({
        line: lineNum,
        code: 'MAX_CHANNELS_CAP',
        message: `Truncated import at ${maxChannels} channels.`
      });
      break;
    }

    const streamUrl = line;
    const attrs = (pendingMeta && pendingMeta.attrs) || {};
    const groupTitle = sanitizeText(
      attrs['group-title'] || (pendingMeta && pendingMeta.groupOverride) || pendingGroupOverride || 'Uncategorized',
      80
    ) || 'Uncategorized';
    const name = sanitizeText(
      (pendingMeta && pendingMeta.title) || attrs['tvg-name'] || `Stream ${channels.length + 1}`,
      160
    ) || `Stream ${channels.length + 1}`;

    if (!isValidStreamUrl(streamUrl)) {
      warnings.push({
        line: lineNum,
        code: 'INVALID_STREAM_URL',
        message: `Line ${lineNum}: Channel "${name}" has an unsupported or malformed stream URL.`
      });
    }

    const logoUrl = String(attrs['tvg-logo'] || '').trim();
    if (logoUrl && !isValidLogoUrl(logoUrl)) {
      warnings.push({
        line: lineNum,
        code: 'INVALID_LOGO_URL',
        message: `Line ${lineNum}: Channel "${name}" has an invalid tvg-logo URL.`
      });
    }

    const record = normalizeChannelRecord(
      {
        name,
        streamUrl,
        logoUrl,
        groupTitle,
        tvgId: attrs['tvg-id'] || '',
        tvgName: attrs['tvg-name'] || '',
        language: attrs['tvg-language'] || attrs.language || '',
        country: attrs['tvg-country'] || attrs.country || '',
        description: attrs.description || '',
        enabled: true,
        sortOrder: channels.length,
        extraDirectives: (pendingMeta && pendingMeta.extraDirectives) || pendingDirectives
      },
      channels.length
    );

    channels.push(record);
    categorySet.add(record.groupTitle);
    pendingMeta = null;
    pendingDirectives = [];
    pendingGroupOverride = '';
  }

  if (pendingMeta) {
    warnings.push({
      line: pendingMeta.lineNum,
      code: 'TRAILING_EXTINF',
      message: `Line ${pendingMeta.lineNum}: Trailing #EXTINF entry missing stream URL.`
    });
  }

  if (!headerValid) {
    warnings.unshift({
      line: 1,
      code: 'MISSING_EXTM3U_HEADER',
      message: 'Input did not start with #EXTM3U header (auto-normalized on export).'
    });
  }

  if (channels.length === 0) {
    errors.push({
      line: 1,
      code: 'NO_CHANNELS_FOUND',
      message: 'No valid channel entries were found in the playlist.'
    });
  }

  const categories = Array.from(categorySet).map((catName, idx) => ({
    id: `cat_${idx + 1}`,
    name: catName,
    logoUrl: '',
    sortOrder: idx
  }));

  return {
    ok: errors.length === 0,
    headerValid,
    headerMeta,
    channels,
    categories,
    errors,
    warnings
  };
}

function escapeAttrValue(val) {
  return String(val == null ? '' : val)
    .replace(/[\r\n]+/g, ' ')
    .replace(/"/g, "'")
    .trim();
}

export function serializeM3U(playlist = {}, channels = [], { includeDisabled = false, epgUrl = '' } = {}) {
  const lines = [];
  const cleanEpg = String(epgUrl || playlist.epgUrl || '').trim();
  if (cleanEpg && isValidLogoUrl(cleanEpg)) {
    lines.push(`#EXTM3U x-tvg-url="${escapeAttrValue(cleanEpg)}"`);
  } else {
    lines.push('#EXTM3U');
  }

  if (playlist && playlist.name) {
    lines.push(`#PLAYLIST:${sanitizeText(playlist.name, 120)}`);
  }

  const ordered = (Array.isArray(channels) ? channels : [])
    .filter((ch) => ch && (includeDisabled || ch.enabled !== false))
    .slice()
    .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));

  for (const ch of ordered) {
    if (!ch.streamUrl) continue;
    const attrs = [];
    if (ch.tvgId) attrs.push(`tvg-id="${escapeAttrValue(ch.tvgId)}"`);
    if (ch.tvgName) attrs.push(`tvg-name="${escapeAttrValue(ch.tvgName)}"`);
    else if (ch.name) attrs.push(`tvg-name="${escapeAttrValue(ch.name)}"`);
    if (ch.logoUrl) attrs.push(`tvg-logo="${escapeAttrValue(ch.logoUrl)}"`);
    if (ch.language) attrs.push(`tvg-language="${escapeAttrValue(ch.language)}"`);
    if (ch.country) attrs.push(`tvg-country="${escapeAttrValue(ch.country)}"`);
    if (ch.groupTitle) attrs.push(`group-title="${escapeAttrValue(ch.groupTitle)}"`);

    const title = sanitizeText(ch.name || 'Unnamed Channel', 160).replace(/[\r\n]+/g, ' ');
    const attrStr = attrs.length ? ` ${attrs.join(' ')}` : '';
    lines.push('');
    lines.push(`#EXTINF:-1${attrStr},${title}`);
    if (Array.isArray(ch.extraDirectives)) {
      for (const dir of ch.extraDirectives) {
        const cleanDir = sanitizeMultilineDirective(dir, 300);
        if (cleanDir.startsWith('#EXTVLCOPT:') || cleanDir.startsWith('#KODIPROP:')) {
          lines.push(cleanDir);
        }
      }
    }
    lines.push(String(ch.streamUrl).trim());
  }

  return `${lines.join('\n')}\n`;
}

export function validatePlaylist(playlist = {}, channels = []) {
  const list = Array.isArray(channels) ? channels : [];
  const errors = [];
  const warnings = [];
  const itemIssues = {};
  const urlSeen = new Map();
  const nameSeen = new Map();
  const duplicateUrls = [];
  const duplicateNames = [];

  if (!sanitizeText(playlist && playlist.name, 120)) {
    errors.push({ code: 'MISSING_PLAYLIST_NAME', message: 'Playlist name is required.' });
  }

  let enabledCount = 0;
  let disabledCount = 0;
  let uncategorizedCount = 0;

  for (let i = 0; i < list.length; i++) {
    const ch = list[i] || {};
    const cid = ch.id || `idx_${i}`;
    const issues = [];

    if (ch.enabled === false) disabledCount++;
    else enabledCount++;

    if (!sanitizeText(ch.name, 160)) {
      const msg = `Channel #${i + 1}: Missing channel name.`;
      errors.push({ channelId: cid, code: 'MISSING_CHANNEL_NAME', message: msg });
      issues.push({ level: 'error', code: 'MISSING_CHANNEL_NAME', message: msg });
    }

    if (!isValidStreamUrl(ch.streamUrl)) {
      const msg = `Channel "${ch.name || `#${i + 1}`}": Invalid or missing stream URL.`;
      errors.push({ channelId: cid, code: 'INVALID_STREAM_URL', message: msg });
      issues.push({ level: 'error', code: 'INVALID_STREAM_URL', message: msg });
    }

    if (ch.logoUrl && !isValidLogoUrl(ch.logoUrl)) {
      const msg = `Channel "${ch.name || `#${i + 1}`}": Invalid logo URL (must be http/https).`;
      warnings.push({ channelId: cid, code: 'INVALID_LOGO_URL', message: msg });
      issues.push({ level: 'warning', code: 'INVALID_LOGO_URL', message: msg });
    } else if (!ch.logoUrl) {
      issues.push({ level: 'warning', code: 'MISSING_LOGO', message: 'No channel logo configured.' });
    }

    const group = sanitizeText(ch.groupTitle || '', 80);
    if (!group || group.toLowerCase() === 'uncategorized') {
      uncategorizedCount++;
      issues.push({ level: 'warning', code: 'UNASSIGNED_CATEGORY', message: 'Category is unassigned (Uncategorized).' });
    }

    const normUrl = String(ch.streamUrl || '').trim().toLowerCase();
    if (normUrl) {
      if (urlSeen.has(normUrl)) {
        duplicateUrls.push({ channelId: cid, firstId: urlSeen.get(normUrl), streamUrl: ch.streamUrl, name: ch.name });
        const msg = `Duplicate stream URL shared with "${urlSeen.get(normUrl).name}".`;
        warnings.push({ channelId: cid, code: 'DUPLICATE_URL', message: msg });
        issues.push({ level: 'warning', code: 'DUPLICATE_URL', message: msg });
      } else {
        urlSeen.set(normUrl, { id: cid, name: ch.name });
      }
    }

    const normName = sanitizeText(ch.name || '', 160).toLowerCase();
    if (normName) {
      if (nameSeen.has(normName)) {
        duplicateNames.push({ channelId: cid, firstId: nameSeen.get(normName), name: ch.name });
      } else {
        nameSeen.set(normName, cid);
      }
    }

    if (issues.length) itemIssues[cid] = issues;
  }

  if (enabledCount === 0) {
    warnings.push({ code: 'NO_ENABLED_CHANNELS', message: 'Playlist has zero enabled channels to publish.' });
  }

  if (uncategorizedCount > 0) {
    warnings.push({
      code: 'UNCATEGORIZED_CHANNELS',
      message: `${uncategorizedCount} channel(s) are currently in Uncategorized.`
    });
  }

  return {
    ok: errors.length === 0,
    headerValid: true,
    encodingValid: true,
    summary: {
      total: list.length,
      enabledCount,
      disabledCount,
      errorCount: errors.length,
      warningCount: warnings.length,
      duplicateUrlsCount: duplicateUrls.length,
      duplicateNamesCount: duplicateNames.length,
      uncategorizedCount
    },
    errors: errors.slice(0, 200),
    warnings: warnings.slice(0, 200),
    duplicateUrls: duplicateUrls.slice(0, 100),
    duplicateNames: duplicateNames.slice(0, 100),
    itemIssues
  };
}

export function deriveCategoriesFromChannels(existingCategories = [], channels = []) {
  const byName = new Map();
  let order = 0;
  for (const c of Array.isArray(existingCategories) ? existingCategories : []) {
    const name = sanitizeText(c && c.name, 80);
    if (!name) continue;
    const key = name.toLowerCase();
    if (byName.has(key)) continue;
    byName.set(key, {
      id: sanitizeText(c.id || '', 64) || makeStableId('cat'),
      name,
      logoUrl: String(c.logoUrl || '').trim().slice(0, 600),
      sortOrder: order++
    });
  }
  for (const ch of Array.isArray(channels) ? channels : []) {
    const name = sanitizeText(ch && ch.groupTitle, 80) || 'Uncategorized';
    const key = name.toLowerCase();
    if (!byName.has(key)) {
      byName.set(key, {
        id: makeStableId('cat'),
        name,
        logoUrl: '',
        sortOrder: order++
      });
    }
  }
  return Array.from(byName.values()).map((c, idx) => ({ ...c, sortOrder: idx }));
}

export function packChannelChunks(channels = [], chunkSize = CHANNELS_PER_CHUNK) {
  const list = Array.isArray(channels) ? channels : [];
  const chunks = [];
  for (let i = 0; i < list.length; i += chunkSize) {
    const slice = list.slice(i, i + chunkSize).map((ch, localIdx) =>
      normalizeChannelRecord(ch, i + localIdx)
    );
    chunks.push({
      chunkIndex: Math.floor(i / chunkSize),
      count: slice.length,
      itemsJson: JSON.stringify(slice)
    });
  }
  return chunks;
}

export function unpackChannelChunks(chunkDocs = []) {
  const sorted = (Array.isArray(chunkDocs) ? chunkDocs : [])
    .slice()
    .sort((a, b) => (Number(a.chunkIndex) || 0) - (Number(b.chunkIndex) || 0));
  const out = [];
  for (const doc of sorted) {
    if (!doc || typeof doc.itemsJson !== 'string') continue;
    try {
      const parsed = JSON.parse(doc.itemsJson);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          out.push(normalizeChannelRecord(item, out.length));
        }
      }
    } catch (_) {}
  }
  return out.map((ch, idx) => ({ ...ch, sortOrder: Number.isFinite(Number(ch.sortOrder)) ? ch.sortOrder : idx }));
}
