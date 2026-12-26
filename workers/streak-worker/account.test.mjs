import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  normalizeUsername,
  validateUsernameInput,
  evaluateUnlinkSafety,
  isRecentAuth,
  sha256Hex,
  resolvePermanentUidForTelegram,
  completeTelegramLinkFromBot,
  handleAccountRoute,
  USERNAME_COOLDOWN_MS,
  TELEGRAM_LINK_TOKEN_TTL_MS
} from './src/accountRoutes.js';

function createMemoryFirestore(initial = {}) {
  const store = new Map();
  for (const [k, v] of Object.entries(initial)) {
    store.set(k, structuredClone(v));
  }
  const makeSnap = (path) => ({
    exists: store.has(path),
    data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined)
  });
  return {
    configured: true,
    store,
    async getDocument(path) {
      return makeSnap(path);
    },
    async setDocument(path, data, opts = {}) {
      if (opts.merge && store.has(path)) {
        store.set(path, { ...store.get(path), ...structuredClone(data) });
      } else {
        store.set(path, structuredClone(data));
      }
    },
    async updateDocument(path, data) {
      const prev = store.get(path) || {};
      store.set(path, { ...prev, ...structuredClone(data) });
    },
    async deleteDocument(path) {
      store.delete(path);
    },
    async runTransaction(fn) {
      const writes = [];
      const tx = {
        async get(path) {
          return makeSnap(path);
        },
        set(path, data, opts = {}) {
          writes.push({ op: 'set', path, data: structuredClone(data), merge: Boolean(opts.merge) });
        },
        update(path, data) {
          writes.push({ op: 'update', path, data: structuredClone(data) });
        },
        delete(path) {
          writes.push({ op: 'delete', path });
        }
      };
      const result = await fn(tx);
      for (const w of writes) {
        if (w.op === 'delete') {
          store.delete(w.path);
        } else if (w.op === 'update' || (w.op === 'set' && w.merge && store.has(w.path))) {
          store.set(w.path, { ...(store.get(w.path) || {}), ...w.data });
        } else {
          store.set(w.path, w.data);
        }
      }
      return result;
    }
  };
}

function jsonResponse(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers }
  });
}

function signTelegramLoginWidget(payload, botToken) {
  const keys = ['id', 'first_name', 'last_name', 'username', 'photo_url', 'auth_date'];
  const entries = keys
    .filter((k) => payload[k] !== undefined && payload[k] !== null && String(payload[k]) !== '')
    .map((k) => [k, String(payload[k])])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const checkStr = entries.map(([k, v]) => `${k}=${v}`).join('\n');
  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  const hash = crypto.createHmac('sha256', secretKey).update(checkStr).digest('hex');
  return { ...payload, hash };
}

test('username validation enforces 3-24 chars, safe charset, case-insensitive normalization, and reserved names', () => {
  assert.equal(normalizeUsername('  @ADMx_User01 '), 'admx_user01');
  assert.equal(validateUsernameInput('ab').ok, false);
  assert.equal(validateUsernameInput('a'.repeat(25)).ok, false);
  assert.equal(validateUsernameInput('bad-name!').ok, false);
  assert.equal(validateUsernameInput('Admin').ok, false);
  assert.equal(validateUsernameInput('admxtv').ok, false);
  assert.equal(validateUsernameInput('@Valid_User99').ok, true);
});

test('evaluateUnlinkSafety blocks disconnecting the last remaining login method', () => {
  const blocked = evaluateUnlinkSafety({ targetProvider: 'google.com', activeProviders: ['google.com'] });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.code, 'LAST_LOGIN_METHOD');

  const allowed = evaluateUnlinkSafety({ targetProvider: 'google.com', activeProviders: ['google.com', 'telegram'] });
  assert.equal(allowed.allowed, true);
  assert.deepEqual(allowed.remaining, ['telegram']);
});

test('resolvePermanentUidForTelegram returns existing linked permanent UID instead of creating duplicate tg_ user', async () => {
  const fs = createMemoryFirestore({
    'telegramLinks/123456789': {
      uid: 'uid_permanent_alpha',
      telegramId: '123456789',
      status: 'connected'
    }
  });
  const resolved = await resolvePermanentUidForTelegram(fs, {
    uid: 'tg_123456789',
    telegramId: '123456789',
    username: 'alpha'
  });
  assert.equal(resolved, 'uid_permanent_alpha');

  // Brand-new Telegram user gets tg_<id> claimed atomically
  const freshUid = await resolvePermanentUidForTelegram(fs, {
    uid: 'tg_987654321',
    telegramId: '987654321',
    username: 'freshuser'
  });
  assert.equal(freshUid, 'tg_987654321');
  assert.equal(fs.store.get('telegramLinks/987654321').uid, 'tg_987654321');
});

