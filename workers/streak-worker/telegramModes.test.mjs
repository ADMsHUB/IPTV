import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ALL_ALLOWED_UPDATES,
  ENABLED_BOT_MODES,
  handleTelegramUpdate,
  registerTelegramWebhook,
} from './src/telegramBot.js';
import {
  resetPeerBotRateLimitsForTests,
  verifyGuardJoinFromMiniApp,
  sanitizeBotUsernamePrefix,
  buildManagedBotCandidate,
  findAvailableManagedBotUsername,
  deriveManagedBotWebhookSecret,
} from './src/telegramModes.js';
import { handleRequest } from './src/index.js';

function createMemoryFs() {
  const store = new Map();
  return {
    configured: true,
    store,
    async getDocument(path) {
      if (!store.has(path)) return { exists: false, data: () => null };
      const val = store.get(path);
      return { exists: true, id: path.split('/').pop(), data: () => ({ ...val }) };
    },
    async setDocument(path, data, opts = {}) {
      const prev = opts.merge && store.has(path) ? store.get(path) : {};
      store.set(path, { ...prev, ...data });
    },
    async runQuery({ structuredQuery }) {
      const col = structuredQuery?.from?.[0]?.collectionId;
      const where = structuredQuery?.where?.fieldFilter;
      const out = [];
      for (const [k, v] of store.entries()) {
        if (!k.startsWith(`${col}/`)) continue;
        if (where) {
          const field = where.field.fieldPath;
          const expected = where.value.stringValue;
          if (String(v[field] || '') !== String(expected)) continue;
        }
        out.push({ id: k.split('/').pop(), data: () => ({ ...v }) });
      }
      return out;
    },
  };
}

function mockTgFetch(calls) {
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith('https://api.telegram.org/')) {
      const method = u.split('/').pop();
      calls.push({ method, body: init && init.body ? JSON.parse(init.body) : {} });
      return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  return () => { globalThis.fetch = orig; };
}

test('registerTelegramWebhook subscribes to all 12 allowed_updates for every bot mode', async () => {
  const calls = [];
  const restore = mockTgFetch(calls);
  try {
    const res = await registerTelegramWebhook({ TELEGRAM_BOT_TOKEN: '123:tok' });
    assert.equal(res.ok, true);
    const setWh = calls.find((c) => c.method === 'setWebhook');
    assert.ok(setWh, 'must call setWebhook');
    for (const u of [
      'inline_query',
      'chosen_inline_result',
      'guest_message',
      'chat_join_request',
      'business_connection',
      'business_message',
      'managed_bot',
    ]) {
      assert.ok(setWh.body.allowed_updates.includes(u), `missing allowed_update: ${u}`);
    }
    assert.equal(setWh.body.allowed_updates.length, ALL_ALLOWED_UPDATES.length);
  } finally {
    restore();
  }
});

test('Inline Mode answers @ABsTVBOT queries including referral invite code shortcuts', async () => {
  const calls = [];
  const restore = mockTgFetch(calls);
  const fs = createMemoryFs();
  try {
    const res = await handleTelegramUpdate(
      { inline_query: { id: 'iq_1', query: 'ref AB12XY', from: { id: 101, language_code: 'en' } } },
      { TELEGRAM_BOT_TOKEN: '123:tok', TELEGRAM_BOT_USERNAME: 'ABsTVBOT' },
      fs
    );
    assert.equal(res.ok, true);
    assert.equal(res.handled, 'inline_query');
    const ans = calls.find((c) => c.method === 'answerInlineQuery');
    assert.ok(ans, 'must call answerInlineQuery');
    assert.equal(ans.body.inline_query_id, 'iq_1');
    assert.equal(ans.body.results[0].id, 'ref_AB12XY');
    assert.ok(ans.body.results[0].input_message_content.message_text.includes('AB12XY'));
  } finally {
    restore();
  }
});

