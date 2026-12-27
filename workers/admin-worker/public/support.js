/**
 * ADMxTV IPSTV Admin — Support Desk module.
 * Lists Telegram Support tickets, lets moderators/admins/owners reply directly
 * to users on Telegram DM, close/reopen tickets, and syncs live status with
 * the Telegram Support Group card.
 */

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtTime(ms) {
  const n = Number(ms || 0);
  if (!n) return '—';
  return new Date(n).toLocaleString();
}

const ss = {
  apiFetch: null,
  toast: () => {},
  roleAtLeast: () => false,
  tickets: [],
  counts: { all: 0, open: 0, replied: 0, closed: 0 },
  filter: 'all',
  search: '',
  selectedId: '',
  nextCursor: null,
  hasMore: false,
  total: 0,
  loading: false,
  seq: 0
};

export function initSupport({ apiFetch, toast, roleAtLeast }) {
  ss.apiFetch = apiFetch;
  if (toast) ss.toast = toast;
  if (roleAtLeast) ss.roleAtLeast = roleAtLeast;

  const refreshBtn = $('supportRefreshBtn');
  if (refreshBtn) refreshBtn.onclick = () => loadSupportTickets();

  const searchInput = $('supportSearchInput');
  let supSearchTimer = null;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(supSearchTimer);
      supSearchTimer = setTimeout(() => {
        ss.search = searchInput.value.trim().toLowerCase();
        renderSupportTickets();
        loadSupportTickets({ silent: true, append: false });
      }, 250);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(supSearchTimer);
        ss.search = searchInput.value.trim().toLowerCase();
        loadSupportTickets({ silent: false, append: false });
      }
    });
  }

  const loadMoreBtn = $('supLoadMoreBtn');
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => loadSupportTickets({ silent: false, append: true }));
  }

  document.querySelectorAll('[data-sup-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ss.filter = btn.dataset.supFilter || 'all';
      document.querySelectorAll('[data-sup-filter]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      loadSupportTickets({ silent: true, append: false });
    });
  });

  const listEl = $('supportTicketList');
  if (listEl) {
    listEl.addEventListener('click', (e) => {
      const card = e.target.closest('[data-ticket-id]');
      if (!card) return;
      ss.selectedId = card.dataset.ticketId || '';
      renderSupportTickets();
      renderTicketDetail();
    });
  }

  const detailEl = $('supportTicketDetail');
  if (detailEl) {
    detailEl.addEventListener('click', async (e) => {
      const replyBtn = e.target.closest('#supSendReplyBtn');
      if (replyBtn) {
        await handleSendReply(replyBtn);
        return;
      }
      const statusBtn = e.target.closest('[data-sup-setstatus]');
      if (statusBtn) {
        await handleSetStatus(statusBtn.dataset.supSetstatus, statusBtn);
        return;
      }
      const delBtn = e.target.closest('#supDeleteTicketBtn');
      if (delBtn) {
        await handleDeleteTicket(delBtn);
      }
    });
  }
}

export function onSupportShown() {
  loadSupportTickets();
}

function updateSupportPaginationUi() {
  const meta = $('supPageMeta');
  const btn = $('supLoadMoreBtn');
  if (meta) {
    meta.textContent = `Showing ${ss.tickets.length}${ss.total > ss.tickets.length ? ` of ${ss.total}` : ''} tickets`;
  }
  if (btn) {
    btn.classList.toggle('hidden', !ss.hasMore);
    btn.disabled = ss.loading;
    btn.textContent = ss.loading ? 'Loading…' : 'Load More Tickets →';
  }
}

export async function loadSupportTickets({ silent = false, append = false } = {}) {
  if (!ss.apiFetch) return;
  const listEl = $('supportTicketList');
  if (!silent && !append && listEl && ss.tickets.length === 0) {
    listEl.innerHTML = '<div class="sup-empty">Loading support tickets…</div>';
  }
  const cursor = append && ss.nextCursor !== null ? ss.nextCursor : 0;
  const seq = ++ss.seq;
  ss.loading = true;
  updateSupportPaginationUi();
  try {
    const qParam = ss.search ? `&q=${encodeURIComponent(ss.search)}` : '';
    const res = await ss.apiFetch(`/admin/support/tickets?status=${encodeURIComponent(ss.filter || 'all')}&limit=30&cursor=${cursor}${qParam}`);
    if (seq !== ss.seq) return;
    if (!res.ok || !res.data || !res.data.ok) {
      if (!silent) ss.toast(res.data?.error || 'Could not load support tickets.');
      if (listEl && ss.tickets.length === 0) {
        listEl.innerHTML = `<div class="sup-empty">⚠️ ${esc(res.data?.error || 'Failed to load tickets.')}</div>`;
      }
      return;
    }
    const incoming = Array.isArray(res.data.tickets) ? res.data.tickets : [];
    if (append) {
      const seen = new Set(ss.tickets.map((t) => t.id));
      ss.tickets = [...ss.tickets, ...incoming.filter((t) => t && t.id && !seen.has(t.id))];
    } else {
      ss.tickets = incoming;
    }
    ss.nextCursor = res.data.nextCursor ?? null;
    ss.hasMore = Boolean(res.data.hasMore);
    ss.total = Number(res.data.total ?? ss.tickets.length);
    ss.counts = res.data.counts || {
      all: ss.tickets.length,
      open: ss.tickets.filter((t) => (t.status || 'open') === 'open').length,
      replied: ss.tickets.filter((t) => t.status === 'replied').length,
      closed: ss.tickets.filter((t) => t.status === 'closed').length
    };
    if (ss.selectedId && !ss.tickets.some((t) => t.id === ss.selectedId)) {
      ss.selectedId = '';
    }
    if (!ss.selectedId && ss.tickets.length > 0) {
      ss.selectedId = ss.tickets[0].id;
    }
    renderSupportKpis();
    renderSupportTickets();
    renderTicketDetail();
  } finally {
    if (seq === ss.seq) ss.loading = false;
    updateSupportPaginationUi();
  }
}

