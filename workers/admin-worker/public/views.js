// Pure, XSS-safe DOM renderers for all 9 IPSTV CORE sections.
// Zero demo/placeholder data: every number reflects live Firestore / Worker responses.

export const esc = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const safeHref = (raw) => {
  try {
    const u = new URL(String(raw || ''));
    return u.protocol === 'https:' ? u.href : '';
  } catch (_) {
    return '';
  }
};

export const fmtNum = (n) => Number(n || 0).toLocaleString('en-US');

export const fmtMoney = (n) =>
  '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtTime = (isoOrMs) => {
  if (!isoOrMs) return '—';
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const fmtRel = (iso) => {
  if (!iso) return '—';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(diffSec) || diffSec < 0) return 'now';
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
};

const shortUid = (uid) => {
  const s = String(uid || '');
  return s.length > 14 ? `${s.slice(0, 6)}…${s.slice(-4)}` : s || '—';
};

const $ = (id) => document.getElementById(id);

function emptyRow(colspan, message) {
  return `<tr><td colspan="${colspan}" style="text-align:center;color:var(--muted);padding:20px">${esc(message)}</td></tr>`;
}

function probeClass(status) {
  if (status === 'operational' || status === 'protected') return '';
  if (status === 'degraded') return 'warn';
  if (status === 'unconfigured') return 'muted';
  return 'err';
}

function probeLabel(status) {
  if (status === 'operational') return 'Operational';
  if (status === 'protected') return 'Zero Trust';
  if (status === 'degraded') return 'Degraded';
  if (status === 'unconfigured') return 'Not Configured';
  return 'Down';
}

