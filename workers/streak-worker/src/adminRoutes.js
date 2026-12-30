import {
  toUtcDateKey,
  validateConfigInput,
  calculateStackedExpiration,
  calculateRevokedExpiration
} from './streakLogic.js';
import { sendTelegramAlert } from './telegram.js';
import { registerTelegramWebhook } from './telegramBot.js';
import { invalidateHybridCache, isRedisConfigured } from './hybridCache.js';
import { handleVaultRoute, resolveAlertDispatchConfig, dispatchTelegramEvent } from './vaultRoutes.js';
import { handleSupportRoute } from './supportRoutes.js';
import { handleRoadmapRoute } from './roadmapRoutes.js';
import { listCapabilities } from './roadmapLogic.js';
import { handlePlaylistAdminRoute } from './playlistRoutes.js';
import { handleReferralAdminRoute } from './referralRoutes.js';

export const ROLE_LEVEL = {
  analyst: 1,
  developer: 1,
  moderator: 2,
  admin: 3,
  owner: 4
};

export const DEFAULT_ADS_CONTROL = {
  vastEnabled: false,
  waterfallEnabled: true,
  rewardedEnabled: true,
  frequencyCapPerHour: 4,
  cooldownMinutes: 10,
  adFreeRewardMinutes: 15,
  providers: []
};

export const DEFAULT_PLATFORM_CONFIG = {
  maintenanceMode: false,
  maintenanceMessage: '',
  maintenanceStartMs: 0,
  maintenanceUntilMs: 0,
  registrationEnabled: true,
  publicStatusEnabled: true,
  telegramAlertsEnabled: true,
  aiAssistantEnabled: false
};

export function isMaintenanceActiveNow(platformCfg, nowMs = Date.now()) {
  if (!platformCfg || !platformCfg.maintenanceMode) return false;
  const startMs = Number(platformCfg.maintenanceStartMs || 0);
  const untilMs = Number(platformCfg.maintenanceUntilMs || 0);
  if (Number.isFinite(startMs) && startMs > 0 && nowMs < startMs) return false;
  if (Number.isFinite(untilMs) && untilMs > 0 && nowMs >= untilMs) return false;
  return true;
}

export function normalizeRole(raw) {
  const r = String(raw || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(ROLE_LEVEL, r) ? r : '';
}

export function hasRequiredRole(actualRole, requiredRole) {
  const a = ROLE_LEVEL[normalizeRole(actualRole)] || 0;
  const b = ROLE_LEVEL[normalizeRole(requiredRole)] || 99;
  return a >= b;
}

export function isSafeHttpsVastUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s || s.length > 600) return false;
  let parsed;
  try {
    parsed = new URL(s);
  } catch (_) {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  if (host.startsWith('[') || host.includes(':')) return false;
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 192 && b === 168) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a >= 224) return false;
  }
  return true;
}

export function parseVastXmlSummary(xmlRaw) {
  const xml = String(xmlRaw || '');
  const versionMatch = xml.match(/<VAST[^>]*version\s*=\s*["']([^"']{1,16})["']/i);
  const adCount = (xml.match(/<Ad[\s>]/gi) || []).length;
  const linearCount = (xml.match(/<Linear[\s>]/gi) || []).length;
  const nonLinearCount = (xml.match(/<NonLinear[\s>]/gi) || []).length;
  const wrapperCount = (xml.match(/<Wrapper[\s>]/gi) || []).length;
  const mediaFileCount = (xml.match(/<MediaFile[\s>]/gi) || []).length;
  const impressionCount = (xml.match(/<Impression[\s>]/gi) || []).length;
  const hasErrorTag = /<Error[\s>]/i.test(xml);
  const durationMatch = xml.match(/<Duration>\s*([0-9:.]{4,16})\s*<\/Duration>/i);
  const isVast = /<VAST[\s>]/i.test(xml);

  return {
    isValidVast: isVast,
    version: versionMatch ? versionMatch[1] : '',
    adCount,
    linearCount,
    nonLinearCount,
    wrapperCount,
    mediaFileCount,
    impressionCount,
    duration: durationMatch ? durationMatch[1] : '',
    hasErrorTag,
    bytes: xml.length
  };
}

