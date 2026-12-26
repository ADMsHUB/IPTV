// Unified Account & Identity Management routes for ADMxTV (ipxtv Worker)
// Enforces: One Permanent Firebase UID, Atomic Uniqueness, Single-Use Hashed
// Telegram Link Tokens, Provider Verification, and Lockout Prevention.

import {
  verifyTelegramLoginWidget,
  verifyTelegramWebAppInitData,
  resolveTelegramBotUsername
} from './telegramAuth.js';

const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;
const TOKEN_HEX_RE = /^[a-f0-9]{48,96}$/i;
const GOOGLE_SUB_RE = /^[a-zA-Z0-9_.-]{4,128}$/;
const TG_ID_RE = /^[0-9]{1,20}$/;

export const USERNAME_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000; // 30 days between username changes
export const TELEGRAM_LINK_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const RECENT_AUTH_MAX_AGE_SEC = 15 * 60; // 15 minutes
const LINK_RATE_WINDOW_MS = 10 * 60 * 1000;
const LINK_MAX_PER_WINDOW = 5;

export const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'admxtv', 'absup', 'absup_official', 'abwebs',
  'support', 'system', 'root', 'moderator', 'mod', 'official', 'staff',
  'api', 'bot', 'null', 'undefined', 'guest', 'owner', 'help', 'status',
  'web', 'tg', 'apps', 'live', 'auth', 'security', 'info', 'contact',
  'telegram', 'google', 'firebase', 'cloudflare', 'ipxtv', 'ipstv', 'axtv',
  'settings', 'profile', 'account', 'billing', 'rewards', 'streak', 'home'
]);

export function normalizeUsername(raw) {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

export function validateUsernameInput(raw) {
  const display = String(raw || '').trim().replace(/^@+/, '');
  const normalized = display.toLowerCase();
  if (!display) {
    return { ok: false, code: 'USERNAME_REQUIRED', error: 'Please enter a username.' };
  }
  if (display.length < 3 || display.length > 24) {
    return { ok: false, code: 'USERNAME_LENGTH', error: 'Username must be between 3 and 24 characters.' };
  }
  if (!USERNAME_RE.test(display)) {
    return { ok: false, code: 'USERNAME_INVALID', error: 'Only English letters (A-Z), numbers (0-9), and underscore (_) are allowed.' };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return { ok: false, code: 'USERNAME_RESERVED', error: 'This username is reserved. Please pick another.' };
  }
  return { ok: true, username: display, normalized };
}

export function suggestUsernames(baseNormalized) {
  const clean = String(baseNormalized || 'viewer').replace(/[^a-z0-9_]/g, '').slice(0, 16) || 'viewer';
  const base = clean.length >= 3 ? clean : `${clean}tv`;
  const rnd = () => Math.floor(10 + Math.random() * 89);
  return [
    `${base}_${rnd()}`,
    `${base}tv`,
    `${base}_${new Date().getUTCFullYear()}`
  ].map((s) => s.slice(0, 24));
}

export async function sha256Hex(input) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(input || '')));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(byteCount = 32) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function sanitizeSafeHttpsUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.href.slice(0, 320) : '';
  } catch (_) {
    return '';
  }
}

export function isRecentAuth(decoded, nowSec = Math.floor(Date.now() / 1000)) {
  if (!decoded) return false;
  const authTime = Number(decoded.auth_time || decoded.iat || 0);
  if (!Number.isFinite(authTime) || authTime <= 0) return false;
  return (nowSec - authTime) <= RECENT_AUTH_MAX_AGE_SEC;
}

export function extractAuthIdentities(decoded) {
  const fb = (decoded && decoded.firebase) || {};
  const identities = fb.identities && typeof fb.identities === 'object' ? fb.identities : {};
  const signInProvider = String(fb.sign_in_provider || decoded.authProvider || '');
  const googleIds = Array.isArray(identities['google.com']) ? identities['google.com'].map(String) : [];
  const hasPassword = Array.isArray(identities.email) && (signInProvider === 'password' || identities.email.length > 0);
  const hasGoogle = googleIds.length > 0 || signInProvider === 'google.com';
  const isTelegramPrimary = String(decoded && decoded.uid || '').startsWith('tg_') || decoded.authProvider === 'telegram';
  return {
    signInProvider,
    googleSub: googleIds[0] || '',
    hasGoogle,
    hasPassword,
    emailVerified: decoded && decoded.email_verified === true,
    email: String((decoded && decoded.email) || ''),
    isTelegramPrimary
  };
}

