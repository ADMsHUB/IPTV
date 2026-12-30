import {
  DEFAULT_STREAK_CONFIG,
  toUtcDateKey,
  normalizeConfig,
  validateConfigInput,
  calculateStackedExpiration,
  calculateRevokedExpiration,
  evaluateCheckInTransition,
  sanitizePlatform
} from './streakLogic.js';
import { verifyFirebaseIdToken } from './firebaseAuth.js';
import { createFirestoreClient } from './firestoreRest.js';
import { sendTelegramAlert } from './telegram.js';
import {
  handleTelegramUpdate,
  registerTelegramWebhook,
  verifyWebhookSecret,
  ALL_ALLOWED_UPDATES,
  ENABLED_BOT_MODES,
  dispatchManagedBotWebhookUpdate,
  verifyManagedBotWebhookSecret
} from './telegramBot.js';
import {
  verifyGuardJoinFromMiniApp,
  findAvailableManagedBotUsername,
  listUserManagedBots
} from './telegramModes.js';
import {
  verifyTelegramLoginWidget,
  verifyTelegramWebAppInitData,
  mintFirebaseCustomToken,
  resolveTelegramBotUsername,
  verifyTelegramOidcIdToken,
  exchangeTelegramOidcCode,
  getAllowedOidcRedirectUris,
  TELEGRAM_OIDC_AUTH_URL
} from './telegramAuth.js';
import {
  handleAdminRoute,
  loadPlatformConfig,
  loadAdsControl,
  sanitizePublicAdsConfig
} from './adminRoutes.js';
import {
  applyCorsToCachedResponse
} from './edgeCache.js';
import {
  readHybridCache,
  writeHybridCache
} from './hybridCache.js';
import {
  resolveAlertDispatchConfig,
  dispatchTelegramEvent,
  runScheduledTelegramSnapshot
} from './vaultRoutes.js';
import {
  shouldServeHtmlStatus,
  buildHealthPayload,
  buildStatusSecurityHeaders,
  renderIpxtvStatusHtml
} from './statusPage.js';
import { recordRequestTelemetry } from './statusTelemetry.js';
import { renderStandaloneInteractivePageHtml } from './interactiveEcosystem.js';
import {
  handleAccountRoute,
  resolvePermanentUidForTelegram
} from './accountRoutes.js';
import {
  lookupProviderOwner,
  providerIdentityDocId
} from './migrationEngine.js';
import {
  handlePublicPlaylistRoute,
  handleStudioPlaylistRoute
} from './playlistRoutes.js';
import {
  handlePublicReferralRoute,
  handleReferralRoute,
  handleReferralProgressOnStreakActivity
} from './referralRoutes.js';

const DEFAULT_DB_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
const DEFAULT_PROJECT_ID = 'gen-lang-client-0569752142';
const DEFAULT_ADMIN_EMAIL = 'hotgirlbybbc@gmail.com';
const MAX_HEARTBEAT_STEP_SECONDS = 90;
const RATE_LIMIT_WINDOW_MS = 60000;
const MAX_SESSIONS_PER_MINUTE = 6;
const MAX_BODY_BYTES = 32768;

const DEFAULT_ALLOWED_ORIGINS = [
  'https://axtv.xup.workers.dev',
  'https://axtv.pages.dev',
  'https://ipstv.xup.workers.dev',
  'https://admshub.github.io',
  'https://livefyiptv.web.app',
  'https://livefyiptv.firebaseapp.com',
  'http://localhost',
  'http://127.0.0.1'
];

function randomHex(byteCount) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Short(input) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(input || '')));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

export function buildCorsHeaders(origin, env) {
  const rawList = String((env && env.ALLOWED_ORIGINS) || '').trim();
  const list = rawList
    ? rawList.split(',').map((s) => s.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;
  const o = String(origin || '');
  const isAllowed =
    Boolean(o) &&
    (list.some((prefix) => o === prefix || o.startsWith(`${prefix}:`)) ||
      /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.asia-southeast1\.run\.app$/i.test(o));

  const headers = {
    'Access-Control-Allow-Methods': 'GET,HEAD,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Access-Control-Max-Age': '3600',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    'Cache-Control': 'no-store',
    'Vary': 'Accept-Encoding'
  };
  if (isAllowed) {
    headers['Access-Control-Allow-Origin'] = o;
    headers['Vary'] = 'Origin, Accept-Encoding';
  }
  return headers;
}

function jsonResponse(payload, status, corsHeaders) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8'
    }
  });
}

function getRoutePath(urlObj) {
  const raw = String(urlObj.pathname || '/');
  const stripped = raw.replace(/^\/streakApi(?=\/|$)/, '') || '/';
  return stripped.length > 1 ? stripped.replace(/\/+$/, '') : stripped;
}

async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const contentLen = Number(request.headers.get('content-length') || 0);
  if (contentLen > maxBytes) {
    return { error: 'Payload too large.', status: 413 };
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    return { error: 'Payload too large.', status: 413 };
  }
  if (!text.trim()) return { value: {} };
  try {
    const parsed = JSON.parse(text);
    return { value: parsed && typeof parsed === 'object' ? parsed : {} };
  } catch (_) {
    return { error: 'Invalid JSON body.', status: 400 };
  }
}

async function isAdminDecoded(decoded, fs, bootstrapEmail) {
  if (!decoded || !decoded.uid) return false;
  if (decoded.email === bootstrapEmail && decoded.email_verified === true) {
    return true;
  }
  const snap = await fs.getDocument(`admins/${decoded.uid}`);
  return snap.exists;
}

async function loadStreakConfig(fs) {
  const snap = await fs.getDocument('systemConfig/streakRewards');
  if (!snap.exists) return normalizeConfig(DEFAULT_STREAK_CONFIG);
  return normalizeConfig(snap.data());
}

async function emitAdminAlert(fs, env, { severity = 'info', type = 'system', category = '', title, message, targetUid = '', notifyTelegram = false }) {
  let telegramSent = false;
  let telegramError = '';
  let telegramTopic = '';
  if (notifyTelegram) {
    const platform = await loadPlatformConfig(fs).catch(() => ({ telegramAlertsEnabled: true }));
    if (platform.telegramAlertsEnabled !== false) {
      const tg = await dispatchTelegramEvent(fs, env, {
        severity,
        type,
        category,
        title,
        message,
        targetUid
      }).catch((err) => ({ sent: false, reason: 'exception', error: String((err && err.message) || err).slice(0, 120) }));
      telegramSent = tg.sent === true;
      telegramTopic = String(tg.matchedCategory || tg.topicCategory || '');
      if (!telegramSent) {
        telegramError = String(tg.error || tg.reason || '').slice(0, 180);
      }
    }
  }
  const id = `an_${Date.now()}_${randomHex(3)}`;
  await fs.setDocument(
    `adminNotifications/${id}`,
    {
      severity,
      type,
      title: String(title || 'System Alert').slice(0, 140),
      message: String(message || '').slice(0, 500),
      targetUid: String(targetUid || '').slice(0, 128),
      read: false,
      telegramSent,
      ...(telegramTopic ? { telegramTopic } : {}),
      ...(telegramError ? { telegramError } : {})
    },
    { serverTimestampFields: ['createdAt'] }
  );
  return { id, telegramSent, telegramError, telegramTopic };
}

