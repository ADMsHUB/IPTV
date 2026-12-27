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

const I18N = {
  bn: {
    back: 'ফিরে যান',
    subtitle: 'অ্যাকাউন্ট ও সিকিউরিটি সেন্টার',
    sign_out: 'সাইন আউট',
    loading_title: 'আপনার স্থায়ী ADMxTV অ্যাকাউন্ট লোড হচ্ছে…',
    loading_sub: 'প্রোভাইডার, ইউজারনেম ও সিকিউরিটি অবস্থা যাচাই করা হচ্ছে।',
    guest_title: 'অ্যাকাউন্ট পরিচালনা করতে সাইন ইন করুন',
    guest_desc: 'আপনার Email, Google, Telegram এবং ইউনিক @username সবই একটি স্থায়ী ADMxTV UID-এর অধীনে যুক্ত থাকে।',
    guest_cta: 'সাইন ইন / অ্যাকাউন্ট তৈরি',
    open_web: 'Web Player খুলুন',
    reauth_title: 'নিরাপত্তার জন্য পুনরায় যাচাই প্রয়োজন',
    reauth_desc: 'প্রোভাইডার যুক্ত, স্থানান্তর, মার্জ বা ডিভাইস সাইন-আউট করার আগে বর্তমান অ্যাকাউন্ট যাচাই করুন।',
    verify_now: 'যাচাই করুন',
    overview_title: 'অ্যাকাউন্ট পরিচিতি',
    overview_sub: 'সব লগইন মেথড ও সার্ভিস আপনার একটি স্থায়ী Firebase UID-এর অধীনে।',
    email_unverified: 'ইমেইল যাচাই বাকি',
    display_name_lbl: 'প্রদর্শিত নাম (Display Name)',
    save_name: 'নাম সংরক্ষণ',
    username_title: 'ইউনিক ইউজারনেম',
    username_rule_desc: 'অ্যাকাউন্ট তৈরির সাথে সাথে ৮-অক্ষরের রেন্ডম ইউজারনেম পাওয়া যায়। তৈরির ৭২ ঘণ্টা পর নিজের পছন্দমতো ইউজারনেম নিতে পারবেন; এরপর পরিবর্তনে ঠিক ৯৯ দিন : ৯ ঘণ্টা : ৯ মিনিট : ৯ সেকেন্ড সময় লাগবে।',
    username_input_lbl: 'ইউজারনেম',
    claim_username: 'ইউজারনেম সংরক্ষণ',
    update_username: 'ইউজারনেম পরিবর্তন',
    connections_title: 'লগইন মেথড ও কানেক্টেড সার্ভিস',
    connections_sub: 'প্রোভাইডার আগে থেকেই অন্য অ্যাকাউন্টে যুক্ত থাকলে নিরাপদ ট্রান্সফার বা ডেটা মার্জ পপআপ স্বয়ংক্রিয়ভাবে চালু হবে।',
    login_methods_head: 'লগইন মেথড (Authentication Providers)',
    connected_services_head: 'কানেক্টেড সার্ভিস (External Integrations)',
    email_lbl: 'Email ও Password',
    google_lbl: 'Google অ্যাকাউন্ট',
    tg_lbl: 'Telegram বট কানেকশন',
    send_verify: 'ভেরিফিকেশন পাঠান',
    reset_pwd: 'পাসওয়ার্ড রিসেট',
    i_verified: 'যাচাই সম্পন্ন',
    connect_google: 'Google যুক্ত করুন',
    connect_tg: 'Telegram যুক্ত করুন',
    disconnect: 'ডিসকানেক্ট',
    tg_ready: 'একবার ব্যবহারযোগ্য Telegram যাচাইকরণ লিংক প্রস্তুত',
    tg_wait_desc: 'অফিসিয়াল ADMxTV বট খুলে Start চাপুন। এটি অন্য অ্যাকাউন্টে যুক্ত থাকলে স্বয়ংক্রিয়ভাবে Conflict ও Merge পপআপ চলে আসবে।',
    copy_cmd: 'কমান্ড কপি',
    open_bot: 'বট খুলুন',
    check_now: 'এখনই যাচাই',
    sessions_title: 'সক্রিয় সেশন',
    sessions_sub: 'বর্তমান ডিভাইস দেখুন এবং অন্য ডিভাইস থেকে সাইন আউট করুন।',
    current_device: 'বর্তমান ডিভাইস',
    this_device: 'এই ডিভাইস',
    revoke_others: 'অন্য ডিভাইস সাইন আউট',
    safety_title: 'সুরক্ষা নীতিমালা (v2.0)',
    safety_sub: 'সব নিয়ম সার্ভার-সাইডে কঠোরভাবে প্রয়োগ করা হয়।',
    rule1: 'প্রতিটি অ্যাকাউন্ট তৈরিতে স্বয়ংক্রিয় UID ও ৮-অক্ষরের রেন্ডম ইউজারনেম দেওয়া হয়।',
    rule2: 'তৈরির ৭২ ঘণ্টা পর প্রথম কাস্টম ইউজারনেম; এরপর পরিবর্তনে ৯৯দ : ৯ঘ : ৯মি : ৯সে বিরতি।',
    rule3: 'একই প্রোভাইডার অন্য অ্যাকাউন্টে থাকলে Transfer অথবা Merge পপআপ দেখানো হয়।',
    rule4: 'Rewards ও Watch Streak কখনো সাধারণ যোগ করা হয় না—লেজার ও তারিখ ধরে ডুপ্লিকেট বাদ দেওয়া হয়।',
    rule5: 'মাইগ্রেশন ধাপে ধাপে লক ও রিকভারি রেকর্ডসহ সম্পন্ন হয় এবং অডিট লগ সংরক্ষিত থাকে।',
    danger_title: 'অ্যাকাউন্ট মুছে ফেলা',
    danger_sub: 'স্থায়ীভাবে অ্যাকাউন্ট মুছে ফেললে ইউজারনেম মুক্ত হবে এবং সব ডেটা মুছে যাবে।',
    delete_account: 'অ্যাকাউন্ট ডিলিট',
    studio_title: 'ADMxTV Playlist Studio',
    studio_sub: 'আপনার নিজস্ব M3U / M3U8 প্লেলিস্ট তৈরি, ইমপোর্ট, ভ্যালিডেট ও পাবলিশ করুন।',
    studio_open: 'Studio খুলুন',
    studio_loading: 'প্লেলিস্ট তালিকা লোড হচ্ছে…',
    cancel: 'বাতিল',
    confirm: 'নিশ্চিত করুন',
    connected: 'যুক্ত আছে',
    not_connected: 'যুক্ত নেই',
    verify_required: 'যাচাই প্রয়োজন',
    conflict_title_prefix: 'বিদ্যমান অ্যাকাউন্ট শনাক্ত হয়েছে',
    conflict_desc: 'এই প্রোভাইডারটি ইতিমধ্যেই অন্য একটি ADMxTV অ্যাকাউন্টের সাথে যুক্ত আছে। মার্জ না করে শুধু প্রোভাইডার সরালে পুরোনো অ্যাকাউন্টের তথ্য আলাদা থাকবে এবং এই মেথডে পুরোনো অ্যাকাউন্টে ঢুকতে পারবেন না।',
    current_acc: 'বর্তমান অ্যাকাউন্ট (NEW_UID)',
    old_acc: 'পুরোনো অ্যাকাউন্ট (OLD_UID)',
    merge_checkbox_title: 'পুরোনো অ্যাকাউন্টের তথ্য আমার বর্তমান অ্যাকাউন্টে মার্জ করুন',
    merge_checkbox_desc: 'টিক দিলে Favorites, Watch Streak, Rewards ও Settings ডুপ্লিকেট বাদ দিয়ে নতুন অ্যাকাউন্টে চলে আসবে এবং পুরোনো অ্যাকাউন্ট Retired/Merged হিসেবে সংরক্ষিত থাকবে।',
    transfer_btn: 'Transfer / এগিয়ে যান',
    merge_confirm_title: 'ডেটা মার্জ নিশ্চিত করুন (ধাপ ২/২)',
    merge_confirm_body: 'পুরোনো অ্যাকাউন্টের যোগ্য তথ্য লেজার/তারিখ ভিত্তিক ডুপ্লিকেট বাদ দিয়ে বর্তমান UID-তে আনা হবে (রিওয়ার্ড কখনো ডাবল কাউন্ট হবে না)। বর্তমান ইউজারনেম ও UID অপরিবর্তিত থাকবে এবং পুরোনো অ্যাকাউন্ট আলাদাভাবে আর সক্রিয় থাকবে না।',
    confirm_merge_btn: 'হ্যাঁ, মার্জ ও ট্রান্সফার করুন',
    only_login_warn: 'সতর্কতা: এটি পুরোনো অ্যাকাউন্টের একমাত্র লগইন মেথড! মার্জ না করে সরালে পুরোনো অ্যাকাউন্ট লক হয়ে যাবে।',
    only_login_options: 'আপনি চাইলে: (১) উপরের Merge বক্সে টিক দিন, (২) বাতিল করে আগে পুরোনো অ্যাকাউন্টে রিকভারি মেথড যোগ করুন, অথবা (৩) নিচে LOCK লিখে পুরোনো অ্যাকাউন্ট লক করার অনুমতি দিন।',
    type_lock_lbl: 'পুরোনো অ্যাকাউন্ট লক করতে LOCK লিখুন',
    wait_72h_label: 'কাস্টম ইউজারনেম আনলক হতে বাকি:',
    cooldown_99d_label: 'পুনরায় ইউজারনেম পরিবর্তনে বাকি:',
    day_u: 'দিন',
    hour_u: 'ঘণ্টা',
    min_u: 'মিনিট',
    sec_u: 'সেকেন্ড',
    no_email: 'ইমেইল যুক্ত নেই (Telegram-ভিত্তিক অ্যাকাউন্ট)',
    registered_on: 'তৈরির তারিখ:'
  },
  en: {
    back: 'Back',
    subtitle: 'Account & Security Center',
    sign_out: 'Sign Out',
    loading_title: 'Loading your permanent ADMxTV account…',
    loading_sub: 'Checking providers, username eligibility, and security status.',
    guest_title: 'Sign in to manage your account',
    guest_desc: 'Your Email, Google, Telegram, and unique @username all connect under one permanent ADMxTV UID.',
    guest_cta: 'Sign In / Create Account',
    open_web: 'Open Web Player',
    reauth_title: 'Verification required for security changes',
    reauth_desc: 'Verify your current sign-in before linking, transferring, merging providers, or revoking devices.',
    verify_now: 'Verify Account',
    overview_title: 'Account Overview',
    overview_sub: 'All login methods and services share one permanent Firebase UID.',
    email_unverified: 'Email Unverified',
    display_name_lbl: 'Display Name',
    save_name: 'Save Name',
    username_title: 'Unique Username',
    username_rule_desc: 'Every account receives an automatic 8-character random username. You can pick a custom username 72 hours after creation; subsequent changes require waiting exactly 99 days : 9 hours : 9 minutes : 9 seconds.',
    username_input_lbl: 'Username',
    claim_username: 'Save Username',
    update_username: 'Update Username',
    connections_title: 'Login Methods & Connected Services',
    connections_sub: 'If a provider already belongs to another account, the universal transfer & optional merge popup opens automatically.',
    login_methods_head: 'Login Methods (Authentication Providers)',
    connected_services_head: 'Connected Services (External Integrations)',
    email_lbl: 'Email & Password',
    google_lbl: 'Google Account',
    tg_lbl: 'Telegram Bot Connection',
    send_verify: 'Send Verification',
    reset_pwd: 'Reset Password',
    i_verified: 'I Verified',
    connect_google: 'Connect Google',
    connect_tg: 'Connect Telegram',
    disconnect: 'Disconnect',
    tg_ready: 'Single-use Telegram verification link ready',
    tg_wait_desc: 'Open the official ADMxTV Bot and press Start. If already linked to another account, the Conflict & Merge popup will appear automatically.',
    copy_cmd: 'Copy Command',
    open_bot: 'Open Bot',
    check_now: 'Check Now',
    sessions_title: 'Active Sessions',
    sessions_sub: 'Review this device and revoke older sessions on other devices.',
    current_device: 'Current Device',
    this_device: 'THIS DEVICE',
    revoke_others: 'Sign Out Other Devices',
    safety_title: 'Protection Rules (v2.0)',
    safety_sub: 'All safeguards are strictly enforced server-side.',
    rule1: 'Every account automatically gets a permanent UID and an 8-character random username.',
    rule2: 'First custom username unlocks after 72 hours; subsequent changes take 99d : 9h : 9m : 9s.',
    rule3: 'Existing provider conflicts trigger a universal Transfer or Optional Merge popup.',
    rule4: 'Rewards & Watch Streaks are deduplicated by ledger/date—never naively doubled.',
    rule5: 'Migrations run in locked, recoverable stages with complete audit logging.',
    danger_title: 'Delete Account',
    danger_sub: 'Permanently deleting removes your profile, releases your @username, and deletes synced data.',
    delete_account: 'Delete Account',
    studio_title: 'ADMxTV Playlist Studio',
    studio_sub: 'Create, import, validate, and publish your own shareable M3U / M3U8 playlists.',
    studio_open: 'Open Studio',
    studio_loading: 'Loading your playlists…',
    cancel: 'Cancel',
    confirm: 'Confirm',
    connected: 'Connected',
    not_connected: 'Not Connected',
    verify_required: 'Verification Required',
    conflict_title_prefix: 'Existing Account Detected',
    conflict_desc: 'This provider is already connected to another ADMxTV account. Moving it without merging keeps old account data separate, and you may lose access to the old account through this login method.',
    current_acc: 'Current Account (NEW_UID)',
    old_acc: 'Existing Account (OLD_UID)',
    merge_checkbox_title: "I want to merge the old account's data into my current ADMxTV account.",
    merge_checkbox_desc: 'If checked, eligible Favorites, Watch Streaks, Rewards, and Settings consolidate without duplicates, and the old account is retired as Merged.',
    transfer_btn: 'Continue / Transfer Provider',
    merge_confirm_title: 'Confirm Data Merge (Step 2/2)',
    merge_confirm_body: 'Eligible records from the old account will consolidate into your current UID using ledger/date deduplication (rewards are never double-counted). Your current UID and username remain unchanged and the old account will be retired.',
    confirm_merge_btn: 'Yes, Merge & Transfer',
    only_login_warn: "Warning: This is the old account's only login method! Transferring without merge will lock it.",
    only_login_options: 'You can: (1) check Merge above, (2) cancel and add a recovery method first, or (3) type LOCK below to acknowledge locking the old account.',
    type_lock_lbl: 'Type LOCK to allow locking the old account',
    wait_72h_label: 'Custom username unlocks in:',
    cooldown_99d_label: 'Next username change in:',
    day_u: 'd',
    hour_u: 'h',
    min_u: 'm',
    sec_u: 's',
    no_email: 'No email attached (Telegram-only account)',
    registered_on: 'Registered:'
  }
};

