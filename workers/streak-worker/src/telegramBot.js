import { DEFAULT_MILESTONES, toUtcDateKey } from './streakLogic.js';
import {
  loadVaultBotDocs,
  loadVaultArchives,
  loadVaultSettings,
  sanitizeBotForAdminView,
  runEncryptedVaultBackup
} from './vaultRoutes.js';
import {
  getUserBotState,
  setSupportAwaitingState,
  clearSupportAwaitingState,
  setAdminPendingReply,
  getAdminPendingReply,
  clearAdminPendingReply,
  isAuthorizedSupportResponder,
  submitSupportTicket,
  applySupportReply,
  applySupportStatus
} from './supportRoutes.js';
import { completeTelegramLinkFromBot } from './accountRoutes.js';
import {
  ALL_ALLOWED_UPDATES,
  ENABLED_BOT_MODES,
  handleInlineQuery,
  handleChosenInlineResult,
  handleGuestMessage,
  handleChatJoinRequest,
  handleGuardCallback,
  buildGuardQueueSummary,
  handleBusinessConnection,
  handleBusinessMessage,
  handleEditedBusinessMessage,
  handleDeletedBusinessMessages,
  buildSecretaryMenu,
  handleSecretaryCallback,
  handleManagedBotUpdate,
  handleManagedBotCreatedMessage,
  handleConnectManagedBotCommand,
  handleManagedBotWebhookUpdate,
  verifyManagedBotWebhookSecret,
  connectManagedBotWebhook,
  buildMyBotsView,
  handleManagedBotCallback,
  handlePeerBotMessage,
} from './telegramModes.js';

export {
  ALL_ALLOWED_UPDATES,
  ENABLED_BOT_MODES,
  verifyManagedBotWebhookSecret,
  connectManagedBotWebhook,
};

export async function dispatchManagedBotWebhookUpdate(botId, update, env, fs, opts = {}) {
  return handleManagedBotWebhookUpdate(botId, update, env, fs, tgApi, opts);
}

export const MINI_APP_URL = 'https://axtv.xup.workers.dev/TG/';
const MINI_APP_TV_URL = 'https://axtv.xup.workers.dev/TG/?tab=tv';
const MINI_APP_APPS_URL = 'https://axtv.xup.workers.dev/TG/?tab=apps';
const MINI_APP_STATUS_URL = 'https://axtv.xup.workers.dev/TG/?tab=streak';
const PORTAL_URL = 'https://axtv.xup.workers.dev/';
const WEB_PLAYER_URL = 'https://axtv.xup.workers.dev/WEB/';
const PAGES_MIRROR_URL = 'https://axtv.pages.dev/';
const APPS_URL = 'https://axtv.xup.workers.dev/APPs/';
const ADMIN_URL = 'https://ipstv.xup.workers.dev/';
const API_HEALTH_URL = 'https://ipxtv.xup.workers.dev/health';
const ADMIN_HEALTH_URL = 'https://ipstv.xup.workers.dev/__edge-health';
const COMMUNITY_URL = 'https://t.me/s/ABWEBS';

// Official ADMxTV Bot Profile Metadata (synced automatically via Bot API)
// Note: Telegram Bot API does not provide setMyPhoto; upload public/assets/tg-bot-avatar.jpg via @BotFather -> /setuserpic.
export const BOT_PROFILE = {
  name: 'ADMxTV',
  shortDescription:
    'Official ADMxTV Bot — Watch Live TV, Sports & Movies inside Telegram Mini App, get Apps & Daily Streak Rewards.',
  description: [
    '📺 ADMxTV — Live TV, Sports & Movies inside Telegram',
    '',
    '• Launch the ADMxTV Mini App right inside Telegram to stream live channels.',
    '• Download ADMxTV for Android, Windows, macOS, Linux & iOS.',
    '• Check live server status and Daily Watch Streak Ad-Free rewards.',
    '',
    'টেলিগ্রামের ভেতরেই সরাসরি লাইভ টিভি, খেলা ও মুভি দেখুন এবং সব অ্যাপ ডাউনলোড করুন। শুরু করতে নিচে Start চাপুন।',
  ].join('\n'),
};

export const BOT_COMMANDS = [
  { command: 'start', description: 'Welcome message & main menu' },
  { command: 'app', description: 'Open ADMxTV Mini App inside Telegram' },
  { command: 'watch', description: 'Watch Live TV (Mini App & Web Player)' },
  { command: 'apps', description: 'Download Android, Desktop & iOS apps' },
  { command: 'status', description: 'Check live server status & latency' },
  { command: 'streak', description: 'Daily Watch Streak & Ad-Free rewards' },
  { command: 'ref', description: 'Refer & Earn Rewards (Invite link)' },
  { command: 'lang', description: 'Switch language (বাংলা / English)' },
  { command: 'support', description: 'Contact Support (send message to team)' },
  { command: 'secretary', description: 'Secretary / Chat Automation settings' },
  { command: 'newbot', description: 'Create your own managed bot via @ABsTVBOT' },
  { command: 'mybots', description: 'View & create your managed child bots' },
  { command: 'connectbot', description: 'Connect or re-sync an existing managed bot' },
  { command: 'guard', description: 'Group Guard join-request queue (Admin)' },
  { command: 'help', description: 'View all commands & guide' },
  { command: 'id', description: 'Show your Telegram Chat ID' },
];

export const REPLY_BTN_LABELS = {
  bn: {
    miniApp: '📺 Open Mini App',
    tv: '🎬 লাইভ টিভি',
    apps: '📱 অ্যাপস',
    status: '📡 সার্ভার স্ট্যাটাস',
    streak: '🔥 স্ট্রিক রিওয়ার্ড',
    support: '🎧 সাপোর্ট',
    lang: '🌐 ভাষা / Language',
    help: '❓ সাহায্য',
    admin: '🛡️ অ্যাডমিন প্যানেল',
  },
  en: {
    miniApp: '📺 Open Mini App',
    tv: '🎬 Live TV',
    apps: '📱 Apps',
    status: '📡 Server Status',
    streak: '🔥 Streak Rewards',
    support: '🎧 Support',
    lang: '🌐 Language / ভাষা',
    help: '❓ Help',
    admin: '🛡️ Admin Panel',
  },
};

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

export function buildPersistentReplyKeyboard(isAdmin = false, lang = 'bn') {
  const L = REPLY_BTN_LABELS[lang === 'en' ? 'en' : 'bn'];
  const keyboard = [
    [{ text: L.miniApp, web_app: { url: MINI_APP_URL } }],
    [{ text: L.tv }, { text: L.apps }],
    [{ text: L.status }, { text: L.streak }],
    [{ text: L.support }, { text: L.help }],
    [{ text: L.lang }],
  ];
  if (isAdmin) {
    keyboard.push([{ text: L.admin }]);
  }
  return {
    keyboard,
    resize_keyboard: true,
    is_persistent: true,
  };
}