async function writeAuditLog(fs, { actorUid, actorEmail = '', action, targetUid = '', reason = '', detail = '' }, env = null, ctx = null) {
  const id = `au_${Date.now()}_${randomHex(3)}`;
  await fs.setDocument(
    `auditLogs/${id}`,
    {
      actorUid: String(actorUid || 'system').slice(0, 128),
      actorEmail: String(actorEmail || '').slice(0, 160),
      action: String(action || 'unknown').slice(0, 80),
      targetUid: String(targetUid || '').slice(0, 128),
      reason: String(reason || '').slice(0, 240),
      detail: String(detail || '').slice(0, 500)
    },
    { serverTimestampFields: ['createdAt'] }
  );

  // Automatically mirror audit/system events to matching Telegram Topic Thread (non-blocking)
  if (env) {
    const forwardPromise = (async () => {
      const platform = await loadPlatformConfig(fs).catch(() => ({ telegramAlertsEnabled: true }));
      if (platform.telegramAlertsEnabled === false) return;
      const lines = [
        `Action: ${String(action || 'unknown').slice(0, 80)}`,
        `Actor: ${String(actorEmail || actorUid || 'system').slice(0, 120)}`
      ];
      if (targetUid) lines.push(`Target: ${String(targetUid).slice(0, 100)}`);
      if (reason) lines.push(`Reason: ${String(reason).slice(0, 180)}`);
      if (detail) lines.push(`Detail: ${String(detail).slice(0, 320)}`);
      await dispatchTelegramEvent(fs, env, {
        severity: /error|fail|revoke|removed|deleted/i.test(String(action || '')) ? 'warning' : 'info',
        type: String(action || 'audit_logs'),
        title: `Audit: ${String(action || 'event').slice(0, 80)}`,
        message: lines.join('\n'),
        targetUid: String(targetUid || '')
      });
    })().catch(() => {});

    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(forwardPromise);
    } else {
      await forwardPromise;
    }
  }
}

async function pushUserNotification(fs, uid, { type, title, message }) {
  const id = `un_${Date.now()}_${randomHex(3)}`;
  await fs.setDocument(
    `users/${uid}/notifications/${id}`,
    {
      type,
      title: String(title || '').slice(0, 120),
      message: String(message || '').slice(0, 320),
      read: false
    },
    { serverTimestampFields: ['createdAt'] }
  );
}

function extractUidFromEngagementName(docName) {
  const m = /\/users\/([^/]+)\/engagement\//.exec(String(docName || ''));
  return m ? m[1] : '';
}

