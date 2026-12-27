'use strict';

(function () {
  const FIREBASE_BASE_CONFIG = {
    authDomain: 'livefyiptv.firebaseapp.com',
    projectId: 'gen-lang-client-0569752142',
    storageBucket: 'gen-lang-client-0569752142.firebasestorage.app',
    messagingSenderId: '393236362373',
    appId: '1:393236362373:web:bd930b5b9c1ff63bf725ec',
  };
  const FIRESTORE_DATABASE_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
  const REPO_OWNER = 'ADMsHUB';
  const REPO_NAME = 'IPTV';
  const RELEASES_API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=100`;
  const ABSUP_USER_API = 'https://api.github.com/users/ABsUP';
  const CONTRIBUTORS_API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contributors?per_page=20`;
  const TELEMETRY_VISITOR_KEY = 'admxtv_telemetry_visitor_v1';
  const RELEASES_CACHE_KEY = 'admxtv_gh_releases_cache_v4';
  const RELEASES_CACHE_TTL_MS = 45 * 1000;
  const ABSUP_PROFILE_CACHE_KEY = 'admxtv_absup_profile_v1';
  const ABSUP_PROFILE_TTL_MS = 90 * 1000;
  const SW_RELOAD_TS_KEY = 'admxtv_sw_reload_ts';

  const depthMeta = document.querySelector('meta[name="admxtv-depth"]');
  const DEPTH = depthMeta ? Number(depthMeta.getAttribute('content') || 0) : 0;
  const ROOT_PREFIX = DEPTH > 0 ? '../'.repeat(DEPTH) : './';

  function routeUrl(rel) {
    if (!rel || rel === './' || rel === '/') return `${ROOT_PREFIX}`;
    return `${ROOT_PREFIX}${rel}`;
  }

  function showPortalToast(msg) {
    let el = document.getElementById('portalToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'portalToast';
      el.className = 'portal-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function formatNumber(n) {
    const val = Number(n) || 0;
    return val.toLocaleString('en-US');
  }

  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b <= 0) return 'N/A';
    const mb = b / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    return `${Math.round(b / 1024)} KB`;
  }

  function mountPortalChrome(activeRoute) {
    const header = document.getElementById('portalHeader');
    if (header) {
      header.className = 'portal-header';
      header.innerHTML = `
        <div class="portal-header-inner">
          <a href="${routeUrl('')}" class="portal-brand">
            <img src="${routeUrl('assets/admxtv-logo-sm.webp')}" alt="ADMxTV">
            <span class="portal-brand-name">ADM<span>x</span>TV</span>
            <span class="portal-badge">Ad-Free</span>
          </a>
          <nav class="portal-nav" aria-label="Primary navigation">
            <a href="${routeUrl('')}" class="portal-nav-link ${activeRoute === 'home' ? 'active' : ''}">
              <i class="fas fa-home"></i> Home
            </a>
            <a href="${routeUrl('APPs/')}" class="portal-nav-link ${activeRoute === 'apps' ? 'active' : ''}">
              <i class="fas fa-th-large"></i> APPs
            </a>
            <a href="${routeUrl('APPs/V/')}" class="portal-nav-link ${activeRoute === 'versions' ? 'active' : ''}">
              <i class="fas fa-layer-group"></i> All Versions
            </a>
            <a href="${routeUrl('RoadMap/')}" class="portal-nav-link ${activeRoute === 'roadmap' ? 'active' : ''}">
              <i class="fas fa-map-signs"></i> RoadMap
            </a>
            <a href="${routeUrl('Status/')}" class="portal-nav-link ${activeRoute === 'status' ? 'active' : ''}">
              <i class="fas fa-wave-square"></i> Status
            </a>
            <a href="${routeUrl('PlayList/')}" class="portal-nav-link ${activeRoute === 'playlist' ? 'active' : ''}">
              <i class="fas fa-list"></i> PlayList
            </a>
            <a href="${routeUrl('Studio/')}" class="portal-nav-link ${activeRoute === 'studio' ? 'active' : ''}">
              <i class="fas fa-sliders-h"></i> Studio
            </a>
            <a href="${routeUrl('WEB/')}" class="portal-nav-link web-cta ${activeRoute === 'web' ? 'active' : ''}">
              <i class="fas fa-play-circle"></i> WEB Player
            </a>
          </nav>
          <div class="portal-header-actions">
            <a href="https://github.com/ADMsHUB/IPTV" target="_blank" rel="noopener noreferrer" class="portal-gh-btn" title="ADMxTV on GitHub">
              <i class="fab fa-github"></i>
              <span>GitHub</span>
            </a>
            <a href="https://t.me/s/ABWEBS" target="_blank" rel="noopener noreferrer" class="portal-tg-btn" title="Join 💻𝗔𝗕𝘀⚡𝗪𝗘𝗕🛡️ on Telegram">
              <i class="fab fa-telegram-plane"></i>
              <span>💻𝗔𝗕𝘀⚡𝗪𝗘𝗕🛡️</span>
            </a>
            <a href="${routeUrl('APPs/')}" class="portal-dl-cta" title="Download ADMxTV Apps">
              <i class="fas fa-download"></i>
              <span>Download</span>
            </a>
          </div>
        </div>
      `;
    }

    const footer = document.getElementById('portalFooter');
    if (footer) {
      footer.className = 'portal-footer';
      footer.innerHTML = `
        <div class="portal-footer-inner">
          <div class="portal-footer-brand">
            <img src="${routeUrl('assets/admxtv-logo-sm.webp')}" alt="ADMxTV" style="height:28px;width:auto;aspect-ratio:3/2;object-fit:contain;background:#000935;border-radius:7px;border:1px solid rgba(139,92,246,0.35);">
            <div>
              <strong>ADMxTV</strong> &bull;
              <span>One ecosystem. Every screen.</span> &bull;
              Author:
              <a href="https://github.com/ABsUP" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);font-weight:700;">@ABsUP</a>
              &bull;
              <a href="mailto:ADMsHUB@ABsUP.dev" style="color:var(--text-muted);">ADMsHUB@ABsUP.dev</a>
            </div>
          </div>
          <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
            <a href="${routeUrl('APPs/')}">APPs</a>
            <a href="${routeUrl('APPs/V/')}" style="color:var(--cyan);font-weight:700;">All Versions</a>
            <a href="${routeUrl('RoadMap/')}">RoadMap</a>
            <a href="${routeUrl('Status/')}">Status</a>
            <a href="${routeUrl('PlayList/')}" style="color:var(--cyan);font-weight:700;">PlayList</a>
            <a href="${routeUrl('Studio/')}" style="color:var(--cyan);font-weight:700;">Studio</a>
            <a href="${routeUrl('WEB/')}">WEB</a>
            <a href="${routeUrl('PrivacyPolicy/')}">Privacy Policy</a>
            <a href="${routeUrl('TermsAndConditions/')}">Terms &amp; Conditions</a>
            <a href="${routeUrl('DMCA/')}">DMCA</a>
            <a href="https://t.me/s/ABWEBS" target="_blank" rel="noopener noreferrer" style="color:#7dd3fc;">Telegram</a>
            <a href="https://github.com/ADMsHUB/IPTV" target="_blank" rel="noopener noreferrer">GitHub</a>
          </div>
        </div>
      `;
    }

    registerPortalServiceWorker();
    bindPortalInteractionListeners();
    if (activeRoute) {
      flushPendingSignInEvent().finally(() => {
        trackTrafficEvent('page_view', { route: activeRoute });
      });
      startSessionHeartbeat();
    }
  }

  let swRegistered = false;
  function registerPortalServiceWorker() {
    if (swRegistered) return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    if (typeof window !== 'undefined' && window.AndroidADMxTV) return;
    if (typeof location !== 'undefined') {
      if (!/^https?:$/i.test(location.protocol)) return;
      if (/appassets\.androidplatform\.net/i.test(location.hostname || '')) return;
    }
    swRegistered = true;

    const hadController = Boolean(navigator.serviceWorker.controller);
    let lastUpdateCheck = Date.now();
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      try {
        const lastReload = Number(sessionStorage.getItem(SW_RELOAD_TS_KEY) || 0);
        if (Date.now() - lastReload < 12000) return;
        sessionStorage.setItem(SW_RELOAD_TS_KEY, String(Date.now()));
      } catch (_) {}
      refreshing = true;
      window.location.reload();
    });

    const startRegistration = () => {
      navigator.serviceWorker.register(routeUrl('sw.js'), {
        scope: ROOT_PREFIX,
        updateViaCache: 'none',
      })
        .then((reg) => {
          if (!reg) return;
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          reg.addEventListener('updatefound', () => {
            const worker = reg.installing;
            if (!worker) return;
            worker.addEventListener('statechange', () => {
              if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                worker.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          });
          reg.update().catch(() => {});

          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && Date.now() - lastUpdateCheck > 60000) {
              lastUpdateCheck = Date.now();
              reg.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    };

    if (document.readyState === 'complete') {
      startRegistration();
    } else {
      window.addEventListener('load', startRegistration, { once: true });
    }
  }

  let resolvedConfigPromise = null;
  function isValidFirebaseApiKey(key) {
    return /^AIza[0-9A-Za-z_-]{20,}$/.test(String(key || '').trim());
  }

  let trafficSyncStatus = {
    state: 'connecting',
    errorCode: '',
    errorMessage: '',
    updatedAt: 0,
  };
  const trafficSyncListeners = new Set();

  function setTrafficSyncStatus(state, errorCode = '', errorMessage = '') {
    trafficSyncStatus = {
      state: state || 'connecting',
      errorCode: String(errorCode || ''),
      errorMessage: String(errorMessage || ''),
      updatedAt: Date.now(),
    };
    trafficSyncListeners.forEach((fn) => {
      try {
        fn({ ...trafficSyncStatus });
      } catch (_) {}
    });
  }

  function getTrafficSyncStatus() {
    return { ...trafficSyncStatus };
  }

  function subscribeTrafficSyncStatus(callback) {
    if (typeof callback !== 'function') return () => {};
    trafficSyncListeners.add(callback);
    try {
      callback({ ...trafficSyncStatus });
    } catch (_) {}
    return () => {
      trafficSyncListeners.delete(callback);
    };
  }

  function handleTrafficFirestoreError(err) {
    const code = String((err && err.code) || '').toLowerCase();
    const msg = String((err && err.message) || '');
    if (code.includes('permission-denied') || /permission/i.test(msg)) {
      setTrafficSyncStatus('permission_denied', 'permission-denied', msg || 'Missing or insufficient Firestore permissions.');
    } else {
      setTrafficSyncStatus('error', code || 'firestore-error', msg || 'Firestore connection issue.');
    }
  }

  function resolveFirebaseConfig() {
    if (resolvedConfigPromise) return resolvedConfigPromise;
    resolvedConfigPromise = (async () => {
      const injected = typeof window !== 'undefined' ? window.__ADMXTV_FIREBASE_CONFIG__ : null;
      if (injected && isValidFirebaseApiKey(injected.apiKey)) {
        return {
          ...FIREBASE_BASE_CONFIG,
          ...injected,
          apiKey: String(injected.apiKey).trim(),
          authDomain: 'livefyiptv.firebaseapp.com',
        };
      }

      const candidates = [routeUrl('firebase-config.json')];
      const host = typeof location !== 'undefined' ? (location.hostname || '').toLowerCase() : '';
      if (host.endsWith('.web.app') || host.endsWith('.firebaseapp.com')) {
        candidates.unshift('/__/firebase/init.json');
      } else {
        candidates.push('https://admshub.github.io/IPTV/firebase-config.json');
        candidates.push('https://livefyiptv.web.app/__/firebase/init.json');
      }

      for (const url of candidates) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (!res.ok) continue;
          const json = await res.json();
          const rawKey = json && typeof json.apiKey === 'string' ? json.apiKey.trim() : '';
          if (isValidFirebaseApiKey(rawKey)) {
            return { ...FIREBASE_BASE_CONFIG, ...json, apiKey: rawKey, authDomain: 'livefyiptv.firebaseapp.com' };
          }
        } catch (_) {}
      }
      setTrafficSyncStatus('config_missing', 'config-missing', 'Firebase Web API configuration not found.');
      return null;
    })();
    return resolvedConfigPromise;
  }

  let fsReadyPromise = null;
  function getFirestoreBundle() {
    if (fsReadyPromise) return fsReadyPromise;
    fsReadyPromise = (async () => {
      try {
        const fbConfig = await resolveFirebaseConfig();
        if (!fbConfig) return null;
        const [appMod, fsMod] = await Promise.all([
          import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js'),
        ]);
        const app = appMod.getApps().length > 0 ? appMod.getApp() : appMod.initializeApp(fbConfig);
        const db = fsMod.getFirestore(app, FIRESTORE_DATABASE_ID);
        return { appMod, fsMod, db };
      } catch (err) {
        handleTrafficFirestoreError(err);
        return null;
      }
    })();
    return fsReadyPromise;
  }

  const EMPTY_METRICS = {
    totalUsers: 0,
    guestUsers: 0,
    signedInUsers: 0,
    totalDownloads: 0,
    androidDownloads: 0,
    windowsDownloads: 0,
    macosDownloads: 0,
    linuxDownloads: 0,
    iosDownloads: 0,
    webDownloads: 0,
  };

  async function incrementPublicMetric(deltas) {
    const bundle = await getFirestoreBundle();
    if (!bundle) return null;
    const { fsMod, db } = bundle;
    const ref = fsMod.doc(db, 'public_metrics', 'live');
    try {
      const result = await fsMod.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          const initial = {
            ...EMPTY_METRICS,
            updatedAt: fsMod.serverTimestamp(),
          };
          Object.keys(deltas).forEach((k) => {
            if (k in EMPTY_METRICS) {
              initial[k] = Math.min(1, Math.max(0, Number(deltas[k]) || 0));
            }
          });
          tx.set(ref, initial);
          return initial;
        }
        const curr = snap.data() || {};
        const nextUpdate = { updatedAt: fsMod.serverTimestamp() };
        Object.keys(deltas).forEach((k) => {
          if (k in EMPTY_METRICS) {
            const base = Number(curr[k]) || 0;
            const inc = Math.min(1, Math.max(0, Number(deltas[k]) || 0));
            nextUpdate[k] = base + inc;
          }
        });
        tx.update(ref, nextUpdate);
        return { ...curr, ...nextUpdate };
      });
      return result;
    } catch (_) {
      return null;
    }
  }

  async function fetchLiveMetrics() {
    const bundle = await getFirestoreBundle();
    if (!bundle) return { ...EMPTY_METRICS };
    const { fsMod, db } = bundle;
    try {
      const snap = await fsMod.getDoc(fsMod.doc(db, 'public_metrics', 'live'));
      if (!snap.exists()) return { ...EMPTY_METRICS };
      return { ...EMPTY_METRICS, ...(snap.data() || {}) };
    } catch (_) {
      return { ...EMPTY_METRICS };
    }
  }

  async function subscribeLiveMetrics(callback) {
    const bundle = await getFirestoreBundle();
    if (!bundle) {
      callback({ ...EMPTY_METRICS });
      return () => {};
    }
    const { fsMod, db } = bundle;
    return fsMod.onSnapshot(
      fsMod.doc(db, 'public_metrics', 'live'),
      (snap) => {
        if (snap.exists()) {
          callback({ ...EMPTY_METRICS, ...(snap.data() || {}) });
        } else {
          callback({ ...EMPTY_METRICS });
        }
      },
      () => callback({ ...EMPTY_METRICS })
    );
  }

  const EMPTY_TRAFFIC_METRICS = {
    pageViews: 0,
    uniqueSessions: 0,
    engagedSessions: 0,
    streamPlays: 0,
    downloads: 0,
    signIns: 0,
    totalEvents: 0,
    pageHome: 0,
    pageWeb: 0,
    pageApps: 0,
    pageVersions: 0,
    pageRoadmap: 0,
    pageStatus: 0,
    pageLegal: 0,
  };

  const EMPTY_ACTIVITY_BUCKET = {
    totalEvents: 0,
    pageViews: 0,
    streamPlays: 0,
    downloads: 0,
    signIns: 0,
    activeSessions: 0,
  };

  const SESSION_STARTED_KEY = 'admxtv_session_started_v1';
  const SESSION_ENGAGED_KEY = 'admxtv_session_engaged_v1';
  const SESSION_EVENTS_KEY = 'admxtv_session_events_v1';
  const SESSION_ACTIVE_BUCKET_KEY = 'admxtv_active_bucket_v1';

  function getUtcBucketInfo(dateInput = new Date()) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const hour = String(d.getUTCHours()).padStart(2, '0');
    const min5 = String(Math.floor(d.getUTCMinutes() / 5) * 5).padStart(2, '0');
    const bucketKey = `b_${year}${month}${day}${hour}${min5}`;
    const bucketIso = `${year}-${month}-${day}T${hour}:${min5}:00.000Z`;
    return { bucketKey, bucketIso };
  }

  function getRecentBucketInfos(count = 12) {
    const safeCount = Math.max(1, Math.min(24, Number(count) || 12));
    const nowMs = Date.now();
    const alignedMs = Math.floor(nowMs / 300000) * 300000;
    const list = [];
    for (let i = safeCount - 1; i >= 0; i -= 1) {
      list.push(getUtcBucketInfo(new Date(alignedMs - i * 300000)));
    }
    return list;
  }

  function resolveRouteTrafficField(route) {
    const r = String(route || '').toLowerCase();
    if (r === 'home') return 'pageHome';
    if (r === 'web') return 'pageWeb';
    if (r === 'apps') return 'pageApps';
    if (r === 'versions') return 'pageVersions';
    if (r === 'roadmap') return 'pageRoadmap';
    if (r === 'status') return 'pageStatus';
    if (r === 'privacy' || r === 'terms' || r === 'dmca' || r === 'legal') return 'pageLegal';
    return 'pageHome';
  }

  function computeBounceRatePct(traffic) {
    const t = traffic || {};
    const sessions = Math.max(0, Number(t.uniqueSessions) || 0);
    if (sessions <= 0) return null;
    const engaged = Math.max(0, Math.min(sessions, Number(t.engagedSessions) || 0));
    return Number((((sessions - engaged) / sessions) * 100).toFixed(1));
  }

  const PENDING_SIGNIN_KEY = 'admxtv_pending_signin_v1';
  const SESSION_INTERACTION_TS_KEY = 'admxtv_last_interaction_ts_v1';
  const INTERACTION_COOLDOWN_MS = 25000;
  let trafficWriteQueue = Promise.resolve();
  let interactionListenersBound = false;

  async function incrementTrafficDocs(trafficDeltas, bucketDeltas, bucketInfo) {
    const bundle = await getFirestoreBundle();
    if (!bundle) return false;
    const { fsMod, db } = bundle;
    const trafficRef = fsMod.doc(db, 'traffic_metrics', 'live');
    const bucketRef = fsMod.doc(db, 'activity_buckets', bucketInfo.bucketKey);
    let anyWriteSucceeded = false;

    if (trafficDeltas && Object.keys(trafficDeltas).length > 0) {
      try {
        await fsMod.runTransaction(db, async (tx) => {
          const snap = await tx.get(trafficRef);
          if (!snap.exists()) {
            const initial = { ...EMPTY_TRAFFIC_METRICS, updatedAt: fsMod.serverTimestamp() };
            Object.keys(trafficDeltas).forEach((k) => {
              if (k in EMPTY_TRAFFIC_METRICS) {
                initial[k] = Math.min(1, Math.max(0, Number(trafficDeltas[k]) || 0));
              }
            });
            tx.set(trafficRef, initial);
          } else {
            const curr = snap.data() || {};
            const patch = { updatedAt: fsMod.serverTimestamp() };
            Object.keys(trafficDeltas).forEach((k) => {
              if (k in EMPTY_TRAFFIC_METRICS) {
                const inc = Math.min(1, Math.max(0, Number(trafficDeltas[k]) || 0));
                if (inc > 0) patch[k] = (Number(curr[k]) || 0) + inc;
              }
            });
            tx.update(trafficRef, patch);
          }
        });
        anyWriteSucceeded = true;
        setTrafficSyncStatus('connected');
      } catch (err) {
        handleTrafficFirestoreError(err);
      }
    }

    if (bucketDeltas && Object.keys(bucketDeltas).length > 0) {
      try {
        await fsMod.runTransaction(db, async (tx) => {
          const snap = await tx.get(bucketRef);
          if (!snap.exists()) {
            const initial = {
              bucketKey: bucketInfo.bucketKey,
              bucketIso: bucketInfo.bucketIso,
              ...EMPTY_ACTIVITY_BUCKET,
              updatedAt: fsMod.serverTimestamp(),
            };
            Object.keys(bucketDeltas).forEach((k) => {
              if (k in EMPTY_ACTIVITY_BUCKET) {
                initial[k] = Math.min(1, Math.max(0, Number(bucketDeltas[k]) || 0));
              }
            });
            tx.set(bucketRef, initial);
          } else {
            const curr = snap.data() || {};
            const patch = { updatedAt: fsMod.serverTimestamp() };
            Object.keys(bucketDeltas).forEach((k) => {
              if (k in EMPTY_ACTIVITY_BUCKET) {
                const inc = Math.min(1, Math.max(0, Number(bucketDeltas[k]) || 0));
                if (inc > 0) patch[k] = (Number(curr[k]) || 0) + inc;
              }
            });
            tx.update(bucketRef, patch);
          }
        });
        anyWriteSucceeded = true;
        setTrafficSyncStatus('connected');
      } catch (err) {
        handleTrafficFirestoreError(err);
      }
    }
    return anyWriteSucceeded;
  }

  async function runTrackTrafficEvent(eventType, opts = {}) {
    try {
      const bucketInfo = getUtcBucketInfo(new Date());
      const route = opts.route || '';

      if (eventType === 'heartbeat') {
        if (sessionStorage.getItem(SESSION_ACTIVE_BUCKET_KEY) === bucketInfo.bucketKey) {
          return false;
        }
        const ok = await incrementTrafficDocs(null, { activeSessions: 1 }, bucketInfo);
        if (ok) {
          sessionStorage.setItem(SESSION_ACTIVE_BUCKET_KEY, bucketInfo.bucketKey);
        }
        return ok;
      }

      let pvKey = '';
      if (eventType === 'page_view') {
        pvKey = `admxtv_pv_v1_${route || 'home'}_${bucketInfo.bucketKey}`;
        if (sessionStorage.getItem(pvKey)) return false;
      } else if (eventType === 'interaction') {
        const lastTs = Number(sessionStorage.getItem(SESSION_INTERACTION_TS_KEY) || 0);
        if (Date.now() - lastTs < INTERACTION_COOLDOWN_MS) {
          return false;
        }
      } else if (eventType === 'sign_in') {
        const signKey = `admxtv_signin_ev_v1_${opts.uid || 'user'}_${bucketInfo.bucketKey}`;
        if (!opts.force && sessionStorage.getItem(signKey)) {
          return false;
        }
      }

      const tDelta = { totalEvents: 1 };
      const bDelta = { totalEvents: 1 };

      const needsUniqueSession = !sessionStorage.getItem(SESSION_STARTED_KEY);
      if (needsUniqueSession) {
        tDelta.uniqueSessions = 1;
      }

      const prevEvents = Number(sessionStorage.getItem(SESSION_EVENTS_KEY) || 0);
      const needsEngaged = (prevEvents >= 1 || eventType === 'interaction' || eventType === 'download' || eventType === 'sign_in' || eventType === 'stream_play')
        && !sessionStorage.getItem(SESSION_ENGAGED_KEY);
      if (needsEngaged) {
        tDelta.engagedSessions = 1;
      }

      const needsBucketSession = sessionStorage.getItem(SESSION_ACTIVE_BUCKET_KEY) !== bucketInfo.bucketKey;
      if (needsBucketSession) {
        bDelta.activeSessions = 1;
      }

      if (eventType === 'page_view') {
        const routeField = resolveRouteTrafficField(route);
        tDelta.pageViews = 1;
        tDelta[routeField] = 1;
        bDelta.pageViews = 1;
      } else if (eventType === 'stream_play') {
        tDelta.streamPlays = 1;
        bDelta.streamPlays = 1;
      } else if (eventType === 'download') {
        tDelta.downloads = 1;
        bDelta.downloads = 1;
      } else if (eventType === 'sign_in') {
        tDelta.signIns = 1;
        bDelta.signIns = 1;
      }

      const ok = await incrementTrafficDocs(tDelta, bDelta, bucketInfo);
      if (!ok) return false;

      if (pvKey) sessionStorage.setItem(pvKey, '1');
      if (eventType === 'interaction') {
        sessionStorage.setItem(SESSION_INTERACTION_TS_KEY, String(Date.now()));
      }
      if (eventType === 'sign_in') {
        sessionStorage.setItem(`admxtv_signin_ev_v1_${opts.uid || 'user'}_${bucketInfo.bucketKey}`, '1');
      }
      if (needsUniqueSession) sessionStorage.setItem(SESSION_STARTED_KEY, '1');
      sessionStorage.setItem(SESSION_EVENTS_KEY, String(prevEvents + 1));
      if (needsEngaged) sessionStorage.setItem(SESSION_ENGAGED_KEY, '1');
      if (needsBucketSession) sessionStorage.setItem(SESSION_ACTIVE_BUCKET_KEY, bucketInfo.bucketKey);

      emitLiveEventLog(eventType, opts).catch(() => {});

      return true;
    } catch (_) {
      return false;
    }
  }

  function detectClientPlatform() {
    try {
      if (typeof window !== 'undefined' && window.AndroidADMxTV) return 'android';
      const ua = (typeof navigator !== 'undefined' ? navigator.userAgent : '') || '';
      if (/Android/i.test(ua)) return 'android';
      if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
      if (/Win/i.test(ua)) return 'windows';
      if (/Mac/i.test(ua)) return 'macos';
      if (/Linux/i.test(ua)) return 'linux';
    } catch (_) {}
    return 'web';
  }

  function buildEventLogMeta(eventType, opts = {}) {
    const route = String(opts.route || 'portal').trim().slice(0, 40) || 'portal';
    let label = String(opts.label || '').trim();
    let detail = String(opts.detail || '').trim();
    if (!label) {
      if (eventType === 'page_view') label = `Page View (${route})`;
      else if (eventType === 'stream_play') label = 'Stream Playback';
      else if (eventType === 'download') label = 'App Download Trigger';
      else if (eventType === 'sign_in') label = 'User Sign-In';
      else if (eventType === 'probe_change') label = 'Probe Status Change';
      else label = 'UI Interaction';
    }
    if (!detail) {
      if (eventType === 'page_view') detail = `Visited /${route === 'home' ? '' : route}`;
      else if (eventType === 'download') detail = String(opts.device || opts.platformTarget || 'Portal package');
      else if (eventType === 'sign_in') detail = 'Google Identity connected';
      else if (eventType === 'interaction') detail = String(opts.action || 'Interactive control').replace(/\s+/g, ' ');
      else detail = `Event on /${route}`;
    }
    return {
      eventType: ['page_view', 'stream_play', 'download', 'sign_in', 'interaction', 'probe_change'].includes(eventType) ? eventType : 'interaction',
      route,
      label: label.slice(0, 100),
      detail: detail.slice(0, 180),
      platform: ['web', 'android', 'windows', 'macos', 'linux', 'ios', 'system'].includes(opts.platform) ? opts.platform : detectClientPlatform(),
    };
  }

  async function emitLiveEventLog(eventType, opts = {}) {
    try {
      const bundle = await getFirestoreBundle();
      if (!bundle) return false;
      const { fsMod, db } = bundle;
      const meta = buildEventLogMeta(eventType, opts);
      const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8).padEnd(6, '0');
      const logId = `ev_${Date.now()}_${rand}`;
      await fsMod.setDoc(fsMod.doc(db, 'live_event_logs', logId), {
        ...meta,
        createdAt: fsMod.serverTimestamp(),
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function subscribeLiveEventLogs(limitCount = 80, callback) {
    const cb = typeof limitCount === 'function' ? limitCount : callback;
    const count = typeof limitCount === 'function' ? 80 : Math.min(100, Math.max(10, Number(limitCount) || 80));
    if (typeof cb !== 'function') return () => {};
    const bundle = await getFirestoreBundle();
    if (!bundle) {
      cb([]);
      return () => {};
    }
    const { fsMod, db } = bundle;
    try {
      const q = fsMod.query(
        fsMod.collection(db, 'live_event_logs'),
        fsMod.orderBy('createdAt', 'desc'),
        fsMod.limit(count)
      );
      return fsMod.onSnapshot(
        q,
        (snap) => {
          setTrafficSyncStatus('connected');
          const list = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data() || {};
            const ts = data.createdAt && typeof data.createdAt.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : (typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString());
            list.push({
              id: docSnap.id,
              ...data,
              createdAtIso: ts,
            });
          });
          cb(list);
        },
        (err) => {
          handleTrafficFirestoreError(err);
          cb([]);
        }
      );
    } catch (err) {
      handleTrafficFirestoreError(err);
      cb([]);
      return () => {};
    }
  }

  function trackTrafficEvent(eventType, opts = {}) {
    const next = trafficWriteQueue.then(
      () => runTrackTrafficEvent(eventType, opts),
      () => runTrackTrafficEvent(eventType, opts)
    );
    trafficWriteQueue = next.catch(() => false);
    return next;
  }

  async function flushPendingSignInEvent() {
    try {
      const raw = sessionStorage.getItem(PENDING_SIGNIN_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      sessionStorage.removeItem(PENDING_SIGNIN_KEY);
      if (!parsed || (Date.now() - (Number(parsed.ts) || 0)) > 120000) return false;
      return await trackTrafficEvent('sign_in', { uid: parsed.uid || 'user', force: true });
    } catch (_) {
      return false;
    }
  }

  function bindPortalInteractionListeners() {
    if (interactionListenersBound || typeof document === 'undefined') return;
    interactionListenersBound = true;

    const interactiveSelector = [
      '.filter-pill',
      '.platform-card',
      '.faq-item summary',
      '.legal-lang-btn',
      '.status-map-fs-btn',
      '#runLiveProbeBtn',
      '.rt-legend-item',
      '.status-popup-close',
      '.portal-nav-link',
      '.portal-gh-btn',
      '.portal-tg-btn',
      '.portal-dl-cta',
      '.btn',
      '[data-track-action]',
    ].join(', ');

    document.addEventListener('click', (e) => {
      const el = e.target && e.target.closest ? e.target.closest(interactiveSelector) : null;
      if (!el) return;
      if (el.classList.contains('dl-trigger') || el.classList.contains('version-dl-trigger')) {
        return;
      }
      const action = el.getAttribute('data-track-action') || el.id || el.textContent.trim().slice(0, 40) || 'portal_click';
      trackTrafficEvent('interaction', { action });
    }, { passive: true });

    document.addEventListener('change', (e) => {
      const el = e.target && e.target.closest ? e.target.closest('.status-select, input[type="search"], input[type="text"]') : null;
      if (!el) return;
      trackTrafficEvent('interaction', { action: el.id || 'portal_filter_change' });
    }, { passive: true });
  }

  let heartbeatStarted = false;
  function startSessionHeartbeat() {
    if (heartbeatStarted || typeof window === 'undefined') return;
    heartbeatStarted = true;
    let lastPulseMs = 0;
    const pulse = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastPulseMs < 60000) return;
      lastPulseMs = now;
      trackTrafficEvent('heartbeat');
    };
    setInterval(pulse, 180000);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') pulse();
      });
    }
  }

  async function fetchTrafficMetrics() {
    const bundle = await getFirestoreBundle();
    if (!bundle) return { ...EMPTY_TRAFFIC_METRICS };
    const { fsMod, db } = bundle;
    try {
      const snap = await fsMod.getDoc(fsMod.doc(db, 'traffic_metrics', 'live'));
      setTrafficSyncStatus('connected');
      if (!snap.exists()) return { ...EMPTY_TRAFFIC_METRICS };
      return { ...EMPTY_TRAFFIC_METRICS, ...(snap.data() || {}) };
    } catch (err) {
      handleTrafficFirestoreError(err);
      return { ...EMPTY_TRAFFIC_METRICS };
    }
  }

  async function subscribeTrafficMetrics(callback) {
    const bundle = await getFirestoreBundle();
    if (!bundle) {
      callback({ ...EMPTY_TRAFFIC_METRICS });
      return () => {};
    }
    const { fsMod, db } = bundle;
    return fsMod.onSnapshot(
      fsMod.doc(db, 'traffic_metrics', 'live'),
      (snap) => {
        setTrafficSyncStatus('connected');
        if (snap.exists()) {
          callback({ ...EMPTY_TRAFFIC_METRICS, ...(snap.data() || {}) });
        } else {
          callback({ ...EMPTY_TRAFFIC_METRICS });
        }
      },
      (err) => {
        handleTrafficFirestoreError(err);
        callback({ ...EMPTY_TRAFFIC_METRICS });
      }
    );
  }

  async function fetchRecentActivityBuckets(count = 12) {
    const infos = getRecentBucketInfos(count);
    const bundle = await getFirestoreBundle();
    if (!bundle) {
      return infos.map((info) => ({ ...info, ...EMPTY_ACTIVITY_BUCKET }));
    }
    const { fsMod, db } = bundle;
    let hadSuccess = false;
    let lastError = null;
    const docs = await Promise.all(
      infos.map(async (info) => {
        try {
          const snap = await fsMod.getDoc(fsMod.doc(db, 'activity_buckets', info.bucketKey));
          hadSuccess = true;
          if (snap.exists()) {
            return { ...info, ...EMPTY_ACTIVITY_BUCKET, ...(snap.data() || {}) };
          }
        } catch (err) {
          lastError = err;
        }
        return { ...info, ...EMPTY_ACTIVITY_BUCKET };
      })
    );
    if (hadSuccess) setTrafficSyncStatus('connected');
    else if (lastError) handleTrafficFirestoreError(lastError);
    return docs;
  }

  async function subscribeRecentActivityBuckets(count = 12, callback) {
    const bucketMap = new Map();
    let currentInfos = getRecentBucketInfos(count);
    currentInfos.forEach((info) => {
      if (!bucketMap.has(info.bucketKey)) {
        bucketMap.set(info.bucketKey, { ...info, ...EMPTY_ACTIVITY_BUCKET });
      }
    });

    const emit = () => {
      callback(currentInfos.map((info) => bucketMap.get(info.bucketKey) || { ...info, ...EMPTY_ACTIVITY_BUCKET }));
    };

    const bundle = await getFirestoreBundle();
    if (!bundle) {
      emit();
      return () => {};
    }
    const { fsMod, db } = bundle;

    let activeUnsubs = [];
    let currentAnchorKey = currentInfos.length > 0 ? currentInfos[currentInfos.length - 1].bucketKey : '';
    let disposed = false;

    const clearLiveUnsubs = () => {
      activeUnsubs.forEach((fn) => {
        try { fn(); } catch (_) {}
      });
      activeUnsubs = [];
    };

    const attachWindow = (infos) => {
      if (disposed) return;
      clearLiveUnsubs();
      currentInfos = infos;
      currentAnchorKey = infos.length > 0 ? infos[infos.length - 1].bucketKey : '';
      infos.forEach((info) => {
        if (!bucketMap.has(info.bucketKey)) {
          bucketMap.set(info.bucketKey, { ...info, ...EMPTY_ACTIVITY_BUCKET });
        }
      });

      // Live listeners on the 3 freshest buckets; single reads for older buckets
      const splitIdx = Math.max(0, infos.length - 3);
      const older = infos.slice(0, splitIdx);
      const live = infos.slice(splitIdx);

      Promise.all(
        older.map(async (info) => {
          try {
            const snap = await fsMod.getDoc(fsMod.doc(db, 'activity_buckets', info.bucketKey));
            setTrafficSyncStatus('connected');
            if (snap.exists()) {
              bucketMap.set(info.bucketKey, { ...info, ...EMPTY_ACTIVITY_BUCKET, ...(snap.data() || {}) });
            } else {
              bucketMap.set(info.bucketKey, { ...info, ...EMPTY_ACTIVITY_BUCKET });
            }
          } catch (err) {
            handleTrafficFirestoreError(err);
          }
        })
      ).then(() => {
        if (!disposed) emit();
      });

      activeUnsubs = live.map((info) =>
        fsMod.onSnapshot(
          fsMod.doc(db, 'activity_buckets', info.bucketKey),
          (snap) => {
            setTrafficSyncStatus('connected');
            if (snap.exists()) {
              bucketMap.set(info.bucketKey, { ...info, ...EMPTY_ACTIVITY_BUCKET, ...(snap.data() || {}) });
            } else {
              bucketMap.set(info.bucketKey, { ...info, ...EMPTY_ACTIVITY_BUCKET });
            }
            if (!disposed) emit();
          },
          (err) => {
            handleTrafficFirestoreError(err);
            if (!disposed) emit();
          }
        )
      );
    };

    attachWindow(currentInfos);

    // Automatically roll forward across 5-minute UTC boundaries without requiring manual reload
    const rolloverTimer = setInterval(() => {
      if (disposed) return;
      const latestKey = getUtcBucketInfo(new Date()).bucketKey;
      if (latestKey !== currentAnchorKey) {
        attachWindow(getRecentBucketInfos(count));
      }
    }, 15000);

    const onVisibility = () => {
      if (disposed || document.visibilityState !== 'visible') return;
      const latestKey = getUtcBucketInfo(new Date()).bucketKey;
      if (latestKey !== currentAnchorKey) {
        attachWindow(getRecentBucketInfos(count));
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    return () => {
      disposed = true;
      clearInterval(rolloverTimer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      clearLiveUnsubs();
    };
  }

  async function registerGuestVisitOnce() {
    try {
      if (localStorage.getItem(TELEMETRY_VISITOR_KEY)) return;
      localStorage.setItem(TELEMETRY_VISITOR_KEY, String(Date.now()));
      await incrementPublicMetric({ totalUsers: 1, guestUsers: 1 });
    } catch (_) {}
  }

  async function recordAppDownload(deviceKey) {
    const keyMap = {
      android: 'androidDownloads',
      windows: 'windowsDownloads',
      macos: 'macosDownloads',
      linux: 'linuxDownloads',
      ios: 'iosDownloads',
      web: 'webDownloads',
    };
    const field = keyMap[deviceKey];
    if (!field) return null;
    trackTrafficEvent('download', { route: 'apps', device: deviceKey, detail: `Downloaded ${deviceKey.toUpperCase()} package` });
    return incrementPublicMetric({ totalDownloads: 1, [field]: 1 });
  }

  function classifyAssetPlatform(name) {
    const lower = String(name || '').toLowerCase();
    if (!lower || lower.endsWith('.blockmap') || lower.endsWith('.sig') || lower.endsWith('.yml') || lower.endsWith('.yaml')) {
      return null;
    }
    if (lower.endsWith('.apk') || lower.endsWith('.aab') || lower.endsWith('.xapk')) return 'android';
    if (lower.endsWith('.exe') || lower.endsWith('.msi') || lower.includes('-win-')) return 'windows';
    if (lower.endsWith('.dmg') || lower.includes('-mac-') || lower.includes('macos') || (lower.endsWith('.zip') && lower.includes('mac'))) return 'macos';
    if (lower.endsWith('.appimage') || lower.endsWith('.deb') || lower.endsWith('.rpm') || lower.includes('-linux-')) return 'linux';
    if (lower.endsWith('.ipa') || lower.includes('-ios-')) return 'ios';
    if (lower.includes('-web') && lower.endsWith('.zip')) return 'web';
    return null;
  }

  function assetPriorityScore(platform, name) {
    const lower = String(name || '').toLowerCase();
    if (platform === 'android') {
      if (lower.endsWith('.apk')) return 100;
      if (lower.endsWith('.xapk')) return 70;
      if (lower.endsWith('.aab')) return 10;
    }
    if (platform === 'windows') {
      if (lower.endsWith('.exe') && lower.includes('setup')) return 100;
      if (lower.endsWith('.exe') && !lower.includes('portable')) return 90;
      if (lower.endsWith('.exe')) return 75;
      if (lower.endsWith('.msi')) return 70;
    }
    if (platform === 'macos') {
      if (lower.endsWith('.dmg')) return 100;
      if (lower.endsWith('.zip')) return 60;
    }
    if (platform === 'linux') {
      if (lower.endsWith('.appimage')) return 100;
      if (lower.endsWith('.deb')) return 80;
    }
    if (platform === 'ios' && lower.endsWith('.ipa')) return 100;
    if (platform === 'web' && lower.endsWith('.zip')) return 100;
    return 50;
  }

  async function fetchGitHubReleasesSummary(options = {}) {
    let staleBackup = null;
    try {
      const cachedRaw = sessionStorage.getItem(RELEASES_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && cached.data) {
          staleBackup = cached.data;
          if (!options.force && Date.now() - cached.ts < RELEASES_CACHE_TTL_MS) {
            return cached.data;
          }
        }
      }
    } catch (_) {}

    try {
      const res = await fetch(RELEASES_API, {
        cache: 'no-cache',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const releases = await res.json();
      const perPlatform = { android: 0, windows: 0, macos: 0, linux: 0, ios: 0, web: 0 };
      const latestAssets = { android: [], windows: [], macos: [], linux: [], ios: [], web: [] };
      const latestTagByPlatform = {};
      let totalDownloads = 0;

      const list = (Array.isArray(releases) ? releases : []).filter((rel) => !rel.draft);
      list.forEach((rel) => {
        const assets = Array.isArray(rel.assets) ? rel.assets : [];
        assets.forEach((asset) => {
          const count = Number(asset.download_count) || 0;
          totalDownloads += count;
          const plat = classifyAssetPlatform(asset.name);
          if (plat) {
            perPlatform[plat] += count;
            if (!latestTagByPlatform[plat]) {
              latestTagByPlatform[plat] = rel.tag_name;
            }
            if (latestTagByPlatform[plat] === rel.tag_name) {
              latestAssets[plat].push({
                name: asset.name,
                size: asset.size,
                downloads: count,
                url: asset.browser_download_url,
                releaseTag: rel.tag_name,
              });
            }
          }
        });
      });

      Object.keys(latestAssets).forEach((plat) => {
        latestAssets[plat].sort((a, b) => assetPriorityScore(plat, b.name) - assetPriorityScore(plat, a.name));
      });

      const summary = {
        ok: true,
        latestTag: list[0] ? list[0].tag_name : 'v1.1.01',
        latestPublishedAt: list[0] ? list[0].published_at : '',
        latestUrl: list[0] ? list[0].html_url : `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`,
        releaseCount: list.length,
        totalDownloads,
        perPlatform,
        latestAssets,
        releases: list,
      };
      try {
        sessionStorage.setItem(RELEASES_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: summary }));
      } catch (_) {}
      return summary;
    } catch (_) {
      if (staleBackup) {
        return { ...staleBackup, stale: true };
      }
      return {
        ok: false,
        latestTag: 'v1.1.01',
        latestPublishedAt: '',
        latestUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`,
        releaseCount: 0,
        totalDownloads: 0,
        perPlatform: { android: 0, windows: 0, macos: 0, linux: 0, ios: 0, web: 0 },
        latestAssets: { android: [], windows: [], macos: [], linux: [], ios: [], web: [] },
        releases: [],
      };
    }
  }

  async function fetchStatusFeed() {
    try {
      const res = await fetch(`${routeUrl('data/status.json')}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('status unavailable');
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function fetchStreamStatusFeed() {
    try {
      const res = await fetch(`${routeUrl('data/stream-status.json')}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('stream status unavailable');
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function fetchChangeLogsFeed() {
    try {
      const res = await fetch(`${routeUrl('data/change-logs.json')}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('change logs unavailable');
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function fetchAbSupProfile(options = {}) {
    let staleProfile = null;
    try {
      const cachedRaw = sessionStorage.getItem(ABSUP_PROFILE_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && cached.data) {
          staleProfile = cached.data;
          if (!options.force && Date.now() - cached.ts < ABSUP_PROFILE_TTL_MS) {
            return cached.data;
          }
        }
      }
    } catch (_) {}

    try {
      const [userRes, contribRes] = await Promise.all([
        fetch(ABSUP_USER_API, {
          cache: 'no-cache',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          headers: { Accept: 'application/vnd.github+json' },
        }),
        fetch(CONTRIBUTORS_API, {
          cache: 'no-cache',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          headers: { Accept: 'application/vnd.github+json' },
        }),
      ]);
      if (!userRes.ok && !contribRes.ok) {
        throw new Error(`HTTP ${userRes.status}`);
      }
      const user = userRes.ok ? await userRes.json() : null;
      const contributors = contribRes.ok ? await contribRes.json() : [];
      const abEntry = Array.isArray(contributors)
        ? contributors.find((c) => String(c.login || '').toLowerCase() === 'absup')
        : null;
      const profile = {
        login: (user && user.login) || 'ABsUP',
        name: (user && user.name) || 'ABsUP',
        avatarUrl: (user && user.avatar_url) || 'https://github.com/ABsUP.png',
        htmlUrl: (user && user.html_url) || 'https://github.com/ABsUP',
        bio: (user && user.bio) || 'Core Author & Multi-Platform Contributor for ADMxTV.',
        contributions: abEntry ? abEntry.contributions : null,
      };
      try {
        sessionStorage.setItem(ABSUP_PROFILE_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: profile }));
      } catch (_) {}
      return profile;
    } catch (_) {
      if (staleProfile) {
        return staleProfile;
      }
      return {
        login: 'ABsUP',
        name: 'ABsUP',
        avatarUrl: 'https://github.com/ABsUP.png',
        htmlUrl: 'https://github.com/ABsUP',
        bio: 'Core Author & Multi-Platform Contributor for ADMxTV.',
        contributions: null,
      };
    }
  }

  async function probeBrowserEndpoint(ep) {
    const start = performance.now();
    try {
      const res = await fetch(ep.url, {
        method: ep.method || 'GET',
        mode: ep.corsMode || 'no-cors',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      const latencyMs = Math.max(1, Math.round(performance.now() - start));
      const isOk = res.type === 'opaque' || res.ok;
      return {
        ...ep,
        status: isOk ? (latencyMs > 2500 ? 'degraded' : 'up') : 'down',
        httpCode: res.type === 'opaque' ? 'OK' : res.status,
        latencyMs,
      };
    } catch (_) {
      return {
        ...ep,
        status: 'down',
        httpCode: 'ERR',
        latencyMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
  }

  function mergeCombinedMetrics(fsMetrics, ghSummary, statusFeed) {
    const feedGh = (statusFeed && statusFeed.github && statusFeed.github.perPlatformDownloads) || {};
    const ghPlat = ghSummary && ghSummary.ok ? ghSummary.perPlatform : feedGh;
    const perDevice = {
      android: (Number(ghPlat.android) || 0) + (Number(fsMetrics.androidDownloads) || 0),
      windows: (Number(ghPlat.windows) || 0) + (Number(fsMetrics.windowsDownloads) || 0),
      macos: (Number(ghPlat.macos) || 0) + (Number(fsMetrics.macosDownloads) || 0),
      linux: (Number(ghPlat.linux) || 0) + (Number(fsMetrics.linuxDownloads) || 0),
      ios: (Number(ghPlat.ios) || 0) + (Number(fsMetrics.iosDownloads) || 0),
      web: (Number(ghPlat.web) || 0) + (Number(fsMetrics.webDownloads) || 0),
    };
    const totalDownloads = Object.values(perDevice).reduce((a, b) => a + b, 0);
    return {
      totalUsers: Number(fsMetrics.totalUsers) || 0,
      guestUsers: Number(fsMetrics.guestUsers) || 0,
      signedInUsers: Number(fsMetrics.signedInUsers) || 0,
      totalDownloads,
      perDevice,
      githubDownloads: (ghSummary && ghSummary.ok ? ghSummary.totalDownloads : Number(statusFeed?.github?.totalReleaseDownloads || 0)) || 0,
      livePortalClicks: Number(fsMetrics.totalDownloads) || 0,
    };
  }

  function initLegalLanguageSwitcher(defaultLang = 'en') {
    const STORAGE_KEY = 'admxtv_legal_lang';
    let current = defaultLang;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'bn') current = saved;
    } catch (_) {}

    function applyLang(lang) {
      const safe = lang === 'bn' ? 'bn' : 'en';
      document.body.setAttribute('data-legal-lang', safe);
      document.documentElement.setAttribute('lang', safe);
      document.querySelectorAll('.legal-lang-btn[data-lang]').forEach((btn) => {
        const isActive = btn.getAttribute('data-lang') === safe;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
      try {
        localStorage.setItem(STORAGE_KEY, safe);
      } catch (_) {}
    }

    document.querySelectorAll('.legal-lang-btn[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyLang(btn.getAttribute('data-lang'));
      });
    });

    applyLang(current);
  }

  async function copyContactEmail(email = 'ADMsHUB@ABsUP.dev') {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(email);
      }
      showPortalToast(`Copied ${email}`);
    } catch (_) {
      showPortalToast(email);
    }
  }

  async function recordAdUnlock(payload = {}) {
    try {
      const ymid = String(payload.ymid || '').trim();
      if (!/^ymid_[a-zA-Z0-9_.\-]{5,75}$/.test(ymid)) {
        return { ok: false, error: 'Invalid ymid format' };
      }
      const bundle = await getFirestoreBundle();
      if (!bundle) return { ok: false, error: 'Firestore unavailable' };
      const { fsMod, db } = bundle;
      const ref = fsMod.doc(db, 'ad_unlocks', ymid);
      const snap = await fsMod.getDoc(ref);

      const zoneId = String(payload.zoneId || 'hilltop_vast3').slice(0, 24) || 'hilltop_vast3';
      const requestVar = String(payload.requestVar || 'global_pass').slice(0, 64);
      const mode = ['demo', 'sdk', 'postback'].includes(payload.mode) ? payload.mode : 'demo';
      const rewardEventType = ['valued', 'non_valued', 'simulated', 'pending'].includes(payload.rewardEventType)
        ? payload.rewardEventType
        : (mode === 'demo' ? 'simulated' : 'pending');
      const rawPrice = Number(payload.estimatedPrice);
      const estimatedPrice = Number.isFinite(rawPrice) && rawPrice >= 0 ? Math.min(100, rawPrice) : 0;
      const expiresAtMs = Math.max(0, Math.round(Number(payload.expiresAtMs) || (Date.now() + 24 * 60 * 60 * 1000)));

      if (snap.exists()) {
        await fsMod.updateDoc(ref, {
          requestVar,
          mode,
          rewardEventType,
          estimatedPrice,
          expiresAtMs,
          updatedAt: fsMod.serverTimestamp(),
        });
      } else {
        await fsMod.setDoc(ref, {
          ymid,
          zoneId,
          requestVar,
          mode,
          rewardEventType,
          estimatedPrice,
          unlockedAt: fsMod.serverTimestamp(),
          expiresAtMs,
          updatedAt: fsMod.serverTimestamp(),
        });
      }
      setTrafficSyncStatus('connected');
      return { ok: true, ymid, mode, rewardEventType, expiresAtMs };
    } catch (err) {
      handleTrafficFirestoreError(err);
      return { ok: false, error: err && err.message ? err.message : 'Write failed' };
    }
  }

  async function subscribeAdUnlock(ymid, callback) {
    if (typeof callback !== 'function') return () => {};
    const safeYmid = String(ymid || '').trim();
    if (!/^ymid_[a-zA-Z0-9_.\-]{5,75}$/.test(safeYmid)) {
      callback(null);
      return () => {};
    }
    const bundle = await getFirestoreBundle();
    if (!bundle) {
      callback(null);
      return () => {};
    }
    const { fsMod, db } = bundle;
    try {
      return fsMod.onSnapshot(
        fsMod.doc(db, 'ad_unlocks', safeYmid),
        (snap) => {
          setTrafficSyncStatus('connected');
          if (!snap.exists()) {
            callback(null);
            return;
          }
          const data = snap.data() || {};
          const toIso = (v) =>
            v && typeof v.toDate === 'function' ? v.toDate().toISOString() : (typeof v === 'string' ? v : '');
          callback({
            ...data,
            unlockedAtIso: toIso(data.unlockedAt),
            updatedAtIso: toIso(data.updatedAt),
          });
        },
        (err) => {
          handleTrafficFirestoreError(err);
          callback(null);
        }
      );
    } catch (err) {
      handleTrafficFirestoreError(err);
      callback(null);
      return () => {};
    }
  }

  window.ADMxTVPortal = {
    routeUrl,
    mountPortalChrome,
    showPortalToast,
    formatNumber,
    formatBytes,
    classifyAssetPlatform,
    assetPriorityScore,
    registerGuestVisitOnce,
    recordAppDownload,
    fetchLiveMetrics,
    subscribeLiveMetrics,
    trackTrafficEvent,
    emitLiveEventLog,
    subscribeLiveEventLogs,
    fetchTrafficMetrics,
    subscribeTrafficMetrics,
    fetchRecentActivityBuckets,
    subscribeRecentActivityBuckets,
    getTrafficSyncStatus,
    subscribeTrafficSyncStatus,
    computeBounceRatePct,
    getUtcBucketInfo,
    getRecentBucketInfos,
    fetchGitHubReleasesSummary,
    fetchStatusFeed,
    fetchStreamStatusFeed,
    fetchChangeLogsFeed,
    fetchAbSupProfile,
    probeBrowserEndpoint,
    mergeCombinedMetrics,
    initLegalLanguageSwitcher,
    copyContactEmail,
    recordAdUnlock,
    subscribeAdUnlock,
  };
})();
