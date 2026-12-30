import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithCustomToken,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

import {
  esc,
  fmtTime,
  renderActivityChart,
  renderHealth,
  renderOverview,
  renderUsersTable,
  renderAdsSection,
  renderRewardsSection,
  renderAnalyticsSection,
  renderEventLogs,
  renderSecuritySection,
  renderPlatformSettings,
  updateMaintenancePill,
  renderAdminsTable,
  renderNotifBadge
} from './views.js';
import {
  initStatusLogs,
  onStatusLogsShown,
  syncStatusLogsFromAdminData
} from './statusLogs.js';
import {
  initVault,
  onVaultShown
} from './vault.js';
import {
  initSupport,
  onSupportShown
} from './support.js';
import {
  initRoadmap,
  onRoadmapShown
} from './roadmap.js';
import {
  initPlaylists,
  onPlaylistsShown
} from './playlists.js';
import {
  initReferrals,
  onReferralsShown
} from './referrals.js';

const DEFAULT_API_URL = 'https://ipxtv.xup.workers.dev';
const ROLE_LEVEL = { analyst: 1, developer: 1, moderator: 2, admin: 3, owner: 4 };
const TG_STATE_KEY = 'ipstv_tg_oidc_state';
const TG_VERIFIER_KEY = 'ipstv_tg_oidc_verifier';
const TG_REDIRECT_KEY = 'ipstv_tg_oidc_redirect';

const $ = (id) => document.getElementById(id);

const state = {
  apiUrl: DEFAULT_API_URL,
  auth: null,
  user: null,
  data: null,
  probes: null,
  draftAds: null,
  draftPlatform: null,
  page: 'overview',
  pagination: {
    users: { items: null, cursor: null, hasMore: false, total: 0, loading: false, seq: 0 },
    audit: { items: null, cursor: null, hasMore: false, total: 0, loading: false, seq: 0 },
    events: { items: null, cursor: null, hasMore: false, total: 0, loading: false, seq: 0 }
  }
};

let toastTimer;
function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = String(msg || '');
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

function setGateError(msg) {
  $('gateError').textContent = String(msg || '');
  if (msg) $('gateInfo').textContent = '';
}
function setGateInfo(msg) {
  $('gateInfo').textContent = String(msg || '');
  if (msg) $('gateError').textContent = '';
}

function roleAtLeast(minRole) {
  const actual = ROLE_LEVEL[String(state.data?.caller?.role || '').toLowerCase()] || 0;
  return actual >= (ROLE_LEVEL[minRole] || 99);
}

function randomStr(len) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, len);
}

async function sha256B64u(input) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)));
  return btoa(String.fromCharCode(...hash)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function clearOidcSession() {
  try {
    sessionStorage.removeItem(TG_STATE_KEY);
    sessionStorage.removeItem(TG_VERIFIER_KEY);
    sessionStorage.removeItem(TG_REDIRECT_KEY);
  } catch (_) {}
}

function switchGateTab(tab) {
  document.querySelectorAll('.gate-tab').forEach((b) => b.classList.toggle('active', b.dataset.gtab === tab));
  document.querySelectorAll('.gate-pane').forEach((p) => p.classList.toggle('active', p.id === `gpane-${tab}`));
  setGateError('');
  setGateInfo('');
}

function showPage(id) {
  state.page = id;
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === id));
  const navBtns = Array.from(document.querySelectorAll('.nav button'));
  navBtns.forEach((b) => b.classList.toggle('active', b.dataset.page === id));
  const activeBtn = navBtns.find((b) => b.dataset.page === id);
  if (activeBtn) $('crumb').textContent = activeBtn.textContent.replace(/^[^\w]+/, '').trim();
  $('side').classList.remove('open');
  $('backdrop').classList.remove('open');
  if (id === 'overview' && state.data) renderActivityChart(state.data.buckets || [], $('chartRange').value);
  if (id === 'statuslogs') onStatusLogsShown();
  if (id === 'vault') onVaultShown();
  if (id === 'support') onSupportShown();
  if (id === 'roadmap') onRoadmapShown();
  if (id === 'playlists') onPlaylistsShown();
  if (id === 'rewards') onReferralsShown();
}

function openModal(title, htmlContent) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = htmlContent;
  $('modalBg').classList.add('open');
}
function closeModal() {
  $('modalBg').classList.remove('open');
  $('modalCard')?.classList.remove('modal-wide');
  $('modalBody').innerHTML = '';
}

