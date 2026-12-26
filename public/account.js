import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  EmailAuthProvider,
  browserLocalPersistence,
  setPersistence,
  onAuthStateChanged,
  linkWithPopup,
  unlink,
  reauthenticateWithPopup,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  deleteUser
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const DEFAULT_API_BASE = 'https://ipxtv.xup.workers.dev';
const FIREBASE_BASE_CONFIG = {
  authDomain: 'livefyiptv.firebaseapp.com',
  projectId: 'gen-lang-client-0569752142',
  storageBucket: 'gen-lang-client-0569752142.firebasestorage.app',
  messagingSenderId: '393236362373',
  appId: '1:393236362373:web:bd930b5b9c1ff63bf725ec'
};

let apiBase = DEFAULT_API_BASE;
let auth = null;
let currentUser = null;
let accountState = null;
let usernameCheckTimer = null;
let lastUsernameCheckOk = false;
let tgPollTimer = null;
let tgCountdownTimer = null;
let tgExpiresAtMs = 0;
let toastTimer = null;

const el = (id) => document.getElementById(id);

function showToast(message, kind = '') {
  const node = el('toast');
  if (!node) return;
  node.textContent = message;
  node.className = `ac-toast show${kind ? ` ${kind}` : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 3600);
}

function showBanner(title, text, kind = '', actionLabel = '', onAction = null) {
  const banner = el('statusBanner');
  if (!banner) return;
  el('statusBannerTitle').textContent = title;
  el('statusBannerText').textContent = text;
  banner.className = `ac-banner${kind ? ` ${kind}` : ''}`;
  const btn = el('statusBannerAction');
  if (actionLabel && typeof onAction === 'function') {
    btn.textContent = actionLabel;
    btn.classList.remove('ac-hidden');
    btn.onclick = onAction;
  } else {
    btn.classList.add('ac-hidden');
    btn.onclick = null;
  }
}

function hideBanner() {
  const banner = el('statusBanner');
  if (banner) banner.classList.add('ac-hidden');
}

function isValidApiKey(k) {
  return /^AIza[0-9A-Za-z_-]{20,}$/.test(String(k || '').trim());
}

async function loadFirebaseWebConfig() {
  const host = (location.hostname || '').toLowerCase();
  const candidates = ['./firebase-config.json', `${DEFAULT_API_BASE}/web-config`];
  if (host.endsWith('.web.app') || host.endsWith('.firebaseapp.com')) {
    candidates.unshift('/__/firebase/init.json');
  } else {
    candidates.push('https://livefyiptv.web.app/__/firebase/init.json');
  }
  for (const url of candidates) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      const json = await res.json();
      if (json && json.streakApiUrl) {
        apiBase = String(json.streakApiUrl).replace(/\/+$/, '');
      }
      const key = json && typeof json.apiKey === 'string' ? json.apiKey.trim() : '';
      if (isValidApiKey(key)) {
        return { ...FIREBASE_BASE_CONFIG, ...json, apiKey: key, authDomain: 'livefyiptv.firebaseapp.com' };
      }
    } catch (_) {}
  }
  return null;
}

function setBackDestination() {
  const params = new URLSearchParams(location.search);
  const from = params.get('from') || '';
  const backLink = el('backLink');
  if (!backLink) return;
  if (from === 'tg') {
    backLink.href = '/TG/';
  } else if (from === 'home' || from === '/') {
    backLink.href = '/';
  } else {
    backLink.href = '/WEB/';
  }
}

async function apiFetch(path, options = {}, forceRefreshToken = false) {
  if (!currentUser) throw new Error('Please sign in first.');
  const token = await currentUser.getIdToken(forceRefreshToken);
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(`${apiBase}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response.' }));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code || '';
    err.data = data;
    throw err;
  }
  return data;
}

