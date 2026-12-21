/**
 * ADMxTV .admvault v1 & v2 (Envelope Encryption) — Shared Zero-Knowledge Compression,
 * Chunking, Per-Archive DEK Wrapping & AES-256-GCM Crypto Engine.
 * Works identically in Cloudflare Workers, Node.js 20+, and modern Browsers (pure WebCrypto).
 *
 * Legacy v1 Binary Chunk Envelope (80-byte AAD header):
 *   0..4   magic "ADMV1" (5 bytes)
 *   5      version = 1
 *   6      compressed flag (1 = gzip, 0 = raw)
 *   7      reserved = 0
 *   8..11  kdfIterations (uint32 BE)
 *   12..15 partIndex (uint32 BE, 1-based)
 *   16..19 totalParts (uint32 BE)
 *   20..35 salt (16 random bytes)
 *   36..47 iv (12 random bytes)
 *   48..79 plainChunkSha256 (32 bytes)
 *   80..   AES-256-GCM ciphertext + 16-byte tag (AAD = bytes 0..79)
 *
 * Envelope Encryption v2 Binary Chunk Envelope (64-byte AAD header, encrypted by per-archive 256-bit DEK):
 *   0..4   magic "ADMV2" (5 bytes)
 *   5      version = 2
 *   6      compressed flag (1 = gzip, 0 = raw)
 *   7      reserved = 0
 *   8..11  keyVersion (uint32 BE, >= 1)
 *   12..15 partIndex (uint32 BE, 1-based)
 *   16..19 totalParts (uint32 BE)
 *   20..31 iv (12 random bytes)
 *   32..63 plainChunkSha256 (32 bytes)
 *   64..   AES-256-GCM(DEK, iv, plainSlice, AAD = bytes 0..63)
 *
 * Dual-Factor DEK Envelope ("admw2:" wrapping "admi2:"):
 *   - Inner ("admi2:"): AES-256-GCM(PBKDF2-SHA256(VAULT_PASSPHRASE), DEK)
 *   - Outer ("admw2:"): AES-256-GCM(HKDF-SHA256(VAULT_MASTER_KEY, "ADMV2-MASTER-KEK-v{keyVersion}"), Inner)
 *   Neither VAULT_MASTER_KEY nor VAULT_PASSPHRASE alone can recover DEK.
 *   Rotating VAULT_MASTER_KEY re-wraps ONLY the outer layer without touching chunks or needing VAULT_PASSPHRASE.
 */

export const VAULT_MAGIC = new Uint8Array([0x41, 0x44, 0x4d, 0x56, 0x31]); // "ADMV1"
export const VAULT_VERSION = 1;
export const VAULT_HEADER_LEN = 80;

export const VAULT_V2_MAGIC = new Uint8Array([0x41, 0x44, 0x4d, 0x56, 0x32]); // "ADMV2"
export const VAULT_V2_VERSION = 2;
export const VAULT_V2_HEADER_LEN = 64;