export async function handleRequest(request, env = {}, ctx = null) {
  const corsHeaders = buildCorsHeaders(request.headers.get('origin'), env);
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const urlObj = new URL(request.url);
  const route = getRoutePath(urlObj);
  const projectId = String(env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID).trim();
  const databaseId = String(env.FIRESTORE_DATABASE_ID || DEFAULT_DB_ID).trim();
  const bootstrapAdminEmail = String(env.BOOTSTRAP_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim();
  const telegramConfigured = Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID);

  const fs = createFirestoreClient({
    projectId,
    databaseId,
    serviceAccountRaw: env.FIREBASE_SERVICE_ACCOUNT
  });

  const webApiKey = String(env.FIREBASE_WEB_API_KEY || '').trim();
  const webConfigReady = /^AIza[0-9A-Za-z_-]{20,}$/.test(webApiKey);

  if ((request.method === 'GET' || request.method === 'HEAD') && (route === '/' || route === '/status' || route === '/health' || route === '/api/health')) {
    const isHead = request.method === 'HEAD';
    const healthSnapshot = buildHealthPayload(request, env, fs, { webConfigReady, telegramConfigured });
    if (shouldServeHtmlStatus(request, urlObj, route)) {
      const html = isHead ? null : renderIpxtvStatusHtml(request, env, healthSnapshot);
      return new Response(html, {
        status: 200,
        headers: {
          ...corsHeaders,
          ...buildStatusSecurityHeaders()
        }
      });
    }
    return new Response(isHead ? null : JSON.stringify(healthSnapshot), {
      status: 200,
      headers: {
        ...corsHeaders,
        'Vary': 'Accept',
        'Content-Type': 'application/json; charset=utf-8'
      }
    });
  }

  if ((request.method === 'GET' || request.method === 'HEAD') && (route === '/live/interactive' || route === '/live/interactive.html')) {
    const isHead = request.method === 'HEAD';
    const healthSnapshot = buildHealthPayload(request, env, fs, { webConfigReady, telegramConfigured });
    return new Response(isHead ? null : renderStandaloneInteractivePageHtml(healthSnapshot, env), {
      status: 200,
      headers: {
        ...corsHeaders,
        ...buildStatusSecurityHeaders()
      }
    });
  }

  // Strictly public Firebase Web SDK configuration (never exposes private/service-account/Telegram secrets)
  if (request.method === 'GET' && route === '/web-config') {
    if (!webConfigReady) {
      return jsonResponse(
        { ok: false, code: 'WEB_CONFIG_NOT_SET', error: 'FIREBASE_WEB_API_KEY is not configured on ipxtv Worker.' },
        503,
        corsHeaders
      );
    }
    const cacheKey = `web-config:${webApiKey.slice(-6)}:${String(env.TELEGRAM_BOT_USERNAME || '')}`;
    const cached = await readHybridCache(cacheKey, { requestUrl: request.url, edgeRoute: '/web-config', ttlSeconds: 3600, env });
    if (cached.hit && cached.value) {
      return jsonResponse(cached.value, 200, { ...corsHeaders, 'Cache-Control': 'public, max-age=3600', 'X-Edge-Cache': 'HIT', 'X-Cache-Tier': cached.tier });
    }
    if (cached.hit && cached.cachedResponse) return applyCorsToCachedResponse(cached.cachedResponse, corsHeaders);

    const payload = {
      apiKey: webApiKey,
      authDomain: String(env.FIREBASE_AUTH_DOMAIN || 'livefyiptv.firebaseapp.com').trim(),
      projectId,
      storageBucket: String(env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`).trim(),
      messagingSenderId: String(env.FIREBASE_MESSAGING_SENDER_ID || '393236362373').trim(),
      appId: String(env.FIREBASE_APP_ID || '1:393236362373:web:bd930b5b9c1ff63bf725ec').trim(),
      streakApiUrl: String(env.STREAK_API_URL || 'https://ipxtv.xup.workers.dev').trim(),
      adminPortalUrl: String(env.ADMIN_PORTAL_URL || 'https://ipstv.xup.workers.dev').trim(),
      telegramBotUsername: String(env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '')
    };
    await writeHybridCache(cacheKey, payload, { ttlSeconds: 3600, requestUrl: request.url, edgeRoute: '/web-config', env, ctx });
    return jsonResponse(payload, 200, { ...corsHeaders, 'Cache-Control': 'public, max-age=3600', 'X-Edge-Cache': 'MISS', 'X-Cache-Tier': 'miss' });
  }

  // Public Telegram Sign-In configuration (never exposes TELEGRAM_BOT_TOKEN or TELEGRAM_OIDC_CLIENT_SECRET)
  if (request.method === 'GET' && route === '/auth/telegram/config') {
    const botTokenPresent = Boolean(String(env.TELEGRAM_BOT_TOKEN || '').trim());
    const oidcClientId = String(env.TELEGRAM_OIDC_CLIENT_ID || '').trim();
    const oidcSecretPresent = Boolean(String(env.TELEGRAM_OIDC_CLIENT_SECRET || '').trim());
    const tgCacheKey = `tg-auth-cfg:${fs.configured ? 1 : 0}:${botTokenPresent ? 1 : 0}:${oidcClientId}:${oidcSecretPresent ? 1 : 0}`;
    const cached = await readHybridCache(tgCacheKey, { requestUrl: request.url, edgeRoute: '/auth/telegram/config', ttlSeconds: 300, env });
    if (cached.hit && cached.value) {
      return jsonResponse(cached.value, 200, { ...corsHeaders, 'Cache-Control': 'public, max-age=300', 'X-Edge-Cache': 'HIT', 'X-Cache-Tier': cached.tier });
    }
    if (cached.hit && cached.cachedResponse) return applyCorsToCachedResponse(cached.cachedResponse, corsHeaders);

    const oidcEnabled = Boolean(oidcClientId && oidcSecretPresent && fs.configured);
    const botUsername = botTokenPresent || env.TELEGRAM_BOT_USERNAME
      ? await resolveTelegramBotUsername(env)
      : '';
    const enabled = Boolean((botTokenPresent || oidcEnabled) && fs.configured);
    const payload = {
      ok: true,
      enabled,
      oidcEnabled,
      oidcClientId,
      oidcAuthEndpoint: TELEGRAM_OIDC_AUTH_URL,
      oidcRedirectUris: getAllowedOidcRedirectUris(env),
      signingAlgorithm: 'RS256',
      botUsername,
      customTokenReady: fs.configured,
      telegramConfigured: botTokenPresent,
      mode: oidcEnabled ? 'oidc-pkce-and-webapp' : 'webapp-and-widget'
    };
    await writeHybridCache(tgCacheKey, payload, { ttlSeconds: 300, requestUrl: request.url, edgeRoute: '/auth/telegram/config', env, ctx });
    return jsonResponse(payload, 200, { ...corsHeaders, 'Cache-Control': 'public, max-age=300', 'X-Edge-Cache': 'MISS', 'X-Cache-Tier': 'miss' });
  }

  // POST /auth/telegram — Verify Telegram OIDC (PKCE code / RS256 ID token), Mini App initData, OR Login Widget payload and mint Firebase Custom Token
  if (request.method === 'POST' && route === '/auth/telegram') {
    if (!fs.configured) {
      return jsonResponse(
        { ok: false, code: 'BACKEND_NOT_CONFIGURED', error: 'FIREBASE_SERVICE_ACCOUNT is not configured on ipxtv Worker.' },
        503,
        corsHeaders
      );
    }

    const parsedBody = await readJsonBody(request);
    if (parsedBody.error) {
      return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status, corsHeaders);
    }
    const payload = parsedBody.value || {};
    const mode = String(payload.mode || '').toLowerCase();

    let verified;
    let authMethodLabel = 'telegram';

    if (mode === 'oidc') {
      const clientId = String(env.TELEGRAM_OIDC_CLIENT_ID || '').trim();
      const clientSecret = String(env.TELEGRAM_OIDC_CLIENT_SECRET || '').trim();
      if (!clientId || !clientSecret) {
        return jsonResponse(
          { ok: false, code: 'TELEGRAM_OIDC_NOT_CONFIGURED', error: 'TELEGRAM_OIDC_CLIENT_SECRET is not configured on ipxtv Worker.' },
          503,
          corsHeaders
        );
      }
      verified = await exchangeTelegramOidcCode({
        code: payload.code,
        codeVerifier: payload.codeVerifier,
        redirectUri: payload.redirectUri,
        clientId,
        clientSecret,
        env
      });
      authMethodLabel = 'telegram_oidc';
    } else if (mode === 'oidc_id_token') {
      const clientId = String(env.TELEGRAM_OIDC_CLIENT_ID || '').trim();
      if (!clientId) {
        return jsonResponse(
          { ok: false, code: 'TELEGRAM_OIDC_NOT_CONFIGURED', error: 'TELEGRAM_OIDC_CLIENT_ID is not configured.' },
          503,
          corsHeaders
        );
      }
      verified = await verifyTelegramOidcIdToken(payload.idToken, clientId);
      authMethodLabel = 'telegram_oidc_native';
    } else {
      const botToken = String(env.TELEGRAM_BOT_TOKEN || '').trim();
      if (!botToken) {
        return jsonResponse(
          { ok: false, code: 'TELEGRAM_NOT_CONFIGURED', error: 'TELEGRAM_BOT_TOKEN is not configured on ipxtv Worker.' },
          503,
          corsHeaders
        );
      }
      verified = mode === 'webapp' || (typeof payload.initData === 'string' && payload.initData.length > 0)
        ? await verifyTelegramWebAppInitData(payload.initData, botToken)
        : await verifyTelegramLoginWidget(payload.data || payload, botToken);
    }

    if (!verified.ok) {
      return jsonResponse({ ok: false, code: 'TELEGRAM_AUTH_FAILED', error: verified.error }, 401, corsHeaders);
    }

    try {
      // Resolve existing permanent Firebase UID if this Telegram ID is already linked to an account
      let permanentUid = await resolvePermanentUidForTelegram(fs, verified.user);
      const resolvedUserSnap = await fs.getDocument(`users/${permanentUid}`).catch(() => ({ exists: false }));
      if (resolvedUserSnap.exists) {
        const rud = resolvedUserSnap.data() || {};
        if (rud.status === 'merged' && typeof rud.mergedIntoUid === 'string' && rud.mergedIntoUid.trim()) {
          permanentUid = rud.mergedIntoUid.trim();
        }
      }

      // Enforce admin registrationEnabled switch on brand-new Telegram accounts (admins & existing users still allowed)
      const [platformCfg, existingProfile, adminDoc] = await Promise.all([
        loadPlatformConfig(fs),
        fs.getDocument(`users/${permanentUid}/profile/telegram`).catch(() => ({ exists: false })),
        fs.getDocument(`admins/${permanentUid}`).catch(() => ({ exists: false }))
      ]);
      if (platformCfg.registrationEnabled === false && !existingProfile.exists && !adminDoc.exists && permanentUid === verified.user.uid) {
        return jsonResponse(
          {
            ok: false,
            code: 'REGISTRATION_DISABLED',
            error: 'New registrations are currently paused by the administrator.'
          },
          403,
          corsHeaders
        );
      }

      const customToken = await mintFirebaseCustomToken(env.FIREBASE_SERVICE_ACCOUNT, {
        uid: permanentUid,
        claims: {
          authProvider: 'telegram',
          authMethod: authMethodLabel,
          telegramId: verified.user.telegramId,
          telegramUsername: verified.user.username || ''
        }
      });

      // Best-effort profile upsert under permanent UID without blocking sign-in
      await fs.setDocument(
        `users/${permanentUid}/profile/telegram`,
        {
          telegramId: verified.user.telegramId,
          firstName: verified.user.firstName,
          lastName: verified.user.lastName,
          username: verified.user.username,
          photoUrl: verified.user.photoUrl,
          authProvider: 'telegram'
        },
        { merge: true, serverTimestampFields: ['lastLoginAt'] }
      ).catch(() => {});

      return jsonResponse(
        {
          ok: true,
          customToken,
          user: { ...verified.user, uid: permanentUid }
        },
        200,
        corsHeaders
      );
    } catch (err) {
      console.error('telegram custom token error:', err && err.message ? err.message : err);
      return jsonResponse({ ok: false, error: 'Failed to create Firebase session token.' }, 500, corsHeaders);
    }
  }

  // POST /auth/resolve-provider-session — Ensures transferred Google/Provider sign-ins enter the permanent UID
  if (request.method === 'POST' && route === '/auth/resolve-provider-session') {
    const parsedBody = await readJsonBody(request);
    if (parsedBody.error) {
      return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status, corsHeaders);
    }
    const authHeader = request.headers.get('authorization') || (parsedBody.value.idToken ? `Bearer ${String(parsedBody.value.idToken).trim()}` : '');
    const decoded = await verifyFirebaseIdToken(authHeader, projectId);
    if (!decoded) {
      return jsonResponse({ ok: false, error: 'Valid Firebase ID token required.' }, 401, corsHeaders);
    }
    if (!fs.configured) {
      return jsonResponse({ ok: true, uid: decoded.uid, switched: false }, 200, corsHeaders);
    }
    try {
      const fbIdentities = (decoded.firebase && decoded.firebase.identities) || {};
      const googleIds = Array.isArray(fbIdentities['google.com']) ? fbIdentities['google.com'] : [];
      let targetUid = decoded.uid;
      if (googleIds[0]) {
        const owner = await lookupProviderOwner(fs, 'google.com', String(googleIds[0]));
        if (owner.exists && owner.uid) targetUid = owner.uid;
      }
      // Follow mergedIntoUid pointer if the account was retired by merge
      const targetSnap = await fs.getDocument(`users/${targetUid}`).catch(() => ({ exists: false }));
      if (targetSnap.exists) {
        const td = targetSnap.data() || {};
        if (td.status === 'merged' && typeof td.mergedIntoUid === 'string' && td.mergedIntoUid) {
          targetUid = td.mergedIntoUid;
        }
      }
      if (targetUid !== decoded.uid) {
        const customToken = await mintFirebaseCustomToken(env.FIREBASE_SERVICE_ACCOUNT, {
          uid: targetUid,
          claims: {
            authProvider: 'unified_redirect',
            sourceGoogleSub: googleIds[0] ? String(googleIds[0]).slice(0, 64) : ''
          }
        });
        return jsonResponse({ ok: true, uid: targetUid, switched: true, customToken }, 200, corsHeaders);
      }
      return jsonResponse({ ok: true, uid: decoded.uid, switched: false }, 200, corsHeaders);
    } catch (err) {
      console.error('resolve-provider-session error:', err && err.message ? err.message : err);
      return jsonResponse({ ok: false, error: 'Failed to resolve unified account session.' }, 500, corsHeaders);
    }
  }

  // Telegram Bot Webhook — placed before fs.configured so /start, /watch, /apps, /status, /streak, /help, /id always respond
  if (request.method === 'GET' && route === '/telegram/webhook') {
    return jsonResponse(
      {
        ok: true,
        service: 'ADMxTV Telegram Bot Webhook (ipxtv)',
        mode: '24/7-cloudflare-worker',
        methodRequired: 'POST',
        telegramConfigured: Boolean(env.TELEGRAM_BOT_TOKEN),
        modes: ENABLED_BOT_MODES,
        allowedUpdatesCount: ALL_ALLOWED_UPDATES.length
      },
      200,
      corsHeaders
    );
  }

  // POST /api/telegram/guard/verify — Verifies signed Mini App initData and approves pending Guard Mode join request
  if (request.method === 'POST' && route === '/api/telegram/guard/verify') {
    const botToken = String(env.TELEGRAM_BOT_TOKEN || '').trim();
    if (!botToken) {
      return jsonResponse({ ok: false, error: 'Telegram bot is not configured.' }, 503, corsHeaders);
    }
    const parsedBody = await readJsonBody(request);
    if (parsedBody.error) {
      return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status, corsHeaders);
    }
    const verified = await verifyTelegramWebAppInitData(parsedBody.value && parsedBody.value.initData, botToken);
    if (!verified.ok) {
      return jsonResponse({ ok: false, code: 'INVALID_INIT_DATA', error: verified.error }, 401, corsHeaders);
    }
    const guardTgApi = async (e, method, payload) => {
      const tok = String((e && e.TELEGRAM_BOT_TOKEN) || '').trim();
      if (!tok) return { ok: false, reason: 'telegram_not_configured' };
      try {
        const res = await fetch(`https://api.telegram.org/bot${tok}/${method}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) return { ok: false, reason: String((json && json.description) || `http_${res.status}`) };
        return { ok: true, result: json.result };
      } catch (_) {
        return { ok: false, reason: 'network_error' };
      }
    };
    const result = await verifyGuardJoinFromMiniApp(fs, env, {
      chatId: parsedBody.value && parsedBody.value.chatId,
      verifiedUser: verified.user
    }, guardTgApi);
    return jsonResponse(result, result.ok ? 200 : (result.status || 400), corsHeaders);
  }

  // POST /api/telegram/managed-bots/suggest — Returns available <Username>x<Num>Bot handle & t.me/newbot link
  if (request.method === 'POST' && route === '/api/telegram/managed-bots/suggest') {
    const parsedBody = await readJsonBody(request);
    if (parsedBody.error) {
      return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status, corsHeaders);
    }
    const body = parsedBody.value || {};
    const botToken = String(env.TELEGRAM_BOT_TOKEN || '').trim();
    let tgUser = null;

    if (body.initData && botToken) {
      const verified = await verifyTelegramWebAppInitData(body.initData, botToken);
      if (verified.ok && verified.user) {
        tgUser = verified.user;
      }
    }

    if (!tgUser) {
      const authHeader = request.headers.get('authorization');
      if (authHeader && projectId) {
        try {
          const decoded = await verifyFirebaseIdToken(authHeader, projectId);
          if (decoded && decoded.uid) {
            let userDoc = {};
            if (fs && fs.configured) {
              const snap = await fs.getDocument(`users/${decoded.uid}`).catch(() => null);
              if (snap && snap.exists && snap.data) userDoc = snap.data();
            }
            const claimTgId = String(decoded.telegramId || userDoc.telegramId || '').replace(/[^0-9]/g, '');
            tgUser = {
              id: claimTgId || '',
              username: String(userDoc.telegramUsername || decoded.telegramUsername || '').replace(/^@/, ''),
              first_name: String(userDoc.displayName || decoded.name || '').split(/\s+/)[0] || '',
            };
          }
        } catch (_) {}
      }
    }

    if (!tgUser) {
      return jsonResponse(
        { ok: false, code: 'UNAUTHORIZED', error: 'Sign in with Telegram or your account to create a managed bot.' },
        401,
        corsHeaders
      );
    }

    const startFrom = Math.max(1, Math.min(99999, parseInt(body.startFrom, 10) || 1));
    const exclude = Array.isArray(body.exclude)
      ? body.exclude.slice(0, 10).map((s) => String(s || '').slice(0, 40))
      : [];

    const [suggestion, bots] = await Promise.all([
      findAvailableManagedBotUsername({
        username: tgUser.username || '',
        firstName: tgUser.first_name || '',
        userId: tgUser.id || '',
        env,
        fs,
        startFrom,
        exclude,
      }),
      listUserManagedBots(tgUser.id || '', fs),
    ]);

    return jsonResponse({ ok: true, ...suggestion, bots }, 200, corsHeaders);
  }

  // POST /telegram/managed-webhook/:botId — Receives updates for child bots managed by @ABsTVBOT
  if (request.method === 'POST' && /^\/telegram\/managed-webhook\/[0-9]{1,20}$/.test(route)) {
    const botId = route.split('/').pop();
    const secretOk = await verifyManagedBotWebhookSecret(request, botId, env);
    if (!secretOk) {
      return jsonResponse({ ok: false, error: 'Invalid managed bot webhook secret.' }, 401, corsHeaders);
    }
    const parsedBody = await readJsonBody(request);
    if (parsedBody.error) {
      return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status, corsHeaders);
    }
    try {
      const result = await dispatchManagedBotWebhookUpdate(botId, parsedBody.value, env, fs);
      return jsonResponse(
        { ok: true, handled: result.handled || null, ignored: Boolean(result.ignored), delivered: result.ok !== false },
        200,
        corsHeaders
      );
    } catch (err) {
      console.error('managed bot webhook error:', err && err.message ? err.message : err);
      return jsonResponse({ ok: true, handled: null, delivered: false }, 200, corsHeaders);
    }
  }

  if (request.method === 'POST' && route === '/telegram/webhook') {
    if (!verifyWebhookSecret(request, env)) {
      return jsonResponse({ ok: false, error: 'Invalid webhook secret.' }, 401, corsHeaders);
    }
    const parsedBody = await readJsonBody(request);
    if (parsedBody.error) {
      return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status, corsHeaders);
    }
    try {
      const result = await handleTelegramUpdate(parsedBody.value, env, fs);
      return jsonResponse(
        { ok: true, handled: result.handled || null, ignored: Boolean(result.ignored), delivered: result.ok !== false },
        200,
        corsHeaders
      );
    } catch (err) {
      console.error('telegram webhook error:', err && err.message ? err.message : err);
      return jsonResponse({ ok: true, handled: null, delivered: false }, 200, corsHeaders);
    }
  }

  // Public Playlist Delivery (/index.m3u, /iptv/index.m3u*, /p/:id/index.m3u*, /api/playlists/public)
  const publicPlaylistRes = await handlePublicPlaylistRoute({
    route,
    request,
    urlObj,
    env,
    fs,
    ctx,
    projectId,
    bootstrapAdminEmail,
    corsHeaders,
    jsonResponse
  });
  if (publicPlaylistRes) return publicPlaylistRes;

  if (!fs.configured) {
    return jsonResponse(
      {
        ok: false,
        code: 'BACKEND_NOT_CONFIGURED',
        error: 'Cloudflare Worker secret FIREBASE_SERVICE_ACCOUNT is not configured yet.'
      },
      503,
      corsHeaders
    );
  }

  try {
    // Public unified runtime config (3-tier hybrid cache 60s, purged immediately on admin save)
    if (request.method === 'GET' && route === '/public-config') {
      const cached = await readHybridCache('public-config', { requestUrl: request.url, edgeRoute: '/public-config', ttlSeconds: 60, env });
      if (cached.hit && cached.value) {
        return jsonResponse(cached.value, 200, {
          ...corsHeaders,
          'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=120',
          'X-Edge-Cache': 'HIT',
          'X-Cache-Tier': cached.tier
        });
      }
      if (cached.hit && cached.cachedResponse) return applyCorsToCachedResponse(cached.cachedResponse, corsHeaders);

      const [platform, adsRaw, streak] = await Promise.all([
        loadPlatformConfig(fs),
        loadAdsControl(fs),
        loadStreakConfig(fs)
      ]);
      const payload = {
        ok: true,
        runtime: 'cloudflare-worker',
        serverTimeMs: Date.now(),
        utcDate: toUtcDateKey(Date.now()),
        platform,
        ads: sanitizePublicAdsConfig(adsRaw),
        streak
      };
      await writeHybridCache('public-config', payload, { ttlSeconds: 60, requestUrl: request.url, edgeRoute: '/public-config', env, ctx });
      const publicHeaders = {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=120',
        'X-Edge-Cache': 'MISS',
        'X-Cache-Tier': 'miss'
      };
      return jsonResponse(payload, 200, publicHeaders);
    }

    // Public read-only config endpoint (backwards-compatible + 3-tier hybrid cached 60s)
    if (request.method === 'GET' && route === '/config') {
      const cached = await readHybridCache('config', { requestUrl: request.url, edgeRoute: '/config', ttlSeconds: 60, env });
      if (cached.hit && cached.value) {
        return jsonResponse(cached.value, 200, {
          ...corsHeaders,
          'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=120',
          'X-Edge-Cache': 'HIT',
          'X-Cache-Tier': cached.tier
        });
      }
      if (cached.hit && cached.cachedResponse) return applyCorsToCachedResponse(cached.cachedResponse, corsHeaders);

      const [config, platform, adsRaw] = await Promise.all([
        loadStreakConfig(fs),
        loadPlatformConfig(fs),
        loadAdsControl(fs)
      ]);
      const payload = {
        ok: true,
        runtime: 'cloudflare-worker',
        serverTimeMs: Date.now(),
        utcDate: toUtcDateKey(Date.now()),
        config,
        platform,
        ads: sanitizePublicAdsConfig(adsRaw)
      };
      await writeHybridCache('config', payload, { ttlSeconds: 60, requestUrl: request.url, edgeRoute: '/config', env, ctx });
      return jsonResponse(payload, 200, {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=120',
        'X-Edge-Cache': 'MISS',
        'X-Cache-Tier': 'miss'
      });
    }

    // Public referral code validation & active promotional campaigns
    if (
      (request.method === 'POST' && route === '/api/v1/referrals/resolve') ||
      (request.method === 'GET' && route === '/api/v1/referrals/campaigns')
    ) {
      let publicBody = {};
      if (request.method === 'POST') {
        const parsedPub = await readJsonBody(request, MAX_BODY_BYTES);
        if (parsedPub.error) {
          return jsonResponse({ ok: false, error: parsedPub.error }, parsedPub.status, corsHeaders);
        }
        publicBody = parsedPub.value;
      }
      const pubRefRes = await handlePublicReferralRoute({
        route,
        request,
        body: publicBody,
        fs,
        corsHeaders,
        jsonResponse
      });
      if (pubRefRes) return pubRefRes;
    }

    // All remaining endpoints require cryptographically verified Firebase Auth ID token
    const decoded = await verifyFirebaseIdToken(request.headers.get('authorization'), projectId);
    if (!decoded) {
      return jsonResponse({ ok: false, error: 'Authentication required.' }, 401, corsHeaders);
    }
    const uid = decoded.uid;

    let body = {};
    if (['POST', 'PATCH', 'DELETE'].includes(request.method) && route !== '/admin/vault/chunk-upload') {
      const bodyLimit = (route.startsWith('/api/playlists') && route.endsWith('/import'))
        ? 2 * 1024 * 1024
        : (route.startsWith('/api/playlists') || route.startsWith('/api/channels') || route === '/admin/playlists/config')
          ? 512 * 1024
          : MAX_BODY_BYTES;
      const parsedBody = await readJsonBody(request, bodyLimit);
      if (parsedBody.error) {
        return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status, corsHeaders);
      }
      body = parsedBody.value;
    }

    // --- ADMxTV Playlist Studio User APIs ---
    const studioRes = await handleStudioPlaylistRoute({
      route,
      request,
      urlObj,
      body,
      decoded,
      uid,
      env,
      fs,
      ctx,
      corsHeaders,
      jsonResponse,
      bootstrapAdminEmail,
      writeAuditLog: (fsArg, entry) => writeAuditLog(fsArg, entry, env, ctx)
    });
    if (studioRes) return studioRes;

    // --- Unified Account & Identity Management Endpoints ---
    if (route.startsWith('/api/account/')) {
      const boundWriteAuditLog = (fsArg, entry) => writeAuditLog(fsArg, entry, env, ctx);
      return handleAccountRoute({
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
        writeAuditLog: boundWriteAuditLog
      });
    }

    // --- Referral & Rewards API (/api/v1/referrals/* & /api/v1/rewards/*) ---
    if (route.startsWith('/api/v1/referrals/') || route.startsWith('/api/v1/rewards/')) {
      const refRes = await handleReferralRoute({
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
        emitAdminAlert,
        pushUserNotification
      });
      if (refRes) return refRes;
    }

    // POST /session/start — Issue a server-side foreground session nonce with O(1) rate limiting
    if (request.method === 'POST' && route === '/session/start') {
      const [config, platformCfg, callerIsAdmin] = await Promise.all([
        loadStreakConfig(fs),
        loadPlatformConfig(fs),
        isAdminDecoded(decoded, fs, bootstrapAdminEmail).catch(() => false)
      ]);
      if (platformCfg.maintenanceActive && !callerIsAdmin) {
        return jsonResponse(
          {
            ok: false,
            code: 'MAINTENANCE_MODE',
            maintenanceUntilMs: Number(platformCfg.maintenanceUntilMs || 0),
            error: platformCfg.maintenanceMessage || 'ADMxTV is currently under scheduled maintenance.'
          },
          503,
          corsHeaders
        );
      }
      if (!config.enabled) {
        return jsonResponse(
          { ok: false, code: 'SYSTEM_DISABLED', error: 'Watch Streak is currently disabled.' },
          403,
          corsHeaders
        );
      }
      const nowMs = Date.now();
      const ratePath = `streakRateLimits/${uid}`;
      const rateLimited = await fs.runTransaction(async (tx) => {
        const snap = await tx.get(ratePath);
        const data = snap.exists ? snap.data() : {};
        const windowStartMs = Number(data.windowStartMs || 0);
        const count = Number(data.count || 0);
        if (nowMs - windowStartMs < RATE_LIMIT_WINDOW_MS) {
          if (count >= MAX_SESSIONS_PER_MINUTE) {
            return true;
          }
          tx.set(ratePath, { windowStartMs, count: count + 1 });
          return false;
        }
        tx.set(ratePath, { windowStartMs: nowMs, count: 1 });
        return false;
      });

      if (rateLimited) {
        await emitAdminAlert(fs, env, {
          severity: 'warning',
          type: 'fraud_flag',
          title: 'Rate Limit Triggered',
          message: `User exceeded ${MAX_SESSIONS_PER_MINUTE} streak session starts within 60s.`,
          targetUid: uid,
          notifyTelegram: true
        }).catch(() => {});
        return jsonResponse(
          { ok: false, error: 'Too many session requests. Please wait a moment.' },
          429,
          corsHeaders
        );
      }

      const sessionId = `ss_${nowMs}_${randomHex(8)}`;
      const utcDate = toUtcDateKey(nowMs);
      const platform = sanitizePlatform(body.platform);
      await fs.setDocument(
        `streakSessions/${sessionId}`,
        {
          userId: uid,
          utcDate,
          platform,
          accumulatedSeconds: 0,
          startedAtMs: nowMs,
          lastHeartbeatMs: nowMs,
          consumed: false
        },
        { serverTimestampFields: ['createdAt'] }
      );

      return jsonResponse(
        {
          ok: true,
          sessionId,
          utcDate,
          serverTimeMs: nowMs,
          minSessionSeconds: config.minSessionSeconds
        },
        200,
        corsHeaders
      );
    }

    // POST /session/heartbeat — Verify wall-clock elapsed foreground activity
    if (request.method === 'POST' && route === '/session/heartbeat') {
      const sessionId = String(body.sessionId || '').trim();
      if (!/^ss_[0-9]+_[a-f0-9]{16}$/.test(sessionId)) {
        return jsonResponse({ ok: false, error: 'Invalid session ID.' }, 400, corsHeaders);
      }
      const config = await loadStreakConfig(fs);
      const nowMs = Date.now();
      const sessionPath = `streakSessions/${sessionId}`;

      const result = await fs.runTransaction(async (tx) => {
        const snap = await tx.get(sessionPath);
        if (!snap.exists) return { ok: false, status: 404, error: 'Session not found.' };
        const data = snap.data();
        if (data.userId !== uid) return { ok: false, status: 403, error: 'Forbidden session access.' };
        if (data.consumed) return { ok: false, status: 409, error: 'Session already consumed.' };

        const elapsedSec = Math.max(0, Math.floor((nowMs - Number(data.lastHeartbeatMs || nowMs)) / 1000));
        const creditedSec = Math.min(elapsedSec, MAX_HEARTBEAT_STEP_SECONDS);
        const nextTotal = Math.min(config.minSessionSeconds + 300, Number(data.accumulatedSeconds || 0) + creditedSec);

        tx.update(sessionPath, {
          accumulatedSeconds: nextTotal,
          lastHeartbeatMs: nowMs
        });

        return {
          ok: true,
          accumulatedSeconds: nextTotal,
          requiredSeconds: config.minSessionSeconds,
          readyToCheckIn: nextTotal >= config.minSessionSeconds,
          serverTimeMs: nowMs
        };
      });

      if (!result.ok) {
        return jsonResponse({ ok: false, error: result.error }, result.status || 400, corsHeaders);
      }
      if (result.readyToCheckIn) {
        const refProgJob = handleReferralProgressOnStreakActivity(fs, uid, {
          activeSeconds: result.accumulatedSeconds,
          pushUserNotification
        }).catch(() => {});
        if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(refProgJob);
        else await refProgJob;
      }
      return jsonResponse(result, 200, corsHeaders);
    }

    // POST /check-in — Atomic transaction verifying 5-min session, UTC day, freeze, milestones & stacking
    if (request.method === 'POST' && route === '/check-in') {
      const sessionId = String(body.sessionId || '').trim();
      if (!/^ss_[0-9]+_[a-f0-9]{16}$/.test(sessionId)) {
        return jsonResponse({ ok: false, error: 'Invalid session ID.' }, 400, corsHeaders);
      }

      const config = await loadStreakConfig(fs);
      const nowMs = Date.now();
      const sessionHash = await sha256Short(sessionId);
      const sessionPath = `streakSessions/${sessionId}`;
      const streakPath = `users/${uid}/engagement/streak`;
      const entPath = `users/${uid}/entitlements/adFree`;
      const walletPath = `reward_wallets/${uid}`;

      const txResult = await fs.runTransaction(async (tx) => {
        const [sessionSnap, streakSnap, entSnap, walletSnap] = await Promise.all([
          tx.get(sessionPath),
          tx.get(streakPath),
          tx.get(entPath),
          tx.get(walletPath)
        ]);

        if (!sessionSnap.exists) {
          return { ok: false, status: 404, code: 'SESSION_MISSING', error: 'Active session not found.' };
        }
        const session = sessionSnap.data();
        if (session.userId !== uid) {
          return { ok: false, status: 403, code: 'FORBIDDEN', error: 'Session does not belong to user.' };
        }
        if (session.consumed) {
          return { ok: false, status: 409, code: 'SESSION_USED', error: 'Session already used for check-in.' };
        }

        const finalDelta = Math.min(
          MAX_HEARTBEAT_STEP_SECONDS,
          Math.max(0, Math.floor((nowMs - Number(session.lastHeartbeatMs || nowMs)) / 1000))
        );
        const totalActiveSec = Number(session.accumulatedSeconds || 0) + finalDelta;

        const currentState = streakSnap.exists ? streakSnap.data() : null;
        const walletData = walletSnap.exists ? (walletSnap.data() || {}) : {};
        const bonusFreezes = Math.max(0, Number(walletData.bonusFreezes || 0));
        const evalRes = evaluateCheckInTransition({
          currentState,
          nowMs,
          config,
          activeSeconds: totalActiveSec,
          bonusFreezes
        });
        if (!evalRes.ok) {
          return { ok: false, status: 400, code: evalRes.code, error: evalRes.error };
        }

        const todayHistPath = `users/${uid}/streakHistory/${evalRes.todayUtc}`;
        const todayHistSnap = await tx.get(todayHistPath);
        if (todayHistSnap.exists) {
          return { ok: false, status: 409, code: 'ALREADY_CHECKED_IN', error: 'Daily check-in already recorded.' };
        }

        if (evalRes.usedBonusFreeze) {
          tx.set(
            walletPath,
            { bonusFreezes: Math.max(0, bonusFreezes - 1) },
            { merge: true, serverTimestampFields: ['updatedAt'] }
          );
        }

        tx.update(sessionPath, {
          accumulatedSeconds: totalActiveSec,
          lastHeartbeatMs: nowMs,
          consumed: true
        });

        if (evalRes.freezeConsumedDate) {
          tx.set(
            `users/${uid}/streakHistory/${evalRes.freezeConsumedDate}`,
            {
              date: evalRes.freezeConsumedDate,
              status: 'freeze',
              activeSeconds: 0,
              platform: 'system',
              streakAfter: currentState ? Number(currentState.currentStreak || 0) : 0,
              sessionIdHash: sessionHash
            },
            { merge: true, serverTimestampFields: ['createdAt'] }
          );
        } else if (evalRes.brokenDate) {
          tx.set(
            `users/${uid}/streakHistory/${evalRes.brokenDate}`,
            {
              date: evalRes.brokenDate,
              status: 'broken',
              activeSeconds: 0,
              platform: 'system',
              streakAfter: 0,
              sessionIdHash: sessionHash
            },
            { merge: true, serverTimestampFields: ['createdAt'] }
          );
        }

        tx.set(
          todayHistPath,
          {
            date: evalRes.todayUtc,
            status: 'verified',
            activeSeconds: totalActiveSec,
            platform: sanitizePlatform(session.platform),
            streakAfter: evalRes.nextState.currentStreak,
            sessionIdHash: sessionHash
          },
          { serverTimestampFields: ['createdAt'] }
        );

        const streakTs = ['lastCheckInAt', 'updatedAt'];
        if (!streakSnap.exists) streakTs.push('createdAt');
        tx.set(streakPath, { ...evalRes.nextState }, { merge: true, serverTimestampFields: streakTs });

        let rewardResult = null;
        let entitlementResult = entSnap.exists ? entSnap.data() : null;

        if (evalRes.matchedMilestone) {
          const m = evalRes.matchedMilestone;
          const rewardId = `rw_${evalRes.todayUtc.replace(/-/g, '')}_d${m.day}`;
          const rewardPath = `users/${uid}/rewardHistory/${rewardId}`;
          const autoClaim = evalRes.claimMode === 'auto';

          if (autoClaim) {
            const currentExp = entSnap.exists ? Number(entSnap.data().expiresAtMs || 0) : 0;
            const prevTotalMin = entSnap.exists ? Number(entSnap.data().totalBonusMinutesGranted || 0) : 0;
            const stacked = calculateStackedExpiration({
              currentExpiresAtMs: currentExp,
              bonusMinutes: m.bonusMinutes,
              nowMs,
              maxStackedHours: config.maxStackedHours
            });

            tx.set(
              rewardPath,
              {
                milestoneDay: m.day,
                bonusMinutes: m.bonusMinutes,
                claimMode: 'auto',
                status: 'claimed',
                source: 'watch_streak',
                streakCycleDate: evalRes.todayUtc,
                stackedExpiresAtMs: stacked.expiresAtMs
              },
              { serverTimestampFields: ['grantedAt', 'claimedAt', 'createdAt', 'updatedAt'] }
            );

            entitlementResult = {
              isActive: stacked.isActive,
              expiresAtMs: stacked.expiresAtMs,
              totalBonusMinutesGranted: prevTotalMin + m.bonusMinutes,
              lastRewardId: rewardId,
              source: 'watch_streak'
            };
            tx.set(entPath, entitlementResult, { serverTimestampFields: ['updatedAt'] });

            rewardResult = {
              rewardId,
              milestoneDay: m.day,
              bonusMinutes: m.bonusMinutes,
              status: 'claimed',
              stackedExpiresAtMs: stacked.expiresAtMs
            };
          } else {
            tx.set(
              rewardPath,
              {
                milestoneDay: m.day,
                bonusMinutes: m.bonusMinutes,
                claimMode: 'manual',
                status: 'pending',
                source: 'watch_streak',
                streakCycleDate: evalRes.todayUtc,
                stackedExpiresAtMs: 0
              },
              { serverTimestampFields: ['grantedAt', 'createdAt', 'updatedAt'] }
            );

            rewardResult = {
              rewardId,
              milestoneDay: m.day,
              bonusMinutes: m.bonusMinutes,
              status: 'pending',
              stackedExpiresAtMs: 0
            };
          }
        }

        return {
          ok: true,
          outcome: evalRes.outcome,
          todayUtc: evalRes.todayUtc,
          streak: evalRes.nextState,
          reward: rewardResult,
          entitlement: entitlementResult
            ? {
                isActive: Number(entitlementResult.expiresAtMs || 0) > nowMs,
                expiresAtMs: Number(entitlementResult.expiresAtMs || 0),
                totalBonusMinutesGranted: Number(entitlementResult.totalBonusMinutesGranted || 0)
              }
            : null,
          serverTimeMs: nowMs
        };
      });

      if (!txResult.ok) {
        if (txResult.code === 'SESSION_TOO_SHORT') {
          await emitAdminAlert(fs, env, {
            severity: 'warning',
            type: 'check_in_error',
            title: 'Short Session Check-In Blocked',
            message: txResult.error,
            targetUid: uid,
            notifyTelegram: false
          }).catch(() => {});
        }
        return jsonResponse(
          { ok: false, code: txResult.code, error: txResult.error },
          txResult.status || 400,
          corsHeaders
        );
      }

      const streakDay = txResult.streak.currentStreak;
      if (txResult.outcome === 'freeze_saved') {
        await pushUserNotification(fs, uid, {
          type: 'freeze_used',
          title: 'Streak Freeze Activated!',
          message: `Your weekly freeze protected your streak! Day ${streakDay} is active.`
        }).catch(() => {});
      } else if (txResult.outcome === 'reset') {
        await pushUserNotification(fs, uid, {
          type: 'streak_broken',
          title: 'New Streak Started',
          message: 'You missed a UTC day with no freeze remaining. Day 1 starts fresh!'
        }).catch(() => {});
      } else {
        await pushUserNotification(fs, uid, {
          type: 'check_in',
          title: `Day ${streakDay} Verified`,
          message: `Daily 5-minute watch check-in recorded for ${txResult.todayUtc} UTC.`
        }).catch(() => {});
      }

      if (txResult.reward) {
        if (txResult.reward.status === 'claimed') {
          await pushUserNotification(fs, uid, {
            type: 'reward_claimed',
            title: `${txResult.reward.milestoneDay}-Day Milestone Stacked!`,
            message: `+${txResult.reward.bonusMinutes} minutes Ad-Free Pass automatically added.`
          }).catch(() => {});
        } else {
          await pushUserNotification(fs, uid, {
            type: 'milestone',
            title: `${txResult.reward.milestoneDay}-Day Milestone Unlocked!`,
            message: `Claim your +${txResult.reward.bonusMinutes} min Ad-Free reward now.`
          }).catch(() => {});
        }
      }

      const streakRefJob = handleReferralProgressOnStreakActivity(fs, uid, {
        streakAfter: streakDay,
        totalActiveDays: txResult.streak.totalActiveDays,
        activeSeconds: 300,
        pushUserNotification
      }).catch(() => {});
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(streakRefJob);
      else await streakRefJob;

      return jsonResponse(txResult, 200, corsHeaders);
    }

    // POST /claim-reward — Claim a pending milestone reward and stack time
    if (request.method === 'POST' && route === '/claim-reward') {
      const rewardId = String(body.rewardId || '').trim();
      if (!/^rw_[0-9]{8}_d[0-9]{1,4}$/.test(rewardId)) {
        return jsonResponse({ ok: false, error: 'Invalid rewardId.' }, 400, corsHeaders);
      }
      const config = await loadStreakConfig(fs);
      const nowMs = Date.now();
      const rewardPath = `users/${uid}/rewardHistory/${rewardId}`;
      const entPath = `users/${uid}/entitlements/adFree`;

      const result = await fs.runTransaction(async (tx) => {
        const [rSnap, entSnap] = await Promise.all([tx.get(rewardPath), tx.get(entPath)]);
        if (!rSnap.exists) return { ok: false, status: 404, error: 'Reward not found.' };
        const reward = rSnap.data();
        if (reward.status !== 'pending') {
          return { ok: false, status: 409, error: `Reward is already ${reward.status}.` };
        }
        const currentExp = entSnap.exists ? Number(entSnap.data().expiresAtMs || 0) : 0;
        const prevTotalMin = entSnap.exists ? Number(entSnap.data().totalBonusMinutesGranted || 0) : 0;
        const stacked = calculateStackedExpiration({
          currentExpiresAtMs: currentExp,
          bonusMinutes: Number(reward.bonusMinutes || 0),
          nowMs,
          maxStackedHours: config.maxStackedHours
        });

        tx.update(
          rewardPath,
          {
            status: 'claimed',
            stackedExpiresAtMs: stacked.expiresAtMs
          },
          { serverTimestampFields: ['claimedAt', 'updatedAt'] }
        );

        tx.set(
          entPath,
          {
            isActive: stacked.isActive,
            expiresAtMs: stacked.expiresAtMs,
            totalBonusMinutesGranted: prevTotalMin + Number(reward.bonusMinutes || 0),
            lastRewardId: rewardId,
            source: 'watch_streak'
          },
          { serverTimestampFields: ['updatedAt'] }
        );

        return {
          ok: true,
          rewardId,
          bonusMinutes: Number(reward.bonusMinutes || 0),
          milestoneDay: Number(reward.milestoneDay || 0),
          expiresAtMs: stacked.expiresAtMs,
          isActive: stacked.isActive,
          serverTimeMs: nowMs
        };
      });

      if (!result.ok) {
        return jsonResponse({ ok: false, error: result.error }, result.status || 400, corsHeaders);
      }

      await pushUserNotification(fs, uid, {
        type: 'reward_claimed',
        title: `Claimed +${result.bonusMinutes}m Ad-Free!`,
        message: `${result.milestoneDay}-day milestone reward stacked onto your active Ad-Free Pass.`
      }).catch(() => {});

      return jsonResponse(result, 200, corsHeaders);
    }

    // POST /claim-mode — Update user's preferredClaimMode (auto or manual)
    if (request.method === 'POST' && route === '/claim-mode') {
      const mode = body.mode === 'auto' ? 'auto' : body.mode === 'manual' ? 'manual' : null;
      if (!mode) {
        return jsonResponse({ ok: false, error: 'mode must be "auto" or "manual".' }, 400, corsHeaders);
      }
      const streakPath = `users/${uid}/engagement/streak`;
      const snap = await fs.getDocument(streakPath);
      if (snap.exists) {
        await fs.updateDocument(streakPath, { preferredClaimMode: mode }, { serverTimestampFields: ['updatedAt'] });
      }
      return jsonResponse({ ok: true, preferredClaimMode: mode }, 200, corsHeaders);
    }

    // POST /delete-account-data — Clean up streak/reward/entitlement/notification/connection subcollections & unique locks
    if (request.method === 'POST' && route === '/delete-account-data') {
      const subs = ['engagement', 'streakHistory', 'rewardHistory', 'entitlements', 'notifications', 'connections'];
      const [userSnap, googleConnSnap, tgConnSnap] = await Promise.all([
        fs.getDocument(`users/${uid}`).catch(() => ({ exists: false })),
        fs.getDocument(`users/${uid}/connections/google`).catch(() => ({ exists: false })),
        fs.getDocument(`users/${uid}/connections/telegram`).catch(() => ({ exists: false }))
      ]);

      // Release unique username lock if owned by this UID
      if (userSnap.exists) {
        const normUname = String((userSnap.data() || {}).usernameNormalized || '').trim().toLowerCase();
        if (normUname) {
          const uSnap = await fs.getDocument(`usernames/${normUname}`).catch(() => ({ exists: false }));
          if (uSnap.exists && (uSnap.data() || {}).uid === uid) {
            await fs.deleteDocument(`usernames/${normUname}`).catch(() => {});
          }
        }
      }

      // Release unique Google link lock if owned by this UID
      const googleSub = googleConnSnap.exists ? String((googleConnSnap.data() || {}).providerUserId || '').trim() : '';
      if (googleSub) {
        const [gSnap, guSnap] = await Promise.all([
          fs.getDocument(`googleLinks/${googleSub}`).catch(() => ({ exists: false })),
          fs.getDocument(`providerIdentities/${providerIdentityDocId('google.com', googleSub)}`).catch(() => ({ exists: false }))
        ]);
        if (gSnap.exists && (gSnap.data() || {}).uid === uid) {
          await fs.deleteDocument(`googleLinks/${googleSub}`).catch(() => {});
        }
        if (guSnap.exists && (guSnap.data() || {}).uid === uid) {
          await fs.deleteDocument(`providerIdentities/${providerIdentityDocId('google.com', googleSub)}`).catch(() => {});
        }
      }

      // Release unique Telegram link lock if owned by this UID
      const tgId = tgConnSnap.exists
        ? String((tgConnSnap.data() || {}).telegramUserId || '').trim()
        : (String(uid).startsWith('tg_') ? String(uid).replace(/^tg_/, '') : '');
      if (tgId && /^[0-9]{1,20}$/.test(tgId)) {
        const [tSnap, tpSnap, tplSnap] = await Promise.all([
          fs.getDocument(`telegramLinks/${tgId}`).catch(() => ({ exists: false })),
          fs.getDocument(`providerIdentities/${providerIdentityDocId('telegram', tgId)}`).catch(() => ({ exists: false })),
          fs.getDocument(`providerIdentities/${providerIdentityDocId('telegram_login', tgId)}`).catch(() => ({ exists: false }))
        ]);
        if (tSnap.exists && (tSnap.data() || {}).uid === uid) {
          await fs.deleteDocument(`telegramLinks/${tgId}`).catch(() => {});
        }
        if (tpSnap.exists && (tpSnap.data() || {}).uid === uid) {
          await fs.deleteDocument(`providerIdentities/${providerIdentityDocId('telegram', tgId)}`).catch(() => {});
        }
        if (tplSnap.exists && (tplSnap.data() || {}).uid === uid) {
          await fs.deleteDocument(`providerIdentities/${providerIdentityDocId('telegram_login', tgId)}`).catch(() => {});
        }
      }

      for (const sub of subs) {
        const docs = await fs.runQuery({
          parentPath: `users/${uid}`,
          structuredQuery: {
            from: [{ collectionId: sub }],
            limit: 200
          }
        });
        if (docs.length > 0) {
          await fs.batchDelete(docs.map((d) => d.name));
        }
      }
      const wSnapDel = await fs.getDocument(`reward_wallets/${uid}`).catch(() => ({ exists: false }));
      if (wSnapDel.exists) {
        const refCodeDel = String((wSnapDel.data() || {}).referralCode || '').trim();
        if (refCodeDel) {
          await fs.deleteDocument(`referral_codes/${refCodeDel}`).catch(() => {});
        }
        await fs.deleteDocument(`reward_wallets/${uid}`).catch(() => {});
      }
      await fs.deleteDocument(`users/${uid}`).catch(() => {});
      await writeAuditLog(
        fs,
        {
          actorUid: uid,
          actorEmail: decoded.email || '',
          action: 'user_streak_data_deleted',
          targetUid: uid,
          detail: 'Deleted user Watch Streak and unified identity records on request.'
        },
        env,
        ctx
      ).catch(() => {});
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }

    // --- Admin Endpoints (delegated to modular RBAC adminRoutes.js) ---
    if (route.startsWith('/admin/')) {
      const boundWriteAuditLog = (fsArg, entry) => writeAuditLog(fsArg, entry, env, ctx);
      return handleAdminRoute({
        route,
        request,
        body,
        decoded,
        uid,
        env,
        fs,
        corsHeaders,
        jsonResponse,
        bootstrapEmail: bootstrapAdminEmail,
        telegramConfigured,
        loadStreakConfig,
        emitAdminAlert,
        writeAuditLog: boundWriteAuditLog,
        pushUserNotification
      });
    }

    return jsonResponse({ ok: false, error: 'Route not found.' }, 404, corsHeaders);
  } catch (err) {
    console.error('streak-worker error:', err && err.message ? err.message : err);
    return jsonResponse({ ok: false, error: 'Internal server error.' }, 500, corsHeaders);
  }
}

export default {
  async fetch(request, env, ctx) {
    const res = await handleRequest(request, env, ctx);
    try {
      const route = getRoutePath(new URL(request.url));
      const cacheHit = String(res.headers.get('X-Edge-Cache') || '').toUpperCase() === 'HIT';
      recordRequestTelemetry({ status: res.status, route, cacheHit });
    } catch (_) {}
    return res;
  },
  scheduled(event, env, ctx) {
    const projectId = String(env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID).trim();
    const databaseId = String(env.FIRESTORE_DATABASE_ID || DEFAULT_DB_ID).trim();
    const fs = createFirestoreClient({
      projectId,
      databaseId,
      serviceAccountRaw: env.FIREBASE_SERVICE_ACCOUNT
    });
    const job = runScheduledTelegramSnapshot(fs, env, {
      trigger: `cron:${String((event && event.cron) || 'scheduled')}`
    }).catch((err) => {
      console.error('scheduled snapshot error:', err && err.message ? err.message : err);
    });
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(job);
      return;
    }
    return job;
  }
};
