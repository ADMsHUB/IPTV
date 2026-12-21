/**
 * Server-side Telegram Bot notification helper for Cloudflare Workers.
 * Supports dynamic Admin-configured Notification Channel + Bot override with
 * fallback to TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID Worker secrets.
 */
export async function sendTelegramAlert(
  env,
  { severity = 'info', title, message, targetUid = '', botToken = '', chatId = '', threadId = 0 }
) {
  const token = String(botToken || (env && env.TELEGRAM_BOT_TOKEN) || '').trim();
  const targetChatId = String(chatId || (env && env.TELEGRAM_CHAT_ID) || '').trim();
  if (!token || !targetChatId) {
    return { sent: false, reason: 'telegram_not_configured' };
  }

  const icon = severity === 'critical' ? '🚨' : severity === 'warning' ? '⚠️' : 'ℹ️';
  const lines = [
    `${icon} ADMxTV Admin Alert [${String(severity).toUpperCase()}]`,
    String(title || 'Notification').slice(0, 140),
    String(message || '').slice(0, 1000)
  ];
  if (targetUid) {
    lines.push(`UID: ${String(targetUid).slice(0, 128)}`);
  }
  lines.push(`UTC: ${new Date().toISOString()}`);

  const payload = {
    chat_id: targetChatId,
    text: lines.join('\n'),
    disable_web_page_preview: true
  };
  const tid = Math.floor(Number(threadId || 0));
  if (Number.isFinite(tid) && tid > 0) {
    payload.message_thread_id = tid;
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!res.ok) {
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true, chatId: targetChatId, threadId: tid > 0 ? tid : 0 };
  } catch (err) {
    return { sent: false, reason: err && err.name === 'AbortError' ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timeout);
  }
}
