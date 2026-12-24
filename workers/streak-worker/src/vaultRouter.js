/**
 * Multi-bot Telegram Vault Router with strict anti-flood throttling,
 * least-used healthy bot rotation, persistent HTTP 429 retry_after cooldowns,
 * supergroup forum topic routing, and automatic failover.
 *
 * Strictly uses Telegram Bot API over HTTPS (safe on Cloudflare Workers — zero Durable Objects).
 */

export const VAULT_TOPIC_GROUPS = [
  {
    id: 'archive_core',
    title: 'Archive Core (Legacy Vault)',
    categories: ['configs', 'logs', 'status', 'firestore', 'users_rewards', 'custom_files', 'manifests']
  },
  {
    id: 'core_system',
    title: '1. Core System — অত্যাবশ্যক',
    categories: ['general', 'announcements', 'notifications', 'system_events', 'system_errors', 'maintenance', 'incidents', 'health_checks']
  },
  {
    id: 'users_support',
    title: '2. Users & Support',
    categories: ['users', 'user_activity', 'user_reports', 'support', 'bug_reports', 'feature_requests', 'feedback', 'faq']
  },
  {
    id: 'vault_quota',
    title: '3. Vault & Quota',
    categories: ['vault', 'vault_security', 'vault_backup', 'quota', 'storage', 'file_uploads', 'file_downloads', 'file_sharing', 'file_integrity', 'encryption']
  },
  {
    id: 'bot_infra',
    title: '4. Bot & Infrastructure',
    categories: ['bot_activity', 'bot_errors', 'bot_commands', 'bot_sync', 'api_requests', 'webhooks', 'database', 'cloudflare', 'integrations', 'authentication']
  },
  {
    id: 'admin_security',
    title: '5. Administration & Security',
    categories: ['admin_activity', 'audit_logs', 'security_alerts', 'access_control', 'rate_limits', 'abuse_reports', 'moderation', 'recovery']
  }
];

export const VAULT_CATEGORIES = VAULT_TOPIC_GROUPS.flatMap((g) => g.categories);