export const MIN_VAULT_PASSPHRASE_LENGTH = 6;
export const DEFAULT_KDF_ITERATIONS = 100000;
export const DEFAULT_CHUNK_BYTES = 1024 * 1024; // 1 MB compressed default (safe under 20 MB getFile limit)
export const MAX_CHUNK_BYTES = 4 * 1024 * 1024; // 4 MB hard ceiling for Workers RAM & fast retries
export const MIN_CHUNK_BYTES = 16 * 1024; // 16 KB minimum

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex) {
  const clean = String(hex || '').trim().toLowerCase();
  if (clean.length % 2 !== 0 || !/^[0-9a-f]*$/.test(clean)) {
    throw new Error('Invalid hex string.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToBase64(bytes) {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export function base64ToBytes(b64) {
  const binary = atob(String(b64 || '').trim());
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function encodeJsonToken(prefix, obj) {
  return `${prefix}${bytesToBase64(textEncoder.encode(JSON.stringify(obj)))}`;
}

function decodeJsonToken(token, prefix, label = 'token') {
  const raw = String(token || '').trim();
  if (!raw.startsWith(prefix)) {
    throw new Error(`Invalid or unsupported ${label} format.`);
  }
  try {
    return JSON.parse(textDecoder.decode(base64ToBytes(raw.slice(prefix.length))));
  } catch (_) {
    throw new Error(`Corrupted ${label} payload.`);
  }
}

export function clampChunkSize(bytes) {
  const n = Math.floor(Number(bytes) || DEFAULT_CHUNK_BYTES);
  if (!Number.isFinite(n)) return DEFAULT_CHUNK_BYTES;
  return Math.min(MAX_CHUNK_BYTES, Math.max(MIN_CHUNK_BYTES, n));
}

export async function sha256Bytes(bytes) {
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return new Uint8Array(buf);
}

export async function sha256Hex(bytes) {
  return bytesToHex(await sha256Bytes(bytes));
}

export async function keyFingerprintHex(secret) {
  const raw = String(secret || '').trim();
  if (!raw) return '';
  const hex = await sha256Hex(textEncoder.encode(raw));
  return hex.slice(0, 12);
}

function equalBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function generateDekBytes() {
  return crypto.getRandomValues(new Uint8Array(32));
}

export function generateMasterKeyString() {
  return `admmk_${bytesToBase64Url(crypto.getRandomValues(new Uint8Array(36)))}`;
}

export function generateRecoveryKeyString() {
  const hex = bytesToHex(crypto.getRandomValues(new Uint8Array(24))).toUpperCase();
  const groups = hex.match(/.{1,6}/g) || [hex];
  return `ADMRK-${groups.join('-')}`;
}

export function normalizeRecoveryKey(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export async function gzipBytes(inputBytes) {
  if (typeof CompressionStream === 'undefined') {
    return { bytes: inputBytes, compressed: false };
  }
  const stream = new CompressionStream('gzip');
  const writer = stream.writable.getWriter();
  writer.write(inputBytes);
  writer.close();
  const ab = await new Response(stream.readable).arrayBuffer();
  return { bytes: new Uint8Array(ab), compressed: true };
}

export async function gunzipBytes(inputBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is unavailable in this runtime.');
  }
  const stream = new DecompressionStream('gzip');
  const writer = stream.writable.getWriter();
  writer.write(inputBytes);
  writer.close();
  const ab = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(ab);
}

async function deriveAesKeyFromPassphrase(passphrase, saltBytes, iterations = DEFAULT_KDF_ITERATIONS) {
  const pw = String(passphrase || '');
  if (pw.length < MIN_VAULT_PASSPHRASE_LENGTH) {
    throw new Error(`Vault passphrase must be at least ${MIN_VAULT_PASSPHRASE_LENGTH} characters.`);
  }
  const baseKey = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(pw),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function deriveAesKeyFromHighEntropySecret(secret, saltBytes, infoLabel = 'ADMV2-KEK') {
  const rawBytes = secret instanceof Uint8Array
    ? secret
    : textEncoder.encode(String(secret || '').trim());
  if (rawBytes.length < 16) {
    throw new Error('VAULT_MASTER_KEY (min 16 chars) is required.');
  }
  // Hash first so any length master key becomes uniform 256-bit IKM
  const ikm = await sha256Bytes(rawBytes);
  const hkdfKey = await crypto.subtle.importKey('raw', ikm, { name: 'HKDF' }, false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: saltBytes,
      info: textEncoder.encode(String(infoLabel || 'ADMV2-KEK'))
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function importDekAesKey(dekBytes) {
  const raw = dekBytes instanceof Uint8Array ? dekBytes : new Uint8Array(dekBytes);
  if (raw.length !== 32) {
    throw new Error('Archive DEK must be 256 bits (32 bytes).');
  }
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/* ============================================================================
 * SEALING & RECOVERY KEY WRAPPING
 * ============================================================================ */

export async function sealKeyWithSecret(plaintextStr, wrappingSecret, contextLabel = 'ADMV2-SEAL') {
  const pt = String(plaintextStr || '').trim();
  const sec = String(wrappingSecret || '').trim();
  if (!pt || sec.length < 16) {
    throw new Error('Valid key and wrapping secret (min 16 chars) are required.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesKeyFromHighEntropySecret(sec, salt, contextLabel);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: textEncoder.encode(contextLabel) },
    aesKey,
    textEncoder.encode(pt)
  );
  return encodeJsonToken('adms2:', {
    v: 2,
    ctx: contextLabel,
    s: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf))
  });
}

export async function unsealKeyWithSecret(sealedToken, wrappingSecret, contextLabel = 'ADMV2-SEAL') {
  const parsed = decodeJsonToken(sealedToken, 'adms2:', 'sealed key');
  const sec = String(wrappingSecret || '').trim();
  if (sec.length < 16) {
    throw new Error('Wrapping secret (min 16 chars) is missing.');
  }
  const ctx = String(parsed.ctx || contextLabel);
  const salt = base64ToBytes(parsed.s);
  const iv = base64ToBytes(parsed.iv);
  const ct = base64ToBytes(parsed.ct);
  const aesKey = await deriveAesKeyFromHighEntropySecret(sec, salt, ctx);
  try {
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: textEncoder.encode(ctx) },
      aesKey,
      ct
    );
    return textDecoder.decode(new Uint8Array(plainBuf));
  } catch (_) {
    throw new Error('Unable to unseal Master Key with current server keystore secret.');
  }
}

export async function wrapMasterKeyForRecovery(masterKeyStr, recoveryKeyStr, kdfIterations = DEFAULT_KDF_ITERATIONS) {
  const mk = String(masterKeyStr || '').trim();
  const normRk = normalizeRecoveryKey(recoveryKeyStr);
  if (mk.length < 16) throw new Error('Master Key (min 16 chars) required for recovery wrapping.');
  if (normRk.length < 20) throw new Error('Recovery Key is too short.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesKeyFromPassphrase(normRk, salt, kdfIterations);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: textEncoder.encode('ADMV2-RECOVERY') },
    aesKey,
    textEncoder.encode(mk)
  );
  return encodeJsonToken('admrec2:', {
    v: 2,
    iter: kdfIterations,
    s: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf))
  });
}

export async function recoverMasterKeyWithRecoveryKey(recoveryToken, recoveryKeyStr) {
  const parsed = decodeJsonToken(recoveryToken, 'admrec2:', 'recovery key blob');
  const normRk = normalizeRecoveryKey(recoveryKeyStr);
  if (normRk.length < 20) {
    throw new Error('Enter a valid Vault Recovery Key.');
  }
  const iter = Number(parsed.iter || DEFAULT_KDF_ITERATIONS);
  if (iter < 10000 || iter > 2000000) {
    throw new Error('Invalid recovery KDF parameters.');
  }
  const salt = base64ToBytes(parsed.s);
  const iv = base64ToBytes(parsed.iv);
  const ct = base64ToBytes(parsed.ct);
  const aesKey = await deriveAesKeyFromPassphrase(normRk, salt, iter);
  try {
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: textEncoder.encode('ADMV2-RECOVERY') },
      aesKey,
      ct
    );
    return textDecoder.decode(new Uint8Array(plainBuf));
  } catch (_) {
    throw new Error('Invalid Recovery Key or corrupted recovery payload.');
  }
}

