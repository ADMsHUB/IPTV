const FIREBASE_CUSTOM_TOKEN_AUD =
  'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';
const MAX_AUTH_AGE_SEC = 86400; // 24 hours replay guard
const MAX_FUTURE_SKEW_SEC = 300; // 5 minutes clock skew

let cachedBotUsername = { tokenHash: '', username: '', expiresAtMs: 0 };

function uint8ArrayToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function encodeJsonBase64Url(obj) {
  return uint8ArrayToBase64Url(new TextEncoder().encode(JSON.stringify(obj)));
}

function pemToArrayBuffer(pem) {
  const cleaned = String(pem || '')
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function timingSafeEqualHex(a, b) {
  const sa = String(a || '').toLowerCase();
  const sb = String(b || '').toLowerCase();
  if (!sa || sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

async function sha256Bytes(input) {
  const data = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const buf = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(buf);
}

async function hmacSha256Bytes(keyBytes, messageStr) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(messageStr));
  return new Uint8Array(sig);
}

function sanitizeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.href.slice(0, 300) : '';
  } catch (_) {
    return '';
  }
}

function isFreshAuthDate(authDateRaw, nowSec) {
  const authDate = Number(authDateRaw);
  if (!Number.isInteger(authDate) || authDate <= 0) return false;
  if (authDate > nowSec + MAX_FUTURE_SKEW_SEC) return false;
  if (nowSec - authDate > MAX_AUTH_AGE_SEC) return false;
  return true;
}

function parseServiceAccount(raw) {
  if (!raw) return null;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (
      !parsed ||
      typeof parsed.client_email !== 'string' ||
      !parsed.client_email.includes('@') ||
      typeof parsed.private_key !== 'string' ||
      !parsed.private_key.includes('PRIVATE KEY')
    ) {
      return null;
    }
    return {
      projectId: String(parsed.project_id || ''),
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    };
  } catch (_) {
    return null;
  }
}

/**
 * Verifies a Telegram Login Widget callback payload using HMAC-SHA256.
 * Secret key = SHA256(botToken).
 */
export async function verifyTelegramLoginWidget(payload, botToken, nowSec = Math.floor(Date.now() / 1000)) {
  const token = String(botToken || '').trim();
  if (!token || !payload || typeof payload !== 'object') {
    return { ok: false, error: 'Missing Telegram login payload or bot token.' };
  }

  const receivedHash = String(payload.hash || '').trim();
  if (!/^[a-fA-F0-9]{64}$/.test(receivedHash)) {
    return { ok: false, error: 'Invalid Telegram signature format.' };
  }
  if (!isFreshAuthDate(payload.auth_date, nowSec)) {
    return { ok: false, error: 'Telegram login expired. Please try again.' };
  }

  const tgId = String(payload.id || '').trim();
  if (!/^[0-9]{1,20}$/.test(tgId)) {
    return { ok: false, error: 'Invalid Telegram user ID.' };
  }

  // Build sorted data-check-string excluding hash (keep only scalar widget fields)
  const allowedKeys = ['id', 'first_name', 'last_name', 'username', 'photo_url', 'auth_date'];
  const entries = [];
  for (const k of allowedKeys) {
    if (payload[k] !== undefined && payload[k] !== null && String(payload[k]) !== '') {
      entries.push([k, String(payload[k])]);
    }
  }
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');

  const secretKey = await sha256Bytes(token);
  const computedHex = bytesToHex(await hmacSha256Bytes(secretKey, dataCheckString));
  if (!timingSafeEqualHex(computedHex, receivedHash)) {
    return { ok: false, error: 'Telegram signature verification failed.' };
  }

  return {
    ok: true,
    user: {
      uid: `tg_${tgId}`,
      telegramId: tgId,
      firstName: String(payload.first_name || '').slice(0, 64),
      lastName: String(payload.last_name || '').slice(0, 64),
      username: String(payload.username || '').replace(/^@/, '').slice(0, 64),
      photoUrl: sanitizeUrl(payload.photo_url),
      authDate: Number(payload.auth_date),
    },
  };
}

/**
 * Verifies Telegram Mini App window.Telegram.WebApp.initData using HMAC-SHA256.
 * Secret key = HMAC-SHA256("WebAppData", botToken).
 */
