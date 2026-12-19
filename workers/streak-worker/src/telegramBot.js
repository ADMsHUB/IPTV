import { DEFAULT_MILESTONES, toUtcDateKey } from './streakLogic.js';

const PORTAL_URL = 'https://axtv.xup.workers.dev/';
const WEB_PLAYER_URL = 'https://axtv.xup.workers.dev/WEB/';
const PAGES_MIRROR_URL = 'https://axtv.pages.dev/';
const APPS_URL = 'https://axtv.xup.workers.dev/APPs/';
const ADMIN_URL = 'https://ipstv.xup.workers.dev/';
const API_HEALTH_URL = 'https://ipxtv.xup.workers.dev/health';
const ADMIN_HEALTH_URL = 'https://ipstv.xup.workers.dev/__edge-health';
const COMMUNITY_URL = 'https://t.me/s/ABWEBS';

export const HUB_LINK_BUTTON = '🛡️ADMs⚙️HUB📡LINK🔗';

export const BOT_COMMANDS = [
  { command: 'start', description: 'স্বাগতম বার্তা ও মূল মেনু' },
  { command: 'watch', description: 'লাইভ টিভি ও ওয়েব প্লেয়ার লিংক' },
  { command: 'apps', description: 'Android, Desktop ও iOS ডাউনলোড' },
  { command: 'status', description: 'সার্ভার ও সাইটের লাইভ স্ট্যাটাস' },
  { command: 'streak', description: 'Daily Watch Streak ও রিওয়ার্ড নিয়ম' },
  { command: 'lang', description: 'Change language (বাংলা / English)' },
  { command: 'help', description: 'সব কমান্ড ও ব্যবহার নির্দেশিকা' },
  { command: 'id', description: 'আপনার Telegram Chat ID দেখুন' },
];