function openModal({ title, body, confirmText = 'Confirm', confirmClass = 'primary', extraHtml = '', onConfirm }) {
  const backdrop = el('actionModal');
  el('modalTitle').textContent = title;
  el('modalBody').textContent = body;
  const extra = el('modalExtra');
  extra.innerHTML = extraHtml || '';
  const confirmBtn = el('modalConfirmBtn');
  confirmBtn.textContent = confirmText;
  confirmBtn.className = `ac-btn ${confirmClass} compact`;
  confirmBtn.disabled = false;

  const close = () => {
    backdrop.classList.add('ac-hidden');
    extra.innerHTML = '';
    confirmBtn.onclick = null;
  };
  el('modalCancelBtn').onclick = close;
  confirmBtn.onclick = async () => {
    confirmBtn.disabled = true;
    try {
      const shouldClose = await onConfirm(extra);
      if (shouldClose !== false) close();
    } catch (err) {
      showToast(err.message || 'Action failed.', 'err');
      confirmBtn.disabled = false;
    }
  };
  backdrop.classList.remove('ac-hidden');
}

function formatDateTime(ms) {
  if (!ms || Number.isNaN(Number(ms))) return '';
  try {
    return new Date(Number(ms)).toLocaleString();
  } catch (_) {
    return '';
  }
}

function sanitizeHttps(url) {
  try {
    const u = new URL(String(url || ''));
    return u.protocol === 'https:' ? u.href : '';
  } catch (_) {
    return '';
  }
}

async function promptReauth() {
  if (!currentUser) return false;
  const providerIds = (currentUser.providerData || []).map((p) => p.providerId);
  if (providerIds.includes('google.com')) {
    try {
      const provider = new GoogleAuthProvider();
      await reauthenticateWithPopup(currentUser, provider);
      await currentUser.getIdToken(true);
      showToast('Account verified! You can now update linked identities.', 'ok');
      await refreshAccount();
      return true;
    } catch (err) {
      showToast(err.code === 'auth/popup-closed-by-user' ? 'Verification cancelled.' : (err.message || 'Could not verify with Google.'), 'err');
      return false;
    }
  }
  if (providerIds.includes('password') && currentUser.email) {
    return new Promise((resolve) => {
      openModal({
        title: 'Verify Your Current Account',
        body: `Enter the password for ${currentUser.email} to confirm this security change.`,
        confirmText: 'Verify',
        confirmClass: 'primary',
        extraHtml: `<div class="ac-field"><label for="reauthPwdInput">Current Password</label><input type="password" id="reauthPwdInput" class="ac-input" placeholder="Enter your password" autocomplete="current-password"></div>`,
        onConfirm: async (container) => {
          const pwd = (container.querySelector('#reauthPwdInput') || {}).value || '';
          if (!pwd) throw new Error('Please enter your password.');
          const cred = EmailAuthProvider.credential(currentUser.email, pwd);
          await reauthenticateWithCredential(currentUser, cred);
          await currentUser.getIdToken(true);
          showToast('Account verified!', 'ok');
          await refreshAccount();
          resolve(true);
        }
      });
      el('modalCancelBtn').addEventListener('click', () => resolve(false), { once: true });
    });
  }
  // Telegram-primary accounts sign in fresh through auth page
  openModal({
    title: 'Re-verify via Telegram',
    body: 'Please sign in again with Telegram to refresh your verification window before making identity changes.',
    confirmText: 'Open Sign In',
    confirmClass: 'tg',
    onConfirm: async () => {
      location.href = './auth.html?next=/account.html';
    }
  });
  return false;
}

function setPill(node, text, tone = '') {
  if (!node) return;
  node.textContent = text;
  node.className = `ac-pill${tone ? ` ${tone}` : ''}`;
}