/* ============================================================================
 * ENVELOPE v2 DUAL-FACTOR DEK WRAPPING & ROTATION ("admi2:" + "admw2:")
 * ============================================================================ */

export async function wrapDekInnerWithPassphrase(dekBytes, passphrase, { kdfIterations = DEFAULT_KDF_ITERATIONS } = {}) {
  const rawDek = dekBytes instanceof Uint8Array ? dekBytes : new Uint8Array(dekBytes);
  if (rawDek.length !== 32) throw new Error('Archive DEK must be 32 bytes.');
  const pw = String(passphrase || '');
  if (pw.length < MIN_VAULT_PASSPHRASE_LENGTH) {
    throw new Error(`Vault passphrase must be at least ${MIN_VAULT_PASSPHRASE_LENGTH} characters.`);
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const passKey = await deriveAesKeyFromPassphrase(pw, salt, kdfIterations);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: textEncoder.encode('ADMV2-INNER-DEK') },
    passKey,
    rawDek
  );
  return encodeJsonToken('admi2:', {
    v: 2,
    iter: kdfIterations,
    s: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf))
  });
}

export async function unwrapDekInnerWithPassphrase(innerWrappedDek, passphrase) {
  const parsed = decodeJsonToken(innerWrappedDek, 'admi2:', 'inner DEK envelope');
  const iter = Number(parsed.iter || DEFAULT_KDF_ITERATIONS);
  if (iter < 10000 || iter > 2000000) {
    throw new Error('Invalid DEK KDF iteration count.');
  }
  const salt = base64ToBytes(parsed.s);
  const iv = base64ToBytes(parsed.iv);
  const ct = base64ToBytes(parsed.ct);
  const passKey = await deriveAesKeyFromPassphrase(passphrase, salt, iter);
  try {
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: textEncoder.encode('ADMV2-INNER-DEK') },
      passKey,
      ct
    );
    const dek = new Uint8Array(plainBuf);
    if (dek.length !== 32) throw new Error('Invalid unwrapped DEK length.');
    return dek;
  } catch (_) {
    throw new Error('Decryption failed: wrong Vault passphrase or corrupted DEK envelope.');
  }
}

export async function wrapInnerDekWithMasterKey(innerWrappedDek, masterKey, { keyVersion = 1 } = {}) {
  const innerStr = String(innerWrappedDek || '').trim();
  if (!innerStr.startsWith('admi2:')) {
    throw new Error('Valid inner DEK envelope (admi2:) required before Master Key wrapping.');
  }
  const kv = Math.max(1, Math.floor(Number(keyVersion) || 1));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const kek = await deriveAesKeyFromHighEntropySecret(masterKey, salt, `ADMV2-MASTER-KEK-v${kv}`);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: textEncoder.encode(`ADMV2-OUTER-v${kv}`) },
    kek,
    textEncoder.encode(innerStr)
  );
  return encodeJsonToken('admw2:', {
    v: 2,
    kv,
    s: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf))
  });
}

