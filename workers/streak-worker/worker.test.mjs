import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_STREAK_CONFIG,
  calculateStackedExpiration,
  evaluateCheckInTransition,
  validateConfigInput
} from './src/streakLogic.js';
import {
  sanitizeDocPath,
  toFirestoreValue,
  fromFirestoreValue,
  fromFirestoreDoc,
  parseServiceAccount
} from './src/firestoreRest.js';
import { validateIdTokenClaims } from './src/firebaseAuth.js';
import { buildCorsHeaders, handleRequest } from './src/index.js';
import {
  OFFICE_STAFF_BLUEPRINT,
  OFFICE_DESK_ISLANDS,
  OFFICE_BADGE_ANCHORS
} from './src/office3dAssets.js';
import {
  BOT_COMMANDS,
  BOT_PROFILE,
  MINI_APP_URL,
  REPLY_BTN_LABELS,
  escHtml,
  verifyWebhookSecret,
  buildPersistentReplyKeyboard,
  buildMainMenuKeyboard,
  buildWelcomeMessage,
  buildHelpMessage,
  buildStreakMessage,
  isValidTelegramSecretToken,
  registerTelegramCommands,
  registerTelegramWebhook,
  handleTelegramUpdate
} from './src/telegramBot.js';
import {
  verifyTelegramLoginWidget,
  verifyTelegramWebAppInitData,
  mintFirebaseCustomToken,
  isAllowedTelegramRedirectUri,
  verifyTelegramOidcIdToken
} from './src/telegramAuth.js';
import {
  normalizeRole,
  hasRequiredRole,
  isSafeHttpsVastUrl,
  parseVastXmlSummary,
  validateAdsControlInput,
  validatePlatformConfigInput,
  isMaintenanceActiveNow,
  sanitizePublicAdsConfig,
  handleAdminRoute
} from './src/adminRoutes.js';

test('Firestore REST value codec round-trips primitives, arrays, and maps', () => {
  const input = {
    enabled: true,
    count: 42,
    ratio: 1.5,
    note: 'UTC',
    empty: null,
    days: [1, 3, 7],
    nested: { label: '15 Min Ad-Free', active: false }
  };
  const encoded = toFirestoreValue(input);
  const decoded = fromFirestoreValue(encoded);
  assert.deepEqual(decoded, input);
});

test('fromFirestoreDoc extracts id, fields, and updateTime cleanly', () => {
  const doc = fromFirestoreDoc({
    name: 'projects/p/databases/d/documents/users/u123/engagement/streak',
    updateTime: '2026-12-19T00:00:00Z',
    fields: { currentStreak: { integerValue: '7' } }
  });
  assert.equal(doc.exists, true);
  assert.equal(doc.id, 'streak');
  assert.equal(doc.data().currentStreak, 7);
});

test('sanitizeDocPath blocks traversal and invalid characters', () => {
  assert.equal(sanitizeDocPath('/users/abc_123/engagement/streak/'), 'users/abc_123/engagement/streak');
  assert.throws(() => sanitizeDocPath('users/../admins/me'));
  assert.throws(() => sanitizeDocPath('users/bad$id/engagement/streak'));
});

test('parseServiceAccount rejects malformed JSON and incomplete objects', () => {
  assert.equal(parseServiceAccount('not-json'), null);
  assert.equal(parseServiceAccount('{"client_email":"x@y.com"}'), null);
  const ok = parseServiceAccount({
    project_id: 'gen-lang-client-0569752142',
    client_email: 'svc@gen-lang-client-0569752142.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n'
  });
  assert.equal(ok.projectId, 'gen-lang-client-0569752142');
});

test('validateIdTokenClaims enforces issuer, audience, subject, and expiration', () => {
  const nowMs = Date.UTC(2026, 11, 19, 12, 0, 0);
  const nowSec = Math.floor(nowMs / 1000);
  const validPayload = {
    iss: 'https://securetoken.google.com/gen-lang-client-0569752142',
    aud: 'gen-lang-client-0569752142',
    sub: 'user_abc',
    iat: nowSec - 60,
    exp: nowSec + 300
  };
  assert.equal(validateIdTokenClaims(validPayload, 'gen-lang-client-0569752142', nowMs), true);
  assert.equal(validateIdTokenClaims({ ...validPayload, aud: 'other-project' }, 'gen-lang-client-0569752142', nowMs), false);
  assert.equal(validateIdTokenClaims({ ...validPayload, exp: nowSec - 60 }, 'gen-lang-client-0569752142', nowMs), false);
  assert.equal(validateIdTokenClaims({ ...validPayload, sub: '' }, 'gen-lang-client-0569752142', nowMs), false);
});

test('buildCorsHeaders allowlists production origins and blocks arbitrary origins', () => {
  for (const origin of [
    'https://axtv.xup.workers.dev',
    'https://axtv.pages.dev',
    'https://ipstv.xup.workers.dev',
    'https://admshub.github.io',
    'https://ais-dev-abc123.asia-southeast1.run.app'
  ]) {
    const allowed = buildCorsHeaders(origin, {});
    assert.equal(allowed['Access-Control-Allow-Origin'], origin);
  }
  const denied = buildCorsHeaders('https://evil.example', {});
  assert.equal(denied['Access-Control-Allow-Origin'], undefined);
});

test('health endpoint returns ok and runtime metadata without exposing secrets', async () => {
  const res = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/health', {
      headers: { Origin: 'https://axtv.xup.workers.dev' }
    }),
    { TELEGRAM_BOT_TOKEN: 'secret-token', TELEGRAM_CHAT_ID: '12345' }
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.worker, 'ipxtv');
  assert.equal(body.runtime, 'cloudflare-worker');
  assert.equal(body.firebaseConfigured, false);
  assert.equal(body.webConfigReady, false);
  assert.equal(body.telegramConfigured, true);
  assert.equal(JSON.stringify(body).includes('secret-token'), false);
});

test('/web-config returns strictly public fields when FIREBASE_WEB_API_KEY is valid', async () => {
  const resMissing = await handleRequest(new Request('https://ipxtv.xup.workers.dev/web-config'), {});
  assert.equal(resMissing.status, 503);

  const resOk = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/web-config', {
      headers: { Origin: 'https://ipstv.xup.workers.dev' }
    }),
    {
      FIREBASE_WEB_API_KEY: 'AIzaSyTestPublicKey1234567890abcdef',
      FIREBASE_SERVICE_ACCOUNT: '{"private_key":"TOP_SECRET"}',
      TELEGRAM_BOT_TOKEN: 'tg_secret'
    }
  );
  assert.equal(resOk.status, 200);
  const raw = await resOk.text();
  assert.equal(raw.includes('TOP_SECRET'), false);
  assert.equal(raw.includes('tg_secret'), false);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.projectId, 'gen-lang-client-0569752142');
  assert.equal(parsed.streakApiUrl, 'https://ipxtv.xup.workers.dev');
  assert.equal(parsed.adminPortalUrl, 'https://ipstv.xup.workers.dev');
});

test('protected endpoints return 503 when FIREBASE_SERVICE_ACCOUNT is missing', async () => {
  const res = await handleRequest(new Request('https://ipxtv.xup.workers.dev/config'), {});
  assert.equal(res.status, 503);
});

test('streak logic parity: 5-min check-in, weekly freeze, and reward stacking', () => {
  const t1 = Date.UTC(2026, 11, 10, 12, 0, 0);
  const res1 = evaluateCheckInTransition({ currentState: null, nowMs: t1, config: DEFAULT_STREAK_CONFIG, activeSeconds: 300 });
  assert.equal(res1.ok, true);
  assert.equal(res1.nextState.currentStreak, 1);
  assert.equal(res1.matchedMilestone.bonusMinutes, 15);

  const stacked = calculateStackedExpiration({ currentExpiresAtMs: t1 + 3600000, bonusMinutes: 15, nowMs: t1 });
  assert.equal(stacked.expiresAtMs, t1 + 4500000);

  const cfgCheck = validateConfigInput(DEFAULT_STREAK_CONFIG);
  assert.equal(cfgCheck.ok, true);
});

