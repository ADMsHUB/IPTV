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
  FIRST_CUSTOM_USERNAME_WAIT_MS,
  CUSTOM_USERNAME_COOLDOWN_MS,
  TELEGRAM_LINK_TOKEN_TTL_MS
} from './src/accountRoutes.js';
import {
  INITIAL_RANDOM_USERNAME_LEN,
  generateRandomUsername8,
  formatCooldownParts,
  evaluateUsernameEligibility,
  providerIdentityDocId,
  mergeFavoritesDocs,
  mergeStreakHistoryDocs,
  recomputeStreakSummary,
  mergeRewardHistoryDocs,
  mergeEntitlementDocs,
  mergeProfileFields,
  executeUniversalMigration
} from './src/migrationEngine.js';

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
    async runQuery({ parentPath = '', structuredQuery = {} }) {
      const colId = structuredQuery.from && structuredQuery.from[0] && structuredQuery.from[0].collectionId;
      if (!colId) return [];
      const prefix = parentPath ? `${parentPath}/${colId}/` : `${colId}/`;
      const results = [];
      for (const [k, v] of store.entries()) {
        if (!k.startsWith(prefix)) continue;
        const rest = k.slice(prefix.length);
        if (rest.includes('/')) continue;
        results.push({ id: rest, data: () => structuredClone(v) });
      }
      return results;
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

test('generateRandomUsername8 creates 8-char alphanumeric strings with letter and digit', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const u = generateRandomUsername8();
    assert.equal(u.length, INITIAL_RANDOM_USERNAME_LEN);
    assert.match(u, /^[A-Za-z0-9]{8}$/);
    assert.match(u, /[A-Za-z]/);
    assert.match(u, /[0-9]/);
    seen.add(u);
  }
  assert.ok(seen.size >= 38, 'Random usernames should have high entropy');
});

test('username timing constants and eligibility enforce 72h initial wait and exact 99d:9h:9m:9s custom cooldown', () => {
  assert.equal(FIRST_CUSTOM_USERNAME_WAIT_MS, 72 * 60 * 60 * 1000);
  assert.equal(CUSTOM_USERNAME_COOLDOWN_MS, (((99 * 24 + 9) * 60 + 9) * 60 + 9) * 1000);
  assert.equal(USERNAME_COOLDOWN_MS, CUSTOM_USERNAME_COOLDOWN_MS);
  assert.equal(CUSTOM_USERNAME_COOLDOWN_MS, 8586549000);

  const parts = formatCooldownParts(CUSTOM_USERNAME_COOLDOWN_MS);
  assert.deepEqual(
    { d: parts.days, h: parts.hours, m: parts.minutes, s: parts.seconds },
    { d: 99, h: 9, m: 9, s: 9 }
  );

  const now = 1_800_000_000_000;
  // Random username created 10 hours ago -> blocked
  const e1 = evaluateUsernameEligibility({ username: 'Ab23cd45', usernameIsRandom: true, createdAtMs: now - 10 * 3600_000 }, now);
  assert.equal(e1.canChange, false);
  assert.equal(e1.mode, 'initial_wait');

  // Random username created 73 hours ago -> ready
  const e2 = evaluateUsernameEligibility({ username: 'Ab23cd45', usernameIsRandom: true, createdAtMs: now - 73 * 3600_000 }, now);
  assert.equal(e2.canChange, true);
  assert.equal(e2.mode, 'ready');

  // Custom username set 1 second ago -> blocked for ~99d:9h:9m:9s
  const e3 = evaluateUsernameEligibility({ username: 'MyName', usernameIsRandom: false, createdAtMs: now - 90 * 86400_000, customUsernameSetAtMs: now }, now);
  assert.equal(e3.canChange, false);
  assert.equal(e3.mode, 'custom_cooldown');
  assert.equal(e3.unlockAtMs - now, CUSTOM_USERNAME_COOLDOWN_MS);

  // Custom username after exact cooldown -> ready
  const e4 = evaluateUsernameEligibility({ username: 'MyName', usernameIsRandom: false, createdAtMs: now - 200 * 86400_000, customUsernameSetAtMs: now - CUSTOM_USERNAME_COOLDOWN_MS }, now);
  assert.equal(e4.canChange, true);
  assert.equal(e4.mode, 'ready');
});