export function escHtml(input) {
  return String(input == null ? '' : input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function timingSafeEqualStr(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

export function verifyWebhookSecret(request, env) {
  const expected = String((env && env.TELEGRAM_WEBHOOK_SECRET) || '').trim();
  if (!expected) return true;
  const provided = String(request.headers.get('x-telegram-bot-api-secret-token') || '').trim();
  if (!provided) return false;
  return timingSafeEqualStr(expected, provided);
}

export function buildPersistentReplyKeyboard(isAdmin = false) {
  const keyboard = [
    [{ text: HUB_LINK_BUTTON }],
    [{ text: '📺 Watch Live TV' }, { text: '📱 Apps Download' }],
    [{ text: '📡 Live Status' }, { text: '🔥 Streak Rewards' }],
    [{ text: '🌐 Change language' }, { text: '❓ Help' }],
  ];
  if (isAdmin) {
    keyboard.push([{ text: '🛡️ Admin Panel' }]);
  }
  return {
    keyboard,
    resize_keyboard: true,
    is_persistent: true,
  };
}

export function buildMainMenuKeyboard(lang = 'bn') {
  const nextLang = lang === 'en' ? 'bn' : 'en';
  const langLabel = lang === 'en' ? 'Change language 🌐 (বাংলা)' : 'Change language 🌐';
  return {
    inline_keyboard: [
      [
        { text: '🛡️ ADMs⚙️HUB • Watch Live TV 🔗', url: WEB_PLAYER_URL },
      ],
      [
        { text: '🏠 Main Portal', url: PORTAL_URL },
        { text: '📱 Apps Download', url: APPS_URL },
      ],
      [
        { text: '📄 Pages Mirror', url: PAGES_MIRROR_URL },
        { text: '📢 Community', url: COMMUNITY_URL },
      ],
      [
        { text: '📡 Live Status', callback_data: `cmd:status:${lang}` },
        { text: '🔥 Streak Rewards', callback_data: `cmd:streak:${lang}` },
      ],
      [
        { text: langLabel, callback_data: `cmd:lang:${nextLang}` },
      ],
    ],
  };
}

function buildBackToMenuKeyboard(lang = 'bn') {
  return {
    inline_keyboard: [
      [
        { text: '📺 Watch Live TV', url: WEB_PLAYER_URL },
        { text: '📡 Refresh Status', callback_data: `cmd:status:${lang}` },
      ],
      [
        { text: '⬅️ Back to Menu', callback_data: `cmd:home:${lang}` },
        { text: '🌐 Language', callback_data: `cmd:lang:${lang === 'en' ? 'bn' : 'en'}` },
      ],
    ],
  };
}

export function buildWelcomeMessage(firstName, lang = 'bn') {
  const name = escHtml(String(firstName || (lang === 'en' ? 'User' : 'বন্ধু')).slice(0, 60));
  if (lang === 'en') {
    return [
      `<b>👑 ADMs⚡HUB🚀</b>`,
      `Welcome (<b>${name}</b>), choose from the buttons below.`,
    ].join('\n');
  }
  return [
    `<b>👑 ADMs⚡HUB🚀</b>`,
    `স্বাগতম (<b>${name}</b>), নিচের বাটনগুলো থেকে বেছে নিন।`,
  ].join('\n');
}

export function buildHelpMessage(isAdmin = false, lang = 'bn') {
  if (lang === 'en') {
    const lines = [
      `📖 <b>ADMxTV Bot Commands</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `/start — Welcome message &amp; main menu`,
      `/watch — Live TV &amp; Web Player links`,
      `/apps — Android, Desktop &amp; iOS downloads`,
      `/status — Live status &amp; latency check`,
      `/streak — Daily Watch Streak &amp; Ad-Free rules`,
      `/lang — Switch language (English / বাংলা)`,
      `/id — Show your Telegram Chat ID`,
      `/help — Show this command guide`,
    ];
    if (isAdmin) {
      lines.push(`/admin — Admin Overview &amp; Control Center (Admin only)`);
    }
    lines.push(``, `<i>Choose from the buttons below for instant access.</i>`);
    return lines.join('\n');
  }
  const lines = [
    `📖 <b>ADMxTV বট কমান্ড তালিকা</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `/start — স্বাগতম বার্তা ও মূল মেনু`,
    `/watch — লাইভ টিভি ও ওয়েব প্লেয়ার লিংক`,
    `/apps — Android, Desktop ও iOS অ্যাপ ডাউনলোড`,
    `/status — সব ডোমেইনের লাইভ স্ট্যাটাস ও লেটেন্সি`,
    `/streak — Daily Watch Streak ও Ad-Free রিওয়ার্ড নিয়ম`,
    `/lang — ভাষা পরিবর্তন (বাংলা / English)`,
    `/id — আপনার Telegram Chat ID দেখুন`,
    `/help — এই নির্দেশিকা বার্তাটি`,
  ];
  if (isAdmin) {
    lines.push(`/admin — অ্যাডমিন ওভারভিউ ও Control Center (শুধু অ্যাডমিন)`);
  }
  lines.push(``, `<i>নিচের যেকোনো বাটনে ট্যাপ করে দ্রুত ব্যবহার করুন।</i>`);
  return lines.join('\n');
}

export function buildWatchMessage(lang = 'bn') {
  if (lang === 'en') {
    return [
      `<b>${HUB_LINK_BUTTON}</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `• <b>Web Player:</b> Stream live channels in your browser`,
      `• <b>Main Portal:</b> Channels, updates &amp; feature hub`,
      `• <b>Mirror (Pages):</b> Fast backup access link`,
    ].join('\n');
  }
  return [
    `<b>${HUB_LINK_BUTTON}</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `• <b>Web Player:</b> সরাসরি ব্রাউজারে লাইভ চ্যানেল দেখুন`,
    `• <b>Main Portal:</b> চ্যানেল, আপডেট ও ফিচার তালিকা`,
    `• <b>Mirror (Pages):</b> বিকল্প দ্রুত অ্যাক্সেস লিংক`,
  ].join('\n');
}

export function buildAppsMessage(lang = 'bn') {
  if (lang === 'en') {
    return [
      `📱 <b>ADMxTV Multi-Platform Apps</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Tap <b>Apps Download</b> below to get the latest Android (APK / XAPK), Windows, macOS, Linux, and iOS builds.`,
    ].join('\n');
  }
  return [
    `📱 <b>ADMxTV মাল্টি-প্ল্যাটফর্ম অ্যাপস</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `Android (APK / XAPK), Windows, macOS, Linux ও iOS-এর সর্বশেষ সংস্করণ ডাউনলোড করতে নিচের <b>Apps Download</b> বাটনে ক্লিক করুন।`,
  ].join('\n');
}

export function buildStreakMessage(lang = 'bn') {
  const rows = DEFAULT_MILESTONES.map((m) => `• <b>Day ${m.day}:</b> ${escHtml(m.label)}`);
  if (lang === 'en') {
    return [
      `🔥 <b>Daily Watch Streak &amp; Ad-Free Rewards</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Watch actively for <b>5 minutes daily (UTC)</b> to keep your streak alive (includes 1 weekly <b>Streak Freeze</b>).`,
      ``,
      `<b>Milestone Rewards:</b>`,
      ...rows,
      ``,
      `💡 All rewards stack onto your active Ad-Free pass.`,
    ].join('\n');
  }
  return [
    `🔥 <b>Daily Watch Streak &amp; Ad-Free Rewards</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `প্রতিদিন (UTC) অ্যাপ খুলে মাত্র <b>৫ মিনিট সক্রিয়ভাবে ব্যবহার</b> করলেই স্বয়ংক্রিয়ভাবে আপনার Streak গণনা হয় (সপ্তাহে ১ বার <b>Streak Freeze</b> সুবিধা সহ)।`,
    ``,
    `<b>মাইলস্টোন রিওয়ার্ড:</b>`,
    ...rows,
    ``,
    `💡 সব রিওয়ার্ড পূর্ববর্তী সক্রিয় Ad-Free সময়ের সাথে যোগ (stack) হয়।`,
  ].join('\n');
}

async function probeUrl(url) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'manual', signal: controller.signal });
    const ms = Date.now() - start;
    const loc = String(res.headers.get('location') || '');
    if (res.status >= 300 && res.status < 400 && loc.includes('cloudflareaccess.com')) {
      return `🔒 <code>${res.status} Access</code> • <code>${ms}ms</code>`;
    }
    const ok = res.status >= 200 && res.status < 400;
    return `${ok ? '🟢' : '🟡'} <code>${res.status}</code> • <code>${ms}ms</code>`;
  } catch {
    return `🔴 <code>ERR</code> • <code>${Date.now() - start}ms</code>`;
  } finally {
    clearTimeout(timer);
  }
}

async function buildLiveStatusMessage() {
  const [pPortal, pPages, pApi, pAdmin] = await Promise.all([
    probeUrl(PORTAL_URL),
    probeUrl(PAGES_MIRROR_URL),
    probeUrl(API_HEALTH_URL),
    probeUrl(ADMIN_HEALTH_URL),
  ]);
  return [
    `📡 <b>ADMxTV লাইভ সার্ভার স্ট্যাটাস</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `• <b>axtv Portal:</b> ${pPortal}`,
    `• <b>axtv Pages:</b> ${pPages}`,
    `• <b>ipxtv API:</b> ${pApi}`,
    `• <b>ipstv Admin:</b> ${pAdmin}`,
    ``,
    `🕒 <code>${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC</code>`,
  ].join('\n');
}

async function buildAdminOverviewMessage(fs) {
  const todayUtc = toUtcDateKey(Date.now());
  let statsLine = '<i>Firestore সংযোগ প্রস্তুত হলে লাইভ পরিসংখ্যান দেখাবে।</i>';
  if (fs && fs.configured) {
    try {
      const docs = await fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'engagement', allDescendants: true }],
          limit: 100,
        },
      });
      let active = 0;
      let today = 0;
      for (const d of docs) {
        const data = d.data() || {};
        if (Number(data.currentStreak || 0) > 0) active += 1;
        if (data.lastCheckInDate === todayUtc) today += 1;
      }
      statsLine = `👥 <b>Tracked:</b> <code>${docs.length}</code>  •  🔥 <b>Active:</b> <code>${active}</code>  •  ✅ <b>Today:</b> <code>${today}</code>`;
    } catch {
      statsLine = '<i>লাইভ পরিসংখ্যান এই মুহূর্তে পড়া যায়নি।</i>';
    }
  }
  return [
    `🛡️ <b>ADMxTV অ্যাডমিন কন্ট্রোল সেন্টার</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    statsLine,
    `📅 UTC Date: <code>${escHtml(todayUtc)}</code>`,
  ].join('\n');
}

function isAdminChat(chatId, env) {
  const adminChatId = String((env && env.TELEGRAM_CHAT_ID) || '').trim();
  return Boolean(adminChatId) && String(chatId) === adminChatId;
}

async function tgApi(env, method, payload) {
  const token = String((env && env.TELEGRAM_BOT_TOKEN) || '').trim();
  if (!token) return { ok: false, reason: 'telegram_not_configured' };
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      return { ok: false, reason: String((json && json.description) || `http_${res.status}`).slice(0, 120) };
    }
    return { ok: true, result: json.result };
  } catch (err) {
    return { ok: false, reason: err && err.name === 'AbortError' ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

const TELEGRAM_SECRET_TOKEN_RE = /^[A-Za-z0-9_-]{1,256}$/;

export function isValidTelegramSecretToken(secret) {
  return TELEGRAM_SECRET_TOKEN_RE.test(String(secret || '').trim());
}

export async function registerTelegramCommands(env) {
  const defaultRes = await tgApi(env, 'setMyCommands', {
    commands: BOT_COMMANDS,
    scope: { type: 'default' },
  });
  const privateRes = await tgApi(env, 'setMyCommands', {
    commands: BOT_COMMANDS,
    scope: { type: 'all_private_chats' },
  });
  const menuButtonRes = await tgApi(env, 'setChatMenuButton', {
    menu_button: { type: 'commands' },
  });
  return {
    ok: defaultRes.ok && privateRes.ok && menuButtonRes.ok,
    defaultScope: defaultRes,
    privateScope: privateRes,
    menuButton: menuButtonRes,
    reason: defaultRes.reason || privateRes.reason || menuButtonRes.reason || null,
  };
}

export async function getTelegramWebhookStatus(env, expectedUrl = 'https://ipxtv.xup.workers.dev/telegram/webhook') {
  const info = await tgApi(env, 'getWebhookInfo', {});
  if (!info.ok || !info.result) {
    return { ok: false, reason: info.reason || 'unavailable' };
  }
  const r = info.result;
  return {
    ok: true,
    urlMatches: String(r.url || '') === expectedUrl,
    hasUrl: Boolean(r.url),
    pendingUpdateCount: Number(r.pending_update_count || 0),
    maxConnections: Number(r.max_connections || 0),
    lastErrorDate: Number(r.last_error_date || 0) || null,
    lastErrorMessage: r.last_error_message ? String(r.last_error_message).slice(0, 180) : null,
  };
}

export async function registerTelegramWebhook(env, webhookUrl = 'https://ipxtv.xup.workers.dev/telegram/webhook') {
  const payload = {
    url: webhookUrl,
    allowed_updates: ['message', 'callback_query'],
    max_connections: 40,
    drop_pending_updates: false,
  };
  const secret = String((env && env.TELEGRAM_WEBHOOK_SECRET) || '').trim();
  if (secret) {
    if (!isValidTelegramSecretToken(secret)) {
      return {
        ok: false,
        webhook: {
          ok: false,
          reason: 'invalid_secret_token_chars (allowed: A-Z, a-z, 0-9, _, -)',
        },
        commands: { ok: false, reason: 'skipped' },
      };
    }
    payload.secret_token = secret;
  }
  const wh = await tgApi(env, 'setWebhook', payload);
  const cmd = await registerTelegramCommands(env);
  const status = await getTelegramWebhookStatus(env, webhookUrl);
  return { ok: wh.ok && cmd.ok, webhook: wh, commands: cmd, status };
}

export async function handleTelegramUpdate(update, env, fs) {
  if (!update || typeof update !== 'object') {
    return { ok: true, ignored: true };
  }

  // Handle inline keyboard button taps
  if (update.callback_query) {
    const cq = update.callback_query;
    const rawData = String(cq.data || '');
    const parts = rawData.split(':');
    const action = `${parts[0] || ''}:${parts[1] || ''}`;
    const lang = parts[2] === 'en' ? 'en' : 'bn';
    const msg = cq.message || {};
    const chatId = msg.chat && msg.chat.id;
    const messageId = msg.message_id;
    const firstName = (cq.from && cq.from.first_name) || (lang === 'en' ? 'User' : 'বন্ধু');

    const toast = action === 'cmd:lang'
      ? (lang === 'en' ? 'Language set to English 🌐' : 'ভাষা বাংলায় সেট হয়েছে 🌐')
      : undefined;
    await tgApi(env, 'answerCallbackQuery', toast ? { callback_query_id: cq.id, text: toast } : { callback_query_id: cq.id });
    if (!chatId || !messageId) return { ok: true };

    let text = '';
    let markup = buildBackToMenuKeyboard(lang);
    if (action === 'cmd:home' || action === 'cmd:lang') {
      text = buildWelcomeMessage(firstName, lang);
      markup = buildMainMenuKeyboard(lang);
    } else if (action === 'cmd:status') {
      text = await buildLiveStatusMessage();
    } else if (action === 'cmd:streak') {
      text = buildStreakMessage(lang);
    } else if (action === 'cmd:help') {
      text = buildHelpMessage(isAdminChat(chatId, env), lang);
      markup = buildMainMenuKeyboard(lang);
    } else {
      return { ok: true, ignored: true };
    }

    await tgApi(env, 'editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: markup,
    });
    return { ok: true, handled: rawData };
  }

  // Handle bot slash commands & persistent reply-keyboard button taps
  const message = update.message;
  if (!message || !message.chat || typeof message.text !== 'string') {
    return { ok: true, ignored: true };
  }

  const chatId = message.chat.id;
  const firstName = (message.from && message.from.first_name) || 'বন্ধু';
  const rawText = message.text.trim();
  const rawCmd = rawText.split(/\s+/)[0].toLowerCase().split('@')[0];
  const admin = isAdminChat(chatId, env);
  const isPrivateChat = message.chat.type === 'private';

  // Map persistent reply keyboard buttons cleanly to actions
  let resolvedAction = rawCmd;
  if (rawText === HUB_LINK_BUTTON || /^🛡️\s*ADMs/i.test(rawText)) {
    resolvedAction = '/watch';
  } else if (rawText === '📺 Watch Live TV') {
    resolvedAction = '/watch';
  } else if (rawText === '📱 Apps Download') {
    resolvedAction = '/apps';
  } else if (rawText === '📡 Live Status') {
    resolvedAction = '/status';
  } else if (rawText === '🔥 Streak Rewards') {
    resolvedAction = '/streak';
  } else if (rawText === '🌐 Change language') {
    resolvedAction = '/lang';
  } else if (rawText === '❓ Help') {
    resolvedAction = '/help';
  } else if (rawText === '🛡️ Admin Panel') {
    resolvedAction = '/admin';
  }

  let text = '';
  let replyMarkup = buildMainMenuKeyboard('bn');
  let attachPersistentBar = false;

  if (resolvedAction === '/start' || resolvedAction === '/menu') {
    text = buildWelcomeMessage(firstName, 'bn');
    attachPersistentBar = isPrivateChat;
  } else if (resolvedAction === '/lang') {
    text = `<b>🌐 Choose language / ভাষা বেছে নিন</b>\n\nWelcome (<b>${escHtml(String(firstName).slice(0, 60))}</b>), choose from the buttons below.`;
    replyMarkup = {
      inline_keyboard: [
        [
          { text: '🇧🇩 বাংলা', callback_data: 'cmd:lang:bn' },
          { text: '🇺🇸 English', callback_data: 'cmd:lang:en' },
        ],
      ],
    };
  } else if (resolvedAction === '/help') {
    text = buildHelpMessage(admin, 'bn');
  } else if (resolvedAction === '/watch' || resolvedAction === '/live' || resolvedAction === '/links' || resolvedAction === '/hub') {
    text = buildWatchMessage('bn');
  } else if (resolvedAction === '/apps' || resolvedAction === '/download') {
    text = buildAppsMessage('bn');
  } else if (resolvedAction === '/streak') {
    text = buildStreakMessage('bn');
    replyMarkup = buildBackToMenuKeyboard('bn');
  } else if (resolvedAction === '/status') {
    text = await buildLiveStatusMessage();
    replyMarkup = buildBackToMenuKeyboard('bn');
  } else if (resolvedAction === '/id') {
    text = `🆔 <b>আপনার Telegram Chat ID:</b> <code>${escHtml(String(chatId))}</code>`;
    replyMarkup = buildBackToMenuKeyboard('bn');
  } else if (resolvedAction === '/admin') {
    if (!admin) {
      text = '⛔ এই কমান্ডটি শুধু অনুমোদিত অ্যাডমিনের জন্য সংরক্ষিত।';
      replyMarkup = buildBackToMenuKeyboard('bn');
    } else {
      text = await buildAdminOverviewMessage(fs);
      replyMarkup = {
        inline_keyboard: [
          [{ text: '🛡️ Open Admin Portal (ipstv)', url: ADMIN_URL }],
          [
            { text: '📡 Live Status', callback_data: 'cmd:status:bn' },
            { text: '⬅️ Menu', callback_data: 'cmd:home:bn' },
          ],
        ],
      };
    }
  } else if (isPrivateChat) {
    text = buildWelcomeMessage(firstName, 'bn');
    attachPersistentBar = true;
  } else {
    return { ok: true, ignored: true };
  }

  // On /start in private chat, activate the persistent bottom reply bar alongside the inline menu
  if (attachPersistentBar) {
    await tgApi(env, 'sendMessage', {
      chat_id: chatId,
      text: `<b>${HUB_LINK_BUTTON}</b>`,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: buildPersistentReplyKeyboard(admin),
    });
  }

  const res = await tgApi(env, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: replyMarkup,
  });
  return { ok: res.ok, handled: resolvedAction };
}
