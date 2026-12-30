// Admin Referral Growth & Anti-Fraud Control Center (mounted inside #rewards -> #referralAdminMount)

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function shortUid(uid) {
  const s = String(uid || '');
  return s.length > 14 ? `${s.slice(0, 6)}…${s.slice(-4)}` : s || '—';
}

const refState = {
  apiFetch: null,
  toast: () => {},
  openModal: () => {},
  closeModal: () => {},
  roleAtLeast: () => false,
  data: null,
  loading: false,
  search: '',
  statusFilter: 'all'
};

function renderReferralAdminSection() {
  const mount = document.getElementById('referralAdminMount');
  if (!mount) return;
  const d = refState.data;
  if (!d) {
    mount.innerHTML = `<div class="card" style="margin-top:14px"><div class="head"><div><h3>Referral &amp; Growth Control</h3><p>${refState.loading ? 'Loading live referral & risk telemetry…' : 'Open tab to load Referral Analytics & Risk Controls.'}</p></div><button type="button" class="btn sm" id="refAdminRefreshBtn">↻ Load Referral Data</button></div></div>`;
    document.getElementById('refAdminRefreshBtn')?.addEventListener('click', () => loadReferralOverview(true));
    return;
  }

  const k = d.kpis || {};
  const cfg = d.config || {};
  const canAdmin = refState.roleAtLeast('admin');
  const canMod = refState.roleAtLeast('moderator');
  const mult = Number(d.multiplier || 1);
  const campaigns = Array.isArray(d.campaigns) ? d.campaigns : [];
  const allReferrals = Array.isArray(d.referrals) ? d.referrals : [];
  const riskEvents = Array.isArray(d.riskEvents) ? d.riskEvents : [];

  const q = refState.search.trim().toLowerCase();
  const filteredReferrals = allReferrals.filter((r) => {
    if (refState.statusFilter !== 'all' && r.status !== refState.statusFilter) return false;
    if (!q) return true;
    return `${r.inviterUid} ${r.inviteeUid} ${r.referralCode} ${r.maskedInviteeName} ${r.source}`.toLowerCase().includes(q);
  });

  const campaignRows = campaigns.length
    ? campaigns
        .map(
          (c) => `
          <tr>
            <td><b>${esc(c.title || c.campaignId)}</b><br><small style="color:var(--muted)">${esc(c.titleBn || '')}</small></td>
            <td><span class="pill">${esc(c.multiplier)}x</span></td>
            <td><span class="state ${c.active ? '' : 'muted'}">${c.active ? 'Active' : 'Paused'}</span></td>
            <td><small style="color:var(--muted)">${c.startsAt ? esc(c.startsAt.slice(0, 10)) : 'Now'} → ${c.endsAt ? esc(c.endsAt.slice(0, 10)) : 'No end'}</small></td>
            <td>${canAdmin ? `<button type="button" class="btn sm" data-ref-toggle-camp="${esc(c.campaignId)}" data-camp-active="${c.active ? '1' : '0'}" data-camp-title="${esc(c.title)}" data-camp-titlebn="${esc(c.titleBn || c.title)}" data-camp-mult="${esc(c.multiplier)}">${c.active ? 'Pause' : 'Activate'}</button>` : '—'}</td>
          </tr>`
        )
        .join('')
    : '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:16px">No promotional referral campaigns yet (standard 1x multiplier active).</td></tr>';

  const referralRows = filteredReferrals.length
    ? filteredReferrals
        .map((r) => {
          const stClass = ['rejected', 'reversed'].includes(r.status) ? 'revoked' : r.status === 'held' ? 'pending' : '';
          const riskPill = r.riskScore >= 70 ? 'revoked' : r.riskScore >= 40 ? 'pending' : '';
          const actions = canMod
            ? `<div style="display:flex;gap:5px;flex-wrap:wrap">
                ${r.status !== 'rewarded' ? `<button type="button" class="btn sm primary" data-ref-mod="${esc(r.inviteeUid)}" data-mod-action="approve">Approve</button>` : ''}
                ${r.status !== 'held' ? `<button type="button" class="btn sm" data-ref-mod="${esc(r.inviteeUid)}" data-mod-action="hold">Hold</button>` : ''}
                ${r.status !== 'rejected' ? `<button type="button" class="btn sm danger" data-ref-mod="${esc(r.inviteeUid)}" data-mod-action="reject">Reject</button>` : ''}
                ${Number(r.earnedForInviter || 0) > 0 && r.status !== 'reversed' ? `<button type="button" class="btn sm danger" data-ref-mod="${esc(r.inviteeUid)}" data-mod-action="reverse">Reverse</button>` : ''}
              </div>`
            : '<span style="color:var(--muted)">—</span>';

          return `
            <tr>
              <td class="mono" title="${esc(r.inviteeUid)}">${esc(shortUid(r.inviteeUid))}<br><small style="color:var(--muted)">${esc(r.maskedInviteeName || 'Viewer')}</small></td>
              <td class="mono" title="${esc(r.inviterUid)}">${esc(shortUid(r.inviterUid))}<br><small style="color:var(--cyan)">${esc(r.referralCode)}</small></td>
              <td>${esc(r.source || 'web')}</td>
              <td><span class="state ${stClass}">${esc(r.status)}</span></td>
              <td><span class="state ${riskPill}">${fmtNum(r.riskScore)}</span>${r.riskFlags?.length ? `<br><small style="color:var(--muted)">${esc(r.riskFlags.join(', '))}</small>` : ''}</td>
              <td><b>+${fmtNum(r.earnedForInviter)}</b>${r.heldPoints ? ` <small style="color:var(--amber)">(+${fmtNum(r.heldPoints)} held)</small>` : ''}</td>
              <td>${esc(fmtDate(r.createdAt))}</td>
              <td>${actions}</td>
            </tr>`;
        })
        .join('')
    : '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:18px">No matching referral funnel records yet.</td></tr>';

  const riskRows = riskEvents.length
    ? riskEvents
        .slice(0, 20)
        .map(
          (rv) => `
          <tr>
            <td class="mono">${esc(shortUid(rv.inviterUid))} → ${esc(shortUid(rv.inviteeUid))}</td>
            <td><span class="state ${rv.riskScore >= 70 ? 'revoked' : 'pending'}">${fmtNum(rv.riskScore)}</span></td>
            <td>${esc(rv.reason || rv.riskFlags?.join(', ') || 'Flagged')}</td>
            <td><span class="state ${rv.status === 'held' || rv.status === 'pending_review' ? 'pending' : ''}">${esc(rv.status)}</span></td>
            <td>${esc(fmtDate(rv.createdAt))}</td>
          </tr>`
        )
        .join('')
    : '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:16px">No fraud/risk alerts logged.</td></tr>';

  mount.innerHTML = `
    <div style="margin-top:22px;border-top:1px solid var(--line);padding-top:20px">
      <div class="heading" style="margin-bottom:14px">
        <div>
          <div class="eyebrow">GROWTH / REFERRAL ENGINE</div>
          <h2 style="margin:2px 0 4px">Referral &amp; Anti-Fraud Controls</h2>
          <p style="margin:0;color:var(--muted)">Live referral conversions, two-sided welcome rewards, double-points campaigns &amp; risk holds.</p>
        </div>
        <div class="heading-actions">
          <span class="pill ${mult > 1 ? 'warn' : ''}">${mult > 1 ? `⚡ ${mult}x Campaign Active` : '1x Standard Multiplier'}</span>
          <button type="button" class="btn" id="refAdminRefreshBtn">↻ Refresh Referrals</button>
          <button type="button" class="btn primary" id="refNewCampBtn" data-role="admin">＋ New Campaign</button>
        </div>
      </div>

      <div class="grid stats">
        <div class="card"><div class="stathead">Total Referrals</div><div class="value">${fmtNum(k.totalReferrals)}</div><div class="meta-line muted">${fmtNum(k.heldCount)} held • ${fmtNum(k.rejectedCount)} rejected</div></div>
        <div class="card"><div class="stathead">Qualified Conversion</div><div class="value">${fmtNum(k.qualifiedCount)}</div><div class="meta-line muted">${esc(k.conversionRate || 0)}% verified rate</div></div>
        <div class="card"><div class="stathead">Referral Points Issued</div><div class="value">${fmtNum(k.totalIssuedPoints)}</div><div class="meta-line muted">${fmtNum(k.totalPendingPoints)} held • ${fmtNum(k.walletsCount)} wallets</div></div>
        <div class="card"><div class="stathead">Open Risk Alerts</div><div class="value" style="${Number(k.openRiskAlerts || 0) > 0 ? 'color:var(--amber)' : ''}">${fmtNum(k.openRiskAlerts)}</div><div class="meta-line muted">Threshold ≥ ${esc(cfg.autoHoldRiskScoreThreshold ?? 70)}</div></div>
      </div>

      <div class="grid two" style="margin-top:14px">
        <div class="card">
          <div class="head">
            <div><h3>Referral &amp; Two-Sided Welcome Policy</h3><p>Stored in systemConfig/referralRewards</p></div>
            <button type="button" class="btn sm primary" id="refSaveCfgBtn" ${canAdmin ? '' : 'disabled'}>Save Referral Policy</button>
          </div>
          <div class="form-grid">
            <div class="field"><label for="rfRegPts">Registration Pts</label><input type="number" id="rfRegPts" min="0" max="5000" value="${esc(cfg.registrationPoints ?? 50)}"></div>
            <div class="field"><label for="rfVerPts">Verification Pts</label><input type="number" id="rfVerPts" min="0" max="5000" value="${esc(cfg.verificationPoints ?? 50)}"></div>
            <div class="field"><label for="rfLoginPts">First Login Pts</label><input type="number" id="rfLoginPts" min="0" max="5000" value="${esc(cfg.firstLoginPoints ?? 50)}"></div>
            <div class="field"><label for="rfWatchPts">5-Min Watch Pts</label><input type="number" id="rfWatchPts" min="0" max="10000" value="${esc(cfg.watchSession5mPoints ?? 100)}"></div>
            <div class="field"><label for="rfDay3Pts">3-Day Active Pts</label><input type="number" id="rfDay3Pts" min="0" max="10000" value="${esc(cfg.activeDay3Points ?? 100)}"></div>
            <div class="field"><label for="rfDay7Pts">7-Day Active Pts</label><input type="number" id="rfDay7Pts" min="0" max="20000" value="${esc(cfg.activeDay7Points ?? 200)}"></div>
            <div class="field"><label for="rfWelPts">Friend Welcome Pts</label><input type="number" id="rfWelPts" min="0" max="5000" value="${esc(cfg.inviteeWelcomePoints ?? 50)}"></div>
            <div class="field"><label for="rfWelMin">Friend Ad-Free Trial (min)</label><input type="number" id="rfWelMin" min="0" max="43200" value="${esc(cfg.inviteeWelcomeAdFreeMinutes ?? 1440)}"></div>
            <div class="field"><label for="rfDailyPts">Daily Chest Pts</label><input type="number" id="rfDailyPts" min="0" max="1000" value="${esc(cfg.dailyCheckInRewardPoints ?? 25)}"></div>
            <div class="field"><label for="rfRiskThresh">Auto-Hold Risk Score</label><input type="number" id="rfRiskThresh" min="20" max="100" value="${esc(cfg.autoHoldRiskScoreThreshold ?? 70)}"></div>
          </div>
          <div class="services" style="margin-top:12px">
            <div class="service">Referral system enabled <button type="button" class="toggle ${cfg.enabled !== false ? 'on' : ''}" id="togRefEnabled"></button></div>
            <div class="service">Public leaderboard enabled <button type="button" class="toggle ${cfg.leaderboardEnabled !== false ? 'on' : ''}" id="togRefLbEnabled"></button></div>
          </div>
        </div>

        <div class="card">
          <div class="head">
            <div><h3>Promotional Campaigns</h3><p>Boost referral rewards with timed multipliers</p></div>
          </div>
          <div class="tablewrap">
            <table>
              <thead><tr><th>CAMPAIGN</th><th>MULT</th><th>STATUS</th><th>WINDOW</th><th>ACTION</th></tr></thead>
              <tbody>${campaignRows}</tbody>
            </table>
          </div>

          <div class="head" style="margin-top:16px"><div><h3>Anti-Fraud Risk Queue</h3><p>Recent flagged referral attributions</p></div></div>
          <div class="tablewrap">
            <table>
              <thead><tr><th>PAIR</th><th>SCORE</th><th>REASON</th><th>STATUS</th><th>DATE</th></tr></thead>
              <tbody>${riskRows}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:14px">
        <div class="head">
          <div><h3>Referral Funnel &amp; Moderation</h3><p>Approve held payouts, place fraud holds, or claw back abuse</p></div>
        </div>
        <div class="toolbar">
          <input type="search" id="refAdminSearch" value="${esc(refState.search)}" placeholder="Search UID, referral code, masked name, or platform…">
          <select id="refAdminStatusFilter" aria-label="Filter referrals by status">
            <option value="all" ${refState.statusFilter === 'all' ? 'selected' : ''}>All statuses</option>
            <option value="held" ${refState.statusFilter === 'held' ? 'selected' : ''}>Held</option>
            <option value="registered" ${refState.statusFilter === 'registered' ? 'selected' : ''}>Registered</option>
            <option value="qualified" ${refState.statusFilter === 'qualified' ? 'selected' : ''}>Qualified</option>
            <option value="rewarded" ${refState.statusFilter === 'rewarded' ? 'selected' : ''}>Rewarded</option>
            <option value="rejected" ${refState.statusFilter === 'rejected' ? 'selected' : ''}>Rejected</option>
            <option value="reversed" ${refState.statusFilter === 'reversed' ? 'selected' : ''}>Reversed</option>
          </select>
        </div>
        <div class="tablewrap">
          <table>
            <thead><tr><th>INVITEE</th><th>INVITER / CODE</th><th>SOURCE</th><th>STATUS</th><th>RISK</th><th>EARNED</th><th>CREATED</th><th>MODERATE</th></tr></thead>
            <tbody>${referralRows}</tbody>
          </table>
        </div>
      </div>
    </div>`;

  bindDynamicReferralHandlers(canAdmin);
}