test('evaluateUnlinkSafety blocks disconnecting the last remaining login method', () => {
  const blocked = evaluateUnlinkSafety({ targetProvider: 'google.com', activeProviders: ['google.com'] });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.code, 'LAST_LOGIN_METHOD');

  const allowed = evaluateUnlinkSafety({ targetProvider: 'google.com', activeProviders: ['google.com', 'telegram'] });
  assert.equal(allowed.allowed, true);
  assert.deepEqual(allowed.remaining, ['telegram']);
});

test('resolvePermanentUidForTelegram returns existing linked permanent UID and dual-writes providerIdentities', async () => {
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

  const freshUid = await resolvePermanentUidForTelegram(fs, {
    uid: 'tg_987654321',
    telegramId: '987654321',
    username: 'freshuser'
  });
  assert.equal(freshUid, 'tg_987654321');
  assert.equal(fs.store.get('telegramLinks/987654321').uid, 'tg_987654321');
  assert.equal(fs.store.get(`providerIdentities/${providerIdentityDocId('telegram', '987654321')}`).uid, 'tg_987654321');
  assert.equal(fs.store.get(`providerIdentities/${providerIdentityDocId('telegram_login', '987654321')}`).uid, 'tg_987654321');
});

test('GET /api/account/profile auto-assigns 8-char random username and POST /api/account/username enforces 72h wait, uniqueness, and 99d:9h:9m:9s cooldown', async () => {
  const oldCreated = Date.now() - 80 * 3600_000;
  const freshCreated = Date.now() - 2 * 3600_000;
  const fs = createMemoryFirestore({
    'users/uid_a': { uid: 'uid_a', email: 'a@example.com', status: 'active', createdAtMs: oldCreated },
    'users/uid_b': { uid: 'uid_b', email: 'b@example.com', status: 'active', createdAtMs: oldCreated },
    'users/uid_new': { uid: 'uid_new', email: 'new@example.com', status: 'active', createdAtMs: freshCreated }
  });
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

  // Existing legacy user without username gets auto 8-char random username while preserving original createdAtMs
  const profNewRes = await call('GET', '/api/account/profile', {}, 'uid_new');
  assert.equal(profNewRes.status, 200);
  const profNew = await profNewRes.json();
  assert.equal(profNew.profile.username.length, 8);
  assert.equal(profNew.profile.usernameIsRandom, true);
  assert.equal(profNew.profile.createdAtMs, freshCreated);
  assert.equal(profNew.profile.usernameInfo.mode, 'initial_wait');

  // Fresh account cannot pick custom username before 72h
  const earlyRes = await call('POST', '/api/account/username', { username: 'EarlyBird' }, 'uid_new');
  assert.equal(earlyRes.status, 429);
  assert.equal((await earlyRes.json()).code, 'USERNAME_INITIAL_WAIT');

  // Old account (>72h) can set first custom username; random username lock is released
  const profARes = await call('GET', '/api/account/profile', {}, 'uid_a');
  const randomNameA = (await profARes.json()).profile.username.toLowerCase();
  const r1 = await call('POST', '/api/account/username', { username: 'AlphaTV' }, 'uid_a');
  assert.equal(r1.status, 200);
  assert.equal((await r1.json()).username, 'AlphaTV');
  assert.equal(fs.store.has(`usernames/${randomNameA}`), false);
  assert.equal(fs.store.get('usernames/alphatv').uid, 'uid_a');

  // User B tries "alphatv" (case-insensitive collision) -> 409
  const r2 = await call('POST', '/api/account/username', { username: 'alphatv' }, 'uid_b');
  assert.equal(r2.status, 409);
  assert.equal((await r2.json()).code, 'USERNAME_TAKEN');

  // User A tries changing immediately after setting custom username -> 429 USERNAME_COOLDOWN (99d:9h:9m:9s)
  const r3 = await call('POST', '/api/account/username', { username: 'AlphaTV2' }, 'uid_a');
  assert.equal(r3.status, 429);
  const r3Json = await r3.json();
  assert.equal(r3Json.code, 'USERNAME_COOLDOWN');
  assert.equal(r3Json.cooldownParts.days, 99);

  // Advance past exact 99d:9h:9m:9s cooldown -> succeeds and releases old username
  const docA = fs.store.get('users/uid_a');
  fs.store.set('users/uid_a', {
    ...docA,
    customUsernameSetAtMs: Date.now() - CUSTOM_USERNAME_COOLDOWN_MS - 5000,
    usernameChangedAtMs: Date.now() - CUSTOM_USERNAME_COOLDOWN_MS - 5000
  });
  const r4 = await call('POST', '/api/account/username', { username: 'AlphaTV2' }, 'uid_a');
  assert.equal(r4.status, 200);
  assert.equal(fs.store.has('usernames/alphatv'), false);
  assert.equal(fs.store.get('usernames/alphatv2').uid, 'uid_a');
});