test('ADMxTV bot profile, messages, and buttons use pure ADMxTV branding (zero demo text)', () => {
  assert.equal(BOT_PROFILE.name, 'ADMxTV');
  assert.ok(BOT_PROFILE.shortDescription.length <= 120);
  assert.ok(BOT_PROFILE.description.length <= 512);
  assert.equal(escHtml('<script>"a&b"</script>'), '&lt;script&gt;&quot;a&amp;b&quot;&lt;/script&gt;');
  assert.ok(BOT_COMMANDS.some((c) => c.command === 'app'));
  assert.ok(BOT_COMMANDS.some((c) => c.command === 'start'));

  const welcomeBn = buildWelcomeMessage('<script>alert(1)</script>', 'bn');
  assert.equal(welcomeBn.includes('<script>'), false);
  assert.equal(welcomeBn.includes('ADMs'), false);
  assert.ok(welcomeBn.includes('ADMxTV'));
  assert.ok(welcomeBn.includes('স্বাগতম'));

  const welcomeEn = buildWelcomeMessage('Arif', 'en');
  assert.equal(welcomeEn.includes('ADMs'), false);
  assert.ok(welcomeEn.includes('Welcome, <b>Arif</b>!'));
  assert.ok(welcomeEn.includes('ADMxTV Mini App'));

  const kb = buildMainMenuKeyboard('en');
  const flat = kb.inline_keyboard.flat();
  assert.ok(flat.some((b) => b.web_app && b.web_app.url === MINI_APP_URL));
  assert.ok(flat.some((b) => b.text.includes('Live TV') && b.web_app));
  assert.ok(flat.some((b) => b.text.includes('Apps') && b.web_app));
  assert.ok(flat.some((b) => b.text.includes('Change language')));
  assert.equal(JSON.stringify(kb).includes('ADMs'), false);

  const userReplyKb = buildPersistentReplyKeyboard(false, 'en');
  assert.equal(userReplyKb.keyboard[0][0].web_app.url, MINI_APP_URL);
  assert.equal(userReplyKb.keyboard.flat().some((b) => b.text === REPLY_BTN_LABELS.en.admin), false);
  assert.equal(JSON.stringify(userReplyKb).includes('ADMs'), false);

  const adminReplyKb = buildPersistentReplyKeyboard(true, 'en');
  assert.ok(adminReplyKb.keyboard.flat().some((b) => b.text === REPLY_BTN_LABELS.en.admin));

  const streakMsg = buildStreakMessage('en');
  assert.ok(streakMsg.includes('Day 1'));
  assert.ok(streakMsg.includes('Streak Freeze'));
  assert.equal(buildHelpMessage(false, 'en').includes('/admin'), false);
  assert.equal(buildHelpMessage(true, 'en').includes('/admin'), true);
});

test('verifyWebhookSecret allows when unset and enforces exact match when configured', () => {
  const reqNoHeader = new Request('https://ipxtv.xup.workers.dev/telegram/webhook', { method: 'POST' });
  assert.equal(verifyWebhookSecret(reqNoHeader, {}), true);
  assert.equal(verifyWebhookSecret(reqNoHeader, { TELEGRAM_WEBHOOK_SECRET: 's3cr3t' }), false);

  const reqWrong = new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
    method: 'POST',
    headers: { 'X-Telegram-Bot-Api-Secret-Token': 'wrong!' }
  });
  assert.equal(verifyWebhookSecret(reqWrong, { TELEGRAM_WEBHOOK_SECRET: 's3cr3t' }), false);

  const reqMatch = new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
    method: 'POST',
    headers: { 'X-Telegram-Bot-Api-Secret-Token': 's3cr3t' }
  });
  assert.equal(verifyWebhookSecret(reqMatch, { TELEGRAM_WEBHOOK_SECRET: 's3cr3t' }), true);
});

test('POST /telegram/webhook enforces secret token and accepts /start before Firestore is configured', async () => {
  const startUpdate = {
    update_id: 1,
    message: {
      message_id: 10,
      chat: { id: 999888, type: 'private' },
      from: { first_name: 'Arif' },
      text: '/start'
    }
  };

  const denied = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 'bad' },
      body: JSON.stringify(startUpdate)
    }),
    { TELEGRAM_WEBHOOK_SECRET: 'good-secret' }
  );
  assert.equal(denied.status, 401);

  const allowed = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 'good-secret' },
      body: JSON.stringify(startUpdate)
    }),
    { TELEGRAM_WEBHOOK_SECRET: 'good-secret' }
  );
  assert.equal(allowed.status, 200);
  const body = await allowed.json();
  assert.equal(body.ok, true);
  assert.equal(body.handled, '/start');
  assert.equal(body.ignored, false);
  assert.equal(body.delivered, false);
});

test('POST /telegram/webhook ignores unknown non-command text gracefully outside private chats', async () => {
  const res = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        update_id: 2,
        message: { chat: { id: 123 }, text: 'hello there' }
      })
    }),
    {}
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.ignored, true);
});

test('GET /telegram/webhook reports 24/7 readiness without leaking tokens', async () => {
  const res = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/telegram/webhook', { method: 'GET' }),
    { TELEGRAM_BOT_TOKEN: 'super_secret_bot_token' }
  );
  assert.equal(res.status, 200);
  const raw = await res.text();
  assert.equal(raw.includes('super_secret_bot_token'), false);
  const body = JSON.parse(raw);
  assert.equal(body.ok, true);
  assert.equal(body.mode, '24/7-cloudflare-worker');
  assert.equal(body.telegramConfigured, true);
});

test('registerTelegramWebhook rejects invalid secret_token characters cleanly', async () => {
  assert.equal(isValidTelegramSecretToken('valid_secret-123'), true);
  assert.equal(isValidTelegramSecretToken('bad secret!@#'), false);
  const res = await registerTelegramWebhook({ TELEGRAM_BOT_TOKEN: '123:abc', TELEGRAM_WEBHOOK_SECRET: 'has spaces!' });
  assert.equal(res.ok, false);
  assert.ok(String(res.webhook.reason).includes('invalid_secret_token_chars'));
});

test('registerTelegramCommands sets commands, web_app menu button, and ADMxTV profile metadata', async () => {
  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const method = String(url).split('/').pop();
    calls.push({ method, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 });
  };
  try {
    const res = await registerTelegramCommands({ TELEGRAM_BOT_TOKEN: '123:dummy' });
    assert.equal(res.ok, true);
    assert.deepEqual(
      calls.map((c) => c.method),
      ['setMyCommands', 'setMyCommands', 'setChatMenuButton', 'setMyName', 'setMyShortDescription', 'setMyDescription']
    );
    assert.equal(calls[2].body.menu_button.type, 'web_app');
    assert.equal(calls[2].body.menu_button.web_app.url, MINI_APP_URL);
    assert.equal(calls[3].body.name, 'ADMxTV');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Every reply button routes strictly to its matching command and cmd:lang refreshes keyboard', async () => {
  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const method = String(url).split('/').pop();
    calls.push({ method, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 42 } }), { status: 200 });
  };
  try {
    const expectations = [
      [REPLY_BTN_LABELS.en.tv, '/watch'],
      [REPLY_BTN_LABELS.en.apps, '/apps'],
      [REPLY_BTN_LABELS.en.streak, '/streak'],
      [REPLY_BTN_LABELS.en.help, '/help'],
      [REPLY_BTN_LABELS.en.lang, '/lang'],
      [REPLY_BTN_LABELS.en.admin, '/admin'],
    ];
    for (const [label, expectedCmd] of expectations) {
      const r = await handleRequest(
        new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            update_id: 10,
            message: { chat: { id: 123, type: 'private' }, from: { first_name: 'Arif' }, text: label }
          })
        }),
        { TELEGRAM_BOT_TOKEN: '123:dummy' }
      );
      assert.equal(r.status, 200);
      assert.equal((await r.json()).handled, expectedCmd);
    }

    const langRes = await handleRequest(
      new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          update_id: 11,
          callback_query: {
            id: 'cq_1',
            data: 'cmd:lang:en',
            from: { first_name: 'Arif' },
            message: { message_id: 42, chat: { id: 123, type: 'private' } }
          }
        })
      }),
      { TELEGRAM_BOT_TOKEN: '123:dummy' }
    );
    assert.equal(langRes.status, 200);
    const editCall = calls.find((c) => c.method === 'editMessageText');
    assert.ok(editCall && editCall.body.text.includes('Welcome, <b>Arif</b>!'));
    const kbRefresh = calls.find((c) => c.method === 'sendMessage' && c.body.reply_markup && c.body.reply_markup.keyboard);
    assert.ok(kbRefresh);
    assert.ok(kbRefresh.body.reply_markup.keyboard.flat().some((b) => b.text === REPLY_BTN_LABELS.en.tv));
  } finally {
    globalThis.fetch = origFetch;
  }
});

async function hmacHex(keyBytes, message) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

test('verifyTelegramLoginWidget accepts valid HMAC-SHA256 and blocks tampering or expiry', async () => {
  const botToken = '123456:TEST_BOT_TOKEN';
  const nowSec = 1797710000;
  const fields = {
    auth_date: String(nowSec - 60),
    first_name: 'Arif',
    id: '987654321',
    username: 'arif_dev'
  };
  const checkStr = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join('\n');
  const secretKey = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(botToken)));
  const hash = await hmacHex(secretKey, checkStr);

  const ok = await verifyTelegramLoginWidget({ ...fields, hash }, botToken, nowSec);
  assert.equal(ok.ok, true);
  assert.equal(ok.user.uid, 'tg_987654321');
  assert.equal(ok.user.username, 'arif_dev');

  const tampered = await verifyTelegramLoginWidget({ ...fields, id: '111111', hash }, botToken, nowSec);
  assert.equal(tampered.ok, false);

  const expired = await verifyTelegramLoginWidget({ ...fields, hash }, botToken, nowSec + 90000);
  assert.equal(expired.ok, false);
});