export const VAULT_TOPIC_DEFAULTS = {
  // Archive Core (existing 7 — preserved for backwards compatibility)
  configs: { name: '⚙️ Configs & Keys', iconColor: 7322096, desc: 'কনফিগারেশন ও কী ব্যাকআপ' },
  logs: { name: '📜 Logs & Audit', iconColor: 16766590, desc: 'সিস্টেম লগ আর্কাইভ' },
  status: { name: '📡 Status Snapshots', iconColor: 9367192, desc: 'লাইভ স্ট্যাটাস স্ন্যাপশট' },
  firestore: { name: '🗄️ Firestore Backups', iconColor: 13338331, desc: 'ফায়ারস্টোর ডাটাবেস ব্যাকআপ' },
  users_rewards: { name: '🎁 Users & Rewards', iconColor: 16749490, desc: 'ইউজার ও রিওয়ার্ড স্ন্যাপশট' },
  custom_files: { name: '📦 Custom Files', iconColor: 7322096, desc: 'বড় ফাইল ও কাস্টম আর্কাইভ' },
  manifests: { name: '🧾 Vault Manifests', iconColor: 16478047, desc: 'এনক্রিপ্টেড ম্যানিফেস্ট ইনডেক্স' },

  // 1. Core System — অত্যাবশ্যক
  general: { name: '💬 General', iconColor: 7322096, desc: 'সাধারণ আলোচনা' },
  announcements: { name: '📢 Announcements', iconColor: 16766590, desc: 'গুরুত্বপূর্ণ ঘোষণা' },
  notifications: { name: '🔔 Notifications', iconColor: 9367192, desc: 'স্বয়ংক্রিয় নোটিফিকেশন' },
  system_events: { name: '⚡ System Events', iconColor: 13338331, desc: 'সিস্টেমের ইভেন্ট' },
  system_errors: { name: '🚨 System Errors', iconColor: 16478047, desc: 'সিস্টেমের ত্রুটি' },
  maintenance: { name: '🛠️ Maintenance', iconColor: 16749490, desc: 'মেইনটেন্যান্স আপডেট' },
  incidents: { name: '🔥 Incidents', iconColor: 16478047, desc: 'সার্ভার বা সার্ভিস সমস্যা' },
  health_checks: { name: '💓 Health Checks', iconColor: 9367192, desc: 'সার্ভিস হেলথ চেক' },

  // 2. Users & Support
  users: { name: '👥 Users', iconColor: 7322096, desc: 'ব্যবহারকারীর তথ্যসংক্রান্ত ইভেন্ট' },
  user_activity: { name: '📊 User Activity', iconColor: 9367192, desc: 'ব্যবহারকারীর কার্যক্রম' },
  user_reports: { name: '🚩 User Reports', iconColor: 16749490, desc: 'ব্যবহারকারীর রিপোর্ট' },
  support: { name: '🎧 Support', iconColor: 7322096, desc: 'কাস্টমার সাপোর্ট' },
  bug_reports: { name: '🐛 Bug Reports', iconColor: 16478047, desc: 'বাগ রিপোর্ট' },
  feature_requests: { name: '💡 Feature Requests', iconColor: 16766590, desc: 'নতুন ফিচারের অনুরোধ' },
  feedback: { name: '📝 Feedback', iconColor: 13338331, desc: 'ব্যবহারকারীর মতামত' },
  faq: { name: '❓ FAQ', iconColor: 9367192, desc: 'সাধারণ প্রশ্ন ও উত্তর' },

  // 3. Vault & Quota
  vault: { name: '🏦 Vault', iconColor: 7322096, desc: 'Vault সংক্রান্ত কার্যক্রম' },
  vault_security: { name: '🛡️ Vault Security', iconColor: 16478047, desc: 'Vault নিরাপত্তা' },
  vault_backup: { name: '💾 Vault Backup', iconColor: 13338331, desc: 'ব্যাকআপ কার্যক্রম' },
  quota: { name: '📏 Quota', iconColor: 16766590, desc: 'Quota ব্যবস্থাপনা' },
  storage: { name: '💽 Storage', iconColor: 7322096, desc: 'স্টোরেজ ব্যবস্থাপনা' },
  file_uploads: { name: '⬆️ File Uploads', iconColor: 9367192, desc: 'ফাইল আপলোড' },
  file_downloads: { name: '⬇️ File Downloads', iconColor: 7322096, desc: 'ফাইল ডাউনলোড' },
  file_sharing: { name: '🔗 File Sharing', iconColor: 13338331, desc: 'ফাইল শেয়ারিং' },
  file_integrity: { name: '✅ File Integrity', iconColor: 9367192, desc: 'ফাইল যাচাই' },
  encryption: { name: '🔐 Encryption', iconColor: 16749490, desc: 'এনক্রিপশন ইভেন্ট' },

  // 4. Bot & Infrastructure
  bot_activity: { name: '🤖 Bot Activity', iconColor: 7322096, desc: 'বটের কার্যক্রম' },
  bot_errors: { name: '⚠️ Bot Errors', iconColor: 16478047, desc: 'বটের ত্রুটি' },
  bot_commands: { name: '⌨️ Bot Commands', iconColor: 13338331, desc: 'কমান্ড কার্যক্রম' },
  bot_sync: { name: '🔄 Bot Sync', iconColor: 9367192, desc: 'বট সিঙ্ক' },
  api_requests: { name: '🌐 API Requests', iconColor: 7322096, desc: 'API কার্যক্রম' },
  webhooks: { name: '🪝 Webhooks', iconColor: 16766590, desc: 'Webhook ইভেন্ট' },
  database: { name: '🗃️ Database', iconColor: 13338331, desc: 'ডেটাবেস কার্যক্রম' },
  cloudflare: { name: '☁️ Cloudflare', iconColor: 16749490, desc: 'Cloudflare কার্যক্রম' },
  integrations: { name: '🧩 Integrations', iconColor: 9367192, desc: 'External integrations' },
  authentication: { name: '🔑 Authentication', iconColor: 16766590, desc: 'লগইন ও Authentication' },

  // 5. Administration & Security
  admin_activity: { name: '🧑‍💼 Admin Activity', iconColor: 13338331, desc: 'অ্যাডমিন কার্যক্রম' },
  audit_logs: { name: '📋 Audit Logs', iconColor: 16766590, desc: 'কার্যক্রমের অডিট রেকর্ড' },
  security_alerts: { name: '🚨 Security Alerts', iconColor: 16478047, desc: 'নিরাপত্তা সতর্কতা' },
  access_control: { name: '🛂 Access Control', iconColor: 7322096, desc: 'Access Permission' },
  rate_limits: { name: '⏱️ Rate Limits', iconColor: 16749490, desc: 'API Rate Limit' },
  abuse_reports: { name: '⛔ Abuse Reports', iconColor: 16478047, desc: 'অপব্যবহারের রিপোর্ট' },
  moderation: { name: '⚖️ Moderation', iconColor: 13338331, desc: 'মডারেশন' },
  recovery: { name: '🛟 Recovery', iconColor: 9367192, desc: 'Recovery কার্যক্রম' }
};

