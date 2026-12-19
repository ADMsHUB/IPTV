const FIREBASE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let jwkCache = {
  keysByKid: new Map(),
  expiresAtMs: 0
};

function base64UrlToUint8Array(input) {
  const str = String(input || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const binary = atob(str + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJsonSegment(segment) {
  const bytes = base64UrlToUint8Array(segment);
  return JSON.parse(new TextDecoder().decode(bytes));
}

function parseMaxAgeSeconds(cacheControl) {
  const match = /max-age=(\d+)/i.exec(String(cacheControl || ''));
  if (!match) return 3600;
  return Math.max(60, Math.min(86400, Number(match[1]) || 3600));
}

async function fetchFirebaseJwks(forceRefresh = false) {
  const nowMs = Date.now();
  if (!forceRefresh && jwkCache.keysByKid.size > 0 && nowMs < jwkCache.expiresAtMs) {
    return jwkCache.keysByKid;
  }

  const res = await fetch(FIREBASE_JWK_URL, {
    cf: { cacheTtl: 300, cacheEverything: true }
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase JWKs (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (!data || !Array.isArray(data.keys)) {
    throw new Error('Malformed Firebase JWK response');
  }

  const map = new Map();
  for (const jwk of data.keys) {
    if (jwk && jwk.kid && jwk.kty === 'RSA') {
      map.set(jwk.kid, jwk);
    }
  }
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
  jwkCache = {
    keysByKid: map,
    expiresAtMs: nowMs + maxAgeSec * 1000
  };
  return map;
}

export function validateIdTokenClaims(payload, projectId, nowMs = Date.now()) {
  if (!payload || typeof payload !== 'object') return false;
  if (!projectId) return false;
  const nowSec = Math.floor(nowMs / 1000);
  const expectedIss = `https://securetoken.google.com/${projectId}`;

  if (payload.iss !== expectedIss) return false;
  if (payload.aud !== projectId) return false;
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) return false;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 5) return false;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 30) return false;
  if (payload.auth_time !== undefined && (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 30)) {
    return false;
  }
  return true;
}

/**
 * Cryptographically verifies a Firebase Auth ID token (RS256) using Google's public JWKs.
 * Returns normalized decoded claims `{ uid, email, email_verified, ... }` or `null`.
 */
export async function verifyFirebaseIdToken(authHeader, projectId) {
  const headerVal = String(authHeader || '');
  if (!headerVal.startsWith('Bearer ')) return null;
  const token = headerVal.slice(7).trim();
  if (!token || token.length > 8192) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let jwtHeader;
  let payload;
  try {
    jwtHeader = decodeJsonSegment(parts[0]);
    payload = decodeJsonSegment(parts[1]);
  } catch (_) {
    return null;
  }

  if (!jwtHeader || jwtHeader.alg !== 'RS256' || typeof jwtHeader.kid !== 'string' || !jwtHeader.kid) {
    return null;
  }
  if (!validateIdTokenClaims(payload, projectId)) {
    return null;
  }

  try {
    let keys = await fetchFirebaseJwks(false);
    let jwk = keys.get(jwtHeader.kid);
    if (!jwk) {
      keys = await fetchFirebaseJwks(true);
      jwk = keys.get(jwtHeader.kid);
    }
    if (!jwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToUint8Array(parts[2]);
    const valid = await crypto.subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      cryptoKey,
      signature,
      signedData
    );
    if (!valid) return null;

    return {
      ...payload,
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      email_verified: payload.email_verified === true
    };
  } catch (_) {
    return null;
  }
}