function renderAccount(data) {
  accountState = data;
  const profile = data.profile || {};
  const conns = Array.isArray(data.connections) ? data.connections : [];
  const activeProviders = Array.isArray(data.activeProviders) ? data.activeProviders : [];

  el('profileDisplayName').textContent = profile.displayName || currentUser.displayName || 'ADMxTV Viewer';
  el('displayNameInput').value = profile.displayName || currentUser.displayName || '';
  el('profileUidText').textContent = profile.uid || currentUser.uid;
  el('profileEmailText').textContent = profile.email || currentUser.email || 'No email attached (Telegram-only account)';

  const avatar = el('profileAvatar');
  const safePhoto = sanitizeHttps(profile.photoURL || currentUser.photoURL);
  avatar.innerHTML = safePhoto
    ? `<img src="${safePhoto}" alt="Profile photo" referrerpolicy="no-referrer">`
    : '<i class="fas fa-user" aria-hidden="true"></i>';

  const unamePill = el('profileUsernamePill');
  if (profile.username) {
    unamePill.textContent = `@${profile.username}`;
    unamePill.classList.remove('ac-hidden');
    if (!el('usernameInput').value) {
      el('usernameInput').value = profile.username;
    }
  } else {
    unamePill.classList.add('ac-hidden');
  }

  const verifyPill = el('emailVerifyPill');
  if (profile.email && !profile.emailVerified) {
    verifyPill.classList.remove('ac-hidden');
  } else {
    verifyPill.classList.add('ac-hidden');
  }

  setPill(el('accountStatusPill'), String(profile.status || 'active').toUpperCase(), profile.status === 'suspended' ? 'err' : 'ok');
  setPill(el('activeMethodCountPill'), `${activeProviders.length} ACTIVE`, activeProviders.length >= 2 ? 'ok' : 'cyan');

  // Re-auth banner
  el('reauthBanner').classList.toggle('ac-hidden', data.recentAuthOk !== false);

  // Username cooldown
  const cooldownPill = el('usernameCooldownPill');
  const unameInput = el('usernameInput');
  const saveUnameBtn = el('saveUsernameBtn');
  if (profile.username && profile.canChangeUsername === false) {
    const daysLeft = Math.max(1, Math.ceil((Number(profile.usernameNextChangeAtMs) - Date.now()) / 86400000));
    setPill(cooldownPill, `COOLDOWN ${daysLeft}D`, 'warn');
    el('usernameHint').textContent = `Next username change available in ${daysLeft} day${daysLeft === 1 ? '' : 's'}.`;
    el('usernameHint').className = 'ac-hint warn';
    unameInput.disabled = true;
    saveUnameBtn.disabled = true;
  } else {
    setPill(cooldownPill, profile.username ? 'CHANGEABLE' : 'NOT SET', profile.username ? 'ok' : 'cyan');
    unameInput.disabled = false;
    saveUnameBtn.textContent = profile.username ? 'Update Username' : 'Claim Username';
  }

  // Connections
  const emailConn = conns.find((c) => c.provider === 'email') || {};
  const googleConn = conns.find((c) => c.provider === 'google.com') || {};
  const tgConn = conns.find((c) => c.provider === 'telegram') || {};

  // Email row
  const emailStatusPill = el('emailStatusPill');
  const verifyBtn = el('verifyEmailBtn');
  const resetBtn = el('resetPasswordBtn');
  const refreshEmailBtn = el('refreshEmailBtn');
  if (emailConn.status === 'connected') {
    setPill(emailStatusPill, emailConn.verified ? 'CONNECTED • VERIFIED' : 'CONNECTED', 'ok');
    el('emailConnDetail').textContent = emailConn.email || 'Verified email identity';
    verifyBtn.classList.add('ac-hidden');
    refreshEmailBtn.classList.add('ac-hidden');
    resetBtn.classList.toggle('ac-hidden', !emailConn.email);
  } else if (emailConn.status === 'verification_required') {
    setPill(emailStatusPill, 'VERIFICATION REQUIRED', 'warn');
    el('emailConnDetail').textContent = `${emailConn.email} — verify email before linking Telegram.`;
    verifyBtn.classList.remove('ac-hidden');
    refreshEmailBtn.classList.remove('ac-hidden');
    resetBtn.classList.remove('ac-hidden');
  } else {
    setPill(emailStatusPill, 'NOT CONNECTED', '');
    el('emailConnDetail').textContent = 'Add an email identity by signing in with Email & Password or Google.';
    verifyBtn.classList.add('ac-hidden');
    refreshEmailBtn.classList.add('ac-hidden');
    resetBtn.classList.add('ac-hidden');
  }

  // Google row
  const googleConnected = googleConn.status === 'connected';
  setPill(el('googleStatusPill'), googleConnected ? 'CONNECTED' : 'NOT CONNECTED', googleConnected ? 'ok' : '');
  el('googleConnDetail').textContent = googleConnected
    ? (googleConn.email || 'Verified Google account linked to this permanent UID.')
    : 'Link your Google account for fast one-tap sign-in.';
  el('connectGoogleBtn').classList.toggle('ac-hidden', googleConnected);
  const discGoogleBtn = el('disconnectGoogleBtn');
  discGoogleBtn.classList.toggle('ac-hidden', !googleConnected);
  discGoogleBtn.disabled = !googleConn.canDisconnect;
  discGoogleBtn.title = googleConn.canDisconnect ? 'Disconnect Google' : 'Connect another login method first to avoid lockout.';

  // Telegram row
  const tgConnected = tgConn.status === 'connected';
  setPill(el('tgStatusPill'), tgConnected ? 'CONNECTED' : 'NOT CONNECTED', tgConnected ? 'ok' : '');
  if (tgConnected) {
    const label = tgConn.telegramUsername ? `@${tgConn.telegramUsername}` : (tgConn.telegramUserId ? `Telegram ID ${tgConn.telegramUserId}` : 'Telegram account linked');
    el('tgConnDetail').textContent = `${label} • Linked to this permanent UID.`;
    stopTelegramPolling();
    el('tgLinkBox').classList.add('ac-hidden');
  } else {
    el('tgConnDetail').textContent = 'Verify securely through the official ADMxTV Telegram Bot.';
  }
  el('connectTgBtn').classList.toggle('ac-hidden', tgConnected);
  const discTgBtn = el('disconnectTgBtn');
  discTgBtn.classList.toggle('ac-hidden', !tgConnected);
  discTgBtn.disabled = !tgConn.canDisconnect;
  discTgBtn.title = tgConn.canDisconnect ? 'Disconnect Telegram' : 'Connect another login method first to avoid lockout.';

  // Sessions summary
  if (profile.sessionsRevokedAtMs) {
    el('sessionsRevokedMeta').textContent = `Last revoked other devices: ${formatDateTime(profile.sessionsRevokedAtMs)}`;
  } else {
    el('sessionsRevokedMeta').textContent = '';
  }
}