export function buildMainMenuKeyboard(lang = 'bn') {
  const isEn = lang === 'en';
  const nextLang = isEn ? 'bn' : 'en';
  return {
    inline_keyboard: [
      [{ text: isEn ? '🚀 Open ADMxTV Mini App' : '🚀 ADMxTV মিনি অ্যাপ খুলুন', web_app: { url: MINI_APP_URL } }],
      [
        { text: isEn ? '📺 Live TV' : '📺 লাইভ টিভি', web_app: { url: MINI_APP_TV_URL } },
        { text: isEn ? '📱 Apps' : '📱 অ্যাপস', web_app: { url: MINI_APP_APPS_URL } },
      ],
      [
        { text: isEn ? '🏠 Main Portal' : '🏠 মেইন পোর্টাল', url: PORTAL_URL },
        { text: isEn ? '📄 Pages Mirror' : '📄 মিরর সাইট', url: PAGES_MIRROR_URL },
      ],
      [
        { text: isEn ? '📡 Server Status' : '📡 সার্ভার স্ট্যাটাস', callback_data: `cmd:status:${lang}` },
        { text: isEn ? '🔥 Streak Rewards' : '🔥 স্ট্রিক রিওয়ার্ড', callback_data: `cmd:streak:${lang}` },
      ],
      [
        { text: isEn ? '🎧 Support' : '🎧 সাপোর্ট', callback_data: `cmd:support:${lang}` },
        { text: isEn ? '📢 Community' : '📢 কমিউনিটি', url: COMMUNITY_URL },
      ],
      [
        { text: isEn ? '❓ Help' : '❓ সাহায্য', callback_data: `cmd:help:${lang}` },
        { text: isEn ? '🌐 Change language (বাংলা)' : '🌐 Change language (English)', callback_data: `cmd:lang:${nextLang}` },
      ],
    ],
  };
}

function buildMiniAppActionKeyboard(primaryLabel, primaryUrl, browserLabel, browserUrl, lang = 'bn') {
  return {
    inline_keyboard: [
      [{ text: primaryLabel, web_app: { url: primaryUrl } }],
      [{ text: browserLabel, url: browserUrl }],
      [
        { text: lang === 'en' ? '⬅️ Back to Menu' : '⬅️ মূল মেনু', callback_data: `cmd:home:${lang}` },
        { text: '🌐 Language', callback_data: `cmd:lang:${lang === 'en' ? 'bn' : 'en'}` },
      ],
    ],
  };
}

function buildBackToMenuKeyboard(lang = 'bn') {
  return {
    inline_keyboard: [
      [
        { text: lang === 'en' ? '📺 Open Mini App' : '📺 মিনি অ্যাপ খুলুন', web_app: { url: MINI_APP_STATUS_URL } },
        { text: lang === 'en' ? '📡 Refresh Status' : '📡 রিফ্রেশ স্ট্যাটাস', callback_data: `cmd:status:${lang}` },
      ],
      [
        { text: lang === 'en' ? '⬅️ Back to Menu' : '⬅️ মূল মেনু', callback_data: `cmd:home:${lang}` },
        { text: '🌐 Language', callback_data: `cmd:lang:${lang === 'en' ? 'bn' : 'en'}` },
      ],
    ],
  };
}

export function buildWelcomeMessage(firstName, lang = 'bn') {
  const name = escHtml(String(firstName || (lang === 'en' ? 'User' : 'বন্ধু')).slice(0, 60));
  if (lang === 'en') {
    return [
      `📺 <b>ADMxTV — Official Bot</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Welcome, <b>${name}</b>!`,
      `Watch Live TV, Sports &amp; Movies directly inside Telegram using the <b>ADMxTV Mini App</b>.`,
      ``,
      `Choose an option from the buttons below:`,
    ].join('\n');
  }
  return [
    `📺 <b>ADMxTV — অফিসিয়াল বট</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `স্বাগতম, <b>${name}</b>!`,
    `টেলিগ্রামের ভেতরেই সরাসরি লাইভ টিভি, খেলা ও মুভি দেখুন অফিসিয়াল <b>ADMxTV Mini App</b>-এ।`,
    ``,
    `নিচের বাটনগুলো থেকে আপনার পছন্দের অপশন বেছে নিন:`,
  ].join('\n');
}

export function buildMiniAppMessage(lang = 'bn') {
  if (lang === 'en') {
    return [
      `🚀 <b>ADMxTV Telegram Mini App</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Stream Live TV channels, browse multi-platform downloads, and check server health without leaving Telegram.`,
    ].join('\n');
  }
  return [
    `🚀 <b>ADMxTV টেলিগ্রাম মিনি অ্যাপ</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `টেলিগ্রাম থেকে বের না হয়েই সরাসরি লাইভ টিভি দেখুন, অ্যাপ ডাউনলোড করুন এবং সার্ভার স্ট্যাটাস চেক করুন।`,
  ].join('\n');
}

