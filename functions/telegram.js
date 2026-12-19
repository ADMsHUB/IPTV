'use strict';

/**
 * Server-side Telegram Bot notification helper.
 * Reads TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID exclusively from server environment / secrets.
 * Never embeds credentials in code or logs tokens.
 */
async function sendTelegramAlert({ severity = 'info', title, message, targetUid = '' }) {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) {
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

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join('\n'),
        disable_web_page_preview: true
      }),
      signal: controller.signal
    });
    if (!res.ok) {
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err && err.name === 'AbortError' ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { sendTelegramAlert };