export const VALID_TELEGRAM_TOPIC_COLORS = [
  7322096,
  16766590,
  13338331,
  9367192,
  16749490,
  16478047
];

export const DEFAULT_VAULT_SETTINGS = {
  chunkBytes: 1024 * 1024, // 1 MB compressed default
  compress: true,
  maxUploadsPerMinPerGroup: 12, // Safe ceiling under Telegram's ~20 msg/min group limit
  maxReqPerMinPerBot: 20,
  minDelayBetweenUploadsMs: 1100, // >= 1.1s pacing per bot/group
  autoPruneVerifiedLogs: false,
  logRetentionDays: 30,
  defaultChatId: '',
  backupChatId: ''
};

export function normalizeVaultCategory(raw) {
  const c = String(raw || '').trim().toLowerCase();
  return VAULT_CATEGORIES.includes(c) ? c : '';
}

export function isBotHealthy(bot, nowMs = Date.now()) {
  if (!bot || bot.enabled === false) return false;
  const cd = Number(bot.cooldownUntilMs || 0);
  if (Number.isFinite(cd) && cd > nowMs) return false;
  return Boolean(bot.token);
}

/**
 * Selects the optimal healthy bot (primary preferred over backup unless primaries are cooling down,
 * then lowest recent request count, then oldest lastUsedMs).
 */
export function selectNextBot(bots, { nowMs = Date.now(), excludeBotIds = [] } = {}) {
  const excluded = new Set(excludeBotIds || []);
  const eligible = (Array.isArray(bots) ? bots : []).filter(
    (b) => isBotHealthy(b, nowMs) && !excluded.has(b.id)
  );
  if (eligible.length === 0) return null;

  eligible.sort((a, b) => {
    const tierA = a.role === 'backup' ? 1 : 0;
    const tierB = b.role === 'backup' ? 1 : 0;
    if (tierA !== tierB) return tierA - tierB;
    const countA = Number(a.dailyRequests || 0);
    const countB = Number(b.dailyRequests || 0);
    if (countA !== countB) return countA - countB;
    return Number(a.lastUsedMs || 0) - Number(b.lastUsedMs || 0);
  });
  return eligible[0];
}