export function renderActivityChart(buckets, days) {
  const el = $('activityChart');
  if (!el) return;
  const cutoff = Date.now() - Number(days || 7) * 86400 * 1000;
  const filtered = (Array.isArray(buckets) ? buckets : []).filter((b) => {
    const t = new Date(b.bucketIso || '').getTime();
    return Number.isFinite(t) && t >= cutoff;
  });

  if (filtered.length === 0) {
    el.innerHTML = `<div class="chart-empty">No recorded traffic buckets in the last ${esc(days)} day(s).</div>`;
    return;
  }

  // Group into at most 24 evenly spaced buckets so chart stays readable
  const points = filtered.length > 24 ? filtered.slice(filtered.length - 24) : filtered;
  const maxVal = Math.max(1, ...points.map((p) => Number(p.totalEvents || 0)));
  const w = 640;
  const h = 190;
  const padL = 36;
  const padR = 12;
  const padT = 16;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? padL + innerW / 2 : padL + (i / (points.length - 1)) * innerW;
    const y = padT + innerH - (Number(p.totalEvents || 0) / maxVal) * innerH;
    return { x, y, val: Number(p.totalEvents || 0), label: p.bucketIso };
  });

  const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const firstX = coords[0].x.toFixed(1);
  const lastX = coords[coords.length - 1].x.toFixed(1);
  const baseY = (padT + innerH).toFixed(1);
  const areaPath = `M${firstX},${baseY} L${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' L')} L${lastX},${baseY} Z`;

  const gridLines = [0, 0.5, 1]
    .map((f) => {
      const y = (padT + innerH - f * innerH).toFixed(1);
      const val = Math.round(f * maxVal);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#263750" stroke-dasharray="3 4"/>
              <text x="${padL - 6}" y="${Number(y) + 3}" text-anchor="end" fill="#8294ad" font-size="9">${val}</text>`;
    })
    .join('');

  const startLbl = fmtTime(points[0].bucketIso);
  const endLbl = fmtTime(points[points.length - 1].bucketIso);
  const circles = coords
    .map(
      (c) =>
        `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3" fill="#4de2f2"><title>${esc(fmtTime(c.label))}: ${c.val} events</title></circle>`
    )
    .join('');

  el.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Platform activity chart">
      <defs>
        <linearGradient id="ipstvAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4de2f2" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#4de2f2" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${gridLines}
      <path d="${areaPath}" fill="url(#ipstvAreaGrad)"/>
      <polyline points="${linePts}" fill="none" stroke="#4de2f2" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      ${circles}
      <text x="${padL}" y="${h - 6}" fill="#8294ad" font-size="9">${esc(startLbl)}</text>
      <text x="${w - padR}" y="${h - 6}" text-anchor="end" fill="#8294ad" font-size="9">${esc(endLbl)}</text>
    </svg>`;
}

export function renderHealth(probeRes) {
  const pill = $('globalLivePill');
  const badge = $('healthBadge');
  const ring = $('healthRing');
  const scoreEl = $('healthScore');
  const servicesEl = $('overviewServices');
  const cardsEl = $('monitorCards');

  if (!probeRes || !Array.isArray(probeRes.probes)) {
    if (pill) pill.textContent = 'Probing endpoints…';
    if (servicesEl) servicesEl.innerHTML = '<div class="service">Running live HTTP probes…</div>';
    if (cardsEl) cardsEl.innerHTML = '<div class="card"><p style="color:var(--muted);margin:0">Click "Run Live Probes" to test live endpoints.</p></div>';
    return;
  }

  const score = Number(probeRes.score || 0);
  const probes = probeRes.probes;
  if (scoreEl) scoreEl.textContent = `${score}%`;
  if (ring) {
    ring.style.setProperty('--pct', `${score}%`);
    const color = score >= 90 ? 'var(--green)' : score >= 60 ? 'var(--amber)' : 'var(--red)';
    ring.style.background = `conic-gradient(${color} 0 ${score}%, #2b3a50 ${score}%)`;
  }

  const stateClass = score >= 90 ? '' : score >= 60 ? 'warn' : 'err';
  if (badge) {
    badge.className = `pill ${stateClass}`.trim();
    badge.textContent = score >= 90 ? 'HEALTHY' : score >= 60 ? 'DEGRADED' : 'ATTENTION';
  }
  if (pill) {
    pill.className = `live ${stateClass}`.trim();
    pill.textContent = `${score}% Operational · ${probes.filter((p) => p.status === 'operational' || p.status === 'protected').length}/${probes.length}`;
  }

  if (servicesEl) {
    servicesEl.innerHTML = probes
      .slice(0, 5)
      .map(
        (p) => `<div class="service"><span>${esc(p.label)}</span><em class="${probeClass(p.status)}">${esc(probeLabel(p.status))} (${Number(p.latencyMs || 0)}ms)</em></div>`
      )
      .join('');
  }

  if (cardsEl) {
    cardsEl.innerHTML = probes
      .map((p) => {
        const cls = probeClass(p.status);
        const pillCls = cls === 'warn' ? 'warn' : cls === 'err' ? 'err' : cls === 'muted' ? 'cyan' : '';
        return `
          <div class="card">
            <div class="head" style="margin-bottom:8px">
              <span class="pill ${pillCls}">${esc(probeLabel(p.status))}</span>
              <span class="mono" style="color:var(--muted)">${Number(p.latencyMs || 0)} ms</span>
            </div>
            <h3 style="font-size:13.5px;margin:0 0 4px">${esc(p.label)}</h3>
            <p class="mono" style="color:var(--muted);font-size:10.5px;margin:0 0 6px;word-break:break-all">${esc(p.url)}</p>
            <div style="font-size:11px;color:#c9d6e8">${esc(p.detail || '—')}</div>
          </div>`;
      })
      .join('');
  }
}

export function renderOverview(data, chartDays) {
  const s = data.stats || {};
  const callerName = data.caller?.email || data.caller?.uid || 'Admin';
  const greeting = $('greetingTitle');
  if (greeting) {
    greeting.innerHTML = `Welcome, ${esc(callerName.split('@')[0])}<span style="color:var(--cyan)">.</span>`;
  }

  $('kpiTotalUsers').textContent = fmtNum(s.totalUsers);
  $('kpiTotalUsersSub').textContent = `Tracked streaks: ${fmtNum(s.trackedUsers)}`;
  $('kpiOnline').textContent = fmtNum(s.onlineSessions);
  $('kpiOnlineSub').textContent = `Check-ins today: ${fmtNum(s.checkInsToday)}`;
  $('kpiAdFree').textContent = fmtNum(s.activeAdFreeCount);
  $('kpiAdFreeSub').textContent = `Active streaks: ${fmtNum(s.activeStreaks)}`;
  $('kpiRevenue').textContent = fmtMoney(s.recordedUnlockValue);
  $('kpiRevenueSub').textContent = `${fmtNum((data.unlockStats || {}).total)} unlock records`;

  renderActivityChart(data.buckets || [], chartDays);

  const recentBody = $('recentUsersBody');
  const recent = (data.users || []).slice(0, 5);
  recentBody.innerHTML = recent.length
    ? recent
        .map(
          (u) => `
        <tr>
          <td><div class="user-cell"><span class="uavatar">${esc((u.uid || 'U').slice(0, 2).toUpperCase())}</span><span class="mono">${esc(shortUid(u.uid))}</span></div></td>
          <td><span class="state ${u.provider === 'telegram' ? 'purple' : ''}">${esc(u.provider === 'telegram' ? 'Telegram' : 'Google/Email')}</span></td>
          <td>${fmtNum(u.currentStreak)}d</td>
          <td><span class="state ${u.adFreeActive ? '' : 'muted'}">${u.adFreeActive ? 'Ad-Free' : 'Free'}</span></td>
        </tr>`
        )
        .join('')
    : emptyRow(4, 'No synced user records yet.');

  const feedEl = $('liveFeedList');
  const events = (data.liveEvents || []).slice(0, 6);
  feedEl.innerHTML = events.length
    ? events
        .map(
          (ev) => `
        <div class="event">
          <div class="eventicon">${ev.eventType === 'stream_play' ? '▶' : ev.eventType === 'download' ? '↓' : ev.eventType === 'sign_in' ? '♙' : '◉'}</div>
          <div style="min-width:0">
            <b>${esc(ev.label || ev.eventType)}</b>
            <small>${esc(ev.route || ev.platform || ev.detail || 'Recorded event')}</small>
          </div>
          <time>${esc(fmtRel(ev.createdAt))}</time>
        </div>`
        )
        .join('')
    : '<div style="color:var(--muted);font-size:12px;padding:12px 0">No live activity events recorded yet.</div>';
}

