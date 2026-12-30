import { toUtcDateKey } from './streakLogic.js';

export const BOT_HANDLE_FALLBACK = 'ABsTVBOT';
const MINI_APP_URL = 'https://axtv.xup.workers.dev/TG/';
const WEB_PLAYER_URL = 'https://axtv.xup.workers.dev/WEB/';
const APPS_URL = 'https://axtv.xup.workers.dev/APPs/';
const STUDIO_URL = 'https://axtv.xup.workers.dev/Studio/';
const STATUS_URL = 'https://axtv.xup.workers.dev/Status/';
const API_HEALTH_URL = 'https://ipxtv.xup.workers.dev/health';
const COMMUNITY_URL = 'https://t.me/s/ABWEBS';

export const ALL_ALLOWED_UPDATES = [
  'message',
  'edited_message',
  'callback_query',
  'inline_query',
  'chosen_inline_result',
  'chat_join_request',
  'business_connection',
  'business_message',
  'edited_business_message',
  'deleted_business_messages',
  'managed_bot',
  'guest_message',
];

export const ENABLED_BOT_MODES = {
  inline: true,
  guestChat: true,
  guard: true,
  secretary: true,
  botManagement: true,
  botToBot: true,
};

const PEER_BOT_WINDOW_MS = 60000;
const PEER_BOT_MAX_PER_WINDOW = 6;
const PEER_BOT_MIN_GAP_MS = 1800;
const peerBotRateMemory = new Map();

const LOOP_GUARD_MARKER = '\u200b';