export async function verifyTelegramWebAppInitData(initDataRaw, botToken, nowSec = Math.floor(Date.now() / 1000)) {
  const token = String(botToken || '').trim();
  const raw = String(initDataRaw || '').trim();
  if (!token || !raw || raw.length > 8192) {
    return { ok: false, error: 'Missing Telegram Mini App initData or bot token.' };
  }

  const params = new URLSearchParams(raw);
  const receivedHash = String(params.get('hash') || '').trim();
  if (!/^[a-fA-F0-9]{64}$/.test(receivedHash)) {
    return { ok: false, error: 'Invalid Mini App signature format.' };
  }
  if (!isFreshAuthDate(params.get('auth_date'), nowSec)) {
    return { ok: false, error: 'Telegram Mini App session expired. Please reopen the app.' };
  }

  const entries = [];
  for (const [k, v] of params.entries()) {
    if (k === 'hash') continue;
    entries.push([k, v]);
  }
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');

  const webAppKey = await hmacSha256Bytes(new TextEncoder().encode('WebAppData'), token);
  const computedHex = bytesToHex(await hmacSha256Bytes(webAppKey, dataCheckString));
  if (!timingSafeEqualHex(computedHex, receivedHash)) {
    return { ok: false, error: 'Telegram Mini App signature verification failed.' };
  }

  let parsedUser = null;
  try {
    parsedUser = JSON.parse(params.get('user') || '{}');
  } catch (_) {
    return { ok: false, error: 'Malformed Telegram user data.' };
  }
  const tgId = String((parsedUser && parsedUser.id) || '').trim();
  if (!/^[0-9]{1,20}$/.test(tgId)) {
    return { ok: false, error: 'Invalid Telegram user ID.' };
  }

  return {
    ok: true,
    user: {
      uid: `tg_${tgId}`,
      telegramId: tgId,
      firstName: String(parsedUser.first_name || '').slice(0, 64),
      lastName: String(parsedUser.last_name || '').slice(0, 64),
      username: String(parsedUser.username || '').replace(/^@/, '').slice(0, 64),
      photoUrl: sanitizeUrl(parsedUser.photo_url),
      authDate: Number(params.get('auth_date')),
    },
  };
}

/**
 * Mints a real Firebase Auth Custom Token signed with RS256 using FIREBASE_SERVICE_ACCOUNT.
 * Never grants email_verified/admin privileges; only non-privileged telegram identity claims.
 */