export async function peelMasterLayerFromWrappedDek(wrappedDek, masterKey, expectedKeyVersion = null) {
  const parsed = decodeJsonToken(wrappedDek, 'admw2:', 'wrapped DEK');
  const kv = Math.max(1, Math.floor(Number(parsed.kv) || 1));
  if (expectedKeyVersion !== null && expectedKeyVersion !== undefined && Number(expectedKeyVersion) !== kv) {
    throw new Error(`Key version mismatch: wrapped DEK uses v${kv}, expected v${expectedKeyVersion}.`);
  }
  const salt = base64ToBytes(parsed.s);
  const iv = base64ToBytes(parsed.iv);
  const ct = base64ToBytes(parsed.ct);
  const kek = await deriveAesKeyFromHighEntropySecret(masterKey, salt, `ADMV2-MASTER-KEK-v${kv}`);
  try {
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: textEncoder.encode(`ADMV2-OUTER-v${kv}`) },
      kek,
      ct
    );
    const innerWrappedDek = textDecoder.decode(new Uint8Array(plainBuf));
    if (!innerWrappedDek.startsWith('admi2:')) {
      throw new Error('Corrupted inner DEK token.');
    }
    return { innerWrappedDek, keyVersion: kv };
  } catch (_) {
    throw new Error(`Master Key unwrap failed for keyVersion v${kv}: wrong VAULT_MASTER_KEY or tampered DEK.`);
  }
}

export async function rewrapDekMasterLayer({ wrappedDek, oldMasterKey, newMasterKey, newKeyVersion }) {
  const peeled = await peelMasterLayerFromWrappedDek(wrappedDek, oldMasterKey);
  const nextVer = Math.max(1, Math.floor(Number(newKeyVersion) || (peeled.keyVersion + 1)));
  return wrapInnerDekWithMasterKey(peeled.innerWrappedDek, newMasterKey, { keyVersion: nextVer });
}

export async function wrapDekEnvelope({
  dekBytes,
  masterKey,
  passphrase,
  keyVersion = 1,
  kdfIterations = DEFAULT_KDF_ITERATIONS
}) {
  const innerWrappedDek = await wrapDekInnerWithPassphrase(dekBytes, passphrase, { kdfIterations });
  return wrapInnerDekWithMasterKey(innerWrappedDek, masterKey, { keyVersion });
}

export async function unwrapDekEnvelope({
  wrappedDek,
  masterKey,
  passphrase,
  expectedKeyVersion = null
}) {
  const peeled = await peelMasterLayerFromWrappedDek(wrappedDek, masterKey, expectedKeyVersion);
  return unwrapDekInnerWithPassphrase(peeled.innerWrappedDek, passphrase);
}

/* ============================================================================
 * ENVELOPE v2 BINARY CHUNK ENCRYPTION (DEK-BOUND, FAST ZERO-KDF-PER-CHUNK)
 * ============================================================================ */

export function isEnvelopeV2Chunk(bytes) {
  if (!bytes) return false;
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return arr.length >= VAULT_V2_HEADER_LEN + 16 && equalBytes(arr.subarray(0, 5), VAULT_V2_MAGIC);
}

export async function encryptChunkWithDek(plainSliceBytes, {
  dekBytes,
  keyVersion = 1,
  partIndex = 1,
  totalParts = 1,
  compressed = true
}) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plainSha = await sha256Bytes(plainSliceBytes);
  const kv = Math.max(1, Math.floor(Number(keyVersion) || 1));

  const header = new Uint8Array(VAULT_V2_HEADER_LEN);
  header.set(VAULT_V2_MAGIC, 0);
  header[5] = VAULT_V2_VERSION;
  header[6] = compressed ? 1 : 0;
  header[7] = 0;

  const dv = new DataView(header.buffer);
  dv.setUint32(8, kv, false);
  dv.setUint32(12, partIndex, false);
  dv.setUint32(16, totalParts, false);
  header.set(iv, 20);
  header.set(plainSha, 32);

  const aesKey = await importDekAesKey(dekBytes);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: header },
    aesKey,
    plainSliceBytes
  );
  const cipherBytes = new Uint8Array(cipherBuf);
  const envelope = new Uint8Array(VAULT_V2_HEADER_LEN + cipherBytes.length);
  envelope.set(header, 0);
  envelope.set(cipherBytes, VAULT_V2_HEADER_LEN);

  return {
    envelope,
    keyVersion: kv,
    partIndex,
    totalParts,
    sizeBytes: envelope.length,
    chunkSha256: await sha256Hex(envelope),
    plainSliceSha256: bytesToHex(plainSha)
  };
}

