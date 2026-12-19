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
  BOT_COMMANDS,
  HUB_LINK_BUTTON,
  escHtml,
  verifyWebhookSecret,
  buildPersistentReplyKeyboard,
  buildMainMenuKeyboard,
  buildWelcomeMessage,
  buildHelpMessage,
  buildStreakMessage,
  isValidTelegramSecretToken,
  registerTelegramCommands,
  registerTelegramWebhook
} from './src/telegramBot.js';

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

test('telegram bot helpers escape HTML, expose expected commands/buttons, and gate /admin help', () => {
  assert.equal(escHtml('<script>"a&b"</script>'), '&lt;script&gt;&quot;a&amp;b&quot;&lt;/script&gt;');
  assert.ok(BOT_COMMANDS.some((c) => c.command === 'start'));
  assert.ok(BOT_COMMANDS.some((c) => c.command === 'status'));
  assert.ok(BOT_COMMANDS.some((c) => c.command === 'streak'));

  const welcome = buildWelcomeMessage('<script>alert(1)</script>');
  assert.equal(welcome.includes('<script>'), false);
  assert.ok(welcome.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(welcome.includes('স্বাগতম'));

  const welcomeEn = buildWelcomeMessage('AB', 'en');
  assert.ok(welcomeEn.includes('Welcome (<b>AB</b>), choose from the buttons below.'));

  const kb = buildMainMenuKeyboard('bn');
  const labels = kb.inline_keyboard.flat().map((b) => b.text);
  assert.ok(labels.some((l) => l.includes('Watch Live TV')));
  assert.ok(labels.some((l) => l.includes('Live Status')));
  assert.ok(labels.some((l) => l.includes('Streak Rewards')));
  assert.ok(labels.some((l) => l.includes('Change language')));

  const userReplyKb = buildPersistentReplyKeyboard(false);
  const userReplyLabels = userReplyKb.keyboard.flat().map((b) => b.text);
  assert.ok(userReplyLabels.includes(HUB_LINK_BUTTON));
  assert.equal(userReplyLabels.includes('🛡️ Admin Panel'), false);

  const adminReplyKb = buildPersistentReplyKeyboard(true);
  assert.ok(adminReplyKb.keyboard.flat().map((b) => b.text).includes('🛡️ Admin Panel'));

  const streakMsg = buildStreakMessage();
  assert.ok(streakMsg.includes('Day 1'));
  assert.ok(streakMsg.includes('Streak Freeze'));

  assert.equal(buildHelpMessage(false).includes('/admin'), false);
  assert.equal(buildHelpMessage(true).includes('/admin'), true);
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
  // No TELEGRAM_BOT_TOKEN provided in unit test env, so delivery gracefully reports false
  assert.equal(body.delivered, false);
});

test('POST /telegram/webhook ignores unknown non-command text gracefully', async () => {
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

test('registerTelegramCommands sets default + private scopes and persistent menu button', async () => {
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
      ['setMyCommands', 'setMyCommands', 'setChatMenuButton']
    );
    assert.equal(calls[0].body.scope.type, 'default');
    assert.equal(calls[1].body.scope.type, 'all_private_chats');
    assert.equal(calls[2].body.menu_button.type, 'commands');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('POST /telegram/webhook handles /menu and private chat text with welcome menu', async () => {
  const menuRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        update_id: 3,
        message: { chat: { id: 123, type: 'private' }, from: { first_name: 'Nadia' }, text: '/menu' }
      })
    }),
    {}
  );
  assert.equal(menuRes.status, 200);
  const menuBody = await menuRes.json();
  assert.equal(menuBody.handled, '/menu');
  assert.equal(menuBody.ignored, false);

  const privTextRes = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        update_id: 4,
        message: { chat: { id: 123, type: 'private' }, from: { first_name: 'Nadia' }, text: 'hi bot' }
      })
    }),
    {}
  );
  assert.equal(privTextRes.status, 200);
  const privBody = await privTextRes.json();
  assert.equal(privBody.ignored, false);
});

test('POST /telegram/webhook routes HUB_LINK_BUTTON and cmd:lang callback cleanly', async () => {
  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const method = String(url).split('/').pop();
    calls.push({ method, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 42 } }), { status: 200 });
  };
  try {
    const hubRes = await handleRequest(
      new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          update_id: 5,
          message: { chat: { id: 123, type: 'private' }, from: { first_name: 'AB' }, text: HUB_LINK_BUTTON }
        })
      }),
      { TELEGRAM_BOT_TOKEN: '123:dummy' }
    );
    assert.equal(hubRes.status, 200);
    assert.equal((await hubRes.json()).handled, '/watch');

    const langRes = await handleRequest(
      new Request('https://ipxtv.xup.workers.dev/telegram/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          update_id: 6,
          callback_query: {
            id: 'cq_1',
            data: 'cmd:lang:en',
            from: { first_name: 'AB' },
            message: { message_id: 42, chat: { id: 123, type: 'private' } }
          }
        })
      }),
      { TELEGRAM_BOT_TOKEN: '123:dummy' }
    );
    assert.equal(langRes.status, 200);
    const editCall = calls.find((c) => c.method === 'editMessageText');
    assert.ok(editCall);
    assert.ok(editCall.body.text.includes('Welcome (<b>AB</b>), choose from the buttons below.'));
  } finally {
    globalThis.fetch = origFetch;
  }
});