test('Guest Chat Mode answers guest_message via answerGuestQuery without group membership', async () => {
  const calls = [];
  const restore = mockTgFetch(calls);
  try {
    const res = await handleTelegramUpdate(
      { guest_message: { guest_query_id: 'gq_99', text: '@ABsTVBOT status', from: { id: 202, language_code: 'en' } } },
      { TELEGRAM_BOT_TOKEN: '123:tok', TELEGRAM_BOT_USERNAME: 'ABsTVBOT' },
      createMemoryFs()
    );
    assert.equal(res.ok, true);
    assert.equal(res.handled, 'guest_message');
    const ans = calls.find((c) => c.method === 'answerGuestQuery');
    assert.ok(ans, 'must call answerGuestQuery');
    assert.equal(ans.body.guest_query_id, 'gq_99');
    assert.equal(ans.body.result.type, 'article');
  } finally {
    restore();
  }
});

test('Guard Mode queues join request, protects approve callback to admins, and approves via Mini App verify', async () => {
  const calls = [];
  const restore = mockTgFetch(calls);
  const fs = createMemoryFs();
  const env = { TELEGRAM_BOT_TOKEN: '123:tok', TELEGRAM_CHAT_ID: '77777' };
  try {
    const joinRes = await handleTelegramUpdate(
      {
        chat_join_request: {
          chat: { id: -10012345, title: 'ADMxTV VIP' },
          from: { id: 555, first_name: 'Rafi', username: 'rafi_tv' },
          user_chat_id: 555,
        },
      },
      env,
      fs
    );
    assert.equal(joinRes.handled, 'chat_join_request');
    assert.equal(fs.store.get('tgJoinRequests/-10012345_555').status, 'pending');
    assert.ok(calls.some((c) => c.method === 'sendMessage' && c.body.chat_id === '555' && JSON.stringify(c.body.reply_markup).includes('tab=guard')));
    assert.ok(calls.some((c) => c.method === 'sendMessage' && c.body.chat_id === '77777' && JSON.stringify(c.body.reply_markup).includes('guard:approve:-10012345:555')));

    // Non-admin cannot approve
    const denied = await handleTelegramUpdate(
      {
        callback_query: {
          id: 'cq_denied',
          from: { id: 999 },
          data: 'guard:approve:-10012345:555',
          message: { chat: { id: 999 }, message_id: 1 },
        },
      },
      env,
      fs
    );
    assert.equal(denied.denied, true);
    assert.equal(fs.store.get('tgJoinRequests/-10012345_555').status, 'pending');

    // Admin can approve
    const approved = await handleTelegramUpdate(
      {
        callback_query: {
          id: 'cq_ok',
          from: { id: 77777 },
          data: 'guard:approve:-10012345:555',
          message: { chat: { id: 77777 }, message_id: 2 },
        },
      },
      env,
      fs
    );
    assert.equal(approved.handled, 'guard:approve');
    assert.equal(fs.store.get('tgJoinRequests/-10012345_555').status, 'approved');
    assert.ok(calls.some((c) => c.method === 'approveChatJoinRequest' && c.body.user_id === 555));

    // Mini App guard verify helper handles already-approved & missing requests
    const already = await verifyGuardJoinFromMiniApp(fs, env, { chatId: '-10012345', verifiedUser: { telegramId: '555' } }, async () => ({ ok: true }));
    assert.equal(already.ok, true);
    assert.equal(already.alreadyApproved, true);

    const missing = await verifyGuardJoinFromMiniApp(fs, env, { chatId: '-10012345', verifiedUser: { telegramId: '888' } }, async () => ({ ok: true }));
    assert.equal(missing.ok, false);
    assert.equal(missing.status, 404);
  } finally {
    restore();
  }
});