export function renderUsersTable(users, search, providerFilter, canAdmin) {
  const q = String(search || '').trim().toLowerCase();
  const list = (users || []).filter((u) => {
    if (providerFilter !== 'all' && u.provider !== providerFilter) return false;
    if (!q) return true;
    return `${u.uid} ${u.platform} ${u.provider} ${u.status}`.toLowerCase().includes(q);
  });

  $('usersTableBody').innerHTML = list.length
    ? list
        .map(
          (u) => `
        <tr>
          <td class="mono" title="${esc(u.uid)}">${esc(shortUid(u.uid))}</td>
          <td><span class="state ${u.provider === 'telegram' ? 'purple' : ''}">${esc(u.provider === 'telegram' ? 'Telegram' : 'Google/Email')}</span></td>
          <td>${esc(u.platform || '—')}</td>
          <td>${fmtNum(u.currentStreak)}d (best ${fmtNum(u.longestStreak)}d)</td>
          <td><span class="state ${u.adFreeActive ? '' : 'muted'}">${u.adFreeActive ? `Active → ${esc(fmtTime(u.adFreeExpiresAtMs))}` : 'Inactive'}</span></td>
          <td>${esc(fmtTime(u.lastSeenAt || u.createdAt))}</td>
          <td>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn sm" data-user-view="${esc(u.uid)}">Details</button>
              ${canAdmin ? `<button type="button" class="btn sm primary" data-user-grant="${esc(u.uid)}">Grant</button>` : ''}
            </div>
          </td>
        </tr>`
        )
        .join('')
    : emptyRow(7, 'No matching users found.');
}

export function renderAdsSection(data, draftAds, canAdmin) {
  const u = data.unlockStats || {};
  $('adUnlockTotal').textContent = fmtNum(u.total);
  $('adUnlockValued').textContent = fmtNum(u.valued);
  $('adUnlockOther').textContent = fmtNum(Number(u.pending || 0) + Number(u.nonValued || 0) + Number(u.simulated || 0));

  const providers = Array.isArray(draftAds.providers) ? draftAds.providers : [];
  $('adProviderCount').textContent = fmtNum(providers.filter((p) => p.enabled).length);

  $('togVast').classList.toggle('on', Boolean(draftAds.vastEnabled));
  $('togWaterfall').classList.toggle('on', Boolean(draftAds.waterfallEnabled));
  $('togRewarded').classList.toggle('on', Boolean(draftAds.rewardedEnabled));
  $('capPerHour').value = draftAds.frequencyCapPerHour ?? 4;
  $('cooldownMin').value = draftAds.cooldownMinutes ?? 10;
  $('adRewardMins').value = draftAds.adFreeRewardMinutes ?? 15;

  $('providersBody').innerHTML = providers.length
    ? providers
        .map(
          (p, i) => `
        <tr>
          <td>${esc(p.priority ?? i + 1)}</td>
          <td><b>${esc(p.name)}</b></td>
          <td class="mono" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(p.url)}">${esc(p.url)}</td>
          <td>${fmtNum(p.timeoutMs || 5000)}ms</td>
          <td><span class="state ${p.enabled ? '' : 'muted'}">${p.enabled ? 'Enabled' : 'Paused'}</span></td>
          <td>
            <div style="display:flex;gap:5px">
              <button type="button" class="btn sm" data-prov-inspect="${i}">Test</button>
              ${canAdmin ? `<button type="button" class="btn sm" data-prov-edit="${i}">Edit</button><button type="button" class="btn sm danger" data-prov-del="${i}">✕</button>` : ''}
            </div>
          </td>
        </tr>`
        )
        .join('')
    : emptyRow(6, 'No VAST providers configured yet.');
}