let currentLang = (() => {
  try {
    return localStorage.getItem('admxtv_account_lang') === 'en' ? 'en' : 'bn';
  } catch (_) {
    return 'bn';
  }
})();

const t = (key) => (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;

let apiBase = DEFAULT_API_BASE;
let auth = null;
let currentUser = null;
let accountState = null;
let usernameCheckTimer = null;
let usernameCountdownTimer = null;
let lastUsernameCheckOk = false;
let serverOffsetMs = 0;
let activeTgLinkToken = '';
let tgPollTimer = null;
let tgCountdownTimer = null;
let tgExpiresAtMs = 0;
let toastTimer = null;

const el = (id) => document.getElementById(id);

function escapeHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applyLanguage(lang) {
  currentLang = lang === 'en' ? 'en' : 'bn';
  document.documentElement.lang = currentLang;
  try { localStorage.setItem('admxtv_account_lang', currentLang); } catch (_) {}
  el('langBtnBn').classList.toggle('active', currentLang === 'bn');
  el('langBtnEn').classList.toggle('active', currentLang === 'en');
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    if (key) node.textContent = t(key);
  });
  if (accountState) renderAccount(accountState);
}

function showToast(message, kind = '') {
  const node = el('toast');
  if (!node) return;
  node.textContent = message;
  node.className = `ac-toast show${kind ? ` ${kind}` : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 4000);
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

async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, { cache: 'no-store', signal: controller ? controller.signal : undefined });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function loadFirebaseWebConfig() {
  const host = (location.hostname || '').toLowerCase();
  const isFile = location.protocol === 'file:';
  const candidates = [
    isFile ? './firebase-config.json' : '/firebase-config.json',
    `${DEFAULT_API_BASE}/web-config`
  ];
  if (host.endsWith('.web.app') || host.endsWith('.firebaseapp.com')) {
    candidates.unshift('/__/firebase/init.json');
  } else {
    candidates.push('https://livefyiptv.web.app/__/firebase/init.json');
  }
  for (const url of candidates) {
    const json = await fetchJsonWithTimeout(url, 4500);
    if (!json) continue;
    if (json.streakApiUrl) {
      apiBase = String(json.streakApiUrl).replace(/\/+$/, '');
    }
    const key = typeof json.apiKey === 'string' ? json.apiKey.trim() : '';
    if (isValidApiKey(key)) {
      return { ...FIREBASE_BASE_CONFIG, ...json, apiKey: key, authDomain: 'livefyiptv.firebaseapp.com' };
    }
  }
  return null;
}

function getSafeRelativePath(raw) {
  const s = String(raw || '').trim();
  if (!s || !s.startsWith('/') || s.startsWith('//') || s.includes('\\')) return '';
  return s;
}

function setBackDestination() {
  const params = new URLSearchParams(location.search);
  const nextPath = getSafeRelativePath(params.get('next'));
  const from = params.get('from') || '';
  const lp = String(location.pathname || '').toLowerCase();
  const backLink = el('backLink');
  if (backLink) {
    if (nextPath) backLink.href = nextPath;
    else if (from === 'tg' || lp.startsWith('/tg/')) backLink.href = '/TG/';
    else if (from === 'home' || from === '/') backLink.href = '/';
    else backLink.href = '/WEB/';
  }
  // Keep guest Sign In CTA returning cleanly to the current account route (/WEB/account, /TG/account, or /account)
  const returnPath = getSafeRelativePath(`${location.pathname || '/account'}${location.search || ''}`) || '/account';
  const guestCta = document.querySelector('#guestState a.ac-btn.primary');
  if (guestCta) {
    guestCta.href = `${location.protocol === 'file:' ? './auth.html' : '/auth.html'}?next=${encodeURIComponent(returnPath)}`;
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

function openModal({ title, body, confirmText = t('confirm'), confirmClass = 'primary', extraHtml = '', wide = false, onConfirm, onCancel }) {
  const backdrop = el('actionModal');
  const card = el('actionModalCard');
  card.classList.toggle('wide', Boolean(wide));
  el('modalTitle').textContent = title;
  el('modalBody').textContent = body;
  const extra = el('modalExtra');
  extra.innerHTML = extraHtml || '';
  const confirmBtn = el('modalConfirmBtn');
  confirmBtn.textContent = confirmText;
  confirmBtn.className = `ac-btn ${confirmClass} compact`;
  confirmBtn.disabled = false;
  confirmBtn.classList.remove('ac-hidden');

  const close = () => {
    backdrop.classList.add('ac-hidden');
    extra.innerHTML = '';
    confirmBtn.onclick = null;
    if (typeof onCancel === 'function') onCancel();
  };
  el('modalCancelBtn').textContent = t('cancel');
  el('modalCancelBtn').onclick = close;
  confirmBtn.onclick = async () => {
    confirmBtn.disabled = true;
    try {
      const shouldClose = await onConfirm(extra, { confirmBtn, close });
      if (shouldClose !== false) {
        backdrop.classList.add('ac-hidden');
        extra.innerHTML = '';
        confirmBtn.onclick = null;
      }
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
    return new Date(Number(ms)).toLocaleString(currentLang === 'bn' ? 'bn-BD' : 'en-US');
  } catch (_) {
    return '';
  }
}

function formatRemaining(ms) {
  const totalSec = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d} ${t('day_u')} : ${pad(h)} ${t('hour_u')} : ${pad(m)} ${t('min_u')} : ${pad(s)} ${t('sec_u')}`;
}

