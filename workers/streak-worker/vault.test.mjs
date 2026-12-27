import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  packAndEncryptArchive,
  decryptAndReassembleArchive,
  encryptChunkEnvelope,
  encryptSecretValue,
  decryptSecretValue,
  maskSecret
} from './src/vaultCrypto.js';
import {
  selectNextBot,
  computeCooldownFromResponse,
  resolveDestinationTarget,
  resolveAllTargets,
  uploadChunkWithFailover,
  classifyTelegramChat,
  inferChatKindFromId,
  getTelegramChatInfo
} from './src/vaultRouter.js';
import {
  readEdgeCache,
  writeEdgeCache,
  purgePublicEdgeCache
} from './src/edgeCache.js';
import {
  sanitizeBotForAdminView,
  resolveAlertDispatchConfig,
  handleVaultRoute
} from './src/vaultRoutes.js';
import { sendTelegramAlert } from './src/telegram.js';

test('admvault v1 compresses, splits into multiple chunks, encrypts with AES-256-GCM, and reassembles out-of-order cleanly', async () => {
  const sample = {
    schema: 'admxtv.test.v1',
    logs: Array.from({ length: 1200 }, (_, i) => ({
      id: i,
      msg: `ADMxTV telemetry event ${i} with unique entropy ${Math.sin(i).toFixed(8)}`
    }))
  };
  const pass = 'SuperSecretVaultPass#2026';
  const packed = await packAndEncryptArchive(sample, {
    passphrase: pass,
    archiveId: 'va_test_1',
    category: 'logs',
    chunkBytes: 16 * 1024, // force multiple chunks if compressed > 16KB
    compress: true,
    kdfIterations: 10000, // fast for unit test
    meta: { note: 'unit-test' }
  });

  assert.equal(packed.version, 1);
  assert.ok(packed.totalParts >= 1);
  assert.ok(packed.packedBytes < packed.originalBytes, 'gzip should shrink repetitive JSON');
  assert.ok(packed.encryptedMeta.length > 0);

  // Reverse chunk order to confirm sequence sorting works
  const reversed = packed.chunks
    .slice()
    .reverse()
    .map((c) => ({ partIndex: c.partIndex, bytes: c.envelope }));
  const hashByPart = Object.fromEntries(packed.chunks.map((c) => [c.partIndex, c.chunkSha256]));

  const restored = await decryptAndReassembleArchive(reversed, pass, {
    expectedOriginalSha256: packed.originalSha256,
    expectedChunkSha256ByPart: hashByPart
  });
  assert.deepEqual(JSON.parse(restored.text), sample);
  assert.equal(restored.partsVerified, packed.totalParts);
});

test('admvault v1 rejects wrong passphrase and tampered bytes/headers', async () => {
  const packed = await packAndEncryptArchive({ secret: 'top-secret-data' }, {
    passphrase: 'CorrectHorseBatteryStaple',
    archiveId: 'va_sec_1',
    category: 'configs',
    kdfIterations: 10000
  });
  const envCopy = packed.chunks[0].envelope.slice();

  await assert.rejects(
    () => decryptAndReassembleArchive([{ partIndex: 1, bytes: envCopy }], 'WrongPassphrase123'),
    /Decryption failed/i
  );

  // Flip a byte in the ciphertext
  const tamperedCipher = packed.chunks[0].envelope.slice();
  tamperedCipher[tamperedCipher.length - 1] ^= 0xff;
  await assert.rejects(
    () => decryptAndReassembleArchive([{ partIndex: 1, bytes: tamperedCipher }], 'CorrectHorseBatteryStaple'),
    /Decryption failed/i
  );

  // Flip a byte in the AAD header (partIndex)
  const tamperedHeader = packed.chunks[0].envelope.slice();
  tamperedHeader[15] ^= 0x01;
  await assert.rejects(
    () => decryptAndReassembleArchive([{ partIndex: 1, bytes: tamperedHeader }], 'CorrectHorseBatteryStaple')
  );
});

test('server-side secret encryption round-trips and maskSecret hides plaintext', async () => {
  const masterKey = 'MasterKey-For-Vault-Secrets-2026!';
  const rawToken = '123456789:AAExampleSecretTokenValueXYZ9876';
  const enc = await encryptSecretValue(rawToken, masterKey);
  assert.ok(enc.startsWith('admv1:'));
  assert.equal(enc.includes(rawToken), false);
  const dec = await decryptSecretValue(enc, masterKey);
  assert.equal(dec, rawToken);
  const masked = maskSecret(rawToken);
  assert.equal(masked.includes('AAExample'), false);
  assert.ok(masked.endsWith('9876'));
});

test('selectNextBot rotates least-used healthy primary bot and respects cooldowns', () => {
  const now = 1000000;
  const bots = [
    { id: 'b1', role: 'primary', enabled: true, token: 't1', dailyRequests: 5, cooldownUntilMs: 0 },
    { id: 'b2', role: 'primary', enabled: true, token: 't2', dailyRequests: 1, cooldownUntilMs: 0 },
    { id: 'b3', role: 'backup', enabled: true, token: 't3', dailyRequests: 0, cooldownUntilMs: 0 }
  ];
  assert.equal(selectNextBot(bots, { nowMs: now }).id, 'b2');

  // Put b2 in cooldown -> picks b1 (still primary)
  bots[1].cooldownUntilMs = now + 30000;
  assert.equal(selectNextBot(bots, { nowMs: now }).id, 'b1');

  // Put b1 in cooldown -> fails over to backup b3
  bots[0].cooldownUntilMs = now + 30000;
  assert.equal(selectNextBot(bots, { nowMs: now }).id, 'b3');

  const cd = computeCooldownFromResponse(429, { error_code: 429, parameters: { retry_after: 45 } }, now);
  assert.equal(cd.retryAfterSec, 45);
  assert.ok(cd.cooldownUntilMs >= now + 45000);
});

test('resolveDestinationTarget routes category to its dedicated supergroup topic thread', () => {
  const dests = [
    {
      id: 'sg1',
      label: 'Vault SG',
      chatId: '-100111222333',
      backupChatId: '-100999888777',
      enabled: true,
      threads: { configs: 2, logs: 4, status: 6, firestore: 8, users_rewards: 10, manifests: 12 }
    }
  ];
  assert.equal(resolveDestinationTarget(dests, 'firestore').threadId, 8);
  assert.equal(resolveDestinationTarget(dests, 'manifests').threadId, 12);
  assert.equal(resolveDestinationTarget(dests, 'configs').backupChatId, '-100999888777');
});