export async function decryptChunkWithDek(envelopeBytes, dekBytes) {
  if (!(envelopeBytes instanceof Uint8Array)) {
    envelopeBytes = new Uint8Array(envelopeBytes);
  }
  if (envelopeBytes.length < VAULT_V2_HEADER_LEN + 16) {
    throw new Error('Encrypted ADMV2 chunk is truncated or malformed.');
  }
  const header = envelopeBytes.subarray(0, VAULT_V2_HEADER_LEN);
  if (!equalBytes(header.subarray(0, 5), VAULT_V2_MAGIC)) {
    throw new Error('Invalid .admvault v2 chunk signature.');
  }
  const version = header[5];
  if (version !== VAULT_V2_VERSION) {
    throw new Error(`Unsupported .admvault v2 version: ${version}`);
  }
  const compressed = header[6] === 1;
  const dv = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const keyVersion = dv.getUint32(8, false);
  const partIndex = dv.getUint32(12, false);
  const totalParts = dv.getUint32(16, false);
  if (partIndex < 1 || totalParts < 1 || partIndex > totalParts) {
    throw new Error('Invalid chunk sequence metadata.');
  }
  const iv = header.subarray(20, 32);
  const expectedPlainSha = header.subarray(32, 64);
  const cipherBytes = envelopeBytes.subarray(VAULT_V2_HEADER_LEN);

  const aesKey = await importDekAesKey(dekBytes);
  let plainBuf;
  try {
    plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: header },
      aesKey,
      cipherBytes
    );
  } catch (_) {
    throw new Error('DEK decryption failed: invalid key or corrupted ADMV2 chunk.');
  }
  const plainSlice = new Uint8Array(plainBuf);
  const actualPlainSha = await sha256Bytes(plainSlice);
  if (!equalBytes(actualPlainSha, expectedPlainSha)) {
    throw new Error('Integrity check failed: chunk hash mismatch.');
  }
  return {
    plainSlice,
    partIndex,
    totalParts,
    compressed,
    keyVersion
  };
}

export async function packAndEncryptArchiveEnvelope(payload, {
  masterKey,
  passphrase,
  keyVersion = 1,
  archiveId,
  category = 'logs',
  chunkBytes = DEFAULT_CHUNK_BYTES,
  compress = true,
  kdfIterations = DEFAULT_KDF_ITERATIONS,
  meta = null
}) {
  const dekBytes = generateDekBytes();
  const wrappedDek = await wrapDekEnvelope({
    dekBytes,
    masterKey,
    passphrase,
    keyVersion,
    kdfIterations
  });

  const rawBytes = payload instanceof Uint8Array
    ? payload
    : textEncoder.encode(typeof payload === 'string' ? payload : JSON.stringify(payload));
  const originalSha256 = await sha256Hex(rawBytes);

  const { bytes: packedBytes, compressed } = compress
    ? await gzipBytes(rawBytes)
    : { bytes: rawBytes, compressed: false };
  const packedSha256 = await sha256Hex(packedBytes);

  const maxSlice = clampChunkSize(chunkBytes);
  const totalParts = Math.max(1, Math.ceil(packedBytes.length / maxSlice));
  const chunks = [];

  for (let i = 0; i < totalParts; i++) {
    const start = i * maxSlice;
    const end = Math.min(packedBytes.length, start + maxSlice);
    const slice = packedBytes.subarray(start, end);
    const encrypted = await encryptChunkWithDek(slice, {
      dekBytes,
      keyVersion,
      partIndex: i + 1,
      totalParts,
      compressed
    });
    chunks.push({
      ...encrypted,
      filename: `admvault_${archiveId}_p${String(i + 1).padStart(3, '0')}.bin`
    });
  }

  let encryptedMeta = '';
  if (meta !== null && meta !== undefined) {
    const metaBytes = textEncoder.encode(JSON.stringify(meta));
    const metaEnv = await encryptChunkWithDek(metaBytes, {
      dekBytes,
      keyVersion,
      partIndex: 1,
      totalParts: 1,
      compressed: false
    });
    encryptedMeta = bytesToBase64(metaEnv.envelope);
  }

  const totalEncryptedBytes = chunks.reduce((sum, c) => sum + c.sizeBytes, 0);
  return {
    archiveId,
    version: VAULT_V2_VERSION,
    encryptionScheme: 'envelope-v2',
    keyVersion: Math.max(1, Math.floor(Number(keyVersion) || 1)),
    wrappedDek,
    category,
    compressed,
    originalBytes: rawBytes.length,
    packedBytes: packedBytes.length,
    totalEncryptedBytes,
    originalSha256,
    packedSha256,
    totalParts,
    encryptedMeta,
    chunks
  };
}