test('POST /api/account/username reserves case-insensitively, rejects duplicates, and enforces 30-day cooldown', async () => {
  const fs = createMemoryFirestore();
  const nowSec = Math.floor(Date.now() / 1000);
  const call = (method, route, body, uid) =>
    handleAccountRoute({
      route,
      request: new Request(`https://ipxtv.xup.workers.dev${route}`, { method }),
      urlObj: new URL(`https://ipxtv.xup.workers.dev${route}`),
      body,
      decoded: { uid, email: `${uid}@example.com`, email_verified: true, auth_time: nowSec, firebase: { sign_in_provider: 'password', identities: { email: [`${uid}@example.com`] } } },
      uid,
      env: {},
      fs,
      corsHeaders: {},
      jsonResponse,
      writeAuditLog: async () => {}
    });

  // User A claims "AlphaTV"
  const r1 = await call('POST', '/api/account/username', { username: 'AlphaTV' }, 'uid_a');
  assert.equal(r1.status, 200);
  assert.equal((await r1.json()).username, 'AlphaTV');

  // User B tries "alphatv" (case-insensitive collision) -> 409
  const r2 = await call('POST', '/api/account/username', { username: 'alphatv' }, 'uid_b');
  assert.equal(r2.status, 409);
  assert.equal((await r2.json()).code, 'USERNAME_TAKEN');

  // User A tries changing immediately -> 429 cooldown
  const r3 = await call('POST', '/api/account/username', { username: 'AlphaTV2' }, 'uid_a');
  assert.equal(r3.status, 429);
  assert.equal((await r3.json()).code, 'USERNAME_COOLDOWN');

  // Advance past 30-day cooldown -> succeeds and releases old username
  const docA = fs.store.get('users/uid_a');
  fs.store.set('users/uid_a', { ...docA, usernameChangedAtMs: Date.now() - USERNAME_COOLDOWN_MS - 5000 });
  const r4 = await call('POST', '/api/account/username', { username: 'AlphaTV2' }, 'uid_a');
  assert.equal(r4.status, 200);
  assert.equal(fs.store.has('usernames/alphatv'), false);
  assert.equal(fs.store.get('usernames/alphatv2').uid, 'uid_a');
});