test('verifyTelegramWebAppInitData verifies WebAppData HMAC-SHA256 signature and rejects tampering', async () => {
  const botToken = '123456:TEST_BOT_TOKEN';
  const nowSec = 1797710000;
  const userJson = JSON.stringify({ id: 555666, first_name: 'Nadia', username: 'nadia' });
  const params = new URLSearchParams({ auth_date: String(nowSec - 30), query_id: 'AAH123', user: userJson });
  const sorted = Array.from(params.entries()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const checkStr = sorted.map(([k, v]) => `${k}=${v}`).join('\n');
  const webAppKey = new Uint8Array(
    await crypto.subtle.sign(
      'HMAC',
      await crypto.subtle.importKey('raw', new TextEncoder().encode('WebAppData'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
      new TextEncoder().encode(botToken)
    )
  );
  const hash = await hmacHex(webAppKey, checkStr);
  params.set('hash', hash);

  const ok = await verifyTelegramWebAppInitData(params.toString(), botToken, nowSec);
  assert.equal(ok.ok, true);
  assert.equal(ok.user.uid, 'tg_555666');

  params.set('user', JSON.stringify({ id: 999999, first_name: 'Hacker' }));
  const bad = await verifyTelegramWebAppInitData(params.toString(), botToken, nowSec);
  assert.equal(bad.ok, false);
});

test('mintFirebaseCustomToken signs verifiable RS256 JWT and strips privileged claims', async () => {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const b64 = btoa(String.fromCharCode(...pkcs8)).match(/.{1,64}/g).join('\n');
  const pem = `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----`;
  const sa = { project_id: 'p', client_email: 'svc@p.iam.gserviceaccount.com', private_key: pem };

  const token = await mintFirebaseCustomToken(sa, {
    uid: 'tg_555666',
    claims: { authProvider: 'telegram', admin: true, email_verified: true, email: 'fake@evil.com' }
  });
  const [h, p, s] = token.split('.');
  const b64UrlToBytes = (str) => {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
    const bin = atob(padded);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  };
  const validSig = await crypto.subtle.verify(
    { name: 'RSASSA-PKCS1-v1_5' },
    pair.publicKey,
    b64UrlToBytes(s),
    new TextEncoder().encode(`${h}.${p}`)
  );
  assert.equal(validSig, true);
  const payload = JSON.parse(new TextDecoder().decode(b64UrlToBytes(p)));
  assert.equal(payload.uid, 'tg_555666');
  assert.equal(payload.claims.authProvider, 'telegram');
  assert.equal(payload.claims.admin, undefined);
  assert.equal(payload.claims.email_verified, undefined);
  assert.equal(payload.claims.email, undefined);
});

test('/auth/telegram/config hides tokens and POST /auth/telegram guards missing secrets', async () => {
  const cfgRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/auth/telegram/config'),
    { TELEGRAM_BOT_USERNAME: '@ADMxTVBot' }
  );
  assert.equal(cfgRes.status, 200);
  const cfg = await cfgRes.json();
  assert.equal(cfg.botUsername, 'ADMxTVBot');
  assert.equal(cfg.enabled, false);

  const missingToken = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/auth/telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'webapp', initData: 'hash=0' })
    }),
    {}
  );
  assert.equal(missingToken.status, 503);
});

test('isAllowedTelegramRedirectUri enforces exact allowlist matching', () => {
  const env = {};
  assert.equal(isAllowedTelegramRedirectUri('https://axtv.xup.workers.dev/auth.html', env), true);
  assert.equal(isAllowedTelegramRedirectUri('https://axtv.pages.dev/auth.html', env), true);
  assert.equal(isAllowedTelegramRedirectUri('https://ipstv.xup.workers.dev/', env), true);
  assert.equal(isAllowedTelegramRedirectUri('https://evil.example/auth.html', env), false);
  assert.equal(isAllowedTelegramRedirectUri('https://axtv.xup.workers.dev/auth.html?extra=1', env), false);
  assert.equal(
    isAllowedTelegramRedirectUri('https://custom.example/cb', {
      TELEGRAM_OIDC_REDIRECT_URIS: 'https://custom.example/cb'
    }),
    true
  );
});

test('verifyTelegramOidcIdToken validates RS256 signature, issuer, audience, exp, and rejects tampering', async () => {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  const pubJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  pubJwk.kid = 'tg-test-kid-1';
  pubJwk.use = 'sig';
  pubJwk.alg = 'RS256';
  const jwksOverride = { keys: [pubJwk] };

  const b64u = (obj) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  const bytesToB64u = (bytes) =>
    btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');

  const signJwt = async (header, payload) => {
    const unsigned = `${b64u(header)}.${b64u(payload)}`;
    const sig = await crypto.subtle.sign(
      { name: 'RSASSA-PKCS1-v1_5' },
      pair.privateKey,
      new TextEncoder().encode(unsigned)
    );
    return `${unsigned}.${bytesToB64u(new Uint8Array(sig))}`;
  };

  const nowSec = 1797710000;
  const header = { alg: 'RS256', typ: 'JWT', kid: 'tg-test-kid-1' };
  const validPayload = {
    iss: 'https://oauth.telegram.org',
    aud: '7638585142',
    sub: '777888999',
    name: 'Tariq Hassan',
    preferred_username: 'tariq_dev',
    picture: 'https://t.me/i/userpic/320/tariq.jpg',
    iat: nowSec - 30,
    exp: nowSec + 600
  };

  const validJwt = await signJwt(header, validPayload);
  const ok = await verifyTelegramOidcIdToken(validJwt, '7638585142', { jwksOverride, nowSec });
  assert.equal(ok.ok, true);
  assert.equal(ok.user.uid, 'tg_777888999');
  assert.equal(ok.user.firstName, 'Tariq');
  assert.equal(ok.user.lastName, 'Hassan');
  assert.equal(ok.user.username, 'tariq_dev');

  const wrongAud = await signJwt(header, { ...validPayload, aud: '1111111111' });
  assert.equal((await verifyTelegramOidcIdToken(wrongAud, '7638585142', { jwksOverride, nowSec })).ok, false);

  const wrongIss = await signJwt(header, { ...validPayload, iss: 'https://evil.example' });
  assert.equal((await verifyTelegramOidcIdToken(wrongIss, '7638585142', { jwksOverride, nowSec })).ok, false);

  const expired = await signJwt(header, { ...validPayload, exp: nowSec - 60 });
  assert.equal((await verifyTelegramOidcIdToken(expired, '7638585142', { jwksOverride, nowSec })).ok, false);

  const parts = validJwt.split('.');
  const tampered = `${parts[0]}.${b64u({ ...validPayload, sub: '100000001' })}.${parts[2]}`;
  assert.equal((await verifyTelegramOidcIdToken(tampered, '7638585142', { jwksOverride, nowSec })).ok, false);
});

test('/auth/telegram/config exposes public OIDC client id without leaking secret and guards mode=oidc', async () => {
  const fakeSa = JSON.stringify({
    project_id: 'p',
    client_email: 'svc@p.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----'
  });

  const cfgRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/auth/telegram/config'),
    {
      TELEGRAM_OIDC_CLIENT_ID: '7638585142',
      TELEGRAM_OIDC_CLIENT_SECRET: 'SUPER_SECRET_OIDC_VALUE',
      FIREBASE_SERVICE_ACCOUNT: fakeSa
    }
  );
  assert.equal(cfgRes.status, 200);
  const rawCfg = await cfgRes.text();
  assert.equal(rawCfg.includes('SUPER_SECRET_OIDC_VALUE'), false);
  const cfg = JSON.parse(rawCfg);
  assert.equal(cfg.oidcClientId, '7638585142');
  assert.equal(cfg.oidcEnabled, true);
  assert.equal(cfg.signingAlgorithm, 'RS256');

  const missingSecret = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/auth/telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'oidc',
        code: 'abc',
        codeVerifier: 'a'.repeat(48),
        redirectUri: 'https://axtv.xup.workers.dev/auth.html'
      })
    }),
    {
      TELEGRAM_OIDC_CLIENT_ID: '7638585142',
      FIREBASE_SERVICE_ACCOUNT: fakeSa
    }
  );
  assert.equal(missingSecret.status, 503);

  const badRedirect = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/auth/telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'oidc',
        code: 'abc',
        codeVerifier: 'a'.repeat(48),
        redirectUri: 'https://evil.example/auth.html'
      })
    }),
    {
      TELEGRAM_OIDC_CLIENT_ID: '7638585142',
      TELEGRAM_OIDC_CLIENT_SECRET: 'SUPER_SECRET_OIDC_VALUE',
      FIREBASE_SERVICE_ACCOUNT: fakeSa
    }
  );
  assert.equal(badRedirect.status, 401);
});

test('adminRoutes RBAC hierarchy enforces owner > admin > moderator > analyst', () => {
  assert.equal(normalizeRole('OWNER'), 'owner');
  assert.equal(normalizeRole('unknown'), '');
  assert.equal(hasRequiredRole('owner', 'admin'), true);
  assert.equal(hasRequiredRole('admin', 'admin'), true);
  assert.equal(hasRequiredRole('moderator', 'admin'), false);
  assert.equal(hasRequiredRole('analyst', 'moderator'), false);
  assert.equal(hasRequiredRole('analyst', 'analyst'), true);
  assert.equal(hasRequiredRole('guest', 'analyst'), false);
});