function sanitizeHttps(url) {
  try {
    const u = new URL(String(url || ''));
    return u.protocol === 'https:' ? u.href : '';
  } catch (_) {
    return '';
  }
}

function setPill(node, text, tone = '') {
  if (!node) return;
  node.textContent = text;
  node.className = `ac-pill${tone ? ` ${tone}` : ''}`;
}

async function promptReauth() {
  if (!currentUser) return false;
  const providerIds = (currentUser.providerData || []).map((p) => p.providerId);
  if (providerIds.includes('google.com')) {
    try {
      await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
      await currentUser.getIdToken(true);
      showToast(currentLang === 'bn' ? 'অ্যাকাউন্ট যাচাই সম্পন্ন!' : 'Account verified!', 'ok');
      await refreshAccount(true);
      return true;
    } catch (err) {
      showToast(err.code === 'auth/popup-closed-by-user' ? 'Cancelled.' : (err.message || 'Verification failed.'), 'err');
      return false;
    }
  }
  if (providerIds.includes('password') && currentUser.email) {
    return new Promise((resolve) => {
      openModal({
        title: t('verify_now'),
        body: `${currentUser.email}`,
        confirmText: t('verify_now'),
        confirmClass: 'primary',
        extraHtml: `<div class="ac-field"><label for="reauthPwdInput">Password</label><input type="password" id="reauthPwdInput" class="ac-input" autocomplete="current-password"></div>`,
        onConfirm: async (container) => {
          const pwd = (container.querySelector('#reauthPwdInput') || {}).value || '';
          if (!pwd) throw new Error('Enter your password.');
          await reauthenticateWithCredential(currentUser, EmailAuthProvider.credential(currentUser.email, pwd));
          await currentUser.getIdToken(true);
          showToast(currentLang === 'bn' ? 'অ্যাকাউন্ট যাচাই সম্পন্ন!' : 'Account verified!', 'ok');
          await refreshAccount(true);
          resolve(true);
        },
        onCancel: () => resolve(false)
      });
    });
  }
  openModal({
    title: t('verify_now'),
    body: currentLang === 'bn'
      ? 'নিরাপত্তার জন্য Telegram দিয়ে পুনরায় সাইন ইন করুন।'
      : 'Please sign in again with Telegram to refresh your verification window.',
    confirmText: t('guest_cta'),
    confirmClass: 'tg',
    onConfirm: async () => {
      const returnPath = getSafeRelativePath(`${location.pathname || '/account'}${location.search || ''}`) || '/account';
      location.href = `${location.protocol === 'file:' ? './auth.html' : '/auth.html'}?next=${encodeURIComponent(returnPath)}`;
    }
  });
  return false;
}

