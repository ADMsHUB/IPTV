(() => {
  'use strict';

  const API_BASE = 'https://ipxtv.xup.workers.dev';
  const FIRESTORE_DB_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
  const GH_LATEST_API = 'https://api.github.com/repos/ADMsHUB/IPTV/releases/latest';
  const COMMUNITY_URL = 'https://t.me/s/ABWEBS';
  const CREATOR_URL = 'https://t.me/ABsUPs';

  const PROXY_URL = 'https://white-meadow-5b0f.sksuruj345.workers.dev';
  const LIVE_SPORTS_URL = 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u';
  const MAIN_URL = 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u';
  const MOVIES_URL = 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u';

  const PLAYLISTS = {
    live: { en: 'Live', bn: 'লাইভ', url: MAIN_URL },
    sports: { en: 'Sports', bn: 'স্পোর্টস', url: LIVE_SPORTS_URL },
    movies: { en: 'Movies', bn: 'মুভি', url: MOVIES_URL },
  };

  const DEFAULT_MILESTONES = [
    { day: 1, bonusMinutes: 15, label: '15 Min Ad-Free', enabled: true },
    { day: 3, bonusMinutes: 60, label: '1 Hour Ad-Free', enabled: true },
    { day: 7, bonusMinutes: 360, label: '6 Hours Ad-Free', enabled: true },
    { day: 14, bonusMinutes: 720, label: '12 Hours Ad-Free', enabled: true },
    { day: 30, bonusMinutes: 1440, label: '24 Hours Ad-Free', enabled: true },
  ];

  const CARD_PALETTES = ['#176c9b', '#3435a0', '#147d57', '#bb202b', '#5c267c', '#185b8a'];

  const I18N = {
    en: {
      subtitle: 'Telegram Mini App · Live',
      checking_server: 'Checking…',
      today_active: 'Active',
      hero_pill: 'LIVE TV · HLS PLAYER',
      hero_title_1: 'Live TV.',
      hero_title_2: 'Anywhere. Anytime.',
      hero_desc: 'Watch live channels, sports, movies and entertainment right inside Telegram.',
      tag_fast: 'Fast HLS Player',
      tag_hd: 'Adaptive Quality',
      open_live_tv: 'Open Live TV',
      full_web: 'Full Web ↗',
      tile_favs: 'Favorites',
      tile_streak: 'Watch Streak',
      tile_apps: 'Apps & Builds',
      tile_status: 'Server Status',
      popular_channels: 'Popular Live Channels',
      view_all: 'View All →',
      home_streak_title: 'Daily Watch Streak',
      open_streak: 'Open Streak',
      live_tv_heading: 'Live TV',
      select_to_watch: 'Tap any live channel below to start streaming',
      no_channel: 'No channel selected',
      choose_channel: 'Choose a playlist or search below',
      pl_all: 'All Channels',
      pl_sports: 'Live Sports',
      pl_movies: 'Movies & TV',
      cat_live: 'Live',
      cat_movies: 'Movies',
      cat_sports: 'Sports',
      cat_news: 'News',
      cat_ent: 'Entertainment',
      cat_kids: 'Kids',
      cat_regional: 'Regional',
      cat_favs: 'Favorites',
      cat_history: 'History',
      load_more: 'Show More Channels',
      saved_channels: 'Saved Channels',
      recently_watched: 'Recently Watched',
      clear_history: 'Clear',
      rewards_title: 'Daily Watch Streak',
      day_streak: 'Day Streak',
      longest: 'Longest',
      ad_free: 'Ad-Free',
      milestones_heading: 'Milestone Rewards',
      streak_lbl: 'Streak',
      active_days: 'Active Days',
      signin_email: 'Sign In with Email / Google',
      apps_downloads: 'Apps & Downloads',
      recommended_device: 'Recommended for your device',
      live_server_status: 'Live Server Status',
      refresh: 'Refresh',
      community_about: 'Community & Credits',
      nav_home: 'Home',
      nav_live: 'Live TV',
      nav_saved: 'Saved',
      nav_rewards: 'Rewards',
      nav_profile: 'Profile',
      watch_btn: '▶ Watch',
      playing_btn: '● Playing',
    },
    bn: {
      subtitle: 'টেলিগ্রাম মিনি অ্যাপ · লাইভ',
      checking_server: 'চেক হচ্ছে…',
      today_active: 'অ্যাক্টিভ',
      hero_pill: 'লাইভ টিভি · HLS প্লেয়ার',
      hero_title_1: 'লাইভ টিভি।',
      hero_title_2: 'যেকোনো সময়, যেকোনো জায়গায়।',
      hero_desc: 'টেলিগ্রামের ভেতরেই সরাসরি লাইভ টিভি, খেলা, মুভি ও বিনোদন উপভোগ করুন।',
      tag_fast: 'ফাস্ট HLS প্লেয়ার',
      tag_hd: 'HD রেডি',
      open_live_tv: 'লাইভ টিভি দেখুন',
      full_web: 'ফুল ওয়েব ↗',
      tile_favs: 'পছন্দ',
      tile_streak: 'ওয়াচ স্ট্রিক',
      tile_apps: 'অ্যাপস ও ডাউনলোড',
      tile_status: 'সার্ভার স্ট্যাটাস',
      popular_channels: 'জনপ্রিয় লাইভ চ্যানেল',
      view_all: 'সব দেখুন →',
      home_streak_title: 'ডেইলি ওয়াচ স্ট্রিক',
      open_streak: 'স্ট্রিক দেখুন',
      live_tv_heading: 'লাইভ টিভি',
      select_to_watch: 'দেখা শুরু করতে নিচে যেকোনো লাইভ চ্যানেলে ট্যাপ করুন',
      no_channel: 'কোনো চ্যানেল চালু নেই',
      choose_channel: 'প্লেলিস্ট বা সার্চ থেকে চ্যানেল বেছে নিন',
      pl_all: 'সব চ্যানেল',
      pl_sports: 'লাইভ স্পোর্টস',
      pl_movies: 'মুভি ও টিভি',
      cat_live: 'লাইভ',
      cat_movies: 'মুভি',
      cat_sports: 'স্পোর্টস',
      cat_news: 'সংবাদ',
      cat_ent: 'বিনোদন',
      cat_kids: 'শিশুদের',
      cat_regional: 'বাংলা',
      cat_favs: 'পছন্দ',
      cat_history: 'হিস্ট্রি',
      load_more: 'আরও চ্যানেল দেখুন',
      saved_channels: 'পছন্দের চ্যানেল',
      recently_watched: 'সম্প্রতি দেখা',
      clear_history: 'মুছুন',
      rewards_title: 'ডেইলি ওয়াচ স্ট্রিক',
      day_streak: 'দিনের স্ট্রিক',
      longest: 'সর্বোচ্চ',
      ad_free: 'Ad-Free পাস',
      milestones_heading: 'মাইলস্টোন রিওয়ার্ড',
      streak_lbl: 'স্ট্রিক',
      active_days: 'মোট দিন',
      signin_email: 'ইমেইল / গুগল দিয়ে লগইন',
      apps_downloads: 'অ্যাপস ও ডাউনলোড',
      recommended_device: 'আপনার ডিভাইসের জন্য সেরা',
      live_server_status: 'লাইভ সার্ভার স্ট্যাটাস',
      refresh: 'রিফ্রেশ',
      community_about: 'কমিউনিটি ও ডিজাইন',
      nav_home: 'হোম',
      nav_live: 'লাইভ টিভি',
      nav_saved: 'সেভড',
      nav_rewards: 'রিওয়ার্ড',
      nav_profile: 'প্রোফাইল',
      watch_btn: '▶ দেখুন',
      playing_btn: '● চলছে',
    },
  };

  const STORAGE_KEYS = {
    favs: 'admxtv_tg_favs_v1',
    recent: 'admxtv_tg_recent_v1',
    lang: 'admxtv_tg_lang_v1',
    playlist: 'admxtv_tg_playlist_v1',
    guestTimer: 'admxtv_streak_guest_timer_v1',
  };

  const PAGE_SIZE = 24;
  let currentPage = 1;
  let viewAllMode = false;
  let activePage = 'live';
  let activePlaylist = 'live';
  let activeWebCategory = 'live';
  let activeCategory = 'ALL';
  let liveChannels = [];
  let mainChannels = [];
  let movieChannels = [];
  let moviesLoaded = false;
  let allChannels = [];
  let filteredChannels = [];
  let currentChannel = null;
  let favorites = [];
  let recentHistory = [];
  let customPlaylists = [];
  let notifiedChannels = new Set();
  let lang = 'en';
  let hlsInstance = null;
  let ghLoaded = false;
  let tgHomeDash = null;
  let tgReferralUi = null;
  let tgLiveChat = null;
  let pendingHashApplied = false;
  let sortMode = 'default';
  let autoPlayEnabled = true;
  let minimalPlayerEnabled = false;
  let isCheckingHealth = false;
  let lastHealthPollMs = 0;
  let sleepEndMs = 0;
  let sleepTimerInterval = null;
  let currentStatsUnsub = null;
  const streamHealthMap = new Map();
  let streamStatusSeeded = false;
  const AUTO_PLAY_KEY = 'admxtv_tg_autoplay_v1';
  const MINIMAL_PLAYER_KEY = 'admxtv_tg_minimal_player_v1';
  const CUSTOM_PLAYLISTS_KEY = 'admxtv_tg_custom_playlists_v1';
  const NOTIFY_CHANNELS_KEY = 'admxtv_tg_notify_v1';

  // Firebase + Streak state
  let fbInitPromise = null;
  let fbAuth = null;
  let fbDb = null;
  let fsMod = null;
  let currentFbUser = null;
  let streakConfig = { minSessionSeconds: 300, weeklyFreezeLimit: 1, defaultClaimMode: 'manual', milestones: DEFAULT_MILESTONES };
  let streakDoc = null;
  let entitlementDoc = null;
  let rewardList = [];
  let serverSessionId = '';
  let serverOffsetMs = 0;
  let localActiveSec = 0;
  let checkingIn = false;
  let unsubs = [];

  // Multi-account Telegram WebApp detection & auth guard state
  let activeTelegramId = '';
  let tgAuthInFlight = false;
  let tgAuthPendingForce = false;
  let tgAuthVerifiedForId = '';
  let tgAuthRetryCount = 0;
  let tgAuthRetryTimer = null;
  let authCheckSeq = 0;
  let lastVerifiedTgMeta = null;

  const ACTIVE_TG_ID_SESSION_KEY = 'admxtv_tg_active_id_v1';
  const TG_USER_CACHE_PREFIX = 'admxtv_tg_user_v2:';

  function getTg() {
    return window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  }

  function extractInitDataFromUrl() {
    try {
      const sources = [
        String(window.location.hash || '').replace(/^#/, ''),
        String(window.location.search || '').replace(/^\?/, ''),
      ];
      for (const raw of sources) {
        if (!raw || !raw.includes('tgWebAppData=')) continue;
        const p = new URLSearchParams(raw);
        const val = p.get('tgWebAppData') || '';
        if (val && val.includes('hash=')) return val;
      }
    } catch (_) {}
    return '';
  }

  function getLiveInitData() {
    const webapp = getTg();
    if (webapp && typeof webapp.initData === 'string' && webapp.initData.trim().length > 0) {
      return webapp.initData.trim();
    }
    return extractInitDataFromUrl();
  }

  function parseUserFromInitData(initDataRaw) {
    if (!initDataRaw) return null;
    try {
      const params = new URLSearchParams(initDataRaw);
      const rawUser = params.get('user');
      if (!rawUser) return null;
      const parsed = JSON.parse(rawUser);
      if (parsed && parsed.id != null && /^[0-9]{1,20}$/.test(String(parsed.id))) {
        return parsed;
      }
    } catch (_) {}
    return null;
  }

  function getActiveTelegramUser() {
    const webapp = getTg();
    if (webapp && webapp.initDataUnsafe && webapp.initDataUnsafe.user && webapp.initDataUnsafe.user.id != null) {
      return webapp.initDataUnsafe.user;
    }
    return parseUserFromInitData(getLiveInitData());
  }

  function getActiveTelegramId() {
    const u = getActiveTelegramUser();
    const id = u && u.id != null ? String(u.id).trim() : '';
    return /^[0-9]{1,20}$/.test(id) ? id : '';
  }

  function scopedStorageKey(baseKey) {
    const tgId = activeTelegramId || getActiveTelegramId();
    return tgId ? `${baseKey}:tg_${tgId}` : baseKey;
  }

  function getCachedTgUserForId(tgId) {
    if (!tgId) return null;
    try {
      const raw = sessionStorage.getItem(`${TG_USER_CACHE_PREFIX}${tgId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && String(parsed.telegramId || '') === String(tgId) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function setCachedTgUserForId(tgId, user) {
    if (!tgId || !user) return;
    try {
      sessionStorage.setItem(`${TG_USER_CACHE_PREFIX}${tgId}`, JSON.stringify(user));
      sessionStorage.setItem(ACTIVE_TG_ID_SESSION_KEY, String(tgId));
      // Remove legacy shared key so it can never leak across accounts
      sessionStorage.removeItem('admxtv_tg_user');
    } catch (_) {}
  }

  function clearCachedTgUserForId(tgId) {
    try {
      if (tgId) sessionStorage.removeItem(`${TG_USER_CACHE_PREFIX}${tgId}`);
      sessionStorage.removeItem('admxtv_tg_user');
    } catch (_) {}
  }

  function getLastAutoVerifiedTgId() {
    try {
      return String(sessionStorage.getItem(ACTIVE_TG_ID_SESSION_KEY) || '').trim();
    } catch (_) {
      return '';
    }
  }

  const tg = getTg();

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  function haptic(type = 'light') {
    try {
      const webapp = getTg();
      if (webapp && webapp.HapticFeedback) {
        if (type === 'success' || type === 'warning' || type === 'error') {
          webapp.HapticFeedback.notificationOccurred(type);
        } else if (webapp.HapticFeedback.impactOccurred) {
          webapp.HapticFeedback.impactOccurred(type);
        }
      }
    } catch (_) {}
  }

  function notify(msg) {
    const el = document.getElementById('toast');
    if (!el || !msg) return;
    el.textContent = msg;
    el.style.display = 'block';
    haptic('light');
    clearTimeout(window.__admxtvToastTimer);
    window.__admxtvToastTimer = setTimeout(() => {
      el.style.display = 'none';
    }, 2400);
  }

  function safeUrl(raw) {
    try {
      const u = new URL(String(raw || '').trim());
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
    } catch (_) {
      return '';
    }
  }

  function openExternalUrl(url, isTelegramLink = false) {
    const clean = safeUrl(url);
    if (!clean) return;
    haptic('light');
    try {
      const webapp = getTg();
      if (webapp) {
        if (isTelegramLink && typeof webapp.openTelegramLink === 'function' && /^https:\/\/t\.me\//i.test(clean)) {
          webapp.openTelegramLink(clean);
          return;
        }
        if (typeof webapp.openLink === 'function') {
          webapp.openLink(clean);
          return;
        }
      }
    } catch (_) {}
    window.open(clean, '_blank', 'noopener,noreferrer');
  }

  function storageGet(key) {
    const localKey = scopedStorageKey(key);
    const hasTgAccount = Boolean(activeTelegramId || getActiveTelegramId());
    return new Promise((resolve) => {
      try {
        const webapp = getTg();
        if (webapp && webapp.CloudStorage && typeof webapp.CloudStorage.getItem === 'function') {
          webapp.CloudStorage.getItem(key, (err, val) => {
            if (!err && typeof val === 'string' && val.length > 0) {
              resolve(val);
              return;
            }
            try {
              const scoped = localStorage.getItem(localKey) || '';
              if (scoped) {
                resolve(scoped);
                return;
              }
              // Never fall back to unscoped shared key when an active Telegram account is known
              resolve(hasTgAccount ? '' : (localStorage.getItem(key) || ''));
            } catch (_) {
              resolve('');
            }
          });
          return;
        }
      } catch (_) {}
      try {
        const scoped = localStorage.getItem(localKey) || '';
        resolve(scoped || (hasTgAccount ? '' : (localStorage.getItem(key) || '')));
      } catch (_) {
        resolve('');
      }
    });
  }

  function storageSet(key, value) {
    const str = String(value == null ? '' : value);
    const localKey = scopedStorageKey(key);
    try { localStorage.setItem(localKey, str); } catch (_) {}
    try {
      const webapp = getTg();
      if (webapp && webapp.CloudStorage && typeof webapp.CloudStorage.setItem === 'function' && str.length <= 4000) {
        webapp.CloudStorage.setItem(key, str, () => {});
      }
    } catch (_) {}
  }

  function applyTelegramChrome() {
    const webapp = getTg();
    if (!webapp) return;
    try {
      webapp.ready();
      webapp.expand();
      if (typeof webapp.disableVerticalSwipes === 'function') webapp.disableVerticalSwipes();
      if (typeof webapp.setHeaderColor === 'function') webapp.setHeaderColor('#070d25');
      if (typeof webapp.setBackgroundColor === 'function') webapp.setBackgroundColor('#070d25');
    } catch (_) {}
  }

  function syncBackButton() {
    if (!tg || !tg.BackButton) return;
    try {
      if (activePage !== 'live') {
        tg.BackButton.show();
      } else {
        tg.BackButton.hide();
      }
    } catch (_) {}
  }

  function go(pageId, scrollTargetId = '') {
    const valid = ['home', 'live', 'saved', 'rewards', 'profile'].includes(pageId) ? pageId : 'live';
    activePage = valid;
    document.querySelectorAll('.page').forEach((p) => {
      p.classList.toggle('active', p.dataset.page === valid);
    });
    document.querySelectorAll('.nav').forEach((n) => {
      n.classList.toggle('active', n.dataset.page === valid);
    });
    syncBackButton();
    if (valid === 'home' && tgHomeDash) tgHomeDash.refresh();
    if (valid === 'saved') renderSaved();
    if (valid === 'live') renderChannels();
    if (valid === 'rewards' && tgReferralUi) tgReferralUi.refresh();
    if (valid === 'profile') {
      initDeviceSpotlight();
      pingServers();
    }
    if (scrollTargetId) {
      setTimeout(() => {
        const el = document.getElementById(scrollTargetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function applyTranslations() {
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
    const langLbl = document.getElementById('lang-label');
    if (langLbl) langLbl.textContent = lang === 'bn' ? 'বাং' : 'EN';
    const settingsLangStatus = document.getElementById('settingsLangStatus');
    if (settingsLangStatus) settingsLangStatus.textContent = lang === 'bn' ? 'বাং' : 'EN';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (k) el.textContent = t(k);
    });
    const searchEl = document.getElementById('search');
    const hdrSearchEl = document.getElementById('headerChannelSearch');
    const placeholder = lang === 'bn' ? 'চ্যানেল বা ক্যাটাগরি খুঁজুন...' : 'Search channels or categories...';
    if (searchEl) searchEl.placeholder = placeholder;
    if (hdrSearchEl) hdrSearchEl.placeholder = lang === 'bn' ? 'চ্যানেল খুঁজুন...' : 'Search channels...';
    renderPopular();
    renderChannels();
    renderSaved();
    renderStreakUi();
    updateResumeButton();
    renderContinueWatching();
    renderCustomPlaylists();
  }

  function updateAvatarSlot(el, name, photoUrl) {
    if (!el) return;
    el.textContent = '';
    const safePhoto = safeUrl(photoUrl);
    const letter = String(name || 'G').trim().charAt(0).toUpperCase() || 'G';
    if (safePhoto) {
      const img = document.createElement('img');
      img.src = safePhoto;
      img.alt = String(name || 'User');
      img.onerror = () => { el.textContent = letter; };
      el.appendChild(img);
    } else {
      el.textContent = letter;
    }
  }

  function initTelegramUserPreview() {
    const u = getActiveTelegramUser();
    if (!u) return;
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || 'Telegram User';
    const greet = document.getElementById('user-greeting');
    const pName = document.getElementById('profileName');
    const pSub = document.getElementById('profileSub');
    const hdrLbl = document.getElementById('headerAccountLabel');
    if (greet) greet.textContent = `Hello, ${(u.first_name || fullName).slice(0, 26)}!`;
    if (hdrLbl) hdrLbl.textContent = String(u.first_name || fullName).slice(0, 14);
    if (pName) pName.textContent = fullName;
    if (pSub) {
      pSub.textContent = u.username
        ? `@${u.username} · TG ${u.id}`
        : `Telegram Account · ID ${u.id}`;
    }
    updateAvatarSlot(document.getElementById('topUserAvatar'), fullName, u.photo_url);
    updateAvatarSlot(document.getElementById('profileAvatar'), fullName, u.photo_url);
  }

  function showVerifiedUser(user, badgeLabel = 'VERIFIED') {
    if (!user) return;
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    const display = fullName || user.firstName || (user.username ? `@${user.username}` : user.uid || 'Member');
    const greetName = user.firstName || display;
    const greet = document.getElementById('user-greeting');
    const pName = document.getElementById('profileName');
    const pSub = document.getElementById('profileSub');
    const badge = document.getElementById('accountBadge');
    const tgBtn = document.getElementById('btnTgSignIn');
    const hdrBtn = document.getElementById('headerAccountBtn');
    const hdrLbl = document.getElementById('headerAccountLabel');

    if (greet) greet.textContent = `Hello, ${String(greetName).slice(0, 26)}!`;
    if (hdrLbl) hdrLbl.textContent = String(greetName).slice(0, 14);
    if (hdrBtn) hdrBtn.classList.add('synced');
    if (pName) pName.textContent = display;
    if (pSub) {
      const tgLabel = user.telegramId ? `TG ${String(user.telegramId).slice(0, 20)}` : `ID ${String(user.uid || '').slice(0, 14)}`;
      pSub.textContent = user.username
        ? `@${user.username} · ${tgLabel}`
        : `Signed in · ${tgLabel}`;
    }
    if (badge) {
      badge.textContent = badgeLabel;
      badge.className = 'badge';
    }
    if (tgBtn) {
      tgBtn.textContent = lang === 'bn'
        ? 'টেলিগ্রাম অ্যাকাউন্ট রিফ্রেশ / সিংক করুন'
        : 'Refresh / Sync Active Telegram Account';
    }
    updateAvatarSlot(document.getElementById('topUserAvatar'), display, user.photoUrl);
    updateAvatarSlot(document.getElementById('profileAvatar'), display, user.photoUrl);
  }

  function parseM3u(text) {
    const lines = String(text || '').split(/\r?\n/);
    const out = [];
    const seen = new Set();
    let current = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (line.startsWith('#EXTINF')) {
        const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
        const groupMatch = line.match(/group-title="([^"]*)"/i);
        const commaIdx = line.indexOf(',');
        const name = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Channel';
        current = {
          name: name.slice(0, 80) || 'Channel',
          group: ((groupMatch && groupMatch[1]) || 'Live TV').slice(0, 40),
          logo: safeUrl(logoMatch && logoMatch[1]),
          url: '',
        };
      } else if (!line.startsWith('#') && current) {
        const url = safeUrl(line);
        if (url && !seen.has(url)) {
          seen.add(url);
          current.url = url;
          out.push(current);
        }
        current = null;
      }
    }
    return out;
  }

  function isFav(url) {
    return favorites.some((f) => f && f.url === url);
  }

  function updateFavMetrics() {
    const cnt = favorites.length;
    const pfavs = document.getElementById('pfavs');
    const favBadge = document.getElementById('favCountBadge');
    const tileFavCount = document.getElementById('tileFavCount');
    const myFavsCount = document.getElementById('myFavoritesCount');
    const curBtn = document.getElementById('btnFavCurrent');

    if (pfavs) pfavs.textContent = String(cnt);
    if (favBadge) favBadge.textContent = `${cnt} SAVED`;
    if (tileFavCount) tileFavCount.textContent = `${cnt} saved channels`;
    if (myFavsCount) myFavsCount.textContent = String(cnt);
    if (curBtn) curBtn.classList.toggle('is-active', Boolean(currentChannel && isFav(currentChannel.url)));
  }

  function toggleFav(ch) {
    if (!ch || !ch.url) return;
    haptic('light');
    const idx = favorites.findIndex((f) => f.url === ch.url);
    if (idx >= 0) {
      favorites.splice(idx, 1);
      notify(lang === 'bn' ? 'পছন্দ থেকে সরানো হয়েছে' : 'Removed from Saved');
    } else {
      favorites.unshift({
        name: ch.name,
        group: ch.group || 'Live TV',
        logo: ch.logo || '',
        url: ch.url,
      });
      favorites = favorites.slice(0, 60);
      notify(lang === 'bn' ? 'পছন্দের তালিকায় যুক্ত হয়েছে' : 'Added to Saved Channels');
    }
    storageSet(STORAGE_KEYS.favs, JSON.stringify(favorites));
    updateFavMetrics();
    updateWebCategoryCounts();
    renderPopular();
    renderChannels();
    renderSaved();
    if (fsSuggestOpen) renderFsSuggestions();
  }

  function pushRecent(ch) {
    if (!ch || !ch.url) return;
    recentHistory = recentHistory.filter((r) => r.url !== ch.url);
    recentHistory.unshift({
      name: ch.name,
      group: ch.group || 'Live TV',
      logo: ch.logo || '',
      url: ch.url,
    });
    recentHistory = recentHistory.slice(0, 12);
    storageSet(STORAGE_KEYS.recent, JSON.stringify(recentHistory));
    updateResumeButton();
    updateWebCategoryCounts();
    renderContinueWatching();
    renderSaved();
  }

  function updateResumeButton() {
    const btn = document.getElementById('btnResumeRecent');
    if (!btn) return;
    if (recentHistory.length > 0 && !currentChannel) {
      btn.textContent = `▶ ${recentHistory[0].name.slice(0, 26)}`;
      btn.hidden = false;
    } else {
      btn.hidden = true;
    }
  }

  function createHeartSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('d', 'M12 20.5s-7.5-4.7-9.3-9A5.4 5.4 0 0 1 12 6.3a5.4 5.4 0 0 1 9.3 5.2c-1.8 4.3-9.3 9-9.3 9Z');
    svg.appendChild(path);
    return svg;
  }

  function colorForName(name) {
    let sum = 0;
    const s = String(name || 'CH');
    for (let i = 0; i < s.length; i++) sum += s.charCodeAt(i);
    return CARD_PALETTES[sum % CARD_PALETTES.length];
  }

  function makeLogoBox(ch) {
    const box = document.createElement('div');
    box.className = 'chlogo';
    box.style.background = `linear-gradient(145deg, ${colorForName(ch.name)}, #090f28)`;

    const initials = String(ch.name || 'TV')
      .replace(/[^A-Za-z0-9\u0980-\u09FF ]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || 'TV';

    if (ch.logo) {
      const img = document.createElement('img');
      img.src = ch.logo;
      img.alt = ch.name;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.remove();
        box.textContent = initials;
      };
      box.appendChild(img);
    } else {
      box.textContent = initials;
    }
    return box;
  }

  function formatCompactViewerCount(count) {
    const safe = Math.max(0, Number(count) || 0);
    if (safe >= 1000000) {
      const val = safe / 1000000;
      return `${val >= 10 ? Math.floor(val) : val.toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (safe >= 1000) {
      const val = safe / 1000;
      return `${val >= 10 ? Math.floor(val) : val.toFixed(1).replace(/\.0$/, '')}K`;
    }
    return String(Math.floor(safe));
  }

  async function computeChannelStatsKey(ch) {
    const url = String((ch && ch.url) || '').trim().toLowerCase();
    const name = String((ch && ch.name) || '').trim().toLowerCase();
    const source = url || `name:${name}`;
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
      const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      return `ch_${hex.slice(0, 32)}`;
    } catch (_) {
      let h = 0;
      for (let i = 0; i < source.length; i++) h = ((h << 5) - h + source.charCodeAt(i)) | 0;
      return `ch_${Math.abs(h).toString(16).padStart(8, '0')}`;
    }
  }

  function renderViewerStatsUi(state) {
    const watchingEl = document.getElementById('statsWatchingText');
    const viewsEl = document.getElementById('statsViewsText');
    const dotEl = document.getElementById('statsLiveDot');
    const nameEl = document.getElementById('vspChannelName');
    const activeEl = document.getElementById('vspActiveViewers');
    const totalEl = document.getElementById('vspTotalViews');
    const peakEl = document.getElementById('vspPeakViewers');
    const typeEl = document.getElementById('vspMediaType');
    const footerEl = document.getElementById('vspSyncFooter');
    if (!watchingEl || !viewsEl) return;

    if (!state || state.status === 'offline') {
      watchingEl.textContent = '-- Watching';
      viewsEl.textContent = '-- Views';
      if (dotEl) dotEl.classList.add('offline');
      if (nameEl) nameEl.textContent = (currentChannel && currentChannel.name) || 'Select a channel';
      if (activeEl) activeEl.textContent = '--';
      if (totalEl) totalEl.textContent = '--';
      if (peakEl) peakEl.textContent = '--';
      if (typeEl) typeEl.textContent = (currentChannel && currentChannel.isMovie) ? 'VOD' : 'LIVE';
      if (footerEl) footerEl.textContent = (state && state.message) || 'Real-time Firestore Audience Sync';
      return;
    }

    const active = Math.max(0, Number(state.activeViewers) || 0);
    const total = Math.max(0, Number(state.totalViews) || 0);
    const peak = Math.max(active, Number(state.peakViewers) || 0);
    if (dotEl) dotEl.classList.remove('offline');
    watchingEl.textContent = `${formatCompactViewerCount(active)} Watching`;
    viewsEl.textContent = `${formatCompactViewerCount(total)} Views`;
    if (nameEl) nameEl.textContent = state.channelName || (currentChannel && currentChannel.name) || 'Channel';
    if (activeEl) activeEl.textContent = formatCompactViewerCount(active);
    if (totalEl) totalEl.textContent = formatCompactViewerCount(total);
    if (peakEl) peakEl.textContent = formatCompactViewerCount(peak);
    if (typeEl) typeEl.textContent = state.mediaType === 'movie' ? 'VOD' : 'LIVE';
    if (footerEl) footerEl.textContent = 'Real-time Firestore Audience Sync';
  }

  async function subscribeChannelStats(ch) {
    if (currentStatsUnsub) {
      try { currentStatsUnsub(); } catch (_) {}
      currentStatsUnsub = null;
    }
    if (!ch || !ch.url) {
      renderViewerStatsUi({ status: 'offline' });
      return;
    }
    renderViewerStatsUi({ status: 'offline', message: 'Syncing live counters…' });
    if (!fbDb || !fsMod) {
      await ensureFirebase();
    }
    if (!fbDb || !fsMod || !currentChannel || currentChannel.url !== ch.url) {
      renderViewerStatsUi({ status: 'offline', message: 'Audience sync unavailable' });
      return;
    }
    const key = await computeChannelStatsKey(ch);
    if (!currentChannel || currentChannel.url !== ch.url) return;
    try {
      const ref = fsMod.doc(fbDb, 'channel_stats', key);
      currentStatsUnsub = fsMod.onSnapshot(ref, (snap) => {
        if (!snap.exists()) {
          renderViewerStatsUi({
            status: 'live',
            channelName: ch.name,
            activeViewers: 0,
            totalViews: 0,
            peakViewers: 0,
            mediaType: ch.isMovie ? 'movie' : 'live',
          });
          return;
        }
        renderViewerStatsUi({ status: 'live', channelName: ch.name, ...snap.data() });
      }, () => {
        renderViewerStatsUi({ status: 'offline', message: 'Stats temporarily unavailable' });
      });
    } catch (_) {
      renderViewerStatsUi({ status: 'offline', message: 'Stats temporarily unavailable' });
    }
  }

  function updateNotifyButtonUi() {
    const btn = document.getElementById('channelNotifyBtn');
    const lbl = document.getElementById('channelNotifyLabel');
    if (!btn) return;
    const active = Boolean(currentChannel && notifiedChannels.has(currentChannel.url));
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (lbl) lbl.textContent = active ? 'Notified' : 'Notify';
  }

  function updatePlayPauseIcon(playing) {
    const icon = document.getElementById('playPauseIcon');
    if (!icon) return;
    icon.textContent = '';
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', playing ? 'M6 5h4v14H6zm8 0h4v14h-4z' : 'M8 5v14l11-7z');
    icon.appendChild(path);
  }

  function createChannelCard(ch, displayIndex = 1) {
    const isPlaying = Boolean(currentChannel && currentChannel.url === ch.url);
    const saved = isFav(ch.url);
    const health = streamHealthMap.get(ch.url) || '';

    const card = document.createElement('div');
    card.className = 'channel-item' + (isPlaying ? ' active-channel' : '');
    card.dataset.url = ch.url;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `${ch.name} (${ch.group || 'Live TV'})`);
    card.addEventListener('click', () => playChannel(ch));
    card.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        playChannel(ch);
      }
    });

    const logoWrap = document.createElement('div');
    logoWrap.className = 'channel-logo-wrap';

    const numBadge = document.createElement('span');
    numBadge.className = 'channel-number';
    numBadge.textContent = `#${displayIndex}`;
    logoWrap.appendChild(numBadge);

    const statusBadge = document.createElement('span');
    const statusCls = health === 'live' ? 'live' : health === 'offline' ? 'offline' : health === 'maintenance' ? 'maintenance' : 'checking';
    statusBadge.className = `stream-status-badge ${statusCls}`;
    const ssbDot = document.createElement('span');
    ssbDot.className = 'ssb-dot';
    const ssbTxt = document.createElement('span');
    ssbTxt.textContent = health === 'live' ? 'LIVE' : health === 'offline' ? 'OFFLINE' : health === 'maintenance' ? 'MAINT' : 'CHECK';
    statusBadge.appendChild(ssbDot);
    statusBadge.appendChild(ssbTxt);
    logoWrap.appendChild(statusBadge);

    const initials = String(ch.name || 'TV')
      .replace(/[^A-Za-z0-9\u0980-\u09FF ]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || 'TV';

    if (ch.logo) {
      const img = document.createElement('img');
      img.src = ch.logo;
      img.alt = ch.name;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.remove();
        const fb = document.createElement('span');
        fb.textContent = initials;
        logoWrap.appendChild(fb);
      };
      logoWrap.appendChild(img);
    } else {
      const fb = document.createElement('span');
      fb.textContent = initials;
      logoWrap.appendChild(fb);
    }

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'channel-fav-btn' + (saved ? ' active' : '');
    favBtn.setAttribute('aria-label', saved ? 'Remove from saved' : 'Save channel');
    favBtn.appendChild(createHeartSvg());
    favBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      toggleFav(ch);
    });
    logoWrap.appendChild(favBtn);

    const title = document.createElement('div');
    title.className = 'channel-title';
    title.textContent = ch.name;

    const grp = document.createElement('div');
    grp.className = 'channel-group';
    grp.textContent = ch.group || 'Live TV';

    card.appendChild(logoWrap);
    card.appendChild(title);
    card.appendChild(grp);

    if (isPlaying || health === 'live') {
      const strip = document.createElement('div');
      strip.className = 'channel-epg-strip';
      strip.appendChild(document.createElement('span'));
      card.appendChild(strip);
    }
    return card;
  }

  function slugifyChannelName(name) {
    return encodeURIComponent(String(name || '').trim().replace(/\s+/g, '-').toLowerCase());
  }

  function getChannelSlugFromHash() {
    const raw = String(window.location.hash || '').replace(/^#/, '').trim();
    if (!raw) return '';
    const cleaned = raw.split('&')[0];
    if (!cleaned || /^(tgWebApp|__)/i.test(cleaned)) return '';
    try {
      return decodeURIComponent(cleaned).toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    } catch (_) {
      return cleaned.toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
  }

  function findChannelByHash() {
    const query = getChannelSlugFromHash();
    if (!query) return null;
    const norm = (s) => String(s || '').toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    for (const pool of [allChannels, movieChannels]) {
      if (!Array.isArray(pool) || pool.length === 0) continue;
      const exact = pool.find((c) => c && norm(c.name) === query);
      if (exact) return exact;
      const partial = pool.find((c) => c && norm(c.name).includes(query));
      if (partial) return partial;
    }
    return null;
  }

  function syncUrlHashForChannel(ch) {
    if (!ch || !ch.name) return;
    try {
      if (/tgWebApp/i.test(String(window.location.hash || ''))) return;
      const nextHash = `#${slugifyChannelName(ch.name)}`;
      if (window.location.hash === nextHash) return;
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', nextHash);
      } else {
        window.location.hash = nextHash;
      }
    } catch (_) {}
  }

  function tryPlayChannelFromHash() {
    const match = findChannelByHash();
    if (!match) return false;
    pendingHashApplied = true;
    if (!currentChannel || currentChannel.url !== match.url) {
      playChannel(match, { updateHash: false });
    }
    return true;
  }

  function playChannel(ch, opts = {}) {
    if (!ch || !ch.url) return;
    const updateHash = opts.updateHash !== false;
    haptic('light');
    currentChannel = ch;
    pushRecent(ch);
    if (updateHash) syncUrlHashForChannel(ch);
    if (activePage !== 'live') go('live');

    const video = document.getElementById('video-player');
    const overlay = document.getElementById('player-overlay');
    const npName = document.getElementById('np-name');
    const npMeta = document.getElementById('np-meta');
    const npBadge = document.getElementById('nowPlayingBadge');
    const translateBtn = document.getElementById('liveTranslateBtn');
    const statePill = document.getElementById('streamStatePill');
    const qualPill = document.getElementById('streamQualityPill');
    const errorDisplay = document.getElementById('errorDisplay');
    const bufferingEl = document.getElementById('bufferingIndicator');

    if (npName) npName.textContent = ch.name;
    if (npMeta) npMeta.textContent = `${ch.group} · Loading stream…`;
    if (npBadge) npBadge.textContent = ch.isMovie ? 'VOD' : 'LIVE';
    if (translateBtn) translateBtn.setAttribute('href', `../WEB/#${slugifyChannelName(ch.name)}`);
    if (errorDisplay) errorDisplay.hidden = true;
    if (bufferingEl) bufferingEl.hidden = false;
    if (overlay) {
      overlay.classList.add('hidden');
      overlay.hidden = true;
    }
    if (statePill) {
      statePill.textContent = 'BUFFERING';
      statePill.className = 'stream-pill';
    }
    if (qualPill) qualPill.hidden = true;
    syncVodControlsVisibility(Boolean(ch.isMovie));
    showChannelOsd(ch);
    revealPlayerControls(true);
    closeAllPlayerMenus();
    updateFavMetrics();
    updateNotifyButtonUi();
    updateResumeButton();
    updateNowWatchingBar(ch, 'Loading stream…');
    subscribeChannelStats(ch);
    if (tgLiveChat) tgLiveChat.setChannel(ch);

    if (hlsInstance) {
      try { hlsInstance.destroy(); } catch (_) {}
      hlsInstance = null;
    }
    renderQualityMenu([]);
    renderAudioTrackMenu([]);
    renderSubtitleMenu([]);

    let recoverTries = 0;
    if (window.Hls && window.Hls.isSupported() && /\.m3u8(\?|$)/i.test(ch.url)) {
      hlsInstance = new window.Hls({ enableWorker: true, lowLatencyMode: true });
      hlsInstance.loadSource(ch.url);
      hlsInstance.attachMedia(video);
      hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, (_, data) => {
        const levels = (data && data.levels) || [];
        const maxH = levels.reduce((m, l) => Math.max(m, Number(l.height || 0)), 0);
        if (statePill) {
          statePill.textContent = ch.isMovie ? 'VOD' : 'LIVE';
          statePill.className = ch.isMovie ? 'stream-pill' : 'stream-pill live';
        }
        if (qualPill) {
          qualPill.textContent = maxH ? `${maxH}p` : 'HLS';
          qualPill.hidden = false;
        }
        if (bufferingEl) bufferingEl.hidden = true;
        if (npMeta) npMeta.textContent = `${ch.group} · ${maxH ? `${maxH}p Live` : 'Live Stream'}`;
        renderQualityMenu(levels);
        renderAudioTrackMenu(hlsInstance.audioTracks || []);
        renderSubtitleMenu(hlsInstance.subtitleTracks || []);
        video.play().catch(() => {});
      });
      hlsInstance.on(window.Hls.Events.AUDIO_TRACKS_UPDATED, (_, data) => {
        renderAudioTrackMenu((data && data.audioTracks) || []);
      });
      hlsInstance.on(window.Hls.Events.SUBTITLE_TRACKS_UPDATED, (_, data) => {
        renderSubtitleMenu((data && data.subtitleTracks) || []);
      });
      hlsInstance.on(window.Hls.Events.ERROR, (_, data) => {
        if (!data || !data.fatal) return;
        if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR && recoverTries < 2) {
          recoverTries += 1;
          hlsInstance.startLoad();
          return;
        }
        if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && recoverTries < 2) {
          recoverTries += 1;
          hlsInstance.recoverMediaError();
          return;
        }
        if (bufferingEl) bufferingEl.hidden = true;
        if (statePill) {
          statePill.textContent = 'UNAVAILABLE';
          statePill.className = 'stream-pill';
        }
        if (errorDisplay) {
          const txt = document.getElementById('errorDisplayText');
          if (txt) txt.textContent = `${ch.name} is temporarily unavailable`;
          errorDisplay.hidden = false;
        }
        if (npMeta) npMeta.textContent = 'Stream unavailable — try Next or Retry.';
      });
    } else if (video) {
      video.src = ch.url;
      video.play().catch(() => {});
      if (bufferingEl) bufferingEl.hidden = true;
      if (statePill) {
        statePill.textContent = ch.isMovie ? 'VOD' : 'LIVE';
        statePill.className = ch.isMovie ? 'stream-pill' : 'stream-pill live';
      }
      if (npMeta) npMeta.textContent = `${ch.group} · Direct Stream`;
    }

    renderPopular();
    renderChannels();
    renderUpNextQueue();
    if (fsSuggestOpen) renderFsSuggestions();
  }

  /* =========================================================
     SLIDE-UP SUGGESTED CHANNELS SHELF (Exact /WEB/ Parity)
     ========================================================= */
  let fsSuggestOpen = false;
  let fsSuggestFilter = 'suggested';
  let fsSuggestWheelCooldownUntil = 0;

  function isPlayerFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function safeSuggestLogoUrl(rawUrl) {
    const val = String(rawUrl || '').trim();
    if (!val) return '';
    if (val.startsWith('data:image/')) return val;
    try {
      const parsed = new URL(val, window.location.href);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch (_) {}
    return '';
  }

  function syncFsSuggestMount() {
    const sheet = document.getElementById('fsSuggestSheet');
    const shell = document.getElementById('playerShell');
    if (!sheet || !shell) return;
    if (isPlayerFullscreen()) {
      if (sheet.parentElement !== shell) shell.appendChild(sheet);
    } else if (sheet.parentElement !== document.body) {
      document.body.appendChild(sheet);
    }
  }

  function getFsSuggestedChannels(mode = fsSuggestFilter) {
    const activeList = filteredChannels.length > 0 ? filteredChannels : allChannels;
    const pool = [];
    const seen = new Set();
    const addPool = (arr) => {
      if (!Array.isArray(arr)) return;
      for (const ch of arr) {
        if (!ch || !ch.url || seen.has(ch.url)) continue;
        seen.add(ch.url);
        pool.push(ch);
      }
    };
    addPool(activeList);
    addPool(allChannels);
    addPool(movieChannels);

    const activeUrl = (currentChannel && currentChannel.url) || '';
    const activeGroup = String((currentChannel && currentChannel.group) || '').trim().toLowerCase();
    const activeIsMovie = Boolean(currentChannel && currentChannel.isMovie);
    const others = pool.filter((ch) => ch.url !== activeUrl);

    if (mode === 'same') {
      const same = activeGroup
        ? others.filter((ch) => String(ch.group || '').trim().toLowerCase() === activeGroup)
        : others.filter((ch) => Boolean(ch.isMovie) === activeIsMovie);
      return same.slice(0, 36);
    }
    if (mode === 'favorites') {
      const favUrls = new Set(favorites.map((f) => f.url));
      const matched = pool.filter((ch) => favUrls.has(ch.url));
      favorites.forEach((f) => {
        if (f && f.url && !seen.has(f.url)) matched.push(f);
      });
      return matched.slice(0, 36);
    }
    if (mode === 'all') {
      return pool.slice(0, 48);
    }

    const curIdx = activeList.findIndex((item) => item.url === activeUrl);
    const ranked = others.map((ch, idx) => {
      const grp = String(ch.group || '').trim().toLowerCase();
      let score = 0;
      if (activeGroup && grp === activeGroup) score += 100;
      if (Boolean(ch.isMovie) === activeIsMovie) score += 30;
      if (isFav(ch.url)) score += 25;
      if (streamHealthMap.get(ch.url) === 'live') score += 18;
      const listIdx = activeList.findIndex((item) => item.url === ch.url);
      if (listIdx >= 0 && curIdx >= 0) {
        const dist = Math.abs(listIdx - curIdx);
        if (listIdx > curIdx && dist <= 8) score += 45 - dist * 3;
        else if (dist <= 6) score += 20 - dist * 2;
      }
      return { ch, score, idx };
    });
    ranked.sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
    return ranked.slice(0, 24).map((r) => r.ch);
  }

  function renderFsSuggestions() {
    const track = document.getElementById('fsSuggestTrack');
    const countEl = document.getElementById('fsSuggestCount');
    if (!track) return;

    const items = getFsSuggestedChannels(fsSuggestFilter);
    if (countEl) countEl.textContent = String(items.length);

    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'fs-suggest-empty';
      empty.textContent = fsSuggestFilter === 'favorites'
        ? (lang === 'bn' ? 'এখনও কোনো পছন্দের চ্যানেল নেই — হার্ট আইকনে ট্যাপ করে যোগ করুন।' : 'No favorite channels yet — tap the heart icon on any channel.')
        : (lang === 'bn' ? 'এই ক্যাটাগরিতে কোনো সাজেস্টেড চ্যানেল পাওয়া যায়নি।' : 'No suggested channels available in this category.');
      track.replaceChildren(empty);
      return;
    }

    const indexPool = allChannels.length > 0 ? allChannels : filteredChannels;
    const frag = document.createDocumentFragment();
    items.forEach((ch) => {
      const realIdx = indexPool.findIndex((item) => item.url === ch.url);
      const isPlaying = Boolean(currentChannel && currentChannel.url === ch.url);
      const saved = isFav(ch.url);
      const health = streamHealthMap.get(ch.url) || '';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'fs-suggest-card' + (isPlaying ? ' active' : '');
      card.dataset.url = ch.url;
      card.setAttribute('aria-label', `Play ${ch.name || 'channel'}`);

      const thumb = document.createElement('div');
      thumb.className = 'fs-suggest-thumb' + (ch.isMovie ? ' is-movie' : '');

      const initials = String(ch.name || 'TV')
        .replace(/[^A-Za-z0-9\u0980-\u09FF ]/g, ' ')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase())
        .join('') || 'TV';

      const appendInitials = () => {
        if (thumb.querySelector('.fs-suggest-initials')) return;
        const fb = document.createElement('span');
        fb.className = 'fs-suggest-initials';
        fb.textContent = initials;
        thumb.appendChild(fb);
      };

      const logoUrl = safeSuggestLogoUrl(ch.logo);
      if (logoUrl) {
        const img = document.createElement('img');
        img.src = logoUrl;
        img.alt = String(ch.name || 'Channel');
        img.loading = 'lazy';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
          img.remove();
          appendInitials();
        }, { once: true });
        thumb.appendChild(img);
      } else {
        appendInitials();
      }

      const topPill = document.createElement('span');
      const pillCls = isPlaying
        ? 'playing'
        : (ch.isMovie ? 'movie' : (health === 'live' ? 'live' : (health === 'maintenance' ? 'maintenance' : '')));
      topPill.className = 'fs-suggest-pill-top' + (pillCls ? ` ${pillCls}` : '');
      topPill.textContent = isPlaying
        ? 'PLAYING'
        : (ch.isMovie ? 'VOD' : (health === 'live' ? 'LIVE' : (health === 'maintenance' ? 'MAINT' : 'OFFLINE')));

      const botPill = document.createElement('span');
      botPill.className = 'fs-suggest-pill-bottom';
      botPill.textContent = String(ch.group || (ch.isMovie ? 'Movie' : 'Live TV'));

      thumb.append(topPill, botPill);

      const body = document.createElement('div');
      body.className = 'fs-suggest-body';
      const nameEl = document.createElement('div');
      nameEl.className = 'fs-suggest-name';
      nameEl.textContent = String(ch.name || 'Channel');

      const metaEl = document.createElement('div');
      metaEl.className = 'fs-suggest-meta';
      const numLabel = realIdx >= 0 ? `#${realIdx + 1}` : (ch.isMovie ? 'VOD' : 'TV');
      metaEl.textContent = [numLabel, ch.group || 'General', saved ? '★ Favorite' : ''].filter(Boolean).join(' • ');

      body.append(nameEl, metaEl);
      card.append(thumb, body);

      card.addEventListener('click', (ev) => {
        ev.stopPropagation();
        haptic('light');
        playChannel(ch);
        if (!isPlayerFullscreen()) {
          setFsSuggestOpen(false);
        } else {
          renderFsSuggestions();
        }
      });

      frag.appendChild(card);
    });

    track.replaceChildren(frag);
  }

  function setFsSuggestOpen(open, options = {}) {
    const shell = document.getElementById('playerShell');
    const sheet = document.getElementById('fsSuggestSheet');
    const handle = document.getElementById('fsSuggestHandle');
    const backdrop = document.getElementById('fsSuggestBackdrop');
    const expandBtn = document.getElementById('fsSuggestExpandBtn');
    if (!shell || !sheet || !handle) return;

    syncFsSuggestMount();
    const shouldOpen = Boolean(open);
    fsSuggestOpen = shouldOpen;

    if (shouldOpen) {
      closeAllPlayerMenus();
      if (tgLiveChat && tgLiveChat.isOpen()) tgLiveChat.setOpen(false);
      renderFsSuggestions();
    }

    shell.classList.toggle('fs-suggest-open', shouldOpen);
    sheet.classList.toggle('open', shouldOpen);
    if (backdrop) backdrop.classList.toggle('open', shouldOpen && !isPlayerFullscreen());
    handle.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    sheet.setAttribute('aria-hidden', shouldOpen ? 'false' : 'true');
    if (backdrop) backdrop.setAttribute('aria-hidden', shouldOpen && !isPlayerFullscreen() ? 'false' : 'true');

    if (!shouldOpen) {
      sheet.classList.remove('is-expanded');
      if (expandBtn) expandBtn.setAttribute('aria-pressed', 'false');
    } else if (options.expandGrid === true) {
      sheet.classList.add('is-expanded');
      if (expandBtn) expandBtn.setAttribute('aria-pressed', 'true');
    }
  }

  function bindFsSuggestionsEvents() {
    const shell = document.getElementById('playerShell');
    const stage = document.getElementById('playerStage');
    const handle = document.getElementById('fsSuggestHandle');
    const sheet = document.getElementById('fsSuggestSheet');
    const backdrop = document.getElementById('fsSuggestBackdrop');
    const track = document.getElementById('fsSuggestTrack');
    const closeBtn = document.getElementById('fsSuggestCloseBtn');
    const expandBtn = document.getElementById('fsSuggestExpandBtn');
    const prevBtn = document.getElementById('fsSuggestPrevBtn');
    const nextBtn = document.getElementById('fsSuggestNextBtn');
    const grabber = document.getElementById('fsSuggestGrabber');
    const header = document.getElementById('fsSuggestHeader');
    if (!shell || !stage || !handle || !sheet || !track) return;

    syncFsSuggestMount();

    const onFsChange = () => {
      syncFsSuggestMount();
      if (backdrop) {
        const showBd = fsSuggestOpen && !isPlayerFullscreen();
        backdrop.classList.toggle('open', showBd);
        backdrop.setAttribute('aria-hidden', showBd ? 'false' : 'true');
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);

    handle.addEventListener('click', (e) => {
      e.stopPropagation();
      haptic('light');
      setFsSuggestOpen(!fsSuggestOpen);
    });
    closeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      setFsSuggestOpen(false);
    });
    grabber?.addEventListener('click', (e) => {
      e.stopPropagation();
      setFsSuggestOpen(false);
    });
    backdrop?.addEventListener('click', () => setFsSuggestOpen(false));
    sheet.addEventListener('click', (e) => e.stopPropagation());

    expandBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !sheet.classList.contains('is-expanded');
      sheet.classList.toggle('is-expanded', next);
      expandBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
    });

    prevBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      track.scrollBy({ left: -Math.max(240, track.clientWidth * 0.72), behavior: 'smooth' });
    });
    nextBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      track.scrollBy({ left: Math.max(240, track.clientWidth * 0.72), behavior: 'smooth' });
    });

    sheet.querySelectorAll('[data-fs-filter]').forEach((chip) => {
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        fsSuggestFilter = chip.getAttribute('data-fs-filter') || 'suggested';
        sheet.querySelectorAll('[data-fs-filter]').forEach((c) => c.classList.toggle('active', c === chip));
        track.scrollLeft = 0;
        track.scrollTop = 0;
        renderFsSuggestions();
      });
    });

    // Touch swipe-up on video stage opens Suggested Channels (both normal view & fullscreen)
    let stageTouchX = 0;
    let stageTouchY = 0;
    let stageTouchIgnore = false;
    stage.addEventListener('touchstart', (ev) => {
      if (!ev.touches || ev.touches.length !== 1) return;
      const t = ev.target;
      stageTouchIgnore = Boolean(t && t.closest && t.closest('#fsSuggestSheet, #tgChatOverlay, #tgControlsBar, #qualityMenu, #speedPopup, #audioTrackMenu, #ccMenu, #volumeBox, input'));
      stageTouchX = ev.touches[0].clientX;
      stageTouchY = ev.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (ev) => {
      if (stageTouchIgnore || !ev.changedTouches || ev.changedTouches.length !== 1) return;
      const dx = ev.changedTouches[0].clientX - stageTouchX;
      const dy = ev.changedTouches[0].clientY - stageTouchY;
      if (Math.abs(dy) < 42 || Math.abs(dy) < Math.abs(dx) * 1.35) return;
      if (dy < -42 && !fsSuggestOpen) {
        haptic('light');
        setFsSuggestOpen(true);
      } else if (dy > 42 && fsSuggestOpen) {
        setFsSuggestOpen(false);
      }
    }, { passive: true });

    // Touch swipe-down on sheet grabber/header (or top of scrolled track) collapses or closes
    let sheetTouchX = 0;
    let sheetTouchY = 0;
    let sheetTouchOnHeader = false;
    sheet.addEventListener('touchstart', (ev) => {
      if (!ev.touches || ev.touches.length !== 1) return;
      sheetTouchX = ev.touches[0].clientX;
      sheetTouchY = ev.touches[0].clientY;
      sheetTouchOnHeader = Boolean(ev.target && ev.target.closest && (ev.target.closest('#fsSuggestGrabber') || ev.target.closest('#fsSuggestHeader')));
    }, { passive: true });
    sheet.addEventListener('touchend', (ev) => {
      if (!fsSuggestOpen || !ev.changedTouches || ev.changedTouches.length !== 1) return;
      const dx = ev.changedTouches[0].clientX - sheetTouchX;
      const dy = ev.changedTouches[0].clientY - sheetTouchY;
      if (Math.abs(dy) < 42 || Math.abs(dy) < Math.abs(dx) * 1.25) return;
      const isExpanded = sheet.classList.contains('is-expanded');
      if (sheetTouchOnHeader && dy < -42 && !isExpanded) {
        sheet.classList.add('is-expanded');
        expandBtn?.setAttribute('aria-pressed', 'true');
      } else if (dy > 42 && (sheetTouchOnHeader || track.scrollTop <= 0)) {
        if (isExpanded) {
          sheet.classList.remove('is-expanded');
          expandBtn?.setAttribute('aria-pressed', 'false');
        } else {
          setFsSuggestOpen(false);
        }
      }
    }, { passive: true });

    // Mouse wheel down on player reveals suggestions; wheel up closes cleanly
    shell.addEventListener('wheel', (e) => {
      if (!isPlayerFullscreen()) return;
      const now = Date.now();
      const inSheet = Boolean(e.target && e.target.closest && e.target.closest('#fsSuggestSheet'));
      if (!fsSuggestOpen && e.deltaY > 16) {
        e.preventDefault();
        if (now < fsSuggestWheelCooldownUntil) return;
        fsSuggestWheelCooldownUntil = now + 260;
        setFsSuggestOpen(true);
        return;
      }
      if (fsSuggestOpen) {
        if (inSheet && sheet.classList.contains('is-expanded')) {
          if (e.deltaY < -20 && track.scrollTop <= 0 && now >= fsSuggestWheelCooldownUntil) {
            e.preventDefault();
            fsSuggestWheelCooldownUntil = now + 260;
            sheet.classList.remove('is-expanded');
            expandBtn?.setAttribute('aria-pressed', 'false');
          }
          return;
        }
        if (e.deltaY > 28 && !sheet.classList.contains('is-expanded') && now >= fsSuggestWheelCooldownUntil) {
          e.preventDefault();
          fsSuggestWheelCooldownUntil = now + 280;
          sheet.classList.add('is-expanded');
          expandBtn?.setAttribute('aria-pressed', 'true');
          return;
        }
        if (e.deltaY < -18 && track.scrollTop <= 0 && now >= fsSuggestWheelCooldownUntil) {
          e.preventDefault();
          fsSuggestWheelCooldownUntil = now + 260;
          setFsSuggestOpen(false);
        }
      }
    }, { passive: false });

    // Close Suggested Channels with Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && fsSuggestOpen) {
        setFsSuggestOpen(false);
      }
    });
  }

  let controlsHideTimer = null;
  let osdHideTimer = null;
  let aspectModeIdx = 0;
  const ASPECT_MODES = [
    { fit: 'contain', label: 'Aspect: Fit' },
    { fit: 'cover', label: 'Aspect: Zoom (Fill)' },
    { fit: 'fill', label: 'Aspect: Stretch' },
  ];

  function closeAllPlayerMenus() {
    ['qualityMenu', 'speedPopup', 'audioTrackMenu', 'ccMenu'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('active');
    });
  }

  function anyPlayerMenuOpen() {
    return ['qualityMenu', 'speedPopup', 'audioTrackMenu', 'ccMenu'].some((id) => {
      const el = document.getElementById(id);
      return Boolean(el && el.classList.contains('active'));
    });
  }

  function revealPlayerControls(keepOpen = false) {
    const bar = document.getElementById('tgControlsBar');
    if (!bar) return;
    bar.classList.add('show-controls');
    clearTimeout(controlsHideTimer);
    const vid = document.getElementById('video-player');
    if (keepOpen || !vid || vid.paused || anyPlayerMenuOpen()) return;
    controlsHideTimer = setTimeout(() => {
      if (!vid.paused && !anyPlayerMenuOpen()) {
        bar.classList.remove('show-controls');
      }
    }, 3500);
  }

  function formatPlayerTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function syncVodControlsVisibility(isVod) {
    const stage = document.getElementById('playerStage');
    const prog = document.getElementById('progressContainer');
    const liveInd = document.getElementById('liveIndicator');
    const liveLbl = document.getElementById('liveIndicatorText');
    if (stage) stage.classList.toggle('has-progress', Boolean(isVod));
    if (prog) prog.classList.toggle('show', Boolean(isVod));
    if (liveInd) liveInd.hidden = Boolean(isVod);
    if (liveLbl) liveLbl.textContent = 'LIVE';
    ['audioTrackBtn', 'ccBtn', 'speedBtn'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.hidden = !isVod;
    });
  }

  function showChannelOsd(ch) {
    const osd = document.getElementById('channelOsd');
    const numEl = document.getElementById('osdNumber');
    const nameEl = document.getElementById('osdName');
    if (!osd || !ch) return;
    const pool = filteredChannels.length > 0 ? filteredChannels : allChannels;
    const idx = pool.findIndex((c) => c.url === ch.url);
    if (numEl) numEl.textContent = `#${idx >= 0 ? idx + 1 : 1}`;
    if (nameEl) nameEl.textContent = ch.name || 'Live Channel';
    osd.classList.remove('show');
    void osd.offsetWidth;
    osd.classList.add('show');
    clearTimeout(osdHideTimer);
    osdHideTimer = setTimeout(() => osd.classList.remove('show'), 2600);
  }

  function updateMuteIcon(muted, volume) {
    const icon = document.getElementById('muteIcon');
    const btn = document.getElementById('btnMute');
    if (btn) btn.classList.toggle('is-muted', Boolean(muted || volume === 0));
    if (!icon) return;
    icon.textContent = '';
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    if (muted || volume === 0) {
      path.setAttribute('d', 'M11 5 6 9H3v6h3l5 4V5Zm11 4-6 6m0-6 6 6');
    } else if (volume < 0.5) {
      path.setAttribute('d', 'M11 5 6 9H3v6h3l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7');
    } else {
      path.setAttribute('d', 'M11 5 6 9H3v6h3l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7m2.8-9.8a9 9 0 0 1 0 12.6');
    }
    icon.appendChild(path);
  }

  function renderQualityMenu(levels) {
    const menu = document.getElementById('qualityMenu');
    if (!menu) return;
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'track-menu-title';
    title.textContent = 'Stream Quality';
    menu.appendChild(title);

    const makeOpt = (label, bitrateText, active, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quality-option' + (active ? ' active-q' : '');
      const l = document.createElement('span');
      l.textContent = label;
      btn.appendChild(l);
      if (bitrateText) {
        const br = document.createElement('span');
        br.className = 'q-bitrate';
        br.textContent = bitrateText;
        btn.appendChild(br);
      }
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onClick();
        closeAllPlayerMenus();
      });
      return btn;
    };

    const currentLevel = hlsInstance ? hlsInstance.currentLevel : -1;
    menu.appendChild(makeOpt('Auto (Adaptive)', 'HLS', currentLevel === -1, () => {
      if (hlsInstance) hlsInstance.currentLevel = -1;
      const qp = document.getElementById('streamQualityPill');
      if (qp) qp.textContent = 'AUTO';
      renderQualityMenu(hlsInstance ? hlsInstance.levels : []);
      notify('Quality: Auto');
    }));

    if (Array.isArray(levels) && levels.length > 0) {
      levels.forEach((lv, idx) => {
        const lbl = lv.height ? `${lv.height}p` : `Level ${idx + 1}`;
        const br = lv.bitrate ? `${Math.round(lv.bitrate / 1000)}k` : '';
        menu.appendChild(makeOpt(lbl, br, currentLevel === idx, () => {
          if (hlsInstance) hlsInstance.currentLevel = idx;
          const qp = document.getElementById('streamQualityPill');
          if (qp) { qp.textContent = lbl; qp.hidden = false; }
          renderQualityMenu(hlsInstance ? hlsInstance.levels : []);
          notify(`Quality: ${lbl}`);
        }));
      });
    } else {
      const hint = document.createElement('div');
      hint.style.cssText = 'padding:6px 11px;font-size:11px;color:#94a3b8;';
      hint.textContent = 'Single bitrate stream';
      menu.appendChild(hint);
    }
  }

  function renderSpeedMenu() {
    const menu = document.getElementById('speedPopup');
    const vid = document.getElementById('video-player');
    if (!menu || !vid) return;
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'track-menu-title';
    title.textContent = 'Playback Speed';
    menu.appendChild(title);
    [0.5, 0.75, 1, 1.25, 1.5, 2].forEach((rate) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'speed-opt' + (Math.abs(vid.playbackRate - rate) < 0.01 ? ' active' : '');
      btn.textContent = rate === 1 ? 'Normal (1×)' : `${rate}×`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        vid.playbackRate = rate;
        closeAllPlayerMenus();
        notify(`Speed: ${rate}×`);
      });
      menu.appendChild(btn);
    });
  }

  function renderAudioTrackMenu(tracks) {
    const menu = document.getElementById('audioTrackMenu');
    if (!menu) return;
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'track-menu-title';
    title.textContent = 'Audio Tracks';
    menu.appendChild(title);
    if (!Array.isArray(tracks) || tracks.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding:6px 11px;font-size:11px;color:#94a3b8;';
      empty.textContent = 'Default audio track';
      menu.appendChild(empty);
      return;
    }
    const activeIdx = hlsInstance ? hlsInstance.audioTrack : 0;
    tracks.forEach((tr, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-option' + (activeIdx === idx ? ' active-track' : '');
      btn.textContent = tr.name || tr.lang || `Audio ${idx + 1}`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (hlsInstance) hlsInstance.audioTrack = idx;
        renderAudioTrackMenu(hlsInstance ? hlsInstance.audioTracks : []);
        closeAllPlayerMenus();
        notify(`Audio: ${btn.textContent}`);
      });
      menu.appendChild(btn);
    });
  }

  function renderSubtitleMenu(tracks) {
    const menu = document.getElementById('ccMenu');
    if (!menu) return;
    menu.textContent = '';
    const title = document.createElement('div');
    title.className = 'track-menu-title';
    title.textContent = 'Subtitles';
    menu.appendChild(title);
    const activeIdx = hlsInstance ? hlsInstance.subtitleTrack : -1;
    const offBtn = document.createElement('button');
    offBtn.type = 'button';
    offBtn.className = 'track-option' + (activeIdx === -1 ? ' active-track' : '');
    offBtn.textContent = 'Off';
    offBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (hlsInstance) hlsInstance.subtitleTrack = -1;
      closeAllPlayerMenus();
      notify('Subtitles: Off');
    });
    menu.appendChild(offBtn);
    if (Array.isArray(tracks)) {
      tracks.forEach((tr, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'track-option' + (activeIdx === idx ? ' active-track' : '');
        btn.textContent = tr.name || tr.lang || `Subtitle ${idx + 1}`;
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (hlsInstance) hlsInstance.subtitleTrack = idx;
          closeAllPlayerMenus();
          notify(`Subtitles: ${btn.textContent}`);
        });
        menu.appendChild(btn);
      });
    }
  }

  function showSkipFeedback(dir) {
    const el = document.getElementById(dir === 'left' ? 'skipSecondsLeft' : 'skipSecondsRight');
    if (!el) return;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 860);
  }

  function zapChannel(delta) {
    const pool = filteredChannels.length > 0 ? filteredChannels : allChannels;
    if (pool.length === 0) return;
    if (!currentChannel) {
      playChannel(pool[0]);
      return;
    }
    const idx = pool.findIndex((c) => c.url === currentChannel.url);
    const nextIdx = idx < 0 ? 0 : (idx + delta + pool.length) % pool.length;
    playChannel(pool[nextIdx]);
  }

  function renderPopular() {
    const pop = document.getElementById('popular');
    if (!pop) return;
    pop.textContent = '';
    const slice = allChannels.slice(0, 10);
    if (slice.length === 0) {
      const msg = document.createElement('p');
      msg.className = 'muted';
      msg.style.gridColumn = '1 / -1';
      msg.textContent = 'Loading live channels…';
      pop.appendChild(msg);
      return;
    }
    const frag = document.createDocumentFragment();
    slice.forEach((ch, idx) => frag.appendChild(createChannelCard(ch, idx + 1)));
    pop.appendChild(frag);
  }

  async function fetchTextWithProxyFallback(url) {
    try {
      const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      if (res.ok) return await res.text();
    } catch (_) {}
    if (!PROXY_URL) return '';
    try {
      const proxied = await fetch(`${PROXY_URL}?url=${encodeURIComponent(url)}`, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      if (proxied.ok) return await proxied.text();
    } catch (_) {}
    return '';
  }

  function dedupeChannelsByUrl(list) {
    const seen = new Set();
    const out = [];
    for (const ch of list) {
      if (!ch || !ch.url || seen.has(ch.url)) continue;
      seen.add(ch.url);
      out.push(ch);
    }
    return out;
  }

  function getWebCategoryChannels(cat) {
    const c = String(cat || 'live');
    if (c === 'live') return allChannels;
    if (c === 'movies') return movieChannels;
    if (c === 'favorites') return favorites;
    if (c === 'history') return recentHistory;
    const key = c.trim().toLowerCase();
    return allChannels.filter((ch) => {
      const g = String(ch.group || '').toLowerCase();
      const n = String(ch.name || '').toLowerCase();
      if (g.includes(key)) return true;
      if (key === 'bangla') {
        return n.includes('bangla') || g.includes('bd') || n.includes('somoy') || n.includes('jamuna') || n.includes('channel i');
      }
      return false;
    });
  }

  function renderCategoryFilters() {
    const wrap = document.getElementById('filters');
    if (!wrap) return;
    wrap.textContent = '';
    const basePool = getWebCategoryChannels(activeWebCategory);
    if (activeWebCategory === 'favorites' || activeWebCategory === 'history') {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = '';
    const counts = new Map();
    for (const c of basePool) {
      const g = c.group || 'Live TV';
      counts.set(g, (counts.get(g) || 0) + 1);
    }
    const topGroups = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 14);

    const makeFilterBtn = (key, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'filter' + (activeCategory === key ? ' active' : '');
      b.textContent = label;
      b.addEventListener('click', () => {
        haptic('light');
        activeCategory = key;
        currentPage = 1;
        renderCategoryFilters();
        renderChannels();
      });
      return b;
    };

    wrap.appendChild(makeFilterBtn('ALL', `All (${basePool.length})`));
    for (const [grp, cnt] of topGroups) {
      wrap.appendChild(makeFilterBtn(grp, `${grp} (${cnt})`));
    }
  }

  function updateWebCategoryCounts() {
    document.querySelectorAll('#playlistBar .cat-count[data-cat-count]').forEach((badge) => {
      const cat = badge.getAttribute('data-cat-count');
      if (!cat) return;
      const list = getWebCategoryChannels(cat);
      badge.textContent = String(Array.isArray(list) ? list.length : 0);
    });
  }

  function applySortMode(list) {
    if (sortMode === 'name') {
      return [...list].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    }
    if (sortMode === 'name-desc') {
      return [...list].sort((a, b) => String(b.name || '').localeCompare(String(a.name || '')));
    }
    return list;
  }

  function updateHealthSyncAge() {
    const ageEl = document.getElementById('tgShsSyncAge');
    if (!ageEl) return;
    if (!lastHealthPollMs) {
      ageEl.textContent = 'Auto 60s';
      return;
    }
    const diffSec = Math.max(0, Math.floor((Date.now() - lastHealthPollMs) / 1000));
    if (diffSec < 10) ageEl.textContent = 'Just now • 60s';
    else if (diffSec < 60) ageEl.textContent = `${diffSec}s ago • 60s`;
    else ageEl.textContent = `${Math.floor(diffSec / 60)}m ago • 60s`;
  }

  function updateHealthSummaryUi() {
    const liveEl = document.getElementById('tgShsLive');
    const offEl = document.getElementById('tgShsOff');
    const maintEl = document.getElementById('tgShsMaint');
    const subset = filteredChannels.slice(0, Math.min(filteredChannels.length, 60));
    let live = 0;
    let off = 0;
    let maint = 0;
    for (const ch of subset) {
      const st = streamHealthMap.get(ch.url);
      if (st === 'live') live += 1;
      else if (st === 'offline') off += 1;
      else if (st === 'maintenance') maint += 1;
    }
    if (liveEl) liveEl.textContent = String(live);
    if (offEl) offEl.textContent = String(off);
    if (maintEl) maintEl.textContent = String(maint);
    updateHealthSyncAge();
  }

  function updateNowWatchingBar(ch, statusText = '') {
    const bar = document.getElementById('tgNowWatchingBar');
    if (!bar) return;
    if (!ch) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const logoEl = document.getElementById('tgNwLogo');
    const pillEl = document.getElementById('tgNwTypePill');
    const nameEl = document.getElementById('tgNwName');
    const grpEl = document.getElementById('tgNwGroup');
    const stEl = document.getElementById('tgNwStatusText');
    if (logoEl) {
      logoEl.src = ch.logo || '../assets/icon-192.png';
      logoEl.onerror = () => { logoEl.src = '../assets/icon-192.png'; };
    }
    if (pillEl) pillEl.textContent = ch.isMovie ? 'VOD' : 'LIVE';
    if (nameEl) nameEl.textContent = ch.name || 'Live Channel';
    if (grpEl) grpEl.textContent = ch.group || 'Live TV';
    if (stEl) stEl.textContent = statusText || (ch.isMovie ? 'Movie stream ready' : 'Streaming via adaptive HLS');
  }

  function renderUpNextQueue() {
    const listEl = document.getElementById('tgUpNextList');
    if (!listEl) return;
    const pool = filteredChannels.length > 0 ? filteredChannels : allChannels;
    listEl.textContent = '';
    if (!pool || pool.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'up-next-empty';
      empty.textContent = 'No upcoming channels in this view';
      listEl.appendChild(empty);
      return;
    }
    let activeIdx = currentChannel ? pool.findIndex((c) => c.url === currentChannel.url) : 0;
    if (activeIdx < 0) activeIdx = 0;
    const maxQueue = Math.min(8, pool.length);
    const frag = document.createDocumentFragment();
    for (let offset = 0; offset < maxQueue; offset += 1) {
      const ch = pool[(activeIdx + offset) % pool.length];
      const isCur = Boolean(currentChannel && ch.url === currentChannel.url && offset === 0);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'up-next-item' + (isCur ? ' active' : '');

      const thumb = document.createElement('div');
      thumb.className = 'up-next-thumb';
      thumb.style.background = `linear-gradient(145deg, ${colorForName(ch.name)}, #050816)`;
      if (ch.logo) {
        const img = document.createElement('img');
        img.src = ch.logo;
        img.alt = ch.name;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => {
          img.remove();
          thumb.textContent = String(ch.name || 'TV').slice(0, 2).toUpperCase();
        };
        thumb.appendChild(img);
      } else {
        thumb.textContent = String(ch.name || 'TV').slice(0, 2).toUpperCase();
      }

      const meta = document.createElement('div');
      meta.className = 'up-next-meta';
      const name = document.createElement('div');
      name.className = 'up-next-name';
      name.textContent = ch.name;
      const sub = document.createElement('div');
      sub.className = 'up-next-sub';
      const dot = document.createElement('span');
      const st = streamHealthMap.get(ch.url) || '';
      dot.className = 'up-next-status-dot' + (st ? ` ${st}` : '');
      const grp = document.createElement('span');
      grp.textContent = ch.group || 'Live TV';
      sub.appendChild(dot);
      sub.appendChild(grp);
      meta.appendChild(name);
      meta.appendChild(sub);

      row.appendChild(thumb);
      row.appendChild(meta);
      if (isCur) {
        const eq = document.createElement('div');
        eq.className = 'eq-bars';
        eq.setAttribute('aria-hidden', 'true');
        eq.appendChild(document.createElement('span'));
        eq.appendChild(document.createElement('span'));
        eq.appendChild(document.createElement('span'));
        row.appendChild(eq);
      }
      row.addEventListener('click', () => playChannel(ch));
      frag.appendChild(row);
    }
    listEl.appendChild(frag);
  }

  async function seedStreamStatusFromSnapshot() {
    if (streamStatusSeeded) return;
    streamStatusSeeded = true;
    try {
      const res = await fetch('../data/stream-status.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const map = data && (data.channels || data.statuses || data.items);
      if (Array.isArray(map)) {
        for (const item of map) {
          if (!item || !item.url) continue;
          const s = String(item.status || '').toLowerCase();
          if (s === 'live' || s === 'offline' || s === 'maintenance') {
            streamHealthMap.set(item.url, s);
          }
        }
      } else if (map && typeof map === 'object') {
        for (const [u, val] of Object.entries(map)) {
          const s = String(typeof val === 'string' ? val : (val && val.status) || '').toLowerCase();
          if (s === 'live' || s === 'offline' || s === 'maintenance') {
            streamHealthMap.set(u, s);
          }
        }
      }
      updateHealthSummaryUi();
      renderChannels();
    } catch (_) {}
  }

  async function probeSingleStreamUrl(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      await fetch(url, { method: 'HEAD', mode: 'no-cors', signal: controller.signal, cache: 'no-store' });
      return 'live';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'maintenance';
      return 'offline';
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkVisibleStreamsHealth({ silent = false } = {}) {
    if (isCheckingHealth) return;
    const startIdx = viewAllMode ? 0 : (currentPage - 1) * PAGE_SIZE;
    const targets = filteredChannels.slice(startIdx, startIdx + 24);
    if (targets.length === 0) return;
    isCheckingHealth = true;
    const btn = document.getElementById('btnTgCheckStatus');
    const lbl = document.getElementById('tgCheckLabel');
    if (btn) btn.classList.add('is-polling');
    if (lbl) lbl.textContent = 'Checking';
    try {
      const batchSize = 6;
      for (let i = 0; i < targets.length; i += batchSize) {
        const batch = targets.slice(i, i + batchSize);
        const results = await Promise.all(batch.map((ch) => probeSingleStreamUrl(ch.url)));
        batch.forEach((ch, idx) => {
          streamHealthMap.set(ch.url, results[idx]);
        });
      }
      lastHealthPollMs = Date.now();
      if (!silent) notify(lang === 'bn' ? 'স্ট্রীম স্ট্যাটাস আপডেট হয়েছে' : 'Stream status updated');
    } finally {
      isCheckingHealth = false;
      if (btn) btn.classList.remove('is-polling');
      if (lbl) lbl.textContent = 'Check';
      updateHealthSummaryUi();
      renderChannels();
      renderUpNextQueue();
      if (fsSuggestOpen) renderFsSuggestions();
    }
  }

  function renderTgEpgRows(filterText = '') {
    const body = document.getElementById('tgEpgModalBody');
    const modal = document.getElementById('tgEpgModal');
    if (!body) return;
    body.textContent = '';
    const q = String(filterText || '').trim().toLowerCase();
    const base = filteredChannels.length > 0 ? filteredChannels : allChannels;
    const pool = (q ? base.filter((c) => c.name.toLowerCase().includes(q) || String(c.group || '').toLowerCase().includes(q)) : base).slice(0, 60);
    if (pool.length === 0) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = q ? 'No channels match your filter.' : 'Channels are still loading. Try again shortly.';
      body.appendChild(p);
      return;
    }
    const frag = document.createDocumentFragment();
    for (const ch of pool) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'epg-guide-row';
      const left = document.createElement('div');
      const st = streamHealthMap.get(ch.url) || 'unknown';
      const b = document.createElement('strong');
      b.textContent = ch.name;
      const sm = document.createElement('small');
      sm.textContent = `${ch.group || 'Live TV'} · ${st === 'live' ? 'Live Now' : st === 'offline' ? 'Offline' : st === 'maintenance' ? 'Maintenance' : 'Tap to tune in'}`;
      left.appendChild(b);
      left.appendChild(sm);
      const badge = document.createElement('span');
      badge.className = 'badge' + (st === 'offline' ? ' err' : st === 'maintenance' ? ' warn' : '');
      badge.textContent = st === 'offline' ? 'OFF' : st === 'maintenance' ? 'MAINT' : 'LIVE';
      row.appendChild(left);
      row.appendChild(badge);
      row.addEventListener('click', () => {
        if (modal) modal.hidden = true;
        playChannel(ch);
      });
      frag.appendChild(row);
    }
    body.appendChild(frag);
  }

  function openTgEpgModal() {
    const modal = document.getElementById('tgEpgModal');
    const search = document.getElementById('tgEpgSearchInput');
    if (!modal) return;
    if (search) search.value = '';
    renderTgEpgRows('');
    modal.hidden = false;
  }

  function renderChannels() {
    const list = document.getElementById('allchannels');
    const pill = document.getElementById('liveCountPill');
    const heroTag = document.getElementById('heroChannelCountTag');
    const loadMoreBtn = document.getElementById('btnLoadMore');
    const pagEl = document.getElementById('paginationContainer');
    const pageInfoEl = document.getElementById('pageInfo');
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    const viewAllLbl = document.getElementById('liveGuideViewAllLabel');
    const searchEl = document.getElementById('search');
    const clearBtn = document.getElementById('btnClearSearch');
    const query = String((searchEl && searchEl.value) || '').trim().toLowerCase();

    if (clearBtn) clearBtn.hidden = query.length === 0;
    if (heroTag && allChannels.length > 0) {
      heroTag.textContent = `● ${allChannels.length} Live Channels`;
    }

    const basePool = query && activeWebCategory !== 'favorites' && activeWebCategory !== 'history'
      ? dedupeChannelsByUrl([...allChannels, ...movieChannels])
      : getWebCategoryChannels(activeWebCategory);

    const matched = basePool.filter((c) => {
      if (!query && activeCategory !== 'ALL' && c.group !== activeCategory) return false;
      if (!query) return true;
      return c.name.toLowerCase().includes(query) || String(c.group || '').toLowerCase().includes(query);
    });
    filteredChannels = applySortMode(matched);

    if (pill) {
      pill.textContent = activeWebCategory === 'movies' && !moviesLoaded && !query
        ? '…'
        : String(filteredChannels.length);
    }
    updateWebCategoryCounts();
    updateHealthSummaryUi();
    renderUpNextQueue();
    if (!list) return;

    const totalPages = Math.max(1, Math.ceil(filteredChannels.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = viewAllMode ? 0 : (currentPage - 1) * PAGE_SIZE;
    const slice = viewAllMode
      ? filteredChannels
      : filteredChannels.slice(startIdx, startIdx + PAGE_SIZE);

    list.textContent = '';

    if (slice.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.style.gridColumn = '1 / -1';
      if (activeWebCategory === 'movies' && !moviesLoaded) empty.textContent = 'Loading movie library…';
      else if (activeWebCategory === 'favorites') empty.textContent = 'No saved channels yet. Tap the heart on any channel.';
      else if (activeWebCategory === 'history') empty.textContent = 'No watch history yet. Play a channel to see it here.';
      else if (allChannels.length === 0) empty.textContent = 'Loading live channels…';
      else empty.textContent = 'No matching channels found.';
      list.appendChild(empty);
    } else {
      const frag = document.createDocumentFragment();
      slice.forEach((ch, idx) => frag.appendChild(createChannelCard(ch, startIdx + idx + 1)));
      list.appendChild(frag);
    }

    if (pageInfoEl) pageInfoEl.textContent = `${currentPage}/${totalPages}`;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    if (pagEl) pagEl.classList.toggle('show', !viewAllMode && filteredChannels.length > 0);
    if (viewAllLbl) viewAllLbl.textContent = viewAllMode ? 'Paged' : 'View All';
    if (loadMoreBtn) loadMoreBtn.hidden = true;
  }

  function renderContinueWatching() {
    const scrollEl = document.getElementById('tgContinueScroll');
    const countEl = document.getElementById('continueWatchingCount');
    if (countEl) countEl.textContent = String(recentHistory.length);
    if (!scrollEl) return;
    scrollEl.textContent = '';
    if (recentHistory.length === 0) {
      const p = document.createElement('span');
      p.className = 'muted';
      p.style.fontSize = '12px';
      p.textContent = 'Start watching any channel to resume quickly here.';
      scrollEl.appendChild(p);
      return;
    }
    const frag = document.createDocumentFragment();
    recentHistory.slice(0, 10).forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'continue-chip';
      btn.textContent = `▶ ${ch.name}`;
      btn.addEventListener('click', () => playChannel(ch));
      frag.appendChild(btn);
    });
    scrollEl.appendChild(frag);
  }

  function renderCustomPlaylists() {
    const wrap = document.getElementById('customPlaylistsScroll');
    if (!wrap) return;
    wrap.textContent = '';
    customPlaylists.forEach((pl, idx) => {
      const row = document.createElement('div');
      row.className = 'custom-pl-chip';
      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.style.cssText = 'flex:1;text-align:left;background:transparent;color:#f8fafc;font-weight:700;font-size:12px;';
      openBtn.textContent = pl.name;
      openBtn.addEventListener('click', () => loadCustomM3uFeed(pl.url, pl.name));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.setAttribute('aria-label', `Remove ${pl.name}`);
      delBtn.style.cssText = 'background:transparent;color:#94a3b8;font-size:14px;padding:0 4px;';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        customPlaylists.splice(idx, 1);
        storageSet(CUSTOM_PLAYLISTS_KEY, JSON.stringify(customPlaylists));
        renderCustomPlaylists();
        notify('Playlist removed');
      });
      row.appendChild(openBtn);
      row.appendChild(delBtn);
      wrap.appendChild(row);
    });
  }

  async function loadCustomM3uFeed(url, name = 'Custom Playlist') {
    const clean = safeUrl(url);
    if (!clean) {
      notify('Please enter a valid http/https M3U URL');
      return;
    }
    notify(`Loading ${name}…`);
    try {
      const txt = await fetchTextWithProxyFallback(clean);
      const parsed = dedupeChannelsByUrl(parseM3u(txt).map((c) => ({ ...c, isLive: true, isMovie: false })));
      if (parsed.length === 0) {
        notify('No playable channels found in playlist');
        return;
      }
      allChannels = parsed;
      activeWebCategory = 'live';
      activeCategory = 'ALL';
      currentPage = 1;
      renderCategoryFilters();
      renderPopular();
      renderChannels();
      if (parsed[0]) playChannel(parsed[0]);
      notify(`Loaded ${parsed.length} channels from ${name}`);
    } catch (_) {
      notify('Failed to load playlist');
    }
  }

  function runAiChannelFinder(rawQuery) {
    const banner = document.getElementById('aiResultBanner');
    const titleEl = document.getElementById('aiResultTitle');
    const bodyEl = document.getElementById('aiResultBody');
    if (!banner || !bodyEl) return;
    const q = String(rawQuery || '').trim().toLowerCase();
    const pool = dedupeChannelsByUrl([...allChannels, ...movieChannels]);
    if (pool.length === 0) {
      notify('Channels are still loading…');
      return;
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const scored = pool.map((ch) => {
      const hay = `${ch.name} ${ch.group || ''}`.toLowerCase();
      let score = 0;
      if (streamHealthMap.get(ch.url) === 'live') score += 4;
      if (/\b(hd|fhd|1080p?|4k|uhd)\b/i.test(ch.name)) score += 2;
      if (tokens.length === 0) {
        if (/sport|news|bangla|cricket|movie/i.test(hay)) score += 2;
      } else {
        for (const tok of tokens) {
          if (ch.name.toLowerCase().includes(tok)) score += 6;
          else if (String(ch.group || '').toLowerCase().includes(tok)) score += 4;
        }
      }
      return { ch, score };
    }).filter((x) => (tokens.length === 0 ? true : x.score >= 4))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    bodyEl.textContent = '';
    if (titleEl) {
      titleEl.textContent = q
        ? `Best matches for "${q}"`
        : 'Top recommended live channels';
    }
    if (scored.length === 0) {
      const p = document.createElement('span');
      p.className = 'muted';
      p.style.fontSize = '12px';
      p.textContent = 'No exact matches found — try "sports", "news", "bangla", or "HD".';
      bodyEl.appendChild(p);
    } else {
      const frag = document.createDocumentFragment();
      scored.forEach(({ ch }) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'ai-rec-chip';
        chip.textContent = `▶ ${ch.name}`;
        chip.addEventListener('click', () => playChannel(ch));
        frag.appendChild(chip);
      });
      bodyEl.appendChild(frag);
    }
    banner.hidden = false;
  }

  function updateSleepTimerUi() {
    const badge = document.getElementById('playerSleepBadge');
    const cd = document.getElementById('playerSleepCountdown');
    const lbl = document.getElementById('sleepBtnLabel');
    if (!sleepEndMs) {
      if (badge) badge.hidden = true;
      if (lbl) lbl.textContent = 'Timer';
      return;
    }
    const remSec = Math.max(0, Math.ceil((sleepEndMs - Date.now()) / 1000));
    if (remSec <= 0) {
      clearInterval(sleepTimerInterval);
      sleepTimerInterval = null;
      sleepEndMs = 0;
      const vid = document.getElementById('video-player');
      if (vid && !vid.paused) vid.pause();
      if (badge) badge.hidden = true;
      if (lbl) lbl.textContent = 'Timer';
      notify('Sleep timer ended — playback paused');
      return;
    }
    const m = Math.floor(remSec / 60);
    const s = remSec % 60;
    const text = `${m}:${String(s).padStart(2, '0')}`;
    if (badge) badge.hidden = false;
    if (cd) cd.textContent = text;
    if (lbl) lbl.textContent = text;
  }

  function setSleepTimer(minutes) {
    clearInterval(sleepTimerInterval);
    sleepTimerInterval = null;
    if (!minutes || minutes <= 0) {
      sleepEndMs = 0;
      updateSleepTimerUi();
      notify('Sleep timer turned off');
      return;
    }
    sleepEndMs = Date.now() + minutes * 60000;
    updateSleepTimerUi();
    sleepTimerInterval = setInterval(updateSleepTimerUi, 1000);
    notify(`Sleep timer set for ${minutes}m`);
  }

  function applyMinimalPlayerMode() {
    const shell = document.getElementById('playerShell');
    const status = document.getElementById('settingsMinimalPlayerStatus');
    if (shell) shell.classList.toggle('minimal-player', minimalPlayerEnabled);
    if (status) status.textContent = minimalPlayerEnabled ? 'ON' : 'OFF';
  }

  function openAddPlaylistModal(tab = 'playlist') {
    const modal = document.getElementById('addPlaylistModal');
    if (!modal) return;
    modal.hidden = false;
    switchModalTab(tab);
  }

  function switchModalTab(tab) {
    const map = { playlist: 'tabPlaylist', single: 'tabSingle', settings: 'tabSettings' };
    Object.entries(map).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (el) el.hidden = k !== tab;
    });
    document.querySelectorAll('#addPlaylistModal .modal-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
  }

  function renderSaved() {
    const grid = document.getElementById('savedchannels');
    const empty = document.getElementById('empty');
    const histEl = document.getElementById('recentHistory');
    const clearBtn = document.getElementById('btnClearHistory');

    if (grid) {
      grid.textContent = '';
      if (favorites.length > 0) {
        const frag = document.createDocumentFragment();
        favorites.forEach((ch, idx) => frag.appendChild(createChannelCard(ch, idx + 1)));
        grid.appendChild(frag);
      }
    }
    if (empty) empty.style.display = favorites.length > 0 ? 'none' : 'block';

    if (histEl) {
      histEl.textContent = '';
      if (recentHistory.length === 0) {
        const p = document.createElement('p');
        p.className = 'muted empty-note';
        p.textContent = 'No recent channels watched yet.';
        histEl.appendChild(p);
      } else {
        for (const ch of recentHistory) {
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'setting-row';
          row.style.width = '100%';
          row.style.textAlign = 'left';

          const grow = document.createElement('div');
          grow.className = 'grow';
          const b = document.createElement('b');
          b.textContent = ch.name;
          const sm = document.createElement('small');
          sm.textContent = `${ch.group} · Tap to play live`;
          grow.appendChild(b);
          grow.appendChild(sm);

          const arrow = document.createElement('span');
          arrow.className = 'chev';
          arrow.textContent = '▶';

          row.appendChild(grow);
          row.appendChild(arrow);
          row.addEventListener('click', () => playChannel(ch));
          histEl.appendChild(row);
        }
      }
    }
    if (clearBtn) clearBtn.hidden = recentHistory.length === 0;
    updateFavMetrics();
  }

  function setWebCategory(cat) {
    activeWebCategory = cat || 'live';
    activePlaylist = activeWebCategory;
    activeCategory = 'ALL';
    currentPage = 1;
    storageSet(STORAGE_KEYS.playlist, activeWebCategory);

    document.querySelectorAll('#playlistBar .filter').forEach((b) => {
      b.classList.toggle('active', b.dataset.webCat === activeWebCategory);
    });

    renderCategoryFilters();
    renderChannels();
  }

  async function loadMoviesInBackground() {
    try {
      const moviesText = await fetchTextWithProxyFallback(MOVIES_URL);
      movieChannels = parseM3u(moviesText).map((c) => ({ ...c, isMovie: true, isLive: false }));
      moviesLoaded = true;
      if (tgHomeDash) tgHomeDash.refresh();
      if (!pendingHashApplied && getChannelSlugFromHash()) {
        tryPlayChannelFromHash();
      }
      if (activeWebCategory === 'movies' || String((document.getElementById('search') || {}).value || '').trim()) {
        renderCategoryFilters();
        renderChannels();
      }
    } catch (_) {
      moviesLoaded = true;
    }
  }

  async function loadPlaylist(initialCat = 'live') {
    const validCats = ['live', 'movies', 'Sports', 'News', 'Entertainment', 'Kids', 'Bangla', 'favorites', 'history'];
    activeWebCategory = validCats.includes(initialCat) ? initialCat : 'live';
    activePlaylist = activeWebCategory;
    activeCategory = 'ALL';
    currentPage = 1;

    document.querySelectorAll('#playlistBar .filter').forEach((b) => {
      b.classList.toggle('active', b.dataset.webCat === activeWebCategory);
    });

    const pill = document.getElementById('liveCountPill');
    if (pill) pill.textContent = '…';

    try {
      const urlParams = new URLSearchParams(window.location.search);
      const customFeedUrl = urlParams.get('playlist') || '';
      if (/^https?:\/\//i.test(customFeedUrl)) {
        const customText = await fetchTextWithProxyFallback(customFeedUrl);
        allChannels = dedupeChannelsByUrl(parseM3u(customText).map((c) => ({ ...c, isLive: true, isMovie: false })));
        renderCategoryFilters();
        renderPopular();
        renderChannels();
        if (tgHomeDash) tgHomeDash.refresh();
        if (allChannels[0]) playChannel(allChannels[0]);
        loadMoviesInBackground();
        return;
      }

      const [sportsText, mainText] = await Promise.all([
        fetchTextWithProxyFallback(LIVE_SPORTS_URL),
        fetchTextWithProxyFallback(MAIN_URL),
      ]);
      liveChannels = parseM3u(sportsText).map((c) => ({ ...c, isLive: true, isMovie: false }));
      mainChannels = parseM3u(mainText).map((c) => ({ ...c, isLive: true, isMovie: false }));
      allChannels = dedupeChannelsByUrl([...liveChannels, ...mainChannels]);
      renderCategoryFilters();
      renderPopular();
      renderChannels();
      if (tgHomeDash) tgHomeDash.refresh();
      if (getChannelSlugFromHash()) {
        tryPlayChannelFromHash();
      }
      loadMoviesInBackground();
    } catch (_) {
      allChannels = [];
      renderCategoryFilters();
      renderPopular();
      renderChannels();
      if (pill) pill.textContent = 'Retry ↻';
    }
  }

  async function loadTgStudioPlaylists() {
    const box = document.getElementById('tgStudioPlaylists');
    if (!box) return;
    try {
      const res = await fetch('https://ipxtv.xup.workers.dev/api/playlists/public?limit=8', { cache: 'no-store' });
      const json = await res.json();
      const list = Array.isArray(json.playlists) ? json.playlists : [];
      box.textContent = '';
      if (!list.length) {
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = 'No public Studio playlists yet. Tap Open Studio above to build yours!';
        box.appendChild(p);
        return;
      }
      const frag = document.createDocumentFragment();
      list.forEach((p) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'setting-row';
        btn.style.cssText = 'width:100%;text-align:left;cursor:pointer;';
        const grow = document.createElement('div');
        grow.className = 'grow';
        const b = document.createElement('b');
        b.textContent = String(p.name || 'Playlist');
        const sm = document.createElement('small');
        sm.textContent = `${Number(p.enabledCount || p.channelCount || 0)} channels`;
        grow.appendChild(b);
        grow.appendChild(sm);
        const chev = document.createElement('span');
        chev.className = 'chev';
        chev.textContent = '▶';
        btn.appendChild(grow);
        btn.appendChild(chev);
        btn.onclick = () => {
          const feedUrl = (p.urls && p.urls.m3u) || `https://axtv.xup.workers.dev/p/${encodeURIComponent(p.id)}/index.m3u`;
          loadCustomM3uFeed(feedUrl, String(p.name || 'Studio Playlist'));
          go('live');
        };
        frag.appendChild(btn);
      });
      box.appendChild(frag);
    } catch (_) {
      box.textContent = '';
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Studio directory unavailable.';
      box.appendChild(p);
    }
  }

  // Real GitHub Releases + Device Spotlight
  function detectClientDevice() {
    const ua = String(navigator.userAgent || '');
    if (/android/i.test(ua)) {
      const isTv = /\b(tv|aft|bravia|mibox|shield|googletv|firetv|smarttv)\b/i.test(ua);
      return {
        label: isTv ? 'Android TV / Smart TV' : 'Android Device',
        desc: isTv ? 'TV D-Pad installer with Watch Streak sync.' : 'Official .APK build ready for one-tap install.',
        cta: 'Get APK',
        matchRe: /\.apk$/i,
      };
    }
    if (/iphone|ipad|ipod/i.test(ua)) {
      return {
        label: 'iPhone / iPad (iOS)',
        desc: 'Launch /WEB in Safari and Add to Home Screen, or view .IPA builds.',
        cta: 'Open Web',
        fallbackHref: '../WEB/',
        matchRe: null,
      };
    }
    if (/win/i.test(ua)) {
      return { label: 'Windows PC', desc: 'Native Windows installer build.', cta: 'Download EXE', matchRe: /setup.*\.exe$|\.exe$/i };
    }
    if (/macintosh|mac os x/i.test(ua)) {
      return { label: 'Mac (macOS)', desc: 'Universal Apple Silicon & Intel .DMG.', cta: 'Download DMG', matchRe: /\.dmg$/i };
    }
    if (/linux/i.test(ua)) {
      return { label: 'Linux Desktop', desc: 'AppImage & .DEB installers.', cta: 'Download Build', matchRe: /\.appimage$|\.deb$/i };
    }
    return { label: 'All Platforms', desc: 'Choose Android, Desktop, iOS or Instant Web.', cta: 'Open Apps', matchRe: null };
  }

  async function initDeviceSpotlight() {
    const dev = detectClientDevice();
    const dName = document.getElementById('detectedDeviceName');
    const dDesc = document.getElementById('detectedDeviceDesc');
    const btn = document.getElementById('btnDeviceDownload');
    if (dName) dName.textContent = dev.label;
    if (dDesc) dDesc.textContent = dev.desc;
    if (btn) {
      btn.textContent = dev.cta;
      if (dev.fallbackHref) btn.setAttribute('href', dev.fallbackHref);
    }

    if (ghLoaded) return;
    ghLoaded = true;
    try {
      const res = await fetch(GH_LATEST_API, { cache: 'no-store' });
      if (!res.ok) return;
      const rel = await res.json();
      const badge = document.getElementById('ghLatestBadge');
      const tileSub = document.getElementById('tileAppsSub');
      if (badge && rel.tag_name) badge.textContent = rel.tag_name;
      if (tileSub && rel.tag_name) tileSub.textContent = `Release ${rel.tag_name}`;

      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      if (dev.matchRe && btn) {
        const hit = assets.find((a) => a && a.name && dev.matchRe.test(a.name) && a.browser_download_url);
        if (hit) {
          btn.setAttribute('href', safeUrl(hit.browser_download_url) || '../APPs/');
          btn.textContent = `${dev.cta} (${rel.tag_name || ''})`.trim();
        }
      }
      const apk = assets.find((a) => a && /\.apk$/i.test(a.name));
      const apkMeta = document.getElementById('androidApkMeta');
      if (apk && apkMeta) {
        apkMeta.textContent = `${rel.tag_name || 'Latest'} · ${(apk.size / 1048576).toFixed(1)} MB APK`;
      }
    } catch (_) {}
  }

  // Real Live Server Status Pings
  async function pingOne(elId, dotId, url) {
    const el = document.getElementById(elId);
    const dot = document.getElementById(dotId);
    if (el) {
      el.textContent = 'Checking…';
      el.className = 'badge';
    }
    const t0 = Date.now();
    try {
      const res = await fetch(url, { method: 'GET', cache: 'no-store' });
      const ms = Date.now() - t0;
      if (res.ok) {
        if (el) {
          el.textContent = `ONLINE · ${ms}ms`;
          el.className = 'badge';
        }
        if (dot) dot.className = 'status-light';
        return { ok: true, ms };
      }
      if (el) {
        el.textContent = `HTTP ${res.status}`;
        el.className = 'badge warn';
      }
      if (dot) dot.className = 'status-light warn';
      return { ok: false, ms };
    } catch (_) {
      if (el) {
        el.textContent = 'OFFLINE';
        el.className = 'badge err';
      }
      if (dot) dot.className = 'status-light err';
      return { ok: false, ms: 0 };
    }
  }

  async function pingServers() {
    const topPill = document.getElementById('topServerPill');
    const topTxt = document.getElementById('topServerText');
    const tileSub = document.getElementById('tileStatusSub');
    const [ax, ipx] = await Promise.all([
      pingOne('st-axtv', 'dot-axtv', 'https://axtv.xup.workers.dev/__edge-health'),
      pingOne('st-ipxtv', 'dot-ipxtv', 'https://ipxtv.xup.workers.dev/health'),
      pingOne('st-ipstv', 'dot-ipstv', 'https://ipstv.xup.workers.dev/__edge-health'),
    ]);

    const topDot = document.getElementById('topServerDot');
    if (ax.ok && ipx.ok) {
      if (topPill && topTxt) {
        topPill.className = 'pill server-pill';
        topTxt.textContent = `Online · ${ax.ms}ms`;
      }
      if (topDot) topDot.className = 'sync-indicator-dot';
      if (tileSub) tileSub.textContent = `Online (${ax.ms}ms)`;
    } else if (ax.ok || ipx.ok) {
      if (topPill && topTxt) {
        topPill.className = 'pill server-pill warn';
        topTxt.textContent = 'Degraded';
      }
      if (topDot) topDot.className = 'sync-indicator-dot warn';
      if (tileSub) tileSub.textContent = 'Partial edge';
    } else {
      if (topPill && topTxt) {
        topPill.className = 'pill server-pill err';
        topTxt.textContent = 'Offline';
      }
      if (topDot) topDot.className = 'sync-indicator-dot err';
      if (tileSub) tileSub.textContent = 'Check network';
    }
  }

  // Real Watch Streak & Firebase Authentication
  function getNowMs() {
    return Date.now() + serverOffsetMs;
  }

  function toUtcDateKey(ms = getNowMs()) {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }

  function fmtSec(total) {
    const s = Math.max(0, Math.floor(total));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${m}:${String(sec).padStart(2, '0')}`;
  }

  function loadGuestTimer() {
    localActiveSec = 0;
    try {
      const today = toUtcDateKey();
      const raw = localStorage.getItem(scopedStorageKey(STORAGE_KEYS.guestTimer));
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.utcDate === today) {
        localActiveSec = Math.max(0, Number(parsed.seconds) || 0);
      }
    } catch (_) {}
  }

  function saveGuestTimer() {
    try {
      localStorage.setItem(scopedStorageKey(STORAGE_KEYS.guestTimer), JSON.stringify({
        utcDate: toUtcDateKey(),
        seconds: localActiveSec,
      }));
    } catch (_) {}
  }

  async function ensureFirebase() {
    if (fbInitPromise) return fbInitPromise;
    fbInitPromise = (async () => {
      let fbConfig = null;
      for (const url of ['../firebase-config.json', `${API_BASE}/web-config`]) {
        try {
          const r = await fetch(url, { cache: 'no-store' });
          if (!r.ok) continue;
          const j = await r.json();
          if (j && typeof j.apiKey === 'string' && /^AIza[0-9A-Za-z_-]{20,}$/.test(j.apiKey.trim())) {
            fbConfig = {
              authDomain: 'livefyiptv.firebaseapp.com',
              projectId: 'gen-lang-client-0569752142',
              storageBucket: 'gen-lang-client-0569752142.firebasestorage.app',
              messagingSenderId: '393236362373',
              appId: '1:393236362373:web:bd930b5b9c1ff63bf725ec',
              ...j,
              apiKey: j.apiKey.trim(),
            };
            break;
          }
        } catch (_) {}
      }
      if (!fbConfig) return null;

      const [appM, authM, fsM] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js'),
      ]);
      const fbApp = appM.getApps().length > 0 ? appM.getApp() : appM.initializeApp(fbConfig);
      fbAuth = authM.getAuth(fbApp);
      await authM.setPersistence(fbAuth, authM.browserLocalPersistence).catch(() => {});
      fbDb = fsM.getFirestore(fbApp, FIRESTORE_DB_ID);
      fsMod = fsM;

      try {
        const cfgSnap = await fsM.getDoc(fsM.doc(fbDb, 'systemConfig', 'streakRewards'));
        if (cfgSnap.exists()) {
          streakConfig = { ...streakConfig, ...cfgSnap.data() };
        }
      } catch (_) {}

      authM.onAuthStateChanged(fbAuth, (user) => {
        onFirebaseUserChanged(user || null);
      });
      return { fbAuth, fbDb, authMod: authM, fsMod: fsM };
    })().catch(() => null);
    return fbInitPromise;
  }

  function clearListeners() {
    while (unsubs.length > 0) {
      try { unsubs.pop()(); } catch (_) {}
    }
  }

  async function apiStreak(path, method = 'GET', body = null) {
    if (!currentFbUser || !navigator.onLine) return { ok: false };
    try {
      const token = await currentFbUser.getIdToken();
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'omit',
      });
      const json = await res.json().catch(() => ({ ok: false }));
      if (typeof json.serverTimeMs === 'number') serverOffsetMs = json.serverTimeMs - Date.now();
      return json;
    } catch (_) {
      return { ok: false };
    }
  }

  async function startStreakSession() {
    if (!currentFbUser || serverSessionId || !navigator.onLine) return;
    const res = await apiStreak('/session/start', 'POST', { platform: tg ? 'telegram-miniapp' : 'web' });
    if (res && res.ok && res.sessionId) serverSessionId = res.sessionId;
  }

  async function sendStreakHeartbeat() {
    if (!currentFbUser || !serverSessionId || document.hidden || !navigator.onLine) return;
    if (streakDoc && streakDoc.lastCheckInDate === toUtcDateKey()) return;
    const res = await apiStreak('/session/heartbeat', 'POST', { sessionId: serverSessionId });
    if (res && res.ok) {
      localActiveSec = Math.max(localActiveSec, Number(res.accumulatedSeconds || 0));
      renderStreakUi();
      if (res.readyToCheckIn && streakDoc && streakDoc.preferredClaimMode === 'auto') {
        performCheckIn();
      }
    }
  }

  async function performCheckIn() {
    if (!currentFbUser || checkingIn) return;
    haptic('light');
    if (!serverSessionId) await startStreakSession();
    const fbLine = document.getElementById('streakFeedbackLine');
    if (!serverSessionId) {
      if (fbLine) {
        fbLine.textContent = 'Sign in and stay active for 5 minutes to verify check-in.';
        fbLine.hidden = false;
      }
      return;
    }
    checkingIn = true;
    renderStreakUi();
    const res = await apiStreak('/check-in', 'POST', { sessionId: serverSessionId });
    checkingIn = false;
    if (res && res.ok) {
      haptic('success');
      serverSessionId = '';
      notify(`Day ${res.streak ? res.streak.currentStreak : ''} streak verified!`);
    } else {
      haptic('error');
      if (fbLine) {
        fbLine.textContent = (res && res.error) || 'Check-in not ready yet.';
        fbLine.hidden = false;
      }
    }
    renderStreakUi();
  }

  async function claimReward(rewardId) {
    if (!currentFbUser || !rewardId) return;
    const res = await apiStreak('/claim-reward', 'POST', { rewardId });
    if (res && res.ok) {
      haptic('success');
      notify(`Claimed +${res.bonusMinutes}m Ad-Free Pass!`);
    } else {
      notify((res && res.error) || 'Unable to claim reward');
    }
  }

  async function setClaimMode(mode) {
    if (!currentFbUser || (mode !== 'auto' && mode !== 'manual')) return;
    haptic('light');
    const res = await apiStreak('/claim-mode', 'POST', { mode });
    if ((!res || !res.ok) && streakDoc && fbDb && fsMod) {
      await fsMod.updateDoc(
        fsMod.doc(fbDb, 'users', currentFbUser.uid, 'engagement', 'streak'),
        { preferredClaimMode: mode }
      ).catch(() => {});
    }
  }

  function resetActiveUserState() {
    clearListeners();
    currentFbUser = null;
    streakDoc = null;
    entitlementDoc = null;
    rewardList = [];
    serverSessionId = '';
    window.__ADMXTV_FB_USER__ = null;
    window.dispatchEvent(new CustomEvent('admxtv:auth-state', { detail: { user: null } }));
  }

  async function onFirebaseUserChanged(user) {
    const seq = ++authCheckSeq;
    clearListeners();

    if (!user) {
      resetActiveUserState();
      initTelegramUserPreview();
      renderStreakUi();
      return;
    }

    // Multi-account safety guard: verify restored Firebase user matches the active Telegram account
    const liveTgId = getActiveTelegramId();
    if (liveTgId) {
      let claimTgId = '';
      try {
        const tokenResult = await user.getIdTokenResult();
        if (seq !== authCheckSeq) return;
        const rawClaim = tokenResult && tokenResult.claims ? tokenResult.claims.telegramId : '';
        claimTgId = rawClaim != null ? String(rawClaim).trim() : '';
      } catch (_) {}
      if (seq !== authCheckSeq) return;

      const uidTgMatch = String(user.uid || '').startsWith('tg_') ? String(user.uid).slice(3) : '';
      const lastAutoTgId = getLastAutoVerifiedTgId();
      const mismatchedByClaim = Boolean(claimTgId && claimTgId !== liveTgId);
      const mismatchedByUid = Boolean(uidTgMatch && uidTgMatch !== liveTgId);
      const mismatchedByLastAuto = Boolean(!claimTgId && lastAutoTgId && lastAutoTgId !== liveTgId);

      if (mismatchedByClaim || mismatchedByUid || mismatchedByLastAuto) {
        resetActiveUserState();
        initTelegramUserPreview();
        renderStreakUi();
        tgAuthVerifiedForId = '';
        if (fbAuth) {
          try {
            const authM = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js');
            if (seq === authCheckSeq && fbAuth.currentUser && fbAuth.currentUser.uid === user.uid) {
              await authM.signOut(fbAuth).catch(() => {});
            }
          } catch (_) {}
        }
        if (seq === authCheckSeq) {
          signInWithTelegramMiniApp({ silent: true, force: true });
        }
        return;
      }

      if (claimTgId === liveTgId || uidTgMatch === liveTgId) {
        tgAuthVerifiedForId = liveTgId;
        try { sessionStorage.setItem(ACTIVE_TG_ID_SESSION_KEY, liveTgId); } catch (_) {}
      }
    }

    if (seq !== authCheckSeq) return;

    currentFbUser = user;
    window.__ADMXTV_FB_USER__ = user;
    window.dispatchEvent(new CustomEvent('admxtv:auth-state', { detail: { user } }));

    const tgUserMeta = (lastVerifiedTgMeta && (!liveTgId || String(lastVerifiedTgMeta.telegramId || '') === liveTgId))
      ? lastVerifiedTgMeta
      : getCachedTgUserForId(liveTgId);

    const activeTgInfo = getActiveTelegramUser();
    showVerifiedUser({
      uid: user.uid,
      telegramId: liveTgId || (tgUserMeta && tgUserMeta.telegramId) || '',
      username: (tgUserMeta && tgUserMeta.username) || (activeTgInfo && activeTgInfo.username) || '',
      firstName: user.displayName || (tgUserMeta && tgUserMeta.firstName) || (activeTgInfo && activeTgInfo.first_name) || user.email || 'Member',
      lastName: (tgUserMeta && tgUserMeta.lastName) || (activeTgInfo && activeTgInfo.last_name) || '',
      photoUrl: user.photoURL || (tgUserMeta && tgUserMeta.photoUrl) || (activeTgInfo && activeTgInfo.photo_url) || '',
    }, 'SYNCED');

    if (fbDb && fsMod) {
      const { doc, collection, query, orderBy, limit, onSnapshot } = fsMod;
      unsubs.push(onSnapshot(doc(fbDb, 'users', user.uid, 'engagement', 'streak'), (s) => {
        streakDoc = s.exists() ? s.data() : null;
        renderStreakUi();
      }, () => {}));
      unsubs.push(onSnapshot(doc(fbDb, 'users', user.uid, 'entitlements', 'adFree'), (s) => {
        entitlementDoc = s.exists() ? s.data() : null;
        renderStreakUi();
      }, () => {}));
      unsubs.push(onSnapshot(query(collection(fbDb, 'users', user.uid, 'rewardHistory'), orderBy('createdAt', 'desc'), limit(25)), (s) => {
        const list = [];
        s.forEach((d) => list.push({ id: d.id, ...d.data() }));
        rewardList = list;
        renderStreakUi();
      }, () => {}));
    }

    startStreakSession();
    renderStreakUi();
    if (tgReferralUi) tgReferralUi.refresh();
  }

  function renderStreakUi() {
    const reqSec = Number(streakConfig.minSessionSeconds || 300);
    const todayUtc = toUtcDateKey();
    const cur = streakDoc ? Number(streakDoc.currentStreak || 0) : 0;
    const longest = streakDoc ? Number(streakDoc.longestStreak || 0) : 0;
    const total = streakDoc ? Number(streakDoc.totalActiveDays || 0) : 0;
    const freeze = streakDoc ? Number(streakDoc.freezeAvailable || 0) : Number(streakConfig.weeklyFreezeLimit || 1);
    const checkedToday = Boolean(streakDoc && streakDoc.lastCheckInDate === todayUtc);
    const pct = checkedToday ? 100 : Math.min(100, Math.round((localActiveSec / Math.max(1, reqSec)) * 100));
    const claimMode = (streakDoc && streakDoc.preferredClaimMode) || streakConfig.defaultClaimMode || 'manual';

    const expMs = entitlementDoc ? Number(entitlementDoc.expiresAtMs || 0) : 0;
    const adFreeRemSec = Math.max(0, Math.floor((expMs - getNowMs()) / 1000));
    const adFreeActive = adFreeRemSec > 0;

    const topStreak = document.getElementById('streak');
    const rStreak = document.getElementById('rstreak');
    const pStreak = document.getElementById('pstreak');
    const rLong = document.getElementById('rlongest');
    const pTotal = document.getElementById('ptotaldays');
    const rAdFree = document.getElementById('radfree');
    const topPts = document.getElementById('points');
    const topPtsSub = document.getElementById('pointsSub');
    const tileSub = document.getElementById('tileStreakSub');

    if (topStreak) topStreak.textContent = String(cur);
    if (rStreak) rStreak.textContent = String(cur);
    if (pStreak) pStreak.textContent = String(cur);
    if (rLong) rLong.textContent = String(longest);
    if (pTotal) pTotal.textContent = String(total);
    if (rAdFree) rAdFree.textContent = adFreeActive ? fmtSec(adFreeRemSec) : 'STANDARD';

    if (topPts && topPtsSub) {
      if (adFreeActive) {
        topPts.textContent = fmtSec(adFreeRemSec);
        topPtsSub.textContent = 'Ad-Free';
      } else if (checkedToday) {
        topPts.textContent = 'DONE';
        topPtsSub.textContent = 'UTC Verified';
      } else {
        topPts.textContent = fmtSec(localActiveSec);
        topPtsSub.textContent = 'Session';
      }
    }
    if (tileSub) tileSub.textContent = cur > 0 ? `${cur} day streak` : 'Daily UTC rewards';

    const fill = document.getElementById('sessionProgressFill');
    const timer = document.getElementById('sessionTimerText');
    const lbl = document.getElementById('sessionStatusLabel');
    const freezeTxt = document.getElementById('freezeInfoText');
    const verifyBtn = document.getElementById('btnVerifyCheckIn');
    const homeDesc = document.getElementById('homeStreakDesc');

    if (fill) fill.style.width = `${pct}%`;
    if (timer) timer.textContent = checkedToday ? '5:00 / 5:00' : `${fmtSec(localActiveSec)} / ${fmtSec(reqSec)}`;
    if (lbl) lbl.textContent = checkedToday ? 'Verified Today (UTC)' : "Today's 5-Min Session";
    if (freezeTxt) freezeTxt.textContent = `Freeze: ${freeze} / ${streakConfig.weeklyFreezeLimit || 1} wk`;
    if (homeDesc) {
      homeDesc.textContent = checkedToday
        ? `Today's UTC check-in completed (${cur} day streak).`
        : `${fmtSec(localActiveSec)} / ${fmtSec(reqSec)} active today — watch 5 min to verify streak.`;
    }

    if (verifyBtn) {
      if (!currentFbUser) {
        verifyBtn.disabled = true;
        verifyBtn.textContent = 'Sign in to Verify';
      } else if (checkedToday) {
        verifyBtn.disabled = true;
        verifyBtn.textContent = 'Checked In Today';
      } else if (checkingIn) {
        verifyBtn.disabled = true;
        verifyBtn.textContent = 'Verifying…';
      } else {
        verifyBtn.disabled = localActiveSec < reqSec;
        verifyBtn.textContent = localActiveSec >= reqSec ? 'Verify Check-In' : 'Watch 5:00 to Verify';
      }
    }

    const modeAuto = document.getElementById('btnModeAuto');
    const modeManual = document.getElementById('btnModeManual');
    if (modeAuto) modeAuto.classList.toggle('active', claimMode === 'auto');
    if (modeManual) modeManual.classList.toggle('active', claimMode !== 'auto');

    const utcClock = document.getElementById('utcResetClock');
    if (utcClock) {
      const now = new Date(getNowMs());
      const nextMid = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
      const rem = Math.max(0, Math.floor((nextMid - now.getTime()) / 1000));
      const h = Math.floor(rem / 3600);
      const m = Math.floor((rem % 3600) / 60);
      const s = rem % 60;
      utcClock.textContent = `UTC ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    const msBox = document.getElementById('milestonesContainer');
    if (msBox) {
      msBox.textContent = '';
      const list = (streakConfig.milestones || DEFAULT_MILESTONES).filter((m) => m && m.enabled !== false);
      for (const m of list) {
        const row = document.createElement('div');
        row.className = 'milestone-row';
        const grow = document.createElement('div');
        grow.className = 'grow';
        const b = document.createElement('b');
        b.textContent = `Day ${m.day} Milestone`;
        const sm = document.createElement('small');
        sm.textContent = m.label || `+${m.bonusMinutes}m Ad-Free Pass`;
        grow.appendChild(b);
        grow.appendChild(sm);
        row.appendChild(grow);

        const matched = rewardList.find((r) => Number(r.milestoneDay) === Number(m.day) && r.status !== 'revoked');
        if (matched && matched.status === 'pending') {
          const cBtn = document.createElement('button');
          cBtn.type = 'button';
          cBtn.className = 'cta compact-cta';
          cBtn.textContent = 'Claim';
          cBtn.addEventListener('click', () => claimReward(matched.id));
          row.appendChild(cBtn);
        } else {
          const pill = document.createElement('span');
          pill.className = matched && matched.status === 'claimed' ? 'badge' : 'badge warn';
          pill.textContent = matched && matched.status === 'claimed' ? 'CLAIMED' : (cur >= m.day ? 'ELIGIBLE' : `${m.day - cur}d left`);
          row.appendChild(pill);
        }
        msBox.appendChild(row);
      }
    }
  }

  async function signIntoFirebaseWithCustomToken(customToken, user) {
    if (!customToken) return false;
    try {
      const ctx = await ensureFirebase();
      if (!ctx) return false;
      const cred = await ctx.authMod.signInWithCustomToken(ctx.fbAuth, customToken);
      const fullName = [user && user.firstName, user && user.lastName].filter(Boolean).join(' ').trim();
      const isTgPrimary = Boolean(cred && cred.user && String(cred.user.uid || '').startsWith('tg_'));
      if (cred && cred.user && (isTgPrimary || !cred.user.displayName) && fullName) {
        const patch = { displayName: fullName.slice(0, 60) };
        if (user && user.photoUrl && (isTgPrimary || !cred.user.photoURL)) {
          patch.photoURL = user.photoUrl;
        }
        await ctx.authMod.updateProfile(cred.user, patch).catch(() => {});
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function waitForTelegramInitData(maxWaitMs = 1500) {
    let initData = getLiveInitData();
    if (initData) return initData;
    const deadline = Date.now() + maxWaitMs;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 120));
      initData = getLiveInitData();
      if (initData) return initData;
    }
    return '';
  }

  async function reloadAccountScopedPreferences() {
    const [savedLang, savedFavs, savedRecent, savedPlaylist, savedCustomPls, savedNotifies, savedMinimal] = await Promise.all([
      storageGet(STORAGE_KEYS.lang),
      storageGet(STORAGE_KEYS.favs),
      storageGet(STORAGE_KEYS.recent),
      storageGet(STORAGE_KEYS.playlist),
      storageGet(CUSTOM_PLAYLISTS_KEY),
      storageGet(NOTIFY_CHANNELS_KEY),
      storageGet(MINIMAL_PLAYER_KEY),
    ]);

    const activeUser = getActiveTelegramUser();
    if (savedLang === 'bn' || savedLang === 'en') {
      lang = savedLang;
    } else if (activeUser && String(activeUser.language_code || '').startsWith('bn')) {
      lang = 'bn';
    } else {
      lang = 'en';
    }

    favorites = [];
    try {
      const pf = JSON.parse(savedFavs || '[]');
      if (Array.isArray(pf)) favorites = pf.filter((f) => f && safeUrl(f.url));
    } catch (_) {}

    recentHistory = [];
    try {
      const pr = JSON.parse(savedRecent || '[]');
      if (Array.isArray(pr)) recentHistory = pr.filter((r) => r && safeUrl(r.url));
    } catch (_) {}

    customPlaylists = [];
    try {
      const cp = JSON.parse(savedCustomPls || '[]');
      if (Array.isArray(cp)) customPlaylists = cp.filter((p) => p && p.name && safeUrl(p.url));
    } catch (_) {}

    notifiedChannels = new Set();
    try {
      const nf = JSON.parse(savedNotifies || '[]');
      if (Array.isArray(nf)) nf.forEach((u) => { if (typeof u === 'string') notifiedChannels.add(u); });
    } catch (_) {}

    minimalPlayerEnabled = savedMinimal === '1' || savedMinimal === 'true';
    applyMinimalPlayerMode();
    updateNotifyButtonUi();

    loadGuestTimer();
    updateFavMetrics();
    applyTranslations();
    return savedPlaylist || '';
  }

  async function handlePossibleTelegramAccountSwitch() {
    const liveTgId = getActiveTelegramId();
    if (!liveTgId) return;
    if (activeTelegramId && activeTelegramId !== liveTgId) {
      // User switched Telegram accounts inside the same WebView session
      activeTelegramId = liveTgId;
      tgAuthVerifiedForId = '';
      tgAuthRetryCount = 0;
      lastVerifiedTgMeta = null;
      resetActiveUserState();
      applyTelegramChrome();
      initTelegramUserPreview();
      await reloadAccountScopedPreferences();
      await signInWithTelegramMiniApp({ silent: true, force: true });
      return;
    }
    if (!activeTelegramId) {
      activeTelegramId = liveTgId;
    }
    if (tgAuthVerifiedForId !== liveTgId || !currentFbUser) {
      await signInWithTelegramMiniApp({ silent: true });
    }
  }

  async function signInWithTelegramMiniApp({ silent = false, force = false } = {}) {
    if (!silent) haptic('light');
    const badge = document.getElementById('accountBadge');
    const pSub = document.getElementById('profileSub');
    const btn = document.getElementById('btnTgSignIn');

    const initData = getLiveInitData();
    if (!initData) {
      if (!silent) {
        if (badge) {
          badge.textContent = 'BROWSER';
          badge.className = 'badge warn';
        }
        notify('Open inside Telegram for instant login, or use Email / Google.');
      }
      return false;
    }

    const liveTgId = getActiveTelegramId();
    if (liveTgId) activeTelegramId = liveTgId;

    if (!force && liveTgId && tgAuthVerifiedForId === liveTgId && currentFbUser) {
      return true;
    }

    if (tgAuthInFlight) {
      if (force) tgAuthPendingForce = true;
      return false;
    }

    clearTimeout(tgAuthRetryTimer);
    tgAuthInFlight = true;
    if (btn) btn.disabled = true;
    if (badge) {
      badge.textContent = silent ? 'AUTO-LOGIN' : 'VERIFYING';
      badge.className = 'badge';
    }

    const attemptTgId = liveTgId;
    let shouldRetry = false;
    let success = false;

    try {
      const res = await fetch(`${API_BASE}/auth/telegram`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'webapp', initData }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.user || !data.customToken) {
        shouldRetry = res.status >= 500 || res.status === 429 || res.status === 0;
        const err = new Error(data.error || `HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }

      // Guard against account switch happening mid-flight
      const postTgId = getActiveTelegramId();
      if (attemptTgId && postTgId && postTgId !== attemptTgId) {
        tgAuthPendingForce = true;
        return false;
      }

      const verifiedTgId = String(data.user.telegramId || attemptTgId || '').trim();
      lastVerifiedTgMeta = data.user;
      if (verifiedTgId) {
        activeTelegramId = verifiedTgId;
        tgAuthVerifiedForId = verifiedTgId;
        setCachedTgUserForId(verifiedTgId, data.user);
      }

      const fbSynced = await signIntoFirebaseWithCustomToken(data.customToken, data.user);
      showVerifiedUser(data.user, fbSynced ? 'SYNCED' : 'TELEGRAM');
      tgAuthRetryCount = 0;
      success = true;
      if (!silent) {
        haptic('success');
        notify(lang === 'bn' ? 'টেলিগ্রাম অ্যাকাউন্ট সফলভাবে লগইন হয়েছে!' : 'Telegram account signed in!');
      }
    } catch (err) {
      const isNetworkErr = !err || err.status === undefined;
      if (isNetworkErr) shouldRetry = true;
      if (err && err.status === 401 && attemptTgId) {
        clearCachedTgUserForId(attemptTgId);
      }
      if (badge) {
        badge.textContent = 'RETRY';
        badge.className = 'badge err';
      }
      if (pSub && !silent) pSub.textContent = (err && err.message) || 'Tap to retry Telegram login';
      if (silent && shouldRetry && tgAuthRetryCount < 2) {
        tgAuthRetryCount += 1;
        tgAuthRetryTimer = setTimeout(() => {
          signInWithTelegramMiniApp({ silent: true, force: true });
        }, 1200 * tgAuthRetryCount);
      }
    } finally {
      tgAuthInFlight = false;
      if (btn) btn.disabled = false;
      if (tgAuthPendingForce) {
        tgAuthPendingForce = false;
        setTimeout(() => signInWithTelegramMiniApp({ silent: true, force: true }), 50);
      }
    }
    return success;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    applyTelegramChrome();
    activeTelegramId = getActiveTelegramId();
    initTelegramUserPreview();

    const webapp = getTg();
    if (webapp && typeof webapp.onEvent === 'function') {
      webapp.onEvent('themeChanged', applyTelegramChrome);
      webapp.onEvent('activated', () => { handlePossibleTelegramAccountSwitch(); });
      if (webapp.BackButton) {
        webapp.onEvent('backButtonClicked', () => {
          if (activePage !== 'live') go('live');
        });
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) handlePossibleTelegramAccountSwitch();
    });
    window.addEventListener('focus', () => {
      handlePossibleTelegramAccountSwitch();
    });
    window.addEventListener('pageshow', () => {
      handlePossibleTelegramAccountSwitch();
    });

    const savedPlaylist = await reloadAccountScopedPreferences();

    // Only hydrate cached Telegram profile when it matches the exact active Telegram account ID
    if (activeTelegramId) {
      const cached = getCachedTgUserForId(activeTelegramId);
      if (cached) showVerifiedUser(cached, 'TELEGRAM');
    }

    // Bottom Navigation & Quick Tiles
    document.querySelectorAll('.nav').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic('light');
        go(btn.dataset.page);
      });
    });

    document.getElementById('btnHeroWatch')?.addEventListener('click', () => { haptic('light'); go('live'); });
    document.getElementById('btnViewAllPopular')?.addEventListener('click', () => { haptic('light'); go('live'); });
    document.getElementById('tileSaved')?.addEventListener('click', () => { haptic('light'); go('saved'); });
    document.getElementById('tileStreak')?.addEventListener('click', () => { haptic('light'); go('rewards'); });
    document.getElementById('btnHomeStreakAction')?.addEventListener('click', () => { haptic('light'); go('rewards'); });
    document.getElementById('topAdFreeBtn')?.addEventListener('click', () => { haptic('light'); go('rewards'); });
    document.getElementById('tileApps')?.addEventListener('click', () => { haptic('light'); go('profile', 'appsHub'); });
    document.getElementById('tileStatus')?.addEventListener('click', () => { haptic('light'); go('profile', 'statusHub'); });
    document.getElementById('topServerPill')?.addEventListener('click', () => { haptic('light'); go('profile', 'statusHub'); });

    document.getElementById('btn-lang-toggle')?.addEventListener('click', () => {
      haptic('light');
      lang = lang === 'en' ? 'bn' : 'en';
      storageSet(STORAGE_KEYS.lang, lang);
      applyTranslations();
    });

    // Unified /WEB/ Category Switcher inside Live TV
    document.querySelectorAll('#playlistBar .filter').forEach((b) => {
      b.addEventListener('click', () => {
        haptic('light');
        setWebCategory(b.dataset.webCat || 'live');
      });
    });

    // Header actions (matches /WEB/)
    document.getElementById('brandReloadLink')?.addEventListener('click', (ev) => {
      ev.preventDefault();
      haptic('light');
      go('live');
    });
    document.getElementById('headerAccountBtn')?.addEventListener('click', () => {
      haptic('light');
      go('profile');
    });
    document.getElementById('sleepOpenBtn')?.addEventListener('click', () => {
      haptic('light');
      const m = document.getElementById('sleepModal');
      if (m) m.hidden = false;
    });
    document.getElementById('sleepCancel')?.addEventListener('click', () => {
      const m = document.getElementById('sleepModal');
      if (m) m.hidden = true;
    });
    document.getElementById('sleepModal')?.addEventListener('click', (ev) => {
      if (ev.target && ev.target.id === 'sleepModal') ev.target.hidden = true;
    });
    document.querySelectorAll('#sleepModal .sleep-opt').forEach((opt) => {
      opt.addEventListener('click', () => {
        haptic('light');
        setSleepTimer(Number(opt.dataset.min || 0));
        const m = document.getElementById('sleepModal');
        if (m) m.hidden = true;
      });
    });

    document.getElementById('addPlaylistBtn')?.addEventListener('click', () => {
      haptic('light');
      openAddPlaylistModal('playlist');
    });
    document.getElementById('myPlaylistsAddBtn')?.addEventListener('click', () => {
      haptic('light');
      openAddPlaylistModal('playlist');
    });
    document.getElementById('headerSettingsBtn')?.addEventListener('click', () => {
      haptic('light');
      openAddPlaylistModal('settings');
    });
    const closeAddModal = () => {
      const m = document.getElementById('addPlaylistModal');
      if (m) m.hidden = true;
    };
    document.getElementById('closeModalHeaderBtn')?.addEventListener('click', closeAddModal);
    document.getElementById('cancelPlaylistBtn')?.addEventListener('click', closeAddModal);
    document.getElementById('addPlaylistModal')?.addEventListener('click', (ev) => {
      if (ev.target && ev.target.id === 'addPlaylistModal') closeAddModal();
    });
    document.querySelectorAll('#addPlaylistModal .modal-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        haptic('light');
        switchModalTab(tabBtn.dataset.tab || 'playlist');
      });
    });
    document.getElementById('savePlaylistBtn')?.addEventListener('click', () => {
      const nameEl = document.getElementById('playlistName');
      const urlEl = document.getElementById('playlistUrl');
      const name = String((nameEl && nameEl.value) || '').trim();
      const url = safeUrl(urlEl && urlEl.value);
      if (!name || !url) {
        notify('Enter both playlist name and valid http/https URL');
        return;
      }
      customPlaylists.unshift({ name: name.slice(0, 48), url });
      customPlaylists = customPlaylists.slice(0, 12);
      storageSet(CUSTOM_PLAYLISTS_KEY, JSON.stringify(customPlaylists));
      renderCustomPlaylists();
      if (nameEl) nameEl.value = '';
      if (urlEl) urlEl.value = '';
      closeAddModal();
      loadCustomM3uFeed(url, name);
    });
    document.getElementById('playSingleBtn')?.addEventListener('click', () => {
      const urlEl = document.getElementById('singleUrl');
      const url = safeUrl(urlEl && urlEl.value);
      if (!url) {
        notify('Enter a valid .m3u8, .flv, or .mp4 URL');
        return;
      }
      if (urlEl) urlEl.value = '';
      closeAddModal();
      playChannel({ name: 'Direct Stream', group: 'Custom URL', logo: '', url, isLive: true, isMovie: false });
    });
    document.getElementById('settingsLangToggle')?.addEventListener('click', () => {
      haptic('light');
      lang = lang === 'en' ? 'bn' : 'en';
      storageSet(STORAGE_KEYS.lang, lang);
      applyTranslations();
    });
    const settingsApBtn = document.getElementById('settingsAutoPlayToggle');
    const syncApStatus = () => {
      const st = document.getElementById('settingsAutoPlayStatus');
      if (st) st.textContent = autoPlayEnabled ? 'ON' : 'OFF';
    };
    settingsApBtn?.addEventListener('click', () => {
      haptic('light');
      autoPlayEnabled = !autoPlayEnabled;
      const apChk = document.getElementById('tgAutoPlayToggle');
      if (apChk) apChk.checked = autoPlayEnabled;
      try { localStorage.setItem(AUTO_PLAY_KEY, autoPlayEnabled ? '1' : '0'); } catch (_) {}
      syncApStatus();
    });
    document.getElementById('settingsMinimalPlayerToggle')?.addEventListener('click', () => {
      haptic('light');
      minimalPlayerEnabled = !minimalPlayerEnabled;
      storageSet(MINIMAL_PLAYER_KEY, minimalPlayerEnabled ? '1' : '0');
      applyMinimalPlayerMode();
    });
    document.getElementById('settingsClearHistoryBtn')?.addEventListener('click', () => {
      haptic('light');
      recentHistory = [];
      storageSet(STORAGE_KEYS.recent, '[]');
      renderSaved();
      renderContinueWatching();
      updateResumeButton();
      notify('Watch history cleared');
    });

    // Bidirectional Search sync between header & discovery toolbar
    const tgSearchInput = document.getElementById('search');
    const hdrSearchInput = document.getElementById('headerChannelSearch');
    let tgSearchTimer = null;
    const triggerSearch = (immediate = false) => {
      const clearBtn = document.getElementById('btnClearSearch');
      if (clearBtn && tgSearchInput) clearBtn.hidden = tgSearchInput.value.trim().length === 0;
      clearTimeout(tgSearchTimer);
      if (immediate) {
        currentPage = 1;
        renderChannels();
        return;
      }
      tgSearchTimer = setTimeout(() => {
        tgSearchTimer = null;
        currentPage = 1;
        renderChannels();
      }, 250);
    };
    if (tgSearchInput) {
      tgSearchInput.addEventListener('input', () => {
        if (hdrSearchInput && hdrSearchInput.value !== tgSearchInput.value) hdrSearchInput.value = tgSearchInput.value;
        triggerSearch(false);
      });
      tgSearchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          triggerSearch(true);
        }
      });
      document.getElementById('btnClearSearch')?.addEventListener('click', () => {
        tgSearchInput.value = '';
        if (hdrSearchInput) hdrSearchInput.value = '';
        triggerSearch(true);
        tgSearchInput.focus();
      });
    }
    if (hdrSearchInput) {
      hdrSearchInput.addEventListener('input', () => {
        if (tgSearchInput && tgSearchInput.value !== hdrSearchInput.value) tgSearchInput.value = hdrSearchInput.value;
        if (activePage !== 'live') go('live');
        triggerSearch(false);
      });
      hdrSearchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (activePage !== 'live') go('live');
          triggerSearch(true);
        }
      });
    }
    document.getElementById('searchBtn')?.addEventListener('click', () => {
      haptic('light');
      triggerSearch(true);
    });

    // Voice Search
    const voiceBtn = document.getElementById('voiceSearchBtn');
    if (voiceBtn) {
      let recognition = null;
      voiceBtn.addEventListener('click', () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
          notify('Voice search is not supported in this browser');
          return;
        }
        if (recognition) {
          try { recognition.stop(); } catch (_) {}
          recognition = null;
          voiceBtn.classList.remove('listening');
          return;
        }
        recognition = new SR();
        recognition.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
        recognition.interimResults = false;
        voiceBtn.classList.add('listening');
        recognition.onresult = (ev) => {
          const transcript = (ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || '';
          if (transcript && tgSearchInput) {
            tgSearchInput.value = transcript;
            if (hdrSearchInput) hdrSearchInput.value = transcript;
            triggerSearch(true);
            notify(`Searching: ${transcript}`);
          }
        };
        recognition.onerror = () => notify('Could not recognize voice query');
        recognition.onend = () => {
          voiceBtn.classList.remove('listening');
          recognition = null;
        };
        try { recognition.start(); } catch (_) { voiceBtn.classList.remove('listening'); recognition = null; }
      });
    }

    // AI Find button & inline banner
    document.getElementById('aiSearchBtn')?.addEventListener('click', () => {
      haptic('light');
      runAiChannelFinder(tgSearchInput ? tgSearchInput.value : '');
    });
    document.getElementById('aiResultCloseBtn')?.addEventListener('click', () => {
      const b = document.getElementById('aiResultBanner');
      if (b) b.hidden = true;
    });

    // Viewer stats popover & Channel notify button
    const statsBtn = document.getElementById('nowPlayingStatsBtn');
    const statsPop = document.getElementById('viewerStatsPopover');
    if (statsBtn && statsPop) {
      statsBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const nextHidden = !statsPop.hidden;
        statsPop.hidden = nextHidden;
        statsBtn.setAttribute('aria-expanded', String(!nextHidden));
      });
      document.getElementById('vspCloseBtn')?.addEventListener('click', () => {
        statsPop.hidden = true;
        statsBtn.setAttribute('aria-expanded', 'false');
      });
      document.addEventListener('click', (ev) => {
        if (!statsPop.hidden && !statsPop.contains(ev.target) && !statsBtn.contains(ev.target)) {
          statsPop.hidden = true;
          statsBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }
    document.getElementById('channelNotifyBtn')?.addEventListener('click', () => {
      if (!currentChannel || !currentChannel.url) {
        notify('Select a channel first');
        return;
      }
      haptic('light');
      if (notifiedChannels.has(currentChannel.url)) {
        notifiedChannels.delete(currentChannel.url);
        notify('Channel alert turned off');
      } else {
        notifiedChannels.add(currentChannel.url);
        notify(`Alerts enabled for ${currentChannel.name}`);
      }
      storageSet(NOTIFY_CHANNELS_KEY, JSON.stringify(Array.from(notifiedChannels)));
      updateNotifyButtonUi();
    });

    // Pagination & View All controls
    document.getElementById('prevPageBtn')?.addEventListener('click', () => {
      if (currentPage > 1) {
        haptic('light');
        currentPage -= 1;
        renderChannels();
        document.getElementById('allchannels')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    document.getElementById('nextPageBtn')?.addEventListener('click', () => {
      const totalPages = Math.max(1, Math.ceil(filteredChannels.length / PAGE_SIZE));
      if (currentPage < totalPages) {
        haptic('light');
        currentPage += 1;
        renderChannels();
        document.getElementById('allchannels')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    document.getElementById('jumpBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('jumpInput');
      const totalPages = Math.max(1, Math.ceil(filteredChannels.length / PAGE_SIZE));
      const target = Math.floor(Number(inp && inp.value));
      if (!target || target < 1 || target > totalPages) {
        notify(`Enter a page between 1 and ${totalPages}`);
        return;
      }
      haptic('light');
      currentPage = target;
      if (inp) inp.value = '';
      renderChannels();
      document.getElementById('allchannels')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.getElementById('liveGuideViewAllBtn')?.addEventListener('click', () => {
      haptic('light');
      viewAllMode = !viewAllMode;
      currentPage = 1;
      renderChannels();
    });

    // Lower Personal Row buttons
    document.getElementById('tgClearContinueBtn')?.addEventListener('click', () => {
      haptic('light');
      recentHistory = [];
      storageSet(STORAGE_KEYS.recent, '[]');
      renderContinueWatching();
      renderSaved();
      updateResumeButton();
      notify('Continue Watching cleared');
    });
    document.getElementById('myFavoritesSummaryCard')?.addEventListener('click', () => {
      haptic('light');
      setWebCategory('favorites');
      document.getElementById('allchannels')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Auto-Play toggle persistence
    const autoPlayToggle = document.getElementById('tgAutoPlayToggle');
    if (autoPlayToggle) {
      try {
        const savedAp = localStorage.getItem(AUTO_PLAY_KEY);
        if (savedAp === '0' || savedAp === 'false') autoPlayEnabled = false;
      } catch (_) {}
      autoPlayToggle.checked = autoPlayEnabled;
      syncApStatus();
      autoPlayToggle.addEventListener('change', () => {
        autoPlayEnabled = Boolean(autoPlayToggle.checked);
        try { localStorage.setItem(AUTO_PLAY_KEY, autoPlayEnabled ? '1' : '0'); } catch (_) {}
        syncApStatus();
      });
    }

    // Sort dropdown menu
    const sortBtn = document.getElementById('btnTgSort');
    const sortMenu = document.getElementById('tgSortMenu');
    const sortLabel = document.getElementById('tgSortLabel');
    if (sortBtn && sortMenu) {
      sortBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const nextHidden = !sortMenu.hidden;
        sortMenu.hidden = nextHidden;
        sortBtn.setAttribute('aria-expanded', String(!nextHidden));
      });
      sortMenu.querySelectorAll('.sort-option').forEach((opt) => {
        opt.addEventListener('click', () => {
          sortMode = opt.dataset.sort || 'default';
          currentPage = 1;
          sortMenu.querySelectorAll('.sort-option').forEach((o) => o.classList.toggle('active', o === opt));
          if (sortLabel) sortLabel.textContent = sortMode === 'name' ? 'A–Z' : sortMode === 'name-desc' ? 'Z–A' : 'Sort';
          sortMenu.hidden = true;
          sortBtn.setAttribute('aria-expanded', 'false');
          renderChannels();
        });
      });
      document.addEventListener('click', () => {
        if (!sortMenu.hidden) {
          sortMenu.hidden = true;
          sortBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // TV Guide modal & Check Status controls
    document.getElementById('btnTgEpgGuide')?.addEventListener('click', () => {
      haptic('light');
      openTgEpgModal();
    });
    document.getElementById('tgEpgSearchInput')?.addEventListener('input', (ev) => {
      renderTgEpgRows(ev.target.value);
    });
    document.getElementById('btnCloseTgEpg')?.addEventListener('click', () => {
      const m = document.getElementById('tgEpgModal');
      if (m) m.hidden = true;
    });
    document.getElementById('tgEpgModal')?.addEventListener('click', (ev) => {
      if (ev.target && ev.target.id === 'tgEpgModal') ev.target.hidden = true;
    });
    document.getElementById('btnTgCheckStatus')?.addEventListener('click', () => {
      haptic('light');
      checkVisibleStreamsHealth();
    });
    document.getElementById('btnNwOpenChat')?.addEventListener('click', () => {
      if (tgLiveChat) tgLiveChat.setOpen(!tgLiveChat.isOpen());
    });

    document.getElementById('btnRefreshChannels')?.addEventListener('click', () => {
      haptic('light');
      loadPlaylist(activeWebCategory);
    });
    document.getElementById('btnLoadMore')?.addEventListener('click', () => {
      haptic('light');
      viewAllMode = true;
      renderChannels();
    });

    document.getElementById('btnResumeRecent')?.addEventListener('click', () => {
      if (recentHistory.length > 0) playChannel(recentHistory[0]);
    });
    document.getElementById('btnPrevCh')?.addEventListener('click', () => zapChannel(-1));
    document.getElementById('btnNextCh')?.addEventListener('click', () => zapChannel(1));
    document.getElementById('btnReloadStream')?.addEventListener('click', () => {
      if (currentChannel) {
        notify('Reloading stream…');
        playChannel(currentChannel, { updateHash: false });
      }
    });
    document.getElementById('btnFavCurrent')?.addEventListener('click', () => {
      if (currentChannel) toggleFav(currentChannel);
      else notify('Select a channel first');
    });

    const videoEl = document.getElementById('video-player');
    const overlayEl = document.getElementById('player-overlay');
    const playerStageEl = document.getElementById('playerStage');
    const playerShellEl = document.getElementById('playerShell');
    const bufferingEl = document.getElementById('bufferingIndicator');
    const hidePlayerOverlay = () => {
      if (overlayEl) {
        overlayEl.classList.add('hidden');
        overlayEl.hidden = true;
      }
    };

    document.getElementById('errorTryNextBtn')?.addEventListener('click', () => zapChannel(1));
    document.getElementById('errorReloadBtn')?.addEventListener('click', () => {
      if (currentChannel) playChannel(currentChannel, { updateHash: false });
    });
    document.getElementById('liveChatEdgeTab')?.addEventListener('click', () => {
      if (fsSuggestOpen) setFsSuggestOpen(false);
      if (tgLiveChat) tgLiveChat.setOpen(!tgLiveChat.isOpen());
    });

    document.getElementById('btnPlayPause')?.addEventListener('click', () => {
      if (!videoEl) return;
      haptic('light');
      if (!currentChannel && filteredChannels.length > 0) {
        playChannel(filteredChannels[0]);
        return;
      }
      if (videoEl.paused) videoEl.play().catch(() => {});
      else videoEl.pause();
      revealPlayerControls();
    });

    document.getElementById('liveIndicator')?.addEventListener('click', () => {
      haptic('light');
      if (videoEl && Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
        videoEl.currentTime = Math.max(0, videoEl.duration - 2);
        videoEl.play().catch(() => {});
      } else if (currentChannel) {
        playChannel(currentChannel, { updateHash: false });
      }
      notify('Synced to Live Edge');
    });

    // Screenshot capture button
    document.getElementById('screenshotBtn')?.addEventListener('click', () => {
      haptic('light');
      if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
        notify('Play a video stream first to capture a screenshot');
        return;
      }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = videoEl.videoWidth;
        canvas.height = videoEl.videoHeight;
        canvas.getContext('2d').drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `admxtv-${slugifyChannelName((currentChannel && currentChannel.name) || 'snapshot')}.png`;
        a.click();
        notify('Screenshot saved!');
      } catch (_) {
        notify('Screenshot blocked by stream CORS policy');
      }
    });

    // Aspect Ratio toggle
    document.getElementById('screenSizeBtn')?.addEventListener('click', () => {
      if (!videoEl) return;
      haptic('light');
      aspectModeIdx = (aspectModeIdx + 1) % ASPECT_MODES.length;
      const mode = ASPECT_MODES[aspectModeIdx];
      videoEl.style.objectFit = mode.fit;
      notify(mode.label);
    });

    // Popover Menu toggles: Quality, Speed, Audio Tracks, Subtitles
    const bindMenuToggle = (btnId, menuId, onOpen) => {
      document.getElementById(btnId)?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        haptic('light');
        const menu = document.getElementById(menuId);
        if (!menu) return;
        const willOpen = !menu.classList.contains('active');
        closeAllPlayerMenus();
        if (willOpen) {
          if (onOpen) onOpen();
          menu.classList.add('active');
          revealPlayerControls(true);
        } else {
          revealPlayerControls();
        }
      });
    };
    bindMenuToggle('qualityBtn', 'qualityMenu', () => renderQualityMenu(hlsInstance ? hlsInstance.levels : []));
    bindMenuToggle('speedBtn', 'speedPopup', renderSpeedMenu);
    bindMenuToggle('audioTrackBtn', 'audioTrackMenu', () => renderAudioTrackMenu(hlsInstance ? hlsInstance.audioTracks : []));
    bindMenuToggle('ccBtn', 'ccMenu', () => renderSubtitleMenu(hlsInstance ? hlsInstance.subtitleTracks : []));

    document.getElementById('playerSettingsTriggerBtn')?.addEventListener('click', () => {
      haptic('light');
      closeAllPlayerMenus();
      openAddPlaylistModal('settings');
    });

    document.addEventListener('click', (ev) => {
      if (anyPlayerMenuOpen() && playerStageEl && !ev.target.closest('.quality-menu, .speed-popup, .track-menu, #qualityBtn, #speedBtn, #audioTrackBtn, #ccBtn')) {
        closeAllPlayerMenus();
      }
    });

    // Tap / Double-tap zones + idle auto-hide
    const tapZone = document.getElementById('tapZone');
    let lastTapMs = 0;
    let lastTapSide = '';
    if (tapZone && videoEl) {
      tapZone.addEventListener('click', (ev) => {
        const rect = tapZone.getBoundingClientRect();
        const relX = (ev.clientX - rect.left) / Math.max(1, rect.width);
        const now = Date.now();
        const side = relX < 0.28 ? 'left' : relX > 0.72 ? 'right' : 'center';
        if (side !== 'center' && side === lastTapSide && (now - lastTapMs) < 320 && currentChannel && currentChannel.isMovie) {
          const delta = side === 'left' ? -10 : 10;
          videoEl.currentTime = Math.max(0, Math.min(videoEl.duration || Infinity, (videoEl.currentTime || 0) + delta));
          showSkipFeedback(side);
          lastTapMs = 0;
          return;
        }
        lastTapMs = now;
        lastTapSide = side;
        if (anyPlayerMenuOpen()) {
          closeAllPlayerMenus();
          return;
        }
        const bar = document.getElementById('tgControlsBar');
        if (bar && bar.classList.contains('show-controls') && !videoEl.paused) {
          bar.classList.remove('show-controls');
        } else {
          revealPlayerControls();
        }
      });
    }
    if (playerStageEl) {
      playerStageEl.addEventListener('mousemove', () => revealPlayerControls());
      playerStageEl.addEventListener('touchstart', () => revealPlayerControls(), { passive: true });
    }

    // VOD Progress / Seek Bar with drag & hover preview
    const progWrap = document.getElementById('progressBarWrapper');
    const progFill = document.getElementById('progressFill');
    const progBuf = document.getElementById('progressBuffered');
    const progThumb = document.getElementById('progressThumb');
    const seekPreview = document.getElementById('seekPreview');
    const curTimeEl = document.getElementById('currentTime');
    const durTimeEl = document.getElementById('durationTime');
    let isSeeking = false;

    const seekAtClientX = (clientX) => {
      if (!progWrap || !videoEl || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) return;
      const rect = progWrap.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const target = ratio * videoEl.duration;
      videoEl.currentTime = target;
      const pct = `${ratio * 100}%`;
      if (progFill) progFill.style.width = pct;
      if (progThumb) progThumb.style.left = pct;
      if (curTimeEl) curTimeEl.textContent = formatPlayerTime(target);
    };

    if (progWrap) {
      progWrap.addEventListener('pointerdown', (ev) => {
        isSeeking = true;
        progWrap.classList.add('dragging');
        progWrap.setPointerCapture?.(ev.pointerId);
        seekAtClientX(ev.clientX);
      });
      progWrap.addEventListener('pointermove', (ev) => {
        if (!videoEl || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) return;
        const rect = progWrap.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
        if (seekPreview) {
          seekPreview.style.display = 'block';
          seekPreview.style.left = `${ratio * 100}%`;
          seekPreview.textContent = formatPlayerTime(ratio * videoEl.duration);
        }
        if (isSeeking) seekAtClientX(ev.clientX);
      });
      progWrap.addEventListener('pointerup', () => {
        isSeeking = false;
        progWrap.classList.remove('dragging');
      });
      progWrap.addEventListener('pointerleave', () => {
        if (seekPreview) seekPreview.style.display = 'none';
      });
    }

    if (videoEl) {
      ['play', 'playing', 'loadeddata', 'canplay'].forEach((evName) => {
        videoEl.addEventListener(evName, () => {
          hidePlayerOverlay();
          if (bufferingEl) bufferingEl.hidden = true;
          updatePlayPauseIcon(true);
          revealPlayerControls();
        });
      });
      videoEl.addEventListener('waiting', () => {
        if (bufferingEl && currentChannel) bufferingEl.hidden = false;
      });
      videoEl.addEventListener('pause', () => {
        updatePlayPauseIcon(false);
        revealPlayerControls(true);
      });
      videoEl.addEventListener('ended', () => {
        updatePlayPauseIcon(false);
        if (autoPlayEnabled) zapChannel(1);
      });
      videoEl.addEventListener('timeupdate', () => {
        if (isSeeking || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) return;
        const ratio = Math.max(0, Math.min(1, videoEl.currentTime / videoEl.duration));
        const pct = `${ratio * 100}%`;
        if (progFill) progFill.style.width = pct;
        if (progThumb) progThumb.style.left = pct;
        if (curTimeEl) curTimeEl.textContent = formatPlayerTime(videoEl.currentTime);
        if (durTimeEl) durTimeEl.textContent = formatPlayerTime(videoEl.duration);
        if (progBuf && videoEl.buffered && videoEl.buffered.length > 0) {
          const end = videoEl.buffered.end(videoEl.buffered.length - 1);
          progBuf.style.width = `${Math.min(100, (end / videoEl.duration) * 100)}%`;
        }
      });
    }

    // Volume slider + Mute icon sync
    const muteBtn = document.getElementById('btnMute');
    const volSlider = document.getElementById('volumeSlider');
    const volBox = document.getElementById('volumeBox');
    if (videoEl && volSlider) {
      try {
        const sv = localStorage.getItem('admxtv_tg_volume_v1');
        if (sv !== null && Number.isFinite(Number(sv))) {
          videoEl.volume = Math.max(0, Math.min(1, Number(sv)));
          volSlider.value = String(videoEl.volume);
        }
      } catch (_) {}
      updateMuteIcon(videoEl.muted, videoEl.volume);
      volSlider.addEventListener('input', () => {
        const v = Math.max(0, Math.min(1, Number(volSlider.value)));
        videoEl.volume = v;
        videoEl.muted = v === 0;
        try { localStorage.setItem('admxtv_tg_volume_v1', String(v)); } catch (_) {}
        updateMuteIcon(videoEl.muted, videoEl.volume);
      });
    }
    if (muteBtn && videoEl) {
      muteBtn.addEventListener('click', () => {
        haptic('light');
        if (volBox && window.matchMedia && window.matchMedia('(hover: none)').matches && !volBox.classList.contains('open')) {
          volBox.classList.add('open');
          clearTimeout(volBox.__hideTimer);
          volBox.__hideTimer = setTimeout(() => volBox.classList.remove('open'), 3200);
          return;
        }
        videoEl.muted = !videoEl.muted;
        if (!videoEl.muted && videoEl.volume === 0) {
          videoEl.volume = 0.8;
          if (volSlider) volSlider.value = '0.8';
        }
        updateMuteIcon(videoEl.muted, videoEl.volume);
      });
    }
    document.getElementById('btnPip')?.addEventListener('click', async () => {
      haptic('light');
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else if (videoEl && typeof videoEl.requestPictureInPicture === 'function') await videoEl.requestPictureInPicture();
      } catch (_) {
        notify('Picture-in-Picture is unavailable for this stream');
      }
    });
    document.getElementById('btnFullscreen')?.addEventListener('click', () => {
      haptic('light');
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (playerShellEl && playerShellEl.requestFullscreen) {
        playerShellEl.requestFullscreen().catch(() => {
          if (videoEl && videoEl.webkitEnterFullscreen) videoEl.webkitEnterFullscreen();
        });
      } else if (videoEl && videoEl.webkitEnterFullscreen) {
        videoEl.webkitEnterFullscreen();
      }
    });

    document.getElementById('btnClearHistory')?.addEventListener('click', () => {
      haptic('light');
      recentHistory = [];
      storageSet(STORAGE_KEYS.recent, '[]');
      renderContinueWatching();
      renderSaved();
      updateResumeButton();
    });

    // Streak, Auth & Server actions
    document.getElementById('btnTgSignIn')?.addEventListener('click', () => signInWithTelegramMiniApp({ silent: false, force: true }));
    document.getElementById('btnVerifyCheckIn')?.addEventListener('click', performCheckIn);
    document.getElementById('btnModeAuto')?.addEventListener('click', () => setClaimMode('auto'));
    document.getElementById('btnModeManual')?.addEventListener('click', () => setClaimMode('manual'));
    document.getElementById('btnPingServers')?.addEventListener('click', () => {
      haptic('light');
      pingServers();
    });

    for (const [elId, href] of [['linkCommunity', COMMUNITY_URL], ['linkCreator', CREATOR_URL], ['footerCreatorLink', CREATOR_URL]]) {
      const el = document.getElementById(elId);
      if (el) {
        el.addEventListener('click', (ev) => {
          if (tg) {
            ev.preventDefault();
            openExternalUrl(href, true);
          }
        });
      }
    }

    // 1-second session & countdown tick
    setInterval(() => {
      if (!document.hidden) {
        const reqSec = Number(streakConfig.minSessionSeconds || 300);
        const checkedToday = streakDoc && streakDoc.lastCheckInDate === toUtcDateKey();
        if (!checkedToday && localActiveSec < reqSec) {
          localActiveSec += 1;
          if (!currentFbUser) saveGuestTimer();
        }
      }
      renderStreakUi();
      updateHealthSyncAge();
    }, 1000);

    setInterval(sendStreakHeartbeat, 30000);
    setInterval(() => {
      if (!document.hidden && activePage === 'live' && filteredChannels.length > 0) {
        checkVisibleStreamsHealth({ silent: true });
      }
    }, 60000);

    if (window.ADMxTVHomeDashboard && typeof window.ADMxTVHomeDashboard.create === 'function') {
      tgHomeDash = window.ADMxTVHomeDashboard.create({
        container: 'tgHomeDashboard',
        compact: true,
        hideLivePulseCard: true,
        dataPrefix: '../data/',
        getChannels: () => ({ all: allChannels, movies: movieChannels, favorites, recent: recentHistory }),
        onPlayChannel: (ch) => {
          go('live');
          playChannel(ch);
        },
        onOpenLive: () => go('live'),
        onSelectCategory: (cat) => {
          go('live');
          if (typeof setWebCategory === 'function') setWebCategory(cat);
        },
      });
    }

    if (window.ADMxTVReferralUI && typeof window.ADMxTVReferralUI.create === 'function') {
      const capturedTgRef = window.ADMxTVReferralUI.capturePendingReferralCode();
      if (capturedTgRef) {
        setTimeout(() => notify(`Invite code ${capturedTgRef} ready! Sign in to unlock Welcome Bonus.`), 800);
      }
      tgReferralUi = window.ADMxTVReferralUI.create({
        container: 'tgReferralMount',
        watchStreakPane: 'tgStreakPaneWrap',
        source: 'telegram_miniapp',
        initialSubTab: 'refer',
        getIdToken: async () => (currentFbUser ? currentFbUser.getIdToken() : ''),
        onToast: (msg) => notify(msg),
        onSignInClick: () => go('profile'),
      });
    }

    // Handle URL hash channel deep-link updates (e.g. #deshe-bideshe)
    window.addEventListener('hashchange', () => {
      if (getChannelSlugFromHash()) {
        pendingHashApplied = false;
        tryPlayChannelFromHash();
      }
    });

    // Handle Bot deep-links (?tab=tv, ?tab=apps, ?tab=streak, ?tab=rewards, ?tab=guard, or startapp=ref_CODE)
    const params = new URLSearchParams(window.location.search);
    const tabParam = (params.get('tab') || params.get('page') || '').toLowerCase();
    const startParam = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || params.get('startapp') || '';
    const guardChatId = (params.get('chat') || '').trim();
    if (tabParam === 'guard' && /^-?[0-9]{1,20}$/.test(guardChatId)) {
      const guardCard = document.getElementById('guardGateCard');
      const guardBadge = document.getElementById('guardGateBadge');
      const guardStatus = document.getElementById('guardGateStatus');
      const guardVerifyBtn = document.getElementById('btnGuardVerify');
      const guardDismissBtn = document.getElementById('btnGuardDismiss');
      if (guardCard) guardCard.hidden = false;
      guardDismissBtn?.addEventListener('click', () => {
        if (guardCard) guardCard.hidden = true;
      });
      guardVerifyBtn?.addEventListener('click', async () => {
        const initData = getLiveInitData();
        if (!initData) {
          if (guardStatus) guardStatus.textContent = 'Open this link inside Telegram to verify your join request.';
          return;
        }
        guardVerifyBtn.disabled = true;
        if (guardBadge) guardBadge.textContent = 'VERIFYING';
        try {
          const res = await fetch(`${API_BASE}/api/telegram/guard/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chatId: guardChatId, initData }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) {
            throw new Error(data.error || `HTTP ${res.status}`);
          }
          if (guardBadge) {
            guardBadge.textContent = 'APPROVED';
            guardBadge.className = 'badge';
          }
          if (guardStatus) {
            guardStatus.textContent = data.alreadyApproved
              ? `Already approved for ${data.chatTitle || 'the group'}!`
              : `Approved! Welcome to ${data.chatTitle || 'the group'}.`;
          }
          haptic('success');
          notify('Group join request approved!');
        } catch (err) {
          if (guardBadge) {
            guardBadge.textContent = 'ERROR';
            guardBadge.className = 'badge err';
          }
          if (guardStatus) guardStatus.textContent = (err && err.message) || 'Verification failed.';
          haptic('error');
          guardVerifyBtn.disabled = false;
        }
      });
    }
    if (getChannelSlugFromHash()) go('live');
    else if (tabParam === 'home') go('home');
    else if (tabParam === 'tv' || tabParam === 'live') go('live');
    else if (tabParam === 'apps') go('profile', 'appsHub');
    else if (tabParam === 'streak' || tabParam === 'rewards' || /^ref_/i.test(startParam) || params.has('ref')) {
      go('rewards');
      if (tgReferralUi && tabParam === 'streak') tgReferralUi.setSubTab('streak');
    } else if (tabParam === 'saved') go('saved');
    else if (tabParam === 'profile') go('profile');
    else go('live');

    if (window.ADMxTVTgLiveChat && typeof window.ADMxTVTgLiveChat.create === 'function') {
      tgLiveChat = window.ADMxTVTgLiveChat.create({
        overlayId: 'tgChatOverlay',
        stageId: 'playerStage',
        toggleBtnId: 'tgChatToggleBtn',
        getFirebaseCtx: () => ({ fbDb, fsMod, user: currentFbUser }),
        onRequestSignIn: () => go('profile'),
        onToast: (msg) => notify(msg),
      });
    }

    bindFsSuggestionsEvents();

    const startPlaylist = savedPlaylist || 'live';
    loadPlaylist(startPlaylist);
    seedStreamStatusFromSnapshot();
    loadTgStudioPlaylists();
    pingServers();
    ensureFirebase();

    // Auto-login immediately using the active Telegram account (waits briefly if SDK injects late)
    const bootInitData = await waitForTelegramInitData(1500);
    if (bootInitData) {
      const bootedTgId = getActiveTelegramId();
      if (bootedTgId && bootedTgId !== activeTelegramId) {
        activeTelegramId = bootedTgId;
        applyTelegramChrome();
        initTelegramUserPreview();
        await reloadAccountScopedPreferences();
      }
      signInWithTelegramMiniApp({ silent: true });
    }
  });
})();