test('pure ledger-based merge functions deduplicate favorites, streak history, rewards, and ad-free expiry without double-counting', () => {
  const fav = mergeFavoritesDocs(
    [{ id: 'f1', data: () => ({ url: 'https://tv/1', title: 'One' }) }],
    [
      { id: 'f1', data: () => ({ url: 'https://tv/1', title: 'One Dup' }) },
      { id: 'f2', data: () => ({ url: 'https://tv/2', title: 'Two' }) }
    ]
  );
  assert.equal(fav.totalCount, 2);
  assert.equal(fav.addedCount, 1);

  const hist = mergeStreakHistoryDocs(
    [
      { id: '2026-12-01', data: () => ({ utcDate: '2026-12-01', qualified: true, watchedSeconds: 400 }) },
      { id: '2026-12-02', data: () => ({ utcDate: '2026-12-02', qualified: false, watchedSeconds: 120 }) }
    ],
    [
      { id: '2026-12-01', data: () => ({ utcDate: '2026-12-01', qualified: true, watchedSeconds: 600 }) },
      { id: '2026-12-02', data: () => ({ utcDate: '2026-12-02', qualified: true, watchedSeconds: 360 }) },
      { id: '2026-12-03', data: () => ({ utcDate: '2026-12-03', qualified: true, watchedSeconds: 320 }) }
    ]
  );
  assert.equal(hist.totalUniqueDays, 3);
  assert.equal(hist.byDate.get('2026-12-01').watchedSeconds, 600);
  assert.equal(hist.byDate.get('2026-12-02').qualified, true);

  const summary = recomputeStreakSummary({
    destStreak: { currentStreak: 2, longestStreak: 2, totalActiveDays: 2 },
    srcStreak: { currentStreak: 3, longestStreak: 3, totalActiveDays: 3 },
    mergedHistoryMap: hist.byDate
  });
  assert.equal(summary.currentStreak, 3);
  assert.equal(summary.longestStreak, 3);
  assert.equal(summary.totalActiveDays, 3);

  const rewards = mergeRewardHistoryDocs(
    [
      { id: 'rw_day3', data: () => ({ rewardId: 'rw_day3', status: 'claimed', bonusMinutes: 30 }) },
      { id: 'rw_day7', data: () => ({ rewardId: 'rw_day7', status: 'pending', bonusMinutes: 60 }) }
    ],
    [
      { id: 'rw_day3', data: () => ({ rewardId: 'rw_day3', status: 'claimed', bonusMinutes: 30 }) },
      { id: 'rw_day7', data: () => ({ rewardId: 'rw_day7', status: 'claimed', bonusMinutes: 60 }) }
    ]
  );
  assert.equal(rewards.totalUnique, 2);
  assert.equal(rewards.uniqueBonusMinutes, 90);

  const nowMs = 1_800_000_000_000;
  const ent = mergeEntitlementDocs(
    { isActive: true, expiresAtMs: nowMs + 30 * 60_000, totalBonusMinutesGranted: 30 },
    { isActive: true, expiresAtMs: nowMs + 90 * 60_000, totalBonusMinutesGranted: 60 },
    rewards.uniqueBonusMinutes,
    nowMs
  );
  assert.equal(ent.isActive, true);
  assert.equal(ent.expiresAtMs, nowMs + 90 * 60_000);
  assert.equal(ent.totalBonusMinutesGranted, 90);

  const patch = mergeProfileFields(
    { displayName: 'New Viewer', photoURL: '' },
    { displayName: 'Old Viewer', photoURL: 'https://example.com/a.png', username: 'OldName' }
  );
  assert.equal(patch.displayName, undefined);
  assert.equal(patch.username, undefined);
  assert.equal(patch.photoURL, 'https://example.com/a.png');
});