async function refreshAccount(forceTokenRefresh = false) {
  const [profileRes, sessionsRes] = await Promise.all([
    apiFetch('/api/account/profile', {}, forceTokenRefresh),
    apiFetch('/api/account/sessions', {}, false).catch(() => null)
  ]);
  renderAccount(profileRes);
  if (sessionsRes && Array.isArray(sessionsRes.sessions) && sessionsRes.sessions[0]) {
    const s = sessionsRes.sessions[0];
    el('currentDeviceSummary').textContent = `${s.provider || 'firebase'} • ${s.deviceSummary || 'Current Browser'}`;
  }
}

function handleSensitiveError(err) {
  if (err && err.code === 'REAUTH_REQUIRED') {
    showBanner('Verification required', err.message, '', 'Verify Now', () => promptReauth());
    promptReauth();
    return true;
  }
  if (err && err.code === 'EMAIL_NOT_VERIFIED') {
    showBanner('Verify your email first', err.message, '', 'Send Email', () => sendVerificationMail());
    return true;
  }
  return false;
}

async function sendVerificationMail() {
  if (!currentUser) return;
  try {
    await sendEmailVerification(currentUser);
    showToast('Verification email sent! Check your inbox and tap "I Verified".', 'ok');
  } catch (err) {
    showToast(err.message || 'Could not send verification email.', 'err');
  }
}

async function handleUsernameCheck(raw) {
  const hint = el('usernameHint');
  const suggBox = el('usernameSuggestions');
  const saveBtn = el('saveUsernameBtn');
  const cleaned = String(raw || '').trim().replace(/^@+/, '');

  if (!cleaned) {
    hint.textContent = 'Type a username to check real-time availability.';
    hint.className = 'ac-hint';
    suggBox.classList.add('ac-hidden');
    saveBtn.disabled = true;
    lastUsernameCheckOk = false;
    return;
  }

  if (accountState && accountState.profile && accountState.profile.username && cleaned.toLowerCase() === accountState.profile.username.toLowerCase() && cleaned === accountState.profile.username) {
    hint.textContent = `You already own @${cleaned}.`;
    hint.className = 'ac-hint ok';
    suggBox.classList.add('ac-hidden');
    saveBtn.disabled = true;
    lastUsernameCheckOk = false;
    return;
  }

  hint.textContent = 'Checking availability…';
  hint.className = 'ac-hint';
  try {
    const res = await apiFetch(`/api/account/username/check?username=${encodeURIComponent(cleaned)}`);
    if (res.available) {
      hint.textContent = `@${res.username} is available!`;
      hint.className = 'ac-hint ok';
      suggBox.classList.add('ac-hidden');
      saveBtn.disabled = false;
      lastUsernameCheckOk = true;
    } else {
      hint.textContent = res.error || 'That username is unavailable.';
      hint.className = 'ac-hint err';
      saveBtn.disabled = true;
      lastUsernameCheckOk = false;
      const suggestions = Array.isArray(res.suggestions) ? res.suggestions : [];
      if (suggestions.length > 0) {
        suggBox.innerHTML = '';
        suggestions.forEach((s) => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'ac-suggest-chip';
          chip.textContent = `@${s}`;
          chip.onclick = () => {
            el('usernameInput').value = s;
            handleUsernameCheck(s);
          };
          suggBox.appendChild(chip);
        });
        suggBox.classList.remove('ac-hidden');
      } else {
        suggBox.classList.add('ac-hidden');
      }
    }
  } catch (err) {
    hint.textContent = err.message || 'Could not verify username.';
    hint.className = 'ac-hint err';
    saveBtn.disabled = true;
    lastUsernameCheckOk = false;
  }
}