export async function decryptAndReassembleEnvelope(chunkEnvelopes, {
  wrappedDek = '',
  innerWrappedDek = '',
  masterKey = '',
  passphrase = '',
  expectedKeyVersion = null,
  expectedOriginalSha256 = '',
  expectedChunkSha256ByPart = null
} = {}) {
  if (!Array.isArray(chunkEnvelopes) || chunkEnvelopes.length === 0) {
    throw new Error('No chunks provided for restoration.');
  }
  let dekBytes;
  if (innerWrappedDek) {
    dekBytes = await unwrapDekInnerWithPassphrase(innerWrappedDek, passphrase);
  } else if (wrappedDek && masterKey) {
    dekBytes = await unwrapDekEnvelope({ wrappedDek, masterKey, passphrase, expectedKeyVersion });
  } else {
    throw new Error('Dual-factor Vault credentials (VAULT_MASTER_KEY + VAULT_PASSPHRASE) are required to unwrap archive DEK.');
  }

  const decryptedParts = [];
  let compressedFlag = false;
  let declaredTotal = 0;

  for (const item of chunkEnvelopes) {
    const bytes = item && item.bytes ? item.bytes : item;
    const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (expectedChunkSha256ByPart && item && item.partIndex) {
      const expected = expectedChunkSha256ByPart[item.partIndex];
      if (expected) {
        const actual = await sha256Hex(raw);
        if (actual !== String(expected).toLowerCase()) {
          throw new Error(`Chunk #${item.partIndex} transport hash mismatch.`);
        }
      }
    }
    const dec = await decryptChunkWithDek(raw, dekBytes);
    if (declaredTotal === 0) declaredTotal = dec.totalParts;
    if (dec.totalParts !== declaredTotal) {
      throw new Error('Mixed archive chunks detected.');
    }
    compressedFlag = dec.compressed;
    decryptedParts.push(dec);
  }

  decryptedParts.sort((a, b) => a.partIndex - b.partIndex);
  if (decryptedParts.length !== declaredTotal) {
    throw new Error(`Missing chunks: got ${decryptedParts.length} of ${declaredTotal}.`);
  }
  for (let i = 0; i < decryptedParts.length; i++) {
    if (decryptedParts[i].partIndex !== i + 1) {
      throw new Error(`Missing or duplicate chunk #${i + 1}.`);
    }
  }

  const totalLen = decryptedParts.reduce((s, p) => s + p.plainSlice.length, 0);
  const packed = new Uint8Array(totalLen);
  let offset = 0;
  for (const p of decryptedParts) {
    packed.set(p.plainSlice, offset);
    offset += p.plainSlice.length;
  }

  const restored = compressedFlag ? await gunzipBytes(packed) : packed;
  const restoredSha = await sha256Hex(restored);
  if (expectedOriginalSha256 && restoredSha !== String(expectedOriginalSha256).toLowerCase()) {
    throw new Error('Full archive integrity check failed (SHA-256 mismatch).');
  }

  return {
    bytes: restored,
    text: textDecoder.decode(restored),
    sha256: restoredSha,
    partsVerified: decryptedParts.length
  };
}

/* ============================================================================
 * LEGACY v1 CHUNK & ARCHIVE ENGINE (Kept 100% compatible)
 * ============================================================================ */

export async function encryptChunkEnvelope(plainSliceBytes, {
  passphrase,
  partIndex = 1,
  totalParts = 1,
  compressed = true,
  kdfIterations = DEFAULT_KDF_ITERATIONS
}) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plainSha = await sha256Bytes(plainSliceBytes);

  const header = new Uint8Array(VAULT_HEADER_LEN);
  header.set(VAULT_MAGIC, 0);
  header[5] = VAULT_VERSION;
  header[6] = compressed ? 1 : 0;
  header[7] = 0;

  const dv = new DataView(header.buffer);
  dv.setUint32(8, kdfIterations, false);
  dv.setUint32(12, partIndex, false);
  dv.setUint32(16, totalParts, false);
  header.set(salt, 20);
  header.set(iv, 36);
  header.set(plainSha, 48);

  const key = await deriveAesKeyFromPassphrase(passphrase, salt, kdfIterations);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: header },
    key,
    plainSliceBytes
  );
  const cipherBytes = new Uint8Array(cipherBuf);
  const envelope = new Uint8Array(VAULT_HEADER_LEN + cipherBytes.length);
  envelope.set(header, 0);
  envelope.set(cipherBytes, VAULT_HEADER_LEN);

  return {
    envelope,
    partIndex,
    totalParts,
    sizeBytes: envelope.length,
    chunkSha256: await sha256Hex(envelope),
    plainSliceSha256: bytesToHex(plainSha)
  };
}

