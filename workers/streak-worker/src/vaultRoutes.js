/**
 * Owner/Admin RBAC API routes for the Zero-Knowledge Encrypted Telegram Vault (/admin/vault/*).
 * Zero plaintext bot tokens, api_hash, or backup passphrases are ever returned or logged.
 */
import {
  DEFAULT_CHUNK_BYTES,
  MAX_CHUNK_BYTES,
  MIN_CHUNK_BYTES,
  MIN_VAULT_PASSPHRASE_LENGTH,
  clampChunkSize,
  packAndEncryptArchiveEnvelope,
  wrapInnerDekWithMasterKey,
  peelMasterLayerFromWrappedDek,
  rewrapDekMasterLayer,
  generateMasterKeyString,
  generateRecoveryKeyString,
  keyFingerprintHex,
  sealKeyWithSecret,
  unsealKeyWithSecret,
  wrapMasterKeyForRecovery,
  recoverMasterKeyWithRecoveryKey,
  encryptSecretValue,
  decryptSecretValue,
  maskSecret,
  sha256Hex
} from './vaultCrypto.js';
import {
  VAULT_CATEGORIES,
  VAULT_TOPIC_DEFAULTS,
  DEFAULT_VAULT_SETTINGS,
  normalizeVaultCategory,
  isBotHealthy,
  selectNextBot,
  resolveTopicForEvent,
  resolveThreadIdWithFallback,
  resolveDestinationTarget,
  resolveAllTargets,
  verifyBotToken,
  getTelegramChatInfo,
  inferChatKindFromId,
  createTelegramForumTopic,
  uploadDocumentChunk,
  uploadChunkWithFailover,
  downloadDocumentChunk,
  sleepMs
} from './vaultRouter.js';
import { sendTelegramAlert } from './telegram.js';
import { toUtcDateKey } from './streakLogic.js';