function bindDynamicReferralHandlers(canAdmin) {
  document.getElementById('refAdminRefreshBtn')?.addEventListener('click', () => loadReferralOverview(true));
  document.getElementById('togRefEnabled')?.addEventListener('click', (e) => {
    if (canAdmin) e.currentTarget.classList.toggle('on');
  });
  document.getElementById('togRefLbEnabled')?.addEventListener('click', (e) => {
    if (canAdmin) e.currentTarget.classList.toggle('on');
  });
  document.getElementById('refAdminSearch')?.addEventListener('input', (e) => {
    refState.search = e.target.value;
    renderReferralAdminSection();
  });
  document.getElementById('refAdminStatusFilter')?.addEventListener('change', (e) => {
    refState.statusFilter = e.target.value;
    renderReferralAdminSection();
  });

  document.getElementById('refSaveCfgBtn')?.addEventListener('click', async () => {
    const payload = {
      ...(refState.data?.config || {}),
      enabled: document.getElementById('togRefEnabled')?.classList.contains('on'),
      leaderboardEnabled: document.getElementById('togRefLbEnabled')?.classList.contains('on'),
      registrationPoints: Number(document.getElementById('rfRegPts')?.value),
      verificationPoints: Number(document.getElementById('rfVerPts')?.value),
      firstLoginPoints: Number(document.getElementById('rfLoginPts')?.value),
      watchSession5mPoints: Number(document.getElementById('rfWatchPts')?.value),
      activeDay3Points: Number(document.getElementById('rfDay3Pts')?.value),
      activeDay7Points: Number(document.getElementById('rfDay7Pts')?.value),
      inviteeWelcomePoints: Number(document.getElementById('rfWelPts')?.value),
      inviteeWelcomeAdFreeMinutes: Number(document.getElementById('rfWelMin')?.value),
      dailyCheckInRewardPoints: Number(document.getElementById('rfDailyPts')?.value),
      autoHoldRiskScoreThreshold: Number(document.getElementById('rfRiskThresh')?.value)
    };
    const res = await refState.apiFetch('/admin/referrals/config', { method: 'POST', body: payload });
    if (!res.ok) return refState.toast(res.data?.error || 'Failed to save referral policy.');
    refState.toast('Referral policy saved & synced globally.');
    loadReferralOverview(true);
  });

  document.getElementById('refNewCampBtn')?.addEventListener('click', () => {
    refState.openModal(
      'Create Referral Campaign',
      `<form id="refCampForm" style="display:flex;flex-direction:column;gap:10px">
        <div class="field"><label for="rcTitle">Campaign Title (EN)</label><input id="rcTitle" required maxlength="80" placeholder="Double Rewards Weekend"></div>
        <div class="field"><label for="rcTitleBn">Campaign Title (BN)</label><input id="rcTitleBn" maxlength="80" placeholder="ডাবল রিওয়ার্ড উইকেন্ড"></div>
        <div class="form-grid">
          <div class="field"><label for="rcMult">Multiplier (1x–10x)</label><input id="rcMult" type="number" step="0.5" min="1" max="10" value="2"></div>
          <div class="field"><label for="rcActive">Status</label><select id="rcActive"><option value="1">Active Immediately</option><option value="0">Draft / Paused</option></select></div>
        </div>
        <div class="form-grid">
          <div class="field"><label for="rcStart">Starts At (optional)</label><input id="rcStart" type="datetime-local"></div>
          <div class="field"><label for="rcEnd">Ends At (optional)</label><input id="rcEnd" type="datetime-local"></div>
        </div>
        <div class="modal-actions"><button type="button" class="btn" id="rcCancel">Cancel</button><button type="submit" class="btn primary">Save Campaign</button></div>
      </form>`
    );
    document.getElementById('rcCancel').onclick = refState.closeModal;
    document.getElementById('refCampForm').onsubmit = async (ev) => {
      ev.preventDefault();
      const sVal = document.getElementById('rcStart').value;
      const eVal = document.getElementById('rcEnd').value;
      const body = {
        title: document.getElementById('rcTitle').value.trim(),
        titleBn: document.getElementById('rcTitleBn').value.trim(),
        multiplier: Number(document.getElementById('rcMult').value || 2),
        active: document.getElementById('rcActive').value === '1',
        startsAt: sVal ? new Date(sVal).toISOString() : '',
        endsAt: eVal ? new Date(eVal).toISOString() : ''
      };
      const res = await refState.apiFetch('/admin/referrals/campaigns', { method: 'POST', body });
      if (!res.ok) return refState.toast(res.data?.error || 'Could not save campaign.');
      refState.closeModal();
      refState.toast('Promotional referral campaign saved.');
      loadReferralOverview(true);
    };
  });

  document.querySelectorAll('[data-ref-toggle-camp]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextActive = btn.dataset.campActive !== '1';
      const res = await refState.apiFetch('/admin/referrals/campaigns', {
        method: 'POST',
        body: {
          campaignId: btn.dataset.refToggleCamp,
          title: btn.dataset.campTitle || 'Campaign',
          titleBn: btn.dataset.campTitlebn || 'ক্যাম্পেইন',
          multiplier: Number(btn.dataset.campMult || 2),
          active: nextActive
        }
      });
      if (!res.ok) return refState.toast(res.data?.error || 'Campaign update failed.');
      refState.toast(nextActive ? 'Campaign activated!' : 'Campaign paused.');
      loadReferralOverview(true);
    });
  });

  document.querySelectorAll('[data-ref-mod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inviteeUid = btn.dataset.refMod;
      const action = btn.dataset.modAction;
      refState.openModal(
        `Moderate Referral (${action.toUpperCase()})`,
        `<form id="refModForm" style="display:flex;flex-direction:column;gap:10px">
          <div class="notice">Target invitee UID: <span class="mono">${esc(inviteeUid)}</span><br>Action: <b>${esc(action.toUpperCase())}</b></div>
          <div class="field"><label for="rmReason">Audit Reason</label><input id="rmReason" required minlength="3" maxlength="200" placeholder="Reason logged to admin audit trail"></div>
          <div class="modal-actions"><button type="button" class="btn" id="rmCancel">Cancel</button><button type="submit" class="btn ${action === 'approve' ? 'primary' : 'danger'}">Confirm ${esc(action)}</button></div>
        </form>`
      );
      document.getElementById('rmCancel').onclick = refState.closeModal;
      document.getElementById('refModForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const reason = document.getElementById('rmReason').value.trim();
        const res = await refState.apiFetch('/admin/referrals/moderate', {
          method: 'POST',
          body: { inviteeUid, action, reason }
        });
        if (!res.ok) return refState.toast(res.data?.error || 'Moderation failed.');
        refState.closeModal();
        refState.toast(`Referral ${action} applied.`);
        loadReferralOverview(true);
      };
    });
  });
}

export async function loadReferralOverview(force = false) {
  if (!refState.apiFetch || (refState.loading && !force)) return;
  refState.loading = true;
  if (!refState.data) renderReferralAdminSection();
  try {
    const res = await refState.apiFetch('/admin/referrals/overview');
    if (res.ok && res.data?.ok) {
      refState.data = res.data;
    } else if (res.data?.error) {
      refState.toast(res.data.error);
    }
  } finally {
    refState.loading = false;
    renderReferralAdminSection();
  }
}

export function initReferrals({ apiFetch, toast, openModal, closeModal, roleAtLeast }) {
  refState.apiFetch = apiFetch;
  refState.toast = toast;
  refState.openModal = openModal;
  refState.closeModal = closeModal;
  refState.roleAtLeast = roleAtLeast;
  renderReferralAdminSection();
}

export function onReferralsShown() {
  loadReferralOverview();
}