export function renderRewardsSection(data, canAdmin) {
  const s = data.stats || {};
  const cfg = data.config || {};
  $('rwActiveStreaks').textContent = fmtNum(s.activeStreaks);
  $('rwIssued').textContent = fmtNum(s.rewardsIssuedCount);
  $('rwHours').textContent = fmtNum(s.totalAdFreeHours);
  $('rwFlagged').textContent = fmtNum(s.flaggedClaimsCount);

  $('stMinSec').value = cfg.minSessionSeconds ?? 300;
  $('stFreezeLimit').value = cfg.weeklyFreezeLimit ?? 1;
  $('stMaxHours').value = cfg.maxStackedHours ?? 168;
  $('stClaimMode').value = cfg.defaultClaimMode === 'auto' ? 'auto' : 'manual';
  $('togStreakEnabled').classList.toggle('on', cfg.enabled !== false);
  $('togFreezeEnabled').classList.toggle('on', cfg.freezeEnabled !== false);

  const milestones = Array.isArray(cfg.milestones) ? cfg.milestones : [];
  $('milestonesBody').innerHTML = milestones.length
    ? milestones.map((m) => `<tr><td>Day ${esc(m.day)}</td><td>${fmtNum(m.bonusMinutes)}m</td><td>${esc(m.label || 'Milestone')}</td></tr>`).join('')
    : emptyRow(3, 'No milestones configured.');

  const rewards = Array.isArray(data.rewards) ? data.rewards : [];
  $('rewardsHistoryBody').innerHTML = rewards.length
    ? rewards
        .map(
          (r) => `
        <tr>
          <td class="mono" title="${esc(r.uid)}">${esc(shortUid(r.uid))}</td>
          <td>${fmtNum(r.bonusMinutes)} min</td>
          <td>${esc(r.source || 'streak')}</td>
          <td><span class="state ${r.status === 'revoked' ? 'revoked' : r.status === 'claimed' ? '' : 'pending'}">${esc(r.status || '—')}</span></td>
          <td>${esc(fmtTime(r.createdAt))}</td>
          <td>
            ${canAdmin && r.status !== 'revoked' ? `<button type="button" class="btn sm danger" data-revoke-uid="${esc(r.uid)}" data-revoke-id="${esc(r.id)}" data-revoke-mins="${esc(r.bonusMinutes)}">Revoke</button>` : '<span style="color:var(--muted)">—</span>'}
          </td>
        </tr>`
        )
        .join('')
    : emptyRow(6, 'No reward history records yet.');
}