function randomId(prefix) {
  const b = new Uint8Array(5);
  crypto.getRandomValues(b);
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now()}_${hex}`;
}

function safeSettled(p, fallback) {
  return Promise.resolve(p).catch(() => fallback);
}

function todayKey() {
  return toUtcDateKey(Date.now());
}

export const DEFAULT_NOTIFICATION_CONFIG = {
  enabled: true,
  chatId: '',
  threadId: 0,
  preferredBotId: 'auto',
  events: {
    auth: true,
    config: true,
    health: true,
    vault: true,
    fraud: true
  }
};

export async function loadVaultSettings(fs) {
  const snap = await safeSettled(fs.getDocument('vaultConfig/settings'), null);
  if (!snap || !snap.exists) return { ...DEFAULT_VAULT_SETTINGS };
  return { ...DEFAULT_VAULT_SETTINGS, ...(snap.data() || {}) };
}

export async function getServerSealSecret(env) {
  const seed = String(
    (env && (env.VAULT_KEYSTORE_SECRET || env.FIREBASE_SERVICE_ACCOUNT || env.TELEGRAM_BOT_TOKEN || env.VAULT_MASTER_KEY)) || ''
  ).trim();
  if (!seed) return '';
  return sha256Hex(new TextEncoder().encode(`ADMxTV-Vault-Server-Keystore-v2|${seed}`));
}

export async function loadMasterKeyRing(fs, env) {
  const docSnap = fs && fs.configured ? await safeSettled(fs.getDocument('vaultConfig/masterKey'), null) : null;
  const sealSecret = await getServerSealSecret(env);
  const envMasterKey = String((env && env.VAULT_MASTER_KEY) || '').trim();
  const hasEnvMasterKey = envMasterKey.length >= 16;

  if (!docSnap || !docSnap.exists) {
    if (hasEnvMasterKey) {
      const fp = await keyFingerprintHex(envMasterKey);
      return {
        initialized: true,
        persistedInFirestore: false,
        sealedLocked: false,
        currentVersion: 1,
        source: 'env_bootstrap',
        keyFingerprint: fp,
        recoveryConfigured: false,
        recoveryFingerprint: '',
        envMasterKeyPresent: true,
        dualFactorRequired: true,
        minPassphraseLength: MIN_VAULT_PASSPHRASE_LENGTH,
        unsealedKeys: { '1': envMasterKey },
        rawDoc: null,
        versions: [
          {
            version: 1,
            status: 'active',
            source: 'env_bootstrap',
            keyFingerprint: fp,
            recoveryConfigured: false,
            createdAtMs: 0,
            rotatedAtMs: 0
          }
        ]
      };
    }
    return {
      initialized: false,
      persistedInFirestore: false,
      sealedLocked: false,
      currentVersion: 0,
      source: 'uninitialized',
      keyFingerprint: '',
      recoveryConfigured: false,
      recoveryFingerprint: '',
      envMasterKeyPresent: false,
      dualFactorRequired: true,
      minPassphraseLength: MIN_VAULT_PASSPHRASE_LENGTH,
      unsealedKeys: {},
      rawDoc: null,
      versions: []
    };
  }

  const raw = docSnap.data() || {};
  const currentVersion = Math.max(0, Math.floor(Number(raw.currentVersion || 0)));
  const keysByVersion = raw.keysByVersion && typeof raw.keysByVersion === 'object' ? raw.keysByVersion : {};
  const unsealedKeys = {};
  const versions = [];

  const versionKeys = Object.keys(keysByVersion).sort((a, b) => Number(a) - Number(b));
  for (const vk of versionKeys) {
    const entry = keysByVersion[vk] || {};
    const verNum = Number(entry.version || vk);
    let plainKey = '';
    if (entry.serverWrappedKey && sealSecret) {
      plainKey = await unsealKeyWithSecret(entry.serverWrappedKey, sealSecret).catch(() => '');
    }
    if (!plainKey && hasEnvMasterKey) {
      const envFp = await keyFingerprintHex(envMasterKey);
      if (entry.keyFingerprint && envFp === entry.keyFingerprint) {
        plainKey = envMasterKey;
      }
    }
    if (plainKey) {
      unsealedKeys[String(verNum)] = plainKey;
    }
    versions.push({
      version: verNum,
      status: String(entry.status || (verNum === currentVersion ? 'active' : 'rotated')),
      source: String(entry.source || 'server_generated'),
      keyFingerprint: String(entry.keyFingerprint || ''),
      recoveryConfigured: Boolean(entry.recoveryWrappedKey),
      recoveryFingerprint: String(entry.recoveryFingerprint || ''),
      unsealed: Boolean(plainKey),
      createdAtMs: Number(entry.createdAtMs || 0),
      rotatedAtMs: Number(entry.rotatedAtMs || 0)
    });
  }

  const activeEntry = keysByVersion[String(currentVersion)] || {};
  const activeKeyReady = Boolean(currentVersion >= 1 && unsealedKeys[String(currentVersion)]);

  return {
    initialized: currentVersion >= 1 && versions.length > 0,
    persistedInFirestore: true,
    sealedLocked: currentVersion >= 1 && !activeKeyReady,
    currentVersion,
    source: String(activeEntry.source || 'server_generated'),
    keyFingerprint: String(activeEntry.keyFingerprint || ''),
    recoveryConfigured: Boolean(activeEntry.recoveryWrappedKey),
    recoveryFingerprint: String(activeEntry.recoveryFingerprint || ''),
    envMasterKeyPresent: hasEnvMasterKey,
    dualFactorRequired: true,
    minPassphraseLength: MIN_VAULT_PASSPHRASE_LENGTH,
    unsealedKeys,
    rawDoc: raw,
    versions
  };
}

export function sanitizeMasterKeyRingForView(ring) {
  return {
    initialized: Boolean(ring.initialized),
    persistedInFirestore: Boolean(ring.persistedInFirestore),
    sealedLocked: Boolean(ring.sealedLocked),
    currentVersion: Number(ring.currentVersion || 0),
    source: String(ring.source || 'uninitialized'),
    keyFingerprint: String(ring.keyFingerprint || ''),
    recoveryConfigured: Boolean(ring.recoveryConfigured),
    recoveryFingerprint: String(ring.recoveryFingerprint || ''),
    envMasterKeyPresent: Boolean(ring.envMasterKeyPresent),
    dualFactorRequired: true,
    minPassphraseLength: MIN_VAULT_PASSPHRASE_LENGTH,
    versions: Array.isArray(ring.versions) ? ring.versions : []
  };
}

async function resolveActiveMasterKeyPair(fs, env) {
  const ring = await loadMasterKeyRing(fs, env);
  const key = ring.unsealedKeys[String(ring.currentVersion)] || '';
  return {
    ring,
    key,
    keyVersion: key ? Number(ring.currentVersion) : 0,
    configured: key.length >= 16
  };
}

async function decryptSecretWithKeyCandidates(ciphertext, candidateKeys = []) {
  for (const k of candidateKeys) {
    if (!k || String(k).trim().length < 16) continue;
    try {
      return await decryptSecretValue(ciphertext, k);
    } catch (_) {
      // try next key candidate
    }
  }
  return '';
}

export async function loadNotificationConfig(fs) {
  const snap = await safeSettled(fs.getDocument('vaultConfig/notifications'), null);
  if (!snap || !snap.exists) return { ...DEFAULT_NOTIFICATION_CONFIG, events: { ...DEFAULT_NOTIFICATION_CONFIG.events } };
  const raw = snap.data() || {};
  return {
    ...DEFAULT_NOTIFICATION_CONFIG,
    ...raw,
    events: {
      ...DEFAULT_NOTIFICATION_CONFIG.events,
      ...(raw.events && typeof raw.events === 'object' ? raw.events : {})
    }
  };
}

/**
 * Resolves the active Telegram Notification Channel + Bot for operational alerts.
 * Respects Admin UI configuration first, falling back to Worker secrets.
 */
export async function resolveAlertDispatchConfig(
  fs,
  env,
  alertType = 'system',
  { ignoreEventFilter = false, category = '' } = {}
) {
  const notifCfg = fs && fs.configured ? await loadNotificationConfig(fs) : { ...DEFAULT_NOTIFICATION_CONFIG };
  if (!ignoreEventFilter && notifCfg.enabled === false) {
    return { shouldSend: false, reason: 'notifications_disabled' };
  }
  const t = String(alertType || 'system').toLowerCase();
  const topicCategory = normalizeVaultCategory(category) || resolveTopicForEvent(t);
  const ev = notifCfg.events || {};
  if (!ignoreEventFilter) {
    if ((t === 'auth' || t === 'sign_in' || t.includes('auth')) && ev.auth === false) return { shouldSend: false, reason: 'event_filtered' };
    if (t.includes('config') && ev.config === false) return { shouldSend: false, reason: 'event_filtered' };
    if ((t.includes('health') || t.includes('probe')) && ev.health === false) return { shouldSend: false, reason: 'event_filtered' };
    if (t.includes('vault') && ev.vault === false) return { shouldSend: false, reason: 'event_filtered' };
    if ((t.includes('fraud') || t.includes('rate') || t.includes('revoke')) && ev.fraud === false) return { shouldSend: false, reason: 'event_filtered' };
  }

  let runtimeBots = null;
  const getBots = async () => {
    if (!runtimeBots) {
      runtimeBots = fs && fs.configured ? await resolveRuntimeBots(fs, env).catch(() => []) : [];
    }
    return runtimeBots;
  };

  let botToken = String((env && env.TELEGRAM_BOT_TOKEN) || '').trim();
  let botUsername = String((env && env.TELEGRAM_BOT_USERNAME) || '').replace(/^@/, '');
  const pref = String(notifCfg.preferredBotId || 'auto').trim();
  if (pref && pref !== 'auto' && pref !== 'env_default_bot' && fs && fs.configured) {
    const bots = await getBots();
    const chosen = bots.find((b) => b.id === pref && b.token) || bots.find((b) => isBotHealthy(b));
    if (chosen) {
      botToken = chosen.token;
      botUsername = chosen.username || chosen.id;
    }
  } else if (!botToken && fs && fs.configured) {
    const bots = await getBots();
    const healthy = bots.find((b) => isBotHealthy(b)) || bots[0];
    if (healthy && healthy.token) {
      botToken = healthy.token;
      botUsername = healthy.username || healthy.id;
    }
  }

  let chatId = String(notifCfg.chatId || (env && env.TELEGRAM_CHAT_ID) || '').trim();
  let threadId = Math.max(0, Math.floor(Number(notifCfg.threadId || 0)));
  let matchedCategory = topicCategory;
  let source = notifCfg.chatId ? 'notification_config' : (env && env.TELEGRAM_CHAT_ID ? 'env_secret' : '');

  // Route into active Multi-Supergroup destinations & matching Topic Threads when chatId or threadId is unset
  if (fs && fs.configured && (!chatId || threadId === 0)) {
    const dests = await loadVaultDestinations(fs).catch(() => []);
    const enabledDests = dests.filter((d) => d && d.enabled !== false && d.chatId);
    if (!chatId && enabledDests.length > 0) {
      const target = resolveDestinationTarget(enabledDests, topicCategory);
      if (target) {
        chatId = target.chatId;
        threadId = target.threadId;
        matchedCategory = target.matchedCategory || topicCategory;
        source = 'vault_destination';
      }
    } else if (chatId && threadId === 0 && enabledDests.length > 0) {
      const matchingDest = enabledDests.find((d) => String(d.chatId).trim() === chatId);
      if (matchingDest && matchingDest.threads) {
        const resolvedTopic = resolveThreadIdWithFallback(matchingDest.threads, topicCategory);
        if (resolvedTopic.threadId > 0) {
          threadId = resolvedTopic.threadId;
          matchedCategory = resolvedTopic.matchedCategory;
          source = `${source || 'chat'}+topic`;
        }
      }
    }
  }

  if (!botToken || !chatId) {
    return { shouldSend: false, reason: 'telegram_not_configured', topicCategory };
  }
  return {
    shouldSend: true,
    botToken,
    botUsername,
    chatId,
    threadId,
    topicCategory,
    matchedCategory,
    source: source || 'notification_config'
  };
}

/**
 * Dispatches an operational alert or audit event to Telegram with automatic bot failover
 * and Topic Thread routing across configured Vault destinations.
 */
export async function dispatchTelegramEvent(
  fs,
  env,
  {
    severity = 'info',
    type = 'system',
    category = '',
    title,
    message,
    targetUid = '',
    ignoreEventFilter = false
  }
) {
  const dispatch = await resolveAlertDispatchConfig(fs, env, type, { ignoreEventFilter, category }).catch(() => ({
    shouldSend: false,
    reason: 'resolve_failed'
  }));
  if (!dispatch.shouldSend) {
    return { sent: false, reason: dispatch.reason || 'telegram_not_configured', topicCategory: dispatch.topicCategory || '' };
  }

  const first = await sendTelegramAlert(env, {
    severity,
    title,
    message,
    targetUid,
    botToken: dispatch.botToken,
    chatId: dispatch.chatId,
    threadId: dispatch.threadId
  });
  if (first.sent) {
    return {
      ...first,
      topicCategory: dispatch.topicCategory,
      matchedCategory: dispatch.matchedCategory,
      source: dispatch.source
    };
  }

  // Fail over across remaining healthy pool bots if primary bot fails (e.g. not in group or HTTP 429)
  if (fs && fs.configured && first.reason !== 'telegram_not_configured') {
    const bots = await resolveRuntimeBots(fs, env).catch(() => []);
    for (const b of bots) {
      if (!b.token || b.token === dispatch.botToken || !isBotHealthy(b)) continue;
      const retry = await sendTelegramAlert(env, {
        severity,
        title,
        message,
        targetUid,
        botToken: b.token,
        chatId: dispatch.chatId,
        threadId: dispatch.threadId
      });
      if (retry.sent) {
        return {
          ...retry,
          botId: b.id,
          botUsername: b.username || b.id,
          topicCategory: dispatch.topicCategory,
          matchedCategory: dispatch.matchedCategory,
          source: dispatch.source,
          failoverUsed: true
        };
      }
    }
  }

  return {
    ...first,
    topicCategory: dispatch.topicCategory,
    matchedCategory: dispatch.matchedCategory,
    source: dispatch.source
  };
}

/**
 * Lightweight operational status & telemetry snapshot collector (safe for Cloudflare Cron & manual trigger).
 * Collects zero secrets — strictly counts, timestamps, and routing health — and uploads JSON into Telegram.
 */
export async function runScheduledTelegramSnapshot(fs, env, { trigger = 'scheduled' } = {}) {
  const nowMs = Date.now();
  const [bots, destinations, archives, auditSample] = await Promise.all([
    resolveRuntimeBots(fs, env).catch(() => []),
    resolveRuntimeDestinations(fs, env).catch(() => []),
    loadVaultArchives(fs, 25).catch(() => []),
    safeSettled(
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'auditLogs' }],
          limit: 50
        }
      }),
      []
    )
  ]);

  const healthyBots = bots.filter((b) => isBotHealthy(b));
  if (healthyBots.length === 0) {
    const err = 'No healthy Telegram bots available for snapshot collection.';
    await safeSettled(fs.setDocument('vaultConfig/collector', { lastRunAtMs: nowMs, lastOk: false, lastError: err, trigger }), null);
    return { ok: false, error: err };
  }

  const target = resolveDestinationTarget(destinations, 'status');
  if (!target) {
    const err = 'No active Telegram destination configured in Vault & Quota or TELEGRAM_CHAT_ID secret.';
    await safeSettled(fs.setDocument('vaultConfig/collector', { lastRunAtMs: nowMs, lastOk: false, lastError: err, trigger }), null);
    return { ok: false, error: err };
  }

  const snapshot = {
    schema: 'admxtv.ipstv.telemetry.v1',
    generatedAt: new Date(nowMs).toISOString(),
    trigger: String(trigger || 'scheduled').slice(0, 80),
    bots: {
      total: bots.length,
      healthy: healthyBots.length,
      cooling: bots.length - healthyBots.length
    },
    destinations: {
      total: destinations.length,
      enabled: destinations.filter((d) => d.enabled !== false && d.chatId).length
    },
    vaultArchivesCount: archives.length,
    recentAuditLogsCount: Array.isArray(auditSample) ? auditSample.length : 0,
    routedTopic: target.matchedCategory || 'status',
    threadId: target.threadId || 0
  };

  const bytes = new TextEncoder().encode(JSON.stringify(snapshot, null, 2));
  const filename = `ipstv_status_${new Date(nowMs).toISOString().replace(/[:.]/g, '-')}.json`;
  const caption = `📡 IPSTV Live Snapshot • Bots: ${healthyBots.length}/${bots.length} • Dests: ${snapshot.destinations.enabled} • Audits: ${snapshot.recentAuditLogsCount} • Archives: ${snapshot.vaultArchivesCount} • trigger=${snapshot.trigger}`;

  const up = await uploadChunkWithFailover({
    bots: healthyBots,
    target,
    filename,
    bytes,
    caption
  });

  await safeSettled(
    fs.setDocument(
      'vaultConfig/collector',
      {
        lastRunAtMs: nowMs,
        lastOk: Boolean(up.ok),
        lastError: up.ok ? '' : String(up.error || 'upload_failed').slice(0, 180),
        lastChatId: up.ok ? String(up.chatId || target.chatId) : String(target.chatId || ''),
        lastThreadId: up.ok ? Number(up.threadId || 0) : Number(target.threadId || 0),
        lastMessageId: up.ok ? Number(up.messageId || 0) : 0,
        lastBotUsername: up.ok ? String(up.botUsername || up.botId || '') : '',
        lastTopic: String(target.matchedCategory || 'status'),
        trigger: String(trigger || 'scheduled').slice(0, 80)
      },
      { serverTimestampFields: ['updatedAt'] }
    ),
    null
  );

  if (!up.ok) {
    return { ok: false, error: up.error || 'Snapshot upload failed.', chatId: target.chatId, threadId: target.threadId };
  }
  return {
    ok: true,
    chatId: up.chatId,
    threadId: up.threadId,
    matchedCategory: target.matchedCategory || 'status',
    messageId: up.messageId,
    botId: up.botId,
    botUsername: up.botUsername || '',
    filename
  };
}

export async function loadVaultBotDocs(fs) {
  const docs = await safeSettled(
    fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'vaultBots' }],
        limit: 30
      }
    }),
    []
  );
  return docs.map((d) => {
    const id = String(d.name || '').split('/').pop();
    return { id, ...(d.data() || {}) };
  });
}

export async function loadVaultDestinations(fs) {
  const docs = await safeSettled(
    fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'vaultDestinations' }],
        limit: 20
      }
    }),
    []
  );
  return docs.map((d) => {
    const id = String(d.name || '').split('/').pop();
    return { id, ...(d.data() || {}) };
  });
}

export async function loadVaultArchives(fs, limit = 60) {
  const docs = await safeSettled(
    fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'vaultArchives' }],
        orderBy: [{ field: { fieldPath: 'createdAtMs' }, direction: 'DESCENDING' }],
        limit
      }
    }),
    []
  );
  return docs.map((d) => {
    const id = String(d.name || '').split('/').pop();
    return { id, ...(d.data() || {}) };
  });
}

export function sanitizeBotForAdminView(botDoc, nowMs = Date.now()) {
  const cd = Number(botDoc.cooldownUntilMs || 0);
  const dailyDay = String(botDoc.dailyDay || '');
  const dailyRequests = dailyDay === todayKey() ? Number(botDoc.dailyRequests || 0) : 0;
  return {
    id: botDoc.id,
    label: String(botDoc.label || botDoc.username || botDoc.id),
    username: String(botDoc.username || ''),
    telegramBotId: String(botDoc.telegramBotId || ''),
    maskedToken: String(botDoc.maskedToken || '••••••'),
    role: botDoc.role === 'backup' ? 'backup' : 'primary',
    enabled: botDoc.enabled !== false,
    source: String(botDoc.source || 'vault'),
    dailyRequests,
    lastUsedMs: Number(botDoc.lastUsedMs || 0),
    cooldownUntilMs: cd > nowMs ? cd : 0,
    cooldownRemainingSec: cd > nowMs ? Math.ceil((cd - nowMs) / 1000) : 0,
    cooldownReason: cd > nowMs ? String(botDoc.cooldownReason || '') : '',
    lastError: String(botDoc.lastError || ''),
    healthy: botDoc.enabled !== false && cd <= nowMs
  };
}

/**
 * Resolves runtime decrypted bots (stored vaultBots + optional env TELEGRAM_BOT_TOKEN fallback).
 * Strictly server-side — never returned in API JSON.
 */
async function resolveRuntimeBots(fs, env) {
  const activeMk = await resolveActiveMasterKeyPair(fs, env);
  const docs = await loadVaultBotDocs(fs);
  const resolved = [];
  const tKey = todayKey();
  const envMaster = String((env && env.VAULT_MASTER_KEY) || '').trim();

  for (const d of docs) {
    if (d.enabled === false) continue;
    let token = '';
    if (d.encryptedToken) {
      const candidates = [
        d.keyVersion ? activeMk.ring.unsealedKeys[String(d.keyVersion)] : '',
        activeMk.key,
        envMaster,
        ...Object.values(activeMk.ring.unsealedKeys || {})
      ];
      token = await decryptSecretWithKeyCandidates(d.encryptedToken, candidates);
    }
    if (!token) continue;
    resolved.push({
      id: d.id,
      label: d.label || d.username || d.id,
      username: d.username || '',
      role: d.role === 'backup' ? 'backup' : 'primary',
      enabled: true,
      token,
      dailyRequests: String(d.dailyDay || '') === tKey ? Number(d.dailyRequests || 0) : 0,
      lastUsedMs: Number(d.lastUsedMs || 0),
      cooldownUntilMs: Number(d.cooldownUntilMs || 0),
      cooldownReason: String(d.cooldownReason || ''),
      source: 'vault'
    });
  }

  // Fallback to default env bot if no vault bot is active yet
  const envToken = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  if (envToken && !resolved.some((b) => b.token === envToken)) {
    resolved.push({
      id: 'env_default_bot',
      label: 'Default Worker Bot',
      username: String(env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, ''),
      role: resolved.length === 0 ? 'primary' : 'backup',
      enabled: true,
      token: envToken,
      dailyRequests: 0,
      lastUsedMs: 0,
      cooldownUntilMs: 0,
      cooldownReason: '',
      source: 'worker_secret'
    });
  }

  return resolved;
}

async function resolveRuntimeDestinations(fs, env) {
  const list = await loadVaultDestinations(fs);
  if (list.length > 0) return list;
  const fallbackChat = String(env.TELEGRAM_ARCHIVE_CHAT_ID || env.TELEGRAM_CHAT_ID || '').trim();
  if (!fallbackChat) return [];
  return [
    {
      id: 'env_default_dest',
      label: 'Default Notification Channel (env)',
      chatId: fallbackChat,
      backupChatId: '',
      enabled: true,
      threads: {},
      source: 'worker_secret'
    }
  ];
}

async function collectBackupPayload(fs, category) {
  const generatedAt = new Date().toISOString();
  if (category === 'configs') {
    const [platform, adsControl, streakRewards, vaultSettings] = await Promise.all([
      safeSettled(fs.getDocument('systemConfig/platform'), null),
      safeSettled(fs.getDocument('systemConfig/adsControl'), null),
      safeSettled(fs.getDocument('systemConfig/streakRewards'), null),
      safeSettled(fs.getDocument('vaultConfig/settings'), null)
    ]);
    return {
      schema: 'admxtv.vault.configs.v1',
      generatedAt,
      platform: platform && platform.exists ? platform.data() : {},
      adsControl: adsControl && adsControl.exists ? adsControl.data() : {},
      streakRewards: streakRewards && streakRewards.exists ? streakRewards.data() : {},
      vaultSettings: vaultSettings && vaultSettings.exists ? vaultSettings.data() : {}
    };
  }

  if (category === 'logs') {
    const [auditDocs, eventDocs, notifDocs] = await Promise.all([
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'auditLogs' }], limit: 500 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'live_event_logs' }], limit: 1000 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'adminNotifications' }], limit: 300 } }), [])
    ]);
    return {
      schema: 'admxtv.vault.logs.v1',
      generatedAt,
      counts: {
        auditLogs: auditDocs.length,
        liveEventLogs: eventDocs.length,
        adminNotifications: notifDocs.length
      },
      auditLogs: auditDocs.map((d) => ({ id: d.name.split('/').pop(), ...(d.data() || {}) })),
      liveEventLogs: eventDocs.map((d) => ({ id: d.name.split('/').pop(), ...(d.data() || {}) })),
      adminNotifications: notifDocs.map((d) => ({ id: d.name.split('/').pop(), ...(d.data() || {}) }))
    };
  }

  if (category === 'users_rewards') {
    const [engDocs, rewardDocs, entDocs, histDocs] = await Promise.all([
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'engagement', allDescendants: true }], limit: 500 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'rewardHistory', allDescendants: true }], limit: 1000 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'entitlements', allDescendants: true }], limit: 500 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'streakHistory', allDescendants: true }], limit: 1000 } }), [])
    ]);
    return {
      schema: 'admxtv.vault.users_rewards.v1',
      generatedAt,
      counts: {
        engagement: engDocs.length,
        rewardHistory: rewardDocs.length,
        entitlements: entDocs.length,
        streakHistory: histDocs.length
      },
      engagement: engDocs.map((d) => ({ path: d.name, ...(d.data() || {}) })),
      rewardHistory: rewardDocs.map((d) => ({ path: d.name, ...(d.data() || {}) })),
      entitlements: entDocs.map((d) => ({ path: d.name, ...(d.data() || {}) })),
      streakHistory: histDocs.map((d) => ({ path: d.name, ...(d.data() || {}) }))
    };
  }

  if (category === 'status') {
    const [statusRes, streamRes, changeRes] = await Promise.all([
      safeSettled(fetch('https://axtv.xup.workers.dev/data/status.json').then((r) => (r.ok ? r.json() : null)), null),
      safeSettled(fetch('https://axtv.xup.workers.dev/data/stream-status.json').then((r) => (r.ok ? r.json() : null)), null),
      safeSettled(fetch('https://axtv.xup.workers.dev/data/change-logs.json').then((r) => (r.ok ? r.json() : null)), null)
    ]);
    return {
      schema: 'admxtv.vault.status.v1',
      generatedAt,
      status: statusRes,
      streamStatus: streamRes,
      changeLogs: changeRes
    };
  }

  throw new Error('Full Firestore backup runs via GitHub Actions offload or vault-cli.mjs to preserve Worker CPU limits.');
}

async function triggerGitHubVaultWorkflow(env, category = 'firestore') {
  const ghToken = String(env.GITHUB_DISPATCH_TOKEN || '').trim();
  const repo = String(env.GITHUB_REPO || 'ADMsHUB/IPTV').trim();
  if (!ghToken) {
    return { dispatched: false, reason: 'github_dispatch_token_unset' };
  }
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/vault-backup.yml/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ADMxTV-IPSTV-Vault',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ref: String(env.GITHUB_DEFAULT_BRANCH || 'AB'),
        inputs: { category }
      })
    });
    if (res.status === 204 || res.ok) return { dispatched: true };
    return { dispatched: false, reason: `github_http_${res.status}` };
  } catch (_) {
    return { dispatched: false, reason: 'github_network_error' };
  }
}

export async function runEncryptedVaultBackup({ fs, env, category, passphrase, actorLabel = 'admin' }) {
  const cat = normalizeVaultCategory(category);
  if (!cat || cat === 'manifests') {
    return { ok: false, status: 400, error: 'Invalid backup category.' };
  }

  const activeMk = await resolveActiveMasterKeyPair(fs, env);
  if (!activeMk.configured) {
    return {
      ok: false,
      status: activeMk.ring.sealedLocked ? 423 : 503,
      error: activeMk.ring.sealedLocked
        ? 'Server Master Key is locked. Recover it with your Recovery Key in Vault Security first.'
        : 'Server VAULT_MASTER_KEY is not initialized yet. Click "Generate Master Key" in Vault & Quota first.'
    };
  }

  const effectivePass = String(passphrase || env.VAULT_PASSPHRASE || '').trim();
  if (effectivePass.length < MIN_VAULT_PASSPHRASE_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Dual-factor encryption requires VAULT_PASSPHRASE (min ${MIN_VAULT_PASSPHRASE_LENGTH} chars) together with VAULT_MASTER_KEY.`
    };
  }

  if (cat === 'firestore') {
    const gh = await triggerGitHubVaultWorkflow(env, 'firestore');
    return {
      ok: gh.dispatched,
      status: gh.dispatched ? 202 : 400,
      offloaded: true,
      dispatched: gh.dispatched,
      error: gh.dispatched
        ? ''
        : 'Full Firestore backups are offloaded to GitHub Actions (free compute). Set GITHUB_DISPATCH_TOKEN or trigger vault-backup.yml manually.'
    };
  }

  const [settings, bots, destinations] = await Promise.all([
    loadVaultSettings(fs),
    resolveRuntimeBots(fs, env),
    resolveRuntimeDestinations(fs, env)
  ]);

  if (bots.length === 0) {
    return { ok: false, status: 400, error: 'No active Telegram bots configured in Vault pool.' };
  }
  const target = resolveDestinationTarget(destinations, cat);
  if (!target) {
    return { ok: false, status: 400, error: 'No Telegram archive supergroup/channel configured yet.' };
  }

  const payload = await collectBackupPayload(fs, cat);
  const archiveId = randomId(`va_${cat}`);
  const packed = await packAndEncryptArchiveEnvelope(payload, {
    masterKey: activeMk.key,
    passphrase: effectivePass,
    keyVersion: activeMk.keyVersion,
    archiveId,
    category: cat,
    chunkBytes: clampChunkSize(settings.chunkBytes || DEFAULT_CHUNK_BYTES),
    compress: settings.compress !== false,
    meta: {
      category: cat,
      actorLabel,
      keyVersion: activeMk.keyVersion,
      encryptionScheme: 'envelope-v2',
      createdAt: new Date().toISOString(),
      schema: payload.schema || ''
    }
  });

  const persistBotState = async (bot, outcome) => {
    if (bot.source !== 'vault') return;
    await safeSettled(
      fs.updateDocument(`vaultBots/${bot.id}`, {
        dailyDay: todayKey(),
        dailyRequests: Number(bot.dailyRequests || 0),
        lastUsedMs: Number(outcome.nowMs || Date.now()),
        cooldownUntilMs: outcome.ok ? 0 : Number((outcome.cooldown && outcome.cooldown.cooldownUntilMs) || bot.cooldownUntilMs || 0),
        cooldownReason: outcome.ok ? '' : String((outcome.cooldown && outcome.cooldown.reason) || ''),
        lastError: outcome.ok ? '' : String(outcome.error || '').slice(0, 140)
      }),
      null
    );
  };

  const partPointers = [];
  for (let i = 0; i < packed.chunks.length; i++) {
    if (i > 0) await sleepMs(Number(settings.minDelayBetweenUploadsMs || 1100));
    const chunk = packed.chunks[i];
    const caption = `🔐 ADMxTV Vault v2(k${activeMk.keyVersion}) • ${cat.toUpperCase()} • ${archiveId} (${chunk.partIndex}/${chunk.totalParts})`;
    const up = await uploadChunkWithFailover({
      bots,
      target,
      filename: chunk.filename,
      bytes: chunk.envelope,
      caption,
      onBotStateUpdate: persistBotState
    });
    if (!up.ok) {
      return { ok: false, status: 502, error: `Chunk ${chunk.partIndex}/${chunk.totalParts} upload failed: ${up.error}` };
    }
    partPointers.push({
      partIndex: chunk.partIndex,
      filename: chunk.filename,
      botId: up.botId,
      botUsername: up.botUsername,
      chatId: up.chatId,
      threadId: up.threadId,
      messageId: up.messageId,
      fileId: up.fileId,
      sizeBytes: chunk.sizeBytes,
      chunkSha256: chunk.chunkSha256,
      usedBackupChat: Boolean(up.usedBackupChat)
    });
  }

  const nowMs = Date.now();
  const manifestObj = {
    v: 2,
    encryptionScheme: 'envelope-v2',
    keyVersion: packed.keyVersion,
    wrappedDek: packed.wrappedDek,
    archiveId,
    category: cat,
    createdAt: new Date(nowMs).toISOString(),
    createdAtMs: nowMs,
    compressed: packed.compressed,
    originalBytes: packed.originalBytes,
    packedBytes: packed.packedBytes,
    totalEncryptedBytes: packed.totalEncryptedBytes,
    originalSha256: packed.originalSha256,
    packedSha256: packed.packedSha256,
    totalParts: packed.totalParts,
    encryptedMeta: packed.encryptedMeta,
    partPointers,
    source: actorLabel
  };

  // Post compact routing manifest (zero plaintext contents) to the Manifest topic thread
  const manifestTarget = resolveDestinationTarget(destinations, 'manifests') || target;
  const manifestBytes = new TextEncoder().encode(JSON.stringify(manifestObj, null, 2));
  const manifestUp = await uploadChunkWithFailover({
    bots,
    target: manifestTarget,
    filename: `manifest_${archiveId}.admvault.json`,
    bytes: manifestBytes,
    caption: `🧾 ADMxTV Manifest • ${cat.toUpperCase()} • ${archiveId} • ${packed.totalParts} part(s)`,
    onBotStateUpdate: persistBotState
  });

  const archiveRecord = {
    ...manifestObj,
    verified: true,
    manifestMessageId: manifestUp.ok ? manifestUp.messageId : 0,
    manifestFileId: manifestUp.ok ? manifestUp.fileId : '',
    manifestChatId: manifestUp.ok ? manifestUp.chatId : '',
    manifestBotId: manifestUp.ok ? manifestUp.botId : ''
  };

  await fs.setDocument(`vaultArchives/${archiveId}`, archiveRecord, {
    serverTimestampFields: ['createdAtTs']
  });

  return { ok: true, status: 200, archive: archiveRecord };
}

