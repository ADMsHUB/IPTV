const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DATASTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';

let tokenCache = {
  accessToken: '',
  clientEmail: '',
  expiresAtMs: 0
};

function uint8ArrayToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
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

export function parseServiceAccount(raw) {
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
      privateKey: parsed.private_key
    };
  } catch (_) {
    return null;
  }
}

async function getAccessToken(serviceAccount) {
  const nowMs = Date.now();
  if (
    tokenCache.accessToken &&
    tokenCache.clientEmail === serviceAccount.clientEmail &&
    nowMs < tokenCache.expiresAtMs - 60000
  ) {
    return tokenCache.accessToken;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const headerB64 = encodeJsonBase64Url({ alg: 'RS256', typ: 'JWT' });
  const claimB64 = encodeJsonBase64Url({
    iss: serviceAccount.clientEmail,
    scope: DATASTORE_SCOPE,
    aud: OAUTH_TOKEN_URL,
    iat: nowSec,
    exp: nowSec + 3600
  });
  const unsigned = `${headerB64}.${claimB64}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(serviceAccount.privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    cryptoKey,
    new TextEncoder().encode(unsigned)
  );
  const assertion = `${unsigned}.${uint8ArrayToBase64Url(new Uint8Array(signature))}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion
  });
  const res = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OAuth2 token exchange failed (HTTP ${res.status}): ${errText.slice(0, 160)}`);
  }
  const json = await res.json();
  if (!json || !json.access_token) {
    throw new Error('OAuth2 token response missing access_token');
  }

  tokenCache = {
    accessToken: json.access_token,
    clientEmail: serviceAccount.clientEmail,
    expiresAtMs: nowMs + Math.max(60, Number(json.expires_in) || 3600) * 1000
  };
  return tokenCache.accessToken;
}

export function sanitizeDocPath(path) {
  const clean = String(path || '').replace(/^\/+|\/+$/g, '');
  if (!clean) throw new Error('Empty Firestore path');
  const parts = clean.split('/');
  for (const part of parts) {
    if (!part || part === '.' || part === '..' || part.includes('..') || !/^[a-zA-Z0-9_\-.]+$/.test(part)) {
      throw new Error(`Invalid Firestore path segment: ${part}`);
    }
  }
  return parts.join('/');
}

export function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(fv) {
  if (!fv || typeof fv !== 'object') return null;
  if ('nullValue' in fv) return null;
  if ('booleanValue' in fv) return fv.booleanValue;
  if ('integerValue' in fv) return Number(fv.integerValue);
  if ('doubleValue' in fv) return Number(fv.doubleValue);
  if ('stringValue' in fv) return fv.stringValue;
  if ('timestampValue' in fv) return fv.timestampValue;
  if ('referenceValue' in fv) return fv.referenceValue;
  if ('arrayValue' in fv) {
    return Array.isArray(fv.arrayValue && fv.arrayValue.values)
      ? fv.arrayValue.values.map((item) => fromFirestoreValue(item))
      : [];
  }
  if ('mapValue' in fv) {
    const out = {};
    const fields = fv.mapValue && fv.mapValue.fields ? fv.mapValue.fields : {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function toFirestoreFields(obj) {
  const fields = {};
  if (!obj || typeof obj !== 'object') return fields;
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return fields;
}

export function fromFirestoreDoc(doc) {
  if (!doc || !doc.name) return { exists: false, data: () => null, name: '' };
  const fields = doc.fields || {};
  const dataObj = {};
  for (const [k, v] of Object.entries(fields)) {
    dataObj[k] = fromFirestoreValue(v);
  }
  const segments = doc.name.split('/');
  return {
    exists: true,
    id: segments[segments.length - 1] || '',
    name: doc.name,
    updateTime: doc.updateTime || '',
    data: () => dataObj
  };
}

function escapeFieldPath(field) {
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(field) ? field : `\`${field.replace(/`/g, '')}\``;
}