test('isSafeHttpsVastUrl blocks SSRF targets and non-HTTPS schemes', () => {
  assert.equal(isSafeHttpsVastUrl('https://ads.example.com/vast.xml'), true);
  assert.equal(isSafeHttpsVastUrl('http://ads.example.com/vast.xml'), false);
  assert.equal(isSafeHttpsVastUrl('https://localhost/vast.xml'), false);
  assert.equal(isSafeHttpsVastUrl('https://127.0.0.1/vast.xml'), false);
  assert.equal(isSafeHttpsVastUrl('https://10.0.0.1/vast.xml'), false);
  assert.equal(isSafeHttpsVastUrl('https://192.168.1.5/vast.xml'), false);
  assert.equal(isSafeHttpsVastUrl('https://172.16.0.1/vast.xml'), false);
  assert.equal(isSafeHttpsVastUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafeHttpsVastUrl('https://[::1]/vast.xml'), false);
  assert.equal(isSafeHttpsVastUrl('https://internal.service.local/vast.xml'), false);
});

test('parseVastXmlSummary parses valid VAST metadata safely', () => {
  const xml = `
    <VAST version="4.2">
      <Ad id="1">
        <InLine>
          <Impression><![CDATA[https://track.example.com/imp]]></Impression>
          <Creatives>
            <Creative>
              <Linear>
                <Duration>00:00:15</Duration>
                <MediaFiles><MediaFile>https://cdn.example.com/ad.mp4</MediaFile></MediaFiles>
              </Linear>
            </Creative>
          </Creatives>
        </InLine>
      </Ad>
    </VAST>`;
  const summary = parseVastXmlSummary(xml);
  assert.equal(summary.isValidVast, true);
  assert.equal(summary.version, '4.2');
  assert.equal(summary.adCount, 1);
  assert.equal(summary.linearCount, 1);
  assert.equal(summary.mediaFileCount, 1);
  assert.equal(summary.impressionCount, 1);
  assert.equal(summary.duration, '00:00:15');
  assert.equal(summary.hasErrorTag, false);
});