export function renderAnalyticsSection(data) {
  const pm = data.publicMetrics || {};
  const tm = data.trafficMetrics || {};
  const buckets = Array.isArray(data.buckets) ? data.buckets : [];

  const sumViews = buckets.reduce((a, b) => a + Number(b.pageViews || 0), 0);
  const sumPlays = buckets.reduce((a, b) => a + Number(b.streamPlays || 0), 0);
  const sumDl = buckets.reduce((a, b) => a + Number(b.downloads || 0), 0);

  const pageViews = Math.max(Number(pm.totalPageViews || 0), Number(tm.totalPageViews || 0), sumViews);
  const streamPlays = Math.max(Number(pm.totalStreamPlays || 0), Number(tm.totalStreamPlays || 0), sumPlays);
  const totalDownloads = Math.max(Number(pm.totalDownloads || 0), Number(tm.totalDownloads || 0), sumDl);

  $('anPageViews').textContent = fmtNum(pageViews);
  $('anStreamPlays').textContent = fmtNum(streamPlays);
  $('anDownloads').textContent = fmtNum(totalDownloads);
  $('anAiPool').textContent = fmtNum((data.stats || {}).aiPoolCount);

  const channels = Array.isArray(data.channels) ? data.channels : [];
  $('topChannelsBody').innerHTML = channels.length
    ? channels
        .slice(0, 20)
        .map(
          (c) => `
        <tr>
          <td><b>${esc(c.channelName)}</b></td>
          <td>${esc(c.group)}</td>
          <td>${fmtNum(c.activeViewers)}</td>
          <td>${fmtNum(c.totalViews)}</td>
          <td>${fmtNum(c.peakViewers)}</td>
        </tr>`
        )
        .join('')
    : emptyRow(5, 'No channel statistics recorded yet.');

  const platformRows = [
    ['Android APK', Number(pm.androidDownloads || pm.downloadsAndroid || 0)],
    ['Windows Desktop', Number(pm.windowsDownloads || pm.desktopDownloads || pm.downloadsWindows || 0)],
    ['Linux Desktop', Number(pm.linuxDownloads || pm.downloadsLinux || 0)],
    ['macOS Desktop', Number(pm.macosDownloads || pm.downloadsMacos || 0)],
    ['iOS / Web Clip', Number(pm.iosDownloads || pm.downloadsIos || 0)],
    ['Web Player', Number(pm.webDownloads || pm.downloadsWeb || 0)]
  ].filter(([, v]) => v > 0);

  const maxDl = Math.max(1, ...platformRows.map(([, v]) => v));
  $('downloadsBreakdown').innerHTML = platformRows.length
    ? platformRows
        .map(
          ([lbl, val]) => `
        <div class="bar-item">
          <div class="bar-meta"><span>${esc(lbl)}</span><b>${fmtNum(val)}</b></div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((val / maxDl) * 100)}%"></div></div>
        </div>`
        )
        .join('')
    : '<div style="color:var(--muted);font-size:12px;padding:12px 0">No platform-specific download counters recorded yet in public_metrics/live.</div>';
}

export function renderEventLogs(events, filterType) {
  const list = (events || []).filter((e) => !filterType || filterType === 'all' || e.eventType === filterType);
  $('eventLogsBody').innerHTML = list.length
    ? list
        .map(
          (e) => `
        <tr>
          <td><span class="state ${e.eventType === 'probe_change' ? 'warn' : ''}">${esc(e.eventType)}</span></td>
          <td>${esc(e.label || e.detail || '—')}</td>
          <td class="mono">${esc(e.route || '—')}</td>
          <td>${esc(e.platform || '—')}</td>
          <td>${esc(fmtTime(e.createdAt))}</td>
        </tr>`
        )
        .join('')
    : emptyRow(5, 'No matching event logs recorded.');
}

export function renderSecuritySection(data, auditQuery) {
  const sec = data.securityStatus || {};
  $('securityCards').innerHTML = `
    <div class="card"><div class="stathead">Telegram Bot Alerting</div><div class="value" style="font-size:19px">${sec.telegramConfigured ? 'Active' : 'Unset'}</div><div class="meta-line ${sec.telegramConfigured ? '' : 'muted'}">TELEGRAM_BOT_TOKEN</div></div>
    <div class="card"><div class="stathead">Telegram OIDC PKCE</div><div class="value" style="font-size:19px">${sec.oidcConfigured ? 'Active' : 'Unset'}</div><div class="meta-line ${sec.oidcConfigured ? '' : 'muted'}">RS256 Server Exchange</div></div>
    <div class="card"><div class="stathead">Hybrid Speed Cache</div><div class="value" style="font-size:19px">${sec.redisConfigured ? 'Redis + Edge' : 'Edge + RAM'}</div><div class="meta-line">${sec.redisConfigured ? 'Upstash Redis &amp; CF Cache' : 'CF Cache + Isolate RAM'}</div></div>
    <div class="card"><div class="stathead">Webhook Secret Token</div><div class="value" style="font-size:19px">${sec.webhookSecretConfigured ? 'Enforced' : 'Unset'}</div><div class="meta-line ${sec.webhookSecretConfigured ? '' : 'muted'}">Header Verification</div></div>
    <div class="card"><div class="stathead">Audit Entries</div><div class="value">${fmtNum((data.auditLogs || []).length)}</div><div class="meta-line muted">Immutable Server Logs</div></div>
  `;

  const q = String(auditQuery || '').trim().toLowerCase();
  const logs = (data.auditLogs || []).filter((l) => {
    if (!q) return true;
    return `${l.action || ''} ${l.actorEmail || ''} ${l.actorUid || ''} ${l.targetUid || ''} ${l.detail || ''} ${l.reason || ''}`.toLowerCase().includes(q);
  });
  $('auditLogsBody').innerHTML = logs.length
    ? logs
        .map(
          (l) => `
        <tr>
          <td><span class="state purple">${esc(l.action || 'mutation')}</span></td>
          <td class="mono">${esc(l.actorEmail || shortUid(l.actorUid))}</td>
          <td>${esc(l.detail || l.reason || l.targetUid || '—')}</td>
          <td>${esc(fmtTime(l.createdAt))}</td>
        </tr>`
        )
        .join('')
    : emptyRow(4, 'No audit log entries recorded yet.');
}