export function buildHelpMessage(isAdmin = false, lang = 'bn') {
  if (lang === 'en') {
    const lines = [
      `📖 <b>ADMxTV Bot Commands</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `/start — Welcome message &amp; main menu`,
      `/app — Open ADMxTV Mini App inside Telegram`,
      `/watch — Watch Live TV (Mini App &amp; Web Player)`,
      `/apps — Android, Desktop &amp; iOS downloads`,
      `/status — Live status &amp; latency check`,
      `/streak — Daily Watch Streak &amp; Ad-Free rules`,
      `/support — Send a message to the ADMxTV Support Team`,
      `/secretary — Configure Secretary / Chat Automation triggers`,
      `/newbot — Create your own managed bot via @ABsTVBOT`,
      `/mybots — View bots created under Bot Management Mode`,
      `/lang — Switch language (English / বাংলা)`,
      `/id — Show your Telegram Chat ID`,
      `/help — Show this command guide`,
      ``,
      `<b>Modes Enabled:</b> Inline (@ABsTVBOT), Guest Chat, Guard Gate, Secretary, Bot Management &amp; Bot-to-Bot (/ping, /status).`,
    ];
    if (isAdmin) {
      lines.push(`/guard — View Group Guard join-request queue (Admin only)`);
      lines.push(`/admin — Admin Overview &amp; Control Center (Admin only)`);
    }
    return lines.join('\n');
  }
  const lines = [
    `📖 <b>ADMxTV বট কমান্ড তালিকা</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `/start — স্বাগতম বার্তা ও মূল মেনু`,
    `/app — টেলিগ্রামের ভেতরে ADMxTV মিনি অ্যাপ খুলুন`,
    `/watch — লাইভ টিভি (মিনি অ্যাপ ও ওয়েব প্লেয়ার)`,
    `/apps — Android, Desktop ও iOS অ্যাপ ডাউনলোড`,
    `/status — সব সার্ভারের লাইভ স্ট্যাটাস ও লেটেন্সি`,
    `/streak — Daily Watch Streak ও Ad-Free রিওয়ার্ড নিয়ম`,
    `/support — সাপোর্ট টিমে সরাসরি মেসেজ পাঠান`,
    `/secretary — Secretary / অটো-রিপ্লাই সেটিংস`,
    `/newbot — @ABsTVBOT দিয়ে নিজের ম্যানেজড বট তৈরি করুন`,
    `/mybots — Bot Management-এ যুক্ত বট তালিকা`,
    `/lang — ভাষা পরিবর্তন (বাংলা / English)`,
    `/id — আপনার Telegram Chat ID দেখুন`,
    `/help — এই নির্দেশিকা বার্তাটি`,
    ``,
    `<b>চালু থাকা মোডসমূহ:</b> Inline (@ABsTVBOT), Guest Chat, Guard Gate, Secretary, Bot Management ও Bot-to-Bot (/ping, /status)।`,
  ];
  if (isAdmin) {
    lines.push(`/guard — গ্রুপ Guard জয়েন রিকোয়েস্ট কিউ (শুধু অ্যাডমিন)`);
    lines.push(`/admin — অ্যাডমিন ওভারভিউ ও Control Center (শুধু অ্যাডমিন)`);
  }
  return lines.join('\n');
}

export function buildSupportPromptMessage(lang = 'bn') {
  if (lang === 'en') {
    return [
      `🎧 <b>ADMxTV Support Desk</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Please type your question, bug report, or feedback below. Our team will receive it immediately in the <b>Admin Support Desk</b> and <b>Support Group</b>, and reply right here.`,
    ].join('\n');
  }
  return [
    `🎧 <b>ADMxTV সাপোর্ট ডেস্ক</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `আপনার সমস্যা, প্রশ্ন বা মতামত নিচে লিখুন। আপনার মেসেজটি সাথে সাথে <b>অ্যাডমিন সাপোর্ট সেকশন</b> এবং <b>সাপোর্ট গ্রুপে</b> পৌঁছে যাবে এবং আমরা এখানেই উত্তর দেব।`,
  ].join('\n');
}

function buildSupportCancelKeyboard(lang = 'bn') {
  return {
    inline_keyboard: [[
      { text: lang === 'en' ? '❌ Cancel' : '❌ বাতিল করুন', callback_data: `cmd:cancel_support:${lang}` }
    ]]
  };
}

export function buildWatchMessage(lang = 'bn') {
  if (lang === 'en') {
    return [
      `🎬 <b>ADMxTV Live TV</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `• <b>Mini App Player:</b> Watch live inside Telegram`,
      `• <b>Full Web Player:</b> Open in browser with Favorites &amp; Cloud Sync`,
    ].join('\n');
  }
  return [
    `🎬 <b>ADMxTV লাইভ টিভি</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `• <b>Mini App Player:</b> টেলিগ্রামের ভেতরেই সরাসরি লাইভ দেখুন`,
    `• <b>Full Web Player:</b> ফেভারিট ও ক্লাউড সিংকসহ ব্রাউজারে খুলুন`,
  ].join('\n');
}

export function buildAppsMessage(lang = 'bn') {
  if (lang === 'en') {
    return [
      `📱 <b>ADMxTV Multi-Platform Apps</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Download ADMxTV for <b>Android (APK/XAPK)</b>, <b>Windows</b>, <b>macOS</b>, <b>Linux</b>, and <b>iOS</b>.`,
    ].join('\n');
  }
  return [
    `📱 <b>ADMxTV মাল্টি-প্ল্যাটফর্ম অ্যাপস</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `<b>Android (APK/XAPK)</b>, <b>Windows</b>, <b>macOS</b>, <b>Linux</b> এবং <b>iOS</b>-এর সর্বশেষ সংস্করণ ডাউনলোড করুন।`,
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

async function buildLiveStatusMessage(lang = 'bn') {
  const [pPortal, pPages, pApi, pAdmin] = await Promise.all([
    probeUrl(PORTAL_URL),
    probeUrl(PAGES_MIRROR_URL),
    probeUrl(API_HEALTH_URL),
    probeUrl(ADMIN_HEALTH_URL),
  ]);
  const title = lang === 'en' ? 'ADMxTV Live Server Status' : 'ADMxTV লাইভ সার্ভার স্ট্যাটাস';
  return [
    `📡 <b>${title}</b>`,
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
    `🛡️ <b>ADMxTV Admin Control Center</b>`,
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

export async function registerTelegramProfile(env) {
  const nameRes = await tgApi(env, 'setMyName', { name: BOT_PROFILE.name });
  const shortDescRes = await tgApi(env, 'setMyShortDescription', {
    short_description: BOT_PROFILE.shortDescription,
  });
  const descRes = await tgApi(env, 'setMyDescription', {
    description: BOT_PROFILE.description,
  });
  return {
    ok: nameRes.ok && shortDescRes.ok && descRes.ok,
    name: nameRes,
    shortDescription: shortDescRes,
    description: descRes,
    reason: nameRes.reason || shortDescRes.reason || descRes.reason || null,
  };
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
  // Configure the persistent button beside the message input to launch the ADMxTV Mini App in 1 tap
  const menuButtonRes = await tgApi(env, 'setChatMenuButton', {
    menu_button: {
      type: 'web_app',
      text: '📺 ADMxTV',
      web_app: { url: MINI_APP_URL },
    },
  });
  const profileRes = await registerTelegramProfile(env);
  return {
    ok: defaultRes.ok && privateRes.ok && menuButtonRes.ok && profileRes.ok,
    defaultScope: defaultRes,
    privateScope: privateRes,
    menuButton: menuButtonRes,
    profile: profileRes,
    reason: defaultRes.reason || privateRes.reason || menuButtonRes.reason || profileRes.reason || null,
  };
}

export async function getTelegramWebhookStatus(env, expectedUrl = 'https://ipxtv.xup.workers.dev/telegram/webhook') {
  const info = await tgApi(env, 'getWebhookInfo', {});
  if (!info.ok || !info.result) {
    return { ok: false, reason: info.reason || 'unavailable' };
  }
  const r = info.result;
  const allowedUpdates = Array.isArray(r.allowed_updates) ? r.allowed_updates : [];
  return {
    ok: true,
    urlMatches: String(r.url || '') === expectedUrl,
    hasUrl: Boolean(r.url),
    pendingUpdateCount: Number(r.pending_update_count || 0),
    maxConnections: Number(r.max_connections || 0),
    allowedUpdates,
    managedBotSubscribed: allowedUpdates.length === 0 || allowedUpdates.includes('managed_bot'),
    lastErrorDate: Number(r.last_error_date || 0) || null,
    lastErrorMessage: r.last_error_message ? String(r.last_error_message).slice(0, 180) : null,
  };
}

export async function registerTelegramWebhook(env, webhookUrl = 'https://ipxtv.xup.workers.dev/telegram/webhook') {
  const payload = {
    url: webhookUrl,
    allowed_updates: ALL_ALLOWED_UPDATES,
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
  let wh = await tgApi(env, 'setWebhook', payload);
  let fallbackUsed = false;
  if (!wh.ok && /allowed_updates|update type|guest_message|managed_bot/i.test(String(wh.reason || ''))) {
    // Retry without experimental optional update types so webhook sync & managed_bot stay active
    const safeUpdates = ALL_ALLOWED_UPDATES.filter((u) => u !== 'guest_message');
    wh = await tgApi(env, 'setWebhook', { ...payload, allowed_updates: safeUpdates });
    fallbackUsed = true;
    if (!wh.ok && /managed_bot|allowed_updates|update type/i.test(String(wh.reason || ''))) {
      wh = await tgApi(env, 'setWebhook', {
        url: payload.url,
        max_connections: payload.max_connections,
        drop_pending_updates: false,
        ...(payload.secret_token ? { secret_token: payload.secret_token } : {}),
      });
    }
  }
  const cmd = await registerTelegramCommands(env);
  const status = await getTelegramWebhookStatus(env, webhookUrl);
  return { ok: wh.ok && cmd.ok, webhook: wh, commands: cmd, status, fallbackUsed };
}

function resolveReplyButton(rawText) {
  for (const langKey of ['bn', 'en']) {
    const L = REPLY_BTN_LABELS[langKey];
    if (rawText === L.miniApp) return { action: '/app', lang: langKey };
    if (rawText === L.tv) return { action: '/watch', lang: langKey };
    if (rawText === L.apps) return { action: '/apps', lang: langKey };
    if (rawText === L.status) return { action: '/status', lang: langKey };
    if (rawText === L.streak) return { action: '/streak', lang: langKey };
    if (rawText === L.support) return { action: '/support', lang: langKey };
    if (rawText === L.lang) return { action: '/lang', lang: langKey };
    if (rawText === L.help) return { action: '/help', lang: langKey };
    if (rawText === L.admin) return { action: '/admin', lang: langKey };
  }
  return null;
}

async function loadBotPlatformFlags(fs) {
  const defaults = {
    maintenanceMode: false,
    maintenanceMessage: '',
    maintenanceStartMs: 0,
    maintenanceUntilMs: 0,
    publicStatusEnabled: true
  };
  if (!fs || !fs.configured) return defaults;
  try {
    const snap = await fs.getDocument('systemConfig/platform');
    if (!snap || !snap.exists) return defaults;
    const d = snap.data() || {};
    return {
      maintenanceMode: Boolean(d.maintenanceMode),
      maintenanceMessage: String(d.maintenanceMessage || '').trim().slice(0, 240),
      maintenanceStartMs: Number(d.maintenanceStartMs || 0),
      maintenanceUntilMs: Number(d.maintenanceUntilMs || 0),
      publicStatusEnabled: d.publicStatusEnabled !== false
    };
  } catch (_) {
    return defaults;
  }
}

function isBotMaintenanceActive(flags, nowMs = Date.now()) {
  if (!flags || !flags.maintenanceMode) return false;
  if (flags.maintenanceStartMs > 0 && nowMs < flags.maintenanceStartMs) return false;
  if (flags.maintenanceUntilMs > 0 && nowMs >= flags.maintenanceUntilMs) return false;
  return true;
}

function withMaintenanceBanner(text, flags, lang, nowMs = Date.now()) {
  if (!isBotMaintenanceActive(flags, nowMs)) return text;
  const msg = flags.maintenanceMessage
    ? escHtml(flags.maintenanceMessage)
    : (lang === 'en' ? 'Scheduled maintenance is in progress.' : 'সিস্টেমে রক্ষণাবেক্ষণের কাজ চলছে।');
  const head = lang === 'en' ? '🛠 <b>Maintenance Mode Active</b>' : '🛠 <b>মেইনটেন্যান্স মোড চালু আছে</b>';
  let eta = '';
  if (flags.maintenanceUntilMs > nowMs) {
    const mins = Math.max(1, Math.ceil((flags.maintenanceUntilMs - nowMs) / 60000));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const span = h > 0 ? `${h}h ${m}m` : `${m}m`;
    eta = lang === 'en' ? `\n⏳ Estimated return in: <b>${span}</b>` : `\n⏳ আনুমানিক সময় বাকি: <b>${span}</b>`;
  }
  return `${head}\n${msg}${eta}\n\n${text}`;
}

export async function handleTelegramUpdate(update, env, fs) {
  if (!update || typeof update !== 'object') {
    return { ok: true, ignored: true };
  }

  // Fast routes for Telegram Mode Settings updates (Inline, Guest Chat, Guard, Secretary, Bot Management)
  if (update.inline_query) {
    return handleInlineQuery(update.inline_query, env, fs, tgApi);
  }
  if (update.chosen_inline_result) {
    return handleChosenInlineResult(update.chosen_inline_result, env, fs);
  }
  if (update.guest_message) {
    return handleGuestMessage(update.guest_message, env, fs, tgApi);
  }
  if (update.chat_join_request) {
    return handleChatJoinRequest(update.chat_join_request, env, fs, tgApi);
  }
  if (update.business_connection) {
    return handleBusinessConnection(update.business_connection, env, fs, tgApi);
  }
  if (update.business_message) {
    return handleBusinessMessage(update.business_message, env, fs, tgApi);
  }
  if (update.edited_business_message) {
    return handleEditedBusinessMessage(update.edited_business_message);
  }
  if (update.deleted_business_messages) {
    return handleDeletedBusinessMessages(update.deleted_business_messages);
  }
  if (update.managed_bot) {
    return handleManagedBotUpdate(update.managed_bot, env, fs, tgApi);
  }

  const platformFlags = await loadBotPlatformFlags(fs);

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
    const clickUserId = (cq.from && cq.from.id) || chatId;

    // Handle Support Group Admin Inline Actions (sup:reply:<id>, sup:close:<id>, sup:reopen:<id>)
    if (parts[0] === 'sup' && parts[2]) {
      const supAction = parts[1];
      const ticketId = parts.slice(2).join(':');
      const authorized = await isAuthorizedSupportResponder(env, fs, chatId, clickUserId);
      if (!authorized) {
        await tgApi(env, 'answerCallbackQuery', {
          callback_query_id: cq.id,
          text: '⛔ Only authorized admins can manage support tickets.',
          show_alert: true
        });
        return { ok: true, denied: true };
      }

      if (supAction === 'reply') {
        await setAdminPendingReply(fs, chatId, clickUserId, ticketId);
        await tgApi(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Type your reply message below.' });
        const promptPayload = {
          chat_id: chatId,
          text: `💬 <b>Reply to Ticket <code>#${escHtml(ticketId)}</code></b>\nReply directly to this message to send your answer to the user.`,
          parse_mode: 'HTML',
          reply_markup: { force_reply: true, selective: true }
        };
        if (msg.message_thread_id) promptPayload.message_thread_id = msg.message_thread_id;
        await tgApi(env, 'sendMessage', promptPayload);
        return { ok: true, handled: rawData };
      }

      if (supAction === 'close' || supAction === 'reopen') {
        const nextStatus = supAction === 'close' ? 'closed' : 'open';
        const res = await applySupportStatus(fs, env, {
          ticketId,
          status: nextStatus,
          actorLabel: (cq.from && (cq.from.username ? `@${cq.from.username}` : cq.from.first_name)) || 'Telegram Admin'
        });
        await tgApi(env, 'answerCallbackQuery', {
          callback_query_id: cq.id,
          text: res.ok
            ? (nextStatus === 'closed' ? '✅ Ticket resolved & closed.' : '🔓 Ticket reopened.')
            : `⚠️ ${res.error || 'Update failed.'}`
        });
        return { ok: res.ok, handled: rawData };
      }
      return { ok: true, ignored: true };
    }

    if (parts[0] === 'guard') {
      if (parts[1] === 'noop') {
        await tgApi(env, 'answerCallbackQuery', { callback_query_id: cq.id });
        return { ok: true, handled: 'guard_noop' };
      }
      return handleGuardCallback(cq, env, fs, tgApi, isAuthorizedSupportResponder);
    }

    if (parts[0] === 'sec') {
      return handleSecretaryCallback(cq, env, fs, tgApi);
    }

    if (parts[0] === 'mb') {
      return handleManagedBotCallback(cq, env, fs, tgApi);
    }

    const toast = action === 'cmd:lang'
      ? (lang === 'en' ? 'Language switched to English' : 'ভাষা বাংলায় পরিবর্তন হয়েছে')
      : undefined;
    await tgApi(env, 'answerCallbackQuery', toast ? { callback_query_id: cq.id, text: toast } : { callback_query_id: cq.id });
    if (!chatId || !messageId) return { ok: true };

    let text = '';
    let markup = buildBackToMenuKeyboard(lang);
    if (action === 'cmd:home' || action === 'cmd:lang') {
      text = withMaintenanceBanner(buildWelcomeMessage(firstName, lang), platformFlags, lang);
      markup = buildMainMenuKeyboard(lang);
    } else if (action === 'cmd:support') {
      if (msg.chat && msg.chat.type === 'private') {
        await setSupportAwaitingState(fs, chatId, lang);
      }
      text = buildSupportPromptMessage(lang);
      markup = buildSupportCancelKeyboard(lang);
    } else if (action === 'cmd:cancel_support') {
      if (msg.chat && msg.chat.type === 'private') {
        await clearSupportAwaitingState(fs, chatId);
      }
      text = withMaintenanceBanner(buildWelcomeMessage(firstName, lang), platformFlags, lang);
      markup = buildMainMenuKeyboard(lang);
    } else if (action === 'cmd:status') {
      if (!platformFlags.publicStatusEnabled && !isAdminChat(chatId, env)) {
        text = lang === 'en'
          ? 'ℹ️ Public status page is temporarily hidden by the administrator.'
          : 'ℹ️ পাবলিক সার্ভার স্ট্যাটাস বর্তমানে অ্যাডমিন কর্তৃক সাময়িকভাবে বন্ধ আছে।';
      } else {
        text = withMaintenanceBanner(await buildLiveStatusMessage(lang), platformFlags, lang);
      }
    } else if (action === 'cmd:streak') {
      text = withMaintenanceBanner(buildStreakMessage(lang), platformFlags, lang);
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
    if (action === 'cmd:lang' && msg.chat && msg.chat.type === 'private') {
      await tgApi(env, 'sendMessage', {
        chat_id: chatId,
        text: lang === 'en' ? '✅ Keyboard updated to English.' : '✅ বাটন মেনু বাংলায় আপডেট হয়েছে।',
        reply_markup: buildPersistentReplyKeyboard(isAdminChat(chatId, env), lang),
      });
    }
    return { ok: true, handled: rawData };
  }

  // Handle bot slash commands & persistent reply-keyboard button taps
  const message = update.message;
  if (!message || !message.chat) {
    return { ok: true, ignored: true };
  }

  // Native service message sent when a user finishes creating a managed bot
  if (message.managed_bot_created) {
    return handleManagedBotCreatedMessage(message, env, fs, tgApi);
  }

  // Allow owners to forward any message from their child bot in DM to auto-connect it
  if (message.chat.type === 'private' && message.from && !message.from.is_bot) {
    const fwdBot = (message.forward_origin && message.forward_origin.sender_user && message.forward_origin.sender_user.is_bot)
      ? message.forward_origin.sender_user
      : (message.forward_from && message.forward_from.is_bot ? message.forward_from : null);
    if (fwdBot && fwdBot.id) {
      return handleConnectManagedBotCommand(message.from, String(fwdBot.id), env, fs, tgApi);
    }
  }

  if (typeof message.text !== 'string') {
    return { ok: true, ignored: true };
  }

  // Bot-to-Bot Communication Mode (loop-guarded peer bot handler)
  if (message.from && message.from.is_bot === true) {
    return handlePeerBotMessage(message, env, fs, tgApi);
  }

  const chatId = message.chat.id;
  const senderId = (message.from && message.from.id) || chatId;
  const firstName = (message.from && message.from.first_name) || 'বন্ধু';
  const rawText = message.text.trim();
  const mapped = resolveReplyButton(rawText);
  const rawCmd = mapped ? mapped.action : rawText.split(/\s+/)[0].toLowerCase().split('@')[0];
  const lang = mapped ? mapped.lang : 'bn';
  const admin = isAdminChat(chatId, env);
  const isPrivateChat = message.chat.type === 'private';

  // Intercept Admin replies in the Support Group after tapping "Reply User" inline button
  if (!isPrivateChat && !rawText.startsWith('/') && fs && fs.configured) {
    const pendingReply = await getAdminPendingReply(fs, chatId, senderId);
    if (pendingReply && pendingReply.ticketId) {
      const authorized = await isAuthorizedSupportResponder(env, fs, chatId, senderId);
      if (authorized) {
        const senderLabel = (message.from && (message.from.username ? `@${message.from.username}` : message.from.first_name)) || 'Telegram Admin';
        const replyRes = await applySupportReply(fs, env, {
          ticketId: pendingReply.ticketId,
          text: rawText,
          senderLabel,
          via: 'telegram_group'
        });
        await clearAdminPendingReply(fs, chatId, senderId);
        const ackPayload = {
          chat_id: chatId,
          text: replyRes.ok
            ? `✅ Reply sent to user for ticket <code>#${escHtml(pendingReply.ticketId)}</code>.`
            : `⚠️ Could not send reply: ${escHtml(replyRes.error || 'failed')}`,
          parse_mode: 'HTML'
        };
        if (message.message_thread_id) ackPayload.message_thread_id = message.message_thread_id;
        await tgApi(env, 'sendMessage', ackPayload);
        return { ok: replyRes.ok, handled: 'support_group_reply' };
      }
    }
  }

  let text = '';
  let replyMarkup = buildMainMenuKeyboard(lang);
  let attachPersistentBar = false;

  if (rawCmd === '/start' || rawCmd === '/menu') {
    const startArg = rawCmd === '/start' ? (rawText.split(/\s+/)[1] || '').trim() : '';
    if (isPrivateChat && startArg.startsWith('link_')) {
      const rawToken = startArg.slice(5);
      const linkRes = await completeTelegramLinkFromBot(fs, {
        rawToken,
        telegramUser: message.from || { id: senderId }
      });
      if (linkRes.ok) {
        const tgUserText = linkRes.telegramUsername ? `@${escHtml(linkRes.telegramUsername)}` : `ID ${escHtml(linkRes.telegramId)}`;
        text =
          `✅ <b>ADMxTV অ্যাকাউন্ট সফলভাবে যুক্ত হয়েছে!</b>\n\n` +
          `আপনার Telegram অ্যাকাউন্ট (${tgUserText}) আপনার স্থায়ী ADMxTV অ্যাকাউন্টের সঙ্গে যুক্ত করা হয়েছে।\n\n` +
          `এখন আপনি ব্রাউজার বা অ্যাপে ফিরে গিয়ে রিফ্রেশ করলেই Connected অবস্থা দেখতে পাবেন।`;
        replyMarkup = {
          inline_keyboard: [
            [{ text: '🔐 Account & Security', url: 'https://axtv.xup.workers.dev/TG/account' }],
            [{ text: '📺 Open ADMxTV Web', url: WEB_PLAYER_URL }]
          ]
        };
      } else {
        const reasonMap = {
          TOKEN_EXPIRED: 'এই লিংকিং লিংকটির মেয়াদ শেষ হয়ে গেছে। Account Settings থেকে নতুন লিংক তৈরি করুন।',
          TOKEN_USED: 'এই লিংকিং লিংকটি আগে ব্যবহার করা হয়ে গেছে। Account Settings থেকে নতুন লিংক তৈরি করুন।',
          TELEGRAM_ALREADY_LINKED:
            'এই Telegram অ্যাকাউন্টটি ইতিমধ্যেই অন্য একটি ADMxTV অ্যাকাউন্টে যুক্ত আছে।\n\n' +
            '✅ আপনার মালিকানা যাচাই হয়েছে! এখন ব্রাউজার বা অ্যাপের Account & Security পেজে ফিরে যান—সেখানে Transfer অথবা পুরোনো অ্যাকাউন্টের ডেটা Merge করার পপআপ দেখতে পাবেন।',
          INVALID_TOKEN: 'অবৈধ লিংকিং কোড। Account Settings থেকে আবার চেষ্টা করুন।'
        };
        const msgText = reasonMap[linkRes.code] || escHtml(linkRes.error || 'লিংক করা যায়নি।');
        text = `⚠️ <b>Telegram যুক্ত করা যায়নি</b>\n\n${msgText}`;
        replyMarkup = {
          inline_keyboard: [
            [{ text: '🔐 Open Account & Security', url: 'https://axtv.xup.workers.dev/TG/account' }]
          ]
        };
      }
      await tgApi(env, 'sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: replyMarkup
      });
      return { ok: linkRes.ok, handled: 'telegram_account_link' };
    }
    if (isPrivateChat && startArg.startsWith('ref_')) {
      const refCode = startArg.slice(4).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      if (refCode) {
        const tgRefUrl = `${MINI_APP_URL}?ref=${encodeURIComponent(refCode)}&tab=rewards`;
        const webRefUrl = `${WEB_PLAYER_URL}?ref=${encodeURIComponent(refCode)}`;
        text = lang === 'en'
          ? `🎁 <b>Welcome to ADMxTV, ${escHtml(firstName)}!</b>\n━━━━━━━━━━━━━━━━━━━━━━\nInvite Code: <code>${escHtml(refCode)}</code>\n\nTap below to activate your <b>Welcome Bonus Points</b> &amp; <b>Ad-Free Trial Pass</b> automatically!`
          : `🎁 <b>ADMxTV-তে স্বাগতম, ${escHtml(firstName)}!</b>\n━━━━━━━━━━━━━━━━━━━━━━\nইনভাইট কোড: <code>${escHtml(refCode)}</code>\n\nনিচের বাটনে ট্যাপ করে আপনার <b>ওয়েলকাম বোনাস পয়েন্ট</b> ও <b>বিজ্ঞাপন-মুক্ত ট্রায়াল পাস</b> সংগ্রহ করুন!`;
        replyMarkup = {
          inline_keyboard: [
            [{ text: lang === 'en' ? '🎁 Claim Welcome Bonus (Mini App)' : '🎁 ওয়েলকাম বোনাস নিন (Mini App)', web_app: { url: tgRefUrl } }],
            [{ text: lang === 'en' ? '🌐 Open in Web Player' : '🌐 ওয়েব প্লেয়ারে খুলুন', url: webRefUrl }]
          ]
        };
        attachPersistentBar = true;
      } else {
        text = withMaintenanceBanner(buildWelcomeMessage(firstName, lang), platformFlags, lang);
        attachPersistentBar = isPrivateChat;
      }
    } else {
      text = withMaintenanceBanner(buildWelcomeMessage(firstName, lang), platformFlags, lang);
      attachPersistentBar = isPrivateChat;
    }
  } else if (rawCmd === '/ref' || rawCmd === '/invite' || rawCmd === '/refer') {
    const tgRewardsUrl = `${MINI_APP_URL}?tab=rewards`;
    text = lang === 'en'
      ? `🚀 <b>ADMxTV Refer &amp; Earn</b>\n━━━━━━━━━━━━━━━━━━━━━━\nInvite friends to ADMxTV and earn points for Ad-Free Passes, Streak Freezes &amp; exclusive Badges.\n\nInvited friends also receive Welcome Points + a Welcome Ad-Free Trial!`
      : `🚀 <b>ADMxTV রেফার অ্যান্ড আর্ন</b>\n━━━━━━━━━━━━━━━━━━━━━━\nবন্ধুদের আমন্ত্রণ জানান এবং বিজ্ঞাপন-মুক্ত পাস, স্ট্রিক ফ্রিজ ও এক্সক্লুসিভ ব্যাজ জিতুন।\n\nআমন্ত্রিত বন্ধুরাও পাবেন ওয়েলকাম পয়েন্ট ও বিজ্ঞাপন-মুক্ত স্বাগত ট্রায়াল!`;
    replyMarkup = buildMiniAppActionKeyboard(
      lang === 'en' ? '🚀 Open Refer & Earn Hub' : '🚀 রেফারেল হাব খুলুন',
      tgRewardsUrl,
      lang === 'en' ? '🌐 Open Web Rewards' : '🌐 ওয়েব রিওয়ার্ডস খুলুন',
      `${WEB_PLAYER_URL}#rewards`,
      lang
    );
  } else if (rawCmd === '/app' || rawCmd === '/miniapp') {
    text = withMaintenanceBanner(buildMiniAppMessage(lang), platformFlags, lang);
    replyMarkup = buildMiniAppActionKeyboard(
      lang === 'en' ? '🚀 Open ADMxTV Mini App' : '🚀 ADMxTV মিনি অ্যাপ খুলুন',
      MINI_APP_URL,
      lang === 'en' ? '🌐 Open in Browser' : '🌐 ব্রাউজারে খুলুন',
      PORTAL_URL,
      lang
    );
  } else if (rawCmd === '/lang') {
    text = `🌐 <b>Choose your language / আপনার ভাষা বেছে নিন</b>`;
    replyMarkup = {
      inline_keyboard: [
        [
          { text: '🇧🇩 বাংলা', callback_data: 'cmd:lang:bn' },
          { text: '🇺🇸 English', callback_data: 'cmd:lang:en' },
        ],
      ],
    };
  } else if (rawCmd === '/help') {
    text = buildHelpMessage(admin, lang);
  } else if (rawCmd === '/watch' || rawCmd === '/live') {
    text = withMaintenanceBanner(buildWatchMessage(lang), platformFlags, lang);
    replyMarkup = buildMiniAppActionKeyboard(
      lang === 'en' ? '📺 Watch Live TV (Mini App)' : '📺 লাইভ টিভি দেখুন (মিনি অ্যাপ)',
      MINI_APP_TV_URL,
      lang === 'en' ? '🌐 Open Full Web Player' : '🌐 ফুল ওয়েব প্লেয়ার খুলুন',
      WEB_PLAYER_URL,
      lang
    );
  } else if (rawCmd === '/apps' || rawCmd === '/download') {
    text = withMaintenanceBanner(buildAppsMessage(lang), platformFlags, lang);
    replyMarkup = buildMiniAppActionKeyboard(
      lang === 'en' ? '📱 View Apps (Mini App)' : '📱 অ্যাপস দেখুন (মিনি অ্যাপ)',
      MINI_APP_APPS_URL,
      lang === 'en' ? '⬇️ Open Downloads Page' : '⬇️ ডাউনলোড পেজ খুলুন',
      APPS_URL,
      lang
    );
  } else if (rawCmd === '/streak') {
    text = withMaintenanceBanner(buildStreakMessage(lang), platformFlags, lang);
    replyMarkup = buildBackToMenuKeyboard(lang);
  } else if (rawCmd === '/status') {
    if (!platformFlags.publicStatusEnabled && !admin) {
      text = lang === 'en'
        ? 'ℹ️ Public status page is temporarily hidden by the administrator.'
        : 'ℹ️ পাবলিক সার্ভার স্ট্যাটাস বর্তমানে অ্যাডমিন কর্তৃক সাময়িকভাবে বন্ধ আছে।';
    } else {
      text = withMaintenanceBanner(await buildLiveStatusMessage(lang), platformFlags, lang);
    }
    replyMarkup = buildBackToMenuKeyboard(lang);
  } else if (rawCmd === '/support') {
    if (isPrivateChat) {
      await setSupportAwaitingState(fs, chatId, lang);
    }
    text = buildSupportPromptMessage(lang);
    replyMarkup = buildSupportCancelKeyboard(lang);
  } else if (rawCmd === '/secretary') {
    const secView = await buildSecretaryMenu(String(senderId), fs);
    text = secView.text;
    replyMarkup = secView.replyMarkup;
  } else if (rawCmd === '/mybots' || rawCmd === '/newbot') {
    const mbView = await buildMyBotsView(message.from || { id: senderId, first_name: firstName }, env, fs, { lang });
    text = mbView.text;
    replyMarkup = mbView.replyMarkup;
  } else if (rawCmd === '/connectbot') {
    const botIdArg = (rawText.split(/\s+/)[1] || '').trim();
    return handleConnectManagedBotCommand(message.from || { id: senderId, first_name: firstName }, botIdArg, env, fs, tgApi);
  } else if (rawCmd === '/guard') {
    if (!admin) {
      text = lang === 'en'
        ? '⛔ This command is restricted to the verified ADMxTV Admin.'
        : '⛔ এই কমান্ডটি শুধু অনুমোদিত ADMxTV অ্যাডমিনের জন্য সংরক্ষিত।';
    } else {
      text = await buildGuardQueueSummary(fs);
    }
    replyMarkup = buildBackToMenuKeyboard(lang);
  } else if (rawCmd === '/id') {
    text = `🆔 <b>আপনার Telegram Chat ID:</b> <code>${escHtml(String(chatId))}</code>`;
    replyMarkup = buildBackToMenuKeyboard(lang);
  } else if (rawCmd === '/admin') {
    if (!admin) {
      text = lang === 'en'
        ? '⛔ This command is restricted to the verified ADMxTV Admin.'
        : '⛔ এই কমান্ডটি শুধু অনুমোদিত ADMxTV অ্যাডমিনের জন্য সংরক্ষিত।';
      replyMarkup = buildBackToMenuKeyboard(lang);
    } else {
      text = await buildAdminOverviewMessage(fs);
      replyMarkup = {
        inline_keyboard: [
          [{ text: '🛡️ Open Admin Portal (ipstv)', url: ADMIN_URL }],
          [
            { text: '📡 Server Status', callback_data: `cmd:status:${lang}` },
            { text: '⬅️ Menu', callback_data: `cmd:home:${lang}` },
          ],
        ],
      };
    }
  } else if (rawCmd === '/vault_status') {
    if (!admin) {
      text = '⛔ This command is restricted to the verified ADMxTV Admin.';
      replyMarkup = buildBackToMenuKeyboard(lang);
    } else if (!fs || !fs.configured) {
      text = 'ℹ️ Firestore is not configured yet for Vault status.';
      replyMarkup = buildBackToMenuKeyboard(lang);
    } else {
      const [settings, botDocs, archives] = await Promise.all([
        loadVaultSettings(fs),
        loadVaultBotDocs(fs),
        loadVaultArchives(fs, 10)
      ]);
      const viewBots = botDocs.map((d) => sanitizeBotForAdminView(d));
      const healthy = viewBots.filter((b) => b.healthy).length;
      const cooling = viewBots.filter((b) => b.cooldownRemainingSec > 0).length;
      const latest = archives[0];
      const lines = [
        `🔐 <b>ADMxTV Encrypted Vault Status</b>`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `🤖 Bots: <code>${viewBots.length}</code> (Healthy: <code>${healthy}</code>, Cooldown: <code>${cooling}</code>)`,
        `📦 Archives Indexed: <code>${archives.length}</code>`,
        `🧩 Chunk Size: <code>${Math.round(Number(settings.chunkBytes || 1048576) / 1024)} KB</code> (gzip: <code>${settings.compress !== false ? 'ON' : 'OFF'}</code>)`,
        `🛡️ Group Limit Guard: <code>&lt;=${settings.maxUploadsPerMinPerGroup || 12}/min</code>`,
        latest
          ? `🕒 Latest: <code>${escHtml(latest.category)}</code> • <code>${escHtml(latest.archiveId)}</code> (${latest.totalParts || 1} part)`
          : `🕒 Latest: <i>No archives created yet</i>`
      ];
      text = lines.join('\n');
      replyMarkup = {
        inline_keyboard: [[{ text: '🔐 Open Vault in IPSTV', url: ADMIN_URL }]]
      };
    }
  } else if (rawCmd === '/vault_backup') {
    if (!admin) {
      text = '⛔ This command is restricted to the verified ADMxTV Admin.';
      replyMarkup = buildBackToMenuKeyboard(lang);
    } else {
      const arg = (rawText.split(/\s+/)[1] || 'configs').toLowerCase();
      if (!fs || !fs.configured) {
        text = 'ℹ️ Firestore is not configured yet.';
      } else {
        const res = await runEncryptedVaultBackup({ fs, env, category: arg, actorLabel: `tg_bot_${chatId}` });
        if (res.ok && res.archive) {
          text = `✅ <b>Encrypted Vault Backup Complete</b>\nCategory: <code>${escHtml(res.archive.category)}</code>\nArchive ID: <code>${escHtml(res.archive.archiveId)}</code>\nParts: <code>${res.archive.totalParts}</code>\nEncrypted: <code>${res.archive.totalEncryptedBytes} B</code>\nSHA-256: <code>${escHtml(String(res.archive.originalSha256 || '').slice(0, 16))}…</code>`;
        } else {
          text = `⚠️ <b>Vault Backup Notice</b>\n${escHtml(res.error || 'Could not run backup.')}`;
        }
      }
      replyMarkup = buildBackToMenuKeyboard(lang);
    }
  } else if (rawCmd === '/vault_manifest') {
    if (!admin) {
      text = '⛔ This command is restricted to the verified ADMxTV Admin.';
      replyMarkup = buildBackToMenuKeyboard(lang);
    } else {
      const archiveId = (rawText.split(/\s+/)[1] || '').trim();
      if (!/^va_[a-z0-9_]+$/.test(archiveId) || !fs || !fs.configured) {
        text = 'ℹ️ Usage: <code>/vault_manifest &lt;archiveId&gt;</code>';
      } else {
        const snap = await fs.getDocument(`vaultArchives/${archiveId}`).catch(() => ({ exists: false }));
        if (!snap.exists) {
          text = `⚠️ Archive <code>${escHtml(archiveId)}</code> not found.`;
        } else {
          const a = snap.data() || {};
          text = [
            `🧾 <b>Vault Manifest</b>`,
            `ID: <code>${escHtml(archiveId)}</code>`,
            `Category: <code>${escHtml(a.category || '')}</code>`,
            `Parts: <code>${a.totalParts || 0}</code> (Verified: <code>${a.verified ? 'YES' : 'NO'}</code>)`,
            `Original: <code>${a.originalBytes || 0} B</code> → Encrypted: <code>${a.totalEncryptedBytes || 0} B</code>`,
            `SHA-256: <code>${escHtml(String(a.originalSha256 || '').slice(0, 24))}…</code>`,
            `<i>Use IPSTV Admin or vault-cli.mjs with your passphrase to decrypt.</i>`
          ].join('\n');
        }
      }
      replyMarkup = buildBackToMenuKeyboard(lang);
    }
  } else if (isPrivateChat) {
    // Check if the user is currently submitting a Support ticket
    const userState = fs && fs.configured ? await getUserBotState(fs, String(chatId)) : null;
    if (
      userState &&
      userState.mode === 'awaiting_support' &&
      Number(userState.expiresAtMs || 0) > Date.now() &&
      !rawText.startsWith('/')
    ) {
      const sLang = userState.lang === 'en' ? 'en' : 'bn';
      const submitted = await submitSupportTicket(fs, env, {
        chatId,
        from: message.from || { id: senderId, first_name: firstName },
        message: rawText,
        lang: sLang
      });
      if (submitted.ok && submitted.ticket) {
        const shortId = submitted.ticket.id.slice(-6);
        text = sLang === 'en'
          ? `✅ <b>Support Request Received!</b>\nTicket: <code>#${escHtml(shortId)}</code>\n\nOur team has received your message in both the <b>Admin Support Desk</b> and the <b>Support Group</b>. We will reply right here shortly.`
          : `✅ <b>আপনার সাপোর্ট মেসেজ পাঠানো হয়েছে!</b>\nটিকিট নম্বর: <code>#${escHtml(shortId)}</code>\n\nআপনার মেসেজটি <b>অ্যাডমিন সাপোর্ট সেকশন</b> ও <b>সাপোর্ট গ্রুপে</b> জমা হয়েছে। আমাদের টিম খুব দ্রুত এখানেই উত্তর দেবে।`;
        replyMarkup = buildMainMenuKeyboard(sLang);
      } else if (submitted.error === 'rate_limited') {
        text = sLang === 'en'
          ? '⏳ Please wait a few seconds before sending another support message.'
          : '⏳ দয়া করে নতুন সাপোর্ট মেসেজ পাঠানোর আগে কয়েক সেকেন্ড অপেক্ষা করুন।';
        replyMarkup = buildSupportCancelKeyboard(sLang);
      } else {
        text = sLang === 'en'
          ? '⚠️ Could not send your message. Please try again.'
          : '⚠️ মেসেজ পাঠানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
        replyMarkup = buildSupportCancelKeyboard(sLang);
      }
      const resSup = await tgApi(env, 'sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: replyMarkup,
      });
      return { ok: resSup.ok, handled: 'support_submitted', ticketId: submitted.ticket ? submitted.ticket.id : '' };
    }
    text = buildWelcomeMessage(firstName, lang);
    attachPersistentBar = true;
  } else {
    return { ok: true, ignored: true };
  }

  if (attachPersistentBar) {
    await tgApi(env, 'sendMessage', {
      chat_id: chatId,
      text: lang === 'en' ? '📺 <b>ADMxTV Quick Menu</b>' : '📺 <b>ADMxTV কুইক মেনু</b>',
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: buildPersistentReplyKeyboard(admin, lang),
    });
  }

  const res = await tgApi(env, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: replyMarkup,
  });
  return { ok: res.ok, handled: rawCmd };
}