test('uploadChunkWithFailover handles HTTP 429 cooldown and succeeds via backup bot', async () => {
  const calls = [];
  const bots = [
    { id: 'primary1', username: 'botA', role: 'primary', enabled: true, token: 'tokA', dailyRequests: 0, cooldownUntilMs: 0 },
    { id: 'backup1', username: 'botB', role: 'backup', enabled: true, token: 'tokB', dailyRequests: 0, cooldownUntilMs: 0 }
  ];
  const mockFetch = async (url) => {
    calls.push(url);
    if (url.includes('/bottokA/')) {
      return new Response(JSON.stringify({ ok: false, error_code: 429, parameters: { retry_after: 20 }, description: 'Too Many Requests' }), { status: 429 });
    }
    return new Response(JSON.stringify({
      ok: true,
      result: { message_id: 77, chat: { id: -100123 }, message_thread_id: 4, document: { file_id: 'FILE_OK_77', file_size: 12 } }
    }), { status: 200 });
  };
  const updatedStates = [];
  const res = await uploadChunkWithFailover({
    bots,
    target: { chatId: '-100123', backupChatId: '', threadId: 4 },
    filename: 'chunk_1.bin',
    bytes: new Uint8Array([1, 2, 3, 4]),
    caption: 'test',
    onBotStateUpdate: async (bot, outcome) => updatedStates.push({ id: bot.id, ok: outcome.ok, cd: Boolean(outcome.cooldown) }),
    fetchFn: mockFetch
  });
  assert.equal(res.ok, true);
  assert.equal(res.botId, 'backup1');
  assert.equal(res.fileId, 'FILE_OK_77');
  assert.ok(bots[0].cooldownUntilMs > Date.now());
  assert.equal(updatedStates[0].cd, true);
  assert.equal(updatedStates[1].ok, true);
});

test('sanitizeBotForAdminView never exposes encryptedToken or plaintext token', () => {
  const safe = sanitizeBotForAdminView({
    id: 'bot_123',
    label: 'Vault 1',
    username: 'adm_vault_1',
    encryptedToken: 'admv1:SHOULD_NOT_LEAK',
    token: '999:PLAINTEXT_NEVER_LEAK',
    maskedToken: '••••1234',
    role: 'primary',
    enabled: true
  });
  assert.equal('encryptedToken' in safe, false);
  assert.equal('token' in safe, false);
  assert.equal(safe.maskedToken, '••••1234');
});

test('edgeCache stores, hits, and purges cleanly when caches.default is present', async () => {
  const store = new Map();
  globalThis.caches = {
    default: {
      match: async (req) => store.get(req.url) || null,
      put: async (req, res) => { store.set(req.url, res); },
      delete: async (req) => store.delete(req.url)
    }
  };
  try {
    await writeEdgeCache('https://ipxtv.xup.workers.dev/public-config', '/public-config', { ok: true, v: 42 }, 60, null);
    const hit = await readEdgeCache('https://ipxtv.xup.workers.dev/public-config', '/public-config');
    assert.ok(hit);
    assert.equal((await hit.json()).v, 42);
    const purged = await purgePublicEdgeCache('https://ipxtv.xup.workers.dev');
    assert.equal(purged, 1);
    assert.equal(await readEdgeCache('https://ipxtv.xup.workers.dev/public-config', '/public-config'), null);
  } finally {
    delete globalThis.caches;
  }
});

test('handleVaultRoute enforces owner RBAC on bot mutations', async () => {
  const jsonResponse = (data, status, headers) => new Response(JSON.stringify(data), { status, headers });
  const denyOwner = (role) => role === 'owner' ? jsonResponse({ ok: false, error: 'owner required' }, 403, {}) : null;
  const res = await handleVaultRoute({
    route: '/admin/vault/bots/upsert',
    request: new Request('https://ipxtv.xup.workers.dev/admin/vault/bots/upsert', { method: 'POST' }),
    body: { token: '123456:fake' },
    decoded: { uid: 'u1', email: 'a@b.com' },
    uid: 'u1',
    env: { VAULT_MASTER_KEY: '0123456789abcdef0123456789abcdef' },
    fs: { configured: true },
    corsHeaders: {},
    jsonResponse,
    requireRole: denyOwner,
    writeAuditLog: async () => {}
  });
  assert.equal(res.status, 403);
});