function clampInt(val, min, max, fallback) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function validateAdsControlInput(input) {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid ADsWEB configuration payload.' };
  }
  const providersIn = Array.isArray(input.providers) ? input.providers : [];
  if (providersIn.length > 12) {
    return { ok: false, error: 'Maximum 12 VAST providers allowed.' };
  }
  const providers = [];
  for (let i = 0; i < providersIn.length; i++) {
    const p = providersIn[i] || {};
    const name = String(p.name || '').trim().slice(0, 64);
    const url = String(p.url || '').trim();
    if (!name) return { ok: false, error: `Provider #${i + 1} requires a name.` };
    if (!isSafeHttpsVastUrl(url)) {
      return { ok: false, error: `Provider "${name}" must use a valid public https:// VAST URL.` };
    }
    const id = String(p.id || `prov_${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || `prov_${i + 1}`;
    providers.push({
      id,
      name,
      url,
      priority: clampInt(p.priority, 1, 99, i + 1),
      timeoutMs: clampInt(p.timeoutMs, 1000, 30000, 5000),
      enabled: Boolean(p.enabled)
    });
  }
  providers.sort((a, b) => a.priority - b.priority);
  return {
    ok: true,
    value: {
      vastEnabled: Boolean(input.vastEnabled),
      waterfallEnabled: Boolean(input.waterfallEnabled),
      rewardedEnabled: Boolean(input.rewardedEnabled),
      frequencyCapPerHour: clampInt(input.frequencyCapPerHour, 0, 60, 4),
      cooldownMinutes: clampInt(input.cooldownMinutes, 0, 1440, 10),
      adFreeRewardMinutes: clampInt(input.adFreeRewardMinutes, 1, 1440, 15),
      providers
    }
  };
}

function sanitizeEpochMs(val) {
  if (val === null || val === undefined || val === '' || val === 0 || val === '0') return 0;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // Reasonable UTC window (2024 - 2100)
  const minMs = Date.UTC(2024, 0, 1);
  const maxMs = Date.UTC(2100, 0, 1);
  if (n < minMs || n > maxMs) return 0;
  return Math.floor(n);
}

export function validatePlatformConfigInput(input) {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid platform configuration payload.' };
  }
  const maintenanceStartMs = sanitizeEpochMs(input.maintenanceStartMs);
  const maintenanceUntilMs = sanitizeEpochMs(input.maintenanceUntilMs);
  if (maintenanceStartMs > 0 && maintenanceUntilMs > 0 && maintenanceUntilMs <= maintenanceStartMs) {
    return { ok: false, error: 'Maintenance end time must be after start time.' };
  }
  return {
    ok: true,
    value: {
      maintenanceMode: Boolean(input.maintenanceMode),
      maintenanceMessage: String(input.maintenanceMessage || '').trim().slice(0, 240),
      maintenanceStartMs,
      maintenanceUntilMs,
      registrationEnabled: Boolean(input.registrationEnabled),
      publicStatusEnabled: Boolean(input.publicStatusEnabled),
      telegramAlertsEnabled: Boolean(input.telegramAlertsEnabled),
      aiAssistantEnabled: Boolean(input.aiAssistantEnabled)
    }
  };
}

function extractUidFromPath(docName, marker) {
  const parts = String(docName || '').split('/');
  const idx = parts.indexOf(marker);
  return idx >= 0 && parts[idx + 1] ? parts[idx + 1] : '';
}

function tsToIso(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return new Date(val).toISOString();
  if (val && typeof val.seconds === 'number') return new Date(val.seconds * 1000).toISOString();
  return '';
}

async function safeSettled(promise, fallback) {
  try {
    return await promise;
  } catch (_) {
    return fallback;
  }
}

export async function resolveAdminRole(decoded, fs, bootstrapEmail) {
  if (!decoded || !decoded.uid) return null;
  if (decoded.email === bootstrapEmail && decoded.email_verified === true) {
    return { role: 'owner', source: 'bootstrap', email: decoded.email };
  }
  const snap = await fs.getDocument(`admins/${decoded.uid}`);
  if (!snap.exists) return null;
  const d = snap.data() || {};
  return {
    role: normalizeRole(d.role) || 'admin',
    source: 'firestore',
    email: d.email || decoded.email || '',
    label: d.label || ''
  };
}

export async function loadPlatformConfig(fs) {
  if (!fs || !fs.configured) return { ...DEFAULT_PLATFORM_CONFIG, maintenanceActive: false };
  const snap = await safeSettled(fs.getDocument('systemConfig/platform'), null);
  const merged = !snap || !snap.exists
    ? { ...DEFAULT_PLATFORM_CONFIG }
    : { ...DEFAULT_PLATFORM_CONFIG, ...(snap.data() || {}) };
  return { ...merged, maintenanceActive: isMaintenanceActiveNow(merged) };
}

export async function loadAdsControl(fs) {
  if (!fs || !fs.configured) return { ...DEFAULT_ADS_CONTROL };
  const snap = await safeSettled(fs.getDocument('systemConfig/adsControl'), null);
  if (!snap || !snap.exists) return { ...DEFAULT_ADS_CONTROL };
  return { ...DEFAULT_ADS_CONTROL, ...(snap.data() || {}) };
}

export function sanitizePublicAdsConfig(adsConfig) {
  const cfg = { ...DEFAULT_ADS_CONTROL, ...(adsConfig || {}) };
  const providers = (Array.isArray(cfg.providers) ? cfg.providers : [])
    .filter((p) => p && p.enabled && isSafeHttpsVastUrl(p.url))
    .map((p) => ({
      id: String(p.id || '').slice(0, 40),
      name: String(p.name || '').slice(0, 64),
      url: String(p.url || '').trim(),
      priority: Number(p.priority || 1),
      timeoutMs: clampInt(p.timeoutMs, 1000, 30000, 5000)
    }))
    .sort((a, b) => a.priority - b.priority);
  return {
    vastEnabled: Boolean(cfg.vastEnabled),
    waterfallEnabled: Boolean(cfg.waterfallEnabled),
    rewardedEnabled: Boolean(cfg.rewardedEnabled),
    frequencyCapPerHour: clampInt(cfg.frequencyCapPerHour, 0, 60, 4),
    cooldownMinutes: clampInt(cfg.cooldownMinutes, 0, 1440, 10),
    adFreeRewardMinutes: clampInt(cfg.adFreeRewardMinutes, 1, 1440, 15),
    providers
  };
}

async function probeUrl(label, url, { followRedirects = true } = {}) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: followRedirects ? 'follow' : 'manual',
      headers: { 'User-Agent': 'IPSTV-Core-Monitor/1.0' },
      signal: controller.signal
    });
    const latencyMs = Date.now() - started;
    const finalUrl = String(res.url || '');
    const loc = String(res.headers.get('location') || '');
    const isAccessRedirect =
      /cloudflareaccess\.com/i.test(loc) ||
      /cloudflareaccess\.com/i.test(finalUrl);
    const sameZoneBlocked = !res.ok && (res.status === 404 || res.status === 522 || res.status === 530 || res.status === 403);
    return {
      label,
      url,
      status: res.ok ? 'operational' : (isAccessRedirect ? 'protected' : 'degraded'),
      httpStatus: res.status,
      latencyMs,
      needsClientProbe: sameZoneBlocked && !isAccessRedirect,
      detail: isAccessRedirect
        ? 'Protected by Cloudflare Access'
        : (res.ok ? `HTTP ${res.status}` : `HTTP ${res.status}${sameZoneBlocked ? ' (retrying from browser)' : ''}`)
    };
  } catch (err) {
    return {
      label,
      url,
      status: 'down',
      httpStatus: 0,
      latencyMs: Date.now() - started,
      needsClientProbe: true,
      detail: err && err.name === 'AbortError' ? 'Timeout (>5s)' : 'Unreachable'
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function handleAdminRoute({
  route,
  request,
  body,
  decoded,
  uid,
  env,
  fs,
  corsHeaders,
  jsonResponse,
  bootstrapEmail,
  telegramConfigured,
  loadStreakConfig,
  emitAdminAlert,
  writeAuditLog,
  pushUserNotification
}) {
  const adminInfo = await resolveAdminRole(decoded, fs, bootstrapEmail);
  if (!adminInfo) {
    return jsonResponse({ ok: false, error: 'Verified Admin access required.', uid }, 403, corsHeaders);
  }

  const requireRole = (minRole) => {
    if (!hasRequiredRole(adminInfo.role, minRole)) {
      return jsonResponse(
        { ok: false, error: `Role "${minRole}" or higher is required (current: "${adminInfo.role}").` },
        403,
        corsHeaders
      );
    }
    return null;
  };

  if (route.startsWith('/admin/vault/')) {
    return handleVaultRoute({
      route,
      request,
      body,
      decoded,
      uid,
      env,
      fs,
      corsHeaders,
      jsonResponse,
      requireRole,
      writeAuditLog
    });
  }

  if (route.startsWith('/admin/support/')) {
    return handleSupportRoute({
      route,
      request,
      body,
      decoded,
      uid,
      env,
      fs,
      corsHeaders,
      jsonResponse,
      requireRole,
      writeAuditLog
    });
  }

  if (route.startsWith('/admin/roadmap/')) {
    return handleRoadmapRoute({
      route,
      request,
      body,
      decoded,
      uid,
      env,
      fs,
      corsHeaders,
      jsonResponse,
      adminInfo,
      writeAuditLog
    });
  }

  if (route.startsWith('/admin/playlists')) {
    const urlObj = new URL(request.url);
    return handlePlaylistAdminRoute({
      route,
      request,
      urlObj,
      body,
      decoded,
      uid,
      env,
      fs,
      corsHeaders,
      jsonResponse,
      requireRole,
      writeAuditLog
    });
  }

  if (route.startsWith('/admin/referrals/')) {
    return handleReferralAdminRoute({
      route,
      request,
      body,
      decoded,
      uid,
      env,
      fs,
      corsHeaders,
      jsonResponse,
      requireRole,
      writeAuditLog,
      emitAdminAlert,
      pushUserNotification
    });
  }

  if (request.method === 'GET' && route === '/admin/overview') {
    const nowMs = Date.now();
    const todayUtc = toUtcDateKey(nowMs);

    const [
      config,
      adsSnap,
      platformSnap,
      pubMetricsSnap,
      trafficSnap,
      bucketDocs,
      liveEvDocs,
      channelDocs,
      adUnlockDocs,
      userDocs,
      streakDocs,
      rewardDocs,
      entDocs,
      adminDocs,
      notifDocs,
      logDocs,
      aiPoolDocs
    ] = await Promise.all([
      safeSettled(loadStreakConfig(fs), null),
      safeSettled(fs.getDocument('systemConfig/adsControl'), { exists: false, data: () => null }),
      safeSettled(fs.getDocument('systemConfig/platform'), { exists: false, data: () => null }),
      safeSettled(fs.getDocument('public_metrics/live'), { exists: false, data: () => null }),
      safeSettled(fs.getDocument('traffic_metrics/live'), { exists: false, data: () => null }),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'activity_buckets' }], limit: 200 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'live_event_logs' }], orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }], limit: 60 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'channel_stats' }], limit: 60 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'ad_unlocks' }], limit: 200 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'users' }], limit: 100 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'engagement', allDescendants: true }], limit: 100 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'rewardHistory', allDescendants: true }], limit: 120 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'entitlements', allDescendants: true }], limit: 100 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'admins' }], limit: 50 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'adminNotifications' }], orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }], limit: 40 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'auditLogs' }], orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }], limit: 60 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'ai_knowledge_pool' }], limit: 50 } }), [])
    ]);

    const publicMetrics = pubMetricsSnap && pubMetricsSnap.exists ? (pubMetricsSnap.data() || {}) : {};
    const trafficMetrics = trafficSnap && trafficSnap.exists ? (trafficSnap.data() || {}) : {};
    const adsConfig = adsSnap && adsSnap.exists ? { ...DEFAULT_ADS_CONTROL, ...(adsSnap.data() || {}) } : { ...DEFAULT_ADS_CONTROL };
    const platformConfig = platformSnap && platformSnap.exists ? { ...DEFAULT_PLATFORM_CONFIG, ...(platformSnap.data() || {}) } : { ...DEFAULT_PLATFORM_CONFIG };

    // Build unified user map from users, engagement, entitlements, rewardHistory
    const userMap = new Map();
    const ensureUser = (uId) => {
      if (!userMap.has(uId)) {
        userMap.set(uId, {
          uid: uId,
          provider: uId.startsWith('tg_') ? 'telegram' : 'firebase',
          platform: '',
          createdAt: '',
          lastSeenAt: '',
          currentStreak: 0,
          longestStreak: 0,
          totalActiveDays: 0,
          lastCheckInDate: '',
          freezeAvailable: 0,
          status: 'new',
          preferredClaimMode: config ? config.defaultClaimMode : 'manual',
          adFreeActive: false,
          adFreeExpiresAtMs: 0,
          rewardsCount: 0
        });
      }
      return userMap.get(uId);
    };

    for (const docSnap of userDocs) {
      const d = docSnap.data() || {};
      const u = ensureUser(docSnap.id);
      u.platform = String(d.platform || '');
      u.createdAt = tsToIso(d.createdAt);
      u.lastSeenAt = tsToIso(d.lastSeenAt);
    }

    let activeStreaks = 0;
    let checkInsToday = 0;
    for (const docSnap of streakDocs) {
      const uId = extractUidFromPath(docSnap.name, 'users');
      if (!uId) continue;
      const d = docSnap.data() || {};
      const u = ensureUser(uId);
      u.currentStreak = Number(d.currentStreak || 0);
      u.longestStreak = Number(d.longestStreak || 0);
      u.totalActiveDays = Number(d.totalActiveDays || 0);
      u.lastCheckInDate = String(d.lastCheckInDate || '');
      u.freezeAvailable = Number(d.freezeAvailable || 0);
      u.status = String(d.status || 'new');
      u.preferredClaimMode = String(d.preferredClaimMode || u.preferredClaimMode);
      if (u.currentStreak > 0) activeStreaks += 1;
      if (u.lastCheckInDate === todayUtc) checkInsToday += 1;
    }

    let activeAdFreeCount = 0;
    for (const docSnap of entDocs) {
      const uId = extractUidFromPath(docSnap.name, 'users');
      if (!uId) continue;
      const d = docSnap.data() || {};
      const expMs = Number(d.expiresAtMs || 0);
      const isActive = Boolean(d.isActive) && expMs > nowMs;
      const u = ensureUser(uId);
      u.adFreeActive = isActive;
      u.adFreeExpiresAtMs = expMs;
      if (isActive) activeAdFreeCount += 1;
    }

    let totalAdFreeMinutes = 0;
    let flaggedClaimsCount = 0;
    const rewards = [];
    for (const docSnap of rewardDocs) {
      const uId = extractUidFromPath(docSnap.name, 'users');
      const d = docSnap.data() || {};
      const mins = Number(d.bonusMinutes || 0);
      const status = String(d.status || '');
      if (status !== 'revoked') totalAdFreeMinutes += mins;
      else flaggedClaimsCount += 1;
      if (uId && userMap.has(uId)) userMap.get(uId).rewardsCount += 1;
      rewards.push({
        id: docSnap.id,
        uid: uId,
        milestoneDay: Number(d.milestoneDay || 0),
        bonusMinutes: mins,
        status,
        source: String(d.source || 'streak'),
        revokedReason: String(d.revokedReason || ''),
        createdAt: tsToIso(d.createdAt || d.updatedAt)
      });
    }
    rewards.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    let recordedUnlockValue = 0;
    const unlockStats = { total: adUnlockDocs.length, valued: 0, nonValued: 0, pending: 0, simulated: 0 };
    for (const docSnap of adUnlockDocs) {
      const d = docSnap.data() || {};
      const price = Number(d.estimatedPrice || 0);
      if (Number.isFinite(price) && price > 0) recordedUnlockValue += price;
      const t = String(d.rewardEventType || '');
      if (t === 'valued') unlockStats.valued += 1;
      else if (t === 'non_valued') unlockStats.nonValued += 1;
      else if (t === 'pending') unlockStats.pending += 1;
      else if (t === 'simulated') unlockStats.simulated += 1;
    }

    const users = Array.from(userMap.values()).sort((a, b) => (b.lastSeenAt || b.createdAt || '').localeCompare(a.lastSeenAt || a.createdAt || ''));

    const buckets = bucketDocs
      .map((b) => {
        const d = b.data() || {};
        return {
          bucketKey: String(d.bucketKey || b.id),
          bucketIso: String(d.bucketIso || ''),
          totalEvents: Number(d.totalEvents || 0),
          pageViews: Number(d.pageViews || 0),
          streamPlays: Number(d.streamPlays || 0),
          downloads: Number(d.downloads || 0),
          signIns: Number(d.signIns || 0),
          activeSessions: Number(d.activeSessions || 0)
        };
      })
      .sort((a, b) => a.bucketIso.localeCompare(b.bucketIso));

    const channels = channelDocs
      .map((c) => {
        const d = c.data() || {};
        return {
          id: c.id,
          channelName: String(d.channelName || c.id),
          group: String(d.group || 'General'),
          mediaType: String(d.mediaType || 'live'),
          activeViewers: Number(d.activeViewers || 0),
          totalViews: Number(d.totalViews || 0),
          peakViewers: Number(d.peakViewers || 0),
          androidViewers: Number(d.androidViewers || 0),
          webViewers: Number(d.webViewers || 0),
          desktopViewers: Number(d.desktopViewers || 0)
        };
      })
      .sort((a, b) => b.totalViews - a.totalViews);

    const admins = [
      {
        uid: 'bootstrap-owner',
        email: bootstrapEmail,
        label: 'Bootstrap Owner',
        role: 'owner',
        status: 'active',
        source: 'bootstrap'
      },
      ...adminDocs.map((a) => {
        const d = a.data() || {};
        return {
          uid: a.id,
          email: String(d.email || ''),
          label: String(d.label || a.id),
          role: normalizeRole(d.role) || 'admin',
          status: String(d.status || 'active'),
          source: 'firestore',
          assignedBy: String(d.assignedBy || ''),
          updatedAt: tsToIso(d.updatedAt)
        };
      })
    ];

    const liveEvents = liveEvDocs.map((e) => {
      const d = e.data() || {};
      return {
        id: e.id,
        eventType: String(d.eventType || 'event'),
        route: String(d.route || ''),
        label: String(d.label || ''),
        detail: String(d.detail || ''),
        platform: String(d.platform || ''),
        createdAt: tsToIso(d.createdAt)
      };
    });

    const latestBucket = buckets.length > 0 ? buckets[buckets.length - 1] : null;
    const onlineSessions = latestBucket ? latestBucket.activeSessions : 0;
    const totalUsers = Math.max(Number(publicMetrics.totalUsers || 0), users.length);

    return jsonResponse(
      {
        ok: true,
        runtime: 'cloudflare-worker',
        serverTimeMs: nowMs,
        utcDate: todayUtc,
        caller: {
          uid,
          email: decoded.email || '',
          role: adminInfo.role,
          source: adminInfo.source,
          capabilities: listCapabilities(adminInfo.role)
        },
        securityStatus: {
          telegramConfigured: Boolean(telegramConfigured),
          oidcConfigured: Boolean(String(env.TELEGRAM_OIDC_CLIENT_ID || '').trim() && String(env.TELEGRAM_OIDC_CLIENT_SECRET || '').trim()),
          webhookSecretConfigured: Boolean(String(env.TELEGRAM_WEBHOOK_SECRET || '').trim()),
          redisConfigured: isRedisConfigured(env),
          edgeCacheEnabled: true,
          bootstrapAdminEmail: bootstrapEmail
        },
        stats: {
          totalUsers,
          trackedUsers: streakDocs.length,
          onlineSessions,
          activeStreaks,
          checkInsToday,
          activeAdFreeCount,
          rewardsIssuedCount: rewardDocs.length,
          totalAdFreeHours: Math.round((totalAdFreeMinutes / 60) * 10) / 10,
          flaggedClaimsCount,
          recordedUnlockValue: Math.round(recordedUnlockValue * 100) / 100,
          aiPoolCount: aiPoolDocs.length
        },
        publicMetrics,
        trafficMetrics,
        buckets,
        channels,
        unlockStats,
        users,
        rewards,
        liveEvents,
        admins,
        config,
        adsConfig,
        platformConfig,
        notifications: notifDocs.map((d) => ({ id: d.id, ...d.data(), createdAt: tsToIso((d.data() || {}).createdAt) })),
        auditLogs: logDocs.map((d) => ({ id: d.id, ...d.data(), createdAt: tsToIso((d.data() || {}).createdAt) }))
      },
      200,
      corsHeaders
    );
  }

  // Paginated User Directory using batched Firestore reads (eliminates N+1 queries)
  if (request.method === 'GET' && route === '/admin/users') {
    const urlObj = new URL(request.url);
    const limit = clampInt(urlObj.searchParams.get('limit'), 1, 100, 25);
    const cursor = clampInt(urlObj.searchParams.get('cursor'), 0, 10000, 0);
    const providerFilter = String(urlObj.searchParams.get('provider') || 'all').toLowerCase();
    const query = String(urlObj.searchParams.get('q') || '').trim().toLowerCase();
    const nowMs = Date.now();

    const [config, userDocs] = await Promise.all([
      safeSettled(loadStreakConfig(fs), null),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'users' }], limit: 250 } }), [])
    ]);

    const uids = userDocs.map((d) => d.id).filter(Boolean);
    const streakPaths = uids.map((uId) => `users/${uId}/engagement/streak`);
    const entPaths = uids.map((uId) => `users/${uId}/entitlements/adFree`);

    let streakSnaps = [];
    let entSnaps = [];
    if (uids.length > 0 && typeof fs.batchGet === 'function') {
      [streakSnaps, entSnaps] = await Promise.all([
        safeSettled(fs.batchGet(streakPaths), []),
        safeSettled(fs.batchGet(entPaths), [])
      ]);
    } else if (uids.length > 0) {
      [streakSnaps, entSnaps] = await Promise.all([
        safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'engagement', allDescendants: true }], limit: 250 } }), []),
        safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'entitlements', allDescendants: true }], limit: 250 } }), [])
      ]);
    }

    const streakByUid = new Map();
    for (const s of streakSnaps) {
      const uId = extractUidFromPath(s && s.name, 'users');
      if (uId && s && s.exists !== false && s.data()) streakByUid.set(uId, s.data());
    }
    const entByUid = new Map();
    for (const e of entSnaps) {
      const uId = extractUidFromPath(e && e.name, 'users');
      if (uId && e && e.exists !== false && e.data()) entByUid.set(uId, e.data());
    }

    const allUsers = userDocs.map((docSnap) => {
      const uId = docSnap.id;
      const d = docSnap.data() || {};
      const st = streakByUid.get(uId) || {};
      const ent = entByUid.get(uId) || {};
      const expMs = Number(ent.expiresAtMs || 0);
      return {
        uid: uId,
        provider: uId.startsWith('tg_') ? 'telegram' : 'firebase',
        platform: String(d.platform || ''),
        createdAt: tsToIso(d.createdAt),
        lastSeenAt: tsToIso(d.lastSeenAt),
        currentStreak: Number(st.currentStreak || 0),
        longestStreak: Number(st.longestStreak || 0),
        totalActiveDays: Number(st.totalActiveDays || 0),
        lastCheckInDate: String(st.lastCheckInDate || ''),
        freezeAvailable: Number(st.freezeAvailable || 0),
        status: String(st.status || 'new'),
        preferredClaimMode: String(st.preferredClaimMode || (config ? config.defaultClaimMode : 'manual')),
        adFreeActive: Boolean(ent.isActive) && expMs > nowMs,
        adFreeExpiresAtMs: expMs
      };
    }).sort((a, b) => (b.lastSeenAt || b.createdAt || '').localeCompare(a.lastSeenAt || a.createdAt || ''));

    const filtered = allUsers.filter((u) => {
      if (providerFilter !== 'all' && u.provider !== providerFilter) return false;
      if (!query) return true;
      return `${u.uid} ${u.platform} ${u.provider} ${u.status}`.toLowerCase().includes(query);
    });
    const pageItems = filtered.slice(cursor, cursor + limit);
    const hasMore = cursor + pageItems.length < filtered.length;
    return jsonResponse(
      {
        ok: true,
        users: pageItems,
        total: filtered.length,
        limit,
        cursor,
        nextCursor: hasMore ? cursor + pageItems.length : null,
        hasMore
      },
      200,
      corsHeaders
    );
  }

  // Paginated Immutable Audit Logs
  if (request.method === 'GET' && route === '/admin/audit-logs') {
    const urlObj = new URL(request.url);
    const limit = clampInt(urlObj.searchParams.get('limit'), 1, 100, 25);
    const cursor = clampInt(urlObj.searchParams.get('cursor'), 0, 10000, 0);
    const query = String(urlObj.searchParams.get('q') || '').trim().toLowerCase();
    const fetchCap = Math.min(300, cursor + limit + 60);

    const logDocs = await safeSettled(
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'auditLogs' }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: fetchCap
        }
      }),
      []
    );
    const allLogs = logDocs
      .map((d) => ({ id: d.id, ...(d.data() || {}), createdAt: tsToIso((d.data() || {}).createdAt) }))
      .filter((l) => {
        if (!query) return true;
        return `${l.action || ''} ${l.actorEmail || ''} ${l.actorUid || ''} ${l.targetUid || ''} ${l.detail || ''} ${l.reason || ''}`.toLowerCase().includes(query);
      });
    const pageItems = allLogs.slice(cursor, cursor + limit);
    const hasMore = cursor + pageItems.length < allLogs.length;
    return jsonResponse(
      {
        ok: true,
        auditLogs: pageItems,
        total: allLogs.length,
        limit,
        cursor,
        nextCursor: hasMore ? cursor + pageItems.length : null,
        hasMore
      },
      200,
      corsHeaders
    );
  }

  // Paginated Live Event Logs
  if (request.method === 'GET' && route === '/admin/events') {
    const urlObj = new URL(request.url);
    const limit = clampInt(urlObj.searchParams.get('limit'), 1, 100, 25);
    const cursor = clampInt(urlObj.searchParams.get('cursor'), 0, 10000, 0);
    const eventType = String(urlObj.searchParams.get('eventType') || 'all').trim();
    const fetchCap = Math.min(300, cursor + limit + 60);

    const evDocs = await safeSettled(
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'live_event_logs' }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: fetchCap
        }
      }),
      []
    );
    const allEvents = evDocs
      .map((e) => {
        const d = e.data() || {};
        return {
          id: e.id,
          eventType: String(d.eventType || 'event'),
          route: String(d.route || ''),
          label: String(d.label || ''),
          detail: String(d.detail || ''),
          platform: String(d.platform || ''),
          createdAt: tsToIso(d.createdAt)
        };
      })
      .filter((ev) => !eventType || eventType === 'all' || ev.eventType === eventType);
    const pageItems = allEvents.slice(cursor, cursor + limit);
    const hasMore = cursor + pageItems.length < allEvents.length;
    return jsonResponse(
      {
        ok: true,
        liveEvents: pageItems,
        total: allEvents.length,
        limit,
        cursor,
        nextCursor: hasMore ? cursor + pageItems.length : null,
        hasMore
      },
      200,
      corsHeaders
    );
  }

  if (request.method === 'POST' && route === '/admin/config') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const validation = validateConfigInput(body);
    if (!validation.ok) return jsonResponse({ ok: false, error: validation.error }, 400, corsHeaders);
    await fs.setDocument(
      'systemConfig/streakRewards',
      { ...validation.value, updatedBy: decoded.email || uid },
      { serverTimestampFields: ['updatedAt'] }
    );
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'config_updated',
      detail: `enabled=${validation.value.enabled}, minSec=${validation.value.minSessionSeconds}, freeze=${validation.value.weeklyFreezeLimit}, mode=${validation.value.defaultClaimMode}`
    }).catch(() => {});
    await emitAdminAlert(fs, env, {
      severity: 'info',
      type: 'config_change',
      title: 'Streak Config Updated',
      message: `Updated by ${decoded.email || uid}.`,
      notifyTelegram: true
    }).catch(() => {});
    await invalidateHybridCache(['public-config', 'config', 'roadmap-external'], { originUrl: request.url, env }).catch(() => {});
    return jsonResponse({ ok: true, config: validation.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/ads-config') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const validation = validateAdsControlInput(body);
    if (!validation.ok) return jsonResponse({ ok: false, error: validation.error }, 400, corsHeaders);
    await fs.setDocument(
      'systemConfig/adsControl',
      { ...validation.value, updatedBy: decoded.email || uid },
      { serverTimestampFields: ['updatedAt'] }
    );
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'ads_config_updated',
      detail: `vast=${validation.value.vastEnabled}, providers=${validation.value.providers.length}, cap=${validation.value.frequencyCapPerHour}/hr`
    }).catch(() => {});
    await invalidateHybridCache(['public-config', 'config', 'roadmap-external'], { originUrl: request.url, env }).catch(() => {});
    return jsonResponse({ ok: true, adsConfig: validation.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/vast-inspect') {
    const denied = requireRole('admin');
    if (denied) return denied;
    let xml = '';
    const rawXml = String(body.xml || '').trim();
    const rawUrl = String(body.url || '').trim();
    if (rawXml) {
      if (rawXml.length > 65536) {
        return jsonResponse({ ok: false, error: 'XML payload exceeds 64 KB limit.' }, 413, corsHeaders);
      }
      xml = rawXml;
    } else if (rawUrl) {
      if (!isSafeHttpsVastUrl(rawUrl)) {
        return jsonResponse({ ok: false, error: 'Only public https:// URLs are allowed for VAST inspection.' }, 400, corsHeaders);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(rawUrl, { method: 'GET', redirect: 'manual', signal: controller.signal });
        if (!res.ok) {
          return jsonResponse({ ok: false, error: `Upstream VAST endpoint returned HTTP ${res.status}.` }, 502, corsHeaders);
        }
        xml = (await res.text()).slice(0, 65536);
      } catch (err) {
        return jsonResponse({ ok: false, error: err && err.name === 'AbortError' ? 'VAST fetch timed out.' : 'Could not fetch VAST URL.' }, 502, corsHeaders);
      } finally {
        clearTimeout(timer);
      }
    } else {
      return jsonResponse({ ok: false, error: 'Provide either a VAST HTTPS URL or raw XML.' }, 400, corsHeaders);
    }
    return jsonResponse({ ok: true, summary: parseVastXmlSummary(xml) }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/platform-config') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const validation = validatePlatformConfigInput(body);
    if (!validation.ok) return jsonResponse({ ok: false, error: validation.error }, 400, corsHeaders);
    await fs.setDocument(
      'systemConfig/platform',
      { ...validation.value, updatedBy: decoded.email || uid },
      { serverTimestampFields: ['updatedAt'] }
    );
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'platform_config_updated',
      detail: `maintenance=${validation.value.maintenanceMode}, reg=${validation.value.registrationEnabled}, status=${validation.value.publicStatusEnabled}`
    }).catch(() => {});
    await invalidateHybridCache(['public-config', 'config', 'roadmap-external'], { originUrl: request.url, env }).catch(() => {});
    return jsonResponse({ ok: true, platformConfig: validation.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/grant-reward') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const targetUid = String(body.targetUid || '').trim();
    const bonusMinutes = Math.floor(Number(body.bonusMinutes || 0));
    const reason = String(body.reason || '').trim().slice(0, 240);
    if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(targetUid) || bonusMinutes < 1 || bonusMinutes > 10080 || reason.length < 3) {
      return jsonResponse({ ok: false, error: 'Valid targetUid, bonusMinutes (1-10080), and reason (>=3 chars) required.' }, 400, corsHeaders);
    }
    const nowMs = Date.now();
    const rewardId = `adm_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
    const entPath = `users/${targetUid}/entitlements/adFree`;
    const rewardPath = `users/${targetUid}/rewardHistory/${rewardId}`;

    const result = await fs.runTransaction(async (tx) => {
      const entSnap = await tx.get(entPath);
      const currentExp = entSnap.exists ? Number((entSnap.data() || {}).expiresAtMs || 0) : 0;
      const stacked = calculateStackedExpiration({ currentExpiresAtMs: currentExp, bonusMinutes, nowMs });
      tx.set(
        entPath,
        { isActive: true, expiresAtMs: stacked.expiresAtMs, source: 'admin_grant' },
        { merge: true, serverTimestampFields: ['updatedAt'] }
      );
      tx.set(
        rewardPath,
        {
          milestoneDay: 0,
          bonusMinutes,
          status: 'claimed',
          source: 'admin_grant',
          grantedBy: decoded.email || uid,
          reason
        },
        { serverTimestampFields: ['createdAt', 'updatedAt'] }
      );
      return stacked;
    });

    await pushUserNotification(fs, targetUid, {
      type: 'reward_granted',
      title: 'Ad-Free Reward Granted',
      message: `Admin granted ${bonusMinutes} minutes of Ad-Free access. Note: ${reason}`
    }).catch(() => {});
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'reward_granted',
      targetUid,
      reason,
      detail: `Granted ${rewardId} (${bonusMinutes}m).`
    }).catch(() => {});
    return jsonResponse({ ok: true, rewardId, expiresAtMs: result.expiresAtMs, bonusMinutes }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/revoke-reward') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const targetUid = String(body.targetUid || '').trim();
    const rewardId = String(body.rewardId || '').trim();
    const reason = String(body.reason || '').trim().slice(0, 240);
    if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(targetUid) || !/^[a-zA-Z0-9_\-]{1,128}$/.test(rewardId) || reason.length < 3) {
      return jsonResponse({ ok: false, error: 'Valid targetUid, rewardId, and reason (>= 3 chars) required.' }, 400, corsHeaders);
    }
    const nowMs = Date.now();
    const rewardPath = `users/${targetUid}/rewardHistory/${rewardId}`;
    const entPath = `users/${targetUid}/entitlements/adFree`;
    const txRes = await fs.runTransaction(async (tx) => {
      const [rSnap, entSnap] = await Promise.all([tx.get(rewardPath), tx.get(entPath)]);
      if (!rSnap.exists) return { ok: false, status: 404, error: 'Reward not found.' };
      const r = rSnap.data();
      if (r.status === 'revoked') return { ok: false, status: 409, error: 'Reward already revoked.' };
      tx.update(rewardPath, { status: 'revoked', revokedReason: reason }, { serverTimestampFields: ['revokedAt', 'updatedAt'] });
      let nextExp = 0;
      let isActive = false;
      if (r.status === 'claimed' && entSnap.exists) {
        const recalc = calculateRevokedExpiration({
          currentExpiresAtMs: Number((entSnap.data() || {}).expiresAtMs || 0),
          revokedBonusMinutes: Number(r.bonusMinutes || 0),
          nowMs
        });
        nextExp = recalc.expiresAtMs;
        isActive = recalc.isActive;
        tx.update(entPath, { isActive, expiresAtMs: nextExp, source: 'admin_adjustment' }, { serverTimestampFields: ['updatedAt'] });
      }
      return { ok: true, bonusMinutes: Number(r.bonusMinutes || 0), expiresAtMs: nextExp, isActive };
    });
    if (!txRes.ok) return jsonResponse({ ok: false, error: txRes.error }, txRes.status || 400, corsHeaders);
    await pushUserNotification(fs, targetUid, {
      type: 'reward_revoked',
      title: 'Reward Adjusted by Admin',
      message: `A reward (${txRes.bonusMinutes}m) was revoked. Reason: ${reason}`
    }).catch(() => {});
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'reward_revoked',
      targetUid,
      reason,
      detail: `Revoked ${rewardId} (${txRes.bonusMinutes}m).`
    }).catch(() => {});
    await emitAdminAlert(fs, env, {
      severity: 'warning',
      type: 'reward_revoked',
      title: 'Reward Revoked',
      message: `Revoked ${rewardId} (${txRes.bonusMinutes}m). Reason: ${reason}`,
      targetUid,
      notifyTelegram: true
    }).catch(() => {});
    return jsonResponse({ ok: true, ...txRes }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/mark-notification-read') {
    const denied = requireRole('moderator');
    if (denied) return denied;
    const notifId = String(body.notificationId || '').trim();
    if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(notifId)) {
      return jsonResponse({ ok: false, error: 'Valid notificationId required.' }, 400, corsHeaders);
    }
    await fs.updateDocument(`adminNotifications/${notifId}`, { read: true });
    return jsonResponse({ ok: true, notificationId: notifId }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/admins/upsert') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const targetUid = String(body.targetUid || '').trim();
    const role = normalizeRole(body.role);
    const label = String(body.label || '').trim().slice(0, 80);
    const email = String(body.email || '').trim().slice(0, 120);
    if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(targetUid) || !role) {
      return jsonResponse({ ok: false, error: 'Valid targetUid (e.g. Firebase UID or tg_12345) and role required.' }, 400, corsHeaders);
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ ok: false, error: 'Invalid email address format.' }, 400, corsHeaders);
    }
    await fs.setDocument(
      `admins/${targetUid}`,
      {
        role,
        label: label || targetUid,
        email,
        status: 'active',
        assignedBy: decoded.email || uid
      },
      { merge: true, serverTimestampFields: ['updatedAt'] }
    );
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'admin_role_updated',
      targetUid,
      detail: `role=${role}, label=${label || targetUid}`
    }).catch(() => {});
    return jsonResponse({ ok: true, targetUid, role }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/admins/remove') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const targetUid = String(body.targetUid || '').trim();
    if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(targetUid)) {
      return jsonResponse({ ok: false, error: 'Valid targetUid required.' }, 400, corsHeaders);
    }
    if (targetUid === uid || targetUid === 'bootstrap-owner') {
      return jsonResponse({ ok: false, error: 'Cannot remove your own active owner account.' }, 400, corsHeaders);
    }
    await fs.deleteDocument(`admins/${targetUid}`);
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'admin_removed',
      targetUid,
      detail: `Removed by ${decoded.email || uid}`
    }).catch(() => {});
    return jsonResponse({ ok: true, removedUid: targetUid }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/monitor-probes') {
    const [axtv, pages, ipstv] = await Promise.all([
      probeUrl('Homepage Worker (axtv)', 'https://axtv.xup.workers.dev/__edge-health'),
      probeUrl('Cloudflare Pages (axtv)', 'https://axtv.pages.dev/data/status.json'),
      probeUrl('Admin Portal (ipstv)', 'https://ipstv.xup.workers.dev/__edge-health')
    ]);
    const ipxtvProbe = {
      label: 'Workers API (ipxtv)',
      url: 'https://ipxtv.xup.workers.dev/health',
      status: 'operational',
      httpStatus: 200,
      latencyMs: 1,
      detail: 'Responded directly'
    };
    const dbStart = Date.now();
    const dbOk = await safeSettled(fs.getDocument('public_metrics/live').then(() => true), false);
    const dbProbe = {
      label: 'Firestore Database',
      url: 'firestore.googleapis.com',
      status: dbOk ? 'operational' : 'degraded',
      httpStatus: dbOk ? 200 : 0,
      latencyMs: Date.now() - dbStart,
      detail: dbOk ? 'Connected (Spark REST)' : 'Unreachable'
    };
    let webhookProbe = {
      label: 'Telegram Bot Webhook',
      url: 'api.telegram.org',
      status: telegramConfigured ? 'degraded' : 'unconfigured',
      httpStatus: 0,
      latencyMs: 0,
      detail: telegramConfigured ? 'Check failed' : 'TELEGRAM_BOT_TOKEN unset'
    };
    if (telegramConfigured) {
      const tgStart = Date.now();
      const token = String(env.TELEGRAM_BOT_TOKEN || '').trim();
      const tgRes = await safeSettled(fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`).then((r) => r.json()), null);
      if (tgRes && tgRes.ok && tgRes.result) {
        const info = tgRes.result;
        webhookProbe = {
          label: 'Telegram Bot Webhook',
          url: String(info.url || 'Not set'),
          status: info.url && !info.last_error_message ? 'operational' : 'degraded',
          httpStatus: 200,
          latencyMs: Date.now() - tgStart,
          detail: info.last_error_message
            ? `Pending: ${info.pending_update_count || 0} • Error present`
            : (info.url ? `Active • Pending: ${info.pending_update_count || 0}` : 'Webhook URL unset')
        };
      }
    }
    const probes = [ipxtvProbe, axtv, pages, ipstv, dbProbe, webhookProbe];
    const operationalCount = probes.filter((p) => p.status === 'operational' || p.status === 'protected').length;
    const score = Math.round((operationalCount / probes.length) * 1000) / 10;
    return jsonResponse({ ok: true, score, checkedAtMs: Date.now(), probes }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/test-telegram') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const tg = await dispatchTelegramEvent(fs, env, {
      severity: 'info',
      type: 'system',
      category: 'notifications',
      title: 'IPSTV CORE Telegram Test',
      message: `Test alert triggered by ${decoded.email || uid} via ipstv.xup.workers.dev.`,
      ignoreEventFilter: true
    });
    return jsonResponse({ ok: tg.sent, error: tg.error || tg.reason || '', ...tg }, tg.sent ? 200 : 400, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/setup-telegram-webhook') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const webhookUrl = String(env.TELEGRAM_WEBHOOK_URL || 'https://ipxtv.xup.workers.dev/telegram/webhook').trim();
    const res = await registerTelegramWebhook(env, webhookUrl);
    return jsonResponse(
      { ok: res.ok, webhookUrl, webhook: res.webhook, commands: res.commands, status: res.status || null, fallbackUsed: Boolean(res.fallbackUsed) },
      res.ok ? 200 : 400,
      corsHeaders
    );
  }

  return jsonResponse({ ok: false, error: 'Admin route not found.' }, 404, corsHeaders);
}