export function createFirestoreClient({ projectId, databaseId, serviceAccountRaw }) {
  const sa = parseServiceAccount(serviceAccountRaw);
  if (!sa) {
    return { configured: false };
  }

  const effectiveProject = projectId || sa.projectId;
  const baseRoot = `projects/${effectiveProject}/databases/${databaseId}/documents`;
  const apiBase = `https://firestore.googleapis.com/v1/${baseRoot}`;

  const fullDocName = (path) => `${baseRoot}/${sanitizeDocPath(path)}`;

  async function request(url, { method = 'GET', body = undefined } = {}) {
    const token = await getAccessToken(sa);
    const headers = {
      Authorization: `Bearer ${token}`
    };
    let payload;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(url, { method, headers, body: payload });
    const text = await res.text();
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch (_) {
        json = null;
      }
    }
    return { ok: res.ok, status: res.status, json, text };
  }

  async function getDocument(path, transactionId = '') {
    const safePath = sanitizeDocPath(path);
    const qs = transactionId ? `?transaction=${encodeURIComponent(transactionId)}` : '';
    const res = await request(`${apiBase}/${safePath}${qs}`);
    if (res.status === 404) {
      return { exists: false, id: safePath.split('/').pop() || '', name: fullDocName(safePath), data: () => null };
    }
    if (!res.ok) {
      throw new Error(`Firestore GET ${safePath} failed (HTTP ${res.status}): ${res.text.slice(0, 180)}`);
    }
    return fromFirestoreDoc(res.json);
  }

  function buildWrite({ path, data, merge = false, updateOnly = false, serverTimestampFields = [] }) {
    const name = fullDocName(path);
    const write = {
      update: {
        name,
        fields: toFirestoreFields(data)
      }
    };
    if (merge || updateOnly) {
      const mask = Object.keys(data || {}).filter((k) => data[k] !== undefined).map(escapeFieldPath);
      write.updateMask = { fieldPaths: mask };
    }
    if (updateOnly) {
      write.currentDocument = { exists: true };
    }
    if (serverTimestampFields.length > 0) {
      write.updateTransforms = serverTimestampFields.map((field) => ({
        fieldPath: escapeFieldPath(field),
        setToServerValue: 'REQUEST_TIME'
      }));
    }
    return write;
  }

  async function commitWrites(writes, transactionId = '') {
    const body = { writes };
    if (transactionId) body.transaction = transactionId;
    const res = await request(`${apiBase}:commit`, { method: 'POST', body });
    if (!res.ok) {
      const err = new Error(`Firestore commit failed (HTTP ${res.status}): ${res.text.slice(0, 200)}`);
      err.status = res.status;
      err.aborted = res.status === 409 || (res.json && res.json.error && res.json.error.status === 'ABORTED');
      throw err;
    }
    return res.json;
  }

  async function setDocument(path, data, opts = {}) {
    return commitWrites([buildWrite({ path, data, merge: Boolean(opts.merge), serverTimestampFields: opts.serverTimestampFields || [] })]);
  }

  async function updateDocument(path, data, opts = {}) {
    return commitWrites([buildWrite({ path, data, updateOnly: true, serverTimestampFields: opts.serverTimestampFields || [] })]);
  }

  async function deleteDocument(path) {
    return commitWrites([{ delete: fullDocName(path) }]);
  }

  async function batchDelete(docNames) {
    if (!Array.isArray(docNames) || docNames.length === 0) return;
    const writes = docNames.map((name) => ({ delete: name }));
    for (let i = 0; i < writes.length; i += 400) {
      await commitWrites(writes.slice(i, i + 400));
    }
  }

  async function batchSet(ops = []) {
    if (!Array.isArray(ops) || ops.length === 0) return;
    const writes = ops.map((op) => buildWrite({
      path: op.path,
      data: op.data,
      merge: Boolean(op.merge),
      updateOnly: Boolean(op.updateOnly),
      serverTimestampFields: op.serverTimestampFields || []
    }));
    for (let i = 0; i < writes.length; i += 400) {
      await commitWrites(writes.slice(i, i + 400));
    }
  }

  async function batchGet(paths = []) {
    const cleanPaths = Array.from(new Set((Array.isArray(paths) ? paths : []).map((p) => {
      try { return sanitizeDocPath(p); } catch (_) { return ''; }
    }).filter(Boolean)));
    if (cleanPaths.length === 0) return [];
    const resultsByName = new Map();
    for (let i = 0; i < cleanPaths.length; i += 100) {
      const slice = cleanPaths.slice(i, i + 100);
      const res = await request(`${apiBase}:batchGet`, {
        method: 'POST',
        body: { documents: slice.map((p) => fullDocName(p)) }
      });
      if (!res.ok) {
        throw new Error(`Firestore batchGet failed (HTTP ${res.status}): ${res.text.slice(0, 180)}`);
      }
      for (const row of Array.isArray(res.json) ? res.json : []) {
        if (row && row.found) {
          const parsed = fromFirestoreDoc(row.found);
          resultsByName.set(parsed.name, parsed);
        } else if (row && row.missing) {
          const safeId = String(row.missing).split('/').pop() || '';
          resultsByName.set(row.missing, { exists: false, id: safeId, name: row.missing, data: () => null });
        }
      }
    }
    return cleanPaths.map((p) => {
      const name = fullDocName(p);
      return resultsByName.get(name) || { exists: false, id: p.split('/').pop() || '', name, data: () => null };
    });
  }

  async function runQuery({ parentPath = '', structuredQuery }) {
    const suffix = parentPath ? `/${sanitizeDocPath(parentPath)}` : '';
    const res = await request(`${apiBase}${suffix}:runQuery`, {
      method: 'POST',
      body: { structuredQuery }
    });
    if (!res.ok) {
      throw new Error(`Firestore runQuery failed (HTTP ${res.status}): ${res.text.slice(0, 200)}`);
    }
    if (!Array.isArray(res.json)) return [];
    return res.json
      .filter((row) => row && row.document)
      .map((row) => fromFirestoreDoc(row.document));
  }

  async function runTransaction(fn, { maxRetries = 3 } = {}) {
    let lastErr;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const beginRes = await request(`${apiBase}:beginTransaction`, {
        method: 'POST',
        body: { options: { readWrite: {} } }
      });
      if (!beginRes.ok || !beginRes.json || !beginRes.json.transaction) {
        throw new Error(`Firestore beginTransaction failed (HTTP ${beginRes.status}): ${beginRes.text.slice(0, 180)}`);
      }
      const txId = beginRes.json.transaction;
      const writes = [];
      const tx = {
        get: (path) => getDocument(path, txId),
        set: (path, data, opts = {}) => {
          writes.push(buildWrite({
            path,
            data,
            merge: Boolean(opts.merge),
            serverTimestampFields: opts.serverTimestampFields || []
          }));
        },
        update: (path, data, opts = {}) => {
          writes.push(buildWrite({
            path,
            data,
            updateOnly: true,
            serverTimestampFields: opts.serverTimestampFields || []
          }));
        },
        delete: (path) => {
          writes.push({ delete: fullDocName(path) });
        }
      };

      try {
        const result = await fn(tx);
        if (writes.length > 0) {
          await commitWrites(writes, txId);
        } else {
          await request(`${apiBase}:rollback`, { method: 'POST', body: { transaction: txId } }).catch(() => {});
        }
        return result;
      } catch (err) {
        lastErr = err;
        await request(`${apiBase}:rollback`, { method: 'POST', body: { transaction: txId } }).catch(() => {});
        if (err && err.aborted && attempt < maxRetries - 1) {
          await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }

  return {
    configured: true,
    projectId: effectiveProject,
    databaseId,
    getDocument,
    batchGet,
    setDocument,
    batchSet,
    updateDocument,
    deleteDocument,
    batchDelete,
    runQuery,
    runTransaction
  };
}
