#!/usr/bin/env node
/**
 * ADMxTV Companion Encrypted Vault CLI (Node.js 20+)
 * Shares the exact .admvault v1 binary chunk format with ipxtv Worker & IPSTV browser UI.
 *
 * Usage:
 *   node scripts/vault-cli.mjs encrypt <inputFile> <outDir> [chunkBytes]
 *   node scripts/vault-cli.mjs decrypt <manifest.json> <chunksDir> <outputFile>
 *   node scripts/vault-cli.mjs backup-status
 *   node scripts/vault-cli.mjs backup-firestore
 *
 * Environment variables (never hardcode secrets):
 *   VAULT_PASSPHRASE         (min 8 chars — zero-knowledge encryption key)
 *   TELEGRAM_BOT_TOKENS      (comma-separated bot tokens for rotation) or TELEGRAM_BOT_TOKEN
 *   TELEGRAM_ARCHIVE_CHAT_ID (supergroup chat_id) or TELEGRAM_CHAT_ID
 *   TELEGRAM_TOPIC_MAP_JSON  (optional JSON e.g. {"status":6,"firestore":8,"manifests":12})
 *   FIREBASE_SERVICE_ACCOUNT (JSON string, required for backup-firestore)
 *   FIREBASE_PROJECT_ID / FIRESTORE_DATABASE_ID
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_CHUNK_BYTES,
  clampChunkSize,
  packAndEncryptArchive,
  decryptAndReassembleArchive
} from '../workers/streak-worker/src/vaultCrypto.js';
import {
  uploadChunkWithFailover,
  sleepMs
} from '../workers/streak-worker/src/vaultRouter.js';
import { createFirestoreClient } from '../workers/streak-worker/src/firestoreRest.js';

const DEFAULT_PROJECT_ID = 'gen-lang-client-0569752142';
const DEFAULT_DB_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';

function parseBotPoolFromEnv() {
  const rawList = String(process.env.TELEGRAM_BOT_TOKENS || process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!rawList) return [];
  return rawList
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((token, idx) => ({
      id: `cli_bot_${idx + 1}`,
      label: `CLI Bot #${idx + 1}`,
      username: '',
      role: idx === 0 ? 'primary' : 'backup',
      enabled: true,
      token,
      dailyRequests: 0,
      lastUsedMs: 0,
      cooldownUntilMs: 0
    }));
}

function parseTopicMap() {
  try {
    const raw = process.env.TELEGRAM_TOPIC_MAP_JSON || '{}';
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

async function uploadArchiveToTelegram({ archiveId, category, packed }) {
  const bots = parseBotPoolFromEnv();
  const chatId = String(process.env.TELEGRAM_ARCHIVE_CHAT_ID || process.env.TELEGRAM_CHAT_ID || '').trim();
  const backupChatId = String(process.env.TELEGRAM_BACKUP_CHAT_ID || '').trim();
  if (bots.length === 0 || !chatId) {
    console.log(`[vault-cli] Skipping Telegram upload (missing bot token or chat_id).`);
    return { uploaded: false, partPointers: [] };
  }
  const topics = parseTopicMap();
  const threadId = Number(topics[category] || 0) || 0;
  const manifestThreadId = Number(topics.manifests || 0) || threadId;
  const partPointers = [];

  for (let i = 0; i < packed.chunks.length; i++) {
    if (i > 0) await sleepMs(1200);
    const c = packed.chunks[i];
    const up = await uploadChunkWithFailover({
      bots,
      target: { chatId, backupChatId, threadId },
      filename: c.filename,
      bytes: c.envelope,
      caption: `🔐 ADMxTV Vault • ${category.toUpperCase()} • ${archiveId} (${c.partIndex}/${c.totalParts})`
    });
    if (!up.ok) {
      throw new Error(`Failed uploading chunk ${c.partIndex}/${c.totalParts}: ${up.error}`);
    }
    partPointers.push({
      partIndex: c.partIndex,
      filename: c.filename,
      botId: up.botId,
      chatId: up.chatId,
      threadId: up.threadId,
      messageId: up.messageId,
      fileId: up.fileId,
      sizeBytes: c.sizeBytes,
      chunkSha256: c.chunkSha256
    });
  }

  const manifest = {
    v: 1,
    archiveId,
    category,
    createdAt: new Date().toISOString(),
    createdAtMs: Date.now(),
    compressed: packed.compressed,
    originalBytes: packed.originalBytes,
    packedBytes: packed.packedBytes,
    totalEncryptedBytes: packed.totalEncryptedBytes,
    originalSha256: packed.originalSha256,
    packedSha256: packed.packedSha256,
    totalParts: packed.totalParts,
    encryptedMeta: packed.encryptedMeta,
    partPointers,
    source: 'github_actions_or_cli'
  };

  await uploadChunkWithFailover({
    bots,
    target: { chatId, backupChatId, threadId: manifestThreadId },
    filename: `manifest_${archiveId}.admvault.json`,
    bytes: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
    caption: `🧾 ADMxTV Manifest • ${category.toUpperCase()} • ${archiveId} • ${packed.totalParts} part(s)`
  });

  return { uploaded: true, manifest };
}

async function cmdEncrypt(inputFile, outDir, chunkBytesArg) {
  const passphrase = String(process.env.VAULT_PASSPHRASE || '');
  if (passphrase.length < 8) throw new Error('Set VAULT_PASSPHRASE (min 8 chars).');
  const raw = new Uint8Array(await fs.readFile(inputFile));
  const archiveId = `va_cli_${Date.now()}`;
  const packed = await packAndEncryptArchive(raw, {
    passphrase,
    archiveId,
    category: 'cli',
    chunkBytes: clampChunkSize(chunkBytesArg || DEFAULT_CHUNK_BYTES),
    compress: true,
    meta: { sourceFile: path.basename(inputFile), createdAt: new Date().toISOString() }
  });
  await fs.mkdir(outDir, { recursive: true });
  for (const c of packed.chunks) {
    await fs.writeFile(path.join(outDir, c.filename), c.envelope);
  }
  const manifestPath = path.join(outDir, `manifest_${archiveId}.admvault.json`);
  await fs.writeFile(
    manifestPath,
    JSON.stringify({
      v: 1,
      archiveId,
      compressed: packed.compressed,
      originalBytes: packed.originalBytes,
      packedBytes: packed.packedBytes,
      totalEncryptedBytes: packed.totalEncryptedBytes,
      originalSha256: packed.originalSha256,
      totalParts: packed.totalParts,
      chunks: packed.chunks.map((c) => ({ partIndex: c.partIndex, filename: c.filename, sizeBytes: c.sizeBytes, chunkSha256: c.chunkSha256 }))
    }, null, 2)
  );
  console.log(`Encrypted ${packed.originalBytes} B -> ${packed.totalParts} chunk(s), ${packed.totalEncryptedBytes} B total. Manifest: ${manifestPath}`);
}

async function cmdDecrypt(manifestPath, chunksDir, outputFile) {
  const passphrase = String(process.env.VAULT_PASSPHRASE || '');
  if (passphrase.length < 8) throw new Error('Set VAULT_PASSPHRASE (min 8 chars).');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const list = manifest.partPointers || manifest.chunks || [];
  const envelopes = [];
  const hashByPart = {};
  for (const item of list) {
    const filePath = path.join(chunksDir, item.filename);
    const bytes = new Uint8Array(await fs.readFile(filePath));
    envelopes.push({ partIndex: Number(item.partIndex), bytes });
    if (item.chunkSha256) hashByPart[item.partIndex] = item.chunkSha256;
  }
  const restored = await decryptAndReassembleArchive(envelopes, passphrase, {
    expectedOriginalSha256: manifest.originalSha256,
    expectedChunkSha256ByPart: hashByPart
  });
  await fs.writeFile(outputFile, restored.bytes);
  console.log(`Verified & decrypted ${restored.partsVerified} chunk(s) -> ${outputFile} (SHA-256: ${restored.sha256})`);
}

async function cmdBackupStatus() {
  const passphrase = String(process.env.VAULT_PASSPHRASE || '');
  if (passphrase.length < 8) {
    console.log('[vault-cli] VAULT_PASSPHRASE unset — skipping status archive gracefully.');
    return;
  }
  const readJson = async (p) => {
    try { return JSON.parse(await fs.readFile(p, 'utf8')); } catch (_) { return null; }
  };
  const payload = {
    schema: 'admxtv.vault.status.v1',
    generatedAt: new Date().toISOString(),
    status: await readJson('public/data/status.json'),
    streamStatus: await readJson('public/data/stream-status.json'),
    changeLogs: await readJson('public/data/change-logs.json')
  };
  const archiveId = `va_status_${Date.now()}`;
  const packed = await packAndEncryptArchive(payload, {
    passphrase,
    archiveId,
    category: 'status',
    chunkBytes: DEFAULT_CHUNK_BYTES,
    compress: true
  });
  const res = await uploadArchiveToTelegram({ archiveId, category: 'status', packed });
  console.log(`[vault-cli] Status archive ${archiveId}: ${packed.totalParts} part(s), ${packed.totalEncryptedBytes} B, uploaded=${res.uploaded}`);
}

async function cmdBackupFirestore() {
  const passphrase = String(process.env.VAULT_PASSPHRASE || '');
  const sa = String(process.env.FIREBASE_SERVICE_ACCOUNT || '');
  if (passphrase.length < 8 || !sa) {
    console.log('[vault-cli] VAULT_PASSPHRASE or FIREBASE_SERVICE_ACCOUNT unset — skipping full Firestore backup gracefully.');
    return;
  }
  const client = createFirestoreClient({
    projectId: process.env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID,
    databaseId: process.env.FIRESTORE_DATABASE_ID || DEFAULT_DB_ID,
    serviceAccountRaw: sa
  });
  const collections = ['systemConfig', 'public_metrics', 'channel_stats', 'admins', 'auditLogs', 'adminNotifications', 'live_event_logs'];
  const dump = {};
  for (const col of collections) {
    const docs = await client.runQuery({ structuredQuery: { from: [{ collectionId: col }], limit: 1000 } }).catch(() => []);
    dump[col] = docs.map((d) => ({ id: d.name.split('/').pop(), ...(d.data() || {}) }));
  }
  for (const cg of ['engagement', 'rewardHistory', 'entitlements', 'streakHistory']) {
    const docs = await client.runQuery({ structuredQuery: { from: [{ collectionId: cg, allDescendants: true }], limit: 1000 } }).catch(() => []);
    dump[`cg_${cg}`] = docs.map((d) => ({ path: d.name, ...(d.data() || {}) }));
  }
  const payload = {
    schema: 'admxtv.vault.firestore.v1',
    generatedAt: new Date().toISOString(),
    data: dump
  };
  const archiveId = `va_firestore_${Date.now()}`;
  const packed = await packAndEncryptArchive(payload, {
    passphrase,
    archiveId,
    category: 'firestore',
    chunkBytes: DEFAULT_CHUNK_BYTES,
    compress: true
  });
  const res = await uploadArchiveToTelegram({ archiveId, category: 'firestore', packed });
  if (res.uploaded && res.manifest) {
    await client.setDocument(`vaultArchives/${archiveId}`, { ...res.manifest, verified: true }).catch(() => {});
  }
  console.log(`[vault-cli] Firestore archive ${archiveId}: ${packed.totalParts} part(s), ${packed.totalEncryptedBytes} B, uploaded=${res.uploaded}`);
}

const [, , cmd, a1, a2, a3] = process.argv;
try {
  if (cmd === 'encrypt') {
    await cmdEncrypt(a1, a2, a3);
  } else if (cmd === 'decrypt') {
    await cmdDecrypt(a1, a2, a3);
  } else if (cmd === 'backup-status') {
    await cmdBackupStatus();
  } else if (cmd === 'backup-firestore') {
    await cmdBackupFirestore();
  } else {
    console.log('Commands: encrypt <in> <outDir> [chunkBytes] | decrypt <manifest> <chunksDir> <out> | backup-status | backup-firestore');
    process.exitCode = cmd ? 1 : 0;
  }
} catch (err) {
  console.error('[vault-cli] Error:', err && err.message ? err.message : err);
  process.exit(1);
}