export async function mintFirebaseCustomToken(
  serviceAccountRaw,
  { uid, claims = {}, nowSec = Math.floor(Date.now() / 1000) }
) {
  const sa = parseServiceAccount(serviceAccountRaw);
  if (!sa) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured.');
  }
  const cleanUid = String(uid || '').trim();
  if (!/^[a-zA-Z0-9_\-:]{1,128}$/.test(cleanUid)) {
    throw new Error('Invalid custom token UID.');
  }

  // Strip any reserved JWT/admin claims defensively
  const safeClaims = {};
  for (const [k, v] of Object.entries(claims || {})) {
    if (['admin', 'email', 'email_verified', 'iss', 'sub', 'aud', 'iat', 'exp', 'uid'].includes(k)) {
      continue;
    }
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      safeClaims[k] = typeof v === 'string' ? v.slice(0, 80) : v;
    }
  }

  const headerB64 = encodeJsonBase64Url({ alg: 'RS256', typ: 'JWT' });
  const payloadB64 = encodeJsonBase64Url({
    iss: sa.clientEmail,
    sub: sa.clientEmail,
    aud: FIREBASE_CUSTOM_TOKEN_AUD,
    iat: nowSec,
    exp: nowSec + 3600,
    uid: cleanUid,
    claims: safeClaims,
  });
  const unsigned = `${headerB64}.${payloadB64}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    cryptoKey,
    new TextEncoder().encode(unsigned)
  );
  return `${unsigned}.${uint8ArrayToBase64Url(new Uint8Array(sigBuf))}`;
}

/**
 * Resolves the public Telegram bot username (env override or cached Bot API getMe call).
 * Never exposes TELEGRAM_BOT_TOKEN.
 */
export async function resolveTelegramBotUsername(env) {
  const fromEnv = String((env && env.TELEGRAM_BOT_USERNAME) || '').trim().replace(/^@/, '');
  if (/^[A-Za-z0-9_]{3,64}$/.test(fromEnv)) {
    return fromEnv;
  }
  const token = String((env && env.TELEGRAM_BOT_TOKEN) || '').trim();
  if (!token) return '';

  const tokenHash = bytesToHex(await sha256Bytes(token)).slice(0, 16);
  const nowMs = Date.now();
  if (cachedBotUsername.tokenHash === tokenHash && cachedBotUsername.username && nowMs < cachedBotUsername.expiresAtMs) {
    return cachedBotUsername.username;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, { signal: controller.signal });
    const json = await res.json().catch(() => ({}));
    const uname = json && json.ok && json.result && typeof json.result.username === 'string'
      ? json.result.username.trim().replace(/^@/, '')
      : '';
    if (/^[A-Za-z0-9_]{3,64}$/.test(uname)) {
      cachedBotUsername = { tokenHash, username: uname, expiresAtMs: nowMs + 6 * 3600 * 1000 };
      return uname;
    }
    return '';
  } catch (_) {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

// --- Telegram OpenID Connect (OAuth 2.0 + PKCE + RS256 ID Token) ---
export const TELEGRAM_OIDC_ISSUER = 'https://oauth.telegram.org';
export const TELEGRAM_OIDC_AUTH_URL = 'https://oauth.telegram.org/auth';
export const TELEGRAM_OIDC_TOKEN_URL = 'https://oauth.telegram.org/token';
export const TELEGRAM_OIDC_JWKS_URL = 'https://oauth.telegram.org/.well-known/jwks.json';

export const DEFAULT_ALLOWED_OIDC_REDIRECT_URIS = [
  'https://axtv.xup.workers.dev/auth.html',
  'https://axtv.pages.dev/auth.html',
  'https://ipstv.xup.workers.dev/',
];

let tgJwkCache = { keysByKid: new Map(), expiresAtMs: 0 };

function b64UrlToUint8Array(input) {
  const str = String(input || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const binary = atob(str + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtJson(seg) {
  return JSON.parse(new TextDecoder().decode(b64UrlToUint8Array(seg)));
}

export function getAllowedOidcRedirectUris(env) {
  const raw = String((env && env.TELEGRAM_OIDC_REDIRECT_URIS) || '').trim();
  if (!raw) return DEFAULT_ALLOWED_OIDC_REDIRECT_URIS;
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return list.length > 0 ? list : DEFAULT_ALLOWED_OIDC_REDIRECT_URIS;
}

export function isAllowedTelegramRedirectUri(uri, env) {
  const candidate = String(uri || '').trim();
  if (!candidate) return false;
  return getAllowedOidcRedirectUris(env).includes(candidate);
}

async function fetchTelegramJwks(forceRefresh = false) {
  const nowMs = Date.now();
  if (!forceRefresh && tgJwkCache.keysByKid.size > 0 && nowMs < tgJwkCache.expiresAtMs) {
    return tgJwkCache.keysByKid;
  }
  const res = await fetch(TELEGRAM_OIDC_JWKS_URL, {
    cf: { cacheTtl: 300, cacheEverything: true },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Telegram JWKS (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (!data || !Array.isArray(data.keys)) {
    throw new Error('Malformed Telegram JWKS response');
  }
  const map = new Map();
  for (const jwk of data.keys) {
    if (jwk && jwk.kid && jwk.kty === 'RSA') {
      map.set(jwk.kid, jwk);
    }
  }
  tgJwkCache = { keysByKid: map, expiresAtMs: nowMs + 3600 * 1000 };
  return map;
}

function normalizeOidcUser(payload) {
  const tgId = String(payload.id || payload.sub || '').trim().replace(/[^0-9a-zA-Z_-]/g, '');
  if (!tgId) return null;
  const fullName = String(payload.name || '').trim();
  const nameParts = fullName ? fullName.split(/\s+/) : [];
  return {
    uid: `tg_${tgId.slice(0, 64)}`,
    telegramId: tgId.slice(0, 64),
    firstName: String(payload.given_name || nameParts[0] || '').slice(0, 64),
    lastName: String(payload.family_name || nameParts.slice(1).join(' ') || '').slice(0, 64),
    username: String(payload.preferred_username || '').replace(/^@/, '').slice(0, 64),
    photoUrl: sanitizeUrl(payload.picture),
    authDate: Number(payload.iat || Math.floor(Date.now() / 1000)),
  };
}

/**
 * Verifies a Telegram OIDC RS256 ID token against oauth.telegram.org/.well-known/jwks.json.
 */
export async function verifyTelegramOidcIdToken(
  idToken,
  expectedClientId,
  { jwksOverride = null, nowSec = Math.floor(Date.now() / 1000) } = {}
) {
  const token = String(idToken || '').trim();
  const clientId = String(expectedClientId || '').trim();
  if (!token || !clientId || token.length > 8192) {
    return { ok: false, error: 'Missing Telegram ID token or Client ID.' };
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, error: 'Malformed Telegram ID token.' };
  }

  let header;
  let payload;
  try {
    header = decodeJwtJson(parts[0]);
    payload = decodeJwtJson(parts[1]);
  } catch (_) {
    return { ok: false, error: 'Invalid Telegram ID token encoding.' };
  }

  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return { ok: false, error: 'Unsupported Telegram ID token algorithm.' };
  }
  if (!payload || payload.iss !== TELEGRAM_OIDC_ISSUER) {
    return { ok: false, error: 'Invalid Telegram ID token issuer.' };
  }
  const audMatch = Array.isArray(payload.aud)
    ? payload.aud.map(String).includes(clientId)
    : String(payload.aud || '') === clientId;
  if (!audMatch) {
    return { ok: false, error: 'Telegram ID token audience mismatch.' };
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 5) {
    return { ok: false, error: 'Telegram ID token expired.' };
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + MAX_FUTURE_SKEW_SEC) {
    return { ok: false, error: 'Invalid Telegram ID token issued-at time.' };
  }

  try {
    let jwk = null;
    if (jwksOverride && Array.isArray(jwksOverride.keys)) {
      jwk = jwksOverride.keys.find((k) => k && k.kid === header.kid && k.kty === 'RSA') || null;
    } else {
      let keys = await fetchTelegramJwks(false);
      jwk = keys.get(header.kid) || null;
      if (!jwk) {
        keys = await fetchTelegramJwks(true);
        jwk = keys.get(header.kid) || null;
      }
    }
    if (!jwk) {
      return { ok: false, error: 'Telegram signing key not found.' };
    }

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
      b64UrlToUint8Array(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
    if (!valid) {
      return { ok: false, error: 'Telegram ID token signature verification failed.' };
    }
  } catch (_) {
    return { ok: false, error: 'Telegram ID token verification error.' };
  }

  const user = normalizeOidcUser(payload);
  if (!user) {
    return { ok: false, error: 'Telegram ID token missing user identifier.' };
  }
  return { ok: true, user };
}

/**
 * Exchanges a Telegram OIDC authorization code (+ PKCE code_verifier) using HTTP Basic Auth
 * and cryptographically verifies the returned RS256 ID token.
 */
export async function exchangeTelegramOidcCode({
  code,
  codeVerifier,
  redirectUri,
  clientId,
  clientSecret,
  env,
}) {
  const cleanCode = String(code || '').trim();
  const cleanVerifier = String(codeVerifier || '').trim();
  const cleanRedirect = String(redirectUri || '').trim();
  const cleanClientId = String(clientId || '').trim();
  const cleanSecret = String(clientSecret || '').trim();

  if (!cleanCode || cleanCode.length > 1024) {
    return { ok: false, error: 'Missing or invalid authorization code.' };
  }
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(cleanVerifier)) {
    return { ok: false, error: 'Invalid PKCE code_verifier.' };
  }
  if (!isAllowedTelegramRedirectUri(cleanRedirect, env)) {
    return { ok: false, error: 'Redirect URI is not in the allowed list.' };
  }
  if (!cleanClientId || !cleanSecret) {
    return { ok: false, error: 'Telegram OIDC credentials are not configured on ipxtv Worker.' };
  }

  const basicAuth = btoa(`${cleanClientId}:${cleanSecret}`);
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code: cleanCode,
    redirect_uri: cleanRedirect,
    client_id: cleanClientId,
    code_verifier: cleanVerifier,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(TELEGRAM_OIDC_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${basicAuth}`,
      },
      body: body.toString(),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json || typeof json.id_token !== 'string') {
      return { ok: false, error: 'Telegram token exchange failed.' };
    }
    return verifyTelegramOidcIdToken(json.id_token, cleanClientId);
  } catch (_) {
    return { ok: false, error: 'Could not reach Telegram OIDC token server.' };
  } finally {
    clearTimeout(timer);
  }
}