function safeCsvCell(val) {
  const s = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function formatAuthError(err, fallback = 'Authentication failed.') {
  const code = String((err && err.code) || '');
  if (code === 'auth/unauthorized-domain') {
    return `Domain "${location.hostname}" is not in Firebase Authorized Domains. Add it in Firebase Auth Settings.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup blocked by browser — redirecting to Google Sign-In…';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google Sign-In popup was closed before finishing.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Try Forgot password? or Continue with Google.';
  }
  if (code === 'auth/invalid-api-key') {
    return 'Firebase Web API Key is invalid or expired on ipstv/ipxtv Worker secrets.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error contacting Google Identity / Firebase Auth.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Wait a few minutes or use Google Sign-In.';
  }
  return (err && err.message) || fallback;
}

async function loadFirebaseConfig() {
  const tryFetch = async (url) => {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) return null;
      const cfg = await r.json().catch(() => null);
      return cfg && cfg.apiKey ? cfg : null;
    } catch (_) {
      return null;
    }
  };
  return (await tryFetch('./firebase-config.json')) || (await tryFetch(`${DEFAULT_API_URL}/web-config`));
}

async function apiFetch(path, { method = 'GET', body, forceRefresh = false } = {}) {
  if (!state.user) throw new Error('Not signed in.');
  const token = await state.user.getIdToken(forceRefresh);
  const res = await fetch(`${state.apiUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data: json };
}

function applyRoleGating() {
  document.querySelectorAll('[data-role]').forEach((el) => {
    const needed = el.dataset.role;
    const allowed = roleAtLeast(needed);
    el.disabled = !allowed;
    if (!allowed) el.title = `Requires role: ${needed}`;
  });
}

function updatePaginationUi() {
  const uList = state.pagination.users.items ?? state.data?.users ?? [];
  const uMeta = $('usersPageMeta');
  const uBtn = $('usersLoadMoreBtn');
  if (uMeta) {
    const total = state.pagination.users.total || uList.length;
    uMeta.textContent = `Showing ${uList.length}${total > uList.length ? ` of ${total}` : ''} users`;
  }
  if (uBtn) {
    uBtn.classList.toggle('hidden', !state.pagination.users.hasMore);
    uBtn.disabled = state.pagination.users.loading;
    uBtn.textContent = state.pagination.users.loading ? 'Loading…' : 'Load More Users →';
  }

  const aList = state.pagination.audit.items ?? state.data?.auditLogs ?? [];
  const aMeta = $('auditPageMeta');
  const aBtn = $('auditLoadMoreBtn');
  if (aMeta) {
    const total = state.pagination.audit.total || aList.length;
    aMeta.textContent = `Showing ${aList.length}${total > aList.length ? ` of ${total}` : ''} audit entries`;
  }
  if (aBtn) {
    aBtn.classList.toggle('hidden', !state.pagination.audit.hasMore);
    aBtn.disabled = state.pagination.audit.loading;
    aBtn.textContent = state.pagination.audit.loading ? 'Loading…' : 'Load More Logs →';
  }

  const eList = state.pagination.events.items ?? state.data?.liveEvents ?? [];
  const eMeta = $('eventsPageMeta');
  const eBtn = $('eventsLoadMoreBtn');
  if (eMeta) {
    const total = state.pagination.events.total || eList.length;
    eMeta.textContent = `Showing ${eList.length}${total > eList.length ? ` of ${total}` : ''} events`;
  }
  if (eBtn) {
    eBtn.classList.toggle('hidden', !state.pagination.events.hasMore);
    eBtn.disabled = state.pagination.events.loading;
    eBtn.textContent = state.pagination.events.loading ? 'Loading…' : 'Load More Events →';
  }
}

async function fetchPaginatedUsers({ append = false } = {}) {
  const p = state.pagination.users;
  if (p.loading) return;
  const cursor = append && p.cursor !== null ? p.cursor : 0;
  const seq = ++p.seq;
  p.loading = true;
  updatePaginationUi();
  try {
    const q = encodeURIComponent($('userSearch')?.value.trim() || '');
    const prov = encodeURIComponent($('userProviderFilter')?.value || 'all');
    const res = await apiFetch(`/admin/users?limit=25&cursor=${cursor}&q=${q}&provider=${prov}`);
    if (seq !== p.seq || !res.ok || !res.data?.ok) {
      if (seq === p.seq && !res.ok) toast(res.data?.error || 'Could not load users page.');
      return;
    }
    const incoming = Array.isArray(res.data.users) ? res.data.users : [];
    const merged = append ? [...(p.items || state.data?.users || []), ...incoming] : incoming;
    const seen = new Set();
    p.items = merged.filter((u) => {
      if (!u || !u.uid || seen.has(u.uid)) return false;
      seen.add(u.uid);
      return true;
    });
    p.cursor = res.data.nextCursor ?? null;
    p.hasMore = Boolean(res.data.hasMore);
    p.total = Number(res.data.total || p.items.length);
    if (state.data) state.data.users = p.items;
    renderUsersTable(p.items, $('userSearch')?.value || '', $('userProviderFilter')?.value || 'all', roleAtLeast('admin'));
  } finally {
    if (seq === p.seq) p.loading = false;
    updatePaginationUi();
  }
}

async function fetchPaginatedAudit({ append = false } = {}) {
  const p = state.pagination.audit;
  if (p.loading) return;
  const cursor = append && p.cursor !== null ? p.cursor : 0;
  const seq = ++p.seq;
  p.loading = true;
  updatePaginationUi();
  try {
    const q = encodeURIComponent($('auditSearch')?.value.trim() || '');
    const res = await apiFetch(`/admin/audit-logs?limit=25&cursor=${cursor}&q=${q}`);
    if (seq !== p.seq || !res.ok || !res.data?.ok) {
      if (seq === p.seq && !res.ok) toast(res.data?.error || 'Could not load audit logs.');
      return;
    }
    const incoming = Array.isArray(res.data.auditLogs) ? res.data.auditLogs : [];
    const merged = append ? [...(p.items || state.data?.auditLogs || []), ...incoming] : incoming;
    const seen = new Set();
    p.items = merged.filter((l) => {
      const k = l.id || `${l.action}_${l.createdAt}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    p.cursor = res.data.nextCursor ?? null;
    p.hasMore = Boolean(res.data.hasMore);
    p.total = Number(res.data.total || p.items.length);
    if (state.data) state.data.auditLogs = p.items;
    renderSecuritySection(state.data, $('auditSearch')?.value || '');
  } finally {
    if (seq === p.seq) p.loading = false;
    updatePaginationUi();
  }
}

async function fetchPaginatedEvents({ append = false } = {}) {
  const p = state.pagination.events;
  if (p.loading) return;
  const cursor = append && p.cursor !== null ? p.cursor : 0;
  const seq = ++p.seq;
  p.loading = true;
  updatePaginationUi();
  try {
    const evType = encodeURIComponent($('eventTypeFilter')?.value || 'all');
    const res = await apiFetch(`/admin/events?limit=25&cursor=${cursor}&eventType=${evType}`);
    if (seq !== p.seq || !res.ok || !res.data?.ok) {
      if (seq === p.seq && !res.ok) toast(res.data?.error || 'Could not load events.');
      return;
    }
    const incoming = Array.isArray(res.data.liveEvents) ? res.data.liveEvents : [];
    const merged = append ? [...(p.items || state.data?.liveEvents || []), ...incoming] : incoming;
    const seen = new Set();
    p.items = merged.filter((ev) => {
      const k = ev.id || `${ev.eventType}_${ev.createdAt}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    p.cursor = res.data.nextCursor ?? null;
    p.hasMore = Boolean(res.data.hasMore);
    p.total = Number(res.data.total || p.items.length);
    if (state.data) state.data.liveEvents = p.items;
    renderEventLogs(p.items, $('eventTypeFilter')?.value || 'all');
  } finally {
    if (seq === p.seq) p.loading = false;
    updatePaginationUi();
  }
}

function renderAll() {
  const d = state.data;
  if (!d) return;
  const canAdmin = roleAtLeast('admin');
  const isOwner = roleAtLeast('owner');
  const label = d.caller?.email || d.caller?.uid || 'Admin';
  const initials = label.slice(0, 2).toUpperCase();
  $('sideAvatar').textContent = initials;
  $('topAvatar').textContent = initials;
  $('sideName').textContent = label;
  $('sideRole').textContent = `${String(d.caller?.role || 'admin').toUpperCase()} · ${d.caller?.source || 'verified'}`;

  state.pagination.users.items = d.users || [];
  state.pagination.users.cursor = (d.users || []).length;
  state.pagination.users.hasMore = (d.users || []).length >= 25;
  state.pagination.users.total = Math.max(Number(d.stats?.totalUsers || 0), (d.users || []).length);

  state.pagination.audit.items = d.auditLogs || [];
  state.pagination.audit.cursor = (d.auditLogs || []).length;
  state.pagination.audit.hasMore = (d.auditLogs || []).length >= 60;
  state.pagination.audit.total = (d.auditLogs || []).length;

  state.pagination.events.items = d.liveEvents || [];
  state.pagination.events.cursor = (d.liveEvents || []).length;
  state.pagination.events.hasMore = (d.liveEvents || []).length >= 60;
  state.pagination.events.total = (d.liveEvents || []).length;

  applyRoleGating();
  renderOverview(d, $('chartRange').value);
  renderUsersTable(d.users, $('userSearch').value, $('userProviderFilter').value, canAdmin);
  renderAdsSection(d, state.draftAds, canAdmin);
  renderRewardsSection(d, canAdmin);
  renderAnalyticsSection(d);
  renderHealth(state.probes);
  renderEventLogs(d.liveEvents, $('eventTypeFilter').value);
  renderSecuritySection(d, $('auditSearch').value);
  renderPlatformSettings(state.draftPlatform);
  renderAdminsTable(d.admins, d.caller?.uid, isOwner);
  renderNotifBadge(d.notifications);
  updatePaginationUi();
  syncStatusLogsFromAdminData(d);
}

async function browserProbeEndpoint(probe) {
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(probe.url, { method: 'GET', mode: 'cors', cache: 'no-store', signal: controller.signal });
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    return {
      ...probe,
      status: res.ok ? 'operational' : 'degraded',
      httpStatus: res.status,
      latencyMs,
      needsClientProbe: false,
      detail: res.ok ? `HTTP ${res.status} (live edge)` : `HTTP ${res.status}`
    };
  } catch (err) {
    // Pages or cross-origin edge may lack CORS header before redeploy — verify HTTPS reachability cleanly
    if (probe.url.includes('axtv.pages.dev')) {
      try {
        await fetch('https://axtv.pages.dev/', { method: 'GET', mode: 'no-cors', cache: 'no-store', signal: controller.signal });
        return {
          ...probe,
          status: 'operational',
          httpStatus: 200,
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
          needsClientProbe: false,
          detail: 'Reachable over HTTPS'
        };
      } catch (_) {}
    }
    return {
      ...probe,
      status: probe.status === 'degraded' ? 'degraded' : 'down',
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      detail: err && err.name === 'AbortError' ? 'Timeout (>5s)' : probe.detail
    };
  } finally {
    clearTimeout(timer);
  }
}

async function runProbes() {
  const btn = $('runProbesBtn');
  if (btn) btn.disabled = true;
  try {
    const apiStarted = performance.now();
    const res = await apiFetch('/admin/monitor-probes', { method: 'POST', body: {} });
    const apiRtt = Math.max(1, Math.round(performance.now() - apiStarted));
    if (res.ok && res.data.ok && Array.isArray(res.data.probes)) {
      const updated = await Promise.all(
        res.data.probes.map((p) => {
          if (p.label === 'Workers API (ipxtv)') {
            return Promise.resolve({ ...p, latencyMs: apiRtt });
          }
          if (p.needsClientProbe || p.status !== 'operational') {
            if (p.label === 'Homepage Worker (axtv)' || p.label === 'Cloudflare Pages (axtv)' || p.label === 'Admin Portal (ipstv)') {
              return browserProbeEndpoint(p);
            }
          }
          return Promise.resolve(p);
        })
      );
      const operationalCount = updated.filter((p) => p.status === 'operational' || p.status === 'protected').length;
      const score = Math.round((operationalCount / updated.length) * 1000) / 10;
      state.probes = { ...res.data, score, probes: updated };
      renderHealth(state.probes);
    } else {
      toast(res.data.error || 'Could not run probes.');
    }
  } catch (err) {
    toast(err.message || 'Probe check failed.');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function loadOverview({ silent = false } = {}) {
  try {
    let res = await apiFetch('/admin/overview');
    if (res.status === 401 && state.user) {
      res = await apiFetch('/admin/overview', { forceRefresh: true });
      if (res.status === 401) {
        if (state.auth) await signOut(state.auth).catch(() => {});
        setGateError('Session token was rejected by ipxtv API. Please sign in again.');
        return false;
      }
    }
    if (res.status === 403) {
      $('adminApp').classList.add('hidden');
      $('authGate').classList.remove('hidden');
      $('gateLoginControls').classList.add('hidden');
      $('gateDeniedBox').classList.remove('hidden');
      $('deniedReason').textContent = res.data.error || 'Verified Admin access required.';
      $('deniedUid').textContent = `UID: ${state.user?.uid || res.data.uid || '—'}`;
      return false;
    }
    if (!res.ok || !res.data.ok) {
      throw new Error(res.data.error || `Failed to load live data (HTTP ${res.status})`);
    }
    state.data = res.data;
    state.draftAds = structuredClone(res.data.adsConfig || { providers: [] });
    state.draftPlatform = structuredClone(res.data.platformConfig || {});

    $('authGate').classList.add('hidden');
    $('adminApp').classList.remove('hidden');
    renderAll();
    if (!silent) toast('Live data refreshed.');
    return true;
  } catch (err) {
    toast(err.message || 'Failed to reach ipxtv Worker.');
    if (state.user) {
      $('adminApp').classList.add('hidden');
      $('authGate').classList.remove('hidden');
      $('gateLoginControls').classList.remove('hidden');
      $('gateDeniedBox').classList.remove('hidden');
      $('deniedReason').textContent = err.message || 'Failed to reach ipxtv Worker.';
      $('deniedUid').textContent = `UID: ${state.user.uid} — Retry or Sign Out to switch account.`;
    }
    setGateError(err.message || 'Failed to reach ipxtv Worker.');
    return false;
  }
}

function openGrantModal(prefillUid = '') {
  openModal(
    'Grant Ad-Free Reward',
    `<form id="grantForm" style="display:flex;flex-direction:column;gap:10px">
      <div class="field"><label for="gUid">Target User UID</label><input id="gUid" value="${esc(prefillUid)}" placeholder="Firebase UID or tg_12345" required></div>
      <div class="field"><label for="gMins">Bonus Minutes (1–10080)</label><input id="gMins" type="number" min="1" max="10080" value="60" required></div>
      <div class="field"><label for="gReason">Reason (audit-logged)</label><input id="gReason" placeholder="Support compensation / event bonus" minlength="3" required></div>
      <div class="modal-actions"><button type="button" class="btn" id="mCancel">Cancel</button><button type="submit" class="btn primary">Grant Reward</button></div>
    </form>`
  );
  $('mCancel').onclick = closeModal;
  $('grantForm').onsubmit = async (e) => {
    e.preventDefault();
    const res = await apiFetch('/admin/grant-reward', {
      method: 'POST',
      body: { targetUid: $('gUid').value.trim(), bonusMinutes: Number($('gMins').value), reason: $('gReason').value.trim() }
    });
    if (!res.ok) return toast(res.data.error || 'Grant failed.');
    closeModal();
    toast(`Granted ${res.data.bonusMinutes}m reward.`);
    loadOverview({ silent: true });
  };
}

function openProviderModal(index = -1) {
  const existing = index >= 0 ? state.draftAds.providers[index] : null;
  openModal(
    existing ? 'Edit VAST Provider' : 'Add VAST Provider',
    `<form id="provForm" style="display:flex;flex-direction:column;gap:10px">
      <div class="field"><label for="pName">Provider Name</label><input id="pName" value="${esc(existing?.name || '')}" maxlength="64" required placeholder="e.g. Primary VAST Network"></div>
      <div class="field"><label for="pUrl">HTTPS VAST Endpoint URL</label><input id="pUrl" type="url" value="${esc(existing?.url || '')}" required placeholder="https://ads.example.com/vast.xml"></div>
      <div class="form-grid">
        <div class="field"><label for="pPrio">Priority (1 = first)</label><input id="pPrio" type="number" min="1" max="99" value="${esc(existing?.priority ?? (state.draftAds.providers.length + 1))}"></div>
        <div class="field"><label for="pTime">Timeout (ms)</label><input id="pTime" type="number" min="1000" max="30000" value="${esc(existing?.timeoutMs ?? 5000)}"></div>
      </div>
      <div class="service"><span>Enabled</span><button type="button" class="toggle ${existing?.enabled !== false ? 'on' : ''}" id="pEnabled"></button></div>
      <div class="modal-actions"><button type="button" class="btn" id="mCancel">Cancel</button><button type="submit" class="btn primary">Apply (then Save Ad Policy)</button></div>
    </form>`
  );
  let enabled = existing ? Boolean(existing.enabled) : true;
  $('pEnabled').onclick = () => {
    enabled = !enabled;
    $('pEnabled').classList.toggle('on', enabled);
  };
  $('mCancel').onclick = closeModal;
  $('provForm').onsubmit = (e) => {
    e.preventDefault();
    const url = $('pUrl').value.trim();
    if (!url.startsWith('https://')) return toast('VAST URL must start with https://');
    const item = {
      id: existing?.id || `prov_${Date.now().toString(36)}`,
      name: $('pName').value.trim(),
      url,
      priority: Number($('pPrio').value || 1),
      timeoutMs: Number($('pTime').value || 5000),
      enabled
    };
    if (index >= 0) state.draftAds.providers[index] = item;
    else state.draftAds.providers.push(item);
    state.draftAds.providers.sort((a, b) => a.priority - b.priority);
    closeModal();
    renderAdsSection(state.data, state.draftAds, roleAtLeast('admin'));
    toast('Updated locally. Click "Save Ad Policy" to persist.');
  };
}

function openVastInspector(prefillUrl = '') {
  openModal(
    'VAST XML Inspector',
    `<form id="vastForm" style="display:flex;flex-direction:column;gap:10px">
      <div class="field"><label for="vUrl">HTTPS VAST URL (SSRF-guarded)</label><input id="vUrl" type="url" value="${esc(prefillUrl)}" placeholder="https://ads.example.com/vast.xml"></div>
      <div class="field"><label for="vXml">Or Paste Raw VAST XML</label><textarea id="vXml" rows="5" placeholder="<VAST version=&quot;4.2&quot;>…</VAST>"></textarea></div>
      <div id="vastOut" class="notice info hidden"></div>
      <div class="modal-actions"><button type="button" class="btn" id="mCancel">Close</button><button type="submit" class="btn primary" id="vRun">Inspect VAST</button></div>
    </form>`
  );
  $('mCancel').onclick = closeModal;
  $('vastForm').onsubmit = async (e) => {
    e.preventDefault();
    const out = $('vastOut');
    $('vRun').disabled = true;
    const res = await apiFetch('/admin/vast-inspect', {
      method: 'POST',
      body: { url: $('vUrl').value.trim(), xml: $('vXml').value.trim() }
    });
    $('vRun').disabled = false;
    out.classList.remove('hidden');
    if (!res.ok) {
      out.className = 'notice';
      out.textContent = res.data.error || 'VAST inspection failed.';
      return;
    }
    const s = res.data.summary || {};
    out.className = 'notice info';
    out.innerHTML = `<b>Valid VAST:</b> ${s.isValidVast ? 'Yes' : 'No'} · <b>Version:</b> ${esc(s.version || '—')}<br>
      Ads: ${s.adCount || 0} · Linear: ${s.linearCount || 0} · Wrappers: ${s.wrapperCount || 0} · MediaFiles: ${s.mediaFileCount || 0} · Impressions: ${s.impressionCount || 0}<br>
      Duration: ${esc(s.duration || '—')} · Size: ${s.bytes || 0} bytes`;
  };
}

function openAdminModal(existing = null) {
  openModal(
    existing ? 'Edit Admin Role' : 'Assign Admin Role',
    `<form id="admForm" style="display:flex;flex-direction:column;gap:10px">
      <div class="field"><label for="aUid">Firebase UID or Telegram UID</label><input id="aUid" value="${esc(existing?.uid || '')}" ${existing ? 'readonly' : ''} required placeholder="e.g. abc123 or tg_123456789"></div>
      <div class="field"><label for="aLabel">Display Label</label><input id="aLabel" value="${esc(existing?.label || '')}" maxlength="80" placeholder="Team member name"></div>
      <div class="field"><label for="aEmail">Email (optional)</label><input id="aEmail" type="email" value="${esc(existing?.email || '')}" placeholder="staff@example.com"></div>
      <div class="field"><label for="aRole">Role</label>
        <select id="aRole">
          <option value="analyst" ${existing?.role === 'analyst' ? 'selected' : ''}>Analyst (Read-only)</option>
          <option value="developer" ${existing?.role === 'developer' ? 'selected' : ''}>Developer (RoadMap / Sprints / Issues)</option>
          <option value="moderator" ${existing?.role === 'moderator' ? 'selected' : ''}>Moderator (Read + Notifications)</option>
          <option value="admin" ${existing?.role === 'admin' ? 'selected' : ''}>Admin (Full Ops)</option>
          <option value="owner" ${existing?.role === 'owner' ? 'selected' : ''}>Owner (Full + Roles)</option>
        </select>
      </div>
      <div class="modal-actions"><button type="button" class="btn" id="mCancel">Cancel</button><button type="submit" class="btn primary">Save Role</button></div>
    </form>`
  );
  $('mCancel').onclick = closeModal;
  $('admForm').onsubmit = async (e) => {
    e.preventDefault();
    const res = await apiFetch('/admin/admins/upsert', {
      method: 'POST',
      body: { targetUid: $('aUid').value.trim(), label: $('aLabel').value.trim(), email: $('aEmail').value.trim(), role: $('aRole').value }
    });
    if (!res.ok) return toast(res.data.error || 'Role update failed.');
    closeModal();
    toast('Admin role updated.');
    loadOverview({ silent: true });
  };
}

function bindEvents() {
  document.querySelectorAll('.gate-tab').forEach((b) => (b.onclick = () => switchGateTab(b.dataset.gtab)));
  document.querySelectorAll('.nav button').forEach((b) => (b.onclick = () => showPage(b.dataset.page)));
  document.querySelectorAll('[data-goto]').forEach((b) => (b.onclick = () => showPage(b.dataset.goto)));
  $('menuBtn').onclick = () => { $('side').classList.add('open'); $('backdrop').classList.add('open'); };
  $('backdrop').onclick = () => { $('side').classList.remove('open'); $('backdrop').classList.remove('open'); };
  $('modalCloseBtn').onclick = closeModal;
  $('modalBg').onclick = (e) => { if (e.target === $('modalBg')) closeModal(); };
  $('refreshBtn').onclick = async () => { await loadOverview(); await runProbes(); };
  $('chartRange').onchange = () => state.data && renderActivityChart(state.data.buckets || [], $('chartRange').value);
  let userSearchTimer = null;
  let auditSearchTimer = null;
  $('userSearch').oninput = () => {
    clearTimeout(userSearchTimer);
    userSearchTimer = setTimeout(() => {
      if (!state.data) return;
      renderUsersTable(state.data.users, $('userSearch').value, $('userProviderFilter').value, roleAtLeast('admin'));
      fetchPaginatedUsers({ append: false });
    }, 250);
  };
  $('userSearch').onkeydown = (e) => {
    if (e.key === 'Enter' && state.data) {
      e.preventDefault();
      clearTimeout(userSearchTimer);
      fetchPaginatedUsers({ append: false });
    }
  };
  $('userProviderFilter').onchange = () => state.data && fetchPaginatedUsers({ append: false });
  $('eventTypeFilter').onchange = () => state.data && fetchPaginatedEvents({ append: false });
  $('auditSearch').oninput = () => {
    clearTimeout(auditSearchTimer);
    auditSearchTimer = setTimeout(() => {
      if (!state.data) return;
      renderSecuritySection(state.data, $('auditSearch').value);
      fetchPaginatedAudit({ append: false });
    }, 250);
  };
  $('auditSearch').onkeydown = (e) => {
    if (e.key === 'Enter' && state.data) {
      e.preventDefault();
      clearTimeout(auditSearchTimer);
      fetchPaginatedAudit({ append: false });
    }
  };
  if ($('usersLoadMoreBtn')) $('usersLoadMoreBtn').onclick = () => fetchPaginatedUsers({ append: true });
  if ($('auditLoadMoreBtn')) $('auditLoadMoreBtn').onclick = () => fetchPaginatedAudit({ append: true });
  if ($('eventsLoadMoreBtn')) $('eventsLoadMoreBtn').onclick = () => fetchPaginatedEvents({ append: true });
  $('runProbesBtn').onclick = runProbes;
  $('openGrantModalBtn').onclick = () => openGrantModal();
  $('openGrantModalBtn2').onclick = () => openGrantModal();
  $('openVastInspectorBtn').onclick = () => openVastInspector();
  $('addProviderBtn').onclick = () => openProviderModal(-1);
  $('openAdminModalBtn').onclick = () => openAdminModal(null);

  const doSignOut = async () => {
    if (state.auth) await signOut(state.auth).catch(() => {});
    state.data = null;
    state.probes = null;
    setGateError('');
    setGateInfo('Signed out cleanly.');
  };
  $('btnSignOut').onclick = doSignOut;
  $('btnDeniedSignOut').onclick = doSignOut;
  if ($('btnDeniedRetry')) {
    $('btnDeniedRetry').onclick = async () => {
      if (!state.user) return;
      $('btnDeniedRetry').disabled = true;
      await loadOverview({ silent: false });
      $('btnDeniedRetry').disabled = false;
    };
  }

  // Toggles bound to draft configs
  const bindToggle = (id, objKey, field) => {
    $(id).onclick = () => {
      if (!state[objKey] || !roleAtLeast('admin')) return;
      state[objKey][field] = !state[objKey][field];
      $(id).classList.toggle('on', Boolean(state[objKey][field]));
    };
  };
  bindToggle('togVast', 'draftAds', 'vastEnabled');
  bindToggle('togWaterfall', 'draftAds', 'waterfallEnabled');
  bindToggle('togRewarded', 'draftAds', 'rewardedEnabled');
  bindToggle('togMaintenance', 'draftPlatform', 'maintenanceMode');
  bindToggle('togRegistration', 'draftPlatform', 'registrationEnabled');
  bindToggle('togPublicStatus', 'draftPlatform', 'publicStatusEnabled');
  bindToggle('togTgAlerts', 'draftPlatform', 'telegramAlertsEnabled');
  bindToggle('togAiAssistant', 'draftPlatform', 'aiAssistantEnabled');
  $('togStreakEnabled').onclick = () => roleAtLeast('admin') && $('togStreakEnabled').classList.toggle('on');
  $('togFreezeEnabled').onclick = () => roleAtLeast('admin') && $('togFreezeEnabled').classList.toggle('on');

  $('saveAdsConfigBtn').onclick = async () => {
    const payload = {
      ...state.draftAds,
      frequencyCapPerHour: Number($('capPerHour').value),
      cooldownMinutes: Number($('cooldownMin').value),
      adFreeRewardMinutes: Number($('adRewardMins').value)
    };
    const res = await apiFetch('/admin/ads-config', { method: 'POST', body: payload });
    if (!res.ok) return toast(res.data.error || 'Failed to save ADsWEB policy.');
    toast('ADsWEB policy saved to Firestore.');
    loadOverview({ silent: true });
  };

  $('saveStreakCfgBtn').onclick = async () => {
    const payload = {
      ...(state.data?.config || {}),
      enabled: $('togStreakEnabled').classList.contains('on'),
      freezeEnabled: $('togFreezeEnabled').classList.contains('on'),
      minSessionSeconds: Number($('stMinSec').value),
      weeklyFreezeLimit: Number($('stFreezeLimit').value),
      maxStackedHours: Number($('stMaxHours').value),
      defaultClaimMode: $('stClaimMode').value
    };
    const res = await apiFetch('/admin/config', { method: 'POST', body: payload });
    if (!res.ok) return toast(res.data.error || 'Failed to save streak policy.');
    toast('Streak policy saved.');
    loadOverview({ silent: true });
  };

  const parseLocalInputMs = (id) => {
    const raw = ($(id) && $(id).value) || '';
    if (!raw) return 0;
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : 0;
  };
  const syncMaintDraftFromInputs = () => {
    if (!state.draftPlatform) return;
    state.draftPlatform.maintenanceStartMs = parseLocalInputMs('maintenanceStart');
    state.draftPlatform.maintenanceUntilMs = parseLocalInputMs('maintenanceUntil');
    updateMaintenancePill(state.draftPlatform);
  };
  $('maintenanceStart').onchange = syncMaintDraftFromInputs;
  $('maintenanceUntil').onchange = syncMaintDraftFromInputs;
  document.querySelectorAll('[data-maint-dur]').forEach((btn) => {
    btn.onclick = () => {
      if (!state.draftPlatform || !roleAtLeast('admin')) return;
      const mins = Number(btn.dataset.maintDur || 0);
      const startMs = parseLocalInputMs('maintenanceStart') || Date.now();
      const untilMs = startMs + mins * 60 * 1000;
      state.draftPlatform.maintenanceMode = true;
      state.draftPlatform.maintenanceStartMs = parseLocalInputMs('maintenanceStart');
      state.draftPlatform.maintenanceUntilMs = untilMs;
      renderPlatformSettings(state.draftPlatform);
      toast(`Timer set for +${mins >= 60 ? `${mins / 60}h` : `${mins}m`}. Click "Save Settings" to apply everywhere.`);
    };
  });
  $('clearMaintTimeBtn').onclick = () => {
    if (!state.draftPlatform || !roleAtLeast('admin')) return;
    state.draftPlatform.maintenanceStartMs = 0;
    state.draftPlatform.maintenanceUntilMs = 0;
    renderPlatformSettings(state.draftPlatform);
    toast('Schedule cleared. Click "Save Settings" to apply.');
  };
  setInterval(() => {
    if (state.draftPlatform && state.page === 'settings') updateMaintenancePill(state.draftPlatform);
  }, 1000);

  $('savePlatformBtn').onclick = async () => {
    const maintenanceStartMs = parseLocalInputMs('maintenanceStart');
    const maintenanceUntilMs = parseLocalInputMs('maintenanceUntil');
    if (maintenanceStartMs > 0 && maintenanceUntilMs > 0 && maintenanceUntilMs <= maintenanceStartMs) {
      return toast('End time must be after start time.');
    }
    const payload = {
      ...state.draftPlatform,
      maintenanceMessage: $('maintenanceMsg').value.trim(),
      maintenanceStartMs,
      maintenanceUntilMs
    };
    const res = await apiFetch('/admin/platform-config', { method: 'POST', body: payload });
    if (!res.ok) return toast(res.data.error || 'Failed to save platform settings.');
    toast('Platform settings saved & applied everywhere.');
    loadOverview({ silent: true });
  };

  $('testTgBtn').onclick = async () => {
    const res = await apiFetch('/admin/test-telegram', { method: 'POST', body: {} });
    toast(res.ok ? 'Test alert delivered to Telegram.' : (res.data.error || res.data.reason || 'Telegram alert failed.'));
  };

  $('syncTgWebhookBtn').onclick = async () => {
    const res = await apiFetch('/admin/setup-telegram-webhook', { method: 'POST', body: {} });
    toast(res.ok ? 'Telegram webhook & commands synced.' : (res.data.error || 'Webhook sync failed.'));
    if (res.ok) runProbes();
  };

  $('bellBtn').onclick = () => {
    const notifs = state.data?.notifications || [];
    const canMod = roleAtLeast('moderator');
    openModal(
      'Admin Notifications',
      notifs.length
        ? notifs.map((n) => `<div class="notice ${n.read ? 'info' : ''}" style="margin-top:0;display:flex;justify-content:space-between;gap:10px;align-items:center">
            <div><b>${esc(n.title || n.type || 'Alert')}</b><div style="font-size:11px;margin-top:2px">${esc(n.message || '')}</div><small style="color:var(--muted)">${esc(fmtTime(n.createdAt))}</small></div>
            ${canMod && !n.read ? `<button type="button" class="btn sm" data-mark-read="${esc(n.id)}">Read</button>` : ''}
          </div>`).join('')
        : '<p style="color:var(--muted);margin:0">No notifications recorded.</p>'
    );
    document.querySelectorAll('[data-mark-read]').forEach((btn) => {
      btn.onclick = async () => {
        const res = await apiFetch('/admin/mark-notification-read', { method: 'POST', body: { notificationId: btn.dataset.markRead } });
        if (res.ok) {
          btn.remove();
          loadOverview({ silent: true });
        }
      };
    });
  };

  // Exports
  $('exportOverviewBtn').onclick = () => state.data && downloadFile('ipstv-overview.json', JSON.stringify({ stats: state.data.stats, probes: state.probes, exportedAt: new Date().toISOString() }, null, 2), 'application/json');
  $('exportAnalyticsJsonBtn').onclick = () => state.data && downloadFile('ipstv-analytics.json', JSON.stringify({ publicMetrics: state.data.publicMetrics, channels: state.data.channels, buckets: state.data.buckets }, null, 2), 'application/json');
  $('exportUsersCsvBtn').onclick = () => {
    if (!state.data) return;
    const rows = [['UID', 'Provider', 'Platform', 'CurrentStreak', 'LongestStreak', 'AdFreeActive', 'LastSeen']];
    for (const u of state.data.users || []) rows.push([u.uid, u.provider, u.platform, u.currentStreak, u.longestStreak, u.adFreeActive, u.lastSeenAt]);
    downloadFile('ipstv-users.csv', rows.map((r) => r.map(safeCsvCell).join(',')).join('\n'), 'text/csv');
  };
  $('exportAnalyticsCsvBtn').onclick = () => {
    if (!state.data) return;
    const rows = [['Channel', 'Group', 'ActiveViewers', 'TotalViews', 'PeakViewers']];
    for (const c of state.data.channels || []) rows.push([c.channelName, c.group, c.activeViewers, c.totalViews, c.peakViewers]);
    downloadFile('ipstv-channels.csv', rows.map((r) => r.map(safeCsvCell).join(',')).join('\n'), 'text/csv');
  };

  // Delegated dynamic table actions
  document.body.addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t || !state.data) return;
    if (t.dataset.userView) {
      const u = (state.data.users || []).find((x) => x.uid === t.dataset.userView);
      if (u) openModal('User Details', `<div class="uid-chip">${esc(u.uid)}</div><p style="font-size:12px;margin:0">Provider: <b>${esc(u.provider)}</b> · Platform: <b>${esc(u.platform || '—')}</b><br>Streak: <b>${u.currentStreak}d</b> (Best: ${u.longestStreak}d · Active Days: ${u.totalActiveDays})<br>Freezes: <b>${u.freezeAvailable}</b> · Claim Mode: <b>${esc(u.preferredClaimMode)}</b><br>Ad-Free: <b>${u.adFreeActive ? fmtTime(u.adFreeExpiresAtMs) : 'Inactive'}</b></p>`);
    } else if (t.dataset.userGrant) {
      openGrantModal(t.dataset.userGrant);
    } else if (t.dataset.provInspect !== undefined) {
      const p = state.draftAds?.providers?.[Number(t.dataset.provInspect)];
      if (p) openVastInspector(p.url);
    } else if (t.dataset.provEdit !== undefined) {
      openProviderModal(Number(t.dataset.provEdit));
    } else if (t.dataset.provDel !== undefined) {
      state.draftAds.providers.splice(Number(t.dataset.provDel), 1);
      renderAdsSection(state.data, state.draftAds, roleAtLeast('admin'));
      toast('Provider removed locally. Save Ad Policy to persist.');
    } else if (t.dataset.revokeId) {
      const { revokeUid, revokeId, revokeMins } = t.dataset;
      openModal(
        'Revoke Reward',
        `<form id="revForm" style="display:flex;flex-direction:column;gap:10px">
          <div class="notice">Revoking <b>${esc(revokeMins)} min</b> from <span class="mono">${esc(revokeUid)}</span>.</div>
          <div class="field"><label for="rReason">Reason (required)</label><input id="rReason" minlength="3" required placeholder="Duplicate / erroneous claim"></div>
          <div class="modal-actions"><button type="button" class="btn" id="mCancel">Cancel</button><button type="submit" class="btn danger">Confirm Revoke</button></div>
        </form>`
      );
      $('mCancel').onclick = closeModal;
      $('revForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const res = await apiFetch('/admin/revoke-reward', { method: 'POST', body: { targetUid: revokeUid, rewardId: revokeId, reason: $('rReason').value.trim() } });
        if (!res.ok) return toast(res.data.error || 'Revoke failed.');
        closeModal();
        toast('Reward revoked.');
        loadOverview({ silent: true });
      };
    } else if (t.dataset.admEdit) {
      const a = (state.data.admins || []).find((x) => x.uid === t.dataset.admEdit);
      if (a) openAdminModal(a);
    } else if (t.dataset.admDel) {
      const uid = t.dataset.admDel;
      openModal(
        'Remove Admin Role',
        `<p style="margin:0;font-size:12.5px">Remove staff access for <span class="mono">${esc(uid)}</span>?</p>
        <div class="modal-actions"><button type="button" class="btn" id="mCancel">Cancel</button><button type="button" class="btn danger" id="mConfirm">Remove</button></div>`
      );
      $('mCancel').onclick = closeModal;
      $('mConfirm').onclick = async () => {
        const res = await apiFetch('/admin/admins/remove', { method: 'POST', body: { targetUid: uid } });
        if (!res.ok) return toast(res.data.error || 'Remove failed.');
        closeModal();
        toast('Admin removed.');
        loadOverview({ silent: true });
      };
    }
  });
}

function mountTelegramWidgetFallback(botUsername) {
  const slot = $('tgWidgetSlot');
  if (!slot || !botUsername) return;
  slot.innerHTML = '';
  window.onIpstvTelegramAuth = async (tgUser) => {
    if (!state.auth) return setGateError('Auth is still initializing. Please try again.');
    setGateError('');
    setGateInfo('Verifying Telegram identity…');
    try {
      const res = await fetch(`${state.apiUrl}/auth/telegram`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'widget', data: tgUser })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.customToken) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      await signInWithCustomToken(state.auth, data.customToken);
    } catch (e) {
      setGateError(e.message || 'Telegram Widget sign-in failed.');
    }
  };
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://telegram.org/js/telegram-widget.js?22';
  s.setAttribute('data-telegram-login', botUsername);
  s.setAttribute('data-size', 'large');
  s.setAttribute('data-radius', '10');
  s.setAttribute('data-onauth', 'onIpstvTelegramAuth(user)');
  s.setAttribute('data-request-access', 'write');
  slot.appendChild(s);
}