function renderSupportKpis() {
  if ($('supKpiOpen')) $('supKpiOpen').textContent = String(ss.counts.open || 0);
  if ($('supKpiReplied')) $('supKpiReplied').textContent = String(ss.counts.replied || 0);
  if ($('supKpiClosed')) $('supKpiClosed').textContent = String(ss.counts.closed || 0);
  if ($('supKpiTotal')) $('supKpiTotal').textContent = String(ss.counts.all || 0);
  const badge = $('supportNavBadge');
  if (badge) {
    const n = Number(ss.counts.open || 0);
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.classList.toggle('hidden', n <= 0);
  }
}

function statusPillHtml(status) {
  const s = String(status || 'open');
  if (s === 'closed') return '<span class="sup-pill closed">Closed</span>';
  if (s === 'replied') return '<span class="sup-pill replied">Replied</span>';
  return '<span class="sup-pill open">Open</span>';
}

function filteredTickets() {
  return ss.tickets.filter((t) => {
    const st = t.status || 'open';
    if (ss.filter !== 'all' && st !== ss.filter) return false;
    if (ss.search) {
      const hay = `${t.id} ${t.telegramName || ''} ${t.telegramUsername || ''} ${t.telegramChatId || ''} ${t.message || ''}`.toLowerCase();
      if (!hay.includes(ss.search)) return false;
    }
    return true;
  });
}

function renderSupportTickets() {
  const listEl = $('supportTicketList');
  if (!listEl) return;
  const rows = filteredTickets();
  if (rows.length === 0) {
    listEl.innerHTML = '<div class="sup-empty">No support tickets match this filter yet.</div>';
    return;
  }
  listEl.innerHTML = rows
    .map((t) => {
      const active = t.id === ss.selectedId ? 'active' : '';
      const uname = t.telegramUsername ? `@${esc(t.telegramUsername)}` : `ID ${esc(t.telegramChatId || '')}`;
      const preview = String(t.message || '').replace(/\s+/g, ' ').slice(0, 96);
      const replyCount = Array.isArray(t.replies) ? t.replies.length : 0;
      return `
        <button type="button" class="sup-ticket-item ${active}" data-ticket-id="${esc(t.id)}">
          <div class="sup-ticket-top">
            <strong>${esc(t.telegramName || 'Telegram User')}</strong>
            ${statusPillHtml(t.status)}
          </div>
          <div class="sup-ticket-sub">${uname} · <code>#${esc(t.id.slice(-6))}</code>${replyCount ? ` · ${replyCount} repl${replyCount === 1 ? 'y' : 'ies'}` : ''}</div>
          <div class="sup-ticket-preview">${esc(preview)}${String(t.message || '').length > 96 ? '…' : ''}</div>
          <div class="sup-ticket-time">${esc(fmtTime(t.updatedAtMs || t.createdAtMs))}</div>
        </button>`;
    })
    .join('');
}