function stopTelegramPolling() {
  clearInterval(tgPollTimer);
  clearInterval(tgCountdownTimer);
  tgPollTimer = null;
  tgCountdownTimer = null;
}

function startTelegramPolling() {
  stopTelegramPolling();
  tgCountdownTimer = setInterval(() => {
    const leftSec = Math.max(0, Math.floor((tgExpiresAtMs - Date.now()) / 1000));
    const mm = String(Math.floor(leftSec / 60)).padStart(2, '0');
    const ss = String(leftSec % 60).padStart(2, '0');
    el('tgTimerPill').textContent = `${mm}:${ss}`;
    if (leftSec <= 0) {
      stopTelegramPolling();
      el('tgTimerPill').textContent = 'EXPIRED';
      showToast('Telegram linking code expired. Generate a new one.', 'err');
    }
  }, 1000);

  tgPollTimer = setInterval(async () => {
    if (!currentUser || Date.now() >= tgExpiresAtMs) {
      stopTelegramPolling();
      return;
    }
    try {
      const res = await apiFetch('/api/account/connections');
      const tg = (res.connections || []).find((c) => c.provider === 'telegram');
      if (tg && tg.status === 'connected') {
        stopTelegramPolling();
        showToast('Telegram account connected successfully!', 'ok');
        await refreshAccount(true);
      }
    } catch (_) {}
  }, 3500);
}

