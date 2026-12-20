/* ADMxTV Live Runtime Config Enforcer
 * Syncs admin changes from ipstv.xup.workers.dev -> ipxtv.xup.workers.dev/public-config
 * across Web, /WEB, /TG Mini App, /Status, /ADsWEB, /APPs, /auth.html, Desktop & iOS.
 */
(function () {
  'use strict';

  const API_URL = 'https://ipxtv.xup.workers.dev/public-config';
  const POLL_MS = 30000;
  const AD_LOG_KEY = 'admxtv_ad_impressions_v1';
  const CACHE_KEY = 'admxtv_public_config_cache_v1';

  const state = {
    loaded: false,
    platform: {
      maintenanceMode: false,
      maintenanceMessage: '',
      registrationEnabled: true,
      publicStatusEnabled: true,
      telegramAlertsEnabled: true,
      aiAssistantEnabled: false
    },
    ads: {
      vastEnabled: false,
      waterfallEnabled: true,
      rewardedEnabled: true,
      frequencyCapPerHour: 4,
      cooldownMinutes: 10,
      adFreeRewardMinutes: 15,
      providers: []
    },
    streak: null
  };

  function isAuthPage() {
    return /\/auth\.html$/i.test(location.pathname || '');
  }

  function isStatusPage() {
    return /\/status(\/|$)/i.test(location.pathname || '');
  }

  function isAdminPortal() {
    return (location.hostname || '').toLowerCase() === 'ipstv.xup.workers.dev';
  }

  function ensureStyles() {
    if (document.getElementById('admxtvRuntimeCfgStyle')) return;
    const style = document.createElement('style');
    style.id = 'admxtvRuntimeCfgStyle';
    style.textContent = [
      'html[data-ai-enabled="false"] [data-ai-feature],',
      'html[data-ai-enabled="false"] #aiAssistantBtn,',
      'html[data-ai-enabled="false"] #aiWidget { display: none !important; }',
      '.admxtv-rt-overlay {',
      '  position: fixed; inset: 0; z-index: 99990;',
      '  background: radial-gradient(circle at 50% 20%, #15253f 0%, #050816 68%);',
      '  color: #edf5ff; display: flex; align-items: center; justify-content: center;',
      '  padding: 24px; font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;',
      '}',
      '.admxtv-rt-card {',
      '  width: 100%; max-width: 440px; text-align: center;',
      '  background: rgba(17, 29, 48, 0.96); border: 1px solid #263750;',
      '  border-radius: 20px; padding: 28px 24px;',
      '  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);',
      '  display: flex; flex-direction: column; gap: 14px; align-items: center;',
      '}',
      '.admxtv-rt-badge {',
      '  font-size: 11px; font-weight: 800; letter-spacing: 1.6px; text-transform: uppercase;',
      '  padding: 6px 12px; border-radius: 999px; color: #f7bd61;',
      '  background: rgba(247, 189, 97, 0.14); border: 1px solid rgba(247, 189, 97, 0.35);',
      '}',
      '.admxtv-rt-card h2 { margin: 0; font-size: 22px; font-weight: 800; }',
      '.admxtv-rt-card p { margin: 0; font-size: 13.5px; color: #9db0c9; line-height: 1.5; }',
      '.admxtv-rt-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 6px; }',
      '.admxtv-rt-btn {',
      '  min-height: 42px; padding: 9px 18px; border-radius: 11px; cursor: pointer;',
      '  font-size: 13px; font-weight: 700; text-decoration: none; border: 1px solid #263750;',
      '  background: #13243a; color: #edf5ff; display: inline-flex; align-items: center; justify-content: center;',
      '}',
      '.admxtv-rt-btn.primary { background: linear-gradient(110deg, #4de2f2, #7790ff); color: #07111e; border: 0; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function removeOverlay(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function showOverlay(id, badgeText, titleText, bodyText, showAdminLink) {
    ensureStyles();
    let wrap = document.getElementById(id);
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = id;
      wrap.className = 'admxtv-rt-overlay';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      const card = document.createElement('div');
      card.className = 'admxtv-rt-card';

      const badge = document.createElement('span');
      badge.className = 'admxtv-rt-badge';
      badge.dataset.role = 'badge';

      const h2 = document.createElement('h2');
      h2.dataset.role = 'title';

      const p = document.createElement('p');
      p.dataset.role = 'msg';

      const actions = document.createElement('div');
      actions.className = 'admxtv-rt-actions';

      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'admxtv-rt-btn primary';
      retry.textContent = 'Check Again';
      retry.addEventListener('click', function () {
        refreshConfig();
      });
      actions.appendChild(retry);

      if (showAdminLink) {
        const adminA = document.createElement('a');
        adminA.className = 'admxtv-rt-btn';
        adminA.href = 'https://ipstv.xup.workers.dev/';
        adminA.rel = 'noopener';
        adminA.textContent = 'Admin Portal';
        actions.appendChild(adminA);
      }

      card.appendChild(badge);
      card.appendChild(h2);
      card.appendChild(p);
      card.appendChild(actions);
      wrap.appendChild(card);
      document.body.appendChild(wrap);
    }
    wrap.querySelector('[data-role="badge"]').textContent = badgeText;
    wrap.querySelector('[data-role="title"]').textContent = titleText;
    wrap.querySelector('[data-role="msg"]').textContent = bodyText;
  }

  function applyRegistrationSwitch() {
    const enabled = state.platform.registrationEnabled !== false;
    document.documentElement.dataset.registrationEnabled = enabled ? 'true' : 'false';
    if (!isAuthPage()) return;

    const signUpPill = document.getElementById('modeSignUp');
    const signInPill = document.getElementById('modeSignIn');
    const infoMsg = document.getElementById('infoMsg');
    if (signUpPill) {
      signUpPill.disabled = !enabled;
      signUpPill.style.opacity = enabled ? '' : '0.45';
      signUpPill.title = enabled ? '' : 'New registrations are paused by administrator.';
      if (!enabled && signUpPill.classList.contains('active') && signInPill) {
        signInPill.click();
      }
    }
    if (!enabled && infoMsg && !infoMsg.textContent) {
      infoMsg.textContent = 'New account registration is currently paused. Existing accounts can still sign in.';
    }
  }

  function applyConfig() {
    ensureStyles();
    const p = state.platform || {};
    document.documentElement.dataset.maintenanceMode = p.maintenanceMode ? 'true' : 'false';
    document.documentElement.dataset.publicStatusEnabled = p.publicStatusEnabled !== false ? 'true' : 'false';
    document.documentElement.dataset.aiEnabled = p.aiAssistantEnabled ? 'true' : 'false';
    document.documentElement.dataset.vastEnabled = state.ads && state.ads.vastEnabled ? 'true' : 'false';

    if (!isAdminPortal()) {
      if (p.maintenanceMode && !isAuthPage()) {
        removeOverlay('admxtvStatusPausedOverlay');
        showOverlay(
          'admxtvMaintenanceOverlay',
          'Maintenance Mode',
          'ADMxTV is temporarily offline',
          p.maintenanceMessage || 'We are applying scheduled updates. Please check back shortly.',
          true
        );
      } else {
        removeOverlay('admxtvMaintenanceOverlay');
        if (isStatusPage() && p.publicStatusEnabled === false) {
          showOverlay(
            'admxtvStatusPausedOverlay',
            'Access Paused',
            'Public Status Unavailable',
            'The public status page has been temporarily hidden by the administrator.',
            true
          );
        } else {
          removeOverlay('admxtvStatusPausedOverlay');
        }
      }
    }

    applyRegistrationSwitch();

    try {
      window.dispatchEvent(new CustomEvent('admxtv:config-updated', { detail: getPublicApiSnapshot() }));
    } catch (_) {}
  }

  function getAdTimestamps() {
    try {
      const raw = localStorage.getItem(AD_LOG_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      const cutoff = Date.now() - 3600 * 1000;
      return Array.isArray(arr) ? arr.filter((t) => Number.isFinite(Number(t)) && Number(t) >= cutoff) : [];
    } catch (_) {
      return [];
    }
  }

  function canShowAdNow() {
    const ads = state.ads || {};
    if (!ads.vastEnabled) return { allowed: false, reason: 'vast_disabled' };
    const list = Array.isArray(ads.providers) ? ads.providers : [];
    if (list.length === 0) return { allowed: false, reason: 'no_providers' };
    const stamps = getAdTimestamps();
    const cap = Number(ads.frequencyCapPerHour ?? 4);
    if (cap === 0 || stamps.length >= cap) return { allowed: false, reason: 'frequency_cap' };
    const cooldownMs = Number(ads.cooldownMinutes ?? 10) * 60 * 1000;
    const last = stamps.length > 0 ? Math.max(...stamps) : 0;
    if (cooldownMs > 0 && last > 0 && Date.now() - last < cooldownMs) {
      return { allowed: false, reason: 'cooldown', retryAfterMs: cooldownMs - (Date.now() - last) };
    }
    return { allowed: true, reason: 'ok' };
  }

  function recordAdImpression() {
    const next = getAdTimestamps();
    next.push(Date.now());
    try {
      localStorage.setItem(AD_LOG_KEY, JSON.stringify(next.slice(-60)));
    } catch (_) {}
  }

  function getPublicApiSnapshot() {
    return {
      loaded: state.loaded,
      platform: { ...state.platform },
      ads: { ...state.ads, providers: (state.ads.providers || []).slice() },
      streak: state.streak ? { ...state.streak } : null
    };
  }

  async function refreshConfig() {
    try {
      const res = await fetch(API_URL, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data || !data.ok) return;
      if (data.platform) state.platform = { ...state.platform, ...data.platform };
      if (data.ads) state.ads = { ...state.ads, ...data.ads };
      if (data.streak) state.streak = data.streak;
      state.loaded = true;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), platform: state.platform, ads: state.ads, streak: state.streak }));
      } catch (_) {}
      applyConfig();
    } catch (_) {
      // Keep last cached state on transient network failure
    }
  }

  // Hydrate instantly from cache so admin switches don't flash on reload
  try {
    const cachedRaw = localStorage.getItem(CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (cached && cached.platform) state.platform = { ...state.platform, ...cached.platform };
      if (cached && cached.ads) state.ads = { ...state.ads, ...cached.ads };
      if (cached && cached.streak) state.streak = cached.streak;
    }
  } catch (_) {}

  window.ADMxTVRuntimeConfig = {
    getSnapshot: getPublicApiSnapshot,
    refresh: refreshConfig,
    getActiveVastProviders: function () {
      return state.ads && state.ads.vastEnabled && Array.isArray(state.ads.providers)
        ? state.ads.providers.slice()
        : [];
    },
    canShowAdNow: canShowAdNow,
    recordAdImpression: recordAdImpression
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      applyConfig();
      refreshConfig();
    });
  } else {
    applyConfig();
    refreshConfig();
  }

  setInterval(function () {
    if (document.visibilityState === 'visible') refreshConfig();
  }, POLL_MS);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') refreshConfig();
  });
})();