function stopUsernameCountdown() {
  clearInterval(usernameCountdownTimer);
  usernameCountdownTimer = null;
}

function startUsernameCountdown(info) {
  stopUsernameCountdown();
  const box = el('usernameCountdownBox');
  const txt = el('usernameCountdownText');
  const unameInput = el('usernameInput');
  const saveBtn = el('saveUsernameBtn');
  const cooldownPill = el('usernameCooldownPill');

  if (!info || info.canChange) {
    box.classList.add('ac-hidden');
    unameInput.disabled = false;
    setPill(cooldownPill, info && info.isRandom ? (currentLang === 'bn' ? 'কাস্টম নেম নিন' : 'UNLOCKED') : (currentLang === 'bn' ? 'পরিবর্তনযোগ্য' : 'CHANGEABLE'), 'ok');
    return;
  }

  box.classList.remove('ac-hidden');
  unameInput.disabled = true;
  saveBtn.disabled = true;
  const labelPrefix = info.mode === 'initial_wait' ? t('wait_72h_label') : t('cooldown_99d_label');
  setPill(cooldownPill, info.mode === 'initial_wait' ? '72H WAIT' : '99D:9H:9M:9S', 'warn');

  const tick = () => {
    const serverNow = Date.now() + serverOffsetMs;
    const rem = Math.max(0, Number(info.unlockAtMs || 0) - serverNow);
    txt.textContent = `${labelPrefix} ${formatRemaining(rem)}`;
    if (rem <= 0) {
      stopUsernameCountdown();
      refreshAccount();
    }
  };
  tick();
  usernameCountdownTimer = setInterval(tick, 1000);
}

function renderAccount(data) {
  accountState = data;
  if (data.serverTimeMs) {
    serverOffsetMs = Number(data.serverTimeMs) - Date.now();
  }
  const profile = data.profile || {};
  const conns = Array.isArray(data.connections) ? data.connections : [];
  const activeProviders = Array.isArray(data.activeProviders) ? data.activeProviders : [];
  const unameInfo = profile.usernameInfo || {};

  el('profileDisplayName').textContent = profile.displayName || currentUser.displayName || 'ADMxTV Viewer';
  el('displayNameInput').value = profile.displayName || currentUser.displayName || '';
  el('profileUidText').textContent = profile.uid || currentUser.uid;
  el('profileEmailText').textContent = profile.email || currentUser.email || t('no_email');
  el('profileCreatedText').textContent = profile.createdAtMs ? `${t('registered_on')} ${formatDateTime(profile.createdAtMs)}` : '';

  const avatar = el('profileAvatar');
  const safePhoto = sanitizeHttps(profile.photoURL || currentUser.photoURL);
  avatar.innerHTML = safePhoto
    ? `<img src="${safePhoto}" alt="Profile photo" referrerpolicy="no-referrer">`
    : '<i class="fas fa-user" aria-hidden="true"></i>';

  const unamePill = el('profileUsernamePill');
  const unameTypePill = el('profileUsernameTypePill');
  if (profile.username) {
    unamePill.textContent = `@${profile.username}`;
    unamePill.classList.remove('ac-hidden');
    unameTypePill.textContent = unameInfo.isRandom ? (currentLang === 'bn' ? 'রেন্ডম ৮-অক্ষর' : 'AUTO 8-CHAR') : (currentLang === 'bn' ? 'কাস্টম' : 'CUSTOM');
    unameTypePill.className = `ac-pill${unameInfo.isRandom ? '' : ' ok'}`;
    if (!el('usernameInput').value) el('usernameInput').value = profile.username;
  } else {
    unamePill.classList.add('ac-hidden');
  }

  el('emailVerifyPill').classList.toggle('ac-hidden', !(profile.email && !profile.emailVerified));

  const st = String(profile.status || 'active').toUpperCase();
  setPill(el('accountStatusPill'), st, st === 'ACTIVE' ? 'ok' : (st === 'MERGED' ? 'warn' : 'err'));
  setPill(el('activeMethodCountPill'), `${activeProviders.length} ACTIVE`, activeProviders.length >= 2 ? 'ok' : 'cyan');

  el('reauthBanner').classList.toggle('ac-hidden', data.recentAuthOk !== false);

  const saveLabel = el('saveUsernameBtn').querySelector('span');
  if (saveLabel) saveLabel.textContent = unameInfo.isRandom ? t('claim_username') : t('update_username');
  startUsernameCountdown(unameInfo);

  // Connections
  const emailConn = conns.find((c) => c.provider === 'email') || {};
  const googleConn = conns.find((c) => c.provider === 'google.com') || {};
  const tgConn = conns.find((c) => c.provider === 'telegram') || {};

  // Email
  const emailStatusPill = el('emailStatusPill');
  if (emailConn.status === 'connected') {
    setPill(emailStatusPill, t('connected'), 'ok');
    el('emailConnDetail').textContent = emailConn.email || '';
    el('verifyEmailBtn').classList.add('ac-hidden');
    el('refreshEmailBtn').classList.add('ac-hidden');
    el('resetPasswordBtn').classList.toggle('ac-hidden', !emailConn.email);
  } else if (emailConn.status === 'verification_required') {
    setPill(emailStatusPill, t('verify_required'), 'warn');
    el('emailConnDetail').textContent = `${emailConn.email} — ${t('email_unverified')}`;
    el('verifyEmailBtn').classList.remove('ac-hidden');
    el('refreshEmailBtn').classList.remove('ac-hidden');
    el('resetPasswordBtn').classList.remove('ac-hidden');
  } else {
    setPill(emailStatusPill, t('not_connected'), '');
    el('emailConnDetail').textContent = t('no_email');
    el('verifyEmailBtn').classList.add('ac-hidden');
    el('refreshEmailBtn').classList.add('ac-hidden');
    el('resetPasswordBtn').classList.add('ac-hidden');
  }

  // Google
  const googleConnected = googleConn.status === 'connected';
  setPill(el('googleStatusPill'), googleConnected ? t('connected') : t('not_connected'), googleConnected ? 'ok' : '');
  el('googleConnDetail').textContent = googleConnected
    ? (googleConn.email || 'Google linked')
    : (currentLang === 'bn' ? 'এক ক্লিকে সাইন ইন করতে Google যুক্ত করুন।' : 'Link Google for fast one-tap sign-in.');
  el('connectGoogleBtn').classList.toggle('ac-hidden', googleConnected);
  const discGoogleBtn = el('disconnectGoogleBtn');
  discGoogleBtn.classList.toggle('ac-hidden', !googleConnected);
  discGoogleBtn.disabled = !googleConn.canDisconnect;

  // Telegram Bot Service
  const tgConnected = tgConn.status === 'connected';
  setPill(el('tgStatusPill'), tgConnected ? t('connected') : t('not_connected'), tgConnected ? 'ok' : '');
  if (tgConnected) {
    const label = tgConn.telegramUsername ? `@${tgConn.telegramUsername}` : (tgConn.telegramUserId ? `ID ${tgConn.telegramUserId}` : 'Connected');
    el('tgConnDetail').textContent = `${label}`;
    stopTelegramPolling();
    el('tgLinkBox').classList.add('ac-hidden');
  } else {
    el('tgConnDetail').textContent = currentLang === 'bn'
      ? 'অফিসিয়াল ADMxTV বটের মাধ্যমে নিরাপদে যুক্ত করুন।'
      : 'Verify securely through the official ADMxTV Telegram Bot.';
  }
  el('connectTgBtn').classList.toggle('ac-hidden', tgConnected);
  const discTgBtn = el('disconnectTgBtn');
  discTgBtn.classList.toggle('ac-hidden', !tgConnected);
  discTgBtn.disabled = !tgConn.canDisconnect;

  el('sessionsRevokedMeta').textContent = profile.sessionsRevokedAtMs
    ? `${currentLang === 'bn' ? 'সর্বশেষ রিভোক:' : 'Last revoked:'} ${formatDateTime(profile.sessionsRevokedAtMs)}`
    : '';
}