/**
 * Ensures user can never disconnect their last usable authentication method and lock themselves out.
 */
export function evaluateUnlinkSafety({ targetProvider, activeProviders }) {
  const providers = Array.isArray(activeProviders) ? activeProviders.filter(Boolean) : [];
  const remaining = providers.filter((p) => p !== targetProvider);
  if (remaining.length === 0) {
    return {
      allowed: false,
      code: 'LAST_LOGIN_METHOD',
      error: 'You cannot disconnect your only login method. Connect Email or another provider first.'
    };
  }
  return { allowed: true, remaining };
}

function buildActiveProviderList(authInfo, googleConn, tgConn) {
  const list = [];
  if (authInfo.hasPassword) list.push('password');
  const googleDisconnected = googleConn && googleConn.status === 'disconnected';
  const tgDisconnected = tgConn && tgConn.status === 'disconnected';
  if (!googleDisconnected && (authInfo.hasGoogle || (googleConn && googleConn.status === 'connected'))) {
    list.push('google.com');
  }
  if (!tgDisconnected && (authInfo.isTelegramPrimary || (tgConn && tgConn.status === 'connected'))) {
    list.push('telegram');
  }
  return Array.from(new Set(list));
}

async function resolveBotUsernameSafe(env) {
  try {
    return await resolveTelegramBotUsername(env);
  } catch (_) {
    return '';
  }
}

/**
 * Resolves the permanent Firebase UID when a user signs in via Telegram.
 * If this Telegram ID is already linked to an existing permanent UID, returns THAT UID
 * so the user never gets a duplicate account.
 */
export async function resolvePermanentUidForTelegram(fs, telegramUser) {
  const fallbackUid = String(telegramUser.uid || `tg_${telegramUser.telegramId}`);
  const tgId = String(telegramUser.telegramId || '').trim();
  if (!fs || !fs.configured || !TG_ID_RE.test(tgId)) return fallbackUid;

  try {
    const linkSnap = await fs.getDocument(`telegramLinks/${tgId}`);
    if (linkSnap.exists) {
      const data = linkSnap.data() || {};
      if (data.status === 'connected' && typeof data.uid === 'string' && data.uid.length > 0) {
        return data.uid;
      }
    }
    // First-time Telegram-only account: claim telegramLinks atomically if free
    await fs.runTransaction(async (tx) => {
      const snap = await tx.get(`telegramLinks/${tgId}`);
      if (!snap.exists) {
        tx.set(
          `telegramLinks/${tgId}`,
          {
            uid: fallbackUid,
            telegramId: tgId,
            telegramUsername: String(telegramUser.username || '').slice(0, 64),
            status: 'connected'
          },
          { serverTimestampFields: ['connectedAt', 'updatedAt'] }
        );
        tx.set(
          `users/${fallbackUid}/connections/telegram`,
          {
            provider: 'telegram',
            providerUserId: tgId,
            telegramUserId: tgId,
            telegramUsername: String(telegramUser.username || '').slice(0, 64),
            status: 'connected'
          },
          { merge: true, serverTimestampFields: ['connectedAt', 'updatedAt'] }
        );
      }
    }).catch(() => {});
  } catch (_) {}
  return fallbackUid;
}

/**
 * Verifies a single-use Telegram linking token (sent from the Telegram Bot /start link_<token>)
 * and atomically attaches the Telegram ID to the existing permanent ADMxTV UID.
 */