test('Secretary Mode persists business_connection, replies only to triggers, and guards against owner self-loops', async () => {
  const calls = [];
  const restore = mockTgFetch(calls);
  const fs = createMemoryFs();
  const env = { TELEGRAM_BOT_TOKEN: '123:tok' };
  try {
    await handleTelegramUpdate(
      {
        business_connection: {
          id: 'bc_abc',
          user: { id: 3001 },
          user_chat_id: 3001,
          can_reply: true,
          is_enabled: true,
        },
      },
      env,
      fs
    );
    assert.equal(fs.store.get('tgBusinessConnections/bc_abc').isEnabled, true);

    // Owner sending !apps must NOT trigger self-loop reply
    const selfMsg = await handleTelegramUpdate(
      { business_message: { business_connection_id: 'bc_abc', chat: { id: 4001 }, from: { id: 3001 }, text: '!apps' } },
      env,
      fs
    );
    assert.equal(selfMsg.ignored, true);

    // Normal conversation text must be ignored
    const normal = await handleTelegramUpdate(
      { business_message: { business_connection_id: 'bc_abc', chat: { id: 4001 }, from: { id: 4001 }, text: 'hey friend' } },
      env,
      fs
    );
    assert.equal(normal.ignored, true);

    // Explicit trigger from visitor replies via business_connection_id
    const trig = await handleTelegramUpdate(
      { business_message: { business_connection_id: 'bc_abc', chat: { id: 4001 }, from: { id: 4001 }, text: '!apps' } },
      env,
      fs
    );
    assert.equal(trig.handled, 'business_message');
    assert.ok(calls.some((c) => c.method === 'sendMessage' && c.body.business_connection_id === 'bc_abc'));

    // Non-owner cannot toggle Secretary setting
    const denied = await handleTelegramUpdate(
      { callback_query: { id: 'sec_d', from: { id: 9999 }, data: 'sec:off:bc_abc' } },
      env,
      fs
    );
    assert.equal(denied.denied, true);

    // Owner can turn off auto-reply
    const off = await handleTelegramUpdate(
      { callback_query: { id: 'sec_o', from: { id: 3001 }, data: 'sec:off:bc_abc', message: { chat: { id: 3001 }, message_id: 5 } } },
      env,
      fs
    );
    assert.equal(off.autoReplyEnabled, false);
  } finally {
    restore();
  }
});

test('Bot Management Mode records managed_bot metadata safely and responds to /mybots', async () => {
  const calls = [];
  const restore = mockTgFetch(calls);
  const fs = createMemoryFs();
  const env = { TELEGRAM_BOT_TOKEN: '123:tok' };
  try {
    const reg = await handleTelegramUpdate(
      {
        managed_bot: {
          user: { id: 6001, first_name: 'Owner' },
          bot: { id: 7001, username: 'MySubBot', first_name: 'My Sub Bot' },
        },
      },
      env,
      fs
    );
    assert.equal(reg.handled, 'managed_bot');
    const saved = fs.store.get('tgManagedBots/7001');
    assert.equal(saved.ownerUserId, '6001');
    assert.equal(saved.token, undefined, 'must never persist raw bot tokens in plaintext');

    const myBotsRes = await handleTelegramUpdate(
      { message: { message_id: 9, chat: { id: 6001, type: 'private' }, from: { id: 6001, first_name: 'Owner' }, text: '/mybots' } },
      env,
      fs
    );
    assert.equal(myBotsRes.handled, '/mybots');
    assert.ok(calls.some((c) => c.method === 'sendMessage' && c.body.text.includes('@MySubBot')));
  } finally {
    restore();
  }
});

