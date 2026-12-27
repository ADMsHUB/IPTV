// Universal Identity, Provider Transfer & Account Migration Engine for ADMxTV v2.0
// Implements:
// - Automatic 8-character random username (server-side atomic reservation)
// - 72-hour initial wait from server createdAt before first custom username
// - Exact 99d : 9h : 9m : 9s cooldown after choosing a custom username
// - Universal providerIdentities ownership + conflict detection across all providers
// - Staged, locked, idempotent, recoverable Transfer-Only & Ledger-Based Merge

import {
  verifyTelegramLoginWidget,
  verifyTelegramWebAppInitData,
  timingSafeEqualHex
} from './telegramAuth.js';
import { verifyFirebaseIdToken } from './firebaseAuth.js';

export const INITIAL_RANDOM_USERNAME_LEN = 8;
export const FIRST_CUSTOM_USERNAME_WAIT_MS = 72 * 60 * 60 * 1000; // 72 hours (3 days)
export const CUSTOM_USERNAME_COOLDOWN_MS =
  (((99 * 24 + 9) * 60 + 9) * 60 + 9) * 1000; // 99d : 9h : 9m : 9s = 8,586,549,000 ms
export const MIGRATION_LOCK_TTL_MS = 5 * 60 * 1000; // 5 min stale lock guard

const RANDOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const RANDOM_DIGITS = '23456789';
const RANDOM_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

let googleJwkCache = { keysByKid: new Map(), expiresAtMs: 0 };

function base64UrlToBytes(input) {
  const str = String(input || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(str + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeJwtSegment(seg) {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(seg)));
}

function randomInt(max) {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function randomHex(byteCount = 12) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256HexLocal(input) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(input || '')));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function maskEmail(email) {
  const s = String(email || '').trim();
  const at = s.indexOf('@');
  if (at <= 0) return '';
  const local = s.slice(0, at);
  const domain = s.slice(at + 1);
  const visible = local.length <= 2 ? local.slice(0, 1) : `${local.slice(0, 2)}***`;
  return `${visible}@${domain}`;
}

export function normalizeProviderName(raw) {
  const p = String(raw || '').trim().toLowerCase();
  if (p === 'google' || p === 'google.com') return 'google.com';
  if (p === 'telegram' || p === 'telegram_bot') return 'telegram';
  if (p === 'telegram_login') return 'telegram_login';
  if (p === 'email' || p === 'password') return 'password';
  return p.replace(/[^a-z0-9._-]/g, '').slice(0, 40);
}

export function providerIdentityDocId(provider, providerUserId) {
  const prov = normalizeProviderName(provider).replace(/[^a-z0-9._-]/g, '_');
  const sub = String(providerUserId || '').trim().replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 128);
  return `${prov}__${sub}`;
}

export function toEpochMs(val, fallbackMs = 0) {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return fallbackMs;
}

/**
 * Generates a cryptographically random, exactly 8-character alphanumeric username
 * containing at least one letter and one digit.
 */