export async function decryptChunkEnvelope(envelopeBytes, passphrase) {
  if (!(envelopeBytes instanceof Uint8Array)) {
    envelopeBytes = new Uint8Array(envelopeBytes);
  }
  if (envelopeBytes.length < VAULT_HEADER_LEN + 16) {
    throw new Error('Encrypted chunk is truncated or malformed.');
  }
  const header = envelopeBytes.subarray(0, VAULT_HEADER_LEN);
  if (!equalBytes(header.subarray(0, 5), VAULT_MAGIC)) {
    throw new Error('Invalid .admvault chunk signature.');
  }
  const version = header[5];
  if (version !== VAULT_VERSION) {
    throw new Error(`Unsupported .admvault version: ${version}`);
  }
  const compressed = header[6] === 1;
  const dv = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const kdfIterations = dv.getUint32(8, false);
  const partIndex = dv.getUint32(12, false);
  const totalParts = dv.getUint32(16, false);
  if (kdfIterations < 10000 || kdfIterations > 2000000) {
    throw new Error('Invalid KDF iteration parameter.');
  }
  if (partIndex < 1 || totalParts < 1 || partIndex > totalParts) {
    throw new Error('Invalid chunk sequence metadata.');
  }
  const salt = header.subarray(20, 36);
  const iv = header.subarray(36, 48);
  const expectedPlainSha = header.subarray(48, 80);
  const cipherBytes = envelopeBytes.subarray(VAULT_HEADER_LEN);

  const key = await deriveAesKeyFromPassphrase(passphrase, salt, kdfIterations);
  let plainBuf;
  try {
    plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: header },
      key,
      cipherBytes
    );
  } catch (_) {
    throw new Error('Decryption failed: wrong Vault passphrase or corrupted chunk.');
  }
  const plainSlice = new Uint8Array(plainBuf);
  const actualPlainSha = await sha256Bytes(plainSlice);
  if (!equalBytes(actualPlainSha, expectedPlainSha)) {
    throw new Error('Integrity check failed: chunk hash mismatch.');
  }
  return {
    plainSlice,
    partIndex,
    totalParts,
    compressed,
    kdfIterations
  };
}

/**
 * Full pipeline (v1): JSON/bytes -> optional gzip -> uniform split -> per-chunk AES-256-GCM envelope.
 */
export async function packAndEncryptArchive(payload, {
  passphrase,
  archiveId,
  category = 'logs',
  chunkBytes = DEFAULT_CHUNK_BYTES,
  compress = true,
  kdfIterations = DEFAULT_KDF_ITERATIONS,
  meta = null
}) {
  const rawBytes = payload instanceof Uint8Array
    ? payload
    : textEncoder.encode(typeof payload === 'string' ? payload : JSON.stringify(payload));
  const originalSha256 = await sha256Hex(rawBytes);

  const { bytes: packedBytes, compressed } = compress
    ? await gzipBytes(rawBytes)
    : { bytes: rawBytes, compressed: false };
  const packedSha256 = await sha256Hex(packedBytes);

  const maxSlice = clampChunkSize(chunkBytes);
  const totalParts = Math.max(1, Math.ceil(packedBytes.length / maxSlice));
  const chunks = [];

  for (let i = 0; i < totalParts; i++) {
    const start = i * maxSlice;
    const end = Math.min(packedBytes.length, start + maxSlice);
    const slice = packedBytes.subarray(start, end);
    const encrypted = await encryptChunkEnvelope(slice, {
      passphrase,
      partIndex: i + 1,
      totalParts,
      compressed,
      kdfIterations
    });
    chunks.push({
      ...encrypted,
      filename: `admvault_${archiveId}_p${String(i + 1).padStart(3, '0')}.bin`
    });
  }

  let encryptedMeta = '';
  if (meta !== null && meta !== undefined) {
    const metaBytes = textEncoder.encode(JSON.stringify(meta));
    const metaEnv = await encryptChunkEnvelope(metaBytes, {
      passphrase,
      partIndex: 1,
      totalParts: 1,
      compressed: false,
      kdfIterations
    });
    encryptedMeta = bytesToBase64(metaEnv.envelope);
  }

  const totalEncryptedBytes = chunks.reduce((sum, c) => sum + c.sizeBytes, 0);
  return {
    archiveId,
    version: VAULT_VERSION,
    category,
    compressed,
    originalBytes: rawBytes.length,
    packedBytes: packedBytes.length,
    totalEncryptedBytes,
    originalSha256,
    packedSha256,
    totalParts,
    encryptedMeta,
    chunks
  };
}

/**
 * Full restore pipeline (v1): verify chunk SHA-256 -> decrypt -> sort by partIndex -> concat -> gunzip -> verify original SHA-256.
 */