export function computeCooldownFromResponse(httpStatus, jsonBody, nowMs = Date.now()) {
  if (httpStatus === 429 || (jsonBody && jsonBody.error_code === 429)) {
    const retryAfterSec = Math.max(
      5,
      Math.min(3600, Number(jsonBody && jsonBody.parameters && jsonBody.parameters.retry_after) || 30)
    );
    return {
      cooldownUntilMs: nowMs + retryAfterSec * 1000 + 2000, // +2s safety margin
      retryAfterSec,
      reason: `http_429_retry_${retryAfterSec}s`
    };
  }
  if (httpStatus === 401 || httpStatus === 404) {
    return {
      cooldownUntilMs: nowMs + 6 * 3600 * 1000, // Pause misconfigured/revoked token 6h
      retryAfterSec: 21600,
      reason: `http_${httpStatus}_auth_pause`
    };
  }
  return null;
}

export const TOPIC_FALLBACK_CHAIN = {
  audit_logs: ['logs', 'system_events'],
  admin_activity: ['audit_logs', 'logs'],
  security_alerts: ['rate_limits', 'logs', 'incidents'],
  rate_limits: ['security_alerts', 'logs'],
  abuse_reports: ['security_alerts', 'user_reports', 'logs'],
  moderation: ['admin_activity', 'audit_logs', 'logs'],
  access_control: ['admin_activity', 'security_alerts', 'configs'],
  recovery: ['vault_security', 'vault', 'logs'],
  authentication: ['security_alerts', 'users', 'logs'],
  system_errors: ['incidents', 'logs'],
  system_events: ['logs', 'general'],
  health_checks: ['status', 'logs'],
  incidents: ['system_errors', 'status', 'logs'],
  maintenance: ['announcements', 'status', 'logs'],
  notifications: ['general', 'logs'],
  announcements: ['general', 'status'],
  vault: ['custom_files', 'manifests', 'logs'],
  vault_security: ['vault', 'security_alerts', 'logs'],
  vault_backup: ['vault', 'manifests', 'firestore', 'logs'],
  quota: ['vault', 'status', 'logs'],
  storage: ['vault', 'custom_files', 'logs'],
  file_uploads: ['custom_files', 'vault', 'logs'],
  file_downloads: ['custom_files', 'vault', 'logs'],
  file_sharing: ['custom_files', 'vault', 'logs'],
  file_integrity: ['vault_security', 'manifests', 'logs'],
  encryption: ['vault_security', 'vault', 'configs'],
  bot_activity: ['logs', 'system_events'],
  bot_errors: ['system_errors', 'bot_activity', 'logs'],
  bot_commands: ['bot_activity', 'logs'],
  bot_sync: ['bot_activity', 'configs', 'logs'],
  api_requests: ['logs', 'system_events'],
  webhooks: ['bot_activity', 'system_events', 'logs'],
  database: ['firestore', 'logs'],
  cloudflare: ['status', 'system_events', 'logs'],
  integrations: ['configs', 'system_events', 'logs'],
  users: ['users_rewards', 'logs'],
  user_activity: ['users', 'users_rewards', 'logs'],
  user_reports: ['support', 'users', 'logs'],
  support: ['users', 'general'],
  bug_reports: ['system_errors', 'support', 'logs'],
  feature_requests: ['feedback', 'general'],
  feedback: ['support', 'general'],
  faq: ['support', 'general'],
  configs: ['vault', 'logs'],
  status: ['health_checks', 'logs'],
  firestore: ['vault_backup', 'database', 'logs'],
  users_rewards: ['users', 'logs'],
  custom_files: ['vault', 'logs'],
  manifests: ['vault', 'logs'],
  logs: ['general']
};