function escHtml(input) {
  return String(input == null ? '' : input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanChatId(raw) {
  const s = String(raw || '').trim();
  return /^-?[0-9]{1,20}$/.test(s) ? s : '';
}

function cleanUserId(raw) {
  const s = String(raw || '').trim();
  return /^[0-9]{1,20}$/.test(s) ? s : '';
}

function cleanBotHandle(env) {
  const raw = String((env && env.TELEGRAM_BOT_USERNAME) || BOT_HANDLE_FALLBACK).trim().replace(/^@/, '');
  return /^[A-Za-z0-9_]{3,64}$/.test(raw) ? raw : BOT_HANDLE_FALLBACK;
}

function detectLangFromText(text, fallback = 'en') {
  return /[\u0980-\u09FF]/.test(String(text || '')) ? 'bn' : fallback;
}

function buildQuickCatalog(query, env, lang = 'en') {
  const q = String(query || '').trim().toLowerCase();
  const botHandle = cleanBotHandle(env);
  const isBn = lang === 'bn' || detectLangFromText(q, 'en') === 'bn';

  const items = [
    {
      id: 'miniapp',
      keywords: ['app', 'mini', 'tv', 'live', 'watch', 'stream', 'admxtv', 'লাইভ', 'টিভি', 'অ্যাপ'],
      title: isBn ? '📺 ADMxTV টেলিগ্রাম মিনি অ্যাপ' : '📺 ADMxTV Mini App (Live TV)',
      description: isBn ? 'টেলিগ্রামের ভেতরেই সরাসরি লাইভ টিভি ও স্পোর্টস দেখুন' : 'Stream Live TV, Sports & Movies right inside Telegram',
      text: isBn
        ? `📺 <b>ADMxTV লাইভ টিভি</b>\nটেলিগ্রামের ভেতরেই সরাসরি লাইভ চ্যানেল, স্পোর্টস ও মুভি দেখুন।`
        : `📺 <b>ADMxTV Live TV</b>\nWatch Live TV, Sports &amp; Movies directly inside Telegram.`,
      buttons: [
        [{ text: isBn ? '🚀 মিনি অ্যাপ খুলুন' : '🚀 Open Mini App', url: `https://t.me/${botHandle}?startapp=live` }],
        [{ text: isBn ? '🌐 ওয়েব প্লেয়ার' : '🌐 Web Player', url: WEB_PLAYER_URL }],
      ],
    },
    {
      id: 'movies',
      keywords: ['movie', 'movies', 'cinema', 'film', 'মুভি', 'সিনেমা'],
      title: isBn ? '🎬 মুভি ও বিনোদন' : '🎬 Movies & Entertainment',
      description: isBn ? 'অন-ডিমান্ড ও লাইভ মুভি চ্যানেল ব্রাউজ করুন' : 'Browse live movie & entertainment channels on ADMxTV',
      text: isBn
        ? `🎬 <b>ADMxTV মুভি ও বিনোদন</b>\nআপনার পছন্দের মুভি ও এন্টারটেইনমেন্ট চ্যানেল দেখুন এখনই।`
        : `🎬 <b>ADMxTV Movies &amp; Entertainment</b>\nBrowse live cinema and entertainment channels right now.`,
      buttons: [[{ text: isBn ? '🎬 মুভি দেখুন' : '🎬 Watch Movies', url: WEB_PLAYER_URL }]],
    },
    {
      id: 'apps',
      keywords: ['download', 'apk', 'android', 'windows', 'mac', 'linux', 'ios', 'build', 'ডাউনলোড', 'অ্যাপস'],
      title: isBn ? '📱 অ্যাপস ও ডাউনলোড' : '📱 Apps & Downloads',
      description: 'Android (APK/XAPK), Windows, macOS, Linux & iOS',
      text: isBn
        ? `📱 <b>ADMxTV মাল্টি-প্ল্যাটফর্ম অ্যাপস</b>\nAndroid, Windows, macOS, Linux এবং iOS-এর সর্বশেষ সংস্করণ ডাউনলোড করুন।`
        : `📱 <b>ADMxTV Multi-Platform Apps</b>\nDownload official builds for Android, Windows, macOS, Linux &amp; iOS.`,
      buttons: [[{ text: isBn ? '⬇️ ডাউনলোড পেজ' : '⬇️ Open Downloads', url: APPS_URL }]],
    },
    {
      id: 'rewards',
      keywords: ['ref', 'refer', 'invite', 'reward', 'streak', 'point', 'bonus', 'রেফার', 'রিওয়ার্ড', 'স্ট্রিক'],
      title: isBn ? '🎁 রেফার অ্যান্ড আর্ন + ওয়াচ স্ট্রিক' : '🎁 Refer & Earn + Watch Streak',
      description: isBn ? 'বন্ধুদের আমন্ত্রণ জানিয়ে ওয়াচ স্ট্রিক ও Ad-Free পাস জিতুন' : 'Invite friends & watch 5 min daily for Ad-Free Passes',
      text: isBn
        ? `🎁 <b>ADMxTV রিওয়ার্ডস ও রেফারেল</b>\nপ্রতিদিন ৫ মিনিট দেখে ওয়াচ স্ট্রিক বজায় রাখুন এবং বন্ধুদের ইনভাইট করে বোনাস পয়েন্ট ও Ad-Free পাস জিতুন!`
        : `🎁 <b>ADMxTV Rewards &amp; Referral</b>\nWatch 5 minutes daily (UTC) for Watch Streak rewards, and invite friends for bonus points &amp; Ad-Free Passes!`,
      buttons: [[{ text: isBn ? '🚀 রিওয়ার্ড হাব' : '🚀 Open Rewards Hub', url: `https://t.me/${botHandle}?startapp=rewards` }]],
    },
    {
      id: 'studio',
      keywords: ['playlist', 'm3u', 'studio', 'iptv', 'প্লেলিস্ট', 'স্টুডিও'],
      title: isBn ? '🎛️ প্লেলিস্ট স্টুডিও (M3U)' : '🎛️ ADMxTV Playlist Studio',
      description: isBn ? 'নিজের M3U প্লেলিস্ট তৈরি, এডিট ও শেয়ার করুন' : 'Build, validate & publish custom M3U playlists',
      text: isBn
        ? `🎛️ <b>ADMxTV Playlist Studio</b>\nআপনার নিজের M3U প্লেলিস্ট তৈরি, এডিট এবং পাবলিশ করুন সহজেই।`
        : `🎛️ <b>ADMxTV Playlist Studio</b>\nCreate, validate &amp; publish custom M3U playlists.`,
      buttons: [[{ text: isBn ? '🎛️ স্টুডিও খুলুন' : '🎛️ Open Studio', url: STUDIO_URL }]],
    },
    {
      id: 'status',
      keywords: ['status', 'server', 'health', 'ping', 'online', 'স্ট্যাটাস', 'সার্ভার'],
      title: isBn ? '📡 লাইভ সার্ভার স্ট্যাটাস' : '📡 Live Server Status',
      description: isBn ? 'ADMxTV সার্ভার ও এপিআই হেলথ চেক করুন' : 'Check live edge status, uptime & latency',
      text: isBn
        ? `📡 <b>ADMxTV সার্ভার স্ট্যাটাস</b>\nসব সার্ভিসের রিয়েল-টাইম আপটাইম ও লেটেন্সি দেখুন।`
        : `📡 <b>ADMxTV Live Server Status</b>\nInspect real-time edge uptime and API latency.`,
      buttons: [[{ text: isBn ? '📡 স্ট্যাটাস পেজ' : '📡 Open Status', url: STATUS_URL }]],
    },
    {
      id: 'community',
      keywords: ['help', 'support', 'community', 'contact', 'সাহায্য', 'সাপোর্ট', 'কমিউনিটি'],
      title: isBn ? '📢 কমিউনিটি ও সাপোর্ট' : '📢 Community & Support',
      description: 't.me/s/ABWEBS · Official updates & help desk',
      text: isBn
        ? `📢 <b>ADMxTV কমিউনিটি ও সাপোর্ট</b>\nসর্বশেষ আপডেট পেতে কমিউনিটিতে যোগ দিন বা বটে /support লিখুন।`
        : `📢 <b>ADMxTV Community &amp; Support</b>\nJoin our channel for updates or send /support in DM for help.`,
      buttons: [
        [{ text: isBn ? '📢 কমিউনিটি' : '📢 Community', url: COMMUNITY_URL }],
        [{ text: isBn ? '🤖 বট খুলুন' : '🤖 Open Bot', url: `https://t.me/${botHandle}` }],
      ],
    },
  ];

  // Dynamic referral invite shortcut: "@ABsTVBOT ref AB12XY"
  const refMatch = q.match(/^ref[_:\s]+([a-z0-9]{4,16})$/i);
  if (refMatch) {
    const code = refMatch[1].toUpperCase();
    items.unshift({
      id: `ref_${code}`,
      keywords: [],
      title: isBn ? `🎁 ইনভাইট কোড ${code} শেয়ার করুন` : `🎁 Share Invite Code ${code}`,
      description: isBn ? 'বন্ধুকে ADMxTV-তে ওয়েলকাম বোনাসসহ আমন্ত্রণ জানান' : 'Invite a friend with Welcome Bonus & Ad-Free Trial',
      text: isBn
        ? `🎁 <b>ADMxTV-তে যোগ দিন!</b>\nইনভাইট কোড: <code>${escHtml(code)}</code>\nনিচের লিংকে ট্যাপ করে ওয়েলকাম বোনাস পয়েন্ট ও বিজ্ঞাপন-মুক্ত ট্রায়াল পাস নিন।`
        : `🎁 <b>Join me on ADMxTV!</b>\nInvite Code: <code>${escHtml(code)}</code>\nTap below to claim Welcome Bonus Points &amp; an Ad-Free Trial Pass.`,
      buttons: [
        [{ text: isBn ? '🚀 বোনাসসহ শুরু করুন' : '🚀 Claim Welcome Bonus', url: `https://t.me/${botHandle}?start=ref_${code}` }],
        [{ text: isBn ? '🌐 ওয়েবে খুলুন' : '🌐 Open on Web', url: `${WEB_PLAYER_URL}?ref=${encodeURIComponent(code)}` }],
      ],
    });
    return items.slice(0, 6);
  }

  if (!q) return items;
  const matched = items.filter((it) =>
    it.title.toLowerCase().includes(q) ||
    it.description.toLowerCase().includes(q) ||
    it.keywords.some((k) => k.includes(q) || q.includes(k))
  );
  return matched.length > 0 ? matched : items.slice(0, 5);
}

function toInlineArticle(item) {
  return {
    type: 'article',
    id: String(item.id).slice(0, 64),
    title: String(item.title).slice(0, 120),
    description: String(item.description || '').slice(0, 160),
    input_message_content: {
      message_text: item.text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    },
    ...(Array.isArray(item.buttons) && item.buttons.length > 0
      ? { reply_markup: { inline_keyboard: item.buttons } }
      : {}),
  };
}

// --- 1. Inline Mode ---
export async function handleInlineQuery(inlineQuery, env, fs, tgApi) {
  if (!inlineQuery || !inlineQuery.id) return { ok: true, ignored: true };
  const query = String(inlineQuery.query || '').trim().slice(0, 128);
  const lang = String((inlineQuery.from && inlineQuery.from.language_code) || '').startsWith('bn') ? 'bn' : 'en';
  const results = buildQuickCatalog(query, env, lang).map(toInlineArticle);

  // Append matching public Studio playlists if Firestore is connected and user typed a search term
  if (query && fs && fs.configured && results.length < 10) {
    try {
      const docs = await fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'playlists' }],
          limit: 12,
        },
      });
      const qLower = query.toLowerCase();
      for (const d of docs) {
        if (results.length >= 10) break;
        const p = d.data ? d.data() : {};
        if (!p || p.visibility !== 'public' || !p.name) continue;
        if (!String(p.name).toLowerCase().includes(qLower)) continue;
        const pid = String(p.id || d.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
        if (!pid) continue;
        results.push(toInlineArticle({
          id: `pl_${pid}`,
          title: `📋 ${String(p.name).slice(0, 80)}`,
          description: `${Number(p.enabledCount || p.channelCount || 0)} channels · ADMxTV Studio`,
          text: `📋 <b>${escHtml(p.name)}</b>\n${Number(p.enabledCount || p.channelCount || 0)} channels on ADMxTV Studio.`,
          buttons: [[{ text: '▶ Open in Web Player', url: `${WEB_PLAYER_URL}?playlist=${encodeURIComponent(`https://axtv.xup.workers.dev/p/${pid}/index.m3u`)}` }]],
        }));
      }
    } catch (_) {}
  }

  const res = await tgApi(env, 'answerInlineQuery', {
    inline_query_id: inlineQuery.id,
    results: results.slice(0, 15),
    cache_time: 15,
    is_personal: false,
    button: {
      text: lang === 'bn' ? '📺 ADMxTV মিনি অ্যাপ' : '📺 Open ADMxTV',
      web_app: { url: MINI_APP_URL },
    },
  });
  return { ok: res.ok, handled: 'inline_query', count: results.length };
}

export async function handleChosenInlineResult(chosen, env, fs) {
  if (!chosen || !chosen.result_id) return { ok: true, ignored: true };
  if (fs && fs.configured) {
    const id = `cir_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await fs.setDocument(
      `tgInlineMetrics/${id}`,
      {
        resultId: String(chosen.result_id).slice(0, 64),
        queryLen: String(chosen.query || '').length,
        utcDate: toUtcDateKey(Date.now()),
      },
      { serverTimestampFields: ['createdAt'] }
    ).catch(() => {});
  }
  return { ok: true, handled: 'chosen_inline_result' };
}

// --- 2. Guest Chat Mode (answerGuestQuery) ---
export async function handleGuestMessage(guestMsg, env, fs, tgApi) {
  if (!guestMsg || typeof guestMsg !== 'object') return { ok: true, ignored: true };
  const guestQueryId = String(guestMsg.guest_query_id || '').trim();
  if (!guestQueryId) return { ok: true, ignored: true };

  const rawText = String(guestMsg.text || guestMsg.caption || '').trim().slice(0, 240);
  const botHandle = cleanBotHandle(env);
  const stripped = rawText.replace(new RegExp(`@${botHandle}\\b`, 'gi'), '').trim();
  const lang = detectLangFromText(rawText, String((guestMsg.from && guestMsg.from.language_code) || '').startsWith('bn') ? 'bn' : 'en');
  const firstMatch = buildQuickCatalog(stripped, env, lang)[0];

  const replyItem = stripped && stripped.toLowerCase() === 'status'
    ? {
        id: 'guest_status',
        title: lang === 'bn' ? '📡 ADMxTV লাইভ স্ট্যাটাস' : '📡 ADMxTV Live Status',
        description: 'Quick guest-mode health link',
        text: lang === 'bn'
          ? `📡 <b>ADMxTV লাইভ স্ট্যাটাস</b>\nরিয়েল-টাইম সার্ভার হেলথ ও আপটাইম চেক করতে নিচে ট্যাপ করুন।`
          : `📡 <b>ADMxTV Live Status</b>\nTap below to check live server health and uptime.`,
        buttons: [[{ text: lang === 'bn' ? '📡 স্ট্যাটাস দেখুন' : '📡 View Status', url: STATUS_URL }]],
      }
    : firstMatch;

  const res = await tgApi(env, 'answerGuestQuery', {
    guest_query_id: guestQueryId,
    result: toInlineArticle(replyItem),
  });
  return { ok: res.ok, handled: 'guest_message' };
}

// --- 3. Guard Mode (chat_join_request + Mini App verification + Admin Queue) ---
function joinRequestDocId(chatId, userId) {
  return `${chatId}_${userId}`;
}

export async function handleChatJoinRequest(joinReq, env, fs, tgApi) {
  if (!joinReq || !joinReq.chat || !joinReq.from) return { ok: true, ignored: true };
  const chatId = cleanChatId(joinReq.chat.id);
  const userId = cleanUserId(joinReq.from.id);
  if (!chatId || !userId) return { ok: true, ignored: true };

  const userChatId = cleanChatId(joinReq.user_chat_id || userId);
  const chatTitle = String(joinReq.chat.title || 'ADMxTV Group').slice(0, 120);
  const firstName = String(joinReq.from.first_name || 'Member').slice(0, 60);
  const username = String(joinReq.from.username || '').replace(/^@/, '').slice(0, 64);
  const bio = String(joinReq.bio || '').slice(0, 200);
  const nowMs = Date.now();
  const docId = joinRequestDocId(chatId, userId);

  if (fs && fs.configured) {
    await fs.setDocument(
      `tgJoinRequests/${docId}`,
      {
        id: docId,
        chatId,
        chatTitle,
        userId,
        userChatId,
        firstName,
        username,
        bio,
        status: 'pending',
        requestedAtMs: nowMs,
        updatedAtMs: nowMs,
      },
      { serverTimestampFields: ['createdAt', 'updatedAt'] }
    ).catch(() => {});
  }

  // Send Mini App Guard Gate verification prompt directly to the requesting user
  if (userChatId) {
    const guardMiniAppUrl = `${MINI_APP_URL}?tab=guard&chat=${encodeURIComponent(chatId)}`;
    await tgApi(env, 'sendMessage', {
      chat_id: userChatId,
      text: [
        `🛡️ <b>ADMxTV Guard Verification</b>`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `Hello <b>${escHtml(firstName)}</b>!`,
        `Your request to join <b>${escHtml(chatTitle)}</b> is protected by ADMxTV Guard Mode.`,
        ``,
        `Tap below to verify inside the Mini App for instant approval.`,
      ].join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: {
        inline_keyboard: [
          [{ text: '🛡️ Verify & Join (Mini App)', web_app: { url: guardMiniAppUrl } }],
        ],
      },
    });
  }

  // Notify Admin chat with Approve / Decline / Queue moderation buttons
  const adminChatId = cleanChatId(env && env.TELEGRAM_CHAT_ID);
  if (adminChatId) {
    await tgApi(env, 'sendMessage', {
      chat_id: adminChatId,
      text: [
        `🛡️ <b>New Join Request (Guard Mode)</b>`,
        `Group: <b>${escHtml(chatTitle)}</b> (<code>${escHtml(chatId)}</code>)`,
        `User: <b>${escHtml(firstName)}</b>${username ? ` (@${escHtml(username)})` : ''} · <code>${escHtml(userId)}</code>`,
        bio ? `Bio: <i>${escHtml(bio)}</i>` : '',
      ].filter(Boolean).join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: {
        inline_keyboard: [[
          { text: '✅ Approve', callback_data: `guard:approve:${chatId}:${userId}` },
          { text: '❌ Decline', callback_data: `guard:decline:${chatId}:${userId}` },
          { text: '⏳ Queue', callback_data: `guard:queue:${chatId}:${userId}` },
        ]],
      },
    });
  }

  return { ok: true, handled: 'chat_join_request', docId };
}

export async function handleGuardCallback(cq, env, fs, tgApi, isAuthorizedFn) {
  const parts = String((cq && cq.data) || '').split(':');
  const op = parts[1];
  const chatId = cleanChatId(parts[2]);
  const userId = cleanUserId(parts[3]);
  const msg = (cq && cq.message) || {};
  const actorChatId = msg.chat && msg.chat.id;
  const actorUserId = (cq && cq.from && cq.from.id) || actorChatId;

  if (!['approve', 'decline', 'queue'].includes(op) || !chatId || !userId) {
    await tgApi(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Invalid guard action.' });
    return { ok: false, handled: 'guard_invalid' };
  }

  const authorized = await isAuthorizedFn(env, fs, actorChatId, actorUserId);
  if (!authorized) {
    await tgApi(env, 'answerCallbackQuery', {
      callback_query_id: cq.id,
      text: '⛔ Only authorized admins can approve or reject join requests.',
      show_alert: true,
    });
    return { ok: true, denied: true, handled: 'guard_denied' };
  }

  let status = 'pending';
  let apiRes = { ok: true };
  if (op === 'approve') {
    apiRes = await tgApi(env, 'approveChatJoinRequest', { chat_id: Number(chatId), user_id: Number(userId) });
    status = apiRes.ok ? 'approved' : 'pending';
  } else if (op === 'decline') {
    apiRes = await tgApi(env, 'declineChatJoinRequest', { chat_id: Number(chatId), user_id: Number(userId) });
    status = apiRes.ok ? 'declined' : 'pending';
  } else {
    status = 'queued';
  }

  if (fs && fs.configured) {
    await fs.setDocument(
      `tgJoinRequests/${joinRequestDocId(chatId, userId)}`,
      {
        status,
        moderatedBy: String(actorUserId || ''),
        updatedAtMs: Date.now(),
      },
      { merge: true, serverTimestampFields: ['updatedAt'] }
    ).catch(() => {});
  }

  const label = op === 'approve'
    ? (apiRes.ok ? '✅ Approved!' : `⚠️ ${apiRes.reason || 'Failed'}`)
    : op === 'decline'
      ? (apiRes.ok ? '❌ Declined.' : `⚠️ ${apiRes.reason || 'Failed'}`)
      : '⏳ Added to review queue.';

  await tgApi(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: label });

  if (actorChatId && msg.message_id) {
    const suffix = op === 'approve' ? 'APPROVED' : op === 'decline' ? 'DECLINED' : 'QUEUED';
    await tgApi(env, 'editMessageReplyMarkup', {
      chat_id: actorChatId,
      message_id: msg.message_id,
      reply_markup: {
        inline_keyboard: [[{ text: `🛡️ Status: ${suffix}`, callback_data: `guard:noop:${chatId}:${userId}` }]],
      },
    }).catch(() => {});
  }

  return { ok: apiRes.ok, handled: `guard:${op}`, status };
}

export async function verifyGuardJoinFromMiniApp(fs, env, { chatId, verifiedUser }, tgApi) {
  const cleanChat = cleanChatId(chatId);
  const userId = cleanUserId(verifiedUser && verifiedUser.telegramId);
  if (!cleanChat || !userId) {
    return { ok: false, status: 400, error: 'Invalid chat or Telegram user ID.' };
  }
  const docPath = `tgJoinRequests/${joinRequestDocId(cleanChat, userId)}`;
  let reqData = null;
  if (fs && fs.configured) {
    const snap = await fs.getDocument(docPath).catch(() => ({ exists: false }));
    if (!snap.exists) {
      return { ok: false, status: 404, error: 'No pending join request found for this Telegram account.' };
    }
    reqData = snap.data() || {};
    if (reqData.status === 'declined') {
      return { ok: false, status: 403, error: 'This join request was declined by an administrator.' };
    }
    if (reqData.status === 'approved') {
      return { ok: true, alreadyApproved: true, chatTitle: String(reqData.chatTitle || 'Group') };
    }
  }

  const approveRes = await tgApi(env, 'approveChatJoinRequest', {
    chat_id: Number(cleanChat),
    user_id: Number(userId),
  });
  if (!approveRes.ok) {
    return { ok: false, status: 502, error: approveRes.reason || 'Telegram could not approve this request.' };
  }
  if (fs && fs.configured) {
    await fs.setDocument(
      docPath,
      { status: 'approved', verifiedVia: 'miniapp', updatedAtMs: Date.now() },
      { merge: true, serverTimestampFields: ['updatedAt'] }
    ).catch(() => {});
  }
  return { ok: true, approved: true, chatTitle: String((reqData && reqData.chatTitle) || 'Group') };
}

export async function buildGuardQueueSummary(fs) {
  if (!fs || !fs.configured) {
    return `🛡️ <b>Guard Mode</b>\nFirestore is not configured yet for queue storage.`;
  }
  let pending = 0;
  let queued = 0;
  let approved = 0;
  let declined = 0;
  try {
    const docs = await fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'tgJoinRequests' }],
        limit: 100,
      },
    });
    for (const d of docs) {
      const s = String((d.data ? d.data().status : '') || '');
      if (s === 'pending') pending += 1;
      else if (s === 'queued') queued += 1;
      else if (s === 'approved') approved += 1;
      else if (s === 'declined') declined += 1;
    }
  } catch (_) {}
  return [
    `🛡️ <b>ADMxTV Guard Mode Queue</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `• Pending: <code>${pending}</code>`,
    `• Queued for Review: <code>${queued}</code>`,
    `• Approved: <code>${approved}</code>`,
    `• Declined: <code>${declined}</code>`,
  ].join('\n');
}

// --- 4. Secretary Mode (Business / Chat Automation) ---
export async function handleBusinessConnection(conn, env, fs, tgApi) {
  if (!conn || !conn.id) return { ok: true, ignored: true };
  const connId = String(conn.id).slice(0, 128);
  const ownerId = cleanUserId(conn.user && conn.user.id);
  const userChatId = cleanChatId(conn.user_chat_id || ownerId);
  const canReply = Boolean(conn.can_reply);
  const isEnabled = Boolean(conn.is_enabled);

  if (fs && fs.configured) {
    await fs.setDocument(
      `tgBusinessConnections/${connId}`,
      {
        connectionId: connId,
        ownerUserId: ownerId,
        userChatId,
        canReply,
        isEnabled,
        updatedAtMs: Date.now(),
      },
      { merge: true, serverTimestampFields: ['updatedAt'] }
    ).catch(() => {});
  }

  if (userChatId) {
    const stateLabel = isEnabled
      ? (canReply ? 'Active (can reply)' : 'Active (read-only)')
      : 'Disconnected';
    await tgApi(env, 'sendMessage', {
      chat_id: userChatId,
      text: `🤝 <b>ADMxTV Secretary Mode Updated</b>\nStatus: <code>${escHtml(stateLabel)}</code>\nUse /secretary to manage auto-reply triggers.`,
      parse_mode: 'HTML',
    }).catch(() => {});
  }

  return { ok: true, handled: 'business_connection', isEnabled, canReply };
}

export async function handleBusinessMessage(msg, env, fs, tgApi) {
  if (!msg || !msg.business_connection_id || !msg.chat) return { ok: true, ignored: true };
  const connId = String(msg.business_connection_id).slice(0, 128);
  const text = String(msg.text || '').trim();
  if (!text) return { ok: true, ignored: true };

  let conn = null;
  if (fs && fs.configured) {
    const snap = await fs.getDocument(`tgBusinessConnections/${connId}`).catch(() => ({ exists: false }));
    if (snap.exists) conn = snap.data() || null;
  }

  // Never reply when disabled, read-only, or when the sender is the owner themselves (prevents self-loops)
  if (!conn || !conn.isEnabled || !conn.canReply) return { ok: true, ignored: true };
  const senderId = cleanUserId(msg.from && msg.from.id);
  if (senderId && conn.ownerUserId && senderId === conn.ownerUserId) return { ok: true, ignored: true };

  // Respond only to explicit quick triggers so ordinary private conversations are never interrupted
  const lower = text.toLowerCase();
  const autoReplyEnabled = conn.autoReplyEnabled !== false;
  if (!autoReplyEnabled) return { ok: true, ignored: true };

  let replyText = '';
  if (lower === '!admxtv' || lower === '!tv' || lower === '/admxtv') {
    replyText = `ADMxTV Live TV: ${WEB_PLAYER_URL}\nApps: ${APPS_URL}`;
  } else if (lower === '!apps') {
    replyText = `Download ADMxTV (Android, Windows, macOS, Linux, iOS): ${APPS_URL}`;
  } else if (lower === '!status') {
    replyText = `ADMxTV Live Server Status: ${STATUS_URL}`;
  } else if (lower === '!help') {
    replyText = 'ADMxTV Secretary triggers: !admxtv, !tv, !apps, !status';
  } else if (conn.customGreeting && lower === '!hi') {
    replyText = String(conn.customGreeting).slice(0, 300);
  } else {
    return { ok: true, ignored: true };
  }

  const res = await tgApi(env, 'sendMessage', {
    chat_id: msg.chat.id,
    business_connection_id: connId,
    text: replyText,
    disable_web_page_preview: true,
  });
  return { ok: res.ok, handled: 'business_message' };
}

export async function handleEditedBusinessMessage(msg) {
  return { ok: true, ignored: true, handled: msg && msg.business_connection_id ? 'edited_business_message' : null };
}

export async function handleDeletedBusinessMessages(ev) {
  return { ok: true, ignored: true, handled: ev && ev.business_connection_id ? 'deleted_business_messages' : null };
}

export async function buildSecretaryMenu(ownerUserId, fs) {
  let conn = null;
  if (fs && fs.configured && ownerUserId) {
    try {
      const docs = await fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'tgBusinessConnections' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'ownerUserId' },
              op: 'EQUAL',
              value: { stringValue: String(ownerUserId) },
            },
          },
          limit: 1,
        },
      });
      if (docs[0]) conn = docs[0].data ? docs[0].data() : null;
    } catch (_) {}
  }

  if (!conn) {
    return {
      text: [
        `🤝 <b>ADMxTV Secretary Mode</b>`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `No active Chat Automation connection linked to your account yet.`,
        ``,
        `Enable it in Telegram: <i>Settings → Telegram Business / Chat Automation</i> and choose this bot.`,
      ].join('\n'),
      replyMarkup: {
        inline_keyboard: [[{ text: '📺 Open Mini App', web_app: { url: MINI_APP_URL } }]],
      },
    };
  }

  const autoOn = conn.autoReplyEnabled !== false;
  return {
    text: [
      `🤝 <b>ADMxTV Secretary Mode</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Connection: <code>${conn.isEnabled ? 'ACTIVE' : 'PAUSED'}</code>`,
      `Reply permission: <code>${conn.canReply ? 'YES' : 'READ-ONLY'}</code>`,
      `Auto triggers (<code>!admxtv</code>, <code>!tv</code>, <code>!apps</code>, <code>!status</code>): <code>${autoOn ? 'ON' : 'OFF'}</code>`,
    ].join('\n'),
    replyMarkup: {
      inline_keyboard: [[
        {
          text: autoOn ? '⏸ Turn Auto-Reply OFF' : '▶️ Turn Auto-Reply ON',
          callback_data: `sec:${autoOn ? 'off' : 'on'}:${conn.connectionId}`,
        },
      ]],
    },
  };
}