test('Bot-to-Bot Mode handles /ping, enforces self-loop protection, and rate-limits rapid chatter', async () => {
  resetPeerBotRateLimitsForTests();
  const calls = [];
  const restore = mockTgFetch(calls);
  const fs = createMemoryFs();
  const env = { TELEGRAM_BOT_TOKEN: '123:tok', TELEGRAM_BOT_USERNAME: 'ABsTVBOT' };
  try {
    // Self-message ignored
    const selfRes = await handleTelegramUpdate(
      { message: { message_id: 1, chat: { id: 100, type: 'private' }, from: { id: 9001, is_bot: true, username: 'ABsTVBOT' }, text: '/ping' } },
      env,
      fs
    );
    assert.equal(selfRes.ignored, true);

    // Valid peer bot /ping gets loop-guarded pong
    const peerRes = await handleTelegramUpdate(
      { message: { message_id: 2, chat: { id: -100999, type: 'supergroup' }, from: { id: 9002, is_bot: true, username: 'PartnerBot' }, text: '/ping@ABsTVBOT' } },
      env,
      fs
    );
    assert.equal(peerRes.handled, 'peer_bot:/ping');
    const sent = calls.find((c) => c.method === 'sendMessage');
    assert.ok(sent && sent.body.text.includes('pong') && sent.body.text.includes('\u200b'));

    // Immediate second ping from same bot is rate-limited
    const flood = await handleTelegramUpdate(
      { message: { message_id: 3, chat: { id: -100999, type: 'supergroup' }, from: { id: 9002, is_bot: true, username: 'PartnerBot' }, text: '/ping@ABsTVBOT' } },
      env,
      fs
    );
    assert.equal(flood.rateLimited, true);
  } finally {
    restore();
  }
});

test('GET /telegram/webhook exposes enabled modes without leaking secrets and Guard verify rejects invalid initData', async () => {
  const health = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/telegram/webhook', { method: 'GET' }),
    { TELEGRAM_BOT_TOKEN: 'secret_tok_999' }
  );
  const body = await health.json();
  assert.equal(body.ok, true);
  assert.deepEqual(body.modes, ENABLED_BOT_MODES);
  assert.equal(body.allowedUpdatesCount, ALL_ALLOWED_UPDATES.length);
  assert.equal(JSON.stringify(body).includes('secret_tok_999'), false);

  const badGuard = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/api/telegram/guard/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId: '-100123', initData: 'hash=0000' }),
    }),
    { TELEGRAM_BOT_TOKEN: 'secret_tok_999' }
  );
  assert.equal(badGuard.status, 401);
});

test('Managed Bot username sanitizer and candidate builder enforce <User>x<Num>Bot and 32-char Telegram limit', () => {
  assert.equal(sanitizeBotUsernamePrefix('@AR1SLAM'), 'AR1SLAM');
  assert.equal(buildManagedBotCandidate('AR1SLAM', 1), 'AR1SLAMx1Bot');
  assert.equal(sanitizeBotUsernamePrefix('123__bad-name!'), 'badname');
  assert.equal(sanitizeBotUsernamePrefix('123__bad__name!'), 'bad_name');
  assert.equal(sanitizeBotUsernamePrefix('', 'fallbackUser'), 'fallbackUser');
  assert.equal(sanitizeBotUsernamePrefix('999', ''), 'ADMx');

  const veryLong = buildManagedBotCandidate('VeryLongTelegramUsernameExceedingLimit', 42);
  assert.ok(veryLong.length <= 32 && veryLong.length >= 5);
  assert.ok(veryLong.endsWith('x42Bot'));
  assert.match(veryLong, /^[A-Za-z][A-Za-z0-9_]{4,31}$/);
});