export function resolveTopicForEvent(rawType) {
  const t = String(rawType || '').trim().toLowerCase();
  if (!t) return 'system_events';
  if (VAULT_CATEGORIES.includes(t)) return t;
  if (t.includes('auth') || t.includes('login') || t.includes('sign_in') || t.includes('oidc')) return 'authentication';
  if (t.includes('rate_limit') || t.includes('fraud') || t.includes('check_in_error')) return 'rate_limits';
  if (t.includes('revoke') || t.includes('security') || t.includes('master_key') || t.includes('recovery')) return 'security_alerts';
  if (t.includes('ads_config') || t.includes('platform_config') || t.includes('config')) return 'configs';
  if (t.includes('health') || t.includes('probe') || t.includes('monitor')) return 'health_checks';
  if (t.includes('maintenance')) return 'maintenance';
  if (t.includes('status') || t.includes('snapshot')) return 'status';
  if (t.includes('firestore') || t.includes('database')) return 'firestore';
  if (t.includes('vault_bot') || t.includes('webhook') || t.includes('bot_')) return 'bot_activity';
  if (t.includes('vault_backup') || t.includes('large_file_archived') || t.includes('archive')) return 'vault_backup';
  if (t.includes('vault_destination') || t.includes('vault_')) return 'vault';
  if (t.includes('admin_role') || t.includes('admin_removed')) return 'access_control';
  if (t.includes('reward') || t.includes('streak') || t.includes('user_')) return 'users_rewards';
  if (t.includes('error') || t.includes('incident') || t.includes('fail')) return 'system_errors';
  if (t.includes('audit')) return 'audit_logs';
  if (t.includes('log')) return 'logs';
  return 'system_events';
}

export function resolveThreadIdWithFallback(threads, category) {
  const map = threads && typeof threads === 'object' ? threads : {};
  const cat = normalizeVaultCategory(category) || 'logs';
  const direct = Math.floor(Number(map[cat] || 0));
  if (Number.isFinite(direct) && direct > 0) return { threadId: direct, matchedCategory: cat };
  const fallbacks = TOPIC_FALLBACK_CHAIN[cat] || ['logs'];
  for (const fb of fallbacks) {
    const tid = Math.floor(Number(map[fb] || 0));
    if (Number.isFinite(tid) && tid > 0) return { threadId: tid, matchedCategory: fb };
  }
  return { threadId: 0, matchedCategory: cat };
}

function hasPositiveThread(dest, cat) {
  const n = Math.floor(Number(dest && dest.threads ? dest.threads[cat] : 0));
  return Number.isFinite(n) && n > 0;
}

function toTargetObj(dest, cat) {
  const resolved = resolveThreadIdWithFallback(dest.threads, cat);
  return {
    destId: dest.id || 'default',
    label: dest.label || 'Archive Channel',
    syncMode: dest.syncMode === 'mirror' ? 'mirror' : 'primary',
    chatId: String(dest.chatId).trim(),
    backupChatId: String(dest.backupChatId || '').trim(),
    threadId: resolved.threadId,
    matchedCategory: resolved.matchedCategory
  };
}

export function resolveDestinationTarget(destinations, category) {
  const cat = normalizeVaultCategory(category) || 'logs';
  const list = Array.isArray(destinations) ? destinations : [];
  const enabledList = list.filter((d) => d && d.enabled !== false && d.chatId);
  const primary =
    enabledList.find((d) => d.syncMode !== 'mirror' && hasPositiveThread(d, cat)) ||
    enabledList.find((d) => hasPositiveThread(d, cat)) ||
    enabledList.find((d) => d.syncMode !== 'mirror') ||
    enabledList[0];
  return primary ? toTargetObj(primary, cat) : null;
}

/**
 * Resolves either the single primary target OR all active destinations (primary + mirrors)
 * when multi-channel fan-out sync is requested.
 */