test('executeUniversalMigration supports transfer-only safety guard, full ledger merge, username release, and idempotency', async () => {
  const nowMs = Date.now();
  const fs = createMemoryFirestore({
    'users/uid_new': { uid: 'uid_new', email: 'new@example.com', username: 'NewHero', usernameNormalized: 'newhero', status: 'active', createdAtMs: nowMs - 86400_000 * 10 },
    'usernames/newhero': { uid: 'uid_new', username: 'NewHero', normalized: 'newhero' },
    'users/uid_old_single': { uid: 'uid_old_single', username: 'OldSolo', usernameNormalized: 'oldsolo', status: 'active', createdAtMs: nowMs - 86400_000 * 20 },
    'usernames/oldsolo': { uid: 'uid_old_single', username: 'OldSolo', normalized: 'oldsolo' },
    'users/uid_old_single/connections/google': { provider: 'google.com', providerUserId: 'gsub_solo', email: 'solo@gmail.com', status: 'connected' },
    'providerIdentities/google.com__gsub_solo': { provider: 'google.com', providerUserId: 'gsub_solo', uid: 'uid_old_single', status: 'connected' },
    'googleLinks/gsub_solo': { uid: 'uid_old_single', providerUserId: 'gsub_solo', status: 'connected' },
    'users/uid_old_single/favorites/ch1': { url: 'https://tv/ch1', title: 'Ch1' },
    'users/uid_old_single/favorites/ch2': { url: 'https://tv/ch2', title: 'Ch2' },
    'users/uid_new/favorites/ch1': { url: 'https://tv/ch1', title: 'Ch1' },
    'users/uid_old_single/streakHistory/2026-12-01': { utcDate: '2026-12-01', qualified: true, watchedSeconds: 420 },
    'users/uid_new/streakHistory/2026-12-01': { utcDate: '2026-12-01', qualified: true, watchedSeconds: 300 },
    'users/uid_old_single/rewardHistory/rw_1': { rewardId: 'rw_1', status: 'claimed', bonusMinutes: 30 },
    'users/uid_new/rewardHistory/rw_1': { rewardId: 'rw_1', status: 'claimed', bonusMinutes: 30 },
    'users/uid_old_single/entitlements/adFree': { isActive: true, expiresAtMs: nowMs + 60 * 60_000, totalBonusMinutesGranted: 30 },
    'users/uid_new/entitlements/adFree': { isActive: true, expiresAtMs: nowMs + 20 * 60_000, totalBonusMinutesGranted: 30 },
    'users/uid_old_multi': { uid: 'uid_old_multi', email: 'multi@example.com', username: 'OldMulti', usernameNormalized: 'oldmulti', status: 'active' },
    'users/uid_old_multi/connections/google': { provider: 'google.com', providerUserId: 'gsub_multi', email: 'multi@gmail.com', status: 'connected' },
    'providerIdentities/google.com__gsub_multi': { provider: 'google.com', providerUserId: 'gsub_multi', uid: 'uid_old_multi', status: 'connected' },
    'googleLinks/gsub_multi': { uid: 'uid_old_multi', providerUserId: 'gsub_multi', status: 'connected' }
  });

  // 1) Transfer-only on single-login old account WITHOUT LOCK -> 409 OLD_ACCOUNT_WOULD_LOCK
  const blocked = await executeUniversalMigration({
    fs,
    destinationUid: 'uid_new',
    sourceUid: 'uid_old_single',
    provider: 'google.com',
    providerProof: { providerUserId: 'gsub_solo', email: 'solo@gmail.com' },
    mergeData: false
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'OLD_ACCOUNT_WOULD_LOCK');

  // 2) Transfer-only on multi-login old account -> succeeds and leaves OLD_UID active
  const multiTransfer = await executeUniversalMigration({
    fs,
    destinationUid: 'uid_new',
    sourceUid: 'uid_old_multi',
    provider: 'google.com',
    providerProof: { providerUserId: 'gsub_multi', email: 'multi@gmail.com' },
    mergeData: false,
    idempotencyKey: 'idem_multi_1'
  });
  assert.equal(multiTransfer.ok, true);
  assert.equal(multiTransfer.sourceStatus, 'active');
  assert.equal(fs.store.get('providerIdentities/google.com__gsub_multi').uid, 'uid_new');
  assert.equal(fs.store.get('users/uid_old_multi').status, 'active');

  // 3) Full merge on single-login old account -> merges uniquely, keeps destination username, releases old username, retires OLD_UID
  const merged = await executeUniversalMigration({
    fs,
    destinationUid: 'uid_new',
    sourceUid: 'uid_old_single',
    provider: 'google.com',
    providerProof: { providerUserId: 'gsub_solo', email: 'solo@gmail.com' },
    mergeData: true,
    idempotencyKey: 'idem_merge_solo'
  });
  assert.equal(merged.ok, true);
  assert.equal(merged.status, 'COMMITTED');
  assert.equal(merged.sourceStatus, 'merged');
  assert.equal(fs.store.get('users/uid_new').username, 'NewHero');
  assert.equal(fs.store.has('usernames/oldsolo'), false);
  assert.equal(fs.store.get('users/uid_old_single').status, 'merged');
  assert.equal(fs.store.get('users/uid_old_single').mergedIntoUid, 'uid_new');
  assert.equal(fs.store.get('providerIdentities/google.com__gsub_solo').uid, 'uid_new');
  assert.equal(fs.store.get('googleLinks/gsub_solo').uid, 'uid_new');
  assert.equal(fs.store.get('users/uid_new/favorites/ch2').title, 'Ch2');
  assert.equal(fs.store.get('users/uid_new/entitlements/adFree').totalBonusMinutesGranted, 30);
  assert.ok(fs.store.has(`migrationRecords/${merged.migrationId}`));

  // 4) Idempotency replay returns committed result without re-running
  const replay = await executeUniversalMigration({
    fs,
    destinationUid: 'uid_new',
    sourceUid: 'uid_old_single',
    provider: 'google.com',
    providerProof: { providerUserId: 'gsub_solo', email: 'solo@gmail.com' },
    mergeData: true,
    idempotencyKey: 'idem_merge_solo'
  });
  assert.equal(replay.ok, true);
  assert.equal(replay.idempotentReplay, true);
  assert.equal(replay.migrationId, merged.migrationId);
});

test('Telegram conflict_detected bot link token powers server-verified link-status and universal migrate flow', async () => {
  const botToken = '123456:TEST_BOT_TOKEN_FOR_HMAC_ONLY';
  const fs = createMemoryFirestore({
    'users/uid_existing_tg': { uid: 'uid_existing_tg', username: 'TgOld', usernameNormalized: 'tgold', status: 'active' },
    'users/uid_existing_tg/connections/telegram': { provider: 'telegram', telegramUserId: '777777', status: 'connected' },
    'telegramLinks/777777': { uid: 'uid_existing_tg', telegramId: '777777', status: 'connected' },
    'providerIdentities/telegram__777777': { provider: 'telegram', providerUserId: '777777', uid: 'uid_existing_tg', status: 'connected' },
    'providerIdentities/telegram_login__777777': { provider: 'telegram_login', providerUserId: '777777', uid: 'uid_existing_tg', status: 'connected' }
  });
  const nowSec = Math.floor(Date.now() / 1000);
  const decoded = {
    uid: 'uid_user1',
    email: 'user1@example.com',
    email_verified: true,
    auth_time: nowSec,
    firebase: { sign_in_provider: 'password', identities: { email: ['user1@example.com'] } }
  };
  const call = (method, route, body = {}, query = '') =>
    handleAccountRoute({
      route,
      request: new Request(`https://ipxtv.xup.workers.dev${route}${query}`, { method }),
      urlObj: new URL(`https://ipxtv.xup.workers.dev${route}${query}`),
      body,
      decoded,
      uid: 'uid_user1',
      env: { TELEGRAM_BOT_USERNAME: 'ADMxTVBot', TELEGRAM_BOT_TOKEN: botToken },
      fs,
      corsHeaders: {},
      jsonResponse,
      writeAuditLog: async () => {}
    });

  // Unverified email user blocked
  const unverifiedRes = await handleAccountRoute({
    route: '/api/account/telegram/link',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/link', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/link'),
    body: {},
    decoded: { ...decoded, email_verified: false },
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_USERNAME: 'ADMxTVBot', TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(unverifiedRes.status, 403);
  assert.equal((await unverifiedRes.json()).code, 'EMAIL_NOT_VERIFIED');

  // Issue hashed single-use token
  const issueRes = await call('POST', '/api/account/telegram/link');
  assert.equal(issueRes.status, 200);
  const issued = await issueRes.json();
  const expectedHash = await sha256Hex(issued.token);
  assert.ok(fs.store.has(`telegramLinkTokens/${expectedHash}`));
  assert.equal(fs.store.has(`telegramLinkTokens/${issued.token}`), false);

  // Bot detects Telegram ID 777777 is already linked -> marks token conflict_detected
  const dupRes = await completeTelegramLinkFromBot(fs, {
    rawToken: issued.token,
    telegramUser: { id: '777777', username: 'taken_tg' }
  });
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.code, 'TELEGRAM_ALREADY_LINKED');

  // Web polls link-status -> gets safe conflict summary
  const statusRes = await call('GET', '/api/account/telegram/link-status', {}, `?token=${issued.token}`);
  assert.equal(statusRes.status, 200);
  const statusData = await statusRes.json();
  assert.equal(statusData.status, 'conflict_detected');
  assert.equal(statusData.existingAccount.uid, 'uid_existing_tg');

  // Forged raw telegramId without linkToken or HMAC signature is rejected
  const forgedMig = await call('POST', '/api/account/providers/migrate', {
    provider: 'telegram',
    proof: { telegramId: '777777' }
  });
  assert.equal(forgedMig.status, 400);

  // Valid bot-verified linkToken migrates Telegram + merges cleanly
  const migRes = await call('POST', '/api/account/providers/migrate', {
    provider: 'telegram',
    proof: { linkToken: issued.token },
    mergeData: true,
    idempotencyKey: 'tg_mig_1'
  });
  assert.equal(migRes.status, 200);
  const migData = await migRes.json();
  assert.equal(migData.status, 'COMMITTED');
  assert.equal(fs.store.get('telegramLinks/777777').uid, 'uid_user1');
  assert.equal(fs.store.get('providerIdentities/telegram__777777').uid, 'uid_user1');
  assert.equal(fs.store.get('users/uid_existing_tg').status, 'merged');
});

test('Telegram /verify still enforces HMAC signature, single-use, expiry, and Google guards remain intact', async () => {
  const botToken = '123456:TEST_BOT_TOKEN_FOR_HMAC_ONLY';
  const fs = createMemoryFirestore({
    'googleLinks/gsub_shared': { uid: 'uid_existing', providerUserId: 'gsub_shared', status: 'connected' },
    'providerIdentities/google.com__gsub_shared': { provider: 'google.com', providerUserId: 'gsub_shared', uid: 'uid_existing', status: 'connected' }
  });
  const nowSec = Math.floor(Date.now() / 1000);
  assert.equal(isRecentAuth({ auth_time: nowSec }, nowSec), true);
  assert.equal(isRecentAuth({ auth_time: nowSec - 1200 }, nowSec), false);

  const decoded = {
    uid: 'uid_user1',
    email: 'user1@example.com',
    email_verified: true,
    auth_time: nowSec,
    firebase: { sign_in_provider: 'password', identities: { email: ['user1@example.com'] } }
  };

  // Issue token & verify with valid HMAC widgetData
  const issueRes = await handleAccountRoute({
    route: '/api/account/telegram/link',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/link', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/link'),
    body: {},
    decoded,
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_USERNAME: 'ADMxTVBot', TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  const issued = await issueRes.json();

  // Forged raw telegramId rejected
  const forgedRes = await handleAccountRoute({
    route: '/api/account/telegram/verify',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/verify', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/verify'),
    body: { token: issued.token, telegramId: '555555' },
    decoded,
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(forgedRes.status, 400);
  assert.equal((await forgedRes.json()).code, 'TELEGRAM_SIGNATURE_REQUIRED');

  const signedWidget = signTelegramLoginWidget({ id: 555555, first_name: 'Rina', username: 'rina_tv', auth_date: nowSec }, botToken);
  const okVerify = await handleAccountRoute({
    route: '/api/account/telegram/verify',
    request: new Request('https://ipxtv.xup.workers.dev/api/account/telegram/verify', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/account/telegram/verify'),
    body: { token: issued.token, widgetData: signedWidget },
    decoded,
    uid: 'uid_user1',
    env: { TELEGRAM_BOT_TOKEN: botToken },
    fs,
    corsHeaders: {},
    jsonResponse,
    writeAuditLog: async () => {}
  });
  assert.equal(okVerify.status, 200);
  assert.equal(fs.store.get('telegramLinks/555555').uid, 'uid_user1');
  assert.equal(fs.store.get('providerIdentities/telegram__555555').uid, 'uid_user1');

  // Replay -> TOKEN_USED
  const replayRes = await completeTelegramLinkFromBot(fs, {
    rawToken: issued.token,
    telegramUser: { id: '555555', username: 'rina_tv' }
  });
  assert.equal(replayRes.ok, false);
  assert.equal(replayRes.code, 'TOKEN_USED');

  // Expired -> TOKEN_EXPIRED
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

  // Duplicate Google link -> 409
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

  // Unlink last method -> 409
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