test('wrangler configs use selective run_worker_first arrays without redundant wildcard overlaps and zero Durable Objects', async () => {
  for (const p of ['../homepage-worker/wrangler.toml', '../admin-worker/wrangler.toml', './wrangler.toml']) {
    const content = await fs.readFile(new URL(p, import.meta.url), 'utf8');
    assert.equal(/durable_objects/i.test(content), false, `${p} must not use Durable Objects`);
    assert.equal(/run_worker_first\s*=\s*true/i.test(content), false, `${p} must not run worker globally on all static assets`);

    const blockMatch = content.match(/run_worker_first\s*=\s*\[([\s\S]*?)\]/);
    if (blockMatch) {
      const routes = [...blockMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
      assert.ok(routes.length > 0 && routes.length <= 100, `${p} run_worker_first must have 1..100 routes`);
      assert.equal(new Set(routes).size, routes.length, `${p} run_worker_first must not contain duplicate routes`);

      const wildcards = routes.filter((r) => r.endsWith('/*')).map((r) => r.slice(0, -1)); // e.g. '/TG/*' -> '/TG/'
      for (const route of routes) {
        for (const prefix of wildcards) {
          if (route === `${prefix}*`) continue;
          assert.equal(
            route.startsWith(prefix),
            false,
            `${p} run_worker_first route '${route}' is redundant because '${prefix}*' already matches it`
          );
        }
      }
    }
  }
});

test('resolveAllTargets fans out to primary + mirror destinations and routes custom_files topic', () => {
  const dests = [
    {
      id: 'dest_primary',
      label: 'Primary Vault',
      chatId: '-100111',
      syncMode: 'primary',
      enabled: true,
      threads: { custom_files: 30, manifests: 40 }
    },
    {
      id: 'dest_backup',
      label: 'Cold Mirror Channel',
      chatId: '-100222',
      syncMode: 'primary',
      enabled: true,
      threads: { custom_files: 0 }
    },
    {
      id: 'dest_always_mirror',
      label: 'Realtime Mirror SG',
      chatId: '-100333',
      syncMode: 'mirror',
      enabled: true,
      threads: { custom_files: 9 }
    }
  ];

  const defaultFanOut = resolveAllTargets(dests, 'custom_files', { syncAll: false });
  assert.equal(defaultFanOut.length, 2);
  assert.equal(defaultFanOut[0].destId, 'dest_primary');
  assert.equal(defaultFanOut[0].threadId, 30);
  assert.equal(defaultFanOut[1].destId, 'dest_always_mirror');
  assert.equal(defaultFanOut[1].threadId, 9);

  const syncAllFanOut = resolveAllTargets(dests, 'custom_files', { syncAll: true });
  assert.equal(syncAllFanOut.length, 3);
});

test('resolveAlertDispatchConfig & sendTelegramAlert respect admin notification channel & topic override', async () => {
  const mockDocs = new Map([
    [
      'vaultConfig/notifications',
      {
        enabled: true,
        chatId: '-100777888999',
        threadId: 55,
        preferredBotId: 'auto',
        events: { auth: false, vault: true, health: true, config: true, fraud: true }
      }
    ]
  ]);
  const mockFs = {
    configured: true,
    getDocument: async (path) => ({
      exists: mockDocs.has(path),
      data: () => mockDocs.get(path)
    }),
    runQuery: async () => []
  };
  const env = { TELEGRAM_BOT_TOKEN: '123456:TokenValueXYZ0123456789', TELEGRAM_CHAT_ID: '-100000' };

  const blocked = await resolveAlertDispatchConfig(mockFs, env, 'auth');
  assert.equal(blocked.shouldSend, false);

  const allowed = await resolveAlertDispatchConfig(mockFs, env, 'vault');
  assert.equal(allowed.shouldSend, true);
  assert.equal(allowed.chatId, '-100777888999');
  assert.equal(allowed.threadId, 55);

  const origFetch = globalThis.fetch;
  let sentBody = null;
  globalThis.fetch = async (_url, init) => {
    sentBody = JSON.parse(init.body);
    return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 });
  };
  try {
    const res = await sendTelegramAlert(env, {
      severity: 'info',
      title: 'Vault Test',
      message: 'Dynamic channel check',
      botToken: allowed.botToken,
      chatId: allowed.chatId,
      threadId: allowed.threadId
    });
    assert.equal(res.sent, true);
    assert.equal(sentBody.chat_id, '-100777888999');
    assert.equal(sentBody.message_thread_id, 55);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('chunk-upload, archive-finalize, notifications, cooldown reset, and mirror download failover work end-to-end', async () => {
  const store = new Map();
  const mockFs = {
    configured: true,
    getDocument: async (path) => ({
      exists: store.has(path),
      data: () => store.get(path)
    }),
    setDocument: async (path, data) => { store.set(path, data); },
    updateDocument: async (path, patch) => {
      store.set(path, { ...(store.get(path) || {}), ...patch });
    },
    deleteDocument: async (path) => { store.delete(path); },
    runQuery: async ({ structuredQuery }) => {
      const col = structuredQuery.from[0].collectionId;
      const out = [];
      for (const [k, v] of store.entries()) {
        if (k.startsWith(`${col}/`)) {
          out.push({ name: `projects/p/databases/d/documents/${k}`, id: k.split('/').pop(), data: () => v });
        }
      }
      return out;
    }
  };

  store.set('vaultDestinations/dest_1', {
    label: 'Main SG',
    chatId: '-100111',
    syncMode: 'primary',
    enabled: true,
    threads: { custom_files: 11, manifests: 12 }
  });
  store.set('vaultDestinations/dest_2', {
    label: 'Mirror SG',
    chatId: '-100222',
    syncMode: 'mirror',
    enabled: true,
    threads: { custom_files: 21, manifests: 22 }
  });
  store.set('vaultBots/bot_111', {
    label: 'Cooling Bot',
    cooldownUntilMs: Date.now() + 60000,
    cooldownReason: 'http_429',
    lastError: 'Too Many Requests'
  });

  const env = {
    VAULT_MASTER_KEY: '0123456789abcdef0123456789abcdef',
    TELEGRAM_BOT_TOKEN: '123456:ValidEnvBotToken1234567890'
  };
  const jsonResponse = (data, status, headers) => new Response(JSON.stringify(data), { status, headers });
  const allowAll = () => null;

  // Clear cooldowns
  const cdRes = await handleVaultRoute({
    route: '/admin/vault/bots/clear-cooldowns',
    request: new Request('https://ipxtv.xup.workers.dev/admin/vault/bots/clear-cooldowns', { method: 'POST' }),
    body: {},
    decoded: { uid: 'u1', email: 'owner@test' },
    uid: 'u1',
    env,
    fs: mockFs,
    corsHeaders: {},
    jsonResponse,
    requireRole: allowAll,
    writeAuditLog: async () => {}
  });
  assert.equal((await cdRes.json()).cleared, 1);

  // Save notification config
  const notifSaveRes = await handleVaultRoute({
    route: '/admin/vault/notifications',
    request: new Request('https://ipxtv.xup.workers.dev/admin/vault/notifications', { method: 'POST' }),
    body: { enabled: true, chatId: '-100999', threadId: 7, preferredBotId: 'auto', events: { vault: true } },
    decoded: { uid: 'u1', email: 'owner@test' },
    uid: 'u1',
    env,
    fs: mockFs,
    corsHeaders: {},
    jsonResponse,
    requireRole: allowAll,
    writeAuditLog: async () => {}
  });
  assert.equal(notifSaveRes.status, 200);

  // Encrypt a browser chunk
  const enc = await encryptChunkEnvelope(new TextEncoder().encode('hello-large-vault-chunk'), {
    passphrase: 'VaultTestPassword123',
    partIndex: 1,
    totalParts: 1,
    compressed: false,
    kdfIterations: 10000
  });

  const origFetch = globalThis.fetch;
  let uploadCount = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/sendDocument')) {
      uploadCount += 1;
      const fid = uploadCount === 1 ? 'FILE_PRIMARY_BAD' : 'FILE_MIRROR_OK';
      return new Response(
        JSON.stringify({ ok: true, result: { message_id: 100 + uploadCount, chat: { id: -100111 }, document: { file_id: fid } } }),
        { status: 200 }
      );
    }
    if (String(url).includes('/getFile?file_id=FILE_PRIMARY_BAD')) {
      return new Response(JSON.stringify({ ok: false, description: 'file deleted' }), { status: 404 });
    }
    if (String(url).includes('/getFile?file_id=FILE_MIRROR_OK')) {
      return new Response(JSON.stringify({ ok: true, result: { file_path: 'docs/mirror.bin', file_size: enc.envelope.length } }), { status: 200 });
    }
    if (String(url).includes('/file/bot')) {
      return new Response(enc.envelope, { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
  };

  try {
    const upRes = await handleVaultRoute({
      route: '/admin/vault/chunk-upload',
      request: new Request(
        `https://ipxtv.xup.workers.dev/admin/vault/chunk-upload?archiveId=va_test_large_1&partIndex=1&totalParts=1&category=custom_files&chunkSha256=${enc.chunkSha256}&filename=app.apk&syncAll=1`,
        { method: 'POST', body: enc.envelope, headers: { 'Content-Type': 'application/octet-stream' } }
      ),
      body: {},
      decoded: { uid: 'u1', email: 'owner@test' },
      uid: 'u1',
      env,
      fs: mockFs,
      corsHeaders: {},
      jsonResponse,
      requireRole: allowAll,
      writeAuditLog: async () => {}
    });
    const upJson = await upRes.json();
    assert.equal(upRes.status, 200);
    assert.equal(upJson.primaryPointer.fileId, 'FILE_PRIMARY_BAD');
    assert.equal(upJson.mirrorPointers[0].fileId, 'FILE_MIRROR_OK');

    const finRes = await handleVaultRoute({
      route: '/admin/vault/archive-finalize',
      request: new Request('https://ipxtv.xup.workers.dev/admin/vault/archive-finalize', { method: 'POST' }),
      body: {
        archiveId: 'va_test_large_1',
        category: 'custom_files',
        originalFilename: 'app.apk',
        mimeType: 'application/vnd.android.package-archive',
        compressed: false,
        originalBytes: 23,
        packedBytes: 23,
        totalEncryptedBytes: enc.envelope.length,
        totalParts: 1,
        partPointers: [upJson.primaryPointer],
        mirrorPointers: upJson.mirrorPointers,
        syncAllDestinations: true
      },
      decoded: { uid: 'u1', email: 'owner@test' },
      uid: 'u1',
      env,
      fs: mockFs,
      corsHeaders: {},
      jsonResponse,
      requireRole: allowAll,
      writeAuditLog: async () => {}
    });
    assert.equal(finRes.status, 200);

    // Chunk download automatically fails over from broken primary pointer to mirror pointer
    const dlRes = await handleVaultRoute({
      route: '/admin/vault/chunk',
      request: new Request('https://ipxtv.xup.workers.dev/admin/vault/chunk?archiveId=va_test_large_1&part=1'),
      body: {},
      decoded: { uid: 'u1', email: 'owner@test' },
      uid: 'u1',
      env,
      fs: mockFs,
      corsHeaders: {},
      jsonResponse,
      requireRole: allowAll,
      writeAuditLog: async () => {}
    });
    assert.equal(dlRes.status, 200);
    const dlBytes = new Uint8Array(await dlRes.arrayBuffer());
    assert.equal(dlBytes.length, enc.envelope.length);

    // Overview returns live quota + notificationConfig
    const ovRes = await handleVaultRoute({
      route: '/admin/vault/overview',
      request: new Request('https://ipxtv.xup.workers.dev/admin/vault/overview'),
      body: {},
      decoded: { uid: 'u1', email: 'owner@test' },
      uid: 'u1',
      env,
      fs: mockFs,
      corsHeaders: {},
      jsonResponse,
      requireRole: allowAll,
      writeAuditLog: async () => {}
    });
    const ovJson = await ovRes.json();
    assert.equal(ovJson.ok, true);
    assert.equal(ovJson.quota.cloudflare.durableObjectsUsed, 0);
    assert.equal(ovJson.notificationConfig.chatId, '-100999');
    assert.equal(ovJson.quota.telegram.mirrorDestCount, 1);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Envelope v2 generates unique DEK per archive, accepts 6-char VAULT_PASSPHRASE, and requires BOTH Master Key + Passphrase', async () => {
  const {
    packAndEncryptArchiveEnvelope,
    decryptArchiveAuto,
    rewrapDekMasterLayer,
    generateMasterKeyString
  } = await import('./src/vaultCrypto.js');

  const masterKeyV1 = generateMasterKeyString();
  const masterKeyV2 = generateMasterKeyString();
  const pass6 = 'Az9@q2'; // Exactly 6 characters (matches user GitHub Secret length)
  const payload = { secret: 'envelope-test-payload', items: [1, 2, 3, 4, 5] };

  const packA = await packAndEncryptArchiveEnvelope(payload, {
    masterKey: masterKeyV1,
    passphrase: pass6,
    keyVersion: 1,
    archiveId: 'va_env_a',
    chunkBytes: 16 * 1024,
    kdfIterations: 10000
  });
  const packB = await packAndEncryptArchiveEnvelope(payload, {
    masterKey: masterKeyV1,
    passphrase: pass6,
    keyVersion: 1,
    archiveId: 'va_env_b',
    chunkBytes: 16 * 1024,
    kdfIterations: 10000
  });

  assert.equal(packA.version, 2);
  assert.equal(packA.encryptionScheme, 'envelope-v2');
  assert.equal(packA.keyVersion, 1);
  assert.notEqual(packA.wrappedDek, packB.wrappedDek, 'Each archive must use a unique random DEK');

  const chunksA = packA.chunks.map((c) => ({ partIndex: c.partIndex, bytes: c.envelope }));

  // Missing or wrong Master Key MUST fail even with correct 6-char passphrase
  await assert.rejects(
    () => decryptArchiveAuto(chunksA, { wrappedDek: packA.wrappedDek, masterKey: masterKeyV2, passphrase: pass6 }),
    /Master Key unwrap failed/i
  );

  // Missing or wrong Passphrase MUST fail even with correct Master Key
  await assert.rejects(
    () => decryptArchiveAuto(chunksA, { wrappedDek: packA.wrappedDek, masterKey: masterKeyV1, passphrase: 'Wrong6' }),
    /Decryption failed/i
  );

  // Both Master Key + 6-char Passphrase succeed
  const restoredV1 = await decryptArchiveAuto(chunksA, {
    wrappedDek: packA.wrappedDek,
    masterKey: masterKeyV1,
    passphrase: pass6,
    expectedOriginalSha256: packA.originalSha256
  });
  assert.deepEqual(JSON.parse(restoredV1.text), payload);

  // Re-wrap ONLY Master Key layer (v1 -> v2) WITHOUT touching chunks or knowing passphrase
  const wrappedV2 = await rewrapDekMasterLayer({
    wrappedDek: packA.wrappedDek,
    oldMasterKey: masterKeyV1,
    newMasterKey: masterKeyV2,
    newKeyVersion: 2
  });

  // Old Master Key v1 no longer unlocks rotated v2 envelope
  await assert.rejects(
    () => decryptArchiveAuto(chunksA, { wrappedDek: wrappedV2, masterKey: masterKeyV1, passphrase: pass6 }),
    /Master Key unwrap failed/i
  );

  // New Master Key v2 + same 6-char Passphrase decrypts original untouched chunks cleanly
  const restoredV2 = await decryptArchiveAuto(chunksA, {
    wrappedDek: wrappedV2,
    masterKey: masterKeyV2,
    passphrase: pass6,
    expectedKeyVersion: 2
  });
  assert.deepEqual(JSON.parse(restoredV2.text), payload);
});

test('Server-side Master Key Init -> Browser Envelope Upload -> Rotate (v1->v2) -> Recovery Key Restore works end-to-end', async () => {
  const {
    generateDekBytes,
    wrapDekInnerWithPassphrase,
    encryptChunkWithDek,
    decryptArchiveAuto
  } = await import('./src/vaultCrypto.js');

  const store = new Map();
  const mockFs = {
    configured: true,
    getDocument: async (path) => ({
      exists: store.has(path),
      data: () => store.get(path)
    }),
    setDocument: async (path, data) => { store.set(path, data); },
    updateDocument: async (path, patch) => {
      store.set(path, { ...(store.get(path) || {}), ...patch });
    },
    deleteDocument: async (path) => { store.delete(path); },
    runQuery: async ({ structuredQuery }) => {
      const col = structuredQuery.from[0].collectionId;
      const out = [];
      for (const [k, v] of store.entries()) {
        if (k.startsWith(`${col}/`)) {
          out.push({ name: `projects/p/databases/d/documents/${k}`, id: k.split('/').pop(), data: () => v });
        }
      }
      return out;
    }
  };

  store.set('vaultDestinations/dest_1', {
    label: 'Primary Vault SG',
    chatId: '-100555666777',
    syncMode: 'primary',
    enabled: true,
    threads: { custom_files: 15, manifests: 25 }
  });

  // Note: env has NO static VAULT_MASTER_KEY — it is generated server-side!
  const env = {
    VAULT_KEYSTORE_SECRET: 'server-keystore-seal-secret-v1-alpha',
    TELEGRAM_BOT_TOKEN: '123456:ValidEnvBotToken1234567890'
  };
  const jsonResponse = (data, status, headers) => new Response(JSON.stringify(data), { status, headers });
  const allowAll = () => null;
  const callRoute = (route, method, body = {}, curEnv = env) => handleVaultRoute({
    route,
    request: new Request(`https://ipxtv.xup.workers.dev${route}`, { method }),
    body,
    decoded: { uid: 'owner1', email: 'owner@test' },
    uid: 'owner1',
    env: curEnv,
    fs: mockFs,
    corsHeaders: {},
    jsonResponse,
    requireRole: allowAll,
    writeAuditLog: async () => {}
  });

  // 1. Initialize Server Master Key (v1) + Recovery Key
  const initRes = await callRoute('/admin/vault/master-key/init', 'POST', { mode: 'generate' });
  const initJson = await initRes.json();
  assert.equal(initRes.status, 200);
  assert.equal(initJson.keyVersion, 1);
  assert.ok(initJson.masterKeyOneTime.startsWith('admmk_'));
  assert.ok(initJson.recoveryKeyOneTime.startsWith('ADMRK-'));

  // Plaintext Master Key / Recovery Key must NEVER exist in Firestore doc
  const storedMkRaw = JSON.stringify(store.get('vaultConfig/masterKey'));
  assert.equal(storedMkRaw.includes(initJson.masterKeyOneTime), false);
  assert.equal(storedMkRaw.includes(initJson.recoveryKeyOneTime), false);

  // 2. Browser encrypts chunk using unique DEK + 6-char passphrase ("Git6Pw")
  const pass6 = 'Git6Pw';
  const dekBytes = generateDekBytes();
  const innerWrappedDek = await wrapDekInnerWithPassphrase(dekBytes, pass6, { kdfIterations: 10000 });
  const plainMsg = 'ADMxTV Dual-Factor Envelope Archive Body';
  const chunkEnv = await encryptChunkWithDek(new TextEncoder().encode(plainMsg), {
    dekBytes,
    keyVersion: 1,
    partIndex: 1,
    totalParts: 1,
    compressed: false
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/sendDocument')) {
      return new Response(
        JSON.stringify({ ok: true, result: { message_id: 901, chat: { id: -100555666777 }, document: { file_id: 'FILE_ENV2_1' } } }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
  };

  try {
    // Finalize archive -> Server seals innerWrappedDek into v1 wrappedDek
    const finRes = await callRoute('/admin/vault/archive-finalize', 'POST', {
      archiveId: 'va_env2_demo_1',
      category: 'custom_files',
      originalFilename: 'secret.txt',
      compressed: false,
      originalBytes: plainMsg.length,
      packedBytes: plainMsg.length,
      totalEncryptedBytes: chunkEnv.sizeBytes,
      totalParts: 1,
      innerWrappedDek,
      partPointers: [{ partIndex: 1, filename: 'p1.bin', botId: 'env_default_bot', fileId: 'FILE_ENV2_1', chunkSha256: chunkEnv.chunkSha256 }]
    });
    const finJson = await finRes.json();
    assert.equal(finRes.status, 200);
    assert.equal(finJson.archive.encryptionScheme, 'envelope-v2');
    assert.equal(finJson.archive.keyVersion, 1);

    // Overview hides raw wrappedDek and reports Master Key v1 armed
    const ovRes = await callRoute('/admin/vault/overview', 'GET');
    const ovJson = await ovRes.json();
    assert.equal(ovJson.masterKeyConfigured, true);
    assert.equal(ovJson.masterKeyInfo.currentVersion, 1);
    assert.equal(ovJson.archives[0].hasWrappedDek, true);
    assert.equal(ovJson.archives[0].wrappedDek, undefined);

    // 3. Rotate Master Key (v1 -> v2) — re-wraps DEK cleanly without touching chunks or passphrase!
    const rotRes = await callRoute('/admin/vault/master-key/rotate', 'POST', {});
    const rotJson = await rotRes.json();
    assert.equal(rotRes.status, 200);
    assert.equal(rotJson.previousVersion, 1);
    assert.equal(rotJson.currentVersion, 2);
    assert.equal(rotJson.rewrappedCount, 1);
    assert.equal(store.get('vaultArchives/va_env2_demo_1').keyVersion, 2);

    // 4. Server peels ONLY v2 Master Key outer layer -> Browser unwraps DEK with 6-char passphrase
    const peelRes = await callRoute('/admin/vault/peel-master-layer', 'POST', { archiveId: 'va_env2_demo_1' });
    const peelJson = await peelRes.json();
    assert.equal(peelRes.status, 200);
    assert.equal(peelJson.keyVersion, 2);
    const decOk = await decryptArchiveAuto(
      [{ partIndex: 1, bytes: chunkEnv.envelope }],
      { innerWrappedDek: peelJson.innerWrappedDek, passphrase: pass6 }
    );
    assert.equal(decOk.text, plainMsg);

    // 5. Simulate Worker keystore seal loss -> Master Key locked (423) until Recovery Key is provided!
    const brokenEnv = { ...env, VAULT_KEYSTORE_SECRET: 'brand-new-rotated-worker-keystore' };
    const lockedRes = await callRoute('/admin/vault/peel-master-layer', 'POST', { archiveId: 'va_env2_demo_1' }, brokenEnv);
    assert.equal(lockedRes.status, 423);

    // Wrong Recovery Key fails (403)
    const badRecRes = await callRoute('/admin/vault/master-key/recover', 'POST', { recoveryKey: 'ADMRK-000000-000000-000000-000000' }, brokenEnv);
    assert.equal(badRecRes.status, 403);

    // Valid Recovery Key unseals v2 & rotates cleanly to v3 under the new server seal!
    const recRes = await callRoute('/admin/vault/master-key/recover', 'POST', {
      recoveryKey: rotJson.recoveryKeyOneTime,
      rotateAfterRecover: true
    }, brokenEnv);
    const recJson = await recRes.json();
    assert.equal(recRes.status, 200);
    assert.equal(recJson.recoveredVersion, 2);
    assert.equal(recJson.currentVersion, 3);
    assert.equal(recJson.rewrappedCount, 1);

    // Peel + Decrypt succeeds seamlessly at v3 after recovery!
    const peelAfterRes = await callRoute('/admin/vault/peel-master-layer', 'POST', { archiveId: 'va_env2_demo_1' }, brokenEnv);
    const peelAfterJson = await peelAfterRes.json();
    assert.equal(peelAfterRes.status, 200);
    assert.equal(peelAfterJson.keyVersion, 3);
    const decAfter = await decryptArchiveAuto(
      [{ partIndex: 1, bytes: chunkEnv.envelope }],
      { innerWrappedDek: peelAfterJson.innerWrappedDek, passphrase: pass6 }
    );
    assert.equal(decAfter.text, plainMsg);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('POST /admin/vault/destinations/auto-topics checks forum status, auto-creates missing topics, and preserves manual IDs', async () => {
  const store = new Map();
  store.set('vaultDestinations/dest_sg1', {
    label: '@ABsTV Data Group',
    chatId: '-1005914118929',
    syncMode: 'primary',
    enabled: true,
    threads: { configs: 55 } // manually configured ID should be preserved!
  });

  const makeSnap = (path) => ({
    exists: store.has(path),
    id: path.split('/').pop(),
    data: () => (store.has(path) ? structuredClone(store.get(path)) : null)
  });
  const fs = {
    getDocument: async (path) => makeSnap(path),
    setDocument: async (path, doc) => {
      store.set(path, structuredClone(doc));
      return { ok: true };
    },
    updateDocument: async (path, patch) => {
      const cur = store.get(path) || {};
      store.set(path, { ...cur, ...structuredClone(patch) });
      return { ok: true };
    },
    runQuery: async () => []
  };

  let isForumEnabled = false;
  let nextThreadId = 100;
  const createdNames = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes('/getChat')) {
      return new Response(
        JSON.stringify({
          ok: true,
          result: { id: -1005914118929, type: 'supergroup', title: '@ABsTV Data Group', is_forum: isForumEnabled }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/createForumTopic')) {
      const parsed = JSON.parse(opts.body);
      createdNames.push(parsed.name);
      nextThreadId += 2;
      return new Response(
        JSON.stringify({
          ok: true,
          result: { message_thread_id: nextThreadId, name: parsed.name, icon_color: parsed.icon_color }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ ok: false, error: `Unexpected ${u}` }), { status: 404 });
  };

  const env = {
    TELEGRAM_BOT_TOKEN: '123456:TEST_BOT_TOKEN_ABCDEFGHIJKLMNOPQRSTU',
    TELEGRAM_BOT_USERNAME: 'ADMxTVBot'
  };
  const callAutoTopics = (body) =>
    handleVaultRoute({
      route: '/admin/vault/destinations/auto-topics',
      request: new Request('https://ipxtv.xup.workers.dev/admin/vault/destinations/auto-topics', { method: 'POST' }),
      body,
      decoded: { uid: 'owner1', email: 'owner@admxtv.app' },
      uid: 'owner1',
      env,
      fs,
      corsHeaders: { 'Access-Control-Allow-Origin': '*' },
      jsonResponse: (d, st = 200) => new Response(JSON.stringify(d), { status: st }),
      requireRole: () => null,
      writeAuditLog: async () => {}
    });

  try {
    // 1. Fails cleanly with clear message if group doesn't have Forum Topics ON
    const blocked = await callAutoTopics({ destId: 'dest_sg1', chatId: '-1005914118929' });
    const blockedJson = await blocked.json();
    assert.equal(blocked.status, 400);
    assert.match(blockedJson.error, /Forum Topics/i);

    // 2. Enable Forum Topics -> auto-creates ONLY the 6 missing core topics while preserving manual configs=55
    isForumEnabled = true;
    const res = await callAutoTopics({
      destId: 'dest_sg1',
      chatId: '-1005914118929',
      categories: ['configs', 'logs', 'status', 'firestore', 'users_rewards', 'custom_files', 'manifests'],
      topicNames: { logs: 'Custom Logs Topic' }
    });
    const json = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.ok, true);
    assert.equal(json.persisted, true);
    assert.equal(json.threads.configs, 55); // Manual ID preserved!
    assert.deepEqual(json.skipped, ['configs']);
    assert.equal(Object.keys(json.created).length, 6);
    assert.equal(json.remainingMissing, 0);
    assert.equal(createdNames.includes('Custom Logs Topic'), true);
    assert.equal(store.get('vaultDestinations/dest_sg1').threads.configs, 55);
    assert.ok(store.get('vaultDestinations/dest_sg1').threads.manifests > 100);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('classifyTelegramChat and inferChatKindFromId distinguish channel, supergroup, topic-based forum group, group, and private chat', () => {
  assert.deepEqual(classifyTelegramChat({ type: 'channel' }), {
    type: 'channel',
    isForum: false,
    chatKind: 'channel',
    chatKindLabel: 'Channel',
    supportsTopics: false
  });
  assert.deepEqual(classifyTelegramChat({ type: 'supergroup', is_forum: true }), {
    type: 'supergroup',
    isForum: true,
    chatKind: 'forum_group',
    chatKindLabel: 'Topic-Based Group',
    supportsTopics: true
  });
  assert.deepEqual(classifyTelegramChat({ type: 'supergroup', is_forum: false }), {
    type: 'supergroup',
    isForum: false,
    chatKind: 'supergroup',
    chatKindLabel: 'Supergroup',
    supportsTopics: false
  });
  assert.deepEqual(classifyTelegramChat({ type: 'group' }), {
    type: 'group',
    isForum: false,
    chatKind: 'group',
    chatKindLabel: 'Group',
    supportsTopics: false
  });
  assert.deepEqual(classifyTelegramChat({ type: 'private' }), {
    type: 'private',
    isForum: false,
    chatKind: 'private',
    chatKindLabel: 'Private Chat',
    supportsTopics: false
  });
  assert.equal(classifyTelegramChat({ type: 'mystery' }).chatKind, 'unknown');

  assert.equal(inferChatKindFromId('-1005944116929').chatKind, 'supergroup_or_channel');
  assert.equal(inferChatKindFromId('-987654321').chatKind, 'group');
  assert.equal(inferChatKindFromId('123456789').chatKind, 'private');
  assert.equal(inferChatKindFromId('not-an-id').chatKind, 'invalid');
});

test('getTelegramChatInfo extracts username and full name for private chats cleanly', async () => {
  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        ok: true,
        result: { id: 42424242, type: 'private', first_name: 'Alice', last_name: 'Dev', username: 'alicedev' }
      }),
      { status: 200 }
    );
  const info = await getTelegramChatInfo({ token: '123:ABC', chatId: '42424242', fetchFn: mockFetch });
  assert.equal(info.ok, true);
  assert.equal(info.title, 'Alice Dev');
  assert.equal(info.username, 'alicedev');
  assert.equal(info.chatKind, 'private');
  assert.equal(info.supportsTopics, false);
});

test('POST /admin/vault/destinations/detect enforces RBAC, classifies live chats, persists metadata for owner, and returns inferred hint on failure', async () => {
  const store = new Map();
  store.set('vaultDestinations/dest_1', {
    label: 'Old Label',
    chatId: '-1005944116929',
    syncMode: 'primary',
    enabled: true,
    threads: {}
  });
  const fs = {
    configured: true,
    getDocument: async (path) => ({ exists: store.has(path), data: () => (store.has(path) ? structuredClone(store.get(path)) : null) }),
    setDocument: async (path, doc) => { store.set(path, structuredClone(doc)); },
    updateDocument: async (path, patch) => { store.set(path, { ...(store.get(path) || {}), ...structuredClone(patch) }); },
    runQuery: async () => []
  };
  const env = { TELEGRAM_BOT_TOKEN: '123456:TEST_DETECT_BOT_TOKEN_ABCDEFGHIJKLM', TELEGRAM_BOT_USERNAME: 'ADMxTVDetectBot' };
  const jsonResponse = (d, st = 200) => new Response(JSON.stringify(d), { status: st });

  const makeReq = (role, route, body) =>
    handleVaultRoute({
      route,
      request: new Request(`https://ipxtv.xup.workers.dev${route}`, { method: 'POST' }),
      body,
      decoded: { uid: 'u1', email: 'test@admxtv.app' },
      uid: 'u1',
      env,
      fs,
      corsHeaders: {},
      jsonResponse,
      requireRole: (needed) => {
        const order = { analyst: 1, moderator: 2, admin: 3, owner: 4 };
        return (order[role] || 0) >= (order[needed] || 99) ? null : jsonResponse({ ok: false, error: 'forbidden' }, 403);
      },
      writeAuditLog: async () => {}
    });

  // RBAC: moderator cannot probe /detect
  const denied = await makeReq('moderator', '/admin/vault/destinations/detect', { chatId: '-1005944116929' });
  assert.equal(denied.status, 403);

  // Invalid ID returns inferred: invalid
  const invalid = await makeReq('admin', '/admin/vault/destinations/detect', { chatId: 'abc' });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).inferred.chatKind, 'invalid');

  const origFetch = globalThis.fetch;
  let mode = 'forum';
  globalThis.fetch = async (url) => {
    if (String(url).includes('/getChat')) {
      if (mode === 'fail') {
        return new Response(JSON.stringify({ ok: false, description: 'Bad Request: chat not found' }), { status: 400 });
      }
      if (mode === 'channel') {
        return new Response(
          JSON.stringify({ ok: true, result: { id: -100111222333, type: 'channel', title: 'ADMxTV Mirror Ch', username: 'admxtv_ch' } }),
          { status: 200 }
        );
      }
      if (mode === 'supergroup') {
        return new Response(
          JSON.stringify({ ok: true, result: { id: -100222333444, type: 'supergroup', title: 'Plain SG', is_forum: false } }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({ ok: true, result: { id: -1005944116929, type: 'supergroup', title: '@ABsTV Data Group', is_forum: true } }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ ok: false }), { status: 404 });
  };

  try {
    // 1. Admin detects Topic-Based Forum Group (even with persist:true, admin does NOT persist)
    const adminForumRes = await makeReq('admin', '/admin/vault/destinations/detect', { chatId: '-1005944116929', destId: 'dest_1', persist: true });
    const adminForumJson = await adminForumRes.json();
    assert.equal(adminForumRes.status, 200);
    assert.equal(adminForumJson.chatKind, 'forum_group');
    assert.equal(adminForumJson.chatKindLabel, 'Topic-Based Group');
    assert.equal(adminForumJson.supportsTopics, true);
    assert.equal(adminForumJson.persisted, false);
    assert.equal(store.get('vaultDestinations/dest_1').chatKind, undefined);

    // 2. Owner persists detection result onto dest_1
    const ownerForumRes = await makeReq('owner', '/admin/vault/destinations/detect', { chatId: '-1005944116929', destId: 'dest_1', persist: true });
    const ownerForumJson = await ownerForumRes.json();
    assert.equal(ownerForumJson.ok, true);
    assert.equal(ownerForumJson.persisted, true);
    assert.equal(store.get('vaultDestinations/dest_1').chatKind, 'forum_group');
    assert.equal(store.get('vaultDestinations/dest_1').supportsTopics, true);

    // 3. Channel detection + upsert auto-fills blank label with channel title
    mode = 'channel';
    const upsertRes = await makeReq('owner', '/admin/vault/destinations/upsert', {
      id: 'dest_ch',
      label: '',
      chatId: '-100111222333',
      syncMode: 'mirror',
      threads: {}
    });
    const upsertJson = await upsertRes.json();
    assert.equal(upsertRes.status, 200);
    assert.equal(upsertJson.destination.chatKind, 'channel');
    assert.equal(upsertJson.destination.supportsTopics, false);
    assert.equal(upsertJson.destination.label, 'ADMxTV Mirror Ch');
    assert.equal(upsertJson.destination.chatUsername, 'admxtv_ch');

    // 4. Supergroup (no topics) auto-detection on notifications save
    mode = 'supergroup';
    const notifRes = await makeReq('owner', '/admin/vault/notifications', {
      enabled: true,
      chatId: '-100222333444',
      threadId: 0
    });
    const notifJson = await notifRes.json();
    assert.equal(notifRes.status, 200);
    assert.equal(notifJson.notificationConfig.chatKind, 'supergroup');
    assert.equal(notifJson.notificationConfig.supportsTopics, false);
    assert.equal(notifJson.notificationConfig.chatTitle, 'Plain SG');

    // 5. Transient Telegram failure preserves existing metadata on upsert/notifications and returns inferred hint on /detect
    mode = 'fail';
    const failRes = await makeReq('admin', '/admin/vault/destinations/detect', { chatId: '-1005944116929' });
    const failJson = await failRes.json();
    assert.equal(failRes.status, 400);
    assert.equal(failJson.verified, false);
    assert.equal(failJson.inferred.chatKind, 'supergroup_or_channel');

    const keepRes = await makeReq('owner', '/admin/vault/destinations/upsert', {
      id: 'dest_1',
      label: 'Renamed Label',
      chatId: '-1005944116929',
      syncMode: 'primary',
      threads: {}
    });
    assert.equal((await keepRes.json()).destination.chatKind, 'forum_group');

    const keepNotifRes = await makeReq('owner', '/admin/vault/notifications', {
      enabled: true,
      chatId: '-100222333444',
      threadId: 0
    });
    assert.equal((await keepNotifRes.json()).notificationConfig.chatKind, 'supergroup');

    // 6. Auto-topics gives channel-specific error for Broadcast Channel
    mode = 'channel';
    const chTopicRes = await makeReq('owner', '/admin/vault/destinations/auto-topics', {
      destId: 'dest_ch',
      chatId: '-100111222333'
    });
    const chTopicJson = await chTopicRes.json();
    assert.equal(chTopicRes.status, 400);
    assert.equal(chTopicJson.chatKind, 'channel');
    assert.equal(chTopicJson.supportsTopics, false);
    assert.match(chTopicJson.error, /Channel/i);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('51-topic catalog matches identically between backend vaultRouter and frontend vaultTopics', async () => {
  const {
    VAULT_CATEGORIES,
    VAULT_TOPIC_DEFAULTS,
    VALID_TELEGRAM_TOPIC_COLORS,
    normalizeVaultCategory
  } = await import('./src/vaultRouter.js');
  const { ALL_TOPIC_KEYS, TOPIC_GROUPS } = await import('../admin-worker/public/vaultTopics.js');

  assert.equal(VAULT_CATEGORIES.length, 51);
  assert.equal(new Set(VAULT_CATEGORIES).size, 51);
  assert.deepEqual(ALL_TOPIC_KEYS, VAULT_CATEGORIES);
  assert.equal(TOPIC_GROUPS.length, 6);

  for (const key of VAULT_CATEGORIES) {
    assert.equal(normalizeVaultCategory(key), key);
    const def = VAULT_TOPIC_DEFAULTS[key];
    assert.ok(def && def.name, `Missing topic default name for ${key}`);
    assert.ok(def.desc, `Missing topic description for ${key}`);
    assert.ok(VALID_TELEGRAM_TOPIC_COLORS.includes(def.iconColor), `Invalid iconColor for ${key}`);
  }
});

test('POST /admin/vault/destinations/auto-topics batches creation cleanly and reports remainingMissing', async () => {
  const origFetch = globalThis.fetch;
  let createCalls = 0;
  let nextThread = 100;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.endsWith('/getChat')) {
      return new Response(JSON.stringify({ ok: true, result: { id: -100999888777, type: 'supergroup', is_forum: true, title: 'Batch Test Forum' } }), { status: 200 });
    }
    if (u.endsWith('/createForumTopic')) {
      createCalls++;
      return new Response(JSON.stringify({ ok: true, result: { message_thread_id: ++nextThread, name: `T${createCalls}`, icon_color: 7322096 } }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  try {
    const docs = new Map([
      ['vaultDestinations/dest_batch', { label: 'Batch Forum', chatId: '-100999888777', syncMode: 'primary', threads: { configs: 25 }, enabled: true }]
    ]);
    const fs = {
      async getDocument(p) {
        const d = docs.get(p);
        return d ? { exists: true, id: p.split('/').pop(), data: () => ({ ...d }) } : { exists: false, data: () => null };
      },
      async setDocument(p, data) { docs.set(p, { ...data }); },
      async updateDocument(p, data) { docs.set(p, { ...(docs.get(p) || {}), ...data }); },
      async deleteDocument(p) { docs.delete(p); },
      async listCollection() { return []; },
      async runQuery() { return []; }
    };
    const req = new Request('https://ipxtv.xup.workers.dev/admin/vault/destinations/auto-topics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destId: 'dest_batch', chatId: '-100999888777', maxPerBatch: 5 })
    });
    const res = await handleVaultRoute({
      request: req,
      env: { TELEGRAM_BOT_TOKEN: '123456:TESTTOKENVALUE123456789' },
      fs,
      route: '/admin/vault/destinations/auto-topics',
      body: { destId: 'dest_batch', chatId: '-100999888777', maxPerBatch: 5 },
      corsHeaders: {},
      jsonResponse: (d, st = 200) => new Response(JSON.stringify(d), { status: st }),
      decoded: { uid: 'owner1', email: 'owner@example.com' },
      uid: 'owner1',
      requireRole: () => null,
      writeAuditLog: async () => {}
    });
    const json = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.ok, true);
    assert.equal(createCalls, 5);
    assert.equal(Object.keys(json.created).length, 5);
    assert.equal(json.remainingMissing, 45);
    assert.equal(json.persisted, true);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('resolveAlertDispatchConfig falls back to vaultDestinations topic threads and ignores zero thread IDs', async () => {
  const { resolveTopicForEvent, resolveThreadIdWithFallback } = await import('./src/vaultRouter.js');
  assert.equal(resolveTopicForEvent('platform_config_updated'), 'configs');
  assert.equal(resolveTopicForEvent('vault_bot_added'), 'bot_activity');
  assert.equal(resolveTopicForEvent('vault_backup_created'), 'vault_backup');
  assert.equal(resolveTopicForEvent('reward_revoked'), 'security_alerts');
  assert.equal(resolveTopicForEvent('rate_limit'), 'rate_limits');
  assert.equal(resolveTopicForEvent('unknown_event'), 'system_events');

  const fb = resolveThreadIdWithFallback({ logs: 26, audit_logs: 0 }, 'audit_logs');
  assert.deepEqual(fb, { threadId: 26, matchedCategory: 'logs' });

  const docs = new Map([
    ['vaultConfig/notifications', { enabled: true, chatId: '', threadId: 0, preferredBotId: 'auto', events: { auth: true, config: true, health: true, vault: true, fraud: true } }],
    ['vaultDestinations/dest_main', { label: '@ABsTV Data Group', chatId: '-1005944116929', syncMode: 'primary', enabled: true, threads: { configs: 25, logs: 26, status: 27, audit_logs: 0 } }]
  ]);
  const fs = {
    configured: true,
    getDocument: async (p) => ({ exists: docs.has(p), id: p.split('/').pop(), data: () => docs.get(p) }),
    runQuery: async ({ structuredQuery }) => {
      const col = structuredQuery.from[0].collectionId;
      return [...docs.entries()]
        .filter(([k]) => k.startsWith(`${col}/`))
        .map(([k, v]) => ({ name: `projects/p/databases/d/documents/${k}`, id: k.split('/').pop(), data: () => v }));
    }
  };
  const env = { TELEGRAM_BOT_TOKEN: '123456:TESTTOKENVALUE123456789' };

  const cfgDispatch = await resolveAlertDispatchConfig(fs, env, 'platform_config_updated');
  assert.equal(cfgDispatch.shouldSend, true);
  assert.equal(cfgDispatch.chatId, '-1005944116929');
  assert.equal(cfgDispatch.threadId, 25);
  assert.equal(cfgDispatch.source, 'vault_destination');

  const auditDispatch = await resolveAlertDispatchConfig(fs, env, 'audit_logs');
  assert.equal(auditDispatch.shouldSend, true);
  assert.equal(auditDispatch.threadId, 26);
  assert.equal(auditDispatch.matchedCategory, 'logs');
});

test('sendTelegramAlert returns Telegram description error and retries without threadId if topic is missing', async () => {
  const origFetch = globalThis.fetch;
  const bodies = [];
  globalThis.fetch = async (_url, opts) => {
    const b = JSON.parse(opts.body);
    bodies.push(b);
    if (b.message_thread_id === 999) {
      return new Response(JSON.stringify({ ok: false, error_code: 400, description: 'Bad Request: message thread not found' }), { status: 400 });
    }
    return new Response(JSON.stringify({ ok: true, result: { message_id: 42 } }), { status: 200 });
  };
  try {
    const res = await sendTelegramAlert(
      {},
      {
        severity: 'info',
        title: 'Fallback Test',
        message: 'Testing missing thread fallback',
        botToken: '123456:TESTTOKENVALUE123456789',
        chatId: '-1005944116929',
        threadId: 999
      }
    );
    assert.equal(res.sent, true);
    assert.equal(res.threadFallback, true);
    assert.equal(res.threadId, 0);
    assert.equal(bodies.length, 2);
    assert.equal(bodies[0].message_thread_id, 999);
    assert.equal(bodies[1].message_thread_id, undefined);
  } finally {
    globalThis.fetch = origFetch;
  }

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ ok: false, error_code: 403, description: 'Forbidden: bot is not a member of the supergroup chat' }), { status: 403 });
  try {
    const fail = await sendTelegramAlert(
      {},
      { severity: 'warning', title: 'Perm Test', message: 'Check error text', botToken: '123456:TESTTOKENVALUE123456789', chatId: '-1005944116929' }
    );
    assert.equal(fail.sent, false);
    assert.equal(fail.reason, 'http_403');
    assert.match(fail.error, /not a member/i);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('runScheduledTelegramSnapshot uploads telemetry JSON to status topic and persists collector status', async () => {
  const { runScheduledTelegramSnapshot } = await import('./src/vaultRoutes.js');
  const docs = new Map([
    ['vaultDestinations/dest_1', { label: '@ABsTV Data Group', chatId: '-1005944116929', syncMode: 'primary', enabled: true, threads: { status: 27 } }]
  ]);
  const fs = {
    configured: true,
    getDocument: async (p) => ({ exists: docs.has(p), id: p.split('/').pop(), data: () => docs.get(p) }),
    setDocument: async (p, data) => { docs.set(p, { ...data }); },
    updateDocument: async (p, data) => { docs.set(p, { ...(docs.get(p) || {}), ...data }); },
    runQuery: async ({ structuredQuery }) => {
      const col = structuredQuery.from[0].collectionId;
      return [...docs.entries()]
        .filter(([k]) => k.startsWith(`${col}/`))
        .map(([k, v]) => ({ name: `projects/p/databases/d/documents/${k}`, id: k.split('/').pop(), data: () => v }));
    }
  };
  let uploadThread = 0;
  let uploadChat = '';
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, opts) => {
    uploadChat = opts.body.get('chat_id');
    uploadThread = Number(opts.body.get('message_thread_id') || 0);
    return new Response(
      JSON.stringify({ ok: true, result: { message_id: 777, chat: { id: -1005944116929 }, message_thread_id: 27, document: { file_id: 'f1', file_unique_id: 'u1', file_size: 120 } } }),
      { status: 200 }
    );
  };
  try {
    const res = await runScheduledTelegramSnapshot(fs, { TELEGRAM_BOT_TOKEN: '123456:TESTTOKENVALUE123456789', TELEGRAM_BOT_USERNAME: 'ADMxTVBot' }, { trigger: 'cron' });
    assert.equal(res.ok, true);
    assert.equal(uploadChat, '-1005944116929');
    assert.equal(uploadThread, 27);
    assert.equal(res.messageId, 777);
    const colDoc = docs.get('vaultConfig/collector');
    assert.equal(colDoc.lastOk, true);
    assert.equal(colDoc.lastThreadId, 27);
    assert.equal(colDoc.lastMessageId, 777);
  } finally {
    globalThis.fetch = origFetch;
  }
});