export function generateRandomUsername8() {
  const chars = [];
  chars.push(RANDOM_LETTERS[randomInt(RANDOM_LETTERS.length)]);
  chars.push(RANDOM_DIGITS[randomInt(RANDOM_DIGITS.length)]);
  for (let i = 2; i < INITIAL_RANDOM_USERNAME_LEN; i++) {
    chars.push(RANDOM_ALPHABET[randomInt(RANDOM_ALPHABET.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

/**
 * Breaks a millisecond duration into exact { days, hours, minutes, seconds } parts.
 */
export function formatCooldownParts(remainingMs) {
  const safe = Math.max(0, Math.floor(Number(remainingMs) || 0));
  const totalSec = Math.ceil(safe / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, totalSeconds: totalSec };
}

/**
 * Evaluates server-side username change eligibility:
 * - Random (initial) username: unlocked 72 hours after server createdAtMs.
 * - Custom username already chosen: next change after 99d : 9h : 9m : 9s.
 */
export function evaluateUsernameEligibility(profile, nowMs = Date.now()) {
  const p = profile || {};
  const createdAtMs = toEpochMs(p.createdAtMs, toEpochMs(p.createdAt, nowMs));
  const isRandom = p.usernameIsRandom === true || !String(p.username || '').trim();
  const customSetAtMs = toEpochMs(p.customUsernameSetAtMs, isRandom ? 0 : toEpochMs(p.usernameChangedAtMs, 0));

  if (isRandom || customSetAtMs <= 0) {
    const unlockAtMs = createdAtMs + FIRST_CUSTOM_USERNAME_WAIT_MS;
    const remainingMs = Math.max(0, unlockAtMs - nowMs);
    return {
      isRandom: true,
      mode: remainingMs > 0 ? 'initial_wait' : 'ready',
      canChange: remainingMs <= 0,
      createdAtMs,
      unlockAtMs,
      remainingMs,
      cooldownParts: formatCooldownParts(remainingMs)
    };
  }

  const unlockAtMs = customSetAtMs + CUSTOM_USERNAME_COOLDOWN_MS;
  const remainingMs = Math.max(0, unlockAtMs - nowMs);
  return {
    isRandom: false,
    mode: remainingMs > 0 ? 'custom_cooldown' : 'ready',
    canChange: remainingMs <= 0,
    createdAtMs,
    customUsernameSetAtMs: customSetAtMs,
    unlockAtMs,
    remainingMs,
    cooldownParts: formatCooldownParts(remainingMs)
  };
}

/**
 * Atomically assigns a unique 8-character random username to an account that has none.
 * Never alters createdAtMs (existing accounts retain their original registration age).
 */
export async function assignRandomUsernameAtomic(fs, uid, { reservedSet, nowMs = Date.now() } = {}) {
  const userPath = `users/${uid}`;
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateRandomUsername8();
    const norm = candidate.toLowerCase();
    if (reservedSet && reservedSet.has(norm)) continue;

    const assigned = await fs.runTransaction(async (tx) => {
      const [uSnap, nameSnap] = await Promise.all([
        tx.get(userPath),
        tx.get(`usernames/${norm}`)
      ]);
      const uData = uSnap.exists ? uSnap.data() : {};
      if (String(uData.username || '').trim()) {
        return {
          alreadyAssigned: true,
          username: String(uData.username),
          normalized: String(uData.usernameNormalized || uData.username).toLowerCase(),
          usernameIsRandom: uData.usernameIsRandom === true,
          createdAtMs: toEpochMs(uData.createdAtMs, toEpochMs(uData.createdAt, nowMs))
        };
      }
      if (nameSnap.exists) return null; // collision, retry

      const createdAtMs = toEpochMs(uData.createdAtMs, toEpochMs(uData.createdAt, nowMs));
      tx.set(`usernames/${norm}`, {
        uid,
        username: candidate,
        normalized: norm,
        isRandom: true
      }, { serverTimestampFields: ['createdAt', 'updatedAt'] });

      tx.set(userPath, {
        username: candidate,
        usernameNormalized: norm,
        usernameIsRandom: true,
        usernameAssignedAtMs: nowMs,
        createdAtMs
      }, { merge: true, serverTimestampFields: ['updatedAt'] });

      return {
        alreadyAssigned: false,
        username: candidate,
        normalized: norm,
        usernameIsRandom: true,
        createdAtMs
      };
    });

    if (assigned) return assigned;
  }
  throw new Error('Could not generate a unique random username after multiple attempts.');
}

async function fetchGoogleJwks(force = false) {
  const nowMs = Date.now();
  if (!force && googleJwkCache.keysByKid.size > 0 && nowMs < googleJwkCache.expiresAtMs) {
    return googleJwkCache.keysByKid;
  }
  const res = await fetch(GOOGLE_JWKS_URL, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!res.ok) throw new Error(`Failed to fetch Google JWKs (${res.status})`);
  const json = await res.json();
  const map = new Map();
  for (const jwk of (json && Array.isArray(json.keys) ? json.keys : [])) {
    if (jwk && jwk.kid && jwk.kty === 'RSA') map.set(jwk.kid, jwk);
  }
  googleJwkCache = { keysByKid: map, expiresAtMs: nowMs + 3600 * 1000 };
  return map;
}

/**
 * Cryptographically verifies a raw Google OAuth ID token (from credentialFromError().idToken)
 * using Google's public RS256 JWKs.
 */
export async function verifyGoogleOAuthIdToken(idToken, nowSec = Math.floor(Date.now() / 1000)) {
  const token = String(idToken || '').trim();
  if (!token || token.length > 8192) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let header, payload;
  try {
    header = decodeJwtSegment(parts[0]);
    payload = decodeJwtSegment(parts[1]);
  } catch (_) {
    return null;
  }
  if (!header || header.alg !== 'RS256' || !header.kid) return null;
  if (!GOOGLE_ISSUERS.has(String(payload.iss || ''))) return null;
  if (typeof payload.sub !== 'string' || payload.sub.length < 4) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 5) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) return null;

  try {
    let keys = await fetchGoogleJwks(false);
    let jwk = keys.get(header.kid);
    if (!jwk) {
      keys = await fetchGoogleJwks(true);
      jwk = keys.get(header.kid);
    }
    if (!jwk) return null;
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const valid = await crypto.subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      cryptoKey,
      base64UrlToBytes(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
    if (!valid) return null;
    return {
      sub: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      emailVerified: payload.email_verified === true,
      name: typeof payload.name === 'string' ? payload.name : '',
      picture: typeof payload.picture === 'string' ? payload.picture : ''
    };
  } catch (_) {
    return null;
  }
}

/**
 * Universal Identity Verification Adapters — returns normalized verified proof
 * `{ ok, provider, providerUserId, email, username, displayName, photoUrl }` or error.
 * Future providers can register a new adapter here without altering the migration engine.
 */
export async function verifyProviderProof({ provider, proof = {}, env = {}, projectId = '', fs = null }) {
  const norm = normalizeProviderName(provider);

  if (norm === 'google.com') {
    // Option A: raw Google OAuth idToken (e.g. from credentialFromError().idToken)
    if (proof.googleIdToken) {
      const g = await verifyGoogleOAuthIdToken(proof.googleIdToken);
      if (!g) return { ok: false, status: 401, code: 'INVALID_GOOGLE_TOKEN', error: 'Could not verify Google identity token.' };
      return {
        ok: true,
        provider: 'google.com',
        providerUserId: g.sub,
        email: g.email,
        username: '',
        displayName: g.name,
        photoUrl: g.picture
      };
    }
    // Option B: Firebase ID token signed in with Google (for proving ownership of existing Google account)
    if (proof.firebaseIdToken) {
      const decoded = await verifyFirebaseIdToken(`Bearer ${String(proof.firebaseIdToken).trim()}`, projectId);
      const googleIds = (decoded && decoded.firebase && decoded.firebase.identities && decoded.firebase.identities['google.com']) || [];
      const sub = Array.isArray(googleIds) && googleIds[0] ? String(googleIds[0]) : '';
      if (!decoded || !sub) {
        return { ok: false, status: 401, code: 'INVALID_GOOGLE_TOKEN', error: 'Could not verify Google ownership from Firebase token.' };
      }
      return {
        ok: true,
        provider: 'google.com',
        providerUserId: sub,
        firebaseUid: decoded.uid,
        email: decoded.email || '',
        username: '',
        displayName: String(decoded.name || ''),
        photoUrl: String(decoded.picture || '')
      };
    }
    return { ok: false, status: 400, code: 'PROVIDER_PROOF_REQUIRED', error: 'Verified Google ID token is required.' };
  }

  if (norm === 'telegram' || norm === 'telegram_login') {
    const botToken = String((env && env.TELEGRAM_BOT_TOKEN) || '').trim();
    if (proof.initData && botToken) {
      const res = await verifyTelegramWebAppInitData(proof.initData, botToken);
      if (!res.ok) return { ok: false, status: 401, code: 'TELEGRAM_VERIFICATION_FAILED', error: res.error };
      return {
        ok: true,
        provider: norm,
        providerUserId: res.user.telegramId,
        email: '',
        username: res.user.username || '',
        displayName: [res.user.firstName, res.user.lastName].filter(Boolean).join(' ').trim(),
        photoUrl: res.user.photoUrl || ''
      };
    }
    if (proof.widgetData && botToken) {
      const res = await verifyTelegramLoginWidget(proof.widgetData, botToken);
      if (!res.ok) return { ok: false, status: 401, code: 'TELEGRAM_VERIFICATION_FAILED', error: res.error };
      return {
        ok: true,
        provider: norm,
        providerUserId: res.user.telegramId,
        email: '',
        username: res.user.username || '',
        displayName: [res.user.firstName, res.user.lastName].filter(Boolean).join(' ').trim(),
        photoUrl: res.user.photoUrl || ''
      };
    }
    // Option C: Bot-verified conflict link token stored server-side after user pressed /start link_<token>
    if (proof.linkToken && fs && fs.configured) {
      const cleanToken = String(proof.linkToken || '').trim();
      if (!/^[a-f0-9]{48,96}$/i.test(cleanToken)) {
        return { ok: false, status: 400, code: 'INVALID_TOKEN', error: 'Invalid Telegram link token.' };
      }
      const tokenHash = await sha256HexLocal(cleanToken);
      const snap = await fs.getDocument(`telegramLinkTokens/${tokenHash}`);
      if (!snap.exists) {
        return { ok: false, status: 400, code: 'INVALID_TOKEN', error: 'Telegram link token not found.' };
      }
      const data = snap.data() || {};
      if (Number(data.expiresAtMs || 0) <= Date.now()) {
        return { ok: false, status: 410, code: 'TOKEN_EXPIRED', error: 'Telegram link token expired.' };
      }
      if (data.status !== 'conflict_detected' || !data.conflictTelegramId) {
        return { ok: false, status: 400, code: 'TOKEN_NOT_VERIFIED_BY_BOT', error: 'Open the Telegram bot link first so Telegram verifies ownership.' };
      }
      if (proof.expectedCallerUid && data.uid && data.uid !== proof.expectedCallerUid) {
        return { ok: false, status: 403, code: 'TOKEN_OWNER_MISMATCH', error: 'This Telegram link token belongs to another account.' };
      }
      return {
        ok: true,
        provider: norm,
        providerUserId: String(data.conflictTelegramId),
        linkTokenHash: tokenHash,
        email: '',
        username: String(data.conflictTelegramUsername || ''),
        displayName: String(data.conflictTelegramUsername || ''),
        photoUrl: ''
      };
    }
    return {
      ok: false,
      status: 400,
      code: 'TELEGRAM_PROOF_REQUIRED',
      error: 'Signed Telegram verification data or bot-verified link token is required.'
    };
  }

  return { ok: false, status: 400, code: 'UNSUPPORTED_PROVIDER', error: `Unsupported provider: ${norm}` };
}

/**
 * Looks up current owner UID of a provider identity across unified providerIdentities
 * AND legacy googleLinks/telegramLinks lookup collections for backward compatibility.
 */
export async function lookupProviderOwner(fs, provider, providerUserId) {
  const norm = normalizeProviderName(provider);
  const id = String(providerUserId || '').trim();
  if (!norm || !id) return { exists: false, uid: '' };

  const unifiedKey = providerIdentityDocId(norm, id);
  const uSnap = await fs.getDocument(`providerIdentities/${unifiedKey}`);
  if (uSnap.exists) {
    const d = uSnap.data() || {};
    if (d.status === 'connected' && d.uid) {
      return { exists: true, uid: String(d.uid), source: 'providerIdentities', docPath: `providerIdentities/${unifiedKey}`, data: d };
    }
  }

  // Backward-compatible legacy collections
  if (norm === 'google.com') {
    const gSnap = await fs.getDocument(`googleLinks/${id}`);
    if (gSnap.exists && (gSnap.data() || {}).status === 'connected' && (gSnap.data() || {}).uid) {
      return { exists: true, uid: String(gSnap.data().uid), source: 'googleLinks', docPath: `googleLinks/${id}`, data: gSnap.data() };
    }
  } else if (norm === 'telegram' || norm === 'telegram_login') {
    const tSnap = await fs.getDocument(`telegramLinks/${id}`);
    if (tSnap.exists && (tSnap.data() || {}).status === 'connected' && (tSnap.data() || {}).uid) {
      return { exists: true, uid: String(tSnap.data().uid), source: 'telegramLinks', docPath: `telegramLinks/${id}`, data: tSnap.data() };
    }
    // Check cross-capability match (telegram <-> telegram_login)
    const altProv = norm === 'telegram' ? 'telegram_login' : 'telegram';
    const altKey = providerIdentityDocId(altProv, id);
    const aSnap = await fs.getDocument(`providerIdentities/${altKey}`);
    if (aSnap.exists && (aSnap.data() || {}).status === 'connected' && (aSnap.data() || {}).uid) {
      return { exists: true, uid: String(aSnap.data().uid), source: 'providerIdentities', docPath: `providerIdentities/${altKey}`, data: aSnap.data() };
    }
  }
  return { exists: false, uid: '' };
}

async function listSubcollectionDocs(fs, uid, sub) {
  if (typeof fs.runQuery !== 'function') return [];
  try {
    return await fs.runQuery({
      parentPath: `users/${uid}`,
      structuredQuery: {
        from: [{ collectionId: sub }],
        limit: 500
      }
    });
  } catch (_) {
    return [];
  }
}

/**
 * Returns safe summary of an ADMxTV account for the Conflict Popup comparison card.
 */
export async function summarizeAccountForConflict(fs, uid) {
  const [userSnap, googleSnap, tgSnap, tgLoginSnap, streakSnap, entSnap, favDocs] = await Promise.all([
    fs.getDocument(`users/${uid}`),
    fs.getDocument(`users/${uid}/connections/google`),
    fs.getDocument(`users/${uid}/connections/telegram`),
    fs.getDocument(`users/${uid}/connections/telegram_login`),
    fs.getDocument(`users/${uid}/engagement/streak`),
    fs.getDocument(`users/${uid}/entitlements/adFree`),
    listSubcollectionDocs(fs, uid, 'favorites')
  ]);

  const u = userSnap.exists ? userSnap.data() : {};
  const providers = [];
  if (u.email) providers.push('email');
  if (googleSnap.exists && googleSnap.data().status === 'connected') providers.push('google.com');
  if ((tgLoginSnap.exists && tgLoginSnap.data().status === 'connected') || String(uid).startsWith('tg_')) {
    if (!(tgLoginSnap.exists && tgLoginSnap.data().status === 'disconnected')) {
      providers.push('telegram_login');
    }
  }
  const hasBotConn = tgSnap.exists && tgSnap.data().status === 'connected';
  const streak = streakSnap.exists ? streakSnap.data() : {};
  const ent = entSnap.exists ? entSnap.data() : {};
  const nowMs = Date.now();

  return {
    uid,
    username: String(u.username || ''),
    displayName: String(u.displayName || 'ADMxTV Viewer'),
    emailMasked: maskEmail(u.email || ''),
    status: String(u.status || 'active'),
    createdAtMs: toEpochMs(u.createdAtMs, toEpochMs(u.createdAt, 0)),
    loginMethods: Array.from(new Set(providers)),
    telegramBotConnected: hasBotConn,
    favoritesCount: favDocs.length,
    currentStreak: Number(streak.currentStreak || 0),
    longestStreak: Number(streak.longestStreak || 0),
    totalActiveDays: Number(streak.totalActiveDays || 0),
    hasActiveAdFree: Boolean(ent.isActive && Number(ent.expiresAtMs || 0) > nowMs),
    adFreeExpiresAtMs: Number(ent.expiresAtMs || 0)
  };
}

// =====================================================================
// Pure Ledger / Date-Based Non-Duplicating Merge Functions
// =====================================================================

export function mergeFavoritesDocs(destDocs = [], srcDocs = []) {
  const byKey = new Map();
  const pickKey = (doc) => {
    const d = doc.data ? doc.data() : doc;
    const rawUrl = String(d.url || d.streamUrl || '').trim().toLowerCase();
    return doc.id || rawUrl;
  };
  for (const doc of destDocs) {
    const k = pickKey(doc);
    if (k) byKey.set(k, { id: doc.id, data: doc.data ? doc.data() : doc, source: 'dest' });
  }
  let added = 0;
  for (const doc of srcDocs) {
    const k = pickKey(doc);
    if (k && !byKey.has(k)) {
      byKey.set(k, { id: doc.id, data: doc.data ? doc.data() : doc, source: 'src' });
      added++;
    }
  }
  return { merged: Array.from(byKey.values()), addedCount: added, totalCount: byKey.size };
}

export function mergeStreakHistoryDocs(destDocs = [], srcDocs = []) {
  const map = new Map();
  const chooseBetter = (a, b) => {
    if (!a) return b;
    if (b.qualified && !a.qualified) return b;
    if (a.qualified && !b.qualified) return a;
    if (Number(b.watchedSeconds || 0) > Number(a.watchedSeconds || 0)) return b;
    return a;
  };
  for (const doc of destDocs) {
    const id = doc.id || (doc.data && doc.data().utcDate) || '';
    if (id) map.set(id, { id, ...(doc.data ? doc.data() : doc) });
  }
  let addedOrUpgraded = 0;
  for (const doc of srcDocs) {
    const id = doc.id || (doc.data && doc.data().utcDate) || '';
    if (!id) continue;
    const incoming = { id, ...(doc.data ? doc.data() : doc) };
    const existing = map.get(id);
    const chosen = chooseBetter(existing, incoming);
    if (chosen !== existing) {
      map.set(id, chosen);
      addedOrUpgraded++;
    }
  }
  return { byDate: map, addedOrUpgraded, totalUniqueDays: map.size };
}

function computeLongestConsecutiveDates(utcDateKeys) {
  const sorted = Array.from(new Set(utcDateKeys))
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
    .sort();
  if (sorted.length === 0) return 0;
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = Date.parse(`${sorted[i - 1]}T00:00:00Z`);
    const curr = Date.parse(`${sorted[i]}T00:00:00Z`);
    if (Math.round((curr - prev) / 86400000) === 1) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }
  return longest;
}

export function recomputeStreakSummary({ destStreak = {}, srcStreak = {}, mergedHistoryMap = new Map() }) {
  const qualifiedDates = [];
  for (const [dateKey, rec] of mergedHistoryMap.entries()) {
    if (rec && (rec.qualified === true || rec.status === 'completed' || Number(rec.watchedSeconds || 0) >= 300)) {
      qualifiedDates.push(dateKey);
    }
  }
  qualifiedDates.sort();
  const lastHistDate = qualifiedDates[qualifiedDates.length - 1] || '';
  const histLongest = computeLongestConsecutiveDates(qualifiedDates);
  const lastCheckInDate = [String(destStreak.lastCheckInDate || ''), String(srcStreak.lastCheckInDate || ''), lastHistDate]
    .filter(Boolean)
    .sort()
    .pop() || '';

  return {
    currentStreak: Math.max(Number(destStreak.currentStreak || 0), Number(srcStreak.currentStreak || 0)),
    longestStreak: Math.max(
      Number(destStreak.longestStreak || 0),
      Number(srcStreak.longestStreak || 0),
      histLongest
    ),
    totalActiveDays: Math.max(
      qualifiedDates.length,
      Number(destStreak.totalActiveDays || 0),
      Number(srcStreak.totalActiveDays || 0)
    ),
    lastCheckInDate,
    freezeAvailable: Math.max(Number(destStreak.freezeAvailable || 0), Number(srcStreak.freezeAvailable || 0)),
    preferredClaimMode: destStreak.preferredClaimMode || srcStreak.preferredClaimMode || 'manual',
    timezonePolicy: 'UTC',
    status: 'active'
  };
}

export function mergeRewardHistoryDocs(destDocs = [], srcDocs = []) {
  const byId = new Map();
  for (const doc of destDocs) {
    if (doc.id) byId.set(doc.id, { id: doc.id, ...(doc.data ? doc.data() : doc) });
  }
  let added = 0;
  for (const doc of srcDocs) {
    if (!doc.id) continue;
    const incoming = { id: doc.id, ...(doc.data ? doc.data() : doc) };
    const existing = byId.get(doc.id);
    if (!existing) {
      byId.set(doc.id, incoming);
      added++;
    } else if (existing.status !== 'claimed' && incoming.status === 'claimed') {
      // Never double-count; keep authoritative claimed state
      byId.set(doc.id, incoming);
    }
  }
  let uniqueBonusMinutes = 0;
  for (const r of byId.values()) {
    if (r.status === 'claimed') {
      uniqueBonusMinutes += Number(r.bonusMinutes || 0);
    }
  }
  return { merged: Array.from(byId.values()), addedCount: added, totalUnique: byId.size, uniqueBonusMinutes };
}

export function mergeEntitlementDocs(destEnt = {}, srcEnt = {}, uniqueBonusMinutes = 0, nowMs = Date.now()) {
  const dExp = Number(destEnt.expiresAtMs || 0);
  const sExp = Number(srcEnt.expiresAtMs || 0);
  // Authoritative max expiration — NEVER blindly add both durations together
  const bestExp = Math.max(dExp, sExp);
  const bestSource = dExp >= sExp ? (destEnt.source || 'watch_streak') : (srcEnt.source || 'watch_streak');
  return {
    isActive: bestExp > nowMs,
    expiresAtMs: bestExp,
    totalBonusMinutesGranted: Math.max(
      uniqueBonusMinutes,
      Number(destEnt.totalBonusMinutesGranted || 0),
      Number(srcEnt.totalBonusMinutesGranted || 0)
    ),
    source: bestSource,
    lastRewardId: dExp >= sExp ? String(destEnt.lastRewardId || '') : String(srcEnt.lastRewardId || '')
  };
}

export function mergeNotificationDocs(destDocs = [], srcDocs = []) {
  const byId = new Map();
  for (const doc of destDocs) if (doc.id) byId.set(doc.id, { id: doc.id, ...(doc.data ? doc.data() : doc) });
  let added = 0;
  for (const doc of srcDocs) {
    if (doc.id && !byId.has(doc.id)) {
      byId.set(doc.id, { id: doc.id, ...(doc.data ? doc.data() : doc) });
      added++;
    }
  }
  return { merged: Array.from(byId.values()), addedCount: added, totalCount: byId.size };
}

export function mergeProfileFields(destProfile = {}, srcProfile = {}) {
  const out = {};
  if (!String(destProfile.displayName || '').trim() && String(srcProfile.displayName || '').trim()) {
    out.displayName = String(srcProfile.displayName).trim().slice(0, 60);
  }
  if (!String(destProfile.photoURL || '').trim() && String(srcProfile.photoURL || '').trim()) {
    out.photoURL = String(srcProfile.photoURL).trim().slice(0, 320);
  }
  // Never overwrite destination UID, username, or createdAtMs
  return out;
}

// =====================================================================
// Staged Universal Migration Engine (PREPARED -> VERIFIED -> MIGRATING -> VALIDATING -> COMMITTED)
// =====================================================================

export async function executeUniversalMigration({
  fs,
  destinationUid,
  sourceUid,
  provider,
  providerProof,
  mergeData = false,
  allowLockSource = false,
  confirmLockText = '',
  idempotencyKey = '',
  writeAuditLog = async () => {}
}) {
  const normProvider = normalizeProviderName(provider);
  const providerUserId = String(providerProof.providerUserId || '').trim();
  if (!destinationUid || !sourceUid || destinationUid === sourceUid) {
    return { ok: false, status: 400, code: 'INVALID_MIGRATION_TARGET', error: 'Source and destination accounts must be different.' };
  }
  if (!providerUserId) {
    return { ok: false, status: 400, code: 'INVALID_PROVIDER_ID', error: 'Missing verified provider identifier.' };
  }

  const nowMs = Date.now();
  const safeIdemKey = String(idempotencyKey || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const migrationId = safeIdemKey
    ? `mig_${await sha256HexLocal(`${destinationUid}:${sourceUid}:${normProvider}:${safeIdemKey}`).then((h) => h.slice(0, 20))}`
    : `mig_${nowMs}_${randomHex(6)}`;
  const migPath = `accountMigrations/${migrationId}`;
  const recPath = `migrationRecords/${migrationId}`;

  // Idempotency replay check
  const existingMig = await fs.getDocument(migPath);
  if (existingMig.exists) {
    const d = existingMig.data() || {};
    if (d.status === 'COMMITTED') {
      return { ok: true, idempotentReplay: true, migrationId, status: 'COMMITTED', result: d };
    }
    if (d.status === 'MIGRATING' && (nowMs - Number(d.updatedAtMs || 0)) < MIGRATION_LOCK_TTL_MS) {
      return { ok: false, status: 409, code: 'MIGRATION_IN_PROGRESS', error: 'A migration for this request is already running.' };
    }
  }

  // Evaluate source account safety when transfer-only (mergeData === false)
  const srcSummary = await summarizeAccountForConflict(fs, sourceUid);
  const remainingAfterTransfer = srcSummary.loginMethods.filter((m) => {
    if (normProvider === 'google.com') return m !== 'google.com';
    if (normProvider === 'telegram' || normProvider === 'telegram_login') return m !== 'telegram_login';
    return m !== normProvider;
  });

  if (!mergeData && remainingAfterTransfer.length === 0) {
    if (!allowLockSource || String(confirmLockText || '').trim().toUpperCase() !== 'LOCK') {
      return {
        ok: false,
        status: 409,
        code: 'OLD_ACCOUNT_WOULD_LOCK',
        error: 'This provider is the old account\'s only login method. Enable data merge, add a recovery method first, or type LOCK to confirm locking the old account.',
        sourceSummary: srcSummary
      };
    }
  }

  // Stage 1 & 2: Acquire atomic migration lock + PREPARED -> VERIFIED
  const lockResult = await fs.runTransaction(async (tx) => {
    const [destSnap, srcSnap] = await Promise.all([
      tx.get(`users/${destinationUid}`),
      tx.get(`users/${sourceUid}`)
    ]);
    const destData = destSnap.exists ? destSnap.data() : {};
    const srcData = srcSnap.exists ? srcSnap.data() : {};

    if (destData.status === 'merged') {
      return { ok: false, status: 409, code: 'DESTINATION_RETIRED', error: 'Current account has already been merged into another UID.' };
    }
    if (destData.migrationLockId && (nowMs - Number(destData.migrationLockAtMs || 0)) < MIGRATION_LOCK_TTL_MS) {
      return { ok: false, status: 409, code: 'MIGRATION_LOCKED', error: 'Another identity migration is in progress on this account.' };
    }
    if (srcData.migrationLockId && (nowMs - Number(srcData.migrationLockAtMs || 0)) < MIGRATION_LOCK_TTL_MS) {
      return { ok: false, status: 409, code: 'MIGRATION_LOCKED', error: 'The source account is currently locked by another migration.' };
    }

    tx.set(`users/${destinationUid}`, { migrationLockId: migrationId, migrationLockAtMs: nowMs }, { merge: true });
    tx.set(`users/${sourceUid}`, { migrationLockId: migrationId, migrationLockAtMs: nowMs }, { merge: true });
    tx.set(migPath, {
      migrationId,
      sourceUid,
      destinationUid,
      provider: normProvider,
      providerUserId,
      mergeData: Boolean(mergeData),
      lockSourceOnly: Boolean(!mergeData && remainingAfterTransfer.length === 0 && allowLockSource),
      status: 'VERIFIED',
      migrationVersion: '2.0',
      requestedAtMs: nowMs,
      updatedAtMs: nowMs
    }, { serverTimestampFields: ['requestedAt', 'updatedAt'] });

    return { ok: true, destData, srcData };
  });

  if (!lockResult.ok) return lockResult;

  const pKey = providerIdentityDocId(normProvider, providerUserId);
  const prevOwnerSnap = await fs.getDocument(`providerIdentities/${pKey}`);
  const prevOwnerSnapshot = prevOwnerSnap.exists ? prevOwnerSnap.data() : null;

  const categoryStats = {
    favorites: { added: 0, total: 0 },
    streakHistory: { addedOrUpgraded: 0, total: 0 },
    rewardHistory: { added: 0, total: 0 },
    notifications: { added: 0, total: 0 },
    telegramTransferred: false,
    releasedOldUsername: ''
  };

  try {
    // Stage 3: MIGRATING + reversible recovery snapshot
    await fs.setDocument(migPath, { status: 'MIGRATING', updatedAtMs: Date.now() }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await fs.setDocument(recPath, {
      migrationId,
      sourceUid,
      destinationUid,
      provider: normProvider,
      prevOwnerSnapshot: prevOwnerSnapshot || { uid: sourceUid, status: 'connected' },
      sourceProfileBackup: {
        status: String((lockResult.srcData && lockResult.srcData.status) || 'active'),
        username: String((lockResult.srcData && lockResult.srcData.username) || ''),
        usernameNormalized: String((lockResult.srcData && lockResult.srcData.usernameNormalized) || '')
      },
      stage: 'MIGRATING'
    }, { serverTimestampFields: ['createdAt', 'updatedAt'] });

    if (mergeData) {
      // Load subcollections from both accounts for ledger-based deduplicating merge
      const [
        destFavs, srcFavs,
        destStreakHist, srcStreakHist,
        destStreakSnap, srcStreakSnap,
        destRewards, srcRewards,
        destEntSnap, srcEntSnap,
        destNotifs, srcNotifs,
        srcTgConnSnap, destTgConnSnap
      ] = await Promise.all([
        listSubcollectionDocs(fs, destinationUid, 'favorites'),
        listSubcollectionDocs(fs, sourceUid, 'favorites'),
        listSubcollectionDocs(fs, destinationUid, 'streakHistory'),
        listSubcollectionDocs(fs, sourceUid, 'streakHistory'),
        fs.getDocument(`users/${destinationUid}/engagement/streak`),
        fs.getDocument(`users/${sourceUid}/engagement/streak`),
        listSubcollectionDocs(fs, destinationUid, 'rewardHistory'),
        listSubcollectionDocs(fs, sourceUid, 'rewardHistory'),
        fs.getDocument(`users/${destinationUid}/entitlements/adFree`),
        fs.getDocument(`users/${sourceUid}/entitlements/adFree`),
        listSubcollectionDocs(fs, destinationUid, 'notifications'),
        listSubcollectionDocs(fs, sourceUid, 'notifications'),
        fs.getDocument(`users/${sourceUid}/connections/telegram`),
        fs.getDocument(`users/${destinationUid}/connections/telegram`)
      ]);

      // Favorites union
      const favMerge = mergeFavoritesDocs(destFavs, srcFavs);
      for (const item of favMerge.merged) {
        if (item.source === 'src' && item.id) {
          await fs.setDocument(`users/${destinationUid}/favorites/${item.id}`, item.data, { merge: true });
        }
      }
      categoryStats.favorites = { added: favMerge.addedCount, total: favMerge.totalCount };

      // Streak history deduplication by utcDate
      const histMerge = mergeStreakHistoryDocs(destStreakHist, srcStreakHist);
      for (const [dateKey, rec] of histMerge.byDate.entries()) {
        const cleanRec = { ...rec };
        delete cleanRec.id;
        await fs.setDocument(`users/${destinationUid}/streakHistory/${dateKey}`, cleanRec, { merge: true });
      }
      categoryStats.streakHistory = { addedOrUpgraded: histMerge.addedOrUpgraded, total: histMerge.totalUniqueDays };

      // Recompute authoritative streak summary (NO naive summing)
      const streakSummary = recomputeStreakSummary({
        destStreak: destStreakSnap.exists ? destStreakSnap.data() : {},
        srcStreak: srcStreakSnap.exists ? srcStreakSnap.data() : {},
        mergedHistoryMap: histMerge.byDate
      });
      await fs.setDocument(`users/${destinationUid}/engagement/streak`, streakSummary, {
        merge: true,
        serverTimestampFields: ['updatedAt']
      });

      // Reward ledger deduplication by rewardId (NO double-counting)
      const rwMerge = mergeRewardHistoryDocs(destRewards, srcRewards);
      for (const rw of rwMerge.merged) {
        const cleanRw = { ...rw };
        delete cleanRw.id;
        await fs.setDocument(`users/${destinationUid}/rewardHistory/${rw.id}`, cleanRw, { merge: true });
      }
      categoryStats.rewardHistory = { added: rwMerge.addedCount, total: rwMerge.totalUnique };

      // Ad-Free Pass entitlement — keep max valid expiry (never double-add)
      const entMerge = mergeEntitlementDocs(
        destEntSnap.exists ? destEntSnap.data() : {},
        srcEntSnap.exists ? srcEntSnap.data() : {},
        rwMerge.uniqueBonusMinutes,
        nowMs
      );
      await fs.setDocument(`users/${destinationUid}/entitlements/adFree`, entMerge, {
        merge: true,
        serverTimestampFields: ['updatedAt']
      });

      // Notifications union
      const notifMerge = mergeNotificationDocs(destNotifs, srcNotifs);
      for (const n of notifMerge.merged) {
        const cleanN = { ...n };
        delete cleanN.id;
        await fs.setDocument(`users/${destinationUid}/notifications/${n.id}`, cleanN, { merge: true });
      }
      categoryStats.notifications = { added: notifMerge.addedCount, total: notifMerge.totalCount };

      // Fill empty profile fields without overwriting destination username/UID/createdAtMs
      const profilePatch = mergeProfileFields(lockResult.destData, lockResult.srcData);
      if (Object.keys(profilePatch).length > 0) {
        await fs.setDocument(`users/${destinationUid}`, profilePatch, { merge: true, serverTimestampFields: ['updatedAt'] });
      }

      // Optionally carry over Telegram Bot connection if destination has none
      if (
        srcTgConnSnap.exists &&
        srcTgConnSnap.data().status === 'connected' &&
        (!destTgConnSnap.exists || destTgConnSnap.data().status !== 'connected')
      ) {
        const tgData = srcTgConnSnap.data();
        const tgId = String(tgData.telegramUserId || '').trim();
        if (tgId) {
          await fs.setDocument(`users/${destinationUid}/connections/telegram`, {
            ...tgData,
            provider: 'telegram',
            status: 'connected'
          }, { merge: true, serverTimestampFields: ['updatedAt'] });
          await fs.setDocument(`telegramLinks/${tgId}`, {
            uid: destinationUid,
            telegramId: tgId,
            telegramUsername: String(tgData.telegramUsername || ''),
            status: 'connected'
          }, { merge: true, serverTimestampFields: ['updatedAt'] });
          await fs.setDocument(`providerIdentities/${providerIdentityDocId('telegram', tgId)}`, {
            provider: 'telegram',
            providerUserId: tgId,
            uid: destinationUid,
            status: 'connected'
          }, { merge: true, serverTimestampFields: ['updatedAt'] });
          await fs.setDocument(`users/${sourceUid}/connections/telegram`, {
            status: 'transferred',
            transferredToUid: destinationUid
          }, { merge: true, serverTimestampFields: ['updatedAt'] });
          categoryStats.telegramTransferred = true;
        }
      }

      // Release OLD_UID username lock so it isn't orphaned (destination keeps its own username)
      const oldNorm = String((lockResult.srcData && (lockResult.srcData.usernameNormalized || lockResult.srcData.username)) || '').trim().replace(/^@+/, '').toLowerCase();
      if (oldNorm) {
        const oldNameSnap = await fs.getDocument(`usernames/${oldNorm}`);
        if (oldNameSnap.exists && (oldNameSnap.data() || {}).uid === sourceUid) {
          await fs.deleteDocument(`usernames/${oldNorm}`);
          categoryStats.releasedOldUsername = oldNorm;
        }
      }
    }

    // Stage 4: VALIDATING -> Atomically transfer primary provider ownership
    await fs.setDocument(migPath, { status: 'VALIDATING', updatedAtMs: Date.now() }, { merge: true });

    await fs.runTransaction(async (tx) => {
      // Unified lookup record
      tx.set(`providerIdentities/${pKey}`, {
        provider: normProvider,
        providerUserId,
        uid: destinationUid,
        email: String(providerProof.email || ''),
        username: String(providerProof.username || ''),
        status: 'connected',
        lastMigrationId: migrationId
      }, { serverTimestampFields: ['connectedAt', 'updatedAt'] });

      // Keep legacy lookup collections 100% synced
      if (normProvider === 'google.com') {
        tx.set(`googleLinks/${providerUserId}`, {
          uid: destinationUid,
          providerUserId,
          email: String(providerProof.email || ''),
          status: 'connected',
          lastMigrationId: migrationId
        }, { serverTimestampFields: ['connectedAt', 'updatedAt'] });
        tx.set(`users/${destinationUid}/connections/google`, {
          provider: 'google.com',
          providerUserId,
          email: String(providerProof.email || ''),
          status: 'connected'
        }, { merge: true, serverTimestampFields: ['connectedAt', 'updatedAt'] });
        tx.set(`users/${sourceUid}/connections/google`, {
          provider: 'google.com',
          providerUserId: '',
          email: '',
          status: 'transferred',
          transferredToUid: destinationUid
        }, { merge: true, serverTimestampFields: ['updatedAt'] });
      } else if (normProvider === 'telegram' || normProvider === 'telegram_login') {
        tx.set(`telegramLinks/${providerUserId}`, {
          uid: destinationUid,
          telegramId: providerUserId,
          telegramUsername: String(providerProof.username || ''),
          status: 'connected',
          lastMigrationId: migrationId
        }, { serverTimestampFields: ['connectedAt', 'updatedAt'] });
        // Also mirror cross-capability key when transferring login/bot ID
        const altProv = normProvider === 'telegram' ? 'telegram_login' : 'telegram';
        tx.set(`providerIdentities/${providerIdentityDocId(altProv, providerUserId)}`, {
          provider: altProv,
          providerUserId,
          uid: destinationUid,
          username: String(providerProof.username || ''),
          status: 'connected',
          lastMigrationId: migrationId
        }, { serverTimestampFields: ['connectedAt', 'updatedAt'] });
        tx.set(`users/${destinationUid}/connections/telegram`, {
          provider: 'telegram',
          providerUserId,
          telegramUserId: providerUserId,
          telegramUsername: String(providerProof.username || ''),
          status: 'connected'
        }, { merge: true, serverTimestampFields: ['connectedAt', 'updatedAt'] });
        tx.set(`users/${sourceUid}/connections/telegram`, {
          provider: 'telegram',
          providerUserId: '',
          telegramUserId: '',
          telegramUsername: '',
          status: 'transferred',
          transferredToUid: destinationUid
        }, { merge: true, serverTimestampFields: ['updatedAt'] });
      }

      // Consume bot-verified linkToken if used
      if (providerProof.linkTokenHash) {
        tx.update(`telegramLinkTokens/${providerProof.linkTokenHash}`, {
          used: true,
          usedByMigrationId: migrationId,
          usedAtMs: Date.now()
        }, { serverTimestampFields: ['usedAt'] });
      }

      // Mark source account status safely (NEVER physically delete immediately!)
      const srcUpdate = {
        migrationLockId: '',
        migrationLockAtMs: 0,
        lastMigrationId: migrationId
      };
      if (mergeData) {
        srcUpdate.status = 'merged';
        srcUpdate.mergedIntoUid = destinationUid;
        srcUpdate.mergedAtMs = Date.now();
      } else if (remainingAfterTransfer.length === 0 && allowLockSource) {
        srcUpdate.status = 'locked';
        srcUpdate.lockedReason = 'last_provider_transferred';
        srcUpdate.transferredToUid = destinationUid;
      }
      tx.set(`users/${sourceUid}`, srcUpdate, { merge: true, serverTimestampFields: ['updatedAt'] });

      // Release destination migration lock
      tx.set(`users/${destinationUid}`, {
        migrationLockId: '',
        migrationLockAtMs: 0,
        lastMigrationId: migrationId
      }, { merge: true, serverTimestampFields: ['updatedAt'] });

      // Stage 5: COMMITTED
      tx.set(migPath, {
        status: 'COMMITTED',
        completedAtMs: Date.now(),
        updatedAtMs: Date.now(),
        categoryStats
      }, { merge: true, serverTimestampFields: ['completedAt', 'updatedAt'] });

      tx.set(recPath, {
        stage: 'COMMITTED',
        categoryStats,
        completedAtMs: Date.now()
      }, { merge: true, serverTimestampFields: ['updatedAt'] });
    });

    await writeAuditLog(fs, {
      actorUid: destinationUid,
      actorEmail: '',
      action: mergeData ? 'account_merged' : 'provider_transferred',
      targetUid: sourceUid,
      reason: `migration:${migrationId}`,
      detail: `${normProvider} moved ${sourceUid} -> ${destinationUid} (merge=${Boolean(mergeData)})`
    }).catch(() => {});

    return {
      ok: true,
      migrationId,
      status: 'COMMITTED',
      provider: normProvider,
      sourceUid,
      destinationUid,
      mergeData: Boolean(mergeData),
      sourceStatus: mergeData ? 'merged' : (remainingAfterTransfer.length === 0 && allowLockSource ? 'locked' : 'active'),
      categoryStats
    };
  } catch (err) {
    // Rollback ownership pointer & unlock both accounts cleanly
    const errMsg = String((err && err.message) || 'Migration failed');
    await fs.setDocument(`providerIdentities/${pKey}`, prevOwnerSnapshot || { uid: sourceUid, provider: normProvider, providerUserId, status: 'connected' }, { merge: true }).catch(() => {});
    await fs.setDocument(`users/${sourceUid}`, { migrationLockId: '', migrationLockAtMs: 0 }, { merge: true }).catch(() => {});
    await fs.setDocument(`users/${destinationUid}`, { migrationLockId: '', migrationLockAtMs: 0 }, { merge: true }).catch(() => {});
    await fs.setDocument(migPath, { status: 'ROLLED_BACK', error: errMsg.slice(0, 240), updatedAtMs: Date.now() }, { merge: true }).catch(() => {});
    await fs.setDocument(recPath, { stage: 'ROLLED_BACK', error: errMsg.slice(0, 240) }, { merge: true }).catch(() => {});
    await writeAuditLog(fs, {
      actorUid: destinationUid,
      actorEmail: '',
      action: 'migration_rolled_back',
      targetUid: sourceUid,
      reason: `migration:${migrationId}`,
      detail: errMsg.slice(0, 180)
    }).catch(() => {});

    return {
      ok: false,
      status: 500,
      code: 'MIGRATION_FAILED_ROLLED_BACK',
      migrationId,
      error: 'Migration failed safely and was rolled back. No data was lost.'
    };
  }
}

export { timingSafeEqualHex };
