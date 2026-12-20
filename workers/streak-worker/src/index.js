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
  verifyWebhookSecret
} from './telegramBot.js';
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
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Access-Control-Max-Age': '3600',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store'
  };
  if (isAllowed) {
    headers['Access-Control-Allow-Origin'] = o;
    headers['Vary'] = 'Origin';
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

async function readJsonBody(request) {
  const contentLen = Number(request.headers.get('content-length') || 0);
  if (contentLen > MAX_BODY_BYTES) {
    return { error: 'Payload too large.', status: 413 };
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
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

async function emitAdminAlert(fs, env, { severity = 'info', type = 'system', title, message, targetUid = '', notifyTelegram = false }) {
  let telegramSent = false;
  if (notifyTelegram) {
    const tg = await sendTelegramAlert(env, { severity, title, message, targetUid });
    telegramSent = tg.sent === true;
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
      telegramSent
    },
    { serverTimestampFields: ['createdAt'] }
  );
  return { id, telegramSent };
}

async function writeAuditLog(fs, { actorUid, actorEmail = '', action, targetUid = '', reason = '', detail = '' }) {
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

export async function handleRequest(request, env = {}) {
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

  if (request.method === 'GET' && (route === '/' || route === '/health')) {
    return jsonResponse(
      {
        ok: true,
        service: 'ADMxTV Serverless API (ipxtv)',
        worker: 'ipxtv',
        runtime: 'cloudflare-worker',
        utcDate: toUtcDateKey(Date.now()),
        serverTimeMs: Date.now(),
        firebaseConfigured: fs.configured,
        webConfigReady,
        telegramConfigured
      },
      200,
      corsHeaders
    );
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
    return jsonResponse(
      {
        apiKey: webApiKey,
        authDomain: String(env.FIREBASE_AUTH_DOMAIN || 'livefyiptv.firebaseapp.com').trim(),
        projectId,
        storageBucket: String(env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`).trim(),
        messagingSenderId: String(env.FIREBASE_MESSAGING_SENDER_ID || '393236362373').trim(),
        appId: String(env.FIREBASE_APP_ID || '1:393236362373:web:bd930b5b9c1ff63bf725ec').trim(),
        streakApiUrl: String(env.STREAK_API_URL || 'https://ipxtv.xup.workers.dev').trim(),
        adminPortalUrl: String(env.ADMIN_PORTAL_URL || 'https://ipstv.xup.workers.dev').trim(),
        telegramBotUsername: String(env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '')
      },
      200,
      corsHeaders
    );
  }

  // Public Telegram Sign-In configuration (never exposes TELEGRAM_BOT_TOKEN or TELEGRAM_OIDC_CLIENT_SECRET)
  if (request.method === 'GET' && route === '/auth/telegram/config') {
    const botTokenPresent = Boolean(String(env.TELEGRAM_BOT_TOKEN || '').trim());
    const oidcClientId = String(env.TELEGRAM_OIDC_CLIENT_ID || '').trim();
    const oidcSecretPresent = Boolean(String(env.TELEGRAM_OIDC_CLIENT_SECRET || '').trim());
    const oidcEnabled = Boolean(oidcClientId && oidcSecretPresent && fs.configured);
    const botUsername = botTokenPresent || env.TELEGRAM_BOT_USERNAME
      ? await resolveTelegramBotUsername(env)
      : '';
    const enabled = Boolean((botTokenPresent || oidcEnabled) && fs.configured);
    return jsonResponse(
      {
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
      },
      200,
      corsHeaders
    );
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
      const customToken = await mintFirebaseCustomToken(env.FIREBASE_SERVICE_ACCOUNT, {
        uid: verified.user.uid,
        claims: {
          authProvider: 'telegram',
          authMethod: authMethodLabel,
          telegramId: verified.user.telegramId,
          telegramUsername: verified.user.username || ''
        }
      });

      // Best-effort profile upsert without blocking sign-in
      await fs.setDocument(
        `users/${verified.user.uid}/profile/telegram`,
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
          user: verified.user
        },
        200,
        corsHeaders
      );
    } catch (err) {
      console.error('telegram custom token error:', err && err.message ? err.message : err);
      return jsonResponse({ ok: false, error: 'Failed to create Firebase session token.' }, 500, corsHeaders);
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
        telegramConfigured: Boolean(env.TELEGRAM_BOT_TOKEN)
      },
      200,
      corsHeaders
    );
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
    // Public read-only config endpoint
    if (request.method === 'GET' && route === '/config') {
      const config = await loadStreakConfig(fs);
      return jsonResponse(
        {
          ok: true,
          runtime: 'cloudflare-worker',
          serverTimeMs: Date.now(),
          utcDate: toUtcDateKey(Date.now()),
          config
        },
        200,
        corsHeaders
      );
    }

    // All remaining endpoints require cryptographically verified Firebase Auth ID token
    const decoded = await verifyFirebaseIdToken(request.headers.get('authorization'), projectId);
    if (!decoded) {
      return jsonResponse({ ok: false, error: 'Authentication required.' }, 401, corsHeaders);
    }
    const uid = decoded.uid;

    let body = {};
    if (request.method === 'POST') {
      const parsedBody = await readJsonBody(request);
      if (parsedBody.error) {
        return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status, corsHeaders);
      }
      body = parsedBody.value;
    }

    // POST /session/start — Issue a server-side foreground session nonce with O(1) rate limiting
    if (request.method === 'POST' && route === '/session/start') {
      const config = await loadStreakConfig(fs);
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

      const txResult = await fs.runTransaction(async (tx) => {
        const [sessionSnap, streakSnap, entSnap] = await Promise.all([
          tx.get(sessionPath),
          tx.get(streakPath),
          tx.get(entPath)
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
        const evalRes = evaluateCheckInTransition({
          currentState,
          nowMs,
          config,
          activeSeconds: totalActiveSec
        });
        if (!evalRes.ok) {
          return { ok: false, status: 400, code: evalRes.code, error: evalRes.error };
        }

        const todayHistPath = `users/${uid}/streakHistory/${evalRes.todayUtc}`;
        const todayHistSnap = await tx.get(todayHistPath);
        if (todayHistSnap.exists) {
          return { ok: false, status: 409, code: 'ALREADY_CHECKED_IN', error: 'Daily check-in already recorded.' };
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

    // POST /delete-account-data — Clean up streak/reward/entitlement/notification subcollections
    if (request.method === 'POST' && route === '/delete-account-data') {
      const subs = ['engagement', 'streakHistory', 'rewardHistory', 'entitlements', 'notifications'];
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
      await writeAuditLog(fs, {
        actorUid: uid,
        actorEmail: decoded.email || '',
        action: 'user_streak_data_deleted',
        targetUid: uid,
        detail: 'Deleted user Watch Streak subcollections on request.'
      }).catch(() => {});
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }

    // --- Admin Endpoints ---
    if (route.startsWith('/admin/')) {
      const adminOk = await isAdminDecoded(decoded, fs, bootstrapAdminEmail);
      if (!adminOk) {
        return jsonResponse({ ok: false, error: 'Verified Admin access required.' }, 403, corsHeaders);
      }

      if (request.method === 'GET' && route === '/admin/overview') {
        const [config, streakDocs, notifDocs, logDocs] = await Promise.all([
          loadStreakConfig(fs),
          fs.runQuery({
            structuredQuery: {
              from: [{ collectionId: 'engagement', allDescendants: true }],
              limit: 100
            }
          }),
          fs.runQuery({
            structuredQuery: {
              from: [{ collectionId: 'adminNotifications' }],
              orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
              limit: 30
            }
          }),
          fs.runQuery({
            structuredQuery: {
              from: [{ collectionId: 'auditLogs' }],
              orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
              limit: 40
            }
          })
        ]);

        const todayUtc = toUtcDateKey(Date.now());
        let activeStreaks = 0;
        let checkInsToday = 0;
        const users = [];
        for (const docSnap of streakDocs) {
          const d = docSnap.data();
          const userId = extractUidFromEngagementName(docSnap.name);
          if (Number(d.currentStreak || 0) > 0) activeStreaks += 1;
          if (d.lastCheckInDate === todayUtc) checkInsToday += 1;
          users.push({
            uid: userId,
            currentStreak: Number(d.currentStreak || 0),
            longestStreak: Number(d.longestStreak || 0),
            totalActiveDays: Number(d.totalActiveDays || 0),
            lastCheckInDate: d.lastCheckInDate || '',
            freezeAvailable: Number(d.freezeAvailable || 0),
            status: d.status || 'new',
            preferredClaimMode: d.preferredClaimMode || config.defaultClaimMode
          });
        }

        return jsonResponse(
          {
            ok: true,
            runtime: 'cloudflare-worker',
            serverTimeMs: Date.now(),
            utcDate: todayUtc,
            telegramConfigured,
            config,
            stats: {
              trackedUsers: users.length,
              activeStreaks,
              checkInsToday
            },
            users,
            notifications: notifDocs.map((d) => ({ id: d.id, ...d.data() })),
            auditLogs: logDocs.map((d) => ({ id: d.id, ...d.data() }))
          },
          200,
          corsHeaders
        );
      }

      if (request.method === 'POST' && route === '/admin/config') {
        const validation = validateConfigInput(body);
        if (!validation.ok) {
          return jsonResponse({ ok: false, error: validation.error }, 400, corsHeaders);
        }
        await fs.setDocument(
          'systemConfig/streakRewards',
          {
            ...validation.value,
            updatedBy: decoded.email || uid
          },
          { serverTimestampFields: ['updatedAt'] }
        );
        await writeAuditLog(fs, {
          actorUid: uid,
          actorEmail: decoded.email || '',
          action: 'config_updated',
          detail: `enabled=${validation.value.enabled}, minSec=${validation.value.minSessionSeconds}, freeze=${validation.value.weeklyFreezeLimit}, defaultClaim=${validation.value.defaultClaimMode}`
        }).catch(() => {});
        await emitAdminAlert(fs, env, {
          severity: 'info',
          type: 'config_change',
          title: 'Streak Config Updated',
          message: `Updated by ${decoded.email || uid}: enabled=${validation.value.enabled}, minSession=${validation.value.minSessionSeconds}s, mode=${validation.value.defaultClaimMode}.`,
          notifyTelegram: true
        }).catch(() => {});
        return jsonResponse({ ok: true, config: validation.value }, 200, corsHeaders);
      }

      if (request.method === 'POST' && route === '/admin/revoke-reward') {
        const targetUid = String(body.targetUid || '').trim();
        const rewardId = String(body.rewardId || '').trim();
        const reason = String(body.reason || '').trim().slice(0, 240);
        if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(targetUid) || !/^[a-zA-Z0-9_\-]{1,128}$/.test(rewardId) || reason.length < 3) {
          return jsonResponse(
            { ok: false, error: 'Valid targetUid, rewardId, and reason (>= 3 chars) required.' },
            400,
            corsHeaders
          );
        }
        const nowMs = Date.now();
        const rewardPath = `users/${targetUid}/rewardHistory/${rewardId}`;
        const entPath = `users/${targetUid}/entitlements/adFree`;

        const txRes = await fs.runTransaction(async (tx) => {
          const [rSnap, entSnap] = await Promise.all([tx.get(rewardPath), tx.get(entPath)]);
          if (!rSnap.exists) return { ok: false, status: 404, error: 'Reward not found.' };
          const r = rSnap.data();
          if (r.status === 'revoked') return { ok: false, status: 409, error: 'Reward already revoked.' };

          tx.update(
            rewardPath,
            {
              status: 'revoked',
              revokedReason: reason
            },
            { serverTimestampFields: ['revokedAt', 'updatedAt'] }
          );

          let nextExp = 0;
          let isActive = false;
          if (r.status === 'claimed' && entSnap.exists) {
            const recalc = calculateRevokedExpiration({
              currentExpiresAtMs: Number(entSnap.data().expiresAtMs || 0),
              revokedBonusMinutes: Number(r.bonusMinutes || 0),
              nowMs
            });
            nextExp = recalc.expiresAtMs;
            isActive = recalc.isActive;
            tx.update(
              entPath,
              {
                isActive,
                expiresAtMs: nextExp,
                source: 'admin_adjustment'
              },
              { serverTimestampFields: ['updatedAt'] }
            );
          }

          return { ok: true, bonusMinutes: Number(r.bonusMinutes || 0), expiresAtMs: nextExp, isActive };
        });

        if (!txRes.ok) {
          return jsonResponse({ ok: false, error: txRes.error }, txRes.status || 400, corsHeaders);
        }

        await pushUserNotification(fs, targetUid, {
          type: 'reward_revoked',
          title: 'Reward Adjusted by Admin',
          message: `A streak reward (${txRes.bonusMinutes}m) was revoked. Reason: ${reason}`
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

      if (request.method === 'POST' && route === '/admin/test-telegram') {
        const tg = await sendTelegramAlert(env, {
          severity: 'info',
          title: 'ADMxTV Admin Telegram Test',
          message: `Test alert triggered by ${decoded.email || uid} via ipxtv.xup.workers.dev (Admin: ipstv.xup.workers.dev).`
        });
        return jsonResponse({ ok: tg.sent, ...tg }, tg.sent ? 200 : 400, corsHeaders);
      }

      if (request.method === 'POST' && route === '/admin/setup-telegram-webhook') {
        const webhookUrl = String(env.TELEGRAM_WEBHOOK_URL || 'https://ipxtv.xup.workers.dev/telegram/webhook').trim();
        const res = await registerTelegramWebhook(env, webhookUrl);
        return jsonResponse({ ok: res.ok, webhookUrl, webhook: res.webhook, commands: res.commands }, res.ok ? 200 : 400, corsHeaders);
      }
    }

    return jsonResponse({ ok: false, error: 'Route not found.' }, 404, corsHeaders);
  } catch (err) {
    console.error('streak-worker error:', err && err.message ? err.message : err);
    return jsonResponse({ ok: false, error: 'Internal server error.' }, 500, corsHeaders);
  }
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  }
};