test('findAvailableManagedBotUsername skips taken handles from Firestore and t.me and emits exact t.me/newbot URL', async () => {
  const fs = createMemoryFs();
  fs.store.set('tgManagedBots/1', { botId: '1', ownerUserId: '99', botUsername: 'AR1SLAMx1Bot' });

  const probed = [];
  const fakeFetch = async (url) => {
    probed.push(url);
    if (url === 'https://t.me/AR1SLAMx2Bot') {
      return { ok: true, async text() { return '<div class="tgme_page_title">Taken Bot</div>'; } };
    }
    return { ok: true, async text() { return '<html><body>If you have Telegram, you can contact</body></html>'; } };
  };

  const res = await findAvailableManagedBotUsername({
    username: 'AR1SLAM',
    firstName: 'AR1SLAM',
    userId: '5001',
    env: { TELEGRAM_BOT_USERNAME: 'ABsTVBOT' },
    fs,
    fetchFn: fakeFetch,
  });

  assert.equal(res.username, 'AR1SLAMx3Bot');
  assert.equal(res.number, 3);
  assert.equal(res.availability, 'available');
  assert.equal(
    res.createUrl,
    'https://t.me/newbot/ABsTVBOT/AR1SLAMx3Bot?name=AR1SLAM%20Bot'
  );
  assert.ok(!probed.includes('https://t.me/AR1SLAMx1Bot'), 'must skip Firestore-registered handle');
  assert.ok(probed.includes('https://t.me/AR1SLAMx2Bot'));
  assert.ok(probed.includes('https://t.me/AR1SLAMx3Bot'));
});

test('/newbot command emits t.me/newbot/ABsTVBOT button and mb:newname callback refreshes suggestion', async () => {
  const calls = [];
  const restore = mockTgFetch(calls);
  const fs = createMemoryFs();
  const env = { TELEGRAM_BOT_TOKEN: '123:tok', TELEGRAM_BOT_USERNAME: 'ABsTVBOT' };
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith('https://t.me/')) {
      return { ok: true, async text() { return '<html><body>available</body></html>'; } };
    }
    return origFetch(url, opts);
  };
  try {
    const newBotRes = await handleTelegramUpdate(
      { message: { message_id: 21, chat: { id: 6002, type: 'private' }, from: { id: 6002, username: 'AR1SLAM', first_name: 'AR1SLAM' }, text: '/newbot' } },
      env,
      fs
    );
    assert.equal(newBotRes.handled, '/newbot');
    const sent = calls.find((c) => c.method === 'sendMessage');
    assert.ok(sent);
    const createBtn = sent.body.reply_markup.inline_keyboard[0][0];
    assert.ok(createBtn.url.startsWith('https://t.me/newbot/ABsTVBOT/AR1SLAMx1Bot?name='));

    const rollRes = await handleTelegramUpdate(
      {
        callback_query: {
          id: 'cb_mb_1',
          from: { id: 6002, username: 'AR1SLAM', first_name: 'AR1SLAM' },
          data: 'mb:newname:2:en',
          message: { chat: { id: 6002 }, message_id: 22 },
        },
      },
      env,
      fs
    );
    assert.equal(rollRes.handled, 'mb:newname');
    assert.equal(rollRes.suggestion.username, 'AR1SLAMx2Bot');
    assert.ok(calls.some((c) => c.method === 'editMessageText' && c.body.text.includes('@AR1SLAMx2Bot')));
  } finally {
    globalThis.fetch = origFetch;
    restore();
  }
});

test('POST /api/telegram/managed-bots/suggest returns 401 without Telegram initData or Firebase token', async () => {
  const res = await handleRequest(
    new Request('https://ipxtv.xup.workers.dev/api/telegram/managed-bots/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ startFrom: 1 }),
    }),
    { TELEGRAM_BOT_TOKEN: 'secret_tok_999' }
  );
  assert.equal(res.status, 401);
});