function renderTicketDetail() {
  const detailEl = $('supportTicketDetail');
  if (!detailEl) return;
  const t = ss.tickets.find((x) => x.id === ss.selectedId);
  if (!t) {
    detailEl.innerHTML = '<div class="sup-empty">Select a support ticket from the left to view the message and reply via Telegram.</div>';
    return;
  }
  const canModerate = ss.roleAtLeast('moderator');
  const isOwner = ss.roleAtLeast('owner');
  const uname = t.telegramUsername ? `@${esc(t.telegramUsername)}` : 'No username';
  const groupInfo = t.groupMessageId
    ? `<span class="sup-meta-ok">✓ Group synced (${esc(t.groupChatId)}${t.groupThreadId ? ` · #${Number(t.groupThreadId)}` : ''})</span>`
    : `<span class="sup-meta-warn">⚠ Group not sent (${esc(t.groupError || 'unconfigured')})</span>`;
  const replies = Array.isArray(t.replies) ? t.replies : [];
  const repliesHtml = replies.length
    ? replies
        .map((r) => `
          <div class="sup-bubble ${r.from === 'admin' ? 'admin' : 'user'}">
            <div class="sup-bubble-head">
              <b>${r.from === 'admin' ? '🛡️ ' : '👤 '}${esc(r.senderLabel || (r.from === 'admin' ? 'Admin' : 'User'))}</b>
              <small>${esc(r.via || '')} · ${esc(fmtTime(r.atMs))}</small>
            </div>
            <div class="sup-bubble-text">${esc(r.text || '')}</div>
          </div>`)
        .join('')
    : '<div class="sup-no-replies">No replies sent yet.</div>';

  detailEl.innerHTML = `
    <div class="sup-detail-head">
      <div>
        <div class="sup-detail-title">
          <h3>${esc(t.telegramName || 'Telegram User')}</h3>
          ${statusPillHtml(t.status)}
        </div>
        <div class="sup-detail-meta">
          <span>${uname}</span>
          <span>Chat ID: <code>${esc(t.telegramChatId || '')}</code></span>
          <span>Ticket: <code>#${esc(t.id)}</code></span>
        </div>
        <div class="sup-detail-meta" style="margin-top:4px">${groupInfo}</div>
      </div>
      <div class="sup-detail-actions">
        ${canModerate
          ? (t.status === 'closed'
              ? '<button type="button" class="btn sm vq-btn-glass" data-sup-setstatus="open">🔓 Reopen</button>'
              : '<button type="button" class="btn sm vq-btn-glass" data-sup-setstatus="closed">✅ Resolve &amp; Close</button>')
          : ''}
        ${isOwner ? '<button type="button" class="btn sm danger" id="supDeleteTicketBtn">Delete</button>' : ''}
      </div>
    </div>

    <div class="sup-thread">
      <div class="sup-bubble user">
        <div class="sup-bubble-head">
          <b>👤 ${esc(t.telegramName || 'User')}</b>
          <small>${esc(fmtTime(t.createdAtMs))}</small>
        </div>
        <div class="sup-bubble-text">${esc(t.message || '')}</div>
      </div>
      ${repliesHtml}
    </div>

    ${canModerate ? `
      <div class="sup-reply-box">
        <label for="supReplyInput">Reply directly to user on Telegram DM</label>
        <textarea id="supReplyInput" rows="3" maxlength="1500" placeholder="Write your helpful reply in Bengali or English…"></textarea>
        <div class="sup-reply-foot">
          <small>Sends to Telegram user &amp; updates the Support Group ticket card automatically.</small>
          <button type="button" class="btn sm vq-btn-glow" id="supSendReplyBtn">Send Reply via Bot →</button>
        </div>
      </div>` : ''}
  `;
}

async function handleSendReply(btn) {
  const input = $('supReplyInput');
  const text = input ? input.value.trim() : '';
  if (!ss.selectedId || !text) {
    ss.toast('Please write a reply message first.');
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Sending…';
  try {
    const res = await ss.apiFetch('/admin/support/reply', {
      method: 'POST',
      body: { ticketId: ss.selectedId, message: text }
    });
    if (res.ok && res.data && res.data.ok) {
      ss.toast('Reply sent to user on Telegram.');
      await loadSupportTickets({ silent: true });
    } else {
      ss.toast(res.data?.error || 'Could not send reply.');
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send Reply via Bot →';
  }
}

async function handleSetStatus(nextStatus, btn) {
  if (!ss.selectedId) return;
  btn.disabled = true;
  try {
    const res = await ss.apiFetch('/admin/support/status', {
      method: 'POST',
      body: { ticketId: ss.selectedId, status: nextStatus }
    });
    if (res.ok && res.data && res.data.ok) {
      ss.toast(nextStatus === 'closed' ? 'Ticket closed & user notified.' : 'Ticket reopened.');
      await loadSupportTickets({ silent: true });
    } else {
      ss.toast(res.data?.error || 'Could not update ticket status.');
    }
  } finally {
    btn.disabled = false;
  }
}

async function handleDeleteTicket(btn) {
  if (!ss.selectedId) return;
  btn.disabled = true;
  try {
    const res = await ss.apiFetch('/admin/support/delete', {
      method: 'POST',
      body: { ticketId: ss.selectedId }
    });
    if (res.ok && res.data && res.data.ok) {
      ss.toast('Support ticket deleted.');
      ss.selectedId = '';
      await loadSupportTickets({ silent: true });
    } else {
      ss.toast(res.data?.error || 'Could not delete ticket.');
    }
  } finally {
    btn.disabled = false;
  }
}