test('Telegram linking token is hashed, single-use, expiring, rejects duplicates, and blocks forged telegramId on /verify', async () => {
  const botToken = '123456:TEST_BOT_TOKEN_FOR_HMAC_ONLY';
  const fs = createMemoryFirestore({
    'telegramLinks/777777': {
      uid: 'uid_other',
      telegramId: '777777',
      status: 'connected'
    }
  });
  const nowSec = Math.floor(Date.now() / 1000);
  const decodedVerified = {
    uid: 'uid_user1',
    email: 'user1@example.com',
    email_verified: true,
    auth_time: nowSec,
    firebase: { sign_in_provider: 'password', identities: { email: ['user1@example.com'] } }
  };

  // Unverified email user blocked from generating link token (Rule #2)
  const unverifiedRes = await handleAccountRoute({
    route: '/api/account/telegram/link',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/link', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/link'),
    body: {},
    decoded: { ...decodedVerified, email_verified: false },
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_USERNAME: 'ADMxTVBot', TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(unverifiedRes.status, 403);
  assert.equal((await unverifiedRes.json()).code, 'EMAIL_NOT_VERIFIED');

  // Stale auth_time blocked (Rule #2)
  const staleRes = await handleAccountRoute({
    route: '/api/account/telegram/link',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/link', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/link'),
    body: {},
    decoded: { ...decodedVerified, auth_time: nowSec - 3600 },
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_USERNAME: 'ADMxTVBot', TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(staleRes.status, 403);
  assert.equal((await staleRes.json()).code, 'REAUTH_REQUIRED');

  // Issue valid single-use hashed token
  const issueRes = await handleAccountRoute({
    route: '/api/account/telegram/link',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/link', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/link'),
    body: {},
    decoded: decodedVerified,
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_USERNAME: 'ADMxTVBot', TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(issueRes.status, 200);
  const issued = await issueRes.json();
  const expectedHash = await sha256Hex(issued.token);
  assert.ok(fs.store.has(`telegramLinkTokens/${expectedHash}`), 'Token must be stored hashed (SHA-256), never plaintext');
  assert.equal(fs.store.has(`telegramLinkTokens/${issued.token}`), false);

  // Forged raw telegramId on /verify must be rejected
  const forgedRes = await handleAccountRoute({
    route: '/api/account/telegram/verify',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/verify', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/verify'),
    body: { token: issued.token, telegramId: '555555' },
    decoded: decodedVerified,
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(forgedRes.status, 400);
  assert.equal((await forgedRes.json()).code, 'TELEGRAM_SIGNATURE_REQUIRED');

  // Duplicate Telegram ID already linked to another UID -> 409
  const dupRes = await completeTelegramLinkFromBot(fs, {
    rawToken: issued.token,
    telegramUser: { id: '777777', username: 'taken' }
  });
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.code, 'TELEGRAM_ALREADY_LINKED');

  // Valid HMAC-signed Telegram Login Widget payload succeeds once
  const signedWidget = signTelegramLoginWidget({ id: 555555, first_name: 'Rina', username: 'rina_tv', auth_date: nowSec }, botToken);
  const okVerify = await handleAccountRoute({
    route: '/api/account/telegram/verify',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/verify', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/verify'),
    body: { token: issued.token, widgetData: signedWidget },
    decoded: decodedVerified,
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(okVerify.status, 200);
  assert.equal(fs.store.get('telegramLinks/555555').uid, 'uid_user1');
  assert.equal(fs.store.get('users/uid_user1/connections/telegram').status, 'connected');

  // Replay of same single-use token -> 409 TOKEN_USED
  const replayRes = await completeTelegramLinkFromBot(fs, {
    rawToken: issued.token,
    telegramUser: { id: '555555', username: 'rina_tv' }
  });
  assert.equal(replayRes.ok, false);
  assert.equal(replayRes.code, 'TOKEN_USED');

  // Expired token check
  const expiredRaw = 'a'.repeat(48);
  const expiredHash = await sha256Hex(expiredRaw);
  fs.store.set(`telegramLinkTokens/${expiredHash}`, {
    uid: 'uid_user1',
    used: false,
    expiresAtMs: Date.now() - TELEGRAM_LINK_TOKEN_TTL_MS
  });
  const expRes = await completeTelegramLinkFromBot(fs, {
    rawToken: expiredRaw,
    telegramUser: { id: '444444', username: 'late' }
  });
  assert.equal(expRes.ok, false);
  assert.equal(expRes.code, 'TOKEN_EXPIRED');
});

test('Google link blocks duplicate Google Sub across different UIDs and blocks unlinking last method', async () => {
  const fs = createMemoryFirestore({
    'googleLinks/gsub_shared': { uid: 'uid_existing', providerUserId: 'gsub_shared', status: 'connected' }
  });
  const nowSec = Math.floor(Date.now() / 1000);
  assert.equal(isRecentAuth({ auth_time: nowSec }, nowSec), true);
  assert.equal(isRecentAuth({ auth_time: nowSec - 1200 }, nowSec), false);

  const dupGoogleRes = await handleAccountRoute({
    route: '/api/account/google/link',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/google/link', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/google/link'),
    body: {},
    decoded: {
      uid: 'uid_attacker',
      email: 'victim@gmail.com',
      email_verified: true,
      auth_time: nowSec,
      firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['gsub_shared'] } }
    },
    uid: 'uid_attacker',
    env: {},
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(dupGoogleRes.status, 409);
  assert.equal((await dupGoogleRes.json()).code, 'GOOGLE_ALREADY_LINKED');

  // Unlink last login method (Google-only user) -> 409 LAST_LOGIN_METHOD
  const lastUnlinkRes = await handleAccountRoute({
    route: '/api/account/google',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/google', { method: 'DELETE' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/google'),
    body: {},
    decoded: {
      uid: 'uid_existing',
      email: 'victim@gmail.com',
      email_verified: true,
      auth_time: nowSec,
      firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['gsub_shared'] } }
    },
    uid: 'uid_existing',
    env: {},
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(lastUnlinkRes.status, 409);
  assert.equal((await lastUnlinkRes.json()).code, 'LAST_LOGIN_METHOD');
});
