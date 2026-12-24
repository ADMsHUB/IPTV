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

  const rawTid = Math.floor(Number(threadId || 0));
  const tid = Number.isFinite(rawTid) && rawTid > 0 ? rawTid : 0;

  const sendOnce = async (useThreadId) => {
    const payload = {
      chat_id: targetChatId,
      text: lines.join('\n'),
      disable_web_page_preview: true
    };
    if (useThreadId > 0) {
      payload.message_thread_id = useThreadId;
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
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        const desc = String((json && json.description) || '').slice(0, 180);
        return {
          sent: false,
          httpStatus: res.status,
          reason: `http_${res.status}`,
          error: desc || `Telegram HTTP ${res.status}`
        };
      }
      return {
        sent: true,
        chatId: targetChatId,
        threadId: useThreadId > 0 ? useThreadId : 0,
        messageId: Number((json && json.result && json.result.message_id) || 0)
      };
    } catch (err) {
      return {
        sent: false,
        httpStatus: 0,
        reason: err && err.name === 'AbortError' ? 'timeout' : 'network_error',
        error: err && err.name === 'AbortError' ? 'Telegram API request timed out.' : 'Network error contacting Telegram.'
      };
    } finally {
      clearTimeout(timeout);
    }
  };

  const first = await sendOnce(tid);
  if (first.sent) return first;

  // If the configured forum topic thread was deleted/closed/invalid, fall back cleanly to General/main chat once.
  if (tid > 0 && /thread not found|TOPIC_CLOSED|TOPIC_DELETED|message_thread_id/i.test(String(first.error || ''))) {
    const retry = await sendOnce(0);
    if (retry.sent) {
      return { ...retry, threadFallback: true, originalThreadId: tid };
    }
    return retry;
  }

  return first;
}