test('validateAdsControlInput sorts providers and rejects invalid URLs or >12 providers', () => {
  const badUrl = validateAdsControlInput({
    providers: [{ name: 'Bad', url: 'http://127.0.0.1/vast.xml', priority: 1, enabled: true }]
  });
  assert.equal(badUrl.ok, false);

  const tooMany = validateAdsControlInput({
    providers: Array.from({ length: 13 }, (_, i) => ({
      name: `P${i}`,
      url: `https://ads${i}.example.com/vast.xml`,
      priority: i + 1,
      enabled: true
    }))
  });
  assert.equal(tooMany.ok, false);

  const ok = validateAdsControlInput({
    vastEnabled: true,
    waterfallEnabled: true,
    rewardedEnabled: false,
    frequencyCapPerHour: 100,
    cooldownMinutes: -5,
    adFreeRewardMinutes: 30,
    providers: [
      { name: 'Second', url: 'https://b.example.com/vast.xml', priority: 5, timeoutMs: 4000, enabled: true },
      { name: 'First', url: 'https://a.example.com/vast.xml', priority: 1, timeoutMs: 2500, enabled: true }
    ]
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.frequencyCapPerHour, 60);
  assert.equal(ok.value.cooldownMinutes, 0);
  assert.equal(ok.value.providers[0].name, 'First');
  assert.equal(ok.value.providers[1].name, 'Second');
});

test('validatePlatformConfigInput coerces flags and caps maintenanceMessage', () => {
  const ok = validatePlatformConfigInput({
    maintenanceMode: 1,
    maintenanceMessage: 'x'.repeat(300),
    registrationEnabled: false,
    publicStatusEnabled: true,
    telegramAlertsEnabled: true,
    aiAssistantEnabled: false
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.maintenanceMode, true);
  assert.equal(ok.value.maintenanceMessage.length, 240);
  assert.equal(ok.value.registrationEnabled, false);
});

test('handleAdminRoute blocks unauthorized users and enforces role limits on mutations', async () => {
  const jsonResponse = (body, status, headers) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
  const fsMock = {
    async getDocument(path) {
      if (path === 'admins/analyst_1') return { exists: true, data: () => ({ role: 'analyst' }) };
      return { exists: false, data: () => null };
    }
  };
  const common = {
    env: {},
    fs: fsMock,
    corsHeaders: {},
    jsonResponse,
    bootstrapEmail: 'hotgirlbybbc@gmail.com',
    telegramConfigured: false,
    loadStreakConfig: async () => DEFAULT_STREAK_CONFIG,
    emitAdminAlert: async () => {},
    writeAuditLog: async () => {},
    pushUserNotification: async () => {}
  };

  const denied403 = await handleAdminRoute({
    ...common,
    route: '/admin/overview',
    request: new Request('https://ipxtv.xup.workers.dev/admin/overview', { method: 'GET' }),
    body: {},
    decoded: { uid: 'stranger', email: 'x@y.com', email_verified: true },
    uid: 'stranger'
  });
  assert.equal(denied403.status, 403);

  const roleDenied = await handleAdminRoute({
    ...common,
    route: '/admin/platform-config',
    request: new Request('https://ipxtv.xup.workers.dev/admin/platform-config', { method: 'POST' }),
    body: { maintenanceMode: true },
    decoded: { uid: 'analyst_1', email: 'a@y.com', email_verified: true },
    uid: 'analyst_1'
  });
  assert.equal(roleDenied.status, 403);

  const ownerDeniedOnSelfRemove = await handleAdminRoute({
    ...common,
    route: '/admin/admins/remove',
    request: new Request('https://ipxtv.xup.workers.dev/admin/admins/remove', { method: 'POST' }),
    body: { targetUid: 'owner_uid' },
    decoded: { uid: 'owner_uid', email: 'hotgirlbybbc@gmail.com', email_verified: true },
    uid: 'owner_uid'
  });
  assert.equal(ownerDeniedOnSelfRemove.status, 400);
});

test('sanitizePublicAdsConfig exposes only enabled public HTTPS VAST providers sorted by priority', () => {
  const pub = sanitizePublicAdsConfig({
    vastEnabled: true,
    waterfallEnabled: true,
    rewardedEnabled: false,
    frequencyCapPerHour: 120,
    cooldownMinutes: 5,
    adFreeRewardMinutes: 20,
    providers: [
      { id: 'disabled', name: 'Paused', url: 'https://paused.example.com/v.xml', priority: 1, enabled: false },
      { id: 'ssrf', name: 'Bad', url: 'http://127.0.0.1/v.xml', priority: 2, enabled: true },
      { id: 'p2', name: 'Second', url: 'https://b.example.com/v.xml', priority: 4, timeoutMs: 6000, enabled: true },
      { id: 'p1', name: 'First', url: 'https://a.example.com/v.xml', priority: 2, timeoutMs: 3000, enabled: true }
    ]
  });
  assert.equal(pub.frequencyCapPerHour, 60);
  assert.equal(pub.providers.length, 2);
  assert.equal(pub.providers[0].id, 'p1');
  assert.equal(pub.providers[1].id, 'p2');
});

test('Telegram Bot enforces live maintenanceMode and publicStatusEnabled flags from Firestore', async () => {
  const sent = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    sent.push({ method: String(url).split('/').pop(), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 99 } }), { status: 200 });
  };
  const fsMock = {
    configured: true,
    async getDocument(path) {
      if (path === 'systemConfig/platform') {
        return {
          exists: true,
          data: () => ({
            maintenanceMode: true,
            maintenanceMessage: 'Upgrade in progress',
            publicStatusEnabled: false
          })
        };
      }
      return { exists: false, data: () => null };
    }
  };
  try {
    await handleTelegramUpdate(
      { message: { chat: { id: 123, type: 'private' }, from: { first_name: 'Arif' }, text: '/start' } },
      { TELEGRAM_BOT_TOKEN: '123:dummy' },
      fsMock
    );
    const startMsg = sent.find((c) => c.method === 'sendMessage' && String(c.body.text).includes('Upgrade in progress'));
    assert.ok(startMsg);

    sent.length = 0;
    await handleTelegramUpdate(
      { message: { chat: { id: 123, type: 'private' }, from: { first_name: 'Arif' }, text: '/status' } },
      { TELEGRAM_BOT_TOKEN: '123:dummy' },
      fsMock
    );
    const statusMsg = sent.find((c) => c.method === 'sendMessage');
    assert.ok(statusMsg && statusMsg.body.text.includes('সাময়িকভাবে বন্ধ'));
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('isMaintenanceActiveNow handles off, immediate, future, active, and expired windows', () => {
  const now = Date.UTC(2026, 11, 20, 12, 0, 0);
  assert.equal(isMaintenanceActiveNow({ maintenanceMode: false }, now), false);
  assert.equal(isMaintenanceActiveNow({ maintenanceMode: true, maintenanceStartMs: 0, maintenanceUntilMs: 0 }, now), true);
  assert.equal(isMaintenanceActiveNow({ maintenanceMode: true, maintenanceStartMs: now + 60000, maintenanceUntilMs: now + 3600000 }, now), false);
  assert.equal(isMaintenanceActiveNow({ maintenanceMode: true, maintenanceStartMs: now - 60000, maintenanceUntilMs: now + 3600000 }, now), true);
  assert.equal(isMaintenanceActiveNow({ maintenanceMode: true, maintenanceStartMs: now - 3600000, maintenanceUntilMs: now - 1000 }, now), false);
  assert.equal(isMaintenanceActiveNow({ maintenanceMode: true, maintenanceStartMs: now - 3600000, maintenanceUntilMs: now }, now), false);
});

test('validatePlatformConfigInput validates maintenanceStartMs and maintenanceUntilMs bounds', () => {
  const start = Date.UTC(2026, 11, 20, 14, 0, 0);
  const end = Date.UTC(2026, 11, 20, 16, 0, 0);

  const valid = validatePlatformConfigInput({
    maintenanceMode: true,
    maintenanceStartMs: start,
    maintenanceUntilMs: end
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.value.maintenanceStartMs, start);
  assert.equal(valid.value.maintenanceUntilMs, end);

  const invalidOrder = validatePlatformConfigInput({
    maintenanceMode: true,
    maintenanceStartMs: end,
    maintenanceUntilMs: start
  });
  assert.equal(invalidOrder.ok, false);
  assert.ok(String(invalidOrder.error).includes('after'));

  const cleared = validatePlatformConfigInput({
    maintenanceMode: true,
    maintenanceStartMs: 0,
    maintenanceUntilMs: 0
  });
  assert.equal(cleared.ok, true);
  assert.equal(cleared.value.maintenanceStartMs, 0);
  assert.equal(cleared.value.maintenanceUntilMs, 0);
});

test('Telegram Bot hides expired/future maintenance banner and includes ETA for active window', async () => {
  const sent = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    sent.push({ method: String(url).split('/').pop(), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 100 } }), { status: 200 });
  };
  const now = Date.now();
  const makeFs = (platform) => ({
    configured: true,
    async getDocument(path) {
      if (path === 'systemConfig/platform') return { exists: true, data: () => platform };
      return { exists: false, data: () => null };
    }
  });
  try {
    await handleTelegramUpdate(
      { message: { chat: { id: 123, type: 'private' }, from: { first_name: 'Arif' }, text: '/start' } },
      { TELEGRAM_BOT_TOKEN: '123:dummy' },
      makeFs({
        maintenanceMode: true,
        maintenanceMessage: 'Future update',
        maintenanceStartMs: now + 3600000,
        maintenanceUntilMs: now + 7200000
      })
    );
    assert.equal(sent.some((c) => String(c.body.text || '').includes('Future update')), false);

    sent.length = 0;
    await handleTelegramUpdate(
      { message: { chat: { id: 123, type: 'private' }, from: { first_name: 'Arif' }, text: '/start' } },
      { TELEGRAM_BOT_TOKEN: '123:dummy' },
      makeFs({
        maintenanceMode: true,
        maintenanceMessage: 'Old update',
        maintenanceStartMs: now - 7200000,
        maintenanceUntilMs: now - 1000
      })
    );
    assert.equal(sent.some((c) => String(c.body.text || '').includes('Old update')), false);

    sent.length = 0;
    await handleTelegramUpdate(
      { message: { chat: { id: 123, type: 'private' }, from: { first_name: 'Arif' }, text: '/start' } },
      { TELEGRAM_BOT_TOKEN: '123:dummy' },
      makeFs({
        maintenanceMode: true,
        maintenanceMessage: 'Active upgrade',
        maintenanceStartMs: now - 60000,
        maintenanceUntilMs: now + 5400000
      })
    );
    const activeMsg = sent.find((c) => String(c.body.text || '').includes('Active upgrade'));
    assert.ok(activeMsg);
    assert.ok(activeMsg.body.text.includes('আনুমানিক সময় বাকি') || activeMsg.body.text.includes('Estimated return in'));
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('ipxtv serves @ABsUP public status Web View for browsers while keeping /, /health, and /api/health JSON-compatible', async () => {
  const env = { TELEGRAM_BOT_TOKEN: 'secret-token', TELEGRAM_CHAT_ID: '12345' };

  // 1. Non-browser GET / (API clients / curl) STILL receives JSON exactly as before
  const apiRootRes = await handleRequest(new Request('https://ipxtv.xup.workers.dev/'), env);
  assert.equal(apiRootRes.status, 200);
  assert.match(apiRootRes.headers.get('content-type') || '', /application\/json/);
  const apiRootJson = await apiRootRes.json();
  assert.equal(apiRootJson.ok, true);
  assert.equal(apiRootJson.worker, 'ipxtv');
  assert.equal(apiRootJson.runtime, 'cloudflare-worker');

  // 2. GET /health ALWAYS returns JSON even when browser sends Accept: text/html
  const healthBrowserRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/health', {
      headers: { Accept: 'text/html,application/xhtml+xml' }
    }),
    env
  );
  assert.equal(healthBrowserRes.status, 200);
  assert.match(healthBrowserRes.headers.get('content-type') || '', /application\/json/);
  const healthJson = await healthBrowserRes.json();
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.worker, 'ipxtv');

  // 3. GET /?format=json returns JSON even for browsers
  const formatJsonRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/?format=json', {
      headers: { Accept: 'text/html' }
    }),
    env
  );
  assert.match(formatJsonRes.headers.get('content-type') || '', /application\/json/);

  // 4. GET /api/health returns live subsystem checks without exposing secrets
  const apiHealthRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/api/health', { headers: { Accept: 'application/json' } }),
    env
  );
  assert.equal(apiHealthRes.status, 200);
  const apiHealthJson = await apiHealthRes.json();
  assert.equal(apiHealthJson.ok, true);
  assert.equal(apiHealthJson.services.api, 'operational');
  assert.equal(apiHealthJson.services.edge, 'operational');
  assert.equal(apiHealthJson.services.storage, 'operational');
  assert.equal(JSON.stringify(apiHealthJson).includes('secret-token'), false);

  // 5. Browser GET / and GET /status return the 3D Tech Office Public Status HTML Web View
  assert.equal(OFFICE_STAFF_BLUEPRINT.length, 18);
  assert.equal(OFFICE_STAFF_BLUEPRINT.filter((w) => w.role === 'developer').length, 8);
  assert.equal(OFFICE_STAFF_BLUEPRINT.filter((w) => w.role === 'designer').length, 4);
  assert.equal(OFFICE_STAFF_BLUEPRINT.filter((w) => w.role === 'marketer').length, 3);
  assert.equal(OFFICE_STAFF_BLUEPRINT.filter((w) => w.role === 'support').length, 3);
  assert.ok(OFFICE_DESK_ISLANDS.length >= 5);
  assert.equal(OFFICE_BADGE_ANCHORS.length, 6);

  for (const url of ['https://ipxtv.xup.workers.dev/', 'https://ipxtv.xup.workers.dev/status']) {
    const htmlRes = await handleRequest(
      new Request(url, { headers: { Accept: 'text/html,application/xhtml+xml' } }),
      env
    );
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get('content-type') || '', /text\/html/);
    assert.equal(htmlRes.headers.get('vary'), 'Accept');
    const html = await htmlRes.text();
    assert.ok(html.includes('IPXTV CORE — Server Status'));
    assert.ok(html.includes('INSIDE THE IPXTV OFFICE'));
    assert.ok(html.includes('id="office-viewport"'));
    assert.ok(html.includes('id="office-gl"'));
    assert.ok(html.includes('id="office-fb"'));
    assert.ok(html.includes('18 Online'));
    assert.ok(html.includes('Office Stats'));
    assert.ok(html.includes('Developers'));
    assert.ok(html.includes('Designers'));
    assert.ok(html.includes('Marketers'));
    assert.ok(html.includes('Support'));
    assert.ok(html.includes('id="dock-play"'));
    assert.ok(html.includes('id="dock-pause"'));
    assert.ok(html.includes('id="dock-rotate"'));
    assert.ok(html.includes('id="dock-zoom"'));
    assert.ok(html.includes('id="dock-pan"'));
    assert.ok(html.includes('id="dock-auto"'));
    assert.ok(html.includes('Server Online'));
    assert.ok(html.includes('Team Sync'));
    assert.ok(html.includes('Coding...'));
    assert.ok(html.includes('Email Sent'));
    assert.ok(html.includes('Calling...'));
    assert.ok(html.includes('Telegram Reply'));
    assert.ok(html.includes('/api/health'));
    assert.equal(html.includes('secret-token'), false);
    assert.ok(html.includes('Server-Side Standards &amp; Safeguards'));
    assert.ok(html.includes('Public API &amp; Playlist Directory'));
    assert.ok(html.includes('SSR snapshot served'));
    assert.ok(html.includes('strict-csp-hsts') === false);
    assert.ok(html.includes('Strict CSP · HSTS'));
    assert.equal(html.includes('innerHTML'), false, 'Status HTML/JS must not contain innerHTML sinks');
    assert.equal(htmlRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(htmlRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(htmlRes.headers.get('referrer-policy'), 'no-referrer');
    assert.match(htmlRes.headers.get('strict-transport-security') || '', /max-age=31536000/);
    assert.match(htmlRes.headers.get('permissions-policy') || '', /camera=\(\)/);
    assert.match(htmlRes.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
    assert.match(htmlRes.headers.get('cache-control') || '', /no-store/);
    // Extract embedded <script> and verify valid JS syntax
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch, 'Expected inline script block');
    new Function(scriptMatch[1]);
  }

  // 6. Verify HEAD support returns 200 with empty body and proper Content-Type / security headers
  const headHtmlRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/', { method: 'HEAD', headers: { Accept: 'text/html' } }),
    env
  );
  assert.equal(headHtmlRes.status, 200);
  assert.equal(await headHtmlRes.text(), '');
  assert.match(headHtmlRes.headers.get('content-type') || '', /text\/html/);
  assert.equal(headHtmlRes.headers.get('x-frame-options'), 'DENY');

  const headJsonRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/health', { method: 'HEAD' }),
    env
  );
  assert.equal(headJsonRes.status, 200);
  assert.equal(await headJsonRes.text(), '');
  assert.match(headJsonRes.headers.get('content-type') || '', /application\/json/);

  // 7. Verify unsafe URL schemes in env links are sanitized to safe https defaults
  const unsafeEnvRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/', { headers: { Accept: 'text/html' } }),
    { ...env, PUBLIC_PORTAL_URL: 'javascript:alert(1)', ADMIN_PORTAL_URL: 'data:text/html,hi' }
  );
  const unsafeHtml = await unsafeEnvRes.text();
  assert.equal(unsafeHtml.includes('javascript:alert(1)'), false);
  assert.equal(unsafeHtml.includes('data:text/html,hi'), false);
  assert.ok(unsafeHtml.includes('https://axtv.xup.workers.dev'));
  assert.ok(unsafeHtml.includes('https://ipstv.xup.workers.dev'));

  // 8. Verify extended health payload metadata & cyber dashboard controls
  assert.equal(apiHealthJson.apiVersion, '2.0');
  assert.equal(apiHealthJson.ssrEnabled, true);
  assert.equal(apiHealthJson.contentNegotiation, true);
  assert.equal(apiHealthJson.securityPolicy, 'strict-csp-hsts');
  assert.ok(apiHealthJson.endpointCount >= 10);
  assert.ok(apiHealthJson.isolateMetrics && typeof apiHealthJson.isolateMetrics.estimatedDailyRequests === 'number');
  assert.equal(apiHealthJson.isolateMetrics.isEstimateDaily, true);
  assert.ok(apiHealthJson.securityPosture && apiHealthJson.securityPosture.scorePct >= 60);
  assert.ok(apiHealthJson.assetHealth && typeof apiHealthJson.assetHealth.serversPct === 'number');
  assert.ok(apiHealthJson.trafficSummary && typeof apiHealthJson.trafficSummary.isEstimate === 'boolean');

  const dashHtml = await (await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/', { headers: { Accept: 'text/html' } }),
    env
  )).text();
  for (const token of [
    'id="sidebar"',
    'id="theme-toggle"',
    'id="lang-toggle"',
    'id="poll-select"',
    'Live Network Topology',
    'data-node-id="core"',
    'data-node-id="cache"',
    'data-node-id="bot"',
    'id="insp-title"',
    'id="posture-score"',
    'id="ring-servers"',
    'id="ring-data"',
    'id="ring-auth"',
    'id="area-svg"',
    'id="req-bars"',
    'data-filter="protected"',
    'class="copy-btn"',
    'EST',
    'id="ecosystem"',
    'id="ipxtvInteractiveSvg"',
    'data-eco-filter="clients"',
    'data-eco-filter="edge"',
    'data-eco-filter="data"',
    'id="ecoMotionBtn"',
    'id="ecoTooltip"',
    'id="ecoDrawer"',
    'data-node="web_suite"',
    'data-node="tg_miniapp"',
    'data-node="android_tv"',
    'data-node="ipxtv_api"',
    'data-node="firestore_db"',
    'data-node="status_svgs"',
    'https://axtv.xup.workers.dev/live/interactive',
    'scroll-margin-top:80px',
    'isolation:isolate',
    '.office-stats{position:absolute;left:10px;top:10px;bottom:auto;',
    'id="ecoResetBtn"',
    'id="hero-edge-btn"',
    'data-hero-chip="est"',
    'data-kpi="latency"',
    'data-kpi="lastcheck"',
    'id="topo-motion-btn"',
    'id="insp-open-btn"',
    'id="posture-card"',
    'data-ring-group="servers"',
    'data-ring-group="data"',
    'data-ring-group="auth"',
    'data-service-key="api"',
    'data-service-key="storage"',
    'id="ep-search"',
    'id="ep-count"',
    'id="perf-probe-btn"',
    'id="req-detail"',
    'data-mon-action="est"',
    'id="inc-clear-btn"',
    'data-inc-filter="warn"',
    'data-sec-filter="active"',
    'data-sec-filter="pending"',
    'window.__IPXTV_DRAWER__'
  ]) {
    assert.ok(dashHtml.includes(token), `Dashboard HTML missing expected element: ${token}`);
  }
  assert.equal((dashHtml.match(/id="ecoDrawer"/g) || []).length, 1, 'Expected single root ecoDrawer');
  assert.equal((dashHtml.match(/id="ecoTooltip"/g) || []).length, 1, 'Expected single root ecoTooltip');
  assert.equal((dashHtml.match(/id="ecoBackdrop"/g) || []).length, 1, 'Expected single root ecoBackdrop');
  assert.equal((dashHtml.match(/class="sec-item /g) || []).length, 10, 'Expected all 10 security safeguards rendered');

  // 9. Standalone /live/interactive endpoint on ipxtv (GET + HEAD + CSP + zero innerHTML)
  const ecoRes = await handleRequest(new Request('https://ipxtv.xup.workers.dev/live/interactive'), env);
  assert.equal(ecoRes.status, 200);
  assert.match(ecoRes.headers.get('content-type') || '', /text\/html/);
  assert.equal(ecoRes.headers.get('x-frame-options'), 'DENY');
  assert.match(ecoRes.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
  const ecoHtml = await ecoRes.text();
  assert.ok(ecoHtml.includes('id="ipxtvInteractiveSvg"'));
  assert.ok(ecoHtml.includes('ADMxTV LIVE ECOSYSTEM MAP'));
  assert.equal(ecoHtml.includes('innerHTML'), false);
  assert.equal(ecoHtml.includes('secret-token'), false);
  const ecoScript = ecoHtml.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(ecoScript, 'Expected inline script block in /live/interactive');
  new Function(ecoScript[1]);

  const ecoHead = await handleRequest(new Request('https://ipxtv.xup.workers.dev/live/interactive', { method: 'HEAD' }), env);
  assert.equal(ecoHead.status, 200);
  assert.equal(await ecoHead.text(), '');
});

test('Telegram Bot Support button saves ticket, dispatches to Support topic with inline buttons, and syncs Admin replies', async () => {
  const { handleSupportRoute } = await import('./src/supportRoutes.js');
  assert.ok(BOT_COMMANDS.some((c) => c.command === 'support'));
  assert.ok(REPLY_BTN_LABELS.bn.support && REPLY_BTN_LABELS.en.support);
  assert.ok(buildMainMenuKeyboard('bn').inline_keyboard.flat().some((b) => b.callback_data === 'cmd:support:bn'));
  assert.ok(buildPersistentReplyKeyboard(false, 'bn').keyboard.flat().some((b) => b.text === REPLY_BTN_LABELS.bn.support));

  const docs = new Map([
    ['vaultDestinations/dest_sup', { label: '@ABsTV Support Group', chatId: '-1005944116929', syncMode: 'primary', enabled: true, threads: { support: 43 } }]
  ]);
  const fs = {
    configured: true,
    getDocument: async (p) => ({ exists: docs.has(p), id: p.split('/').pop(), data: () => docs.get(p) }),
    setDocument: async (p, d) => { docs.set(p, { ...d }); },
    updateDocument: async (p, d) => { docs.set(p, { ...(docs.get(p) || {}), ...d }); },
    deleteDocument: async (p) => { docs.delete(p); },
    runQuery: async ({ structuredQuery }) => {
      const col = structuredQuery.from[0].collectionId;
      return [...docs.entries()]
        .filter(([k]) => k.startsWith(`${col}/`))
        .map(([k, v]) => ({ name: `projects/p/databases/d/documents/${k}`, id: k.split('/').pop(), data: () => v }));
    }
  };
  const env = { TELEGRAM_BOT_TOKEN: '123456:TESTTOKENVALUE123456789', TELEGRAM_CHAT_ID: '-1005944116929' };
  const tgCalls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const method = String(url).split('/').pop();
    const payload = JSON.parse(init.body || '{}');
    tgCalls.push({ method, payload });
    if (method === 'getChatMember') {
      return new Response(JSON.stringify({ ok: true, result: { status: payload.user_id === 999 ? 'member' : 'administrator' } }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, result: { message_id: 500 + tgCalls.length, message_thread_id: payload.message_thread_id || 0 } }), { status: 200 });
  };

  try {
    // 1. User taps Bengali Support reply button
    const step1 = await handleTelegramUpdate(
      { message: { chat: { id: 12345, type: 'private' }, from: { id: 12345, first_name: 'Karim', username: 'karim_tv' }, text: REPLY_BTN_LABELS.bn.support } },
      env,
      fs
    );
    assert.equal(step1.ok, true);
    assert.equal(docs.get('telegramUserStates/12345').mode, 'awaiting_support');

    // 2. User writes their support issue (with HTML characters to verify escaping)
    const step2 = await handleTelegramUpdate(
      { message: { chat: { id: 12345, type: 'private' }, from: { id: 12345, first_name: 'Karim', username: 'karim_tv' }, text: 'লাইভ চ্যানেল <b>বাফার</b> করছে' } },
      env,
      fs
    );
    assert.equal(step2.handled, 'support_submitted');
    const ticketId = step2.ticketId;
    assert.ok(ticketId && ticketId.startsWith('st_'));

    const groupMsg = tgCalls.find((c) => c.method === 'sendMessage' && String(c.payload.chat_id) === '-1005944116929');
    assert.ok(groupMsg, 'Expected ticket card sent to Support group');
    assert.equal(groupMsg.payload.message_thread_id, 43);
    assert.ok(groupMsg.payload.text.includes('&lt;b&gt;বাফার&lt;/b&gt;'));
    const flatBtns = groupMsg.payload.reply_markup.inline_keyboard.flat();
    assert.ok(flatBtns.some((b) => b.callback_data === `sup:reply:${ticketId}`));
    assert.ok(flatBtns.some((b) => b.callback_data === `sup:close:${ticketId}`));
    assert.ok(flatBtns.some((b) => b.url === 'https://ipstv.xup.workers.dev/'));

    // 3. Admin lists ticket in Support Desk API
    const jsonResponse = (d, st = 200) => new Response(JSON.stringify(d), { status: st });
    const listRes = await handleSupportRoute({
      route: '/admin/support/tickets',
      request: new Request('https://ipxtv.xup.workers.dev/admin/support/tickets?status=all'),
      body: {},
      decoded: { email: 'admin@admxtv.app' },
      uid: 'admin1',
      env,
      fs,
      corsHeaders: {},
      jsonResponse,
      requireRole: () => null,
      writeAuditLog: async () => {}
    });
    const listJson = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listJson.counts.open, 1);
    assert.equal(listJson.tickets[0].id, ticketId);

    // 4. Admin replies via Admin Support Desk -> delivers DM & updates group card
    const replyRes = await handleSupportRoute({
      route: '/admin/support/reply',
      request: new Request('https://ipxtv.xup.workers.dev/admin/support/reply', { method: 'POST' }),
      body: { ticketId, message: 'সমস্যাটি চেক করা হচ্ছে, ধন্যবাদ!' },
      decoded: { email: 'admin@admxtv.app' },
      uid: 'admin1',
      env,
      fs,
      corsHeaders: {},
      jsonResponse,
      requireRole: () => null,
      writeAuditLog: async () => {}
    });
    const replyJson = await replyRes.json();
    assert.equal(replyJson.ok, true);
    assert.equal(replyJson.ticket.status, 'replied');
    assert.ok(tgCalls.some((c) => c.method === 'sendMessage' && String(c.payload.chat_id) === '12345' && c.payload.text.includes('সমস্যাটি চেক করা হচ্ছে')));
    assert.ok(tgCalls.some((c) => c.method === 'editMessageText' && String(c.payload.chat_id) === '-1005944116929' && c.payload.text.includes('REPLIED')));

    // 5. Non-admin member cannot close ticket from group inline button
    const nonAdminEnv = { TELEGRAM_BOT_TOKEN: '123456:TESTTOKENVALUE123456789' };
    const deniedCb = await handleTelegramUpdate(
      { callback_query: { id: 'cq1', from: { id: 999, first_name: 'Member' }, data: `sup:close:${ticketId}`, message: { chat: { id: -1005944116929, type: 'supergroup' }, message_id: 501 } } },
      nonAdminEnv,
      fs
    );
    assert.equal(deniedCb.denied, true);

    // 6. Authorized admin closes ticket from group inline button
    const closeCb = await handleTelegramUpdate(
      { callback_query: { id: 'cq2', from: { id: 777, first_name: 'Boss' }, data: `sup:close:${ticketId}`, message: { chat: { id: -1005944116929, type: 'supergroup' }, message_id: 501 } } },
      env,
      fs
    );
    assert.equal(closeCb.ok, true);
    assert.equal(docs.get(`supportTickets/${ticketId}`).status, 'closed');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('FAST hybridCache hits RAM/Redis, invalidates on write, times out cleanly, and hides secrets in /health', async () => {
  const {
    isRedisConfigured,
    clearRamCacheForTests,
    readHybridCache,
    writeHybridCache,
    invalidateHybridCache
  } = await import('./src/hybridCache.js');

  clearRamCacheForTests();
  assert.equal(isRedisConfigured({}), false);
  assert.equal(isRedisConfigured({ UPSTASH_REDIS_REST_URL: 'https://redis.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'upstash_secret_token_123456' }), true);

  const redisStore = new Map();
  let redisCalls = 0;
  const mockFetch = async (_url, init) => {
    redisCalls += 1;
    const args = JSON.parse(init.body || '[]');
    const cmd = args[0];
    if (cmd === 'SET') {
      redisStore.set(args[1], args[2]);
      return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
    }
    if (cmd === 'GET') {
      return new Response(JSON.stringify({ result: redisStore.get(args[1]) ?? null }), { status: 200 });
    }
    if (cmd === 'DEL') {
      for (const k of args.slice(1)) redisStore.delete(k);
      return new Response(JSON.stringify({ result: 1 }), { status: 200 });
    }
    return new Response(JSON.stringify({ result: null }), { status: 200 });
  };

  const redisEnv = {
    FIREBASE_PROJECT_ID: 'fast-test-proj',
    UPSTASH_REDIS_REST_URL: 'https://demo-redis.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'super_secret_redis_token_xyz'
  };

  // Miss -> Write -> Tier 1 RAM Hit -> Clear RAM -> Tier 2 Redis Hit -> Invalidate -> Miss
  const miss = await readHybridCache('cfg:v1', { env: redisEnv, fetchImpl: mockFetch });
  assert.equal(miss.hit, false);
  await writeHybridCache('cfg:v1', { fast: true, n: 1 }, { ttlSeconds: 60, env: redisEnv, fetchImpl: mockFetch });

  const ramHit = await readHybridCache('cfg:v1', { env: redisEnv, fetchImpl: mockFetch });
  assert.equal(ramHit.hit, true);
  assert.equal(ramHit.tier, 'ram');
  assert.deepEqual(ramHit.value, { fast: true, n: 1 });

  clearRamCacheForTests();
  const callsBeforeRedisRead = redisCalls;
  const redisHit = await readHybridCache('cfg:v1', { env: redisEnv, fetchImpl: mockFetch });
  assert.equal(redisHit.hit, true);
  assert.equal(redisHit.tier, 'redis');
  assert.deepEqual(redisHit.value, { fast: true, n: 1 });
  assert.equal(redisCalls, callsBeforeRedisRead + 1);

  await invalidateHybridCache(['cfg:v1'], { env: redisEnv, fetchImpl: mockFetch });
  const afterDel = await readHybridCache('cfg:v1', { env: redisEnv, fetchImpl: mockFetch });
  assert.equal(afterDel.hit, false);

  // Redis error/timeout must gracefully degrade to miss without throwing
  clearRamCacheForTests();
  const failFetch = async () => { throw new Error('ETIMEDOUT'); };
  const safeMiss = await readHybridCache('cfg:v1', { env: redisEnv, fetchImpl: failFetch });
  assert.equal(safeMiss.hit, false);

  // /health reports status boolean without leaking URL or token
  const healthRes = await handleRequest(new Request('https://ipxtv.xup.workers.dev/health'), redisEnv);
  assert.equal(healthRes.status, 200);
  const raw = await healthRes.text();
  assert.equal(raw.includes('super_secret_redis_token_xyz'), false);
  assert.equal(raw.includes('demo-redis.upstash.io'), false);
  const healthJson = JSON.parse(raw);
  assert.equal(healthJson.redisConfigured, true);
  assert.equal(healthJson.edgeCacheEnabled, typeof caches !== 'undefined');
});

test('FAST firestoreRest batchGet and batchSet chunk requests cleanly', async () => {
  const { createFirestoreClient } = await import('./src/firestoreRest.js');
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const b64 = btoa(String.fromCharCode(...pkcs8)).match(/.{1,64}/g).join('\n');
  const saRaw = JSON.stringify({
    project_id: 'fast-proj',
    client_email: 'svc@fast-proj.iam.gserviceaccount.com',
    private_key: `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----`
  });

  const rpcCalls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes('oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'mock-tok', expires_in: 3600 }), { status: 200 });
    }
    const body = JSON.parse(init?.body || '{}');
    rpcCalls.push({ url: u, body });
    if (u.endsWith(':batchGet')) {
      const rows = (body.documents || []).map((docName, idx) =>
        idx % 2 === 0
          ? { found: { name: docName, fields: { ok: { booleanValue: true } } } }
          : { missing: docName }
      );
      return new Response(JSON.stringify(rows), { status: 200 });
    }
    if (u.endsWith(':commit')) {
      return new Response(JSON.stringify({ writeResults: (body.writes || []).map(() => ({})) }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  };

  try {
    const fs = createFirestoreClient({ projectId: 'fast-proj', databaseId: '(default)', serviceAccountRaw: saRaw });
    // 105 docs -> must split into 2 batchGet calls (100 + 5)
    const getPaths = Array.from({ length: 105 }, (_, i) => `users/u${i}`);
    const fetched = await fs.batchGet(getPaths);
    assert.equal(fetched.length, 105);
    assert.equal(fetched[0].exists, true);
    assert.equal(fetched[1].exists, false);
    assert.equal(rpcCalls.filter((c) => c.url.endsWith(':batchGet')).length, 2);

    // 405 writes -> must split into 2 commit calls (400 + 5)
    const ops = Array.from({ length: 405 }, (_, i) => ({
      path: `roadmapItems/item_${i}`,
      data: { title: `Item ${i}` },
      merge: true
    }));
    await fs.batchSet(ops);
    const commits = rpcCalls.filter((c) => c.url.endsWith(':commit'));
    assert.equal(commits.length, 2);
    assert.equal(commits[0].body.writes.length, 400);
    assert.equal(commits[1].body.writes.length, 5);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('FAST admin, support, and roadmap list endpoints eliminate N+1 reads and paginate cleanly', async () => {
  const { handleSupportRoute } = await import('./src/supportRoutes.js');
  const { handleRoadmapRoute } = await import('./src/roadmapRoutes.js');

  let singleGetCalls = 0;
  let batchGetCalls = 0;
  const userDocs = [
    { id: 'u1', data: () => ({ displayName: 'Arif', email: 'arif@admxtv.app', lastSeenMs: 500 }) },
    { id: 'u2', data: () => ({ displayName: 'Nadia', email: 'nadia@admxtv.app', lastSeenMs: 400 }) },
    { id: 'u3', data: () => ({ displayName: 'Tariq', email: 'tariq@admxtv.app', lastSeenMs: 300 }) }
  ];
  const docsMap = new Map([
    ['users/u1/engagement/streak', { exists: true, id: 'streak', name: 'projects/p/databases/d/documents/users/u1/engagement/streak', data: () => ({ currentStreak: 5, longestStreak: 9, totalActiveDays: 12 }) }],
    ['users/u1/entitlements/adFree', { exists: true, id: 'adFree', name: 'projects/p/databases/d/documents/users/u1/entitlements/adFree', data: () => ({ isActive: true, expiresAtMs: Date.now() + 60000 }) }],
    ['supportTickets/st_1', { id: 'st_1', status: 'open', message: 'Stream glitch', updatedAtMs: 300 }],
    ['supportTickets/st_2', { id: 'st_2', status: 'closed', message: 'All fixed', updatedAtMs: 100 }],
    ['roadmapItems/rm_1', { id: 'rm_1', projectId: 'web', status: 'planned', priority: 'p1', updatedAtMs: 300 }],
    ['roadmapItems/rm_2', { id: 'rm_2', projectId: 'web', status: 'in_progress', priority: 'p0', updatedAtMs: 200 }],
    ['roadmapItems/rm_3', { id: 'rm_3', projectId: 'tv', status: 'done', priority: 'p2', updatedAtMs: 100 }]
  ]);

  const fsMock = {
    configured: true,
    async getDocument(p) {
      singleGetCalls += 1;
      return docsMap.get(p) || { exists: false, id: p.split('/').pop(), name: `projects/p/databases/d/documents/${p}`, data: () => null };
    },
    async batchGet(paths) {
      batchGetCalls += 1;
      return paths.map((p) => docsMap.get(p) || { exists: false, id: p.split('/').pop(), name: `projects/p/databases/d/documents/${p}`, data: () => null });
    },
    async runQuery({ structuredQuery }) {
      const col = structuredQuery?.from?.[0]?.collectionId;
      if (col === 'users') return userDocs;
      if (col === 'auditLogs') {
        return [
          { id: 'a1', data: () => ({ action: 'config_update', actorEmail: 'owner@admxtv.app', createdAtMs: 300 }) },
          { id: 'a2', data: () => ({ action: 'role_change', actorEmail: 'owner@admxtv.app', createdAtMs: 200 }) },
          { id: 'a3', data: () => ({ action: 'ticket_reply', actorEmail: 'admin@admxtv.app', createdAtMs: 100 }) }
        ];
      }
      if (col === 'live_event_logs') {
        return [
          { id: 'e1', data: () => ({ eventType: 'stream_play', createdAt: 300 }) },
          { id: 'e2', data: () => ({ eventType: 'page_view', createdAt: 200 }) },
          { id: 'e3', data: () => ({ eventType: 'download', createdAt: 100 }) }
        ];
      }
      if (col === 'supportTickets') {
        return [
          { id: 'st_1', data: () => docsMap.get('supportTickets/st_1') },
          { id: 'st_2', data: () => docsMap.get('supportTickets/st_2') }
        ];
      }
      if (col === 'roadmapItems') {
        return [
          { id: 'rm_1', data: () => docsMap.get('roadmapItems/rm_1') },
          { id: 'rm_2', data: () => docsMap.get('roadmapItems/rm_2') },
          { id: 'rm_3', data: () => docsMap.get('roadmapItems/rm_3') }
        ];
      }
      return [];
    }
  };

  const jsonResponse = (body, status = 200, headers = {}) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
  const baseAdminCtx = {
    env: {},
    fs: fsMock,
    corsHeaders: {},
    jsonResponse,
    bootstrapEmail: 'hotgirlbybbc@gmail.com',
    telegramConfigured: false,
    loadStreakConfig: async () => DEFAULT_STREAK_CONFIG,
    emitAdminAlert: async () => {},
    writeAuditLog: async () => {},
    pushUserNotification: async () => {}
  };

  // 1. /admin/users uses batchGet (not N+1 getDocument per user) & paginates cleanly
  singleGetCalls = 0;
  batchGetCalls = 0;
  const usersRes = await handleAdminRoute({
    ...baseAdminCtx,
    route: '/admin/users',
    request: new Request('https://ipxtv.xup.workers.dev/admin/users?limit=2&cursor=0'),
    body: {},
    decoded: { uid: 'owner1', email: 'hotgirlbybbc@gmail.com', email_verified: true },
    uid: 'owner1'
  });
  assert.equal(usersRes.status, 200);
  const usersJson = await usersRes.json();
  assert.equal(usersJson.users.length, 2);
  assert.equal(usersJson.total, 3);
  assert.equal(usersJson.hasMore, true);
  assert.equal(usersJson.nextCursor, 2);
  assert.equal(usersJson.users[0].currentStreak, 5);
  assert.equal(usersJson.users[0].adFreeActive, true);
  assert.equal(batchGetCalls, 2, 'Expected 2 batched reads (streak + entitlement) for user hydration');
  assert.ok(singleGetCalls <= 1, 'Must only read caller admin role doc, zero per-user getDocument N+1 calls');

  // 2. /admin/audit-logs pagination
  const auditRes = await handleAdminRoute({
    ...baseAdminCtx,
    route: '/admin/audit-logs',
    request: new Request('https://ipxtv.xup.workers.dev/admin/audit-logs?limit=2&cursor=1'),
    body: {},
    decoded: { uid: 'owner1', email: 'hotgirlbybbc@gmail.com', email_verified: true },
    uid: 'owner1'
  });
  const auditJson = await auditRes.json();
  assert.equal(auditJson.auditLogs.length, 2);
  assert.equal(auditJson.total, 3);
  assert.equal(auditJson.hasMore, false);

  // 3. /admin/events pagination
  const evRes = await handleAdminRoute({
    ...baseAdminCtx,
    route: '/admin/events',
    request: new Request('https://ipxtv.xup.workers.dev/admin/events?limit=1&cursor=0'),
    body: {},
    decoded: { uid: 'owner1', email: 'hotgirlbybbc@gmail.com', email_verified: true },
    uid: 'owner1'
  });
  const evJson = await evRes.json();
  assert.equal(evJson.liveEvents.length, 1);
  assert.equal(evJson.hasMore, true);
  assert.equal(evJson.nextCursor, 1);

  // 4. /admin/support/tickets pagination preserves counts
  const supRes = await handleSupportRoute({
    route: '/admin/support/tickets',
    request: new Request('https://ipxtv.xup.workers.dev/admin/support/tickets?status=all&limit=1&cursor=0'),
    body: {},
    decoded: { email: 'owner@admxtv.app' },
    uid: 'owner1',
    env: {},
    fs: fsMock,
    corsHeaders: {},
    jsonResponse,
    requireRole: () => null,
    writeAuditLog: async () => {}
  });
  const supJson = await supRes.json();
  assert.equal(supJson.tickets.length, 1);
  assert.equal(supJson.total, 2);
  assert.equal(supJson.hasMore, true);
  assert.equal(supJson.counts.open, 1);
  assert.equal(supJson.counts.closed, 1);

  // 5. /admin/roadmap/items pagination
  const rmRes = await handleRoadmapRoute({
    route: '/admin/roadmap/items',
    request: new Request('https://ipxtv.xup.workers.dev/admin/roadmap/items?projectId=web&limit=1&cursor=0'),
    body: {},
    decoded: { email: 'owner@admxtv.app' },
    uid: 'owner1',
    actorRole: 'owner',
    env: {},
    fs: fsMock,
    corsHeaders: {},
    jsonResponse,
    requireRole: () => null,
    writeAuditLog: async () => {},
    telegramConfigured: false
  });
  const rmJson = await rmRes.json();
  assert.equal(rmRes.status, 200);
  assert.equal(rmJson.items.length, 1);
  assert.equal(rmJson.total, 2);
  assert.equal(rmJson.hasMore, true);
  assert.equal(rmJson.nextCursor, 1);
});