function bindEvents() {
  el('topSignOutBtn').onclick = async () => {
    stopTelegramPolling();
    await signOut(auth);
    location.href = '/';
  };

  el('copyUidBtn').onclick = async () => {
    const uidText = el('profileUidText').textContent || '';
    if (!uidText || uidText === '—') return;
    try {
      await navigator.clipboard.writeText(uidText);
      showToast('UID copied.', 'ok');
    } catch (_) {
      showToast('Copy failed. Select the UID manually.', 'err');
    }
  };

  el('reauthNowBtn').onclick = () => promptReauth();

  // Save display name
  el('profileEditForm').onsubmit = async (e) => {
    e.preventDefault();
    const displayName = el('displayNameInput').value.trim();
    if (displayName.length < 2) {
      showToast('Display name must be at least 2 characters.', 'err');
      return;
    }
    const btn = el('saveProfileBtn');
    btn.disabled = true;
    try {
      await apiFetch('/api/account/profile', { method: 'PATCH', body: { displayName } });
      await updateProfile(currentUser, { displayName }).catch(() => {});
      showToast('Display name updated.', 'ok');
      await refreshAccount();
    } catch (err) {
      showToast(err.message || 'Could not update display name.', 'err');
    } finally {
      btn.disabled = false;
    }
  };

  // Username live check
  el('usernameInput').addEventListener('input', (e) => {
    clearTimeout(usernameCheckTimer);
    el('saveUsernameBtn').disabled = true;
    lastUsernameCheckOk = false;
    usernameCheckTimer = setTimeout(() => handleUsernameCheck(e.target.value), 320);
  });

  // Save username atomically
  el('usernameForm').onsubmit = async (e) => {
    e.preventDefault();
    const username = el('usernameInput').value.trim().replace(/^@+/, '');
    if (!username || !lastUsernameCheckOk) return;
    const btn = el('saveUsernameBtn');
    btn.disabled = true;
    try {
      await apiFetch('/api/account/username', { method: 'POST', body: { username } });
      showToast(`Username @${username} saved!`, 'ok');
      await refreshAccount();
    } catch (err) {
      showToast(err.message || 'Could not save username.', 'err');
      handleUsernameCheck(username);
    }
  };

  // Email actions
  el('verifyEmailBtn').onclick = () => sendVerificationMail();
  el('refreshEmailBtn').onclick = async () => {
    await currentUser.reload();
    await currentUser.getIdToken(true);
    await refreshAccount(true);
    if (currentUser.emailVerified) {
      showToast('Email verified! You can now link Telegram.', 'ok');
      hideBanner();
    } else {
      showToast('Email is not verified yet. Open the link from your inbox.', 'err');
    }
  };
  el('resetPasswordBtn').onclick = async () => {
    if (!currentUser.email) return;
    try {
      await sendPasswordResetEmail(auth, currentUser.email);
      showToast(`Password reset email sent to ${currentUser.email}.`, 'ok');
    } catch (err) {
      showToast(err.message || 'Could not send reset email.', 'err');
    }
  };

  // Connect Google
  el('connectGoogleBtn').onclick = async () => {
    if (accountState && accountState.recentAuthOk === false) {
      const ok = await promptReauth();
      if (!ok) return;
    }
    const btn = el('connectGoogleBtn');
    btn.disabled = true;
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const linkedNow = (currentUser.providerData || []).some((p) => p.providerId === 'google.com');
      if (!linkedNow) {
        await linkWithPopup(currentUser, provider);
      }
      await currentUser.getIdToken(true);
      await apiFetch('/api/account/google/link', { method: 'POST' }, true);
      showToast('Google account linked to your permanent UID!', 'ok');
      hideBanner();
      await refreshAccount(true);
    } catch (err) {
      if (handleSensitiveError(err)) return;
      if (err && err.code === 'auth/credential-already-in-use') {
        showBanner(
          'Google Account Already In Use',
          'This Google account is already linked to a different ADMxTV account. Sign into that account instead or choose another Google account.',
          'err'
        );
      } else if (err && err.code === 'auth/popup-closed-by-user') {
        showToast('Google linking cancelled.', '');
      } else {
        showToast(err.message || 'Could not link Google account.', 'err');
      }
    } finally {
      btn.disabled = false;
    }
  };

  // Disconnect Google
  el('disconnectGoogleBtn').onclick = () => {
    openModal({
      title: 'Disconnect Google Account?',
      body: 'You will still keep your permanent ADMxTV account and other active login method(s).',
      confirmText: 'Disconnect',
      confirmClass: 'danger-solid',
      onConfirm: async () => {
        try {
          await apiFetch('/api/account/google', { method: 'DELETE' });
          const hasGoogleFb = (currentUser.providerData || []).some((p) => p.providerId === 'google.com');
          if (hasGoogleFb && (currentUser.providerData || []).length > 1) {
            await unlink(currentUser, 'google.com').catch(() => {});
          }
          await currentUser.getIdToken(true);
          showToast('Google disconnected.', 'ok');
          await refreshAccount(true);
        } catch (err) {
          if (handleSensitiveError(err)) return true;
          throw err;
        }
      }
    });
  };

  // Connect Telegram
  el('connectTgBtn').onclick = async () => {
    const btn = el('connectTgBtn');
    btn.disabled = true;
    try {
      const res = await apiFetch('/api/account/telegram/link', { method: 'POST' });
      tgExpiresAtMs = Number(res.expiresAtMs || (Date.now() + 600000));
      el('tgDeepLinkCode').textContent = `/start link_${res.token}`;
      const openBtn = el('openTgBotBtn');
      if (res.deepLink) {
        openBtn.href = res.deepLink;
        openBtn.classList.remove('ac-hidden');
      } else {
        openBtn.classList.add('ac-hidden');
      }
      el('tgLinkBox').classList.remove('ac-hidden');
      startTelegramPolling();
      showToast('Single-use Telegram link created! Open the bot to verify.', 'ok');
    } catch (err) {
      if (handleSensitiveError(err)) return;
      showToast(err.message || 'Could not start Telegram linking.', 'err');
    } finally {
      btn.disabled = false;
    }
  };

  el('copyTgCodeBtn').onclick = async () => {
    const cmd = el('tgDeepLinkCode').textContent || '';
    try {
      await navigator.clipboard.writeText(cmd);
      showToast('Bot command copied.', 'ok');
    } catch (_) {
      showToast('Could not copy command.', 'err');
    }
  };

  el('checkTgLinkNowBtn').onclick = async () => {
    await refreshAccount(true);
    const tg = ((accountState && accountState.connections) || []).find((c) => c.provider === 'telegram');
    if (tg && tg.status === 'connected') {
      showToast('Telegram verified and connected!', 'ok');
    } else {
      showToast('Waiting for you to press Start in the Telegram bot.', '');
    }
  };

  // Disconnect Telegram
  el('disconnectTgBtn').onclick = () => {
    openModal({
      title: 'Disconnect Telegram Bot?',
      body: 'You can re-link your Telegram account later from this page. Your other active login method will keep your account safe.',
      confirmText: 'Disconnect',
      confirmClass: 'danger-solid',
      onConfirm: async () => {
        try {
          await apiFetch('/api/account/telegram', { method: 'DELETE' });
          showToast('Telegram disconnected.', 'ok');
          await refreshAccount(true);
        } catch (err) {
          if (handleSensitiveError(err)) return true;
          throw err;
        }
      }
    });
  };

  // Revoke other sessions
  el('revokeSessionsBtn').onclick = () => {
    openModal({
      title: 'Sign Out Other Devices?',
      body: 'This marks all older sessions as revoked for security. You may need to sign in again on other browsers or apps.',
      confirmText: 'Revoke Other Sessions',
      confirmClass: 'danger-solid',
      onConfirm: async () => {
        try {
          await apiFetch('/api/account/sessions/revoke', { method: 'POST' });
          showToast('Other devices signed out.', 'ok');
          await refreshAccount();
        } catch (err) {
          if (handleSensitiveError(err)) return true;
          throw err;
        }
      }
    });
  };

  // Delete account
  el('openDeleteAccountBtn').onclick = () => {
    openModal({
      title: 'Permanently Delete Account?',
      body: 'This permanently deletes your ADMxTV profile, streak history, linked providers, and frees your @username. Type DELETE below to confirm.',
      confirmText: 'Delete Permanently',
      confirmClass: 'danger-solid',
      extraHtml: `<div class="ac-field"><label for="deleteConfirmInput">Type DELETE to confirm</label><input type="text" id="deleteConfirmInput" class="ac-input" placeholder="DELETE" autocomplete="off"></div>`,
      onConfirm: async (container) => {
        const val = ((container.querySelector('#deleteConfirmInput') || {}).value || '').trim();
        if (val !== 'DELETE') throw new Error('Please type DELETE in uppercase to confirm.');
        await apiFetch('/delete-account-data', { method: 'POST' });
        await deleteUser(currentUser).catch(async (err) => {
          if (err && err.code === 'auth/requires-recent-login') {
            await promptReauth();
            throw new Error('Please verify your account and try deleting again.');
          }
          throw err;
        });
        showToast('Account deleted.', 'ok');
        location.href = '/';
      }
    });
  };
}

async function init() {
  setBackDestination();
  bindEvents();
  const cfg = await loadFirebaseWebConfig();
  if (!cfg) {
    el('loadingState').classList.add('ac-hidden');
    el('guestState').classList.remove('ac-hidden');
    showToast('Firebase configuration unavailable.', 'err');
    return;
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(cfg);
  auth = getAuth(app);
  await setPersistence(auth, browserLocalPersistence).catch(() => {});

  onAuthStateChanged(auth, async (user) => {
    currentUser = user || null;
    el('loadingState').classList.add('ac-hidden');

    if (!currentUser) {
      stopTelegramPolling();
      el('accountWorkspace').classList.add('ac-hidden');
      el('topSignOutBtn').classList.add('ac-hidden');
      el('guestState').classList.remove('ac-hidden');
      return;
    }

    el('guestState').classList.add('ac-hidden');
    el('accountWorkspace').classList.remove('ac-hidden');
    el('topSignOutBtn').classList.remove('ac-hidden');

    try {
      await refreshAccount();
    } catch (err) {
      showBanner('Could not load account details', err.message || 'Please refresh and try again.', 'err');
    }
  });
}

init();