async function refreshAccount(forceTokenRefresh = false) {
  const [profileRes, sessionsRes] = await Promise.all([
    apiFetch('/api/account/profile', {}, forceTokenRefresh),
    apiFetch('/api/account/sessions', {}, false).catch(() => null)
  ]);
  renderAccount(profileRes);
  if (sessionsRes && Array.isArray(sessionsRes.sessions) && sessionsRes.sessions[0]) {
    const s = sessionsRes.sessions[0];
    el('currentDeviceSummary').textContent = `${s.provider || 'firebase'} • ${s.deviceSummary || ''}`;
  }
}

async function loadAccountStudioSummary() {
  const listEl = el('accountStudioList');
  if (!listEl || !currentUser) return;
  try {
    const res = await apiFetch('/api/playlists', {}, false);
    const items = Array.isArray(res && res.playlists) ? res.playlists : [];
    if (!items.length) {
      listEl.innerHTML = `<div class="ac-session-item">
        <div>
          <strong>${escapeHtml(currentLang === 'bn' ? 'এখনো কোনো নিজস্ব প্লেলিস্ট নেই' : 'No custom playlists yet')}</strong>
          <small>${escapeHtml(currentLang === 'bn' ? 'নতুন M3U / M3U8 প্লেলিস্ট তৈরি করতে Studio খুলুন।' : 'Open Studio to build or import your first M3U / M3U8 playlist.')}</small>
        </div>
        <a href="/Studio/" class="ac-btn secondary compact">${escapeHtml(t('studio_open'))}</a>
      </div>`;
      return;
    }

    listEl.innerHTML = items.slice(0, 6).map((p) => {
      const pid = escapeHtml(p.id || '');
      const name = escapeHtml(p.name || 'Untitled Playlist');
      const chCount = Number(p.channelCount || 0);
      const st = String(p.status || 'draft');
      const vis = String(p.visibility || 'public');
      const pillClass = st === 'published' ? 'ok' : (st === 'disabled' ? 'err' : 'warn');
      const feedUrl = p.urls && p.urls.m3u ? String(p.urls.m3u) : '';
      const webHref = feedUrl
        ? `/WEB/?playlist=${encodeURIComponent(feedUrl)}&name=${encodeURIComponent(p.name || '')}`
        : '/WEB/';
      return `
        <div class="ac-session-item">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong>${name}</strong>
              <span class="ac-pill ${pillClass}">${escapeHtml(st.toUpperCase())}</span>
              <span class="ac-pill cyan">${escapeHtml(vis)}</span>
              <span class="ac-pill">${chCount} ${escapeHtml(currentLang === 'bn' ? 'চ্যানেল' : 'ch')}</span>
            </div>
            ${feedUrl ? `<small style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(feedUrl)}</small>` : ''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${st === 'published' && feedUrl ? `<a href="${escapeHtml(webHref)}" class="ac-btn secondary compact">${escapeHtml(currentLang === 'bn' ? 'চালান' : 'Play')}</a>` : ''}
            <a href="/Studio/?id=${encodeURIComponent(p.id || '')}" class="ac-btn secondary compact">${escapeHtml(currentLang === 'bn' ? 'সম্পাদনা' : 'Edit')}</a>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    listEl.innerHTML = `<small style="color:var(--muted);">${escapeHtml((err && err.message) || 'Could not load playlists.')}</small>`;
  }
}

// =====================================================================
// Universal Account Conflict & Merge Popup (Works for ALL Providers!)
// =====================================================================
function renderAccountCompareCard(acc, roleClass, labelText) {
  const methods = (acc.loginMethods || []).join(', ') || (acc.telegramBotConnected ? 'telegram' : '—');
  const uname = acc.username ? `@${escapeHtml(acc.username)}` : '—';
  return `
    <div class="ac-compare-card ${roleClass}">
      <span class="tag">${escapeHtml(labelText)}</span>
      <strong>${escapeHtml(acc.displayName || 'ADMxTV Viewer')} (${uname})</strong>
      <div class="ac-compare-meta">UID: ${escapeHtml(acc.uid)}</div>
      ${acc.emailMasked ? `<div class="ac-compare-meta">${escapeHtml(acc.emailMasked)}</div>` : ''}
      <div class="ac-compare-stats">
        <span class="ac-pill">${escapeHtml(methods)}</span>
        <span class="ac-pill cyan">Fav: ${Number(acc.favoritesCount || 0)}</span>
        <span class="ac-pill ok">Streak: ${Number(acc.currentStreak || 0)}d</span>
        ${acc.hasActiveAdFree ? `<span class="ac-pill ok">Ad-Free</span>` : ''}
      </div>
    </div>
  `;
}

function showConflictMigrationPopup({ provider, providerLabel, proof, conflictData }) {
  const cur = conflictData.currentAccount || {};
  const old = conflictData.existingAccount || {};
  const hasOtherLogin = Boolean(conflictData.oldAccountHasOtherLogin);
  const idemKey = `ui_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  const extraHtml = `
    <div class="ac-compare-grid">
      ${renderAccountCompareCard(cur, 'new', t('current_acc'))}
      ${renderAccountCompareCard(old, 'old', t('old_acc'))}
    </div>
    <label class="ac-merge-check" for="conflictMergeCheckbox">
      <input type="checkbox" id="conflictMergeCheckbox">
      <div>
        <strong>${escapeHtml(t('merge_checkbox_title'))}</strong>
        <div style="font-size:12px;color:var(--muted);margin-top:2px;">${escapeHtml(t('merge_checkbox_desc'))}</div>
      </div>
    </label>
    ${!hasOtherLogin ? `
      <div class="ac-warn-box" id="onlyLoginWarnBox">
        <strong><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> ${escapeHtml(t('only_login_warn'))}</strong>
        <span>${escapeHtml(t('only_login_options'))}</span>
        <div class="ac-field" id="lockConfirmWrap">
          <label for="lockConfirmInput">${escapeHtml(t('type_lock_lbl'))}</label>
          <input type="text" id="lockConfirmInput" class="ac-input" placeholder="LOCK" autocomplete="off">
        </div>
      </div>
    ` : ''}
  `;

  openModal({
    wide: true,
    title: `${t('conflict_title_prefix')} (${providerLabel})`,
    body: t('conflict_desc'),
    confirmText: t('transfer_btn'),
    confirmClass: 'primary',
    extraHtml,
    onConfirm: async (container) => {
      const mergeChecked = Boolean((container.querySelector('#conflictMergeCheckbox') || {}).checked);
      const lockText = String((container.querySelector('#lockConfirmInput') || {}).value || '').trim();

      if (!mergeChecked && !hasOtherLogin && lockText.toUpperCase() !== 'LOCK') {
        throw new Error(currentLang === 'bn'
          ? 'হয় Merge বক্সে টিক দিন, অথবা পুরোনো অ্যাকাউন্ট লক করতে LOCK লিখুন।'
          : 'Check Merge above, or type LOCK to acknowledge locking the old account.');
      }

      if (mergeChecked) {
        // Step 2: Explicit second confirmation when merging account data
        setTimeout(() => {
          openModal({
            wide: true,
            title: t('merge_confirm_title'),
            body: t('merge_confirm_body'),
            confirmText: t('confirm_merge_btn'),
            confirmClass: 'primary',
            extraHtml: `
              <div class="ac-stage-bar" id="migStageBar">
                <span class="ac-stage-pill active">VERIFIED</span>
                <span class="ac-stage-pill">MIGRATING</span>
                <span class="ac-stage-pill">VALIDATING</span>
                <span class="ac-stage-pill">COMMITTED</span>
              </div>
            `,
            onConfirm: async (c2) => {
              await runMigrationRequest({ provider, proof, mergeData: true, allowLockSource: false, confirmLockText: '', idempotencyKey: idemKey, stageContainer: c2 });
            }
          });
        }, 40);
        return true;
      }

      await runMigrationRequest({
        provider,
        proof,
        mergeData: false,
        allowLockSource: !hasOtherLogin,
        confirmLockText: lockText,
        idempotencyKey: idemKey,
        stageContainer: container
      });
      return true;
    }
  });
}

async function runMigrationRequest({ provider, proof, mergeData, allowLockSource, confirmLockText, idempotencyKey, stageContainer }) {
  const pills = stageContainer ? stageContainer.querySelectorAll('.ac-stage-pill') : [];
  if (pills.length >= 2) {
    pills[0].className = 'ac-stage-pill done';
    pills[1].className = 'ac-stage-pill active';
  }
  const res = await apiFetch('/api/account/providers/migrate', {
    method: 'POST',
    body: { provider, proof, mergeData, allowLockSource, confirmLockText, idempotencyKey }
  });
  if (pills.length >= 4) {
    pills.forEach((p) => { p.className = 'ac-stage-pill done'; });
  }
  stopTelegramPolling();
  el('tgLinkBox').classList.add('ac-hidden');
  const stats = res.categoryStats || {};
  const msg = mergeData
    ? (currentLang === 'bn'
      ? `মার্জ সফল! Favorites +${(stats.favorites && stats.favorites.added) || 0}, Unique Streak Days ${(stats.streakHistory && stats.streakHistory.total) || 0}, Rewards ডুপ্লিকেট বাদ দেওয়া হয়েছে।`
      : `Merge complete! Favorites +${(stats.favorites && stats.favorites.added) || 0}, Unique Streak Days ${(stats.streakHistory && stats.streakHistory.total) || 0}, Rewards deduplicated.`)
    : (currentLang === 'bn'
      ? 'প্রোভাইডার সফলভাবে আপনার বর্তমান স্থায়ী অ্যাকাউন্টে স্থানান্তর হয়েছে!'
      : 'Provider transferred to your current permanent account!');
  showToast(msg, 'ok');
  showBanner(
    currentLang === 'bn' ? 'মাইগ্রেশন সম্পন্ন' : 'Migration Complete',
    msg,
    'ok'
  );
  await refreshAccount(true);
}

function handleSensitiveError(err) {
  if (err && err.code === 'REAUTH_REQUIRED') {
    showBanner(t('reauth_title'), err.message, '', t('verify_now'), () => promptReauth());
    promptReauth();
    return true;
  }
  if (err && err.code === 'EMAIL_NOT_VERIFIED') {
    showBanner(t('email_unverified'), err.message, '', t('send_verify'), () => sendVerificationMail());
    return true;
  }
  return false;
}

async function sendVerificationMail() {
  if (!currentUser) return;
  try {
    await sendEmailVerification(currentUser);
    showToast(currentLang === 'bn' ? 'ভেরিফিকেশন ইমেইল পাঠানো হয়েছে।' : 'Verification email sent!', 'ok');
  } catch (err) {
    showToast(err.message || 'Could not send email.', 'err');
  }
}

async function handleUsernameCheck(raw) {
  const hint = el('usernameHint');
  const suggBox = el('usernameSuggestions');
  const saveBtn = el('saveUsernameBtn');
  const cleaned = String(raw || '').trim().replace(/^@+/, '');

  if (!cleaned) {
    hint.textContent = '';
    hint.className = 'ac-hint';
    suggBox.classList.add('ac-hidden');
    saveBtn.disabled = true;
    lastUsernameCheckOk = false;
    return;
  }
  if (accountState && accountState.profile && accountState.profile.username && cleaned === accountState.profile.username) {
    hint.textContent = `@${cleaned}`;
    hint.className = 'ac-hint ok';
    suggBox.classList.add('ac-hidden');
    saveBtn.disabled = true;
    lastUsernameCheckOk = false;
    return;
  }

  try {
    const res = await apiFetch(`/api/account/username/check?username=${encodeURIComponent(cleaned)}`);
    if (res.available) {
      hint.textContent = currentLang === 'bn' ? `@${res.username} খালি আছে!` : `@${res.username} is available!`;
      hint.className = 'ac-hint ok';
      suggBox.classList.add('ac-hidden');
      saveBtn.disabled = false;
      lastUsernameCheckOk = true;
    } else {
      hint.textContent = res.error || 'Unavailable';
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
    hint.textContent = err.message || 'Check failed';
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

async function checkTelegramTokenStatus() {
  if (!currentUser || !activeTgLinkToken) return;
  try {
    const res = await apiFetch(`/api/account/telegram/link-status?token=${encodeURIComponent(activeTgLinkToken)}`);
    if (res.status === 'connected') {
      stopTelegramPolling();
      el('tgLinkBox').classList.add('ac-hidden');
      showToast(currentLang === 'bn' ? 'Telegram সফলভাবে যুক্ত হয়েছে!' : 'Telegram connected!', 'ok');
      await refreshAccount(true);
    } else if (res.status === 'conflict_detected') {
      stopTelegramPolling();
      el('tgLinkBox').classList.add('ac-hidden');
      showConflictMigrationPopup({
        provider: 'telegram',
        providerLabel: 'Telegram',
        proof: { linkToken: activeTgLinkToken },
        conflictData: res
      });
    } else if (res.status === 'expired') {
      stopTelegramPolling();
      el('tgTimerPill').textContent = 'EXPIRED';
    }
  } catch (_) {}
}

function startTelegramPolling() {
  stopTelegramPolling();
  tgCountdownTimer = setInterval(() => {
    const leftSec = Math.max(0, Math.floor((tgExpiresAtMs - Date.now()) / 1000));
    el('tgTimerPill').textContent = `${String(Math.floor(leftSec / 60)).padStart(2, '0')}:${String(leftSec % 60).padStart(2, '0')}`;
    if (leftSec <= 0) {
      stopTelegramPolling();
      el('tgTimerPill').textContent = 'EXPIRED';
    }
  }, 1000);
  tgPollTimer = setInterval(() => {
    if (Date.now() >= tgExpiresAtMs) {
      stopTelegramPolling();
      return;
    }
    checkTelegramTokenStatus();
  }, 3000);
}

function bindEvents() {
  el('langBtnBn').onclick = () => applyLanguage('bn');
  el('langBtnEn').onclick = () => applyLanguage('en');

  el('topSignOutBtn').onclick = async () => {
    stopTelegramPolling();
    stopUsernameCountdown();
    await signOut(auth);
    location.href = '/';
  };

  el('copyUidBtn').onclick = async () => {
    const uidText = el('profileUidText').textContent || '';
    if (!uidText || uidText === '—') return;
    try {
      await navigator.clipboard.writeText(uidText);
      showToast('UID copied.', 'ok');
    } catch (_) {}
  };

  el('reauthNowBtn').onclick = () => promptReauth();

  el('profileEditForm').onsubmit = async (e) => {
    e.preventDefault();
    const displayName = el('displayNameInput').value.trim();
    if (displayName.length < 2) {
      showToast(currentLang === 'bn' ? 'কমপক্ষে ২ অক্ষরের নাম দিন।' : 'Name must be at least 2 characters.', 'err');
      return;
    }
    el('saveProfileBtn').disabled = true;
    try {
      await apiFetch('/api/account/profile', { method: 'PATCH', body: { displayName } });
      await updateProfile(currentUser, { displayName }).catch(() => {});
      showToast(currentLang === 'bn' ? 'নাম আপডেট হয়েছে।' : 'Display name updated.', 'ok');
      await refreshAccount();
    } catch (err) {
      showToast(err.message || 'Update failed.', 'err');
    } finally {
      el('saveProfileBtn').disabled = false;
    }
  };

  el('usernameInput').addEventListener('input', (e) => {
    clearTimeout(usernameCheckTimer);
    el('saveUsernameBtn').disabled = true;
    lastUsernameCheckOk = false;
    usernameCheckTimer = setTimeout(() => handleUsernameCheck(e.target.value), 300);
  });

  el('usernameForm').onsubmit = async (e) => {
    e.preventDefault();
    const username = el('usernameInput').value.trim().replace(/^@+/, '');
    if (!username || !lastUsernameCheckOk) return;
    el('saveUsernameBtn').disabled = true;
    try {
      await apiFetch('/api/account/username', { method: 'POST', body: { username } });
      showToast(currentLang === 'bn' ? `@${username} সফলভাবে সেট হয়েছে! পরবর্তী পরিবর্তন ৯৯দ:৯ঘ:৯মি:৯সে পর।` : `@${username} saved! Next change available in 99d:9h:9m:9s.`, 'ok');
      await refreshAccount();
    } catch (err) {
      showToast(err.message || 'Failed.', 'err');
      if (err.code === 'USERNAME_INITIAL_WAIT' || err.code === 'USERNAME_COOLDOWN') {
        await refreshAccount();
      } else {
        handleUsernameCheck(username);
      }
    }
  };

  el('verifyEmailBtn').onclick = () => sendVerificationMail();
  el('refreshEmailBtn').onclick = async () => {
    await currentUser.reload();
    await currentUser.getIdToken(true);
    await refreshAccount(true);
  };
  el('resetPasswordBtn').onclick = async () => {
    if (!currentUser.email) return;
    try {
      await sendPasswordResetEmail(auth, currentUser.email);
      showToast(currentLang === 'bn' ? 'পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।' : 'Password reset email sent.', 'ok');
    } catch (err) {
      showToast(err.message || 'Error', 'err');
    }
  };

  // Connect Google with universal credential-already-in-use Conflict Popup!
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
      showToast(currentLang === 'bn' ? 'Google অ্যাকাউন্ট সফলভাবে যুক্ত হয়েছে!' : 'Google linked!', 'ok');
      hideBanner();
      await refreshAccount(true);
    } catch (err) {
      if (handleSensitiveError(err)) return;
      if (err && err.code === 'auth/credential-already-in-use') {
        const cred = GoogleAuthProvider.credentialFromError(err);
        const googleIdToken = cred && cred.idToken ? cred.idToken : '';
        if (googleIdToken) {
          try {
            const check = await apiFetch('/api/account/providers/conflict-check', {
              method: 'POST',
              body: { provider: 'google.com', proof: { googleIdToken } }
            });
            if (check && check.conflict) {
              showConflictMigrationPopup({
                provider: 'google.com',
                providerLabel: 'Google',
                proof: { googleIdToken },
                conflictData: check
              });
              return;
            }
          } catch (checkErr) {
            showToast(checkErr.message || 'Could not inspect conflict.', 'err');
          }
        }
        showBanner(
          currentLang === 'bn' ? 'বিদ্যমান Google অ্যাকাউন্ট শনাক্ত হয়েছে' : 'Existing Google Account Detected',
          currentLang === 'bn'
            ? 'এই Google অ্যাকাউন্টটি অন্য ADMxTV অ্যাকাউন্টে যুক্ত আছে। দয়া করে আবার চেষ্টা করুন বা সাপোর্টে যোগাযোগ করুন।'
            : 'This Google account is already linked to another ADMxTV account.',
          'err'
        );
      } else if (err && err.code !== 'auth/popup-closed-by-user') {
        showToast(err.message || 'Could not link Google.', 'err');
      }
    } finally {
      btn.disabled = false;
    }
  };

  el('disconnectGoogleBtn').onclick = () => {
    openModal({
      title: currentLang === 'bn' ? 'Google ডিসকানেক্ট করবেন?' : 'Disconnect Google Account?',
      body: currentLang === 'bn' ? 'অন্য সক্রিয় লগইন মেথডটি অক্ষুণ্ণ থাকবে।' : 'Your remaining active login method keeps your account accessible.',
      confirmText: t('disconnect'),
      confirmClass: 'danger-solid',
      onConfirm: async () => {
        try {
          await apiFetch('/api/account/google', { method: 'DELETE' });
          const hasGoogleFb = (currentUser.providerData || []).some((p) => p.providerId === 'google.com');
          if (hasGoogleFb && (currentUser.providerData || []).length > 1) {
            await unlink(currentUser, 'google.com').catch(() => {});
          }
          await currentUser.getIdToken(true);
          showToast(currentLang === 'bn' ? 'Google ডিসকানেক্ট হয়েছে।' : 'Google disconnected.', 'ok');
          await refreshAccount(true);
        } catch (err) {
          if (handleSensitiveError(err)) return true;
          throw err;
        }
      }
    });
  };

  el('connectTgBtn').onclick = async () => {
    const btn = el('connectTgBtn');
    btn.disabled = true;
    try {
      const res = await apiFetch('/api/account/telegram/link', { method: 'POST' });
      activeTgLinkToken = res.token;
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
      showToast(currentLang === 'bn' ? 'লিংক প্রস্তুত! Telegram বট খুলে Start চাপুন।' : 'Link ready! Open the Telegram bot and press Start.', 'ok');
    } catch (err) {
      if (handleSensitiveError(err)) return;
      showToast(err.message || 'Could not start Telegram linking.', 'err');
    } finally {
      btn.disabled = false;
    }
  };

  el('copyTgCodeBtn').onclick = async () => {
    try {
      await navigator.clipboard.writeText(el('tgDeepLinkCode').textContent || '');
      showToast(currentLang === 'bn' ? 'কমান্ড কপি হয়েছে।' : 'Command copied.', 'ok');
    } catch (_) {}
  };

  el('checkTgLinkNowBtn').onclick = () => checkTelegramTokenStatus();

  el('disconnectTgBtn').onclick = () => {
    openModal({
      title: currentLang === 'bn' ? 'Telegram ডিসকানেক্ট করবেন?' : 'Disconnect Telegram Bot?',
      body: currentLang === 'bn' ? 'পরে আবার যুক্ত করতে পারবেন।' : 'You can re-link Telegram anytime.',
      confirmText: t('disconnect'),
      confirmClass: 'danger-solid',
      onConfirm: async () => {
        try {
          await apiFetch('/api/account/telegram', { method: 'DELETE' });
          showToast(currentLang === 'bn' ? 'Telegram ডিসকানেক্ট হয়েছে।' : 'Telegram disconnected.', 'ok');
          await refreshAccount(true);
        } catch (err) {
          if (handleSensitiveError(err)) return true;
          throw err;
        }
      }
    });
  };

  el('revokeSessionsBtn').onclick = () => {
    openModal({
      title: t('revoke_others'),
      body: currentLang === 'bn'
        ? 'অন্য সব ব্রাউজার ও অ্যাপের পুরোনো সেশন রিভোক করা হবে।'
        : 'All older sessions on other devices will be signed out.',
      confirmText: t('revoke_others'),
      confirmClass: 'danger-solid',
      onConfirm: async () => {
        try {
          await apiFetch('/api/account/sessions/revoke', { method: 'POST' });
          showToast(currentLang === 'bn' ? 'অন্য ডিভাইস সাইন আউট করা হয়েছে।' : 'Other devices signed out.', 'ok');
          await refreshAccount();
        } catch (err) {
          if (handleSensitiveError(err)) return true;
          throw err;
        }
      }
    });
  };

  el('openDeleteAccountBtn').onclick = () => {
    openModal({
      title: t('delete_account'),
      body: currentLang === 'bn'
        ? 'নিশ্চিত করতে নিচের ঘরে DELETE লিখুন।'
        : 'Type DELETE below to permanently delete your account and release your username.',
      confirmText: t('delete_account'),
      confirmClass: 'danger-solid',
      extraHtml: `<div class="ac-field"><label for="deleteConfirmInput">DELETE</label><input type="text" id="deleteConfirmInput" class="ac-input" placeholder="DELETE" autocomplete="off"></div>`,
      onConfirm: async (container) => {
        const val = ((container.querySelector('#deleteConfirmInput') || {}).value || '').trim();
        if (val !== 'DELETE') throw new Error('Type DELETE in uppercase.');
        await apiFetch('/delete-account-data', { method: 'POST' });
        await deleteUser(currentUser).catch(async (err) => {
          if (err && err.code === 'auth/requires-recent-login') {
            await promptReauth();
            throw new Error('Verify your account and try again.');
          }
          throw err;
        });
        location.href = '/';
      }
    });
  };
}

function showGuestFallback(errorMessage = '') {
  const loading = el('loadingState');
  const guest = el('guestState');
  const workspace = el('accountWorkspace');
  const signOutBtn = el('topSignOutBtn');
  if (loading) loading.classList.add('ac-hidden');
  if (workspace) workspace.classList.add('ac-hidden');
  if (signOutBtn) signOutBtn.classList.add('ac-hidden');
  if (guest) guest.classList.remove('ac-hidden');
  if (errorMessage) showToast(errorMessage, 'err');
}

async function init() {
  try {
    applyLanguage(currentLang);
    setBackDestination();
    bindEvents();
  } catch (err) {
    showGuestFallback((err && err.message) || 'UI initialization failed.');
    return;
  }

  let authResolved = false;
  const safetyTimer = setTimeout(() => {
    if (!authResolved) {
      showGuestFallback(
        currentLang === 'bn'
          ? 'লোড হতে বেশি সময় লাগছে। নিচের বাটন থেকে সাইন ইন বা রিলোড করুন।'
          : 'Loading took too long. Sign in below or refresh the page.'
      );
    }
  }, 6000);

  try {
    const cfg = await loadFirebaseWebConfig();
    if (!cfg) {
      authResolved = true;
      clearTimeout(safetyTimer);
      showGuestFallback('Firebase config unavailable.');
      return;
    }

    const app = getApps().length > 0 ? getApp() : initializeApp(cfg);
    auth = getAuth(app);
    await Promise.race([
      setPersistence(auth, browserLocalPersistence).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 3500))
    ]);

    onAuthStateChanged(auth, async (user) => {
      authResolved = true;
      clearTimeout(safetyTimer);
      currentUser = user || null;
      el('loadingState').classList.add('ac-hidden');
      if (!currentUser) {
        stopTelegramPolling();
        stopUsernameCountdown();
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
        loadAccountStudioSummary();
      } catch (err) {
        showBanner('Load Error', err.message || 'Please refresh.', 'err');
      }
    });
  } catch (err) {
    authResolved = true;
    clearTimeout(safetyTimer);
    showGuestFallback((err && err.message) || 'Could not initialize account center.');
  }
}

init();
