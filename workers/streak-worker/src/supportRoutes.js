/**
 * Telegram Bot Support Ticket System + Admin Portal API (/admin/support/*).
 * Stores tickets in Firestore `supportTickets/{ticketId}` and per-user prompt state
 * in `telegramUserStates/{key}` (zero Durable Objects, zero Paid KV).
 */
import { resolveAlertDispatchConfig } from './vaultRoutes.js';

const ADMIN_URL = 'https://ipstv.xup.workers.dev/';
const SUPPORT_STATE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const REPLY_STATE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const SUPPORT_COOLDOWN_MS = 15 * 1000; // 15s anti-spam cooldown per user
const MAX_TICKET_TEXT = 1500;
const MAX_REPLY_TEXT = 1500;
const TICKET_ID_RE = /^st_\d{10,16}_[a-f0-9]{4,12}$/;

function randomHex(byteLen = 3) {
  const b = new Uint8Array(byteLen);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

function escHtml(input) {
  return String(input == null ? '' : input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeSettled(p, fallback) {
  return Promise.resolve(p).catch(() => fallback);
}

async function tgBotCall(token, method, payload) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return { ok: false, error: 'telegram_not_configured' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`https://api.telegram.org/bot${cleanToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      return {
        ok: false,
        httpStatus: res.status,
        error: String((json && json.description) || `http_${res.status}`).slice(0, 180)
      };
    }
    return { ok: true, result: json.result };
  } catch (err) {
    return {
      ok: false,
      httpStatus: 0,
      error: err && err.name === 'AbortError' ? 'Telegram timeout' : 'Network error'
    };
  } finally {
    clearTimeout(timer);
  }
}

export function buildSupportGroupKeyboard(ticketId, status = 'open') {
  const isClosed = status === 'closed';
  return {
    inline_keyboard: [
      [
        { text: '💬 Reply User', callback_data: `sup:reply:${ticketId}` },
        isClosed
          ? { text: '🔓 Reopen', callback_data: `sup:reopen:${ticketId}` }
          : { text: '✅ Resolve / Close', callback_data: `sup:close:${ticketId}` }
      ],
      [
        { text: '🛡️ Open Support Panel', url: ADMIN_URL }
      ]
    ]
  };
}

export function buildSupportGroupMessage(ticket) {
  const status = String(ticket.status || 'open');
  const statusBadge = status === 'closed'
    ? '✅ CLOSED'
    : status === 'replied'
      ? '💬 REPLIED'
      : '🟢 OPEN';
  const userName = escHtml(ticket.telegramName || 'Telegram User');
  const uname = ticket.telegramUsername ? ` (@${escHtml(ticket.telegramUsername)})` : '';
  const replies = Array.isArray(ticket.replies) ? ticket.replies : [];
  const lastReply = replies.length > 0 ? replies[replies.length - 1] : null;
  const lines = [
    `🎧 <b>ADMxTV Support Ticket</b>  •  <b>${statusBadge}</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `<b>Ticket:</b> <code>#${escHtml(ticket.id)}</code>`,
    `<b>User:</b> ${userName}${uname}`,
    `<b>Chat ID:</b> <code>${escHtml(ticket.telegramChatId)}</code>`,
    ``,
    `<b>Message:</b>`,
    escHtml(ticket.message || '')
  ];
  if (lastReply) {
    const sender = lastReply.from === 'admin' ? '🛡️ Admin' : '👤 User';
    lines.push('');
    lines.push(`<b>Latest Reply (${sender}${lastReply.senderLabel ? ` • ${escHtml(lastReply.senderLabel)}` : ''}):</b>`);
    lines.push(escHtml(String(lastReply.text || '').slice(0, 600)));
  }
  if (replies.length > 1) {
    lines.push(`<i>Total replies: ${replies.length}</i>`);
  }
  return lines.join('\n');
}

export async function getUserBotState(fs, key) {
  if (!fs || !fs.configured) return null;
  const snap = await safeSettled(fs.getDocument(`telegramUserStates/${key}`), null);
  if (!snap || !snap.exists) return null;
  return snap.data() || null;
}

export async function setSupportAwaitingState(fs, chatId, lang = 'bn', extra = {}) {
  if (!fs || !fs.configured) return;
  const nowMs = Date.now();
  await safeSettled(
    fs.setDocument(`telegramUserStates/${String(chatId)}`, {
      mode: 'awaiting_support',
      lang: lang === 'en' ? 'en' : 'bn',
      updatedAtMs: nowMs,
      expiresAtMs: nowMs + SUPPORT_STATE_TTL_MS,
      ...extra
    }),
    null
  );
}

export async function clearSupportAwaitingState(fs, chatId, extra = {}) {
  if (!fs || !fs.configured) return;
  await safeSettled(
    fs.setDocument(`telegramUserStates/${String(chatId)}`, {
      mode: '',
      updatedAtMs: Date.now(),
      expiresAtMs: 0,
      ...extra
    }),
    null
  );
}

export async function setAdminPendingReply(fs, groupChatId, adminUserId, ticketId) {
  if (!fs || !fs.configured) return;
  const nowMs = Date.now();
  await safeSettled(
    fs.setDocument(`telegramUserStates/reply_${String(groupChatId)}_${String(adminUserId)}`, {
      mode: 'awaiting_support_reply',
      ticketId: String(ticketId),
      groupChatId: String(groupChatId),
      adminUserId: String(adminUserId),
      updatedAtMs: nowMs,
      expiresAtMs: nowMs + REPLY_STATE_TTL_MS
    }),
    null
  );
}

export async function getAdminPendingReply(fs, groupChatId, adminUserId) {
  const st = await getUserBotState(fs, `reply_${String(groupChatId)}_${String(adminUserId)}`);
  if (!st || st.mode !== 'awaiting_support_reply') return null;
  if (Number(st.expiresAtMs || 0) < Date.now()) return null;
  return st.ticketId && TICKET_ID_RE.test(st.ticketId) ? st : null;
}

export async function clearAdminPendingReply(fs, groupChatId, adminUserId) {
  if (!fs || !fs.configured) return;
  await safeSettled(
    fs.deleteDocument
      ? fs.deleteDocument(`telegramUserStates/reply_${String(groupChatId)}_${String(adminUserId)}`)
      : fs.setDocument(`telegramUserStates/reply_${String(groupChatId)}_${String(adminUserId)}`, { mode: '', expiresAtMs: 0 }),
    null
  );
}

async function resolveSupportGroupTarget(fs, env) {
  return resolveAlertDispatchConfig(fs, env, 'support', { ignoreEventFilter: true, category: 'support' }).catch(() => ({
    shouldSend: false,
    reason: 'resolve_failed'
  }));
}

async function syncGroupTicketCard(env, fs, ticket) {
  const gChatId = String(ticket.groupChatId || '').trim();
  const gMsgId = Math.floor(Number(ticket.groupMessageId || 0));
  if (!gChatId || gMsgId <= 0) return { ok: false, reason: 'no_group_message' };
  const token = String((env && env.TELEGRAM_BOT_TOKEN) || '').trim();
  let useToken = token;
  if (!useToken) {
    const target = await resolveSupportGroupTarget(fs, env);
    if (target.shouldSend && target.botToken) useToken = target.botToken;
  }
  if (!useToken) return { ok: false, reason: 'no_bot_token' };
  return tgBotCall(useToken, 'editMessageText', {
    chat_id: gChatId,
    message_id: gMsgId,
    text: buildSupportGroupMessage(ticket),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: buildSupportGroupKeyboard(ticket.id, ticket.status)
  });
}

/**
 * Verifies whether a callback/reply sender inside a Telegram group is authorized to manage tickets.
 */
export async function isAuthorizedSupportResponder(env, fs, chatId, userId) {
  const envAdminChat = String((env && env.TELEGRAM_CHAT_ID) || '').trim();
  if (envAdminChat && (String(chatId) === envAdminChat || String(userId) === envAdminChat)) {
    return true;
  }
  if (!fs || !fs.configured) return false;
  const target = await resolveSupportGroupTarget(fs, env);
  if (!target.shouldSend || String(target.chatId) !== String(chatId)) {
    return false;
  }
  const token = String(target.botToken || (env && env.TELEGRAM_BOT_TOKEN) || '').trim();
  if (!token) return false;
  const memberRes = await tgBotCall(token, 'getChatMember', {
    chat_id: chatId,
    user_id: userId
  });
  if (!memberRes.ok || !memberRes.result) return false;
  const status = String(memberRes.result.status || '').toLowerCase();
  return status === 'creator' || status === 'administrator';
}

export async function submitSupportTicket(fs, env, { chatId, from = {}, message, lang = 'bn' }) {
  const cleanText = String(message || '').trim().slice(0, MAX_TICKET_TEXT);
  if (!cleanText) {
    return { ok: false, error: 'empty_message' };
  }
  const nowMs = Date.now();
  const prevState = await getUserBotState(fs, String(chatId));
  if (prevState && nowMs - Number(prevState.lastSupportAtMs || 0) < SUPPORT_COOLDOWN_MS) {
    return { ok: false, error: 'rate_limited' };
  }

  const ticketId = `st_${nowMs}_${randomHex(3)}`;
  const fullName = [from.first_name, from.last_name].filter(Boolean).join(' ').trim() || 'Telegram User';
  const username = String(from.username || '').replace(/^@/, '').slice(0, 64);
  const ticket = {
    id: ticketId,
    telegramUserId: String(from.id || chatId),
    telegramChatId: String(chatId),
    telegramUsername: username,
    telegramName: fullName.slice(0, 80),
    lang: lang === 'en' ? 'en' : 'bn',
    message: cleanText,
    status: 'open',
    source: 'telegram_bot',
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    groupChatId: '',
    groupThreadId: 0,
    groupMessageId: 0,
    groupError: '',
    replies: []
  };

  // Dispatch ticket card with inline action buttons to configured Support topic/group
  const target = await resolveSupportGroupTarget(fs, env);
  if (target.shouldSend && target.botToken && target.chatId) {
    const payload = {
      chat_id: target.chatId,
      text: buildSupportGroupMessage(ticket),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: buildSupportGroupKeyboard(ticketId, 'open')
    };
    if (Number(target.threadId || 0) > 0) {
      payload.message_thread_id = Number(target.threadId);
    }
    let sent = await tgBotCall(target.botToken, 'sendMessage', payload);
    if (!sent.ok && payload.message_thread_id && /thread not found|TOPIC_CLOSED|TOPIC_DELETED|message_thread_id/i.test(String(sent.error || ''))) {
      delete payload.message_thread_id;
      sent = await tgBotCall(target.botToken, 'sendMessage', payload);
    }
    if (sent.ok && sent.result) {
      ticket.groupChatId = String(target.chatId);
      ticket.groupThreadId = Number(sent.result.message_thread_id || payload.message_thread_id || 0);
      ticket.groupMessageId = Number(sent.result.message_id || 0);
    } else {
      ticket.groupError = String(sent.error || 'send_failed').slice(0, 180);
    }
  } else {
    ticket.groupError = String(target.reason || 'support_group_unconfigured');
  }

  if (fs && fs.configured) {
    await fs.setDocument(`supportTickets/${ticketId}`, ticket, { serverTimestampFields: ['createdAt', 'updatedAt'] });
    await clearSupportAwaitingState(fs, chatId, { lastSupportAtMs: nowMs });
    // Add to Admin bell notifications
    await safeSettled(
      fs.setDocument(
        `adminNotifications/an_${nowMs}_${randomHex(3)}`,
        {
          severity: 'info',
          type: 'support',
          title: `New Support Ticket #${ticketId.slice(-6)}`,
          message: `${fullName}${username ? ` (@${username})` : ''}: ${cleanText.slice(0, 220)}`,
          targetUid: ticket.telegramUserId,
          read: false,
          telegramSent: ticket.groupMessageId > 0
        },
        { serverTimestampFields: ['createdAt'] }
      ),
      null
    );
  }

  return { ok: true, ticket };
}

export async function applySupportReply(
  fs,
  env,
  { ticketId, text, senderLabel = 'Admin', via = 'admin_panel' }
) {
  const cleanId = String(ticketId || '').trim();
  const cleanText = String(text || '').trim().slice(0, MAX_REPLY_TEXT);
  if (!TICKET_ID_RE.test(cleanId)) return { ok: false, status: 400, error: 'Invalid ticket ID.' };
  if (!cleanText) return { ok: false, status: 400, error: 'Reply message cannot be empty.' };

  const snap = await fs.getDocument(`supportTickets/${cleanId}`);
  if (!snap || !snap.exists) return { ok: false, status: 404, error: 'Support ticket not found.' };
  const ticket = { id: cleanId, ...(snap.data() || {}) };
  const nowMs = Date.now();

  const botToken = String((env && env.TELEGRAM_BOT_TOKEN) || '').trim();
  if (!botToken) {
    return { ok: false, status: 503, error: 'TELEGRAM_BOT_TOKEN is not configured.' };
  }

  const dmHeader = ticket.lang === 'en'
    ? `🎧 <b>ADMxTV Support Reply</b> (<code>#${escHtml(cleanId.slice(-6))}</code>)`
    : `🎧 <b>ADMxTV সাপোর্ট উত্তর</b> (<code>#${escHtml(cleanId.slice(-6))}</code>)`;
  const dmRes = await tgBotCall(botToken, 'sendMessage', {
    chat_id: ticket.telegramChatId,
    text: `${dmHeader}\n━━━━━━━━━━━━━━━━━━━━━━\n${escHtml(cleanText)}`,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [[
        { text: ticket.lang === 'en' ? '🎧 Reply Support' : '🎧 আবার লিখুন', callback_data: `cmd:support:${ticket.lang === 'en' ? 'en' : 'bn'}` }
      ]]
    }
  });
  if (!dmRes.ok) {
    return { ok: false, status: 502, error: `Could not deliver Telegram reply: ${dmRes.error || 'send_failed'}` };
  }

  const replyEntry = {
    id: `sr_${nowMs}_${randomHex(2)}`,
    from: 'admin',
    senderLabel: String(senderLabel || 'Admin').slice(0, 64),
    text: cleanText,
    atMs: nowMs,
    via
  };
  const nextReplies = [...(Array.isArray(ticket.replies) ? ticket.replies : []), replyEntry].slice(-40);
  const updatedTicket = {
    ...ticket,
    status: ticket.status === 'closed' ? 'closed' : 'replied',
    replies: nextReplies,
    updatedAtMs: nowMs
  };
  await fs.updateDocument(`supportTickets/${cleanId}`, {
    status: updatedTicket.status,
    replies: nextReplies,
    updatedAtMs: nowMs
  }, { serverTimestampFields: ['updatedAt'] });

  await syncGroupTicketCard(env, fs, updatedTicket).catch(() => {});
  return { ok: true, ticket: updatedTicket, reply: replyEntry };
}

export async function applySupportStatus(fs, env, { ticketId, status, actorLabel = 'Admin' }) {
  const cleanId = String(ticketId || '').trim();
  const nextStatus = status === 'closed' ? 'closed' : status === 'open' ? 'open' : '';
  if (!TICKET_ID_RE.test(cleanId) || !nextStatus) {
    return { ok: false, status: 400, error: 'Valid ticketId and status ("open" or "closed") required.' };
  }
  const snap = await fs.getDocument(`supportTickets/${cleanId}`);
  if (!snap || !snap.exists) return { ok: false, status: 404, error: 'Support ticket not found.' };
  const ticket = { id: cleanId, ...(snap.data() || {}) };
  const nowMs = Date.now();
  const updatedTicket = { ...ticket, status: nextStatus, updatedAtMs: nowMs };

  await fs.updateDocument(`supportTickets/${cleanId}`, {
    status: nextStatus,
    updatedAtMs: nowMs,
    ...(nextStatus === 'closed' ? { closedBy: String(actorLabel || 'Admin').slice(0, 80) } : {})
  }, { serverTimestampFields: ['updatedAt'] });

  await syncGroupTicketCard(env, fs, updatedTicket).catch(() => {});

  if (nextStatus === 'closed' && env && env.TELEGRAM_BOT_TOKEN) {
    const closeMsg = ticket.lang === 'en'
      ? `✅ Your support ticket <code>#${escHtml(cleanId.slice(-6))}</code> has been resolved and closed. Need more help? Tap Support anytime!`
      : `✅ আপনার সাপোর্ট টিকিট <code>#${escHtml(cleanId.slice(-6))}</code> সমাধান করে বন্ধ করা হয়েছে। আবার সাহায্য লাগলে যেকোনো সময় সাপোর্ট বাটনে চাপুন!`;
    await tgBotCall(env.TELEGRAM_BOT_TOKEN, 'sendMessage', {
      chat_id: ticket.telegramChatId,
      text: closeMsg,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    }).catch(() => {});
  }
  return { ok: true, ticket: updatedTicket };
}

export async function handleSupportRoute({
  route,
  request,
  body,
  decoded,
  uid,
  env,
  fs,
  corsHeaders,
  jsonResponse,
  requireRole,
  writeAuditLog
}) {
  // GET /admin/support/tickets (Role >= moderator)
  if (request.method === 'GET' && route === '/admin/support/tickets') {
    const denied = requireRole('moderator');
    if (denied) return denied;
    const urlObj = new URL(request.url);
    const statusFilter = String(urlObj.searchParams.get('status') || 'all').toLowerCase();
    const q = String(urlObj.searchParams.get('q') || '').trim().toLowerCase();
    const limit = Math.max(1, Math.min(100, Math.floor(Number(urlObj.searchParams.get('limit') || 60))));
    const cursor = Math.max(0, Math.floor(Number(urlObj.searchParams.get('cursor') || 0)));

    const docs = await safeSettled(
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'supportTickets' }],
          limit: Math.min(250, cursor + limit + 80)
        }
      }),
      []
    );
    const all = docs
      .map((d) => {
        const id = String(d.name || '').split('/').pop();
        return { id, ...(d.data() || {}) };
      })
      .sort((a, b) => Number(b.updatedAtMs || b.createdAtMs || 0) - Number(a.updatedAtMs || a.createdAtMs || 0));

    const counts = {
      all: all.length,
      open: all.filter((t) => (t.status || 'open') === 'open').length,
      replied: all.filter((t) => t.status === 'replied').length,
      closed: all.filter((t) => t.status === 'closed').length
    };
    const filtered = all.filter((t) => {
      if (statusFilter !== 'all' && (t.status || 'open') !== statusFilter) return false;
      if (!q) return true;
      return `${t.id} ${t.telegramName || ''} ${t.telegramUsername || ''} ${t.telegramChatId || ''} ${t.message || ''}`.toLowerCase().includes(q);
    });
    const tickets = filtered.slice(cursor, cursor + limit);
    const hasMore = cursor + tickets.length < filtered.length;

    return jsonResponse(
      {
        ok: true,
        counts,
        tickets,
        total: filtered.length,
        limit,
        cursor,
        nextCursor: hasMore ? cursor + tickets.length : null,
        hasMore
      },
      200,
      corsHeaders
    );
  }

  // POST /admin/support/reply (Role >= moderator)
  if (request.method === 'POST' && route === '/admin/support/reply') {
    const denied = requireRole('moderator');
    if (denied) return denied;
    const res = await applySupportReply(fs, env, {
      ticketId: body.ticketId,
      text: body.message || body.text,
      senderLabel: decoded.email || uid,
      via: 'admin_panel'
    });
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400, corsHeaders);
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'support_ticket_replied',
      targetUid: res.ticket.id,
      detail: `Replied to Telegram user ${res.ticket.telegramChatId}`
    }).catch(() => {});
    return jsonResponse(res, 200, corsHeaders);
  }

  // POST /admin/support/status (Role >= moderator)
  if (request.method === 'POST' && route === '/admin/support/status') {
    const denied = requireRole('moderator');
    if (denied) return denied;
    const res = await applySupportStatus(fs, env, {
      ticketId: body.ticketId,
      status: body.status,
      actorLabel: decoded.email || uid
    });
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400, corsHeaders);
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'support_ticket_status_updated',
      targetUid: res.ticket.id,
      detail: `status=${res.ticket.status}`
    }).catch(() => {});
    return jsonResponse(res, 200, corsHeaders);
  }

  // POST /admin/support/delete (Role >= owner)
  if (request.method === 'POST' && route === '/admin/support/delete') {
    const denied = requireRole('owner');
    if (denied) return denied;
    const ticketId = String(body.ticketId || '').trim();
    if (!TICKET_ID_RE.test(ticketId)) {
      return jsonResponse({ ok: false, error: 'Invalid ticket ID.' }, 400, corsHeaders);
    }
    await fs.deleteDocument(`supportTickets/${ticketId}`);
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'support_ticket_deleted',
      targetUid: ticketId,
      detail: 'Deleted support ticket from Admin Support Desk'
    }).catch(() => {});
    return jsonResponse({ ok: true, deletedId: ticketId }, 200, corsHeaders);
  }

  return jsonResponse({ ok: false, error: 'Support route not found.' }, 404, corsHeaders);
}