export async function decryptAndReassembleArchive(chunkEnvelopes, passphrase, {
  expectedOriginalSha256 = '',
  expectedChunkSha256ByPart = null
} = {}) {
  if (!Array.isArray(chunkEnvelopes) || chunkEnvelopes.length === 0) {
    throw new Error('No chunks provided for restoration.');
  }

  const decryptedParts = [];
  let compressedFlag = false;
  let declaredTotal = 0;

  for (const item of chunkEnvelopes) {
    const bytes = item && item.bytes ? item.bytes : item;
    const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (expectedChunkSha256ByPart && item && item.partIndex) {
      const expected = expectedChunkSha256ByPart[item.partIndex];
      if (expected) {
        const actual = await sha256Hex(raw);
        if (actual !== String(expected).toLowerCase()) {
          throw new Error(`Chunk #${item.partIndex} transport hash mismatch.`);
        }
      }
    }
    const dec = await decryptChunkEnvelope(raw, passphrase);
    if (declaredTotal === 0) declaredTotal = dec.totalParts;
    if (dec.totalParts !== declaredTotal) {
      throw new Error('Mixed archive chunks detected.');
    }
    compressedFlag = dec.compressed;
    decryptedParts.push(dec);
  }

  decryptedParts.sort((a, b) => a.partIndex - b.partIndex);
  if (decryptedParts.length !== declaredTotal) {
    throw new Error(`Missing chunks: got ${decryptedParts.length} of ${declaredTotal}.`);
  }
  for (let i = 0; i < decryptedParts.length; i++) {
    if (decryptedParts[i].partIndex !== i + 1) {
      throw new Error(`Missing or duplicate chunk #${i + 1}.`);
    }
  }

  const totalLen = decryptedParts.reduce((s, p) => s + p.plainSlice.length, 0);
  const packed = new Uint8Array(totalLen);
  let offset = 0;
  for (const p of decryptedParts) {
    packed.set(p.plainSlice, offset);
    offset += p.plainSlice.length;
  }

  const restored = compressedFlag ? await gunzipBytes(packed) : packed;
  const restoredSha = await sha256Hex(restored);
  if (expectedOriginalSha256 && restoredSha !== String(expectedOriginalSha256).toLowerCase()) {
    throw new Error('Full archive integrity check failed (SHA-256 mismatch).');
  }

  return {
    bytes: restored,
    text: textDecoder.decode(restored),
    sha256: restoredSha,
    partsVerified: decryptedParts.length
  };
}

/**
 * Smart restore auto-detecting ADMV2 (Envelope Encryption) vs legacy ADMV1.
 */
export async function decryptArchiveAuto(chunkEnvelopes, opts = {}) {
  const first = Array.isArray(chunkEnvelopes) && chunkEnvelopes[0];
  const firstBytes = first && first.bytes ? first.bytes : first;
  if (isEnvelopeV2Chunk(firstBytes)) {
    return decryptAndReassembleEnvelope(chunkEnvelopes, opts);
  }
  return decryptAndReassembleArchive(chunkEnvelopes, opts.passphrase || '', {
    expectedOriginalSha256: opts.expectedOriginalSha256 || '',
    expectedChunkSha256ByPart: opts.expectedChunkSha256ByPart || null
  });
}

/**
 * Server-side secret encryption using VAULT_MASTER_KEY so bot tokens and optional
 * api_id / api_hash are never persisted in plaintext inside Firestore.
 */
export async function encryptSecretValue(plaintext, masterKey) {
  const mk = String(masterKey || '').trim();
  if (mk.length < 16) {
    throw new Error('VAULT_MASTER_KEY (min 16 chars) is required on the server to encrypt credentials.');
  }
  const secretStr = String(plaintext || '');
  if (!secretStr) throw new Error('Cannot encrypt empty credential.');
  const env = await encryptChunkEnvelope(textEncoder.encode(secretStr), {
    passphrase: mk,
    partIndex: 1,
    totalParts: 1,
    compressed: false,
    kdfIterations: DEFAULT_KDF_ITERATIONS
  });
  return `admv1:${bytesToBase64(env.envelope)}`;
}

export async function decryptSecretValue(ciphertext, masterKey) {
  const mk = String(masterKey || '').trim();
  if (mk.length < 16) {
    throw new Error('VAULT_MASTER_KEY is not configured on the server.');
  }
  const raw = String(ciphertext || '');
  if (!raw.startsWith('admv1:')) {
    throw new Error('Unsupported encrypted credential format.');
  }
  const bytes = base64ToBytes(raw.slice(6));
  const dec = await decryptChunkEnvelope(bytes, mk);
  return textDecoder.decode(dec.plainSlice);
}

export function maskSecret(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `••••${s.slice(-4)}`;
}