export async function handleSecretaryCallback(cq, env, fs, tgApi) {
  const parts = String((cq && cq.data) || '').split(':');
  const op = parts[1];
  const connId = parts.slice(2).join(':').slice(0, 128);
  const callerId = cleanUserId(cq && cq.from && cq.from.id);
  if (!['on', 'off'].includes(op) || !connId || !callerId || !fs || !fs.configured) {
    await tgApi(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Unavailable.' });
    return { ok: false, handled: 'secretary_invalid' };
  }

  const snap = await fs.getDocument(`tgBusinessConnections/${connId}`).catch(() => ({ exists: false }));
  const conn = snap.exists ? (snap.data() || {}) : null;
  if (!conn || String(conn.ownerUserId || '') !== callerId) {
    await tgApi(env, 'answerCallbackQuery', {
      callback_query_id: cq.id,
      text: '⛔ Only the connection owner can modify this setting.',
      show_alert: true,
    });
    return { ok: true, denied: true, handled: 'secretary_denied' };
  }

  const nextAuto = op === 'on';
  await fs.setDocument(
    `tgBusinessConnections/${connId}`,
    { autoReplyEnabled: nextAuto, updatedAtMs: Date.now() },
    { merge: true, serverTimestampFields: ['updatedAt'] }
  ).catch(() => {});

  await tgApi(env, 'answerCallbackQuery', {
    callback_query_id: cq.id,
    text: nextAuto ? 'Auto-reply enabled.' : 'Auto-reply paused.',
  });

  if (cq.message && cq.message.chat && cq.message.message_id) {
    const view = await buildSecretaryMenu(callerId, fs);
    await tgApi(env, 'editMessageText', {
      chat_id: cq.message.chat.id,
      message_id: cq.message.message_id,
      text: view.text,
      parse_mode: 'HTML',
      reply_markup: view.replyMarkup,
    }).catch(() => {});
  }

  return { ok: true, handled: `sec:${op}`, autoReplyEnabled: nextAuto };
}

// --- 5. Bot Management Mode (managed_bot) ---
export async function handleManagedBotUpdate(ev, env, fs, tgApi) {
  if (!ev || !ev.bot || !ev.user) return { ok: true, ignored: true };
  const ownerId = cleanUserId(ev.user.id);
  const botId = cleanUserId(ev.bot.id);
  const botUsername = String(ev.bot.username || '').replace(/^@/, '').slice(0, 64);
  const botFirstName = String(ev.bot.first_name || 'Managed Bot').slice(0, 64);
  if (!ownerId || !botId) return { ok: true, ignored: true };

  // Store metadata ONLY — never persist raw managed bot tokens in plaintext inside Firestore
  if (fs && fs.configured) {
    await fs.setDocument(
      `tgManagedBots/${botId}`,
      {
        botId,
        ownerUserId: ownerId,
        botUsername,
        firstName: botFirstName,
        status: 'active',
        updatedAtMs: Date.now(),
      },
      { merge: true, serverTimestampFields: ['createdAt', 'updatedAt'] }
    ).catch(() => {});
  }

  await tgApi(env, 'sendMessage', {
    chat_id: ownerId,
    text: [
      `🤖 <b>Managed Bot Registered</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `Name: <b>${escHtml(botFirstName)}</b>`,
      botUsername ? `Handle: @${escHtml(botUsername)}` : `Bot ID: <code>${escHtml(botId)}</code>`,
      ``,
      `Use /mybots to view your managed bots.`,
    ].join('\n'),
    parse_mode: 'HTML',
  }).catch(() => {});

  return { ok: true, handled: 'managed_bot', botId };
}

export async function buildMyBotsMessage(ownerUserId, fs) {
  let bots = [];
  if (fs && fs.configured && ownerUserId) {
    try {
      const docs = await fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'tgManagedBots' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'ownerUserId' },
              op: 'EQUAL',
              value: { stringValue: String(ownerUserId) },
            },
          },
          limit: 15,
        },
      });
      bots = docs.map((d) => (d.data ? d.data() : {})).filter((b) => b && b.botId);
    } catch (_) {}
  }

  if (bots.length === 0) {
    return [
      `🤖 <b>ADMxTV Bot Management</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `You don't have any managed child bots linked yet.`,
      `Create or connect a bot through Bot Management Mode to monitor it right here.`,
    ].join('\n');
  }

  const lines = bots.map((b) => `• <b>${escHtml(b.firstName || 'Bot')}</b>${b.botUsername ? ` (@${escHtml(b.botUsername)})` : ''} — <code>${escHtml(b.status || 'active')}</code>`);
  return [
    `🤖 <b>Your Managed Bots (${bots.length})</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    ...lines,
  ].join('\n');
}

// --- 6. Bot-to-Bot Communication Mode (with strict anti-loop guard) ---
function checkPeerBotRateLimit(peerId, nowMs = Date.now()) {
  const key = String(peerId || '');
  const entry = peerBotRateMemory.get(key) || { windowStartMs: nowMs, count: 0, lastReplyMs: 0 };
  if (nowMs - entry.windowStartMs > PEER_BOT_WINDOW_MS) {
    entry.windowStartMs = nowMs;
    entry.count = 0;
  }
  if (entry.lastReplyMs > 0 && nowMs - entry.lastReplyMs < PEER_BOT_MIN_GAP_MS) {
    return false;
  }
  if (entry.count >= PEER_BOT_MAX_PER_WINDOW) {
    return false;
  }
  entry.count += 1;
  entry.lastReplyMs = nowMs;
  peerBotRateMemory.set(key, entry);
  return true;
}

function isPeerBotAllowed(fromBot, env) {
  const rawList = String((env && env.TELEGRAM_ALLOWED_PEER_BOTS) || '').trim();
  if (!rawList) return true;
  const allowSet = new Set(rawList.split(',').map((s) => s.trim().replace(/^@/, '').toLowerCase()).filter(Boolean));
  const id = String((fromBot && fromBot.id) || '');
  const uname = String((fromBot && fromBot.username) || '').replace(/^@/, '').toLowerCase();
  return allowSet.has(id) || (Boolean(uname) && allowSet.has(uname));
}

export function resetPeerBotRateLimitsForTests() {
  peerBotRateMemory.clear();
}

export async function handlePeerBotMessage(message, env, fs, tgApi) {
  if (!message || !message.from || !message.from.is_bot || !message.chat) {
    return { ok: true, ignored: true };
  }
  const peerId = cleanUserId(message.from.id);
  const peerUsername = String(message.from.username || '').replace(/^@/, '').toLowerCase();
  const selfHandle = cleanBotHandle(env).toLowerCase();
  const text = String(message.text || '').trim();

  // Strict anti-loop guards: ignore self, ignore already-marked messages, ignore empty non-command chatter
  if (!peerId || peerUsername === selfHandle || !text || text.includes(LOOP_GUARD_MARKER)) {
    return { ok: true, ignored: true };
  }
  if (!isPeerBotAllowed(message.from, env)) {
    return { ok: true, ignored: true };
  }

  // In group chats, only respond when explicitly addressed or mentioning @ABsTVBOT
  const isPrivate = message.chat.type === 'private';
  const addressedMe = new RegExp(`@${selfHandle}\\b`, 'i').test(text) || /^\/[a-z_]+@/i.test(text) && text.toLowerCase().includes(`@${selfHandle}`);
  if (!isPrivate && !addressedMe) {
    return { ok: true, ignored: true };
  }

  const firstToken = text.split(/\s+/)[0].toLowerCase().split('@')[0];
  const allowedPeerCmds = ['/ping', '/status', '/health', '/apps', '/watch', '/info', '/help'];
  if (!allowedPeerCmds.includes(firstToken)) {
    return { ok: true, ignored: true };
  }
  if (!checkPeerBotRateLimit(peerId)) {
    return { ok: true, ignored: true, rateLimited: true };
  }

  let responseText = '';
  if (firstToken === '/ping') {
    responseText = `pong · ADMxTV Bot (@${cleanBotHandle(env)}) online`;
  } else if (firstToken === '/status' || firstToken === '/health') {
    let apiState = 'unknown';
    try {
      const r = await fetch(API_HEALTH_URL, { method: 'GET' });
      apiState = r.ok ? 'online' : `http_${r.status}`;
    } catch (_) {
      apiState = 'unreachable';
    }
    responseText = `ADMxTV status: api=${apiState} · modes=inline,guest,guard,secretary,managed,b2b · url=${STATUS_URL}`;
  } else if (firstToken === '/apps') {
    responseText = `ADMxTV Apps: ${APPS_URL}`;
  } else if (firstToken === '/watch') {
    responseText = `ADMxTV Live TV: ${WEB_PLAYER_URL} · MiniApp: ${MINI_APP_URL}`;
  } else {
    responseText = `ADMxTV Bot-to-Bot commands: /ping, /status, /health, /apps, /watch, /info`;
  }

  const res = await tgApi(env, 'sendMessage', {
    chat_id: message.chat.id,
    reply_to_message_id: message.message_id,
    text: `${responseText}${LOOP_GUARD_MARKER}`,
    disable_web_page_preview: true,
  });

  if (fs && fs.configured) {
    const id = `b2b_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await fs.setDocument(
      `tgBotPeerLogs/${id}`,
      { peerId, peerUsername: peerUsername.slice(0, 64), cmd: firstToken, ok: Boolean(res.ok), utcDate: toUtcDateKey(Date.now()) },
      { serverTimestampFields: ['createdAt'] }
    ).catch(() => {});
  }

  return { ok: res.ok, handled: `peer_bot:${firstToken}` };
}