export async function completeTelegramLinkFromBot(fs, { rawToken, telegramUser, expectedUid = '' }) {
  if (!fs || !fs.configured) {
    return { ok: false, code: 'BACKEND_UNAVAILABLE', error: 'Account linking service is temporarily unavailable.' };
  }
  const cleanToken = String(rawToken || '').trim();
  if (!TOKEN_HEX_RE.test(cleanToken)) {
    return { ok: false, code: 'INVALID_TOKEN', error: 'Invalid Telegram linking token.' };
  }
  const tgId = String((telegramUser && telegramUser.id) || '').trim();
  if (!TG_ID_RE.test(tgId)) {
    return { ok: false, code: 'INVALID_TELEGRAM_ID', error: 'Invalid Telegram account ID.' };
  }
  const tgUsername = String((telegramUser && telegramUser.username) || '').replace(/^@/, '').slice(0, 64);
  const tokenHash = await sha256Hex(cleanToken);
  const nowMs = Date.now();

  const tokenPath = `telegramLinkTokens/${tokenHash}`;
  const tgLinkPath = `telegramLinks/${tgId}`;

  const txResult = await fs.runTransaction(async (tx) => {
    const [tokenSnap, tgLinkSnap] = await Promise.all([
      tx.get(tokenPath),
      tx.get(tgLinkPath)
    ]);

    if (!tokenSnap.exists) {
      return { ok: false, status: 400, code: 'INVALID_TOKEN', error: 'This linking code is invalid or was not found.' };
    }
    const tokenData = tokenSnap.data() || {};
    if (tokenData.used === true) {
      return { ok: false, status: 409, code: 'TOKEN_USED', error: 'This linking link has already been used. Request a new one.' };
    }
    if (Number(tokenData.expiresAtMs || 0) <= nowMs) {
      return { ok: false, status: 410, code: 'TOKEN_EXPIRED', error: 'This linking link expired. Generate a fresh link in Account Settings.' };
    }

    const targetUid = String(tokenData.uid || '').trim();
    if (!targetUid) {
      return { ok: false, status: 400, code: 'INVALID_TOKEN', error: 'Linking token has no target account.' };
    }
    if (expectedUid && targetUid !== expectedUid) {
      return { ok: false, status: 403, code: 'TOKEN_OWNER_MISMATCH', error: 'This linking token belongs to a different ADMxTV account.' };
    }

    if (tgLinkSnap.exists) {
      const existing = tgLinkSnap.data() || {};
      if (existing.status === 'connected' && existing.uid && existing.uid !== targetUid) {
        return {
          ok: false,
          status: 409,
          code: 'TELEGRAM_ALREADY_LINKED',
          error: 'This Telegram account is already linked to a different ADMxTV account.'
        };
      }
    }

    // Consume single-use token immediately
    tx.update(
      tokenPath,
      { used: true, usedByTelegramId: tgId, usedAtMs: nowMs },
      { serverTimestampFields: ['usedAt'] }
    );

    // Claim global unique Telegram ID -> Permanent UID mapping
    tx.set(
      tgLinkPath,
      {
        uid: targetUid,
        telegramId: tgId,
        telegramUsername: tgUsername,
        status: 'connected'
      },
      { serverTimestampFields: ['connectedAt', 'updatedAt'] }
    );

    // Record connection under the permanent UID
    tx.set(
      `users/${targetUid}/connections/telegram`,
      {
        provider: 'telegram',
        providerUserId: tgId,
        telegramUserId: tgId,
        telegramUsername: tgUsername,
        status: 'connected'
      },
      { merge: true, serverTimestampFields: ['connectedAt', 'updatedAt'] }
    );

    // Upsert audit record
    const auditId = `au_${nowMs}_${randomHex(3)}`;
    tx.set(
      `auditLogs/${auditId}`,
      {
        actorUid: targetUid,
        actorEmail: '',
        action: 'telegram_linked',
        targetUid,
        reason: 'verified_bot_deep_link',
        detail: `Linked Telegram ID ${tgId}${tgUsername ? ` (@${tgUsername})` : ''}`
      },
      { serverTimestampFields: ['createdAt'] }
    );

    return { ok: true, uid: targetUid, telegramId: tgId, telegramUsername: tgUsername };
  });

  return txResult;
}

async function ensureUserProfileDoc(fs, uid, decoded) {
  const userPath = `users/${uid}`;
  const snap = await fs.getDocument(userPath);
  if (snap.exists) return snap.data() || {};
  const authInfo = extractAuthIdentities(decoded);
  const initial = {
    uid,
    userId: uid,
    username: '',
    usernameNormalized: '',
    displayName: String((decoded && decoded.name) || (authInfo.email ? authInfo.email.split('@')[0] : 'ADMxTV Viewer')).slice(0, 60),
    photoURL: sanitizeSafeHttpsUrl(decoded && decoded.picture),
    email: authInfo.email,
    emailVerified: authInfo.emailVerified,
    status: 'active'
  };
  await fs.setDocument(userPath, initial, {
    merge: true,
    serverTimestampFields: ['createdAt', 'updatedAt', 'lastSeenAt']
  });
  return initial;
}

