/* ADMxTV / Livefy IPTV — Daily Watch Streak & Ad-Free Entitlement Client (Zero Mock Data) */
(function () {
  'use strict';

  const FIRESTORE_DATABASE_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
  const DEFAULT_API_BASE = 'https://ipxtv.xup.workers.dev';
  const FIREBASE_BASE_CONFIG = {
    authDomain: 'livefyiptv.firebaseapp.com',
    projectId: 'gen-lang-client-0569752142',
    storageBucket: 'gen-lang-client-0569752142.firebasestorage.app',
    messagingSenderId: '393236362373',
    appId: '1:393236362373:web:bd930b5b9c1ff63bf725ec',
  };
  const ADMIN_EMAIL = 'hotgirlbybbc@gmail.com';
  const STORAGE_LOCAL_KEY = 'admxtv_streak_guest_timer_v1';
  const STORAGE_AD_UNLOCK_KEY = 'admxtv_adsweb_unlock_exp_ms_v1';

  const DEFAULT_CONFIG = {
    enabled: true,
    minSessionSeconds: 300,
    timezonePolicy: 'UTC',
    freezeEnabled: true,
    weeklyFreezeLimit: 1,
    defaultClaimMode: 'manual',
    maxStackedHours: 0,
    milestones: [
      { day: 1, bonusMinutes: 15, label: '15 Min Ad-Free', enabled: true },
      { day: 3, bonusMinutes: 60, label: '1 Hour Ad-Free', enabled: true },
      { day: 7, bonusMinutes: 360, label: '6 Hours Ad-Free', enabled: true },
      { day: 14, bonusMinutes: 720, label: '12 Hours Ad-Free', enabled: true },
      { day: 30, bonusMinutes: 1440, label: '24 Hours Ad-Free', enabled: true },
      { day: 60, bonusMinutes: 2880, label: '48 Hours Ad-Free', enabled: true },
      { day: 100, bonusMinutes: 4320, label: '72 Hours Ad-Free', enabled: true }
    ]
  };

  function isValidFirebaseApiKey(key) {
    return /^AIza[0-9A-Za-z_-]{20,}$/.test(String(key || '').trim());
  }

  function getRootPrefix() {
    const meta = document.querySelector('meta[name="admxtv-depth"]');
    const depth = meta ? parseInt(meta.getAttribute('content') || '0', 10) : 0;
    return depth > 0 ? '../'.repeat(depth) : '';
  }

  function getSafeReturnPath() {
    if (typeof location === 'undefined') return '/';
    const rawPath = location.pathname || '/';
    let normalized = rawPath;
    if (/\/(WEB|ADsWEB|TG|APPs|RoadMap|Status|AB)$/i.test(rawPath)) {
      normalized = `${rawPath}/`;
    }
    const candidate = `${normalized}${location.search || ''}`;
    return candidate.startsWith('/') && !candidate.startsWith('//') ? candidate : '/';
  }

  function getAuthSignInHref() {
    return `${getRootPrefix()}auth.html?next=${encodeURIComponent(getSafeReturnPath())}`;
  }

  function detectPlatform() {
    const ua = navigator.userAgent || '';
    if (/Electron/i.test(ua)) {
      if (/Win/i.test(ua)) return 'windows';
      if (/Mac/i.test(ua)) return 'macos';
      return 'linux';
    }
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'web';
  }

  function toUtcDateKey(ms = Date.now()) {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }

  function formatDurationShort(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
    return `${m}:${String(sec).padStart(2, '0')}`;
  }

  function formatMinutesHuman(minutes) {
    const m = Math.max(0, Number(minutes) || 0);
    if (m >= 60 && m % 60 === 0) return `${m / 60}h`;
    if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
    return `${m}m`;
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const state = {
    initialized: false,
    apiBase: DEFAULT_API_BASE,
    fbReady: false,
    authResolved: false,
    fbApp: null,
    fbAuth: null,
    fbDb: null,
    authMod: null,
    fsMod: null,
    user: null,
    isAdmin: false,
    config: DEFAULT_CONFIG,
    streak: null,
    historyMap: new Map(),
    rewards: [],
    entitlement: null,
    notifications: [],
    adswebUnlockExpMs: 0,
    serverOffsetMs: 0,
    localActiveSec: 0,
    guestPromptShownToday: false,
    guestPromptDismissed: false,
    serverSessionId: '',
    serverBackendState: 'idle', // idle | ready | unavailable | error | offline
    serverStatusMessage: '',
    checkingIn: false,
    unsubs: [],
    timerInterval: null,
    heartbeatInterval: null,
    tickInterval: null
  };

  function getServerNowMs() {
    return Date.now() + state.serverOffsetMs;
  }

  function loadGuestTimer() {
    try {
      const today = toUtcDateKey(getServerNowMs());
      const raw = localStorage.getItem(STORAGE_LOCAL_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.utcDate === today) {
        state.localActiveSec = Math.max(0, Number(parsed.seconds) || 0);
        state.guestPromptDismissed = Boolean(parsed.dismissed);
      }
      const adExp = Number(localStorage.getItem(STORAGE_AD_UNLOCK_KEY) || 0);
      if (Number.isFinite(adExp)) state.adswebUnlockExpMs = adExp;
    } catch (_) {}
  }

  function saveGuestTimer() {
    try {
      localStorage.setItem(STORAGE_LOCAL_KEY, JSON.stringify({
        utcDate: toUtcDateKey(getServerNowMs()),
        seconds: state.localActiveSec,
        dismissed: state.guestPromptDismissed
      }));
    } catch (_) {}
  }

  function getEffectiveAdFreeExpiresAtMs() {
    const serverExp = state.entitlement && Number(state.entitlement.expiresAtMs || 0);
    const localAdExp = Number(state.adswebUnlockExpMs || 0);
    return Math.max(serverExp || 0, localAdExp || 0);
  }

  function isAdFreeActive() {
    return getEffectiveAdFreeExpiresAtMs() > getServerNowMs();
  }

  function notifyAdFreeListeners() {
    const expiresAtMs = getEffectiveAdFreeExpiresAtMs();
    const active = expiresAtMs > getServerNowMs();
    window.dispatchEvent(new CustomEvent('admxtv:adfree-change', {
      detail: {
        active,
        expiresAtMs,
        remainingMs: Math.max(0, expiresAtMs - getServerNowMs()),
        source: active
          ? ((state.entitlement && state.entitlement.expiresAtMs >= state.adswebUnlockExpMs) ? 'watch_streak' : 'adsweb')
          : 'none'
      }
    }));
  }

  async function loadFirebaseConfig() {
    const injected = typeof window !== 'undefined' ? window.__ADMXTV_FIREBASE_CONFIG__ : null;
    if (injected && isValidFirebaseApiKey(injected.apiKey)) {
      if (typeof injected.streakApiUrl === 'string' && injected.streakApiUrl.startsWith('https://')) {
        state.apiBase = injected.streakApiUrl.replace(/\/+$/, '');
      }
      return {
        ...FIREBASE_BASE_CONFIG,
        ...injected,
        apiKey: String(injected.apiKey).trim(),
        authDomain: 'livefyiptv.firebaseapp.com',
      };
    }

    const host = typeof location !== 'undefined' ? (location.hostname || '').toLowerCase() : '';
    const candidates = [
      `${getRootPrefix()}firebase-config.json`,
      `${DEFAULT_API_BASE}/web-config`,
    ];
    if (host.endsWith('.web.app') || host.endsWith('.firebaseapp.com')) {
      candidates.unshift('/__/firebase/init.json');
    } else {
      if (host !== 'admshub.github.io') {
        candidates.push('https://admshub.github.io/IPTV/firebase-config.json');
      }
      candidates.push('https://livefyiptv.web.app/__/firebase/init.json');
    }

    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        const cfg = await res.json();
        const rawKey = cfg && typeof cfg.apiKey === 'string' ? cfg.apiKey.trim() : '';
        if (typeof cfg?.streakApiUrl === 'string' && cfg.streakApiUrl.startsWith('https://')) {
          state.apiBase = cfg.streakApiUrl.replace(/\/+$/, '');
        }
        if (isValidFirebaseApiKey(rawKey)) {
          return {
            ...FIREBASE_BASE_CONFIG,
            ...cfg,
            apiKey: rawKey,
            authDomain: 'livefyiptv.firebaseapp.com',
          };
        }
      } catch (_) {}
    }
    return null;
  }

  function getActiveFirebaseUserFallback() {
    if (state.fbAuth && state.fbAuth.currentUser) return state.fbAuth.currentUser;
    if (typeof window !== 'undefined' && window.__ADMXTV_FB_USER__) return window.__ADMXTV_FB_USER__;
    return null;
  }

  async function applyAuthUser(user) {
    const nextUser = user || null;
    const prevUid = state.user ? state.user.uid : '';
    const nextUid = nextUser ? nextUser.uid : '';
    state.authResolved = true;

    if (prevUid === nextUid && Boolean(state.user) === Boolean(nextUser)) {
      if (nextUser) state.user = nextUser;
      renderAll();
      return;
    }

    clearUserListeners();
    state.user = nextUser;
    state.isAdmin = false;
    state.streak = null;
    state.historyMap = new Map();
    state.rewards = [];
    state.entitlement = null;
    state.notifications = [];
    state.serverSessionId = '';
    if (nextUser) {
      state.serverStatusMessage = '';
    }

    if (nextUser) {
      await checkAdminStatus(nextUser);
      attachUserListeners(nextUser.uid);
      if (navigator.onLine) {
        startServerSession();
      }
    } else {
      state.serverBackendState = navigator.onLine ? 'idle' : 'offline';
    }
    notifyAdFreeListeners();
    renderAll();
  }

  function syncAuthFromHost() {
    const existing = getActiveFirebaseUserFallback();
    if (existing && (!state.user || state.user.uid !== existing.uid)) {
      applyAuthUser(existing);
      return true;
    }
    return Boolean(state.user);
  }

  function handleStreakSignInClick(ev) {
    if (syncAuthFromHost()) {
      if (ev) ev.preventDefault();
      return;
    }
    if (typeof window !== 'undefined' && window.AndroidADMxTV && typeof window.AndroidADMxTV.requestGoogleSignIn === 'function') {
      if (ev) ev.preventDefault();
      try {
        window.AndroidADMxTV.requestGoogleSignIn();
      } catch (_) {}
      return;
    }
    if (ev && ev.currentTarget && ev.currentTarget.tagName === 'A') {
      ev.currentTarget.setAttribute('href', getAuthSignInHref());
    }
  }

  async function initFirebase() {
    const cfg = await loadFirebaseConfig();
    if (!cfg) {
      state.authResolved = true;
      state.serverBackendState = 'offline';
      state.serverStatusMessage = 'Firebase config not loaded yet. Configure firebase-config.json to sync streaks.';
      renderAll();
      return false;
    }
    try {
      const [appMod, authMod, fsMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js')
      ]);
      const app = (() => {
        if (appMod.getApps().length > 0) return appMod.getApp();
        try {
          return appMod.initializeApp(cfg);
        } catch (_) {
          return appMod.getApp();
        }
      })();
      const auth = authMod.getAuth(app);
      if (typeof authMod.useDeviceLanguage === 'function') {
        authMod.useDeviceLanguage(auth);
      }
      if (typeof authMod.setPersistence === 'function' && authMod.browserLocalPersistence) {
        await authMod.setPersistence(auth, authMod.browserLocalPersistence).catch(() => {});
      }
      const db = fsMod.getFirestore(app, FIRESTORE_DATABASE_ID);
      state.fbApp = app;
      state.fbAuth = auth;
      state.fbDb = db;
      state.authMod = authMod;
      state.fsMod = fsMod;
      state.fbReady = true;

      // Load public remote config
      try {
        const cfgSnap = await fsMod.getDoc(fsMod.doc(db, 'systemConfig', 'streakRewards'));
        if (cfgSnap.exists()) {
          state.config = { ...DEFAULT_CONFIG, ...cfgSnap.data() };
        }
      } catch (_) {}

      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady().catch(() => {});
      }
      if (auth.currentUser || (typeof window !== 'undefined' && window.__ADMXTV_FB_USER__)) {
        await applyAuthUser(auth.currentUser || window.__ADMXTV_FB_USER__);
      }

      authMod.onAuthStateChanged(auth, async (user) => {
        const resolved = user || (typeof window !== 'undefined' ? window.__ADMXTV_FB_USER__ : null);
        await applyAuthUser(resolved);
      });
      return true;
    } catch (err) {
      state.authResolved = true;
      state.serverBackendState = 'error';
      state.serverStatusMessage = err && err.message ? err.message : 'Unable to initialize Firebase.';
      renderAll();
      return false;
    }
  }

  async function checkAdminStatus(user) {
    if (!user) return false;
    if (user.email === ADMIN_EMAIL && user.emailVerified === true) {
      state.isAdmin = true;
      return true;
    }
    try {
      const snap = await state.fsMod.getDoc(state.fsMod.doc(state.fbDb, 'admins', user.uid));
      state.isAdmin = snap.exists();
      return state.isAdmin;
    } catch (_) {
      state.isAdmin = false;
      return false;
    }
  }

  function clearUserListeners() {
    while (state.unsubs.length > 0) {
      const fn = state.unsubs.pop();
      try { fn(); } catch (_) {}
    }
  }

  function attachUserListeners(uid) {
    if (!state.fbDb || !state.fsMod) return;
    const { doc, collection, query, orderBy, limit, onSnapshot } = state.fsMod;
    const db = state.fbDb;

    state.unsubs.push(onSnapshot(
      doc(db, 'users', uid, 'engagement', 'streak'),
      (snap) => {
        state.streak = snap.exists() ? snap.data() : null;
        renderAll();
      },
      () => {}
    ));

    state.unsubs.push(onSnapshot(
      doc(db, 'users', uid, 'entitlements', 'adFree'),
      (snap) => {
        state.entitlement = snap.exists() ? snap.data() : null;
        notifyAdFreeListeners();
        renderAll();
      },
      () => {}
    ));

    state.unsubs.push(onSnapshot(
      query(collection(db, 'users', uid, 'streakHistory'), orderBy('date', 'desc'), limit(35)),
      (snap) => {
        const next = new Map();
        snap.forEach((d) => next.set(d.id, d.data()));
        state.historyMap = next;
        renderAll();
      },
      () => {}
    ));

    state.unsubs.push(onSnapshot(
      query(collection(db, 'users', uid, 'rewardHistory'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        state.rewards = list;
        renderAll();
      },
      () => {}
    ));

    state.unsubs.push(onSnapshot(
      query(collection(db, 'users', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(20)),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        state.notifications = list;
        renderAll();
      },
      () => {}
    ));
  }

  async function apiCall(path, method = 'GET', body = null) {
    if (!navigator.onLine) {
      return { ok: false, offline: true, error: 'Offline — server validation required.' };
    }
    const headers = { 'Content-Type': 'application/json' };
    if (state.user) {
      try {
        const token = await state.user.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      } catch (_) {
        return { ok: false, error: 'Unable to refresh auth token.' };
      }
    }
    try {
      const res = await fetch(`${state.apiBase}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      });
      const json = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
      if (json && typeof json.serverTimeMs === 'number') {
        state.serverOffsetMs = json.serverTimeMs - Date.now();
      }
      return json;
    } catch (_) {
      return {
        ok: false,
        unavailable: true,
        error: 'Watch Streak API (ipxtv.xup.workers.dev) is not reachable yet. Run the Cloudflare Multi-Domain Deploy workflow to activate verified check-ins.'
      };
    }
  }

  async function startServerSession() {
    if (!state.user || state.serverSessionId || !navigator.onLine) return;
    const res = await apiCall('/session/start', 'POST', { platform: detectPlatform() });
    if (res && res.ok && res.sessionId) {
      state.serverSessionId = res.sessionId;
      state.serverBackendState = 'ready';
      state.serverStatusMessage = '';
    } else if (res && res.unavailable) {
      state.serverBackendState = 'unavailable';
      state.serverStatusMessage = res.error;
    } else if (res && res.code === 'SYSTEM_DISABLED') {
      state.serverBackendState = 'error';
      state.serverStatusMessage = 'Daily Watch Streak system is currently paused by Admin.';
    }
    renderAll();
  }

  async function sendHeartbeat() {
    if (!state.user || !state.serverSessionId || document.hidden || !navigator.onLine) return;
    const alreadyCheckedIn = state.streak && state.streak.lastCheckInDate === toUtcDateKey(getServerNowMs());
    if (alreadyCheckedIn) return;
    const res = await apiCall('/session/heartbeat', 'POST', { sessionId: state.serverSessionId });
    if (res && res.ok) {
      state.localActiveSec = Math.max(state.localActiveSec, Number(res.accumulatedSeconds || 0));
      state.serverBackendState = 'ready';
      if (res.readyToCheckIn && state.streak && state.streak.preferredClaimMode === 'auto') {
        performCheckIn();
      }
      renderAll();
    }
  }

  async function performCheckIn() {
    if (!state.user) {
      openGuestPrompt(true);
      return;
    }
    if (state.checkingIn) return;
    if (!state.serverSessionId) {
      await startServerSession();
    }
    if (!state.serverSessionId) {
      state.serverStatusMessage = state.serverStatusMessage || 'Backend check-in endpoint is unavailable. Deploy Cloud Functions to verify check-ins.';
      renderAll();
      return;
    }
    state.checkingIn = true;
    renderAll();
    const res = await apiCall('/check-in', 'POST', { sessionId: state.serverSessionId });
    state.checkingIn = false;
    if (res && res.ok) {
      state.serverSessionId = '';
      state.serverStatusMessage = res.outcome === 'freeze_saved'
        ? 'Weekly Streak Freeze protected your streak!'
        : `Day ${res.streak.currentStreak} verified for ${res.todayUtc} UTC!`;
      notifyAdFreeListeners();
    } else {
      state.serverStatusMessage = (res && res.error) || 'Check-in could not be verified.';
    }
    renderAll();
  }

  async function claimPendingReward(rewardId) {
    if (!state.user) {
      openGuestPrompt(true);
      return;
    }
    const res = await apiCall('/claim-reward', 'POST', { rewardId });
    if (res && res.ok) {
      state.serverStatusMessage = `Claimed +${res.bonusMinutes}m Ad-Free Pass!`;
      notifyAdFreeListeners();
    } else {
      state.serverStatusMessage = (res && res.error) || 'Failed to claim reward.';
    }
    renderAll();
  }

  async function setClaimMode(mode) {
    if (!state.user || (mode !== 'auto' && mode !== 'manual')) return;
    const res = await apiCall('/claim-mode', 'POST', { mode });
    if ((!res || !res.ok) && state.streak && state.fbDb && state.fsMod) {
      try {
        await state.fsMod.updateDoc(
          state.fsMod.doc(state.fbDb, 'users', state.user.uid, 'engagement', 'streak'),
          { preferredClaimMode: mode, updatedAt: state.fsMod.serverTimestamp() }
        );
      } catch (_) {}
    }
    renderAll();
  }

  async function markNotificationRead(notifId) {
    if (!state.user || !state.fbDb || !state.fsMod) return;
    try {
      await state.fsMod.updateDoc(
        state.fsMod.doc(state.fbDb, 'users', state.user.uid, 'notifications', notifId),
        { read: true }
      );
    } catch (_) {}
  }

  function startForegroundTracker() {
    if (state.timerInterval) return;
    state.timerInterval = setInterval(() => {
      if (document.hidden) return;
      const reqSec = Number(state.config.minSessionSeconds || 300);
      const alreadyChecked = state.streak && state.streak.lastCheckInDate === toUtcDateKey(getServerNowMs());
      if (alreadyChecked) return;

      if (state.localActiveSec < reqSec) {
        state.localActiveSec += 1;
        if (!state.user) saveGuestTimer();
      }
      if (!state.user && state.localActiveSec >= reqSec && !state.guestPromptDismissed && !state.guestPromptShownToday) {
        state.guestPromptShownToday = true;
        openGuestPrompt(false);
      }
      updateCompactCounters();
    }, 1000);

    state.heartbeatInterval = setInterval(() => {
      sendHeartbeat();
    }, 30000);

    state.tickInterval = setInterval(() => {
      updateCompactCounters();
      notifyAdFreeListeners();
    }, 1000);
  }

  function updateCompactCounters() {
    const fabSub = document.getElementById('stkFabSub');
    const fab = document.getElementById('stkFab');
    const passCd = document.getElementById('stkPassCountdown');
    const reqSec = Number(state.config.minSessionSeconds || 300);
    const activePass = isAdFreeActive();

    if (fab) fab.classList.toggle('adfree-active', activePass);
    if (fabSub) {
      if (activePass) {
        fabSub.textContent = formatDurationShort((getEffectiveAdFreeExpiresAtMs() - getServerNowMs()) / 1000);
      } else if (state.streak && state.streak.lastCheckInDate === toUtcDateKey(getServerNowMs())) {
        fabSub.textContent = 'DONE';
      } else {
        fabSub.textContent = formatDurationShort(Math.max(0, reqSec - state.localActiveSec));
      }
    }
    if (passCd) {
      passCd.textContent = activePass
        ? formatDurationShort((getEffectiveAdFreeExpiresAtMs() - getServerNowMs()) / 1000)
        : 'INACTIVE';
    }
    const utcCd = document.getElementById('stkUtcResetCd');
    if (utcCd) {
      const now = new Date(getServerNowMs());
      const nextMid = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
      utcCd.textContent = formatDurationShort((nextMid - now.getTime()) / 1000);
    }
    const progFill = document.getElementById('stkSessionFill');
    const progLabel = document.getElementById('stkSessionLabel');
    if (progFill && progLabel) {
      const pct = Math.min(100, Math.round((state.localActiveSec / Math.max(1, reqSec)) * 100));
      progFill.style.width = `${pct}%`;
      progLabel.textContent = `${formatDurationShort(state.localActiveSec)} / ${formatDurationShort(reqSec)} active`;
    }
  }

  function injectStylesAndDom() {
    if (!document.querySelector('link[data-streak-ui]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `${getRootPrefix()}streak-ui.css?v=1.0.0`;
      link.setAttribute('data-streak-ui', '1');
      document.head.appendChild(link);
    }

    if (!document.getElementById('stkFab')) {
      const fab = document.createElement('button');
      fab.id = 'stkFab';
      fab.type = 'button';
      fab.className = 'stk-fab';
      fab.setAttribute('aria-label', 'Open Daily Watch Streak and Ad-Free Pass');
      fab.innerHTML = `
        <span class="stk-fab-flame"><i class="fas fa-fire"></i></span>
        <span class="stk-fab-num" id="stkFabNum">0</span>
        <span class="stk-fab-sub" id="stkFabSub">5:00</span>
        <span class="stk-fab-badge" id="stkFabBadge"></span>
      `;
      fab.addEventListener('click', openStreakModal);
      document.body.appendChild(fab);
    }

    if (!document.getElementById('stkModalBackdrop')) {
      const bd = document.createElement('div');
      bd.id = 'stkModalBackdrop';
      bd.className = 'stk-backdrop';
      bd.setAttribute('role', 'dialog');
      bd.setAttribute('aria-modal', 'true');
      bd.innerHTML = `
        <div class="stk-modal">
          <div class="stk-header">
            <div>
              <h2 class="stk-title">🔥 DAILY WATCH STREAK</h2>
              <div class="stk-subtitle">UTC Verified &bull; 5-Min Active Session &bull; Stacked Ad-Free Pass</div>
            </div>
            <button type="button" class="stk-close-btn" id="stkModalClose" aria-label="Close Streak Dashboard">&times;</button>
          </div>
          <div class="stk-body" id="stkModalBody"></div>
        </div>
      `;
      bd.addEventListener('click', (e) => { if (e.target === bd) closeStreakModal(); });
      document.body.appendChild(bd);
      document.getElementById('stkModalClose').addEventListener('click', closeStreakModal);
    }

    if (!document.getElementById('stkGuestBackdrop')) {
      const gbd = document.createElement('div');
      gbd.id = 'stkGuestBackdrop';
      gbd.className = 'stk-backdrop';
      gbd.setAttribute('role', 'dialog');
      gbd.setAttribute('aria-modal', 'true');
      gbd.innerHTML = `
        <div class="stk-modal stk-modal-sm">
          <div class="stk-header">
            <div>
              <h2 class="stk-title">CLAIM YOUR STREAK</h2>
              <div class="stk-subtitle">5-Minute Active Watch Completed</div>
            </div>
            <button type="button" class="stk-close-btn" id="stkGuestClose" aria-label="Dismiss">&times;</button>
          </div>
          <div class="stk-body">
            <div style="text-align:center;font-size:13.5px;color:#cbd5e1;line-height:1.55;">
              You completed <strong>5 minutes</strong> of active viewing today! Sign in or create a free account to verify your streak, unlock Ad-Free milestone rewards, and sync across Web, Android, Desktop &amp; iOS.
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <a class="stk-btn stk-btn-amber" id="stkGuestSignInBtn" href="${escHtml(getAuthSignInHref())}">Sign In / Create Account</a>
              <button type="button" class="stk-btn stk-btn-ghost" id="stkGuestLater">Maybe Later (Keep Watching)</button>
            </div>
          </div>
        </div>
      `;
      const dismiss = () => {
        state.guestPromptDismissed = true;
        saveGuestTimer();
        gbd.classList.remove('open');
      };
      gbd.addEventListener('click', (e) => { if (e.target === gbd) dismiss(); });
      document.body.appendChild(gbd);
      document.getElementById('stkGuestSignInBtn').addEventListener('click', handleStreakSignInClick);
      document.getElementById('stkGuestClose').addEventListener('click', dismiss);
      document.getElementById('stkGuestLater').addEventListener('click', dismiss);
    }
  }

  function openStreakModal() {
    syncAuthFromHost();
    renderModal();
    document.getElementById('stkModalBackdrop').classList.add('open');
  }

  function closeStreakModal() {
    document.getElementById('stkModalBackdrop').classList.remove('open');
  }

  function openGuestPrompt(force) {
    if (syncAuthFromHost()) return;
    if (!force && state.guestPromptDismissed) return;
    const guestBtn = document.getElementById('stkGuestSignInBtn');
    if (guestBtn) guestBtn.setAttribute('href', getAuthSignInHref());
    document.getElementById('stkGuestBackdrop').classList.add('open');
  }

  function render7DayStrip(todayUtc) {
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const base = new Date(`${todayUtc}T00:00:00Z`).getTime();
    let html = '';
    for (let i = -6; i <= 0; i++) {
      const d = new Date(base + i * 86400000);
      const key = toUtcDateKey(d.getTime());
      const entry = state.historyMap.get(key);
      const cls = entry ? entry.status : '';
      const isToday = i === 0 ? 'today' : '';
      const icon = entry
        ? (entry.status === 'verified' ? '✓' : entry.status === 'freeze' ? '❄' : '✕')
        : (i === 0 ? '•' : '–');
      html += `
        <div class="stk-day-cell ${cls} ${isToday}">
          <div class="stk-day-lbl">${dayLetters[d.getUTCDay()]}</div>
          <div class="stk-day-num">${d.getUTCDate()}</div>
          <div>${icon}</div>
        </div>
      `;
    }
    return html;
  }

  function renderMonthlyGrid(todayUtc) {
    const now = new Date(`${todayUtc}T00:00:00Z`);
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    let html = '';
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const entry = state.historyMap.get(key);
      const cls = entry ? entry.status : '';
      html += `<div class="stk-month-dot ${cls}" title="${key}: ${entry ? entry.status : 'no record'}">${day}</div>`;
    }
    return html;
  }

  function renderModal() {
    const body = document.getElementById('stkModalBody');
    if (!body) return;

    const todayUtc = toUtcDateKey(getServerNowMs());
    const reqSec = Number(state.config.minSessionSeconds || 300);
    const streakNum = state.streak ? Number(state.streak.currentStreak || 0) : 0;
    const longestNum = state.streak ? Number(state.streak.longestStreak || 0) : 0;
    const totalDays = state.streak ? Number(state.streak.totalActiveDays || 0) : 0;
    const freezeAvail = state.streak ? Number(state.streak.freezeAvailable || 0) : Number(state.config.weeklyFreezeLimit || 1);
    const claimMode = (state.streak && state.streak.preferredClaimMode) || state.config.defaultClaimMode || 'manual';
    const checkedToday = Boolean(state.streak && state.streak.lastCheckInDate === todayUtc);
    const activePass = isAdFreeActive();
    const pct = Math.min(100, Math.round((state.localActiveSec / Math.max(1, reqSec)) * 100));

    let noticeHtml = '';
    if (!navigator.onLine) {
      noticeHtml = `<div class="stk-banner warn">Offline mode: Active time is tracked visually, but check-ins require server validation when back online.</div>`;
    } else if (state.serverStatusMessage) {
      noticeHtml = `<div class="stk-banner ${state.serverBackendState === 'unavailable' || state.serverBackendState === 'error' ? 'warn' : ''}">${escHtml(state.serverStatusMessage)}</div>`;
    } else if (!state.user && !state.authResolved) {
      noticeHtml = `<div class="stk-banner">Syncing account session...</div>`;
    } else if (!state.user) {
      noticeHtml = `<div class="stk-banner">Guest Mode active: Sign in or create an account to save your streak and claim Ad-Free milestone rewards.</div>`;
    }

    const milestonesHtml = (state.config.milestones || []).filter((m) => m.enabled !== false).map((m) => {
      const matched = state.rewards.find((r) => Number(r.milestoneDay) === Number(m.day) && r.status !== 'revoked');
      const isPending = matched && matched.status === 'pending';
      const isClaimed = matched && matched.status === 'claimed';
      const cls = isClaimed ? 'claimed' : isPending ? 'pending' : '';
      return `
        <div class="stk-milestone-item ${cls}">
          <div class="stk-ms-day">Day ${escHtml(m.day)}</div>
          <div class="stk-ms-reward">${escHtml(m.label || `${formatMinutesHuman(m.bonusMinutes)} Ad-Free`)}</div>
          <div class="stk-ms-state">${isClaimed ? 'Claimed & Stacked' : isPending ? 'Ready to Claim!' : (streakNum >= m.day ? 'Eligible' : `${m.day - streakNum}d remaining`)}</div>
          ${isPending ? `<button type="button" class="stk-btn stk-btn-amber" data-claim-id="${escHtml(matched.id)}">Claim Bonus</button>` : ''}
        </div>
      `;
    }).join('');

    const rewardsHtml = state.rewards.length === 0
      ? `<div class="stk-empty">No rewards recorded yet. Complete your 5-minute daily watch streak to earn Ad-Free Passes.</div>`
      : state.rewards.map((r) => {
          const pillCls = r.status === 'claimed' ? 'stk-pill-ok' : r.status === 'pending' ? 'stk-pill-warn' : 'stk-pill-err';
          return `
            <div class="stk-list-item">
              <div>
                <strong>Day ${escHtml(r.milestoneDay)} &bull; +${escHtml(formatMinutesHuman(r.bonusMinutes))}</strong>
                <div style="color:#94a3b8;font-size:11px;">${escHtml(r.streakCycleDate || '')} ${r.revokedReason ? `• ${escHtml(r.revokedReason)}` : ''}</div>
              </div>
              <span class="stk-pill ${pillCls}">${escHtml(r.status)}</span>
            </div>
          `;
        }).join('');

    const notifsHtml = state.notifications.length === 0
      ? `<div class="stk-empty">No streak notifications yet.</div>`
      : state.notifications.map((n) => `
          <div class="stk-list-item">
            <div>
              <strong>${escHtml(n.title)}</strong>
              <div style="color:#94a3b8;font-size:11px;">${escHtml(n.message)}</div>
            </div>
            ${!n.read ? `<button type="button" class="stk-btn stk-btn-ghost" style="min-height:32px;padding:4px 10px;font-size:11px;" data-read-notif="${escHtml(n.id)}">Read</button>` : `<span class="stk-pill stk-pill-ok">Seen</span>`}
          </div>
        `).join('');

    body.innerHTML = `
      ${noticeHtml}
      <div class="stk-hero">
        <div class="stk-flame-orb">
          <div class="stk-flame-count">${streakNum}</div>
          <div class="stk-flame-lbl">DAY STREAK</div>
        </div>
        <div style="width:100%;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <strong style="font-size:14px;">${checkedToday ? 'Verified Today (UTC)' : 'Today\'s 5-Minute Active Session'}</strong>
            <span style="font-size:11px;color:#94a3b8;">UTC reset in <strong id="stkUtcResetCd" style="color:#22d3ee;">--:--:--</strong></span>
          </div>
          <div class="stk-progress-bar"><div class="stk-progress-fill" id="stkSessionFill" style="width:${checkedToday ? 100 : pct}%"></div></div>
          <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:11px;color:#94a3b8;">
            <span id="stkSessionLabel">${checkedToday ? 'Completed & Server Verified' : `${formatDurationShort(state.localActiveSec)} / ${formatDurationShort(reqSec)} active`}</span>
            <span><i class="fas fa-snowflake" style="color:#22d3ee;"></i> Freeze: <strong>${freezeAvail}</strong> / ${escHtml(state.config.weeklyFreezeLimit || 1)} wk</span>
          </div>
        </div>
        <div>
          ${!state.user && !state.authResolved
            ? `<button type="button" class="stk-btn stk-btn-ghost" disabled>Syncing...</button>`
            : !state.user
              ? `<a href="${escHtml(getAuthSignInHref())}" id="stkModalSignInBtn" class="stk-btn stk-btn-amber">Sign In</a>`
              : checkedToday
                ? `<span class="stk-pill stk-pill-ok" style="padding:8px 12px;font-size:11px;">ACTIVE TODAY</span>`
                : `<button type="button" class="stk-btn stk-btn-primary" id="stkCheckInBtn" ${state.checkingIn || state.localActiveSec < reqSec ? 'disabled' : ''}>${state.checkingIn ? 'Verifying...' : 'Verify Check-In'}</button>`
          }
        </div>
      </div>

      <div class="stk-stats-row">
        <div class="stk-stat-box"><div class="stk-stat-val">${streakNum}</div><div class="stk-stat-lbl">Current Streak</div></div>
        <div class="stk-stat-box"><div class="stk-stat-val">${longestNum}</div><div class="stk-stat-lbl">Longest Streak</div></div>
        <div class="stk-stat-box"><div class="stk-stat-val">${totalDays}</div><div class="stk-stat-lbl">Total Active Days</div></div>
      </div>

      <div class="stk-card ${activePass ? 'stk-pass-active' : ''}">
        <div class="stk-card-head">
          <div class="stk-card-title">Ad-Free Pass Status (Synced with ADsWEB)</div>
          <span class="stk-pill ${activePass ? 'stk-pill-ok' : 'stk-pill-cyan'}">${activePass ? 'ACTIVE' : 'STANDARD'}</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <div class="stk-countdown" id="stkPassCountdown">${activePass ? formatDurationShort((getEffectiveAdFreeExpiresAtMs() - getServerNowMs()) / 1000) : 'INACTIVE'}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:2px;">
              ${activePass ? 'Eligible ads are automatically suppressed until expiration.' : 'Reach milestones or complete the ADsWEB gate to unlock Ad-Free time.'}
            </div>
          </div>
          <div class="stk-toggle-row" aria-label="Reward Claim Mode">
            <button type="button" class="stk-toggle-btn ${claimMode === 'auto' ? 'active' : ''}" data-claim-mode="auto">Auto-Grant</button>
            <button type="button" class="stk-toggle-btn ${claimMode === 'manual' ? 'active' : ''}" data-claim-mode="manual">Manual Claim</button>
          </div>
        </div>
      </div>

      <div class="stk-card">
        <div class="stk-card-head">
          <div class="stk-card-title">7-Day UTC Strip &amp; Monthly Calendar</div>
          <span style="font-size:11px;color:#94a3b8;">UTC: ${escHtml(todayUtc)}</span>
        </div>
        <div class="stk-week-grid">${render7DayStrip(todayUtc)}</div>
        <div class="stk-month-grid">${renderMonthlyGrid(todayUtc)}</div>
      </div>

      <div class="stk-card">
        <div class="stk-card-head">
          <div class="stk-card-title">Milestone Rewards (Stacked Ad-Free Time)</div>
        </div>
        <div class="stk-milestone-list">${milestonesHtml}</div>
      </div>

      <div class="stk-card">
        <div class="stk-card-head"><div class="stk-card-title">Reward History</div></div>
        <div class="stk-list">${rewardsHtml}</div>
      </div>

      <div class="stk-card">
        <div class="stk-card-head"><div class="stk-card-title">In-App Notifications</div></div>
        <div class="stk-list">${notifsHtml}</div>
      </div>

      <div class="stk-footer">
        <span style="font-size:11px;color:#64748b;">Timezone policy: strict UTC &bull; 1 weekly streak freeze</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${state.isAdmin ? `<a class="stk-btn stk-btn-ghost" href="${getRootPrefix()}AB/">Open /AB Admin Console</a>` : ''}
          <button type="button" class="stk-btn stk-btn-ghost" id="stkCloseFooterBtn">Close</button>
        </div>
      </div>
    `;

    const modalSignInBtn = document.getElementById('stkModalSignInBtn');
    if (modalSignInBtn) modalSignInBtn.addEventListener('click', handleStreakSignInClick);
    const checkBtn = document.getElementById('stkCheckInBtn');
    if (checkBtn) checkBtn.addEventListener('click', performCheckIn);
    const closeFooter = document.getElementById('stkCloseFooterBtn');
    if (closeFooter) closeFooter.addEventListener('click', closeStreakModal);

    body.querySelectorAll('[data-claim-id]').forEach((btn) => {
      btn.addEventListener('click', () => claimPendingReward(btn.getAttribute('data-claim-id')));
    });
    body.querySelectorAll('[data-claim-mode]').forEach((btn) => {
      btn.addEventListener('click', () => setClaimMode(btn.getAttribute('data-claim-mode')));
    });
    body.querySelectorAll('[data-read-notif]').forEach((btn) => {
      btn.addEventListener('click', () => markNotificationRead(btn.getAttribute('data-read-notif')));
    });
    updateCompactCounters();
  }

  function renderAll() {
    const fabNum = document.getElementById('stkFabNum');
    const fabBadge = document.getElementById('stkFabBadge');
    if (fabNum) fabNum.textContent = String(state.streak ? Number(state.streak.currentStreak || 0) : 0);
    if (fabBadge) {
      const hasPending = state.rewards.some((r) => r.status === 'pending') || state.notifications.some((n) => !n.read);
      fabBadge.classList.toggle('visible', hasPending || isAdFreeActive());
    }
    if (document.getElementById('stkModalBackdrop')?.classList.contains('open')) {
      renderModal();
    }
    updateCompactCounters();
  }

  function syncAdsWebUnlockExpiry(expiresAtMs) {
    const safe = Number(expiresAtMs) || 0;
    if (safe > state.adswebUnlockExpMs) {
      state.adswebUnlockExpMs = safe;
      try { localStorage.setItem(STORAGE_AD_UNLOCK_KEY, String(safe)); } catch (_) {}
      notifyAdFreeListeners();
      renderAll();
    }
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;
    loadGuestTimer();
    injectStylesAndDom();
    startForegroundTracker();
    initFirebase();

    window.addEventListener('online', () => {
      if (state.user) startServerSession();
      renderAll();
    });
    window.addEventListener('offline', () => {
      renderAll();
    });
    window.addEventListener('admxtv:auth-state', (ev) => {
      const hostUser = ev && ev.detail ? ev.detail.user : getActiveFirebaseUserFallback();
      if (hostUser) {
        applyAuthUser(hostUser);
      } else if (state.fbAuth && state.fbAuth.currentUser) {
        applyAuthUser(state.fbAuth.currentUser);
      } else if (state.fbReady) {
        applyAuthUser(null);
      }
    });
    window.addEventListener('admxtv:config-updated', (ev) => {
      const nextStreak = ev && ev.detail && ev.detail.streak;
      if (nextStreak && typeof nextStreak === 'object') {
        state.config = { ...DEFAULT_CONFIG, ...nextStreak };
        renderAll();
      }
    });
    window.addEventListener('admxtv:rewards-updated', () => {
      if (state.user && typeof applyAuthUser === 'function') applyAuthUser(state.user);
    });
  }

  window.ADMxTVStreak = {
    init,
    openDashboard: openStreakModal,
    isAdFreeActive,
    getEffectiveAdFreeExpiresAtMs,
    getRemainingAdFreeMs: () => Math.max(0, getEffectiveAdFreeExpiresAtMs() - getServerNowMs()),
    syncAdsWebUnlockExpiry,
    getIdToken: () => (state.user && typeof state.user.getIdToken === 'function' ? state.user.getIdToken() : Promise.resolve('')),
    isAdmin: () => state.isAdmin
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