export function resolveAllTargets(destinations, category, { syncAll = false } = {}) {
  const cat = normalizeVaultCategory(category) || 'logs';
  const list = (Array.isArray(destinations) ? destinations : []).filter(
    (d) => d && d.enabled !== false && d.chatId
  );
  if (list.length === 0) return [];
  const primary = resolveDestinationTarget(list, cat);
  if (!syncAll) {
    const mirrors = list.filter((d) => d.syncMode === 'mirror').map((d) => toTargetObj(d, cat));
    const combined = primary ? [primary, ...mirrors] : mirrors;
    const seen = new Set();
    return combined.filter((t) => {
      const k = `${t.chatId}:${t.threadId}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  const seen = new Set();
  const out = [];
  for (const d of list) {
    const t = toTargetObj(d, cat);
    const k = `${t.chatId}:${t.threadId}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
  }
  return out;
}

export function sleepMs(ms) {
  const d = Math.max(0, Math.min(10000, Math.floor(Number(ms) || 0)));
  if (d <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, d));
}

export async function verifyBotToken(token, fetchFn = fetch) {
  const t = String(token || '').trim();
  if (!/^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(t)) {
    return { ok: false, error: 'Invalid Telegram Bot token format.' };
  }
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetchFn(`https://api.telegram.org/bot${t}/getMe`, {
      method: 'GET',
      signal: controller.signal
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok || !json.result) {
      return { ok: false, httpStatus: res.status, error: String((json && json.description) || `HTTP ${res.status}`).slice(0, 120) };
    }
    return {
      ok: true,
      latencyMs: Math.max(1, Date.now() - started),
      botId: String(json.result.id || ''),
      username: String(json.result.username || ''),
      firstName: String(json.result.first_name || '')
    };
  } catch (err) {
    return { ok: false, error: err && err.name === 'AbortError' ? 'Telegram getMe timeout.' : 'Network error contacting Telegram.' };
  } finally {
    clearTimeout(timer);
  }
}

export function classifyTelegramChat(chatResult) {
  const r = chatResult && typeof chatResult === 'object' ? chatResult : {};
  const type = String(r.type || '').trim().toLowerCase();
  const isForum = Boolean(r.is_forum);

  if (type === 'channel') {
    return {
      type: 'channel',
      isForum: false,
      chatKind: 'channel',
      chatKindLabel: 'Channel',
      supportsTopics: false
    };
  }
  if (type === 'supergroup' && isForum) {
    return {
      type: 'supergroup',
      isForum: true,
      chatKind: 'forum_group',
      chatKindLabel: 'Topic-Based Group',
      supportsTopics: true
    };
  }
  if (type === 'supergroup') {
    return {
      type: 'supergroup',
      isForum: false,
      chatKind: 'supergroup',
      chatKindLabel: 'Supergroup',
      supportsTopics: false
    };
  }
  if (type === 'group') {
    return {
      type: 'group',
      isForum: false,
      chatKind: 'group',
      chatKindLabel: 'Group',
      supportsTopics: false
    };
  }
  if (type === 'private') {
    return {
      type: 'private',
      isForum: false,
      chatKind: 'private',
      chatKindLabel: 'Private Chat',
      supportsTopics: false
    };
  }
  return {
    type,
    isForum,
    chatKind: 'unknown',
    chatKindLabel: type ? type : 'Unknown',
    supportsTopics: false
  };
}

export function inferChatKindFromId(chatId) {
  const s = String(chatId || '').trim();
  if (!/^-?\d{5,20}$/.test(s)) {
    return { chatKind: 'invalid', chatKindLabel: 'Invalid ID', hint: 'Use a numeric Telegram chat_id (e.g. -1001234567890).' };
  }
  if (s.startsWith('-100')) {
    return {
      chatKind: 'supergroup_or_channel',
      chatKindLabel: 'Channel / Supergroup / Topic Group',
      hint: 'ID starts with -100 (could be a Channel, Supergroup, or Topic-Based Group). Add a bot as member/admin to verify exact type.'
    };
  }
  if (s.startsWith('-')) {
    return {
      chatKind: 'group',
      chatKindLabel: 'Basic Group',
      hint: 'Negative ID without -100 prefix usually indicates a Basic Group (no forum topics).'
    };
  }
  return {
    chatKind: 'private',
    chatKindLabel: 'Private User / Bot Chat',
    hint: 'Positive ID usually indicates a Private chat (no forum topics).'
  };
}

export async function getTelegramChatInfo({ token, chatId, fetchFn = fetch }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetchFn(
      `https://api.telegram.org/bot${token}/getChat?chat_id=${encodeURIComponent(String(chatId))}`,
      { method: 'GET', signal: controller.signal }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok || !json.result) {
      return {
        ok: false,
        httpStatus: res.status,
        cooldown: computeCooldownFromResponse(res.status, json),
        error: String((json && json.description) || `getChat HTTP ${res.status}`).slice(0, 160)
      };
    }
    const r = json.result;
    const cls = classifyTelegramChat(r);
    const fullName = [r.first_name, r.last_name].filter(Boolean).join(' ').trim();
    return {
      ok: true,
      id: String(r.id || chatId),
      type: cls.type,
      title: String(r.title || fullName || r.username || ''),
      username: String(r.username || '').replace(/^@/, ''),
      isForum: cls.isForum,
      chatKind: cls.chatKind,
      chatKindLabel: cls.chatKindLabel,
      supportsTopics: cls.supportsTopics
    };
  } catch (err) {
    return {
      ok: false,
      httpStatus: 0,
      cooldown: null,
      error: err && err.name === 'AbortError' ? 'Telegram getChat timeout.' : 'Network error inspecting Telegram chat.'
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function createTelegramForumTopic({
  token,
  chatId,
  name,
  iconColor = 7322096,
  fetchFn = fetch
}) {
  const cleanName = String(name || '').trim().slice(0, 128) || 'ADMxTV Vault';
  const color = VALID_TELEGRAM_TOPIC_COLORS.includes(Number(iconColor))
    ? Number(iconColor)
    : 7322096;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetchFn(`https://api.telegram.org/bot${token}/createForumTopic`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: String(chatId),
        name: cleanName,
        icon_color: color
      }),
      signal: controller.signal
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok || !json.result || !json.result.message_thread_id) {
      return {
        ok: false,
        httpStatus: res.status,
        cooldown: computeCooldownFromResponse(res.status, json),
        error: String((json && json.description) || `createForumTopic HTTP ${res.status}`).slice(0, 180)
      };
    }
    return {
      ok: true,
      threadId: Math.floor(Number(json.result.message_thread_id)),
      name: String(json.result.name || cleanName),
      iconColor: Number(json.result.icon_color || color)
    };
  } catch (err) {
    return {
      ok: false,
      httpStatus: 0,
      cooldown: null,
      error: err && err.name === 'AbortError' ? 'createForumTopic timeout.' : 'Network error creating Telegram topic.'
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function uploadDocumentChunk({
  token,
  chatId,
  threadId = 0,
  filename,
  bytes,
  caption = '',
  fetchFn = fetch
}) {
  const form = new FormData();
  form.append('chat_id', String(chatId));
  if (threadId > 0) {
    form.append('message_thread_id', String(threadId));
  }
  if (caption) {
    form.append('caption', String(caption).slice(0, 1000));
  }
  form.append('disable_notification', 'true');
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  form.append('document', blob, String(filename || 'chunk.bin'));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetchFn(`https://api.telegram.org/bot${token}/sendDocument`, {
      method: 'POST',
      body: form,
      signal: controller.signal
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok || !json.result) {
      const cd = computeCooldownFromResponse(res.status, json);
      return {
        ok: false,
        httpStatus: res.status,
        cooldown: cd,
        error: String((json && json.description) || `HTTP ${res.status}`).slice(0, 160)
      };
    }
    const msg = json.result;
    const doc = msg.document || {};
    return {
      ok: true,
      messageId: Number(msg.message_id || 0),
      chatId: String((msg.chat && msg.chat.id) || chatId),
      threadId: Number(msg.message_thread_id || threadId || 0),
      fileId: String(doc.file_id || ''),
      fileUniqueId: String(doc.file_unique_id || ''),
      fileSize: Number(doc.file_size || bytes.length)
    };
  } catch (err) {
    return {
      ok: false,
      httpStatus: 0,
      cooldown: null,
      error: err && err.name === 'AbortError' ? 'Upload timed out.' : 'Network error during upload.'
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function downloadDocumentChunk({ token, fileId, fetchFn = fetch }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const metaRes = await fetchFn(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`, {
      method: 'GET',
      signal: controller.signal
    });
    const metaJson = await metaRes.json().catch(() => ({}));
    if (!metaRes.ok || !metaJson.ok || !metaJson.result || !metaJson.result.file_path) {
      return {
        ok: false,
        httpStatus: metaRes.status,
        cooldown: computeCooldownFromResponse(metaRes.status, metaJson),
        error: String((metaJson && metaJson.description) || `getFile HTTP ${metaRes.status}`).slice(0, 140)
      };
    }
    const fileSize = Number(metaJson.result.file_size || 0);
    if (fileSize > 20 * 1024 * 1024) {
      return { ok: false, httpStatus: 413, error: 'File exceeds standard 20 MB Telegram Bot API getFile limit.' };
    }
    const fileRes = await fetchFn(`https://api.telegram.org/file/bot${token}/${metaJson.result.file_path}`, {
      method: 'GET',
      signal: controller.signal
    });
    if (!fileRes.ok) {
      return { ok: false, httpStatus: fileRes.status, error: `File download HTTP ${fileRes.status}` };
    }
    const ab = await fileRes.arrayBuffer();
    return { ok: true, bytes: new Uint8Array(ab) };
  } catch (err) {
    return { ok: false, httpStatus: 0, error: err && err.name === 'AbortError' ? 'Download timed out.' : 'Network error downloading chunk.' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Uploads one chunk with automatic rotation across healthy bots + backup channel failover.
 */
export async function uploadChunkWithFailover({
  bots,
  target,
  filename,
  bytes,
  caption,
  onBotStateUpdate,
  fetchFn = fetch,
  nowFn = () => Date.now()
}) {
  const attemptedBots = [];
  const chatTargets = [target.chatId];
  if (target.backupChatId && target.backupChatId !== target.chatId) {
    chatTargets.push(target.backupChatId);
  }

  let lastErr = 'No healthy Telegram bots available.';
  for (const chatId of chatTargets) {
    const threadId = chatId === target.chatId ? Number(target.threadId || 0) : 0;
    attemptedBots.length = 0;

    while (attemptedBots.length < bots.length) {
      const bot = selectNextBot(bots, { nowMs: nowFn(), excludeBotIds: attemptedBots });
      if (!bot) break;
      attemptedBots.push(bot.id);

      const res = await uploadDocumentChunk({
        token: bot.token,
        chatId,
        threadId,
        filename,
        bytes,
        caption,
        fetchFn
      });

      const ts = nowFn();
      if (res.ok) {
        bot.dailyRequests = Number(bot.dailyRequests || 0) + 1;
        bot.lastUsedMs = ts;
        bot.lastError = '';
        if (typeof onBotStateUpdate === 'function') {
          await onBotStateUpdate(bot, { ok: true, nowMs: ts });
        }
        return {
          ok: true,
          botId: bot.id,
          botUsername: bot.username || '',
          usedBackupChat: chatId !== target.chatId,
          ...res
        };
      }

      lastErr = res.error || 'Upload failed.';
      bot.lastError = lastErr;
      if (res.cooldown) {
        bot.cooldownUntilMs = res.cooldown.cooldownUntilMs;
        bot.cooldownReason = res.cooldown.reason;
      }
      if (typeof onBotStateUpdate === 'function') {
        await onBotStateUpdate(bot, { ok: false, cooldown: res.cooldown, error: lastErr, nowMs: ts });
      }
    }
  }

  return { ok: false, error: lastErr };
}