function buildConnectionsSummary({ authInfo, googleConn, tgConn }) {
  const activeProviders = buildActiveProviderList(authInfo, googleConn, tgConn);
  const emailConnected = authInfo.hasPassword || Boolean(authInfo.email);
  const googleConnected = activeProviders.includes('google.com');
  const tgConnected = activeProviders.includes('telegram');

  return {
    activeProviders,
    connections: [
      {
        provider: 'email',
        label: 'Email & Password',
        status: !emailConnected
          ? 'not_connected'
          : (authInfo.hasPassword && !authInfo.emailVerified ? 'verification_required' : 'connected'),
        email: authInfo.email || '',
        verified: authInfo.emailVerified,
        canDisconnect: false
      },
      {
        provider: 'google.com',
        label: 'Google',
        status: googleConnected ? 'connected' : 'not_connected',
        email: (googleConn && googleConn.email) || (authInfo.hasGoogle ? authInfo.email : ''),
        providerUserId: (googleConn && googleConn.providerUserId) || authInfo.googleSub || '',
        connectedAt: (googleConn && googleConn.connectedAt) || null,
        canDisconnect: googleConnected && evaluateUnlinkSafety({ targetProvider: 'google.com', activeProviders }).allowed
      },
      {
        provider: 'telegram',
        label: 'Telegram Bot',
        status: tgConnected ? 'connected' : 'not_connected',
        telegramUserId: (tgConn && tgConn.telegramUserId) || (authInfo.isTelegramPrimary ? String(authInfo.uid || '').replace(/^tg_/, '') : ''),
        telegramUsername: (tgConn && tgConn.telegramUsername) || '',
        connectedAt: (tgConn && tgConn.connectedAt) || null,
        canDisconnect: tgConnected && evaluateUnlinkSafety({ targetProvider: 'telegram', activeProviders }).allowed
      }
    ]
  };
}

function requireSensitiveGuards(decoded, authInfo, { requireVerifiedEmail = true, requireRecent = true } = {}) {
  if (requireRecent && !isRecentAuth(decoded)) {
    return {
      ok: false,
      status: 403,
      code: 'REAUTH_REQUIRED',
      error: 'Please verify your current account (sign in again) before changing linked identities.'
    };
  }
  if (requireVerifiedEmail && authInfo.hasPassword && !authInfo.emailVerified && !authInfo.hasGoogle && !authInfo.isTelegramPrimary) {
    return {
      ok: false,
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
      error: 'Please verify your email address before connecting another account.'
    };
  }
  return { ok: true };
}