async function initTelegramOidc() {
  const btn = $('btnTgOidc');
  const hint = $('tgGateHint');
  try {
    const res = await fetch(`${state.apiUrl}/auth/telegram/config`, { cache: 'no-store' });
    const cfg = await res.json().catch(() => ({}));
    if (!cfg.oidcEnabled || !cfg.oidcClientId || !cfg.oidcAuthEndpoint) {
      btn.disabled = true;
      if (cfg.enabled && cfg.botUsername) {
        btn.classList.add('hidden');
        mountTelegramWidgetFallback(cfg.botUsername);
        hint.textContent = 'Signed via official Telegram Login Widget · admins/ role required.';
      } else {
        hint.textContent = 'Telegram OIDC is not configured on ipxtv Worker yet.';
      }
      return;
    }
    btn.disabled = false;
    btn.onclick = async () => {
      setGateError('');
      btn.disabled = true;
      try {
        const verifier = randomStr(48);
        const challenge = await sha256B64u(verifier);
        const st = randomStr(24);
        const redirectUri = `${location.origin}/`;
        sessionStorage.setItem(TG_STATE_KEY, st);
        sessionStorage.setItem(TG_VERIFIER_KEY, verifier);
        sessionStorage.setItem(TG_REDIRECT_KEY, redirectUri);
        const u = new URL(cfg.oidcAuthEndpoint);
        u.searchParams.set('client_id', String(cfg.oidcClientId));
        u.searchParams.set('redirect_uri', redirectUri);
        u.searchParams.set('response_type', 'code');
        u.searchParams.set('scope', 'openid profile');
        u.searchParams.set('state', st);
        u.searchParams.set('code_challenge', challenge);
        u.searchParams.set('code_challenge_method', 'S256');
        location.assign(u.toString());
      } catch (err) {
        clearOidcSession();
        btn.disabled = false;
        setGateError(err.message || 'Could not start Telegram OIDC flow.');
      }
    };
  } catch (_) {
    btn.disabled = true;
    hint.textContent = 'Unable to reach ipxtv.xup.workers.dev for Telegram OIDC config.';
  }
}