async function performMasterKeyRotation({
  fs,
  env,
  ring,
  extraUnsealedKeys = {},
  decoded,
  uid,
  writeAuditLog
}) {
  const sealSecret = await getServerSealSecret(env);
  if (!sealSecret || sealSecret.length < 16) {
    return {
      ok: false,
      status: 503,
      error: 'Worker keystore secret unavailable to seal server-side Master Key.'
    };
  }
  const nowMs = Date.now();
  const prevVer = Number(ring.currentVersion || 0);
  const nextVer = prevVer + 1;
  const masterKeyNew = generateMasterKeyString();
  const recoveryKeyNew = generateRecoveryKeyString();

  const [serverWrappedKey, recoveryWrappedKey, keyFingerprint, recoveryFingerprint] = await Promise.all([
    sealKeyWithSecret(masterKeyNew, sealSecret, 'ADMV2-SEAL'),
    wrapMasterKeyForRecovery(masterKeyNew, recoveryKeyNew),
    keyFingerprintHex(masterKeyNew),
    keyFingerprintHex(recoveryKeyNew)
  ]);

  const mergedKeys = {
    ...(ring.unsealedKeys || {}),
    ...extraUnsealedKeys
  };
  const envMaster = String((env && env.VAULT_MASTER_KEY) || '').trim();

  // Preserve previous key history (including sealed env_bootstrap v1 if rotating from env secret!)
  const nextKeysByVersion = {};
  const existingMap = (ring.rawDoc && ring.rawDoc.keysByVersion) || {};
  for (const [vk, val] of Object.entries(existingMap)) {
    const entry = { ...(val || {}) };
    entry.status = 'rotated';
    if (mergedKeys[vk] && !entry.serverWrappedKey) {
      entry.serverWrappedKey = await sealKeyWithSecret(mergedKeys[vk], sealSecret, 'ADMV2-SEAL');
    }
    nextKeysByVersion[vk] = entry;
  }
  if (!ring.persistedInFirestore && prevVer === 1 && mergedKeys['1']) {
    const oldFp = await keyFingerprintHex(mergedKeys['1']);
    nextKeysByVersion['1'] = {
      version: 1,
      status: 'rotated',
      source: 'env_bootstrap',
      keyFingerprint: oldFp,
      serverWrappedKey: await sealKeyWithSecret(mergedKeys['1'], sealSecret, 'ADMV2-SEAL'),
      recoveryWrappedKey: '',
      recoveryFingerprint: '',
      createdAtMs: nowMs,
      rotatedAtMs: nowMs
    };
  }

  nextKeysByVersion[String(nextVer)] = {
    version: nextVer,
    status: 'active',
    source: 'server_generated',
    keyFingerprint,
    recoveryFingerprint,
    serverWrappedKey,
    recoveryWrappedKey,
    createdAtMs: nowMs,
    rotatedAtMs: 0
  };

  // Re-wrap all Envelope v2 Archive DEKs without touching Telegram chunks or needing VAULT_PASSPHRASE
  const allArchives = await loadVaultArchives(fs, 500);
  let rewrappedCount = 0;
  let skippedLegacyCount = 0;
  const failedIds = [];

  const archiveOps = [];
  for (const arch of allArchives) {
    if (!arch.wrappedDek) {
      skippedLegacyCount += 1;
      continue;
    }
    const archVer = String(arch.keyVersion || prevVer || 1);
    const oldCandidates = [
      mergedKeys[archVer],
      mergedKeys[String(prevVer)],
      envMaster
    ].filter((k) => k && k.length >= 16);

    let rewrapped = '';
    for (const oldKey of oldCandidates) {
      try {
        rewrapped = await rewrapDekMasterLayer({
          wrappedDek: arch.wrappedDek,
          oldMasterKey: oldKey,
          newMasterKey: masterKeyNew,
          newKeyVersion: nextVer
        });
        break;
      } catch (_) {
        // try next key candidate
      }
    }
    if (!rewrapped) {
      failedIds.push(arch.archiveId || arch.id);
      continue;
    }
    archiveOps.push({
      path: `vaultArchives/${arch.archiveId || arch.id}`,
      data: {
        wrappedDek: rewrapped,
        keyVersion: nextVer,
        encryptionScheme: 'envelope-v2',
        rotatedAtMs: nowMs
      },
      updateOnly: true
    });
    rewrappedCount += 1;
  }

  if (archiveOps.length > 0) {
    if (typeof fs.batchSet === 'function') {
      await fs.batchSet(archiveOps);
    } else {
      await Promise.all(archiveOps.map((op) => fs.updateDocument(op.path, op.data)));
    }
  }

  // Re-encrypt vault bots & app credentials under the rotated Master Key (batched write)
  const botDocs = await loadVaultBotDocs(fs);
  const botOps = [];
  for (const bot of botDocs) {
    if (!bot.encryptedToken) continue;
    const plainToken = await decryptSecretWithKeyCandidates(bot.encryptedToken, [
      bot.keyVersion ? mergedKeys[String(bot.keyVersion)] : '',
      mergedKeys[String(prevVer)],
      envMaster,
      ...Object.values(mergedKeys)
    ]);
    if (!plainToken) continue;
    const newEncToken = await encryptSecretValue(plainToken, masterKeyNew);
    botOps.push({
      path: `vaultBots/${bot.id}`,
      data: {
        encryptedToken: newEncToken,
        keyVersion: nextVer
      },
      updateOnly: true
    });
  }
  if (botOps.length > 0) {
    if (typeof fs.batchSet === 'function') {
      await fs.batchSet(botOps);
    } else {
      await Promise.all(botOps.map((op) => fs.updateDocument(op.path, op.data).catch(() => {})));
    }
  }

  const appCredSnap = await safeSettled(fs.getDocument('vaultConfig/appCreds'), null);
  if (appCredSnap && appCredSnap.exists) {
    const ac = appCredSnap.data() || {};
    if (ac.encryptedApiId && ac.encryptedApiHash) {
      const cands = [
        ac.keyVersion ? mergedKeys[String(ac.keyVersion)] : '',
        mergedKeys[String(prevVer)],
        envMaster,
        ...Object.values(mergedKeys)
      ];
      const [idPlain, hashPlain] = await Promise.all([
        decryptSecretWithKeyCandidates(ac.encryptedApiId, cands),
        decryptSecretWithKeyCandidates(ac.encryptedApiHash, cands)
      ]);
      if (idPlain && hashPlain) {
        const [newEncId, newEncHash] = await Promise.all([
          encryptSecretValue(idPlain, masterKeyNew),
          encryptSecretValue(hashPlain, masterKeyNew)
        ]);
        await fs.updateDocument('vaultConfig/appCreds', {
          encryptedApiId: newEncId,
          encryptedApiHash: newEncHash,
          keyVersion: nextVer
        }).catch(() => {});
      }
    }
  }

  await fs.setDocument(
    'vaultConfig/masterKey',
    {
      currentVersion: nextVer,
      keysByVersion: nextKeysByVersion,
      updatedBy: decoded.email || uid,
      updatedAtMs: nowMs
    },
    { serverTimestampFields: ['updatedAt'] }
  );

  if (typeof writeAuditLog === 'function') {
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_master_key_rotated',
      targetUid: `v${nextVer}`,
      detail: `prev=v${prevVer}, next=v${nextVer}, rewrapped=${rewrappedCount}, legacy=${skippedLegacyCount}, failed=${failedIds.length}`
    }).catch(() => {});
  }

  return {
    ok: true,
    status: 200,
    previousVersion: prevVer,
    currentVersion: nextVer,
    keyFingerprint,
    recoveryFingerprint,
    rewrappedCount,
    skippedLegacyCount,
    failedIds,
    masterKeyOneTime: masterKeyNew,
    recoveryKeyOneTime: recoveryKeyNew
  };
}