test('Managed bot auto-connects child webhook via transient getManagedBotToken without storing raw token', async () => {
  const childToken = '7002:CHILD_SECRET_TOKEN_1234567890';
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith('https://api.telegram.org/')) {
      const botPart = u.split('/bot')[1] || '';
      const method = botPart.split('/')[1] || '';
      const isChild = botPart.startsWith(`${childToken}/`);
      const body = init && init.body ? JSON.parse(init.body) : {};
      calls.push({ isChild, method, body });
      if (method === 'getManagedBotToken') {
        return new Response(JSON.stringify({ ok: true, result: { token: childToken } }), { status: 200 });
      }
      if (method === 'getMe' && isChild) {
        return new Response(JSON.stringify({ ok: true, result: { id: 7002, is_bot: true, username: 'AR1SLAMx1Bot', first_name: 'AR1SLAM Bot' } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 });
    }
    return new Response('<html>available</html>', { status: 200 });
  };
  const fs = createMemoryFs();
  const env = { TELEGRAM_BOT_TOKEN: '123:MANAGER_TOKEN_1234567890', TELEGRAM_WEBHOOK_SECRET: 'mgr_wh_secret_abc' };

  try {
    // 1. managed_bot using "owner" field (and not "user") still connects cleanly
    const evRes = await handleTelegramUpdate(
      {
        managed_bot: {
          owner: { id: 8001, first_name: 'AR1SLAM', username: 'AR1SLAM' },
          bot: { id: 7002, username: 'AR1SLAMx1Bot', first_name: 'AR1SLAM Bot' },
        },
      },
      env,
      fs
    );
    assert.equal(evRes.handled, 'managed_bot');
    assert.equal(evRes.webhookConnected, true);

    const saved = fs.store.get('tgManagedBots/7002');
    assert.equal(saved.webhookConnected, true);
    assert.equal(JSON.stringify(saved).includes(childToken), false, 'child token must never be stored in Firestore');
    const childWh = calls.find((c) => c.isChild && c.method === 'setWebhook');
    assert.ok(childWh, 'must register webhook on child bot');
    assert.equal(childWh.body.url, 'https://ipxtv.xup.workers.dev/telegram/managed-webhook/7002');
    const expectedSecret = await deriveManagedBotWebhookSecret('7002', env);
    assert.equal(childWh.body.secret_token, expectedSecret);

    // 2. Child webhook endpoint enforces derived HMAC secret
    const badWh = await handleRequest(
      new Request('https://ipxtv.xup.workers.dev/telegram/managed-webhook/7002', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': 'wrong' },
        body: JSON.stringify({ message: { chat: { id: 9 }, from: { id: 9 }, text: '/start' } }),
      }),
      env
    );
    assert.equal(badWh.status, 401);

    const okWh = await handleRequest(
      new Request('https://ipxtv.xup.workers.dev/telegram/managed-webhook/7002', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': expectedSecret },
        body: JSON.stringify({ message: { chat: { id: 99 }, from: { id: 99 }, text: '/start' } }),
      }),
      env
    );
    assert.equal(okWh.status, 200);
    const okJson = await okWh.json();
    assert.equal(okJson.handled, 'managed_child:/start');
    assert.ok(calls.some((c) => c.isChild && c.method === 'sendMessage' && c.body.chat_id === 99));

    // 3. Non-owner cannot trigger mb:sync
    const denied = await handleTelegramUpdate(
      { callback_query: { id: 'sync_bad', from: { id: 9999 }, data: 'mb:sync:7002:en' } },
      env,
      fs
    );
    assert.equal(denied.denied, true);

    // 4. message.managed_bot_created service message also connects cleanly
    const createdRes = await handleTelegramUpdate(
      {
        message: {
          message_id: 50,
          chat: { id: 8001, type: 'private' },
          from: { id: 8001, first_name: 'AR1SLAM', username: 'AR1SLAM' },
          managed_bot_created: { bot: { id: 7002, username: 'AR1SLAMx1Bot', first_name: 'AR1SLAM Bot' } },
        },
      },
      env,
      fs
    );
    assert.equal(createdRes.handled, 'managed_bot');
    assert.equal(createdRes.webhookConnected, true);

    // 5. /connectbot reconnects an existing managed bot by ID
    const connRes = await handleTelegramUpdate(
      {
        message: {
          message_id: 51,
          chat: { id: 8001, type: 'private' },
          from: { id: 8001, first_name: 'AR1SLAM', username: 'AR1SLAM' },
          text: '/connectbot 7002',
        },
      },
      env,
      fs
    );
    assert.equal(connRes.handled, 'managed_bot');
    assert.equal(connRes.webhookConnected, true);
  } finally {
    globalThis.fetch = orig;
  }
});