async function handleOidcCallbackIfPresent() {
  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  const st = params.get('state');
  const err = params.get('error');
  if (!code && !err) return;
  switchGateTab('telegram');
  const savedState = sessionStorage.getItem(TG_STATE_KEY);
  const verifier = sessionStorage.getItem(TG_VERIFIER_KEY);
  const redirectUri = sessionStorage.getItem(TG_REDIRECT_KEY) || `${location.origin}/`;
  clearOidcSession();
  history.replaceState({}, document.title, location.pathname);
  if (err) return setGateError(params.get('error_description') || 'Telegram login cancelled.');
  if (!savedState || savedState !== st || !verifier) return setGateError('Invalid OAuth PKCE state. Please try again.');
  if (!state.auth) return setGateError('Firebase Auth unavailable for Telegram custom token sign-in.');
  setGateInfo('Verifying Telegram OIDC identity…');
  try {
    const res = await fetch(`${state.apiUrl}/auth/telegram`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'oidc', code, codeVerifier: verifier, redirectUri })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok || !data.customToken) throw new Error(data.error || `HTTP ${res.status}`);
    await signInWithCustomToken(state.auth, data.customToken);
  } catch (e) {
    setGateError(e.message || 'Telegram sign-in failed.');
  }
}

async function bootstrap() {
  bindEvents();
  initStatusLogs({ toast });
  initVault({
    apiFetch,
    getToken: (force = false) => state.user.getIdToken(force),
    getApiUrl: () => state.apiUrl,
    toast,
    openModal,
    closeModal,
    roleAtLeast
  });
  initSupport({
    apiFetch,
    toast,
    roleAtLeast
  });
  initRoadmap({
    apiFetch,
    toast,
    openModal,
    closeModal
  });
  initPlaylists({
    apiFetch,
    toast,
    openModal,
    closeModal,
    roleAtLeast
  });
  initReferrals({
    apiFetch,
    toast,
    openModal,
    closeModal,
    roleAtLeast
  });

  // Immediate guards before async config resolves so early clicks never fail silently
  $('btnGoogleSignIn').onclick = () => setGateInfo('Connecting to authentication service, please wait a second…');
  $('emailLoginForm').onsubmit = (e) => {
    e.preventDefault();
    setGateInfo('Connecting to authentication service, please wait a second…');
  };

  let cfg = null;
  try {
    cfg = await loadFirebaseConfig();
  } catch (_) {
    cfg = null;
  }
  if (!cfg) {
    setGateError('Firebase web config unavailable. Ensure FIREBASE_WEB_API_KEY is configured on ipstv/ipxtv Workers.');
    initTelegramOidc().catch(() => {});
    return;
  }

  state.apiUrl = cfg.streakApiUrl || DEFAULT_API_URL;
  const app = getApps().length ? getApp() : initializeApp(cfg);
  state.auth = getAuth(app);
  await setPersistence(state.auth, browserLocalPersistence).catch(() => {});

  // Handle OIDC return immediately once state.auth exists
  handleOidcCallbackIfPresent().catch(() => {});

  // Surface any pending Google redirect result before/alongside auth listener
  getRedirectResult(state.auth).catch((e) => {
    if (e && e.code !== 'auth/no-current-user') {
      setGateError(formatAuthError(e, 'Google redirect sign-in failed.'));
    }
  });

  const googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  $('btnGoogleSignIn').onclick = async () => {
    setGateError('');
    setGateInfo('Opening Google Sign-In…');
    $('btnGoogleSignIn').disabled = true;
    try {
      await signInWithPopup(state.auth, googleProvider);
      setGateInfo('');
    } catch (e) {
      setGateInfo('');
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        setGateInfo(formatAuthError(e));
        await signInWithRedirect(state.auth, googleProvider).catch((re) => setGateError(formatAuthError(re)));
      } else {
        setGateError(formatAuthError(e, 'Google sign-in failed.'));
      }
    } finally {
      $('btnGoogleSignIn').disabled = false;
    }
  };

  $('emailLoginForm').onsubmit = async (e) => {
    e.preventDefault();
    setGateError('');
    $('btnEmailSignIn').disabled = true;
    try {
      await signInWithEmailAndPassword(state.auth, $('adminEmailInput').value.trim(), $('adminPassInput').value);
    } catch (err) {
      setGateError(formatAuthError(err, 'Email sign-in failed.'));
    } finally {
      $('btnEmailSignIn').disabled = false;
    }
  };

  $('btnForgotPass').onclick = async () => {
    const email = $('adminEmailInput').value.trim();
    if (!email) return setGateError('Enter your email address first.');
    try {
      await sendPasswordResetEmail(state.auth, email);
      setGateInfo('Password reset email sent.');
    } catch (err) {
      setGateError(formatAuthError(err, 'Could not send reset email.'));
    }
  };

  onAuthStateChanged(state.auth, async (user) => {
    state.user = user;
    if (!user) {
      $('adminApp').classList.add('hidden');
      $('authGate').classList.remove('hidden');
      $('gateLoginControls').classList.remove('hidden');
      $('gateDeniedBox').classList.add('hidden');
      return;
    }
    const ok = await loadOverview({ silent: true });
    if (ok) runProbes();
  });

  await initTelegramOidc();
}

bootstrap();