export async function handleVaultRoute({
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
}) {
  // GET /admin/vault/overview (Role >= admin)
  if (request.method === 'GET' && route === '/admin/vault/overview') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const nowMs = Date.now();
    const [settings, botDocs, destinations, rawArchives, appCredSnap, notificationConfig, activeMk, collectorSnap] = await Promise.all([
      loadVaultSettings(fs),
      loadVaultBotDocs(fs),
      loadVaultDestinations(fs),
      loadVaultArchives(fs, 60),
      safeSettled(fs.getDocument('vaultConfig/appCreds'), null),
      loadNotificationConfig(fs),
      resolveActiveMasterKeyPair(fs, env),
      safeSettled(fs.getDocument('vaultConfig/collector'), null)
    ]);

    const archives = rawArchives.map((a) => ({
      ...a,
      hasWrappedDek: Boolean(a.wrappedDek),
      wrappedDek: undefined, // Never expose wrapped DEK blobs in passive listing
      keyVersion: Number(a.keyVersion || (a.encryptionScheme === 'envelope-v2' ? 1 : 0)),
      encryptionScheme: String(a.encryptionScheme || (a.wrappedDek || Number(a.v) === 2 ? 'envelope-v2' : 'legacy-v1'))
    }));

    const bots = botDocs.map((d) => sanitizeBotForAdminView(d, nowMs));
    const hasEnvBot = Boolean(String(env.TELEGRAM_BOT_TOKEN || '').trim());
    if (hasEnvBot) {
      bots.push({
        id: 'env_default_bot',
        label: 'Default Worker Bot (env)',
        username: String(env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, ''),
        telegramBotId: '',
        maskedToken: maskSecret(env.TELEGRAM_BOT_TOKEN),
        role: bots.length === 0 ? 'primary' : 'backup',
        enabled: true,
        source: 'worker_secret',
        dailyRequests: 0,
        lastUsedMs: 0,
        cooldownUntilMs: 0,
        cooldownRemainingSec: 0,
        cooldownReason: '',
        lastError: '',
        healthy: true
      });
    }

    const healthyBots = bots.filter((b) => b.healthy).length;
    const coolingBots = bots.filter((b) => b.cooldownRemainingSec > 0).length;
    const pausedBots = bots.filter((b) => !b.enabled).length;
    const totalDailyBotReqs = bots.reduce((s, b) => s + Number(b.dailyRequests || 0), 0);
    const totalArchivedBytes = archives.reduce((s, a) => s + Number(a.totalEncryptedBytes || 0), 0);
    const chunkBytes = clampChunkSize(settings.chunkBytes || DEFAULT_CHUNK_BYTES);
    const maxGetFileBytes = 20 * 1024 * 1024;
    const enabledDestCount = destinations.filter((d) => d.enabled !== false && d.chatId).length;
    const mirrorDestCount = destinations.filter((d) => d.enabled !== false && d.syncMode === 'mirror').length;

    const appCredsData = appCredSnap && appCredSnap.exists ? appCredSnap.data() || {} : {};
    return jsonResponse(
      {
        ok: true,
        masterKeyConfigured: activeMk.configured,
        masterKeyInfo: sanitizeMasterKeyRingForView(activeMk.ring),
        passphraseSecretConfigured: String(env.VAULT_PASSPHRASE || '').trim().length >= MIN_VAULT_PASSPHRASE_LENGTH,
        minPassphraseLength: MIN_VAULT_PASSPHRASE_LENGTH,
        githubDispatchConfigured: Boolean(String(env.GITHUB_DISPATCH_TOKEN || '').trim()),
        envNotificationChatConfigured: Boolean(String(env.TELEGRAM_CHAT_ID || '').trim()),
        optimization: {
          durableObjectsUsed: 0,
          paidKvUsed: 0,
          edgeCacheEnabled: true,
          selectiveStaticAssetBypass: true,
          githubActionsOffload: true
        },
        quota: {
          cloudflare: {
            durableObjectsUsed: 0,
            paidKvUsed: 0,
            freeDailyReqLimit: 100000,
            estimatedDailyRequests: Math.min(100000, totalDailyBotReqs * 2 + 240),
            cpuBudgetMode: 'Envelope v2 DEK + Browser WebCrypto'
          },
          firestore: {
            freeDailyReads: 50000,
            freeDailyWrites: 20000,
            freeDailyDeletes: 20000,
            archiveIndexCount: archives.length,
            botPoolCount: botDocs.length,
            destinationCount: destinations.length,
            totalArchivedBytes
          },
          telegram: {
            totalBots: bots.length,
            healthyBots,
            coolingBots,
            pausedBots,
            totalDailyBotReqs,
            aggregateMsgPerMin: healthyBots * Number(settings.maxReqPerMinPerBot || 20),
            groupUploadCapPerMin: Number(settings.maxUploadsPerMinPerGroup || 12),
            chunkBytes,
            maxGetFileBytes,
            chunkHeadroomPct: Math.round(((maxGetFileBytes - chunkBytes) / maxGetFileBytes) * 100),
            enabledDestCount,
            mirrorDestCount
          }
        },
        settings,
        notificationConfig,
        bots,
        destinations,
        archives,
        appCreds: {
          configured: Boolean(appCredsData.encryptedApiId && appCredsData.encryptedApiHash),
          maskedApiId: String(appCredsData.maskedApiId || ''),
          maskedApiHash: String(appCredsData.maskedApiHash || ''),
          accountLabel: String(appCredsData.accountLabel || ''),
          updatedAtMs: Number(appCredsData.updatedAtMs || 0)
        },
        collectorStatus: collectorSnap && collectorSnap.exists ? (collectorSnap.data() || null) : null,
        categories: VAULT_CATEGORIES
      },
      200,
      corsHeaders
    );
  }

  // POST /admin/vault/master-key/init (Owner only — generates server-side VAULT_MASTER_KEY v1 + Recovery Key)
  if (request.method === 'POST' && route === '/admin/vault/master-key/init') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const sealSecret = await getServerSealSecret(env);
    if (!sealSecret || sealSecret.length < 16) {
      return jsonResponse({ ok: false, error: 'Worker server keystore secret unavailable.' }, 503, corsHeaders);
    }
    const ring = await loadMasterKeyRing(fs, env);
    if (ring.persistedInFirestore && ring.currentVersion >= 1) {
      return jsonResponse(
        { ok: false, error: `Server Master Key is already initialized at v${ring.currentVersion}. Use Rotate Master Key instead.` },
        409,
        corsHeaders
      );
    }
    const mode = body.mode === 'adopt_env' ? 'adopt_env' : 'generate';
    const envMaster = String((env && env.VAULT_MASTER_KEY) || '').trim();
    const masterKeyStr = mode === 'adopt_env' && envMaster.length >= 16
      ? envMaster
      : generateMasterKeyString();
    const recoveryKeyStr = generateRecoveryKeyString();
    const nowMs = Date.now();

    const [serverWrappedKey, recoveryWrappedKey, keyFingerprint, recoveryFingerprint] = await Promise.all([
      sealKeyWithSecret(masterKeyStr, sealSecret, 'ADMV2-SEAL'),
      wrapMasterKeyForRecovery(masterKeyStr, recoveryKeyStr),
      keyFingerprintHex(masterKeyStr),
      keyFingerprintHex(recoveryKeyStr)
    ]);

    const doc = {
      currentVersion: 1,
      keysByVersion: {
        '1': {
          version: 1,
          status: 'active',
          source: mode === 'adopt_env' && envMaster.length >= 16 ? 'env_adopted' : 'server_generated',
          keyFingerprint,
          recoveryFingerprint,
          serverWrappedKey,
          recoveryWrappedKey,
          createdAtMs: nowMs,
          rotatedAtMs: 0
        }
      },
      updatedBy: decoded.email || uid,
      updatedAtMs: nowMs
    };
    await fs.setDocument('vaultConfig/masterKey', doc, { serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_master_key_initialized',
      targetUid: 'v1',
      detail: `mode=${mode}, fingerprint=${keyFingerprint}`
    }).catch(() => {});

    return jsonResponse(
      {
        ok: true,
        keyVersion: 1,
        keyFingerprint,
        recoveryFingerprint,
        masterKeyOneTime: masterKeyStr,
        recoveryKeyOneTime: recoveryKeyStr
      },
      200,
      corsHeaders
    );
  }

  // POST /admin/vault/master-key/rotate (Owner only — rotates Master Key & re-wraps all Archive DEKs cleanly)
  if (request.method === 'POST' && route === '/admin/vault/master-key/rotate') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const ring = await loadMasterKeyRing(fs, env);
    if (ring.sealedLocked) {
      return jsonResponse(
        { ok: false, error: 'Active Master Key is currently sealed/locked. Use Recover Master Key first.' },
        423,
        corsHeaders
      );
    }
    const result = await performMasterKeyRotation({ fs, env, ring, decoded, uid, writeAuditLog });
    return jsonResponse(result, result.status || 200, corsHeaders);
  }

  // POST /admin/vault/master-key/recover (Owner only — unwraps stored Master Key using Recovery Key & optionally rotates)
  if (request.method === 'POST' && route === '/admin/vault/master-key/recover') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const recoveryKey = String(body.recoveryKey || '').trim();
    if (!recoveryKey) {
      return jsonResponse({ ok: false, error: 'Recovery Key is required.' }, 400, corsHeaders);
    }
    const ring = await loadMasterKeyRing(fs, env);
    if (!ring.rawDoc || !ring.rawDoc.keysByVersion) {
      return jsonResponse({ ok: false, error: 'No server Master Key record found to recover.' }, 404, corsHeaders);
    }
    const targetVer = String(body.targetVersion || ring.currentVersion || 1);
    const entry = ring.rawDoc.keysByVersion[targetVer];
    if (!entry || !entry.recoveryWrappedKey) {
      return jsonResponse({ ok: false, error: `No Recovery Key configured for Master Key v${targetVer}.` }, 404, corsHeaders);
    }

    let recoveredMasterKey;
    try {
      recoveredMasterKey = await recoverMasterKeyWithRecoveryKey(entry.recoveryWrappedKey, recoveryKey);
    } catch (err) {
      return jsonResponse({ ok: false, error: err.message || 'Invalid Recovery Key.' }, 403, corsHeaders);
    }

    const sealSecret = await getServerSealSecret(env);
    const updatedKeysByVersion = { ...(ring.rawDoc.keysByVersion || {}) };
    updatedKeysByVersion[targetVer] = {
      ...entry,
      serverWrappedKey: sealSecret ? await sealKeyWithSecret(recoveredMasterKey, sealSecret, 'ADMV2-SEAL') : entry.serverWrappedKey
    };

    const extraUnsealed = { [targetVer]: recoveredMasterKey };
    // Try unsealing any other historical versions too if recovery succeeded
    const rotateAfterRecover = body.rotateAfterRecover !== false;
    if (rotateAfterRecover) {
      const updatedRing = {
        ...ring,
        rawDoc: { ...ring.rawDoc, keysByVersion: updatedKeysByVersion },
        unsealedKeys: { ...(ring.unsealedKeys || {}), ...extraUnsealed }
      };
      const rotRes = await performMasterKeyRotation({
        fs,
        env,
        ring: updatedRing,
        extraUnsealedKeys: extraUnsealed,
        decoded,
        uid,
        writeAuditLog
      });
      if (!rotRes.ok) return jsonResponse(rotRes, rotRes.status || 500, corsHeaders);
      await writeAuditLog(fs, {
        actorUid: uid,
        actorEmail: decoded.email || '',
        action: 'vault_master_key_recovered_and_rotated',
        targetUid: `v${rotRes.currentVersion}`,
        detail: `recovered=v${targetVer}, rotatedTo=v${rotRes.currentVersion}, rewrapped=${rotRes.rewrappedCount}`
      }).catch(() => {});
      return jsonResponse(
        {
          ...rotRes,
          recoveredVersion: Number(targetVer),
          rotatedAfterRecover: true
        },
        200,
        corsHeaders
      );
    }

    await fs.setDocument(
      'vaultConfig/masterKey',
      {
        ...ring.rawDoc,
        keysByVersion: updatedKeysByVersion,
        updatedBy: decoded.email || uid,
        updatedAtMs: Date.now()
      },
      { serverTimestampFields: ['updatedAt'] }
    );
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_master_key_recovered',
      targetUid: `v${targetVer}`,
      detail: `Re-sealed Master Key v${targetVer} using Recovery Key.`
    }).catch(() => {});

    return jsonResponse(
      {
        ok: true,
        recoveredVersion: Number(targetVer),
        currentVersion: Number(ring.currentVersion || targetVer),
        keyFingerprint: String(entry.keyFingerprint || ''),
        rotatedAfterRecover: false,
        masterKeyOneTime: recoveredMasterKey
      },
      200,
      corsHeaders
    );
  }

  // POST /admin/vault/peel-master-layer (Role >= admin — removes ONLY the Master Key outer layer so browser unwraps inner DEK with VAULT_PASSPHRASE)
  if (request.method === 'POST' && route === '/admin/vault/peel-master-layer') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const archiveId = String(body.archiveId || '').trim();
    if (!/^va_[a-zA-Z0-9_-]{4,64}$/.test(archiveId)) {
      return jsonResponse({ ok: false, error: 'Valid archiveId required.' }, 400, corsHeaders);
    }
    const snap = await fs.getDocument(`vaultArchives/${archiveId}`);
    if (!snap.exists) {
      return jsonResponse({ ok: false, error: 'Archive not found.' }, 404, corsHeaders);
    }
    const archive = snap.data() || {};
    if (!archive.wrappedDek) {
      return jsonResponse(
        {
          ok: true,
          archiveId,
          encryptionScheme: 'legacy-v1',
          keyVersion: 0,
          innerWrappedDek: ''
        },
        200,
        corsHeaders
      );
    }

    const ring = await loadMasterKeyRing(fs, env);
    if (ring.sealedLocked && !String(body.overrideMasterKey || env.VAULT_MASTER_KEY || '').trim()) {
      return jsonResponse(
        { ok: false, error: 'Server Master Key is locked. Use Recovery Key to unseal Vault first.' },
        423,
        corsHeaders
      );
    }
    const overrideMk = String(body.overrideMasterKey || '').trim();
    const envMaster = String((env && env.VAULT_MASTER_KEY) || '').trim();
    const archVer = String(archive.keyVersion || ring.currentVersion || 1);
    const candidates = [
      overrideMk,
      ring.unsealedKeys[archVer],
      ring.unsealedKeys[String(ring.currentVersion)],
      envMaster,
      ...Object.values(ring.unsealedKeys || {})
    ].filter((k) => k && String(k).trim().length >= 16);

    for (const mk of candidates) {
      try {
        const peeled = await peelMasterLayerFromWrappedDek(archive.wrappedDek, mk, archive.keyVersion || null);
        return jsonResponse(
          {
            ok: true,
            archiveId,
            encryptionScheme: 'envelope-v2',
            keyVersion: peeled.keyVersion,
            innerWrappedDek: peeled.innerWrappedDek
          },
          200,
          corsHeaders
        );
      } catch (_) {
        // try next key candidate
      }
    }
    return jsonResponse(
      {
        ok: false,
        error: `VAULT_MASTER_KEY (v${archVer}) is required and did not match this archive's Master Key layer.`
      },
      403,
      corsHeaders
    );
  }

  // POST /admin/vault/settings (Role >= admin)
  if (request.method === 'POST' && route === '/admin/vault/settings') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const chunkBytes = clampChunkSize(body.chunkBytes || DEFAULT_CHUNK_BYTES);
    const next = {
      chunkBytes,
      compress: body.compress !== false,
      maxUploadsPerMinPerGroup: Math.min(18, Math.max(2, Math.floor(Number(body.maxUploadsPerMinPerGroup) || 12))),
      maxReqPerMinPerBot: Math.min(28, Math.max(4, Math.floor(Number(body.maxReqPerMinPerBot) || 20))),
      minDelayBetweenUploadsMs: Math.min(5000, Math.max(500, Math.floor(Number(body.minDelayBetweenUploadsMs) || 1100))),
      autoPruneVerifiedLogs: Boolean(body.autoPruneVerifiedLogs),
      logRetentionDays: Math.min(365, Math.max(7, Math.floor(Number(body.logRetentionDays) || 30))),
      updatedBy: decoded.email || uid,
      updatedAtMs: Date.now()
    };
    await fs.setDocument('vaultConfig/settings', next, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_settings_updated',
      detail: `chunkBytes=${next.chunkBytes}, compress=${next.compress}, maxGrp=${next.maxUploadsPerMinPerGroup}/m, autoPrune=${next.autoPruneVerifiedLogs}`
    }).catch(() => {});
    return jsonResponse({ ok: true, settings: next, minChunkBytes: MIN_CHUNK_BYTES, maxChunkBytes: MAX_CHUNK_BYTES }, 200, corsHeaders);
  }

  // POST /admin/vault/bots/upsert (Owner only)
  if (request.method === 'POST' && route === '/admin/vault/bots/upsert') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const activeMk = await resolveActiveMasterKeyPair(fs, env);
    if (!activeMk.configured) {
      return jsonResponse(
        { ok: false, error: 'Initialize Server VAULT_MASTER_KEY in Vault & Quota before saving bot tokens.' },
        503,
        corsHeaders
      );
    }
    const token = String(body.token || '').trim();
    const role = body.role === 'backup' ? 'backup' : 'primary';
    const label = String(body.label || '').trim().slice(0, 64);
    const verified = await verifyBotToken(token);
    if (!verified.ok) {
      return jsonResponse({ ok: false, error: verified.error || 'Telegram rejected this bot token.' }, 400, corsHeaders);
    }
    const botId = `bot_${verified.botId}`;
    const encryptedToken = await encryptSecretValue(token, activeMk.key);
    const doc = {
      label: label || `@${verified.username}` || verified.firstName || botId,
      username: verified.username,
      telegramBotId: verified.botId,
      maskedToken: maskSecret(token),
      encryptedToken,
      keyVersion: activeMk.keyVersion,
      role,
      enabled: body.enabled !== false,
      source: 'vault',
      dailyDay: todayKey(),
      dailyRequests: 0,
      lastUsedMs: 0,
      cooldownUntilMs: 0,
      cooldownReason: '',
      lastError: '',
      updatedBy: decoded.email || uid
    };
    await fs.setDocument(`vaultBots/${botId}`, doc, { serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_bot_added',
      targetUid: botId,
      detail: `Added bot @${verified.username || verified.botId} (${role}, kv=${activeMk.keyVersion})`
    }).catch(() => {});
    return jsonResponse({ ok: true, bot: sanitizeBotForAdminView({ id: botId, ...doc }) }, 200, corsHeaders);
  }

  // POST /admin/vault/bots/toggle (Owner only)
  if (request.method === 'POST' && route === '/admin/vault/bots/toggle') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const botId = String(body.botId || '').trim();
    if (!/^bot_[0-9]+$/.test(botId)) {
      return jsonResponse({ ok: false, error: 'Valid vault botId required.' }, 400, corsHeaders);
    }
    const patch = { enabled: Boolean(body.enabled) };
    if (body.clearCooldown) {
      patch.cooldownUntilMs = 0;
      patch.cooldownReason = '';
      patch.lastError = '';
    }
    await fs.updateDocument(`vaultBots/${botId}`, patch);
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_bot_toggled',
      targetUid: botId,
      detail: `enabled=${patch.enabled}, clearCooldown=${Boolean(body.clearCooldown)}`
    }).catch(() => {});
    return jsonResponse({ ok: true, botId, ...patch }, 200, corsHeaders);
  }

  // POST /admin/vault/bots/remove (Owner only)
  if (request.method === 'POST' && route === '/admin/vault/bots/remove') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const botId = String(body.botId || '').trim();
    if (!/^bot_[0-9]+$/.test(botId)) {
      return jsonResponse({ ok: false, error: 'Valid vault botId required.' }, 400, corsHeaders);
    }
    await fs.deleteDocument(`vaultBots/${botId}`);
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_bot_removed',
      targetUid: botId,
      detail: 'Removed from Vault rotation pool.'
    }).catch(() => {});
    return jsonResponse({ ok: true, removedBotId: botId }, 200, corsHeaders);
  }

  // POST /admin/vault/bots/test (Role >= admin)
  if (request.method === 'POST' && route === '/admin/vault/bots/test') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const botId = String(body.botId || '').trim();
    const bots = await resolveRuntimeBots(fs, env);
    const bot = bots.find((b) => b.id === botId);
    if (!bot) return jsonResponse({ ok: false, error: 'Bot not found or master key missing.' }, 404, corsHeaders);
    const check = await verifyBotToken(bot.token);
    return jsonResponse({ ok: check.ok, botId, latencyMs: check.latencyMs || 0, username: check.username || '', error: check.error || '' }, check.ok ? 200 : 400, corsHeaders);
  }

  // POST /admin/vault/bots/clear-cooldowns (Role >= admin)
  if (request.method === 'POST' && route === '/admin/vault/bots/clear-cooldowns') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const docs = await loadVaultBotDocs(fs);
    const ops = docs
      .filter((d) => Number(d.cooldownUntilMs || 0) > 0 || d.cooldownReason || d.lastError)
      .map((d) => ({
        path: `vaultBots/${d.id}`,
        data: {
          cooldownUntilMs: 0,
          cooldownReason: '',
          lastError: ''
        },
        updateOnly: true
      }));
    if (ops.length > 0) {
      if (typeof fs.batchSet === 'function') {
        await fs.batchSet(ops);
      } else {
        await Promise.all(ops.map((op) => fs.updateDocument(op.path, op.data).catch(() => {})));
      }
    }
    return jsonResponse({ ok: true, cleared: ops.length }, 200, corsHeaders);
  }

  async function probeTelegramChatAcrossBots(healthyBots, chatId) {
    let lastInfo = null;
    const excluded = [];
    while (excluded.length < healthyBots.length) {
      const b = selectNextBot(healthyBots, { excludeBotIds: excluded });
      if (!b) break;
      excluded.push(b.id);
      const info = await getTelegramChatInfo({ token: b.token, chatId });
      lastInfo = { ...info, botId: b.id, botUsername: b.username || '' };
      if (info.ok) return lastInfo;
    }
    return lastInfo;
  }

  function buildChatDetectionPatch(info) {
    if (!info || !info.ok) return {};
    return {
      chatType: info.type || '',
      chatKind: info.chatKind || 'unknown',
      chatKindLabel: info.chatKindLabel || 'Unknown',
      isForum: Boolean(info.isForum),
      supportsTopics: Boolean(info.supportsTopics),
      chatTitle: String(info.title || '').slice(0, 128),
      chatUsername: String(info.username || '').slice(0, 64),
      detectedAtMs: Date.now()
    };
  }

  // POST /admin/vault/destinations/detect (Role >= admin — auto-detect Channel vs Group vs Topic-Based Forum Group)
  if (request.method === 'POST' && route === '/admin/vault/destinations/detect') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const chatId = String(body.chatId || '').trim();
    if (!/^-?\d{5,20}$/.test(chatId)) {
      return jsonResponse({ ok: false, verified: false, error: 'Valid numeric Telegram chat_id required (e.g. -1001234567890).', inferred: inferChatKindFromId(chatId) }, 400, corsHeaders);
    }
    const bots = await resolveRuntimeBots(fs, env);
    const healthyBots = bots.filter((b) => isBotHealthy(b));
    if (healthyBots.length === 0) {
      return jsonResponse({
        ok: false,
        verified: false,
        error: 'No healthy Telegram bots available in pool to inspect this chat_id.',
        inferred: inferChatKindFromId(chatId)
      }, 400, corsHeaders);
    }
    const chatInfo = await probeTelegramChatAcrossBots(healthyBots, chatId);
    if (!chatInfo || !chatInfo.ok) {
      return jsonResponse({
        ok: false,
        verified: false,
        chatId,
        error: (chatInfo && chatInfo.error) || 'Could not inspect chat_id. Ensure a pool bot is added to this group/channel.',
        inferred: inferChatKindFromId(chatId)
      }, 400, corsHeaders);
    }

    const patch = buildChatDetectionPatch(chatInfo);
    let persisted = false;
    const destId = String(body.destId || body.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (body.persist === true && destId && !requireRole('owner')) {
      const snap = await safeSettled(fs.getDocument(`vaultDestinations/${destId}`), null);
      if (snap && snap.exists) {
        await safeSettled(fs.updateDocument(`vaultDestinations/${destId}`, patch), null);
        persisted = true;
      }
    }

    return jsonResponse({
      ok: true,
      verified: true,
      chatId: chatInfo.id || chatId,
      type: chatInfo.type,
      isForum: Boolean(chatInfo.isForum),
      chatKind: chatInfo.chatKind,
      chatKindLabel: chatInfo.chatKindLabel,
      supportsTopics: Boolean(chatInfo.supportsTopics),
      title: chatInfo.title || '',
      username: chatInfo.username || '',
      botId: chatInfo.botId || '',
      botUsername: chatInfo.botUsername || '',
      detectedAtMs: patch.detectedAtMs,
      persisted
    }, 200, corsHeaders);
  }

  // POST /admin/vault/destinations/upsert (Owner only)
  if (request.method === 'POST' && route === '/admin/vault/destinations/upsert') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const rawId = String(body.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || randomId('dest');
    const label = String(body.label || '').trim().slice(0, 64);
    const chatId = String(body.chatId || '').trim();
    const backupChatId = String(body.backupChatId || '').trim();
    const syncMode = body.syncMode === 'mirror' ? 'mirror' : 'primary';
    if (!/^-?\d{5,20}$/.test(chatId)) {
      return jsonResponse({ ok: false, error: 'Valid numeric Telegram chat_id required (e.g. -1001234567890).' }, 400, corsHeaders);
    }
    if (backupChatId && !/^-?\d{5,20}$/.test(backupChatId)) {
      return jsonResponse({ ok: false, error: 'Backup chat_id must be numeric or empty.' }, 400, corsHeaders);
    }
    const threadsIn = body.threads && typeof body.threads === 'object' ? body.threads : {};
    const threads = {};
    for (const cat of VAULT_CATEGORIES) {
      const val = threadsIn[cat];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        const n = Math.floor(Number(val));
        if (!Number.isFinite(n) || n < 0) {
          return jsonResponse({ ok: false, error: `Invalid topic thread ID for ${cat}.` }, 400, corsHeaders);
        }
        threads[cat] = n;
      }
    }

    // Best-effort live auto-detection of chat type (Channel vs Group vs Topic-Based Group)
    let detectPatch = {};
    try {
      const bots = await resolveRuntimeBots(fs, env);
      const healthyBots = bots.filter((b) => isBotHealthy(b));
      if (healthyBots.length > 0) {
        const info = await probeTelegramChatAcrossBots(healthyBots, chatId);
        if (info && info.ok) detectPatch = buildChatDetectionPatch(info);
      }
    } catch (_) {}

    if (Object.keys(detectPatch).length === 0) {
      const existingSnap = await safeSettled(fs.getDocument(`vaultDestinations/${rawId}`), null);
      const prev = existingSnap && existingSnap.exists ? (existingSnap.data() || {}) : null;
      if (prev && String(prev.chatId || '').trim() === chatId && prev.chatKind) {
        detectPatch = {
          chatType: prev.chatType || '',
          chatKind: prev.chatKind,
          chatKindLabel: prev.chatKindLabel || '',
          isForum: Boolean(prev.isForum),
          supportsTopics: Boolean(prev.supportsTopics),
          chatTitle: prev.chatTitle || '',
          chatUsername: prev.chatUsername || '',
          detectedAtMs: Number(prev.detectedAtMs || 0)
        };
      }
    }

    const doc = {
      label: label || detectPatch.chatTitle || 'Archive Destination',
      chatId,
      backupChatId,
      syncMode,
      threads,
      ...detectPatch,
      enabled: body.enabled !== false,
      updatedBy: decoded.email || uid,
      updatedAtMs: Date.now()
    };
    await fs.setDocument(`vaultDestinations/${rawId}`, doc, { serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_destination_updated',
      targetUid: rawId,
      detail: `chatId=${chatId}, kind=${doc.chatKind || 'unverified'}, syncMode=${syncMode}, threads=${Object.keys(threads).length}`
    }).catch(() => {});
    return jsonResponse({ ok: true, destination: { id: rawId, ...doc } }, 200, corsHeaders);
  }

  // POST /admin/vault/destinations/remove (Owner only)
  if (request.method === 'POST' && route === '/admin/vault/destinations/remove') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const destId = String(body.destId || body.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!destId) return jsonResponse({ ok: false, error: 'Valid destination id required.' }, 400, corsHeaders);
    await fs.deleteDocument(`vaultDestinations/${destId}`);
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_destination_removed',
      targetUid: destId,
      detail: 'Removed archive supergroup/channel from destination pool.'
    }).catch(() => {});
    return jsonResponse({ ok: true, removedDestId: destId }, 200, corsHeaders);
  }

  // POST /admin/vault/destinations/auto-topics (Owner only — auto-create missing Telegram Forum Topics)
  if (request.method === 'POST' && route === '/admin/vault/destinations/auto-topics') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const destId = String(body.destId || body.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const destSnap = destId ? await safeSettled(fs.getDocument(`vaultDestinations/${destId}`), null) : null;
    const existingDest = destSnap && destSnap.exists ? (destSnap.data() || {}) : null;

    const chatId = String(body.chatId || (existingDest && existingDest.chatId) || '').trim();
    if (!/^-?\d{5,20}$/.test(chatId)) {
      return jsonResponse({ ok: false, error: 'Valid numeric Supergroup chat_id required (e.g. -1001234567890).' }, 400, corsHeaders);
    }

    const bots = await resolveRuntimeBots(fs, env);
    const healthyBots = bots.filter((b) => isBotHealthy(b));
    if (healthyBots.length === 0) {
      return jsonResponse({ ok: false, error: 'No healthy Telegram bots available in pool to create topics.' }, 400, corsHeaders);
    }

    // Build merged thread map (existing Firestore threads overridden by any manual modal inputs passed)
    const mergedThreads = {};
    const savedThreads = (existingDest && existingDest.threads) || {};
    const incomingThreads = body.existingThreads && typeof body.existingThreads === 'object' ? body.existingThreads : {};
    for (const cat of VAULT_CATEGORIES) {
      const fromIn = incomingThreads[cat];
      const fromSaved = savedThreads[cat];
      const raw = (fromIn !== undefined && fromIn !== null && String(fromIn).trim() !== '') ? fromIn : fromSaved;
      if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
        const n = Math.floor(Number(raw));
        if (Number.isFinite(n) && n > 0) mergedThreads[cat] = n;
      }
    }

    const requestedCats = Array.isArray(body.categories) && body.categories.length > 0
      ? body.categories.map((c) => normalizeVaultCategory(c)).filter(Boolean)
      : [...VAULT_CATEGORIES];
    const targetCats = [...new Set(requestedCats)];
    if (targetCats.length === 0) {
      return jsonResponse({ ok: false, error: 'No valid topic categories requested.' }, 400, corsHeaders);
    }

    const overwriteExisting = Boolean(body.overwriteExisting);
    const topicNamesIn = body.topicNames && typeof body.topicNames === 'object' ? body.topicNames : {};

    // Check forum capability via getChat (failover across healthy bots if a bot isn't a member)
    const chatInfo = await probeTelegramChatAcrossBots(healthyBots, chatId);
    const chatDetectPatch = buildChatDetectionPatch(chatInfo);
    if (existingDest && destId && chatInfo && chatInfo.ok) {
      await safeSettled(fs.updateDocument(`vaultDestinations/${destId}`, chatDetectPatch), null);
    }
    if (chatInfo && chatInfo.ok && !chatInfo.isForum) {
      const kindDesc = chatInfo.chatKind === 'channel'
        ? `Channel "${chatInfo.title || chatId}" does not support Forum Topics. Uploads will go directly to the main channel.`
        : `Group "${chatInfo.title || chatId}" does not have Forum Topics enabled. Turn ON "Topics" in Telegram Group Info → Edit → Topics, or enter manual Topic IDs instead.`;
      return jsonResponse(
        {
          ok: false,
          error: kindDesc,
          chatTitle: chatInfo.title || '',
          chatType: chatInfo.type || '',
          chatKind: chatInfo.chatKind || 'supergroup',
          chatKindLabel: chatInfo.chatKindLabel || 'Group',
          supportsTopics: false,
          isForum: false
        },
        400,
        corsHeaders
      );
    }

    const created = {};
    const skipped = [];
    const errors = [];
    const maxPerBatch = Math.max(1, Math.min(15, Math.floor(Number(body.maxPerBatch) || 12)));
    let botUsed = (chatInfo && (chatInfo.botUsername || chatInfo.botId)) || '';
    let attemptedCount = 0;

    for (let i = 0; i < targetCats.length; i++) {
      const cat = targetCats[i];
      if (!overwriteExisting && Number(mergedThreads[cat] || 0) > 0) {
        skipped.push(cat);
        continue;
      }
      if (attemptedCount >= maxPerBatch) {
        continue;
      }
      if (attemptedCount > 0) {
        await sleepMs(220);
      }
      attemptedCount++;

      const def = VAULT_TOPIC_DEFAULTS[cat] || { name: `ADMxTV ${cat}`, iconColor: 7322096 };
      const topicName = String(topicNamesIn[cat] || def.name || cat).trim().slice(0, 128) || def.name;

      const excludedBots = [];
      let topicRes = null;
      while (excludedBots.length < healthyBots.length) {
        const b = selectNextBot(healthyBots, { excludeBotIds: excludedBots });
        if (!b) break;
        excludedBots.push(b.id);
        const attempt = await createTelegramForumTopic({
          token: b.token,
          chatId,
          name: topicName,
          iconColor: def.iconColor
        });
        topicRes = { ...attempt, botId: b.id, botUsername: b.username || '' };
        if (attempt.ok && attempt.threadId > 0) {
          b.dailyRequests = Number(b.dailyRequests || 0) + 1;
          b.lastUsedMs = Date.now();
          botUsed = b.username || b.id;
          if (b.source === 'vault') {
            await safeSettled(
              fs.updateDocument(`vaultBots/${b.id}`, {
                dailyDay: todayKey(),
                dailyRequests: b.dailyRequests,
                lastUsedMs: b.lastUsedMs
              }),
              null
            );
          }
          break;
        }
        if (attempt.cooldown && b.source === 'vault') {
          await safeSettled(
            fs.updateDocument(`vaultBots/${b.id}`, {
              cooldownUntilMs: attempt.cooldown.cooldownUntilMs,
              cooldownReason: attempt.cooldown.reason,
              lastError: String(attempt.error || '').slice(0, 140)
            }),
            null
          );
        }
      }

      if (topicRes && topicRes.ok && topicRes.threadId > 0) {
        mergedThreads[cat] = topicRes.threadId;
        created[cat] = {
          threadId: topicRes.threadId,
          name: topicRes.name || topicName,
          iconColor: topicRes.iconColor
        };
      } else {
        const errMsg = (topicRes && topicRes.error) || 'Failed to create topic.';
        errors.push({ category: cat, error: errMsg });
        if (/not enough rights|CHAT_ADMIN_REQUIRED|manage topics|not a forum|chat not found/i.test(errMsg)) {
          break;
        }
      }
    }

    const remainingMissing = targetCats.filter(
      (c) => !created[c] && !(Number(mergedThreads[c] || 0) > 0)
    ).length;

    const createdCount = Object.keys(created).length;
    let persisted = false;
    if (existingDest && destId && createdCount > 0) {
      await fs.updateDocument(`vaultDestinations/${destId}`, {
        threads: mergedThreads,
        updatedBy: decoded.email || uid,
        updatedAtMs: Date.now()
      });
      persisted = true;
    }

    if (createdCount > 0) {
      await writeAuditLog(fs, {
        actorUid: uid,
        actorEmail: decoded.email || '',
        action: 'vault_topics_auto_created',
        targetUid: destId || chatId,
        detail: `chatId=${chatId}, created=${createdCount}, skipped=${skipped.length}, remaining=${remainingMissing}, persisted=${persisted}`
      }).catch(() => {});
    }

    const ok = createdCount > 0 || errors.length === 0;
    return jsonResponse(
      {
        ok,
        chatId,
        destId: existingDest ? destId : '',
        chatTitle: (chatInfo && chatInfo.title) || '',
        chatKind: (chatInfo && chatInfo.chatKind) || '',
        chatKindLabel: (chatInfo && chatInfo.chatKindLabel) || '',
        supportsTopics: Boolean(chatInfo && chatInfo.supportsTopics),
        botUsed,
        created,
        skipped,
        errors,
        batchLimit: maxPerBatch,
        remainingMissing,
        error: !ok && errors[0] ? errors[0].error : '',
        threads: mergedThreads,
        persisted
      },
      ok ? 200 : 400,
      corsHeaders
    );
  }

  // POST /admin/vault/destinations/test (Role >= admin)
  if (request.method === 'POST' && route === '/admin/vault/destinations/test') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const destId = String(body.destId || body.id || '').trim();
    const category = normalizeVaultCategory(body.category) || 'custom_files';
    const destinations = await resolveRuntimeDestinations(fs, env);
    const chosen = destinations.find((d) => d.id === destId) || destinations[0];
    if (!chosen || !chosen.chatId) {
      return jsonResponse({ ok: false, error: 'Destination not configured.' }, 400, corsHeaders);
    }
    const target = resolveDestinationTarget([chosen], category);
    const bots = await resolveRuntimeBots(fs, env);
    if (bots.length === 0) return jsonResponse({ ok: false, error: 'No active Telegram bots in pool.' }, 400, corsHeaders);
    const bot = bots.find((b) => isBotHealthy(b)) || bots[0];
    const testBytes = new TextEncoder().encode(
      JSON.stringify({ ok: true, test: 'ADMxTV Vault Destination Probe', destId: chosen.id, category, at: new Date().toISOString() }, null, 2)
    );
    const up = await uploadDocumentChunk({
      token: bot.token,
      chatId: target.chatId,
      threadId: target.threadId,
      filename: `vault_probe_${Date.now()}.json`,
      bytes: testBytes,
      caption: `✅ ADMxTV Vault Probe • ${chosen.label || chosen.id} • topic=${category} via @${bot.username || bot.id}`
    });
    return jsonResponse({ ok: up.ok, botId: bot.id, botUsername: bot.username, ...up }, up.ok ? 200 : 400, corsHeaders);
  }

  // POST /admin/vault/notifications (Owner only — configure Telegram alert channel & bot)
  if (request.method === 'POST' && route === '/admin/vault/notifications') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const chatId = String(body.chatId || '').trim();
    if (chatId && !/^-?\d{5,20}$/.test(chatId)) {
      return jsonResponse({ ok: false, error: 'Notification chat_id must be numeric (e.g. -1001234567890) or blank to use default secret.' }, 400, corsHeaders);
    }
    const threadId = Math.max(0, Math.floor(Number(body.threadId || 0)));
    const preferredBotId = String(body.preferredBotId || 'auto').trim().slice(0, 64) || 'auto';
    const evIn = body.events && typeof body.events === 'object' ? body.events : {};
    // Best-effort live auto-detection for notification destination
    let notifDetect = {};
    if (chatId) {
      try {
        const bots = await resolveRuntimeBots(fs, env);
        const healthyBots = bots.filter((b) => isBotHealthy(b));
        if (healthyBots.length > 0) {
          const info = await probeTelegramChatAcrossBots(healthyBots, chatId);
          if (info && info.ok) notifDetect = buildChatDetectionPatch(info);
        }
      } catch (_) {}

      if (Object.keys(notifDetect).length === 0) {
        const prevSnap = await safeSettled(fs.getDocument('vaultConfig/notifications'), null);
        const prev = prevSnap && prevSnap.exists ? (prevSnap.data() || {}) : null;
        if (prev && String(prev.chatId || '').trim() === chatId && prev.chatKind) {
          notifDetect = {
            chatType: prev.chatType || '',
            chatKind: prev.chatKind,
            chatKindLabel: prev.chatKindLabel || '',
            isForum: Boolean(prev.isForum),
            supportsTopics: Boolean(prev.supportsTopics),
            chatTitle: prev.chatTitle || '',
            chatUsername: prev.chatUsername || '',
            detectedAtMs: Number(prev.detectedAtMs || 0)
          };
        }
      }
    }

    const next = {
      enabled: body.enabled !== false,
      chatId,
      threadId: Number.isFinite(threadId) ? threadId : 0,
      preferredBotId,
      ...notifDetect,
      events: {
        auth: evIn.auth !== false,
        config: evIn.config !== false,
        health: evIn.health !== false,
        vault: evIn.vault !== false,
        fraud: evIn.fraud !== false
      },
      updatedBy: decoded.email || uid,
      updatedAtMs: Date.now()
    };
    await fs.setDocument('vaultConfig/notifications', next, { serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_notifications_updated',
      detail: `enabled=${next.enabled}, chatId=${chatId || 'env_default'}, kind=${next.chatKind || 'unverified'}, thread=${next.threadId}, bot=${preferredBotId}`
    }).catch(() => {});
    return jsonResponse({ ok: true, notificationConfig: next }, 200, corsHeaders);
  }

  // POST /admin/vault/notifications/test (Role >= admin)
  if (request.method === 'POST' && route === '/admin/vault/notifications/test') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const sent = await dispatchTelegramEvent(fs, env, {
      severity: 'info',
      type: 'vault',
      category: 'notifications',
      title: 'IPSTV Vault Notification Channel Test',
      message: `Operational alert test sent by ${decoded.email || uid}.`,
      ignoreEventFilter: true
    });
    return jsonResponse(
      { ok: sent.sent, error: sent.error || sent.reason || '', ...sent },
      sent.sent ? 200 : 400,
      corsHeaders
    );
  }

  // POST /admin/vault/collect-now (Role >= admin — immediately collect & upload live status snapshot into Telegram)
  if (request.method === 'POST' && route === '/admin/vault/collect-now') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const collected = await runScheduledTelegramSnapshot(fs, env, { trigger: decoded.email || uid });
    return jsonResponse(collected, collected.ok ? 200 : 400, corsHeaders);
  }

  // POST /admin/vault/app-creds (Owner only — optional encrypted api_id / api_hash for external CLI backup tool)
  if (request.method === 'POST' && route === '/admin/vault/app-creds') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const activeMk = await resolveActiveMasterKeyPair(fs, env);
    if (!activeMk.configured) {
      return jsonResponse({ ok: false, error: 'Server VAULT_MASTER_KEY required before saving API credentials.' }, 503, corsHeaders);
    }
    const apiId = String(body.apiId || '').trim();
    const apiHash = String(body.apiHash || '').trim();
    const accountLabel = String(body.accountLabel || '').trim().slice(0, 64);
    if (!/^\d{4,12}$/.test(apiId) || !/^[a-fA-F0-9]{20,64}$/.test(apiHash)) {
      return jsonResponse({ ok: false, error: 'Enter a numeric Telegram api_id and valid hex api_hash.' }, 400, corsHeaders);
    }
    const [encryptedApiId, encryptedApiHash] = await Promise.all([
      encryptSecretValue(apiId, activeMk.key),
      encryptSecretValue(apiHash, activeMk.key)
    ]);
    await fs.setDocument(
      'vaultConfig/appCreds',
      {
        accountLabel,
        encryptedApiId,
        encryptedApiHash,
        keyVersion: activeMk.keyVersion,
        maskedApiId: maskSecret(apiId),
        maskedApiHash: maskSecret(apiHash),
        updatedBy: decoded.email || uid,
        updatedAtMs: Date.now()
      },
      { serverTimestampFields: ['updatedAt'] }
    );
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_app_creds_updated',
      detail: `Encrypted external CLI credentials saved (${accountLabel || 'unlabeled'}, kv=${activeMk.keyVersion})`
    }).catch(() => {});
    return jsonResponse({ ok: true, maskedApiId: maskSecret(apiId), maskedApiHash: maskSecret(apiHash) }, 200, corsHeaders);
  }

  // POST /admin/vault/backup (Role >= admin)
  if (request.method === 'POST' && route === '/admin/vault/backup') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const category = normalizeVaultCategory(body.category);
    const result = await runEncryptedVaultBackup({
      fs,
      env,
      category,
      passphrase: body.passphrase,
      actorLabel: decoded.email || uid
    });
    if (result.ok && result.archive) {
      await writeAuditLog(fs, {
        actorUid: uid,
        actorEmail: decoded.email || '',
        action: 'vault_backup_created',
        targetUid: result.archive.archiveId,
        detail: `category=${category}, parts=${result.archive.totalParts}, encBytes=${result.archive.totalEncryptedBytes}`
      }).catch(() => {});
    }
    return jsonResponse(result, result.status || (result.ok ? 200 : 400), corsHeaders);
  }

  // POST /admin/vault/chunk-upload (Role >= admin — streams a single browser-encrypted .admvault chunk to Telegram topic(s))
  if (request.method === 'POST' && route === '/admin/vault/chunk-upload') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const urlObj = new URL(request.url);
    const archiveId = String(urlObj.searchParams.get('archiveId') || '').trim();
    const partIndex = Math.floor(Number(urlObj.searchParams.get('partIndex') || 0));
    const totalParts = Math.floor(Number(urlObj.searchParams.get('totalParts') || 0));
    const category = normalizeVaultCategory(urlObj.searchParams.get('category')) || 'custom_files';
    const expectedSha = String(urlObj.searchParams.get('chunkSha256') || '').trim().toLowerCase();
    const originalFilename = String(urlObj.searchParams.get('filename') || 'upload.bin').slice(0, 120);
    const syncAll = urlObj.searchParams.get('syncAll') === '1';

    if (!/^va_[a-zA-Z0-9_-]{4,64}$/.test(archiveId) || partIndex < 1 || totalParts < partIndex) {
      return jsonResponse({ ok: false, error: 'Valid archiveId, partIndex, and totalParts query parameters required.' }, 400, corsHeaders);
    }

    const contentLen = Number(request.headers.get('content-length') || 0);
    if (contentLen > 6 * 1024 * 1024) {
      return jsonResponse({ ok: false, error: 'Encrypted chunk exceeds maximum 6 MB transfer ceiling.' }, 413, corsHeaders);
    }
    const rawBuf = await request.arrayBuffer();
    const bytes = new Uint8Array(rawBuf);
    if (bytes.length < 80 || bytes.length > 6 * 1024 * 1024) {
      return jsonResponse({ ok: false, error: 'Encrypted chunk length invalid.' }, 400, corsHeaders);
    }
    const actualSha = await sha256Hex(bytes);
    if (expectedSha && actualSha !== expectedSha) {
      return jsonResponse({ ok: false, error: `Chunk #${partIndex} SHA-256 checksum mismatch during upload.` }, 400, corsHeaders);
    }

    const [bots, destinations] = await Promise.all([
      resolveRuntimeBots(fs, env),
      resolveRuntimeDestinations(fs, env)
    ]);
    if (bots.length === 0) return jsonResponse({ ok: false, error: 'No active Telegram bots in pool.' }, 400, corsHeaders);
    const targets = resolveAllTargets(destinations, category, { syncAll });
    if (targets.length === 0) {
      return jsonResponse({ ok: false, error: 'No active Telegram archive supergroup/channel configured.' }, 400, corsHeaders);
    }

    const persistBotState = async (bot, outcome) => {
      if (bot.source !== 'vault') return;
      await safeSettled(
        fs.updateDocument(`vaultBots/${bot.id}`, {
          dailyDay: todayKey(),
          dailyRequests: Number(bot.dailyRequests || 0),
          lastUsedMs: Number(outcome.nowMs || Date.now()),
          cooldownUntilMs: outcome.ok ? 0 : Number((outcome.cooldown && outcome.cooldown.cooldownUntilMs) || bot.cooldownUntilMs || 0),
          cooldownReason: outcome.ok ? '' : String((outcome.cooldown && outcome.cooldown.reason) || ''),
          lastError: outcome.ok ? '' : String(outcome.error || '').slice(0, 140)
        }),
        null
      );
    };

    const chunkFilename = `admvault_${archiveId}_p${String(partIndex).padStart(3, '0')}.bin`;
    const caption = `🔐 ADMxTV Vault • ${category.toUpperCase()} • ${originalFilename} • ${archiveId} (${partIndex}/${totalParts})`;
    const uploadedCopies = [];

    for (let tIdx = 0; tIdx < targets.length; tIdx++) {
      if (tIdx > 0) await sleepMs(350);
      const tgt = targets[tIdx];
      const up = await uploadChunkWithFailover({
        bots,
        target: tgt,
        filename: chunkFilename,
        bytes,
        caption,
        onBotStateUpdate: persistBotState
      });
      if (!up.ok) {
        if (tIdx === 0) {
          return jsonResponse({ ok: false, error: `Chunk ${partIndex}/${totalParts} upload failed: ${up.error}` }, 502, corsHeaders);
        }
        continue; // Mirror failure does not abort if primary succeeded
      }
      uploadedCopies.push({
        partIndex,
        filename: chunkFilename,
        destId: tgt.destId,
        destLabel: tgt.label,
        isMirror: tIdx > 0 || tgt.syncMode === 'mirror',
        botId: up.botId,
        botUsername: up.botUsername,
        chatId: up.chatId,
        threadId: up.threadId,
        messageId: up.messageId,
        fileId: up.fileId,
        sizeBytes: bytes.length,
        chunkSha256: actualSha,
        usedBackupChat: Boolean(up.usedBackupChat)
      });
    }

    return jsonResponse(
      {
        ok: true,
        archiveId,
        partIndex,
        chunkSha256: actualSha,
        primaryPointer: uploadedCopies[0],
        mirrorPointers: uploadedCopies.slice(1)
      },
      200,
      corsHeaders
    );
  }

  // POST /admin/vault/archive-finalize (Role >= admin — wraps browser DEK with Server Master Key & posts manifest)
  if (request.method === 'POST' && route === '/admin/vault/archive-finalize') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const archiveId = String(body.archiveId || '').trim();
    const category = normalizeVaultCategory(body.category) || 'custom_files';
    if (!/^va_[a-zA-Z0-9_-]{4,64}$/.test(archiveId)) {
      return jsonResponse({ ok: false, error: 'Valid archiveId required.' }, 400, corsHeaders);
    }
    const partPointers = Array.isArray(body.partPointers) ? body.partPointers : [];
    const mirrorPointers = Array.isArray(body.mirrorPointers) ? body.mirrorPointers : [];
    const totalParts = Math.floor(Number(body.totalParts || partPointers.length));
    if (partPointers.length === 0 || partPointers.length !== totalParts) {
      return jsonResponse({ ok: false, error: `Manifest part mismatch: expected ${totalParts}, received ${partPointers.length}.` }, 400, corsHeaders);
    }

    const innerWrappedDek = String(body.innerWrappedDek || '').trim();
    let wrappedDek = '';
    let keyVersion = 0;
    let encryptionScheme = 'legacy-v1';
    let encryptionMode = 'custom_passphrase';

    if (innerWrappedDek) {
      const activeMk = await resolveActiveMasterKeyPair(fs, env);
      if (!activeMk.configured) {
        return jsonResponse(
          { ok: false, error: 'Server VAULT_MASTER_KEY must be initialized before finalizing Envelope v2 archives.' },
          activeMk.ring.sealedLocked ? 423 : 503,
          corsHeaders
        );
      }
      keyVersion = activeMk.keyVersion;
      wrappedDek = await wrapInnerDekWithMasterKey(innerWrappedDek, activeMk.key, { keyVersion });
      encryptionScheme = 'envelope-v2';
      encryptionMode = 'dual_factor_envelope_v2';
    }

    const nowMs = Date.now();
    const originalFilename = String(body.originalFilename || `${archiveId}.bin`).slice(0, 140);
    const mimeType = String(body.mimeType || 'application/octet-stream').slice(0, 120);
    const archiveRecord = {
      v: encryptionScheme === 'envelope-v2' ? 2 : 1,
      archiveId,
      category,
      originalFilename,
      mimeType,
      encryptionScheme,
      keyVersion,
      wrappedDek,
      encryptionMode,
      syncAllDestinations: Boolean(body.syncAllDestinations),
      createdAt: new Date(nowMs).toISOString(),
      createdAtMs: nowMs,
      compressed: Boolean(body.compressed),
      originalBytes: Number(body.originalBytes || 0),
      packedBytes: Number(body.packedBytes || 0),
      totalEncryptedBytes: Number(body.totalEncryptedBytes || 0),
      originalSha256: String(body.originalSha256 || '').slice(0, 64),
      packedSha256: String(body.packedSha256 || '').slice(0, 64),
      totalParts,
      encryptedMeta: String(body.encryptedMeta || ''),
      partPointers,
      mirrorPointers,
      source: decoded.email || uid,
      verified: true
    };

    const [bots, destinations] = await Promise.all([
      resolveRuntimeBots(fs, env),
      resolveRuntimeDestinations(fs, env)
    ]);
    const manifestTargets = resolveAllTargets(destinations, 'manifests', { syncAll: Boolean(body.syncAllDestinations) });
    let manifestUp = { ok: false };
    if (bots.length > 0 && manifestTargets.length > 0) {
      const manifestBytes = new TextEncoder().encode(JSON.stringify(archiveRecord, null, 2));
      for (const mt of manifestTargets) {
        const up = await uploadChunkWithFailover({
          bots,
          target: mt,
          filename: `manifest_${archiveId}.admvault.json`,
          bytes: manifestBytes,
          caption: `🧾 ADMxTV Manifest ${encryptionScheme === 'envelope-v2' ? `v2(k${keyVersion})` : 'v1'} • ${originalFilename} (${category.toUpperCase()}) • ${totalParts} part(s)`
        });
        if (up.ok && !manifestUp.ok) manifestUp = up;
      }
    }

    const fullDoc = {
      ...archiveRecord,
      manifestMessageId: manifestUp.ok ? manifestUp.messageId : 0,
      manifestFileId: manifestUp.ok ? manifestUp.fileId : '',
      manifestChatId: manifestUp.ok ? manifestUp.chatId : '',
      manifestBotId: manifestUp.ok ? manifestUp.botId : ''
    };
    await fs.setDocument(`vaultArchives/${archiveId}`, fullDoc, { serverTimestampFields: ['createdAtTs'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_large_file_archived',
      targetUid: archiveId,
      detail: `file=${originalFilename}, scheme=${encryptionScheme}, kv=${keyVersion}, parts=${totalParts}, encBytes=${archiveRecord.totalEncryptedBytes}`
    }).catch(() => {});

    return jsonResponse({ ok: true, archive: { ...fullDoc, hasWrappedDek: Boolean(wrappedDek), wrappedDek: undefined } }, 200, corsHeaders);
  }

  // GET /admin/vault/chunk?archiveId=...&part=1 (Role >= admin — streams raw encrypted bytes for client-side WebCrypto decrypt)
  if (request.method === 'GET' && route === '/admin/vault/chunk') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const urlObj = new URL(request.url);
    const archiveId = String(urlObj.searchParams.get('archiveId') || '').trim();
    const partIndex = Math.floor(Number(urlObj.searchParams.get('part') || 0));
    if (!/^va_[a-zA-Z0-9_-]+$/.test(archiveId) || partIndex < 1) {
      return jsonResponse({ ok: false, error: 'Valid archiveId and part number required.' }, 400, corsHeaders);
    }
    const snap = await fs.getDocument(`vaultArchives/${archiveId}`);
    if (!snap.exists) return jsonResponse({ ok: false, error: 'Archive not found.' }, 404, corsHeaders);
    const archive = snap.data() || {};
    const pointers = [
      ...(Array.isArray(archive.partPointers) ? archive.partPointers : []),
      ...(Array.isArray(archive.mirrorPointers) ? archive.mirrorPointers : [])
    ].filter((p) => Number(p.partIndex) === partIndex && p.fileId);
    if (pointers.length === 0) return jsonResponse({ ok: false, error: 'Chunk pointer not found.' }, 404, corsHeaders);

    const bots = await resolveRuntimeBots(fs, env);
    let lastErr = 'Uploading bot is not available in active pool.';
    for (const ptr of pointers) {
      // Telegram file_id is bound to the uploading bot; try exact bot first, then fallbacks
      const orderedBots = [
        ...bots.filter((b) => b.id === ptr.botId),
        ...bots.filter((b) => b.id !== ptr.botId)
      ];
      for (const bot of orderedBots) {
        if (!isBotHealthy(bot)) continue;
        const dl = await downloadDocumentChunk({ token: bot.token, fileId: ptr.fileId });
        if (dl.ok) {
          return new Response(dl.bytes, {
            status: 200,
            headers: {
              ...corsHeaders,
              'Content-Type': 'application/octet-stream',
              'X-Chunk-Sha256': String(ptr.chunkSha256 || '')
            }
          });
        }
        lastErr = dl.error || lastErr;
      }
    }
    return jsonResponse({ ok: false, error: lastErr }, 502, corsHeaders);
  }

  // POST /admin/vault/prune (Owner only — ONLY prunes old live_event_logs / expired streakSessions after verified archive exists)
  if (request.method === 'POST' && route === '/admin/vault/prune') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const settings = await loadVaultSettings(fs);
    const retentionDays = Math.min(365, Math.max(7, Math.floor(Number(body.retentionDays || settings.logRetentionDays || 30))));
    const archives = await loadVaultArchives(fs, 20);
    const hasVerifiedLogs = archives.some((a) => a.category === 'logs' && a.verified === true);
    if (!hasVerifiedLogs) {
      return jsonResponse(
        { ok: false, error: 'Create and verify a Logs archive in Telegram before pruning old logs.' },
        409,
        corsHeaders
      );
    }

    const cutoffMs = Date.now() - retentionDays * 86400 * 1000;
    const expiredSessions = await safeSettled(
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'streakSessions' }],
          limit: 200
        }
      }),
      []
    );
    const sessionDeletes = expiredSessions
      .filter((d) => {
        const ms = Number((d.data() || {}).lastHeartbeatMs || 0);
        return ms > 0 && ms < cutoffMs;
      })
      .map((d) => d.name);

    const oldEvents = await safeSettled(
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'live_event_logs' }],
          limit: 200
        }
      }),
      []
    );
    const eventDeletes = oldEvents
      .filter((d) => {
        const created = (d.data() || {}).createdAt;
        const ms = created && created.seconds ? created.seconds * 1000 : Date.parse(String(created || ''));
        return Number.isFinite(ms) && ms > 0 && ms < cutoffMs;
      })
      .map((d) => d.name);

    if (sessionDeletes.length > 0) await fs.batchDelete(sessionDeletes);
    if (eventDeletes.length > 0) await fs.batchDelete(eventDeletes);

    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_safe_prune',
      detail: `retentionDays=${retentionDays}, deletedSessions=${sessionDeletes.length}, deletedEvents=${eventDeletes.length}`
    }).catch(() => {});

    return jsonResponse(
      { ok: true, retentionDays, deletedSessions: sessionDeletes.length, deletedEvents: eventDeletes.length },
      200,
      corsHeaders
    );
  }

  // POST /admin/vault/archives/remove (Owner only — removes index entry, Telegram messages remain intact)
  if (request.method === 'POST' && route === '/admin/vault/archives/remove') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const archiveId = String(body.archiveId || '').trim();
    if (!/^va_[a-zA-Z0-9_-]{4,64}$/.test(archiveId)) {
      return jsonResponse({ ok: false, error: 'Valid archiveId required.' }, 400, corsHeaders);
    }
    await fs.deleteDocument(`vaultArchives/${archiveId}`);
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'vault_archive_index_removed',
      targetUid: archiveId,
      detail: 'Removed metadata index (Telegram encrypted chunks preserved).'
    }).catch(() => {});
    return jsonResponse({ ok: true, removedArchiveId: archiveId }, 200, corsHeaders);
  }

  return jsonResponse({ ok: false, error: 'Vault route not found.' }, 404, corsHeaders);
}