function toLocalDateTimeInput(ms) {
  const n = Number(ms || 0);
  if (!Number.isFinite(n) || n <= 0) return '';
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fmtCountdown(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function updateMaintenancePill(draftPlatform) {
  const pill = $('maintSchedulePill');
  if (!pill || !draftPlatform) return;
  const now = Date.now();
  const on = Boolean(draftPlatform.maintenanceMode);
  const startMs = Number(draftPlatform.maintenanceStartMs || 0);
  const untilMs = Number(draftPlatform.maintenanceUntilMs || 0);
  if (!on) {
    pill.className = 'pill';
    pill.textContent = 'OFF';
    return;
  }
  if (startMs > 0 && now < startMs) {
    pill.className = 'pill cyan';
    pill.textContent = `SCHEDULED · starts in ${fmtCountdown(startMs - now)}`;
    return;
  }
  if (untilMs > 0 && now >= untilMs) {
    pill.className = 'pill';
    pill.textContent = 'EXPIRED (auto-off)';
    return;
  }
  if (untilMs > 0) {
    pill.className = 'pill warn';
    pill.textContent = `ACTIVE · ends in ${fmtCountdown(untilMs - now)}`;
    return;
  }
  pill.className = 'pill err';
  pill.textContent = 'ACTIVE (indefinite)';
}

export function renderPlatformSettings(draftPlatform) {
  $('togMaintenance').classList.toggle('on', Boolean(draftPlatform.maintenanceMode));
  $('togRegistration').classList.toggle('on', draftPlatform.registrationEnabled !== false);
  $('togPublicStatus').classList.toggle('on', draftPlatform.publicStatusEnabled !== false);
  $('togTgAlerts').classList.toggle('on', draftPlatform.telegramAlertsEnabled !== false);
  $('togAiAssistant').classList.toggle('on', Boolean(draftPlatform.aiAssistantEnabled));
  $('maintenanceMsg').value = draftPlatform.maintenanceMessage || '';
  if ($('maintenanceStart')) $('maintenanceStart').value = toLocalDateTimeInput(draftPlatform.maintenanceStartMs);
  if ($('maintenanceUntil')) $('maintenanceUntil').value = toLocalDateTimeInput(draftPlatform.maintenanceUntilMs);
  updateMaintenancePill(draftPlatform);
}

export function renderAdminsTable(admins, callerUid, isOwner) {
  $('adminsTableBody').innerHTML = (admins || []).length
    ? admins
        .map((a) => {
          const roleCls = a.role === 'owner' ? 'purple' : a.role === 'admin' ? '' : a.role === 'developer' ? 'cyan' : a.role === 'moderator' ? 'pending' : 'muted';
          const locked = a.source === 'bootstrap' || a.uid === callerUid;
          return `
        <tr>
          <td><b>${esc(a.label || a.email || a.uid)}</b>${a.email ? `<div style="font-size:10.5px;color:var(--muted)">${esc(a.email)}</div>` : ''}</td>
          <td class="mono">${esc(a.uid)}</td>
          <td><span class="state ${roleCls}">${esc(a.role)}</span></td>
          <td>${esc(a.source)}</td>
          <td>
            ${
              isOwner && !locked
                ? `<div style="display:flex;gap:6px"><button type="button" class="btn sm" data-adm-edit="${esc(a.uid)}">Edit</button><button type="button" class="btn sm danger" data-adm-del="${esc(a.uid)}">Remove</button></div>`
                : `<span style="color:var(--muted);font-size:10.5px">${locked ? 'Protected' : 'Owner only'}</span>`
            }
          </td>
        </tr>`;
        })
        .join('')
    : emptyRow(5, 'No staff roles found.');
}

export function renderNotifBadge(notifications) {
  const unread = (notifications || []).filter((n) => !n.read).length;
  const el = $('notifCount');
  if (!el) return;
  el.textContent = unread > 99 ? '99+' : String(unread);
  el.classList.toggle('hidden', unread === 0);
}