export async function handleAccountRoute({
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
  writeAuditLog
}) {
  const authInfo = extractAuthIdentities(decoded);

  // GET /api/account/profile
  if (request.method === 'GET' && route === '/api/account/profile') {
    const [profile, googleSnap, tgSnap] = await Promise.all([
      ensureUserProfileDoc(fs, uid, decoded),
      fs.getDocument(`users/${uid}/connections/google`),
      fs.getDocument(`users/${uid}/connections/telegram`)
    ]);
    const googleConn = googleSnap.exists ? googleSnap.data() : null;
    const tgConn = tgSnap.exists ? tgSnap.data() : null;
    const summary = buildConnectionsSummary({ authInfo: { ...authInfo, uid }, googleConn, tgConn });
    const lastChangedMs = Number(profile.usernameChangedAtMs || 0);
    const nextAllowedChangeMs = lastChangedMs > 0 ? lastChangedMs + USERNAME_COOLDOWN_MS : 0;

    return jsonResponse({
      ok: true,
      profile: {
        uid,
        username: String(profile.username || ''),
        displayName: String(profile.displayName || decoded.name || ''),
        photoURL: sanitizeSafeHttpsUrl(profile.photoURL || decoded.picture),
        email: authInfo.email || String(profile.email || ''),
        emailVerified: authInfo.emailVerified,
        status: String(profile.status || 'active'),
        createdAt: profile.createdAt || null,
        updatedAt: profile.updatedAt || null,
        usernameChangedAtMs: lastChangedMs,
        usernameNextChangeAtMs: nextAllowedChangeMs,
        canChangeUsername: nextAllowedChangeMs === 0 || Date.now() >= nextAllowedChangeMs,
        sessionsRevokedAtMs: Number(profile.sessionsRevokedAtMs || 0)
      },
      ...summary,
      recentAuthOk: isRecentAuth(decoded)
    }, 200, corsHeaders);
  }

  // PATCH /api/account/profile
  if (request.method === 'PATCH' && route === '/api/account/profile') {
    const patch = {};
    if (body.displayName !== undefined) {
      const name = String(body.displayName || '').trim().slice(0, 60);
      if (name.length < 2) {
        return jsonResponse({ ok: false, code: 'INVALID_NAME', error: 'Display name must be at least 2 characters.' }, 400, corsHeaders);
      }
      patch.displayName = name;
    }
    if (body.photoURL !== undefined) {
      const rawUrl = String(body.photoURL || '').trim();
      if (rawUrl === '') {
        patch.photoURL = '';
      } else {
        const clean = sanitizeSafeHttpsUrl(rawUrl);
        if (!clean) {
          return jsonResponse({ ok: false, code: 'INVALID_PHOTO_URL', error: 'Profile photo URL must be HTTPS.' }, 400, corsHeaders);
        }
        patch.photoURL = clean;
      }
    }
    if (Object.keys(patch).length === 0) {
      return jsonResponse({ ok: false, error: 'No valid profile fields provided.' }, 400, corsHeaders);
    }

    await ensureUserProfileDoc(fs, uid, decoded);
    await fs.setDocument(`users/${uid}`, patch, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: authInfo.email,
      action: 'profile_updated',
      targetUid: uid,
      detail: `Updated fields: ${Object.keys(patch).join(', ')}`
    }).catch(() => {});

    return jsonResponse({ ok: true, updated: patch }, 200, corsHeaders);
  }

  // GET /api/account/username/check?username=...
  if (request.method === 'GET' && route === '/api/account/username/check') {
    const raw = urlObj.searchParams.get('username') || '';
    const v = validateUsernameInput(raw);
    if (!v.ok) {
      return jsonResponse({
        ok: true,
        available: false,
        code: v.code,
        error: v.error,
        suggestions: suggestUsernames(normalizeUsername(raw))
      }, 200, corsHeaders);
    }
    const snap = await fs.getDocument(`usernames/${v.normalized}`);
    if (snap.exists && (snap.data() || {}).uid !== uid) {
      return jsonResponse({
        ok: true,
        available: false,
        code: 'USERNAME_TAKEN',
        error: `@${v.username} is already taken.`,
        suggestions: suggestUsernames(v.normalized)
      }, 200, corsHeaders);
    }
    return jsonResponse({ ok: true, available: true, username: v.username, normalized: v.normalized }, 200, corsHeaders);
  }

  // POST /api/account/username — Atomic reservation + cooldown check
  if (request.method === 'POST' && route === '/api/account/username') {
    const v = validateUsernameInput(body.username);
    if (!v.ok) {
      return jsonResponse({ ok: false, code: v.code, error: v.error, suggestions: suggestUsernames(normalizeUsername(body.username)) }, 400, corsHeaders);
    }

    await ensureUserProfileDoc(fs, uid, decoded);
    const nowMs = Date.now();
    const userPath = `users/${uid}`;
    const nextPath = `usernames/${v.normalized}`;

    const txRes = await fs.runTransaction(async (tx) => {
      const [userSnap, nextSnap] = await Promise.all([tx.get(userPath), tx.get(nextPath)]);
      const userData = userSnap.exists ? userSnap.data() : {};
      const oldNorm = normalizeUsername(userData.usernameNormalized || userData.username || '');

      if (oldNorm === v.normalized && userData.username === v.username) {
        return { ok: true, username: v.username, unchanged: true };
      }

      if (oldNorm && oldNorm !== v.normalized) {
        const lastMs = Number(userData.usernameChangedAtMs || 0);
        if (lastMs > 0 && (nowMs - lastMs) < USERNAME_COOLDOWN_MS) {
          const daysLeft = Math.ceil((USERNAME_COOLDOWN_MS - (nowMs - lastMs)) / 86400000);
          return {
            ok: false,
            status: 429,
            code: 'USERNAME_COOLDOWN',
            error: `You can change your username again in ${daysLeft} day${daysLeft === 1 ? '' : 's'}.`
          };
        }
      }

      if (nextSnap.exists && (nextSnap.data() || {}).uid !== uid) {
        return {
          ok: false,
          status: 409,
          code: 'USERNAME_TAKEN',
          error: `@${v.username} is already taken.`,
          suggestions: suggestUsernames(v.normalized)
        };
      }

      if (oldNorm && oldNorm !== v.normalized) {
        const oldSnap = await tx.get(`usernames/${oldNorm}`);
        if (oldSnap.exists && (oldSnap.data() || {}).uid === uid) {
          tx.delete(`usernames/${oldNorm}`);
        }
      }

      tx.set(nextPath, {
        uid,
        username: v.username,
        normalized: v.normalized
      }, { serverTimestampFields: ['createdAt', 'updatedAt'] });

      tx.set(userPath, {
        username: v.username,
        usernameNormalized: v.normalized,
        usernameChangedAtMs: nowMs
      }, { merge: true, serverTimestampFields: ['updatedAt'] });

      return { ok: true, username: v.username, normalized: v.normalized, previousUsername: oldNorm, usernameChangedAtMs: nowMs };
    });

    if (!txRes.ok) {
      return jsonResponse(txRes, txRes.status || 400, corsHeaders);
    }

    if (!txRes.unchanged) {
      await writeAuditLog(fs, {
        actorUid: uid,
        actorEmail: authInfo.email,
        action: txRes.previousUsername ? 'username_changed' : 'username_set',
        targetUid: uid,
        detail: `Set username to @${txRes.username}${txRes.previousUsername ? ` (prev: @${txRes.previousUsername})` : ''}`
      }).catch(() => {});
    }
    return jsonResponse(txRes, 200, corsHeaders);
  }

  // GET /api/account/connections
  if (request.method === 'GET' && route === '/api/account/connections') {
    const [googleSnap, tgSnap] = await Promise.all([
      fs.getDocument(`users/${uid}/connections/google`),
      fs.getDocument(`users/${uid}/connections/telegram`)
    ]);
    const summary = buildConnectionsSummary({
      authInfo: { ...authInfo, uid },
      googleConn: googleSnap.exists ? googleSnap.data() : null,
      tgConn: tgSnap.exists ? tgSnap.data() : null
    });
    return jsonResponse({ ok: true, uid, ...summary }, 200, corsHeaders);
  }

  // POST /api/account/google/link — Records verified Google link atomically after client linkWithPopup()
  if (request.method === 'POST' && route === '/api/account/google/link') {
    const guard = requireSensitiveGuards(decoded, authInfo, { requireVerifiedEmail: false, requireRecent: true });
    if (!guard.ok) return jsonResponse(guard, guard.status, corsHeaders);

    if (!authInfo.hasGoogle || !GOOGLE_SUB_RE.test(authInfo.googleSub)) {
      return jsonResponse({
        ok: false,
        code: 'GOOGLE_NOT_VERIFIED',
        error: 'Google identity is not attached to your verified Firebase token. Complete Google sign-in linking first.'
      }, 400, corsHeaders);
    }

    const googleSub = authInfo.googleSub;
    const googleLinkPath = `googleLinks/${googleSub}`;

    const txRes = await fs.runTransaction(async (tx) => {
      const snap = await tx.get(googleLinkPath);
      if (snap.exists) {
        const data = snap.data() || {};
        if (data.status === 'connected' && data.uid && data.uid !== uid) {
          return {
            ok: false,
            status: 409,
            code: 'GOOGLE_ALREADY_LINKED',
            error: 'This Google account is already linked to another ADMxTV account.'
          };
        }
      }

      tx.set(googleLinkPath, {
        uid,
        providerUserId: googleSub,
        email: authInfo.email,
        status: 'connected'
      }, { serverTimestampFields: ['connectedAt', 'updatedAt'] });

      tx.set(`users/${uid}/connections/google`, {
        provider: 'google.com',
        providerUserId: googleSub,
        email: authInfo.email,
        status: 'connected'
      }, { merge: true, serverTimestampFields: ['connectedAt', 'updatedAt'] });

      return { ok: true, provider: 'google.com', providerUserId: googleSub, email: authInfo.email };
    });

    if (!txRes.ok) {
      return jsonResponse(txRes, txRes.status || 409, corsHeaders);
    }

    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: authInfo.email,
      action: 'google_linked',
      targetUid: uid,
      detail: `Linked Google identity (${authInfo.email || googleSub})`
    }).catch(() => {});

    return jsonResponse(txRes, 200, corsHeaders);
  }

  // DELETE /api/account/google — Prevents disconnecting last login method
  if (request.method === 'DELETE' && route === '/api/account/google') {
    const guard = requireSensitiveGuards(decoded, authInfo, { requireVerifiedEmail: false, requireRecent: true });
    if (!guard.ok) return jsonResponse(guard, guard.status, corsHeaders);

    const [googleSnap, tgSnap] = await Promise.all([
      fs.getDocument(`users/${uid}/connections/google`),
      fs.getDocument(`users/${uid}/connections/telegram`)
    ]);
    const googleConn = googleSnap.exists ? googleSnap.data() : null;
    const tgConn = tgSnap.exists ? tgSnap.data() : null;
    const activeProviders = buildActiveProviderList(authInfo, googleConn, tgConn);
    const safety = evaluateUnlinkSafety({ targetProvider: 'google.com', activeProviders });
    if (!safety.allowed) {
      return jsonResponse({ ok: false, code: safety.code, error: safety.error }, 409, corsHeaders);
    }

    const googleSub = (googleConn && googleConn.providerUserId) || authInfo.googleSub;
    await fs.runTransaction(async (tx) => {
      if (googleSub && GOOGLE_SUB_RE.test(googleSub)) {
        const gSnap = await tx.get(`googleLinks/${googleSub}`);
        if (gSnap.exists && (gSnap.data() || {}).uid === uid) {
          tx.delete(`googleLinks/${googleSub}`);
        }
      }
      tx.delete(`users/${uid}/connections/google`);
    });

    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: authInfo.email,
      action: 'google_unlinked',
      targetUid: uid,
      detail: 'Disconnected Google identity record'
    }).catch(() => {});

    return jsonResponse({ ok: true, disconnected: 'google.com', remainingProviders: safety.remaining }, 200, corsHeaders);
  }

  // POST /api/account/telegram/link — Issues single-use, expiring, hashed linking token
  if (request.method === 'POST' && route === '/api/account/telegram/link') {
    const guard = requireSensitiveGuards(decoded, authInfo, { requireVerifiedEmail: true, requireRecent: true });
    if (!guard.ok) return jsonResponse(guard, guard.status, corsHeaders);

    const nowMs = Date.now();
    const ratePath = `identityRateLimits/${uid}`;
    const limited = await fs.runTransaction(async (tx) => {
      const snap = await tx.get(ratePath);
      const data = snap.exists ? snap.data() : {};
      const winStart = Number(data.windowStartMs || 0);
      const count = Number(data.count || 0);
      if (nowMs - winStart < LINK_RATE_WINDOW_MS) {
        if (count >= LINK_MAX_PER_WINDOW) return true;
        tx.set(ratePath, { windowStartMs: winStart, count: count + 1 });
        return false;
      }
      tx.set(ratePath, { windowStartMs: nowMs, count: 1 });
      return false;
    });
    if (limited) {
      return jsonResponse({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'Too many Telegram link requests. Please wait a few minutes.'
      }, 429, corsHeaders);
    }

    const rawToken = randomHex(24);
    const tokenHash = await sha256Hex(rawToken);
    const expiresAtMs = nowMs + TELEGRAM_LINK_TOKEN_TTL_MS;

    await fs.setDocument(
      `telegramLinkTokens/${tokenHash}`,
      {
        tokenHash,
        uid,
        used: false,
        expiresAtMs
      },
      { serverTimestampFields: ['createdAt'] }
    );

    const botUsername = await resolveBotUsernameSafe(env);
    const deepLink = botUsername
      ? `https://t.me/${botUsername}?start=link_${rawToken}`
      : '';

    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: authInfo.email,
      action: 'telegram_link_token_created',
      targetUid: uid,
      detail: 'Issued single-use 10m hashed Telegram link token'
    }).catch(() => {});

    return jsonResponse({
      ok: true,
      token: rawToken,
      botUsername,
      deepLink,
      expiresAtMs,
      ttlSeconds: Math.floor(TELEGRAM_LINK_TOKEN_TTL_MS / 1000)
    }, 200, corsHeaders);
  }

  // POST /api/account/telegram/verify — Strictly requires HMAC-verified Telegram initData or Login Widget payload
  if (request.method === 'POST' && route === '/api/account/telegram/verify') {
    const guard = requireSensitiveGuards(decoded, authInfo, { requireVerifiedEmail: true, requireRecent: true });
    if (!guard.ok) return jsonResponse(guard, guard.status, corsHeaders);

    const rawToken = String(body.token || '').trim();
    if (!TOKEN_HEX_RE.test(rawToken)) {
      return jsonResponse({ ok: false, code: 'INVALID_TOKEN', error: 'Invalid linking token.' }, 400, corsHeaders);
    }

    const botToken = String((env && env.TELEGRAM_BOT_TOKEN) || '').trim();
    if (!botToken) {
      return jsonResponse({ ok: false, code: 'TELEGRAM_NOT_CONFIGURED', error: 'Telegram verification is not configured on the server.' }, 503, corsHeaders);
    }

    let tgVerification = null;
    if (typeof body.initData === 'string' && body.initData.trim().length > 0) {
      tgVerification = await verifyTelegramWebAppInitData(body.initData, botToken);
    } else if (body.widgetData && typeof body.widgetData === 'object') {
      tgVerification = await verifyTelegramLoginWidget(body.widgetData, botToken);
    } else if (body.data && typeof body.data === 'object') {
      tgVerification = await verifyTelegramLoginWidget(body.data, botToken);
    } else {
      return jsonResponse({
        ok: false,
        code: 'TELEGRAM_SIGNATURE_REQUIRED',
        error: 'Signed Telegram verification data (initData or Login Widget payload) is required.'
      }, 400, corsHeaders);
    }

    if (!tgVerification || !tgVerification.ok || !tgVerification.user) {
      return jsonResponse({
        ok: false,
        code: 'TELEGRAM_VERIFICATION_FAILED',
        error: (tgVerification && tgVerification.error) || 'Telegram signature verification failed.'
      }, 401, corsHeaders);
    }

    const verifyRes = await completeTelegramLinkFromBot(fs, {
      rawToken,
      expectedUid: uid,
      telegramUser: {
        id: tgVerification.user.telegramId,
        username: tgVerification.user.username || ''
      }
    });
    if (!verifyRes.ok) {
      return jsonResponse(verifyRes, verifyRes.status || 400, corsHeaders);
    }
    return jsonResponse(verifyRes, 200, corsHeaders);
  }

  // DELETE /api/account/telegram — Prevents disconnecting last login method
  if (request.method === 'DELETE' && route === '/api/account/telegram') {
    const guard = requireSensitiveGuards(decoded, authInfo, { requireVerifiedEmail: false, requireRecent: true });
    if (!guard.ok) return jsonResponse(guard, guard.status, corsHeaders);

    const [googleSnap, tgSnap] = await Promise.all([
      fs.getDocument(`users/${uid}/connections/google`),
      fs.getDocument(`users/${uid}/connections/telegram`)
    ]);
    const googleConn = googleSnap.exists ? googleSnap.data() : null;
    const tgConn = tgSnap.exists ? tgSnap.data() : null;
    const activeProviders = buildActiveProviderList({ ...authInfo, uid }, googleConn, tgConn);
    const safety = evaluateUnlinkSafety({ targetProvider: 'telegram', activeProviders });
    if (!safety.allowed) {
      return jsonResponse({ ok: false, code: safety.code, error: safety.error }, 409, corsHeaders);
    }

    const tgId = (tgConn && tgConn.telegramUserId) || (authInfo.isTelegramPrimary ? String(uid).replace(/^tg_/, '') : '');
    await fs.runTransaction(async (tx) => {
      if (tgId && TG_ID_RE.test(tgId)) {
        const lSnap = await tx.get(`telegramLinks/${tgId}`);
        if (lSnap.exists && (lSnap.data() || {}).uid === uid) {
          tx.delete(`telegramLinks/${tgId}`);
        }
      }
      if (authInfo.isTelegramPrimary) {
        tx.set(`users/${uid}/connections/telegram`, {
          provider: 'telegram',
          providerUserId: '',
          telegramUserId: '',
          telegramUsername: '',
          status: 'disconnected'
        }, { merge: true, serverTimestampFields: ['updatedAt'] });
      } else {
        tx.delete(`users/${uid}/connections/telegram`);
      }
    });

    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: authInfo.email,
      action: 'telegram_unlinked',
      targetUid: uid,
      detail: 'Disconnected Telegram Bot connection'
    }).catch(() => {});

    return jsonResponse({ ok: true, disconnected: 'telegram', remainingProviders: safety.remaining }, 200, corsHeaders);
  }

  // GET /api/account/sessions
  if (request.method === 'GET' && route === '/api/account/sessions') {
    const profile = await ensureUserProfileDoc(fs, uid, decoded);
    const ua = String(request.headers.get('user-agent') || '').slice(0, 140);
    return jsonResponse({
      ok: true,
      sessionsRevokedAtMs: Number(profile.sessionsRevokedAtMs || 0),
      sessions: [
        {
          current: true,
          provider: authInfo.signInProvider || 'firebase',
          authTimeSec: Number(decoded.auth_time || decoded.iat || 0),
          deviceSummary: ua || 'Current Browser / App Session'
        }
      ]
    }, 200, corsHeaders);
  }

  // POST /api/account/sessions/revoke
  if (request.method === 'POST' && route === '/api/account/sessions/revoke') {
    const guard = requireSensitiveGuards(decoded, authInfo, { requireVerifiedEmail: false, requireRecent: true });
    if (!guard.ok) return jsonResponse(guard, guard.status, corsHeaders);

    const nowMs = Date.now();
    await fs.setDocument(`users/${uid}`, { sessionsRevokedAtMs: nowMs }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: authInfo.email,
      action: 'sessions_revoked',
      targetUid: uid,
      detail: 'User requested sign out from other devices'
    }).catch(() => {});

    return jsonResponse({ ok: true, sessionsRevokedAtMs: nowMs }, 200, corsHeaders);
  }

  return jsonResponse({ ok: false, error: 'Account route not found.' }, 404, corsHeaders);
}
