(() => {
  'use strict';

  const API_BASE = 'https://ipxtv.xup.workers.dev';
  const FIRESTORE_DB_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
  const GH_LATEST_API = 'https://api.github.com/repos/ADMsHUB/IPTV/releases/latest';
  const COMMUNITY_URL = 'https://t.me/s/ABWEBS';
  const MINI_APP_SHARE_URL = 'https://t.me/share/url?url=' +
    encodeURIComponent('https://axtv.xup.workers.dev/TG/') +
    '&text=' + encodeURIComponent('ADMxTV Telegram Mini App — Watch Live TV, Sports & Movies inside Telegram!');

  const PLAYLISTS = {
    main: {
      en: 'All Channels',
      bn: 'সব চ্যানেল',
      url: 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u',
    },
    sports: {
      en: 'Live Sports',
      bn: 'লাইভ স্পোর্টস',
      url: 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u',
    },
    movies: {
      en: 'Movies & TV',
      bn: 'মুভি ও টিভি',
      url: 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u',
    },
    favorites: {
      en: 'Favorites',
      bn: 'পছন্দের তালিকা',
      url: null,
    },
  };

  const DEFAULT_MILESTONES = [
    { day: 1, bonusMinutes: 15, label: '15 Min Ad-Free', enabled: true },
    { day: 3, bonusMinutes: 60, label: '1 Hour Ad-Free', enabled: true },
    { day: 7, bonusMinutes: 360, label: '6 Hours Ad-Free', enabled: true },
    { day: 14, bonusMinutes: 720, label: '12 Hours Ad-Free', enabled: true },
    { day: 30, bonusMinutes: 1440, label: '24 Hours Ad-Free', enabled: true },
  ];

  const I18N = {
    en: {
      mini_sub: 'Live TV Mini App',
      full_web: 'Full Web',
      ready_badge: 'READY',
      live_badge: 'LIVE STREAM',
      buffering_badge: 'BUFFERING',
      offline_badge: 'UNAVAILABLE',
      overlay_prompt: 'Select a channel below to start streaming',
      no_channel: 'No channel selected',
      choose_channel: 'Choose a playlist & channel below',
      pl_all: 'All Channels',
      pl_sports: 'Live Sports',
      pl_movies: 'Movies & TV',
      pl_favorites: 'Favorites',
      search_placeholder: 'Search channels or categories...',
      load_more: 'Show More Channels',
      recommended_device: 'Recommended for your device',
      spotlight_loading: 'Checking latest release packages for your platform.',
      open_apps_hub: 'Open Apps Hub',
      launch_web: 'Launch /WEB',
      apps_title: 'ADMxTV Apps',
      apps_sub: 'Download official builds across Android, TV, Desktop & iOS.',
      app_android: 'Android & Android TV',
      app_android_desc: 'APK / XAPK installer with TV D-Pad & Watch Streak sync.',
      app_desktop: 'Windows / macOS / Linux',
      app_desktop_desc: 'Native desktop builds for big-screen viewing.',
      app_ios: 'iOS & iPadOS',
      app_ios_desc: 'Safari PWA / IPA mobile player with seamless sync.',
      app_web: 'Full Web Player',
      app_web_desc: 'Favorites, custom M3U playlists, Live Translate & Google Sign-In.',
      bot_commands_title: 'Telegram Bot Quick Hub',
      bot_commands_sub: 'Bot commands & official Telegram community links.',
      cmd_watch: 'Live TV',
      cmd_apps: 'Downloads',
      cmd_streak: 'Rewards',
      cmd_status: 'Ping',
      cmd_lang: 'BN / EN',
      cmd_id: 'Chat ID',
      join_community: 'Telegram Community',
      share_miniapp: 'Share Mini App',
      auth_sub: 'Auto-signs in inside Telegram • Or use Email / Google.',
      signin_tg: 'Sign In with Telegram',
      reverify_tg: 'Re-verify Telegram Session',
      signin_email: 'Sign In with Email / Google',
      streak_title: 'Daily Watch Streak',
      streak_sub: '5-Min UTC active watch unlocks stacked Ad-Free time.',
      days_lbl: 'DAYS',
      session_today: "Today's 5-Min Active Session",
      session_verified: 'Verified Today (UTC)',
      longest: 'Longest',
      active_days: 'Active Days',
      ad_free_pass: 'Ad-Free Pass',
      verify_checkin: 'Verify Check-In',
      watch_to_verify: 'Watch 5:00 to Verify',
      checked_in_today: 'Checked In Today',
      milestones_title: 'Watch Streak Milestones',
      milestones_sub: 'Claim bonus Ad-Free passes or enable Auto-Grant.',
      server_status_title: 'Live Server Status',
      server_status_sub: 'Real-time health checks across ADMxTV infrastructure.',
      refresh_status: 'Refresh Live Status',
      open_portal: 'Open Main Portal',
      nav_tv: 'Live TV',
      nav_apps: 'Apps',
      nav_status: 'Status',
      all_groups: 'All Groups',
      resume_prefix: 'Resume:',
      play_btn: 'WATCH',
      playing_btn: 'LIVE',
    },
    bn: {
      mini_sub: 'লাইভ টিভি মিনি অ্যাপ',
      full_web: 'ফুল ওয়েব',
      ready_badge: 'প্রস্তুত',
      live_badge: 'লাইভ স্ট্রিম',
      buffering_badge: 'লোড হচ্ছে',
      offline_badge: 'স্ট্রিম নেই',
      overlay_prompt: 'দেখা শুরু করতে নিচে থেকে একটি চ্যানেল বেছে নিন',
      no_channel: 'কোনো চ্যানেল চালু নেই',
      choose_channel: 'নিচের প্লেলিস্ট থেকে চ্যানেল নির্বাচন করুন',
      pl_all: 'সব চ্যানেল',
      pl_sports: 'লাইভ স্পোর্টস',
      pl_movies: 'মুভি ও টিভি',
      pl_favorites: 'পছন্দ',
      search_placeholder: 'চ্যানেল বা ক্যাটাগরি খুঁজুন...',
      load_more: 'আরও চ্যানেল দেখুন',
      recommended_device: 'আপনার ডিভাইসের জন্য সেরা',
      spotlight_loading: 'আপনার ডিভাইসের জন্য সর্বশেষ রিলিজ খোঁজা হচ্ছে।',
      open_apps_hub: 'অ্যাপস হাব খুলুন',
      launch_web: 'ওয়েব প্লেয়ার',
      apps_title: 'ADMxTV অ্যাপস',
      apps_sub: 'Android, TV, Desktop এবং iOS-এর অফিশিয়াল অ্যাপ ডাউনলোড করুন।',
      app_android: 'Android ও Android TV',
      app_android_desc: 'টিভি রিমোট সাপোর্ট ও Watch Streak সিঙ্কসহ APK / XAPK।',
      app_desktop: 'Windows / macOS / Linux',
      app_desktop_desc: 'বড় স্ক্রিনে দেখার জন্য নেটিভ ডেস্কটপ বিল্ড।',
      app_ios: 'iOS ও iPadOS',
      app_ios_desc: 'সাফারি PWA ও আইফোন/আইপ্যাড প্লেয়ার সেটআপ।',
      app_web: 'ফুল ওয়েব প্লেয়ার',
      app_web_desc: 'ফেভারিট, কাস্টম M3U, লাইভ ট্রান্সলেট ও গুগল লগইন।',
      bot_commands_title: 'টেলিগ্রাম বট কুইক হাব',
      bot_commands_sub: 'বট কমান্ড এবং অফিশিয়াল টেলিগ্রাম কমিউনিটি লিংক।',
      cmd_watch: 'লাইভ টিভি',
      cmd_apps: 'ডাউনলোড',
      cmd_streak: 'রিওয়ার্ড',
      cmd_status: 'সার্ভার',
      cmd_lang: 'বাংলা / EN',
      cmd_id: 'চ্যাট আইডি',
      join_community: 'টেলিগ্রাম কমিউনিটি',
      share_miniapp: 'শেয়ার করুন',
      auth_sub: 'টেলিগ্রামে অটো-লগইন • অথবা ইমেইল / গুগল ব্যবহার করুন।',
      signin_tg: 'টেলিগ্রাম দিয়ে লগইন করুন',
      reverify_tg: 'টেলিগ্রাম সেশন রিসিন্ক করুন',
      signin_email: 'ইমেইল / গুগল দিয়ে লগইন',
      streak_title: 'ডেইলি ওয়াচ স্ট্রিক',
      streak_sub: 'প্রতিদিন ৫ মিনিট দেখলে Ad-Free সময় আনলক হবে (UTC)।',
      days_lbl: 'দিন',
      session_today: 'আজকের ৫ মিনিটের সেশন',
      session_verified: 'আজকের চেক-ইন সম্পন্ন (UTC)',
      longest: 'সর্বোচ্চ',
      active_days: 'মোট দিন',
      ad_free_pass: 'Ad-Free পাস',
      verify_checkin: 'চেক-ইন যাচাই করুন',
      watch_to_verify: 'যাচাইয়ের জন্য ৫:০০ দেখুন',
      checked_in_today: 'আজকের ভেরিফাই সম্পন্ন',
      milestones_title: 'স্ট্রিক মাইলস্টোন রিওয়ার্ড',
      milestones_sub: 'বোনাস Ad-Free সময় ক্লেইম করুন অথবা Auto-Grant চালু করুন।',
      server_status_title: 'লাইভ সার্ভার স্ট্যাটাস',
      server_status_sub: 'ADMxTV সার্ভারের রিয়েল-টাইম হেলথ চেক।',
      refresh_status: 'স্ট্যাটাস রিফ্রেশ',
      open_portal: 'মেইন পোর্টাল',
      nav_tv: 'লাইভ টিভি',
      nav_apps: 'অ্যাপস',
      nav_status: 'স্ট্যাটাস',
      all_groups: 'সব গ্রুপ',
      resume_prefix: 'চালু করুন:',
      play_btn: 'দেখুন',
      playing_btn: 'চলছে',
    },
  };

  const STORAGE_KEYS = {
    favs: 'admxtv_tg_favs_v1',
    recent: 'admxtv_tg_recent_v1',
    lang: 'admxtv_tg_lang_v1',
    playlist: 'admxtv_tg_playlist_v1',
    guestTimer: 'admxtv_streak_guest_timer_v1',
  };

  const PAGE_SIZE = 80;
  let renderLimit = PAGE_SIZE;
  let activeTab = 'tv';
  let activePlaylist = 'main';
  let activeGroup = 'ALL';
  let allChannels = [];
  let filteredChannels = [];
  let currentChannel = null;
  let favorites = []; // [{name, group, logo, url}]
  let recentChannels = []; // [{name, group, logo, url}]
  let lang = 'en';
  let hlsInstance = null;
  let ghLatestLoaded = false;

  // Streak & Firebase state
  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let fsMod = null;
  let authMod = null;
  let fbInitPromise = null;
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

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  function haptic(type = 'light') {
    try {
      if (tg && tg.HapticFeedback) {
        if (type === 'success' || type === 'warning' || type === 'error') {
          tg.HapticFeedback.notificationOccurred(type);
        } else if (tg.HapticFeedback.impactOccurred) {
          tg.HapticFeedback.impactOccurred(type);
        }
      }
    } catch (_) {}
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
      if (tg) {
        if (isTelegramLink && typeof tg.openTelegramLink === 'function' && /^https:\/\/t\.me\//i.test(clean)) {
          tg.openTelegramLink(clean);
          return;
        }
        if (typeof tg.openLink === 'function') {
          tg.openLink(clean);
          return;
        }
      }
    } catch (_) {}
    window.open(clean, '_blank', 'noopener,noreferrer');
  }

  function storageGet(key) {
    return new Promise((resolve) => {
      try {
        if (tg && tg.CloudStorage && typeof tg.CloudStorage.getItem === 'function') {
          tg.CloudStorage.getItem(key, (err, val) => {
            if (!err && typeof val === 'string' && val.length > 0) {
              resolve(val);
              return;
            }
            try { resolve(localStorage.getItem(key) || ''); } catch (_) { resolve(''); }
          });
          return;
        }
      } catch (_) {}
      try { resolve(localStorage.getItem(key) || ''); } catch (_) { resolve(''); }
    });
  }

  function storageSet(key, value) {
    const str = String(value == null ? '' : value);
    try { localStorage.setItem(key, str); } catch (_) {}
    try {
      if (tg && tg.CloudStorage && typeof tg.CloudStorage.setItem === 'function' && str.length <= 4000) {
        tg.CloudStorage.setItem(key, str, () => {});
      }
    } catch (_) {}
  }

  function applyTelegramChrome() {
    if (!tg) return;
    try {
      tg.ready();
      tg.expand();
      if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
      if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#070b18');
      if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#070b18');
    } catch (_) {}
  }

  function syncBackButton() {
    if (!tg || !tg.BackButton) return;
    try {
      const searchEl = document.getElementById('channel-search');
      const hasSearch = Boolean(searchEl && searchEl.value.trim());
      if (activeTab !== 'tv' || hasSearch) {
        tg.BackButton.show();
      } else {
        tg.BackButton.hide();
      }
    } catch (_) {}
  }

  function applyTranslations() {
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
    const langLbl = document.getElementById('lang-label');
    if (langLbl) langLbl.textContent = lang === 'bn' ? 'বাং' : 'EN';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    const searchEl = document.getElementById('channel-search');
    if (searchEl) searchEl.placeholder = t('search_placeholder');
    const tgBtn = document.getElementById('btn-tg-login');
    if (tgBtn && !tgBtn.dataset.verified) tgBtn.textContent = t('signin_tg');
    if (tgBtn && tgBtn.dataset.verified === '1') tgBtn.textContent = t('reverify_tg');
    updateResumePill();
    renderStreakUi();
  }

  function updateUserAvatarDisplay({ name, photoUrl, online }) {
    const img = document.getElementById('header-avatar-img');
    const fb = document.getElementById('header-avatar-fallback');
    const dot = document.getElementById('header-presence-dot');
    const accAva = document.getElementById('account-avatar');
    const letter = String(name || 'A').trim().charAt(0).toUpperCase() || 'A';

    if (dot) dot.classList.toggle('online', Boolean(online));

    const safePhoto = safeUrl(photoUrl);
    if (img && fb) {
      if (safePhoto) {
        img.src = safePhoto;
        img.hidden = false;
        fb.hidden = true;
        img.onerror = () => {
          img.hidden = true;
          fb.hidden = false;
          fb.textContent = letter;
        };
      } else if (!name) {
        img.hidden = false;
        fb.hidden = true;
      } else {
        img.hidden = true;
        fb.hidden = false;
        fb.textContent = letter;
      }
    }
    if (accAva) {
      accAva.textContent = '';
      if (safePhoto) {
        const avImg = document.createElement('img');
        avImg.src = safePhoto;
        avImg.alt = String(name || 'User');
        avImg.onerror = () => {
          accAva.textContent = letter;
        };
        accAva.appendChild(avImg);
      } else {
        accAva.textContent = letter;
      }
    }
  }

  function initTelegramUserPreview() {
    if (!tg || !tg.initDataUnsafe || !tg.initDataUnsafe.user) return;
    const u = tg.initDataUnsafe.user;
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
    const g = document.getElementById('user-greeting');
    if (g && fullName) g.textContent = `${fullName.slice(0, 26)}${u.username ? ` • @${u.username}` : ''}`;
    updateUserAvatarDisplay({ name: fullName || u.username, photoUrl: u.photo_url, online: false });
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

  function isFavoriteUrl(url) {
    return favorites.some((f) => f && f.url === url);
  }

  function updateFavoriteBadge() {
    const badge = document.getElementById('fav-count-badge');
    if (badge) badge.textContent = String(favorites.length);
    const curBtn = document.getElementById('btn-fav-current');
    if (curBtn) {
      curBtn.classList.toggle('is-active', Boolean(currentChannel && isFavoriteUrl(currentChannel.url)));
    }
  }

  function toggleFavorite(ch) {
    if (!ch || !ch.url) return;
    haptic('light');
    const idx = favorites.findIndex((f) => f.url === ch.url);
    if (idx >= 0) {
      favorites.splice(idx, 1);
    } else {
      favorites.unshift({
        name: ch.name,
        group: ch.group || 'Live TV',
        logo: ch.logo || '',
        url: ch.url,
      });
      favorites = favorites.slice(0, 60);
    }
    storageSet(STORAGE_KEYS.favs, JSON.stringify(favorites));
    updateFavoriteBadge();
    if (activePlaylist === 'favorites') {
      allChannels = [...favorites];
      renderGroupBar();
    }
    renderChannels();
  }

  function pushRecentChannel(ch) {
    if (!ch || !ch.url) return;
    recentChannels = recentChannels.filter((r) => r.url !== ch.url);
    recentChannels.unshift({
      name: ch.name,
      group: ch.group || 'Live TV',
      logo: ch.logo || '',
      url: ch.url,
    });
    recentChannels = recentChannels.slice(0, 12);
    storageSet(STORAGE_KEYS.recent, JSON.stringify(recentChannels));
    updateResumePill();
  }

  function updateResumePill() {
    const btn = document.getElementById('btn-resume-last');
    const lbl = document.getElementById('resume-last-label');
    if (!btn || !lbl) return;
    if (recentChannels.length > 0 && !currentChannel) {
      lbl.textContent = `${t('resume_prefix')} ${recentChannels[0].name.slice(0, 24)}`;
      btn.hidden = false;
    } else {
      btn.hidden = true;
    }
  }

  function setStreamState(state, detail) {
    const pill = document.getElementById('stream-state-pill');
    const text = document.getElementById('stream-state-text');
    const qual = document.getElementById('stream-quality-pill');
    if (!pill || !text) return;
    pill.classList.remove('live', 'buffering');
    if (state === 'live') {
      pill.classList.add('live');
      text.textContent = t('live_badge');
    } else if (state === 'buffering') {
      pill.classList.add('buffering');
      text.textContent = t('buffering_badge');
    } else if (state === 'error') {
      text.textContent = t('offline_badge');
    } else {
      text.textContent = t('ready_badge');
    }
    if (qual) {
      if (detail) {
        qual.textContent = detail;
        qual.hidden = false;
      } else {
        qual.hidden = true;
      }
    }
  }

  function createFallbackSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('d', 'M4 7h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm5-4 3 3 3-3');
    svg.appendChild(path);
    return svg;
  }

  function createHeartSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.9');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('d', 'M12 20.5s-7.5-4.7-9.3-9A5.4 5.4 0 0 1 12 6.3a5.4 5.4 0 0 1 9.3 5.2c-1.8 4.3-9.3 9-9.3 9Z');
    svg.appendChild(path);
    return svg;
  }

  function makeFallbackLogo() {
    const div = document.createElement('div');
    div.className = 'ch-logo';
    div.appendChild(createFallbackSvg());
    return div;
  }

  function updateNowPlayingThumb(ch) {
    const thumb = document.getElementById('np-thumb');
    if (!thumb) return;
    thumb.textContent = '';
    if (ch && ch.logo) {
      const img = document.createElement('img');
      img.src = ch.logo;
      img.alt = ch.name;
      img.onerror = () => {
        thumb.textContent = '';
        thumb.appendChild(createFallbackSvg());
      };
      thumb.appendChild(img);
    } else {
      thumb.appendChild(createFallbackSvg());
    }
  }

  function playChannel(ch) {
    if (!ch || !ch.url) return;
    haptic('light');
    currentChannel = ch;
    pushRecentChannel(ch);

    const video = document.getElementById('video-player');
    const overlay = document.getElementById('player-overlay');
    const npName = document.getElementById('np-name');
    const npMeta = document.getElementById('np-meta');

    if (npName) npName.textContent = ch.name;
    if (npMeta) npMeta.textContent = `${ch.group} • ${t('buffering_badge')}`;
    if (overlay) overlay.classList.add('hidden');
    updateNowPlayingThumb(ch);
    updateFavoriteBadge();
    setStreamState('buffering', /\.m3u8/i.test(ch.url) ? 'HLS' : 'STREAM');

    if (hlsInstance) {
      try { hlsInstance.destroy(); } catch (_) {}
      hlsInstance = null;
    }

    let mediaRecoveries = 0;
    if (window.Hls && window.Hls.isSupported() && /\.m3u8(\?|$)/i.test(ch.url)) {
      hlsInstance = new window.Hls({ enableWorker: true, lowLatencyMode: true });
      hlsInstance.loadSource(ch.url);
      hlsInstance.attachMedia(video);
      hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, (_, data) => {
        const levels = (data && data.levels) || [];
        const maxH = levels.reduce((m, l) => Math.max(m, Number(l.height || 0)), 0);
        setStreamState('live', maxH ? `${maxH}p` : 'HLS');
        if (npMeta) npMeta.textContent = `${ch.group} • ${maxH ? `${maxH}p Live` : 'Live HLS'}`;
        video.play().catch(() => {});
      });
      hlsInstance.on(window.Hls.Events.LEVEL_SWITCHED, (_, data) => {
        const lvl = hlsInstance && hlsInstance.levels && hlsInstance.levels[data.level];
        if (lvl && lvl.height) setStreamState('live', `${lvl.height}p`);
      });
      hlsInstance.on(window.Hls.Events.ERROR, (_, data) => {
        if (!data || !data.fatal) return;
        if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR && mediaRecoveries < 2) {
          mediaRecoveries += 1;
          hlsInstance.startLoad();
          return;
        }
        if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 2) {
          mediaRecoveries += 1;
          hlsInstance.recoverMediaError();
          return;
        }
        setStreamState('error', 'ERR');
        if (npMeta) npMeta.textContent = 'Stream unavailable — try Next or Full Web.';
      });
    } else if (video) {
      video.src = ch.url;
      video.play().then(() => {
        setStreamState('live', 'DIRECT');
        if (npMeta) npMeta.textContent = `${ch.group} • Live`;
      }).catch(() => {
        setStreamState('live', 'DIRECT');
      });
    }

    document.querySelectorAll('.channel-row').forEach((row) => {
      const isCur = row.dataset.url === ch.url;
      row.classList.toggle('active', isCur);
      const badge = row.querySelector('.ch-play');
      if (badge) badge.textContent = isCur ? t('playing_btn') : t('play_btn');
    });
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

  function renderGroupBar() {
    const bar = document.getElementById('group-bar');
    if (!bar) return;
    const counts = new Map();
    for (const c of allChannels) {
      const g = c.group || 'Live TV';
      counts.set(g, (counts.get(g) || 0) + 1);
    }
    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12);
    if (sorted.length <= 1) {
      bar.hidden = true;
      bar.textContent = '';
      return;
    }
    bar.hidden = false;
    bar.textContent = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'group-chip' + (activeGroup === 'ALL' ? ' active' : '');
    allBtn.textContent = t('all_groups');
    allBtn.addEventListener('click', () => {
      haptic('light');
      activeGroup = 'ALL';
      renderLimit = PAGE_SIZE;
      renderGroupBar();
      renderChannels();
    });
    bar.appendChild(allBtn);

    for (const [grp, cnt] of sorted) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'group-chip' + (activeGroup === grp ? ' active' : '');
      btn.textContent = `${grp} (${cnt})`;
      btn.addEventListener('click', () => {
        haptic('light');
        activeGroup = grp;
        renderLimit = PAGE_SIZE;
        renderGroupBar();
        renderChannels();
      });
      bar.appendChild(btn);
    }
  }

  function showChannelSkeletons() {
    const list = document.getElementById('channel-list');
    if (!list) return;
    list.textContent = '';
    for (let i = 0; i < 6; i++) {
      const sk = document.createElement('div');
      sk.className = 'skeleton-card';
      list.appendChild(sk);
    }
  }

  function renderChannels() {
    const list = document.getElementById('channel-list');
    const status = document.getElementById('channel-status');
    const loadMoreBtn = document.getElementById('btn-load-more');
    const query = String((document.getElementById('channel-search') || {}).value || '').trim().toLowerCase();
    const clearBtn = document.getElementById('btn-clear-search');
    if (clearBtn) clearBtn.hidden = !query;
    syncBackButton();
    if (!list) return;

    filteredChannels = allChannels.filter((c) => {
      if (activeGroup !== 'ALL' && c.group !== activeGroup) return false;
      if (!query) return true;
      return c.name.toLowerCase().includes(query) || c.group.toLowerCase().includes(query);
    });

    const slice = filteredChannels.slice(0, renderLimit);
    list.textContent = '';

    const plName = PLAYLISTS[activePlaylist] ? PLAYLISTS[activePlaylist][lang] : 'Channels';
    if (status) {
      if (filteredChannels.length === 0) {
        status.textContent = activePlaylist === 'favorites'
          ? (lang === 'bn' ? 'এখনো কোনো পছন্দের চ্যানেল যোগ করা হয়নি।' : 'No favorite channels saved yet.')
          : (lang === 'bn' ? 'মিল পাওয়া যায়নি।' : 'No matching channels found.');
      } else {
        status.textContent = lang === 'bn'
          ? `${filteredChannels.length}টির মধ্যে ${slice.length}টি চ্যানেল (${plName})`
          : `Showing ${slice.length} of ${filteredChannels.length} channels (${plName})`;
      }
    }

    if (loadMoreBtn) {
      loadMoreBtn.hidden = slice.length >= filteredChannels.length;
    }

    const frag = document.createDocumentFragment();
    for (const ch of slice) {
      const row = document.createElement('div');
      const isCur = Boolean(currentChannel && currentChannel.url === ch.url);
      row.className = 'channel-row' + (isCur ? ' active' : '');
      row.dataset.url = ch.url;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'channel-item';

      if (ch.logo) {
        const img = document.createElement('img');
        img.className = 'ch-logo';
        img.src = ch.logo;
        img.alt = ch.name;
        img.loading = 'lazy';
        img.onerror = () => img.replaceWith(makeFallbackLogo());
        btn.appendChild(img);
      } else {
        btn.appendChild(makeFallbackLogo());
      }

      const info = document.createElement('div');
      info.className = 'ch-info';
      const title = document.createElement('div');
      title.className = 'ch-title';
      title.textContent = ch.name;
      const group = document.createElement('div');
      group.className = 'ch-group';
      group.textContent = ch.group;
      info.appendChild(title);
      info.appendChild(group);

      const badge = document.createElement('span');
      badge.className = 'ch-play';
      badge.textContent = isCur ? t('playing_btn') : t('play_btn');

      btn.appendChild(info);
      btn.appendChild(badge);
      btn.addEventListener('click', () => playChannel(ch));

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      const isFav = isFavoriteUrl(ch.url);
      favBtn.className = 'ch-fav-btn' + (isFav ? ' saved' : '');
      favBtn.setAttribute('aria-label', isFav ? 'Remove from favorites' : 'Save to favorites');
      favBtn.appendChild(createHeartSvg());
      favBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        toggleFavorite(ch);
      });

      row.appendChild(btn);
      row.appendChild(favBtn);
      frag.appendChild(row);
    }
    list.appendChild(frag);
  }

  async function loadPlaylist(key) {
    activePlaylist = PLAYLISTS[key] ? key : 'main';
    activeGroup = 'ALL';
    renderLimit = PAGE_SIZE;
    storageSet(STORAGE_KEYS.playlist, activePlaylist);

    document.querySelectorAll('.chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.playlist === activePlaylist);
    });

    if (activePlaylist === 'favorites') {
      allChannels = [...favorites];
      renderGroupBar();
      renderChannels();
      return;
    }

    const status = document.getElementById('channel-status');
    if (status) status.textContent = `${t('buffering_badge')} ${PLAYLISTS[activePlaylist][lang]}...`;
    showChannelSkeletons();

    try {
      const res = await fetch(PLAYLISTS[activePlaylist].url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      allChannels = parseM3u(text);
      renderGroupBar();
      renderChannels();
    } catch (_) {
      allChannels = [];
      renderGroupBar();
      renderChannels();
      if (status) status.textContent = 'Could not load playlist. Tap Reload or Full Web.';
    }
  }

  function detectClientPlatform() {
    const ua = String(navigator.userAgent || '');
    if (/android/i.test(ua)) {
      const isTv = /\b(tv|aft|bravia|mibox|shield|googletv|firetv|smarttv)\b/i.test(ua);
      return {
        key: 'android',
        label: isTv ? 'Android TV / Smart TV' : 'Android Device',
        desc: isTv
          ? 'TV Remote D-Pad ready build with smooth HLS & Watch Streak sync.'
          : 'One-tap .APK installer optimized for Android phones & tablets.',
        cta: 'Download .APK',
        matchRe: /\.apk$/i,
      };
    }
    if (/iphone|ipad|ipod/i.test(ua)) {
      return {
        key: 'ios',
        label: 'iPhone / iPad (iOS)',
        desc: 'Launch /WEB in Safari and Add to Home Screen for instant app-like playback, or download the .IPA.',
        cta: 'Open Web Player',
        matchRe: /\.ipa$/i,
      };
    }
    if (/win/i.test(ua)) {
      return {
        key: 'windows',
        label: 'Windows PC',
        desc: 'Native Windows desktop installer with hardware video acceleration & keyboard shortcuts.',
        cta: 'Download Windows Setup',
        matchRe: /setup.*\.exe$|\.exe$/i,
      };
    }
    if (/macintosh|mac os x/i.test(ua)) {
      return {
        key: 'macos',
        label: 'Mac (macOS)',
        desc: 'Universal .DMG desktop application for Apple Silicon & Intel Macs.',
        cta: 'Download macOS .DMG',
        matchRe: /\.dmg$/i,
      };
    }
    if (/linux/i.test(ua)) {
      return {
        key: 'linux',
        label: 'Linux Desktop',
        desc: 'Portable .AppImage and Debian .DEB desktop releases.',
        cta: 'Download Linux Build',
        matchRe: /\.appimage$|\.deb$/i,
      };
    }
    return {
      key: 'web',
      label: 'Instant Web Player',
      desc: 'Stream directly without installing anything using the ADMxTV Web Suite.',
      cta: 'Open Apps Hub',
      matchRe: null,
    };
  }

  async function initDeviceSpotlight() {
    const dev = detectClientPlatform();
    const titleEl = document.getElementById('spotlight-device-name');
    const descEl = document.getElementById('spotlight-device-desc');
    const btnEl = document.getElementById('spotlight-primary-btn');
    const btnLbl = document.getElementById('spotlight-btn-label');
    const tagEl = document.getElementById('latest-release-tag');

    if (titleEl) titleEl.textContent = dev.label;
    if (descEl) descEl.textContent = dev.desc;
    if (btnLbl) btnLbl.textContent = dev.cta;
    if (btnEl && dev.key === 'ios') btnEl.setAttribute('href', '../WEB/');

    if (ghLatestLoaded) return;
    ghLatestLoaded = true;
    try {
      const res = await fetch(GH_LATEST_API, { cache: 'no-store' });
      if (!res.ok) return;
      const rel = await res.json();
      if (tagEl && rel.tag_name) tagEl.textContent = rel.tag_name;
      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      if (dev.matchRe && dev.key !== 'ios') {
        const matched = assets.find((a) => a && a.name && dev.matchRe.test(a.name) && a.browser_download_url);
        if (matched && btnEl && btnLbl) {
          btnEl.setAttribute('href', safeUrl(matched.browser_download_url) || '../APPs/');
          btnLbl.textContent = `${dev.cta} (${rel.tag_name || ''})`.trim();
        }
      }
      const apkAsset = assets.find((a) => a && /\.apk$/i.test(a.name));
      const androidDesc = document.getElementById('desc-app-android');
      const androidCard = document.getElementById('card-app-android');
      if (apkAsset && androidDesc && androidCard) {
        androidDesc.textContent = `${rel.tag_name || 'Latest'} • Direct .APK (${(apkAsset.size / 1048576).toFixed(1)} MB)`;
      }
    } catch (_) {}
  }

  async function pingOne(elId, url) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.textContent = 'Checking…';
    el.className = 'edge-pill';
    const start = Date.now();
    try {
      const res = await fetch(url, { method: 'GET', cache: 'no-store' });
      const ms = Date.now() - start;
      if (res.ok) {
        el.textContent = `ONLINE • ${ms}ms`;
        el.className = 'edge-pill ok';
      } else {
        el.textContent = `HTTP ${res.status}`;
        el.className = 'edge-pill warn';
      }
    } catch (_) {
      el.textContent = 'OFFLINE / ERR';
      el.className = 'edge-pill err';
    }
  }

  function pingServers() {
    pingOne('st-axtv', 'https://axtv.xup.workers.dev/__edge-health');
    pingOne('st-ipxtv', 'https://ipxtv.xup.workers.dev/health');
    pingOne('st-ipstv', 'https://ipstv.xup.workers.dev/__edge-health');
  }

  // Real Watch Streak & Firebase Integration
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
    try {
      const today = toUtcDateKey();
      const raw = localStorage.getItem(STORAGE_KEYS.guestTimer);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.utcDate === today) {
        localActiveSec = Math.max(0, Number(parsed.seconds) || 0);
      }
    } catch (_) {}
  }

  function saveGuestTimer() {
    try {
      localStorage.setItem(STORAGE_KEYS.guestTimer, JSON.stringify({
        utcDate: toUtcDateKey(),
        seconds: localActiveSec,
      }));
    } catch (_) {}
  }

  function setStreakFeedback(msg) {
    const fb = document.getElementById('tg-streak-feedback');
    if (!fb) return;
    if (!msg) {
      fb.hidden = true;
      fb.textContent = '';
    } else {
      fb.hidden = false;
      fb.textContent = msg;
    }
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
      fbApp = appM.getApps().length > 0 ? appM.getApp() : appM.initializeApp(fbConfig);
      fbAuth = authM.getAuth(fbApp);
      await authM.setPersistence(fbAuth, authM.browserLocalPersistence).catch(() => {});
      fbDb = fsM.getFirestore(fbApp, FIRESTORE_DB_ID);
      authMod = authM;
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
      const fn = unsubs.pop();
      try { fn(); } catch (_) {}
    }
  }

  async function apiStreak(path, method = 'GET', body = null) {
    if (!currentFbUser || !navigator.onLine) return { ok: false };
    try {
      const token = await currentFbUser.getIdToken();
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'omit',
      });
      const json = await res.json().catch(() => ({ ok: false }));
      if (typeof json.serverTimeMs === 'number') {
        serverOffsetMs = json.serverTimeMs - Date.now();
      }
      return json;
    } catch (_) {
      return { ok: false };
    }
  }

  async function startStreakSession() {
    if (!currentFbUser || serverSessionId || !navigator.onLine) return;
    const res = await apiStreak('/session/start', 'POST', { platform: tg ? 'telegram-miniapp' : 'web' });
    if (res && res.ok && res.sessionId) {
      serverSessionId = res.sessionId;
    }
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
    if (!serverSessionId) {
      setStreakFeedback('Unable to start server session right now.');
      return;
    }
    checkingIn = true;
    renderStreakUi();
    const res = await apiStreak('/check-in', 'POST', { sessionId: serverSessionId });
    checkingIn = false;
    if (res && res.ok) {
      haptic('success');
      serverSessionId = '';
      setStreakFeedback(`Day ${res.streak ? res.streak.currentStreak : ''} verified for ${res.todayUtc} UTC!`);
    } else {
      haptic('error');
      setStreakFeedback((res && res.error) || 'Check-in not ready yet.');
    }
    renderStreakUi();
  }

  async function claimReward(rewardId) {
    if (!currentFbUser || !rewardId) return;
    haptic('light');
    const res = await apiStreak('/claim-reward', 'POST', { rewardId });
    if (res && res.ok) {
      haptic('success');
      setStreakFeedback(`Claimed +${res.bonusMinutes}m Ad-Free Pass!`);
    } else {
      setStreakFeedback((res && res.error) || 'Could not claim reward.');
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

  function onFirebaseUserChanged(user) {
    clearListeners();
    currentFbUser = user;
    window.__ADMXTV_FB_USER__ = user;
    window.dispatchEvent(new CustomEvent('admxtv:auth-state', { detail: { user } }));

    if (!user) {
      streakDoc = null;
      entitlementDoc = null;
      rewardList = [];
      serverSessionId = '';
      renderStreakUi();
      return;
    }

    showVerifiedUser({
      uid: user.uid,
      firstName: user.displayName || user.email || 'Member',
      photoUrl: user.photoURL || '',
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
  }

  function renderStreakUi() {
    const reqSec = Number(streakConfig.minSessionSeconds || 300);
    const todayUtc = toUtcDateKey();
    const curStreak = streakDoc ? Number(streakDoc.currentStreak || 0) : 0;
    const longest = streakDoc ? Number(streakDoc.longestStreak || 0) : 0;
    const totalDays = streakDoc ? Number(streakDoc.totalActiveDays || 0) : 0;
    const freeze = streakDoc ? Number(streakDoc.freezeAvailable || 0) : Number(streakConfig.weeklyFreezeLimit || 1);
    const checkedToday = Boolean(streakDoc && streakDoc.lastCheckInDate === todayUtc);
    const pct = checkedToday ? 100 : Math.min(100, Math.round((localActiveSec / Math.max(1, reqSec)) * 100));
    const claimMode = (streakDoc && streakDoc.preferredClaimMode) || streakConfig.defaultClaimMode || 'manual';

    const expMs = entitlementDoc ? Number(entitlementDoc.expiresAtMs || 0) : 0;
    const adFreeRemSec = Math.max(0, Math.floor((expMs - getNowMs()) / 1000));
    const adFreeActive = adFreeRemSec > 0;

    const countEl = document.getElementById('tg-streak-count');
    const longEl = document.getElementById('tg-stat-longest');
    const totEl = document.getElementById('tg-stat-total');
    const afEl = document.getElementById('tg-stat-adfree');
    const fillEl = document.getElementById('tg-session-fill');
    const timerEl = document.getElementById('tg-session-timer');
    const statusTxt = document.getElementById('tg-session-status-txt');
    const freezeEl = document.getElementById('tg-freeze-count');
    const checkBtn = document.getElementById('btn-verify-checkin');
    const miniTxt = document.getElementById('tv-streak-mini-text');
    const navDot = document.getElementById('nav-streak-dot');

    if (countEl) countEl.textContent = String(curStreak);
    if (longEl) longEl.textContent = String(longest);
    if (totEl) totEl.textContent = String(totalDays);
    if (afEl) afEl.textContent = adFreeActive ? fmtSec(adFreeRemSec) : 'STANDARD';
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (timerEl) timerEl.textContent = checkedToday ? '5:00 / 5:00' : `${fmtSec(localActiveSec)} / ${fmtSec(reqSec)}`;
    if (statusTxt) statusTxt.textContent = checkedToday ? t('session_verified') : t('session_today');
    if (freezeEl) freezeEl.textContent = `Freeze: ${freeze} / ${streakConfig.weeklyFreezeLimit || 1} wk`;
    if (miniTxt) miniTxt.textContent = `${curStreak}d • ${checkedToday ? 'OK' : fmtSec(localActiveSec)}`;

    const hasPending = rewardList.some((r) => r.status === 'pending');
    if (navDot) navDot.hidden = !(hasPending || (currentFbUser && !checkedToday && localActiveSec >= reqSec));

    if (checkBtn) {
      if (!currentFbUser) {
        checkBtn.disabled = true;
        checkBtn.textContent = t('watch_to_verify');
      } else if (checkedToday) {
        checkBtn.disabled = true;
        checkBtn.textContent = t('checked_in_today');
      } else if (checkingIn) {
        checkBtn.disabled = true;
        checkBtn.textContent = 'Verifying…';
      } else {
        checkBtn.disabled = localActiveSec < reqSec;
        checkBtn.textContent = localActiveSec >= reqSec ? t('verify_checkin') : t('watch_to_verify');
      }
    }

    const modeAuto = document.getElementById('btn-mode-auto');
    const modeManual = document.getElementById('btn-mode-manual');
    if (modeAuto) modeAuto.classList.toggle('active', claimMode === 'auto');
    if (modeManual) modeManual.classList.toggle('active', claimMode !== 'auto');

    // Update UTC reset clock
    const utcEl = document.getElementById('tg-utc-reset');
    if (utcEl) {
      const now = new Date(getNowMs());
      const nextMid = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
      const rem = Math.max(0, Math.floor((nextMid - now.getTime()) / 1000));
      const h = Math.floor(rem / 3600);
      const m = Math.floor((rem % 3600) / 60);
      const s = rem % 60;
      utcEl.textContent = `UTC ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    // Milestones list
    const msWrap = document.getElementById('tg-milestones-list');
    if (msWrap) {
      msWrap.textContent = '';
      const list = (streakConfig.milestones || DEFAULT_MILESTONES).filter((m) => m && m.enabled !== false);
      for (const m of list) {
        const row = document.createElement('div');
        row.className = 'ms-row';
        const left = document.createElement('span');
        left.textContent = `Day ${m.day}`;
        const matched = rewardList.find((r) => Number(r.milestoneDay) === Number(m.day) && r.status !== 'revoked');
        row.appendChild(left);
        if (matched && matched.status === 'pending') {
          const claimBtn = document.createElement('button');
          claimBtn.type = 'button';
          claimBtn.className = 'ms-claim-btn';
          claimBtn.textContent = `Claim ${m.label || `+${m.bonusMinutes}m`}`;
          claimBtn.addEventListener('click', () => claimReward(matched.id));
          row.appendChild(claimBtn);
        } else {
          const right = document.createElement('strong');
          const lbl = m.label || `+${m.bonusMinutes}m Ad-Free`;
          right.textContent = matched && matched.status === 'claimed' ? `${lbl} ✓` : lbl;
          row.appendChild(right);
        }
        msWrap.appendChild(row);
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
      if (fullName && cred.user) {
        await ctx.authMod.updateProfile(cred.user, {
          displayName: fullName.slice(0, 60),
          photoURL: (user && user.photoUrl) || undefined,
        }).catch(() => {});
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function showVerifiedUser(user, modeLabel = 'VERIFIED') {
    const lbl = document.getElementById('auth-status-label');
    const pill = document.getElementById('auth-status-pill');
    const greeting = document.getElementById('user-greeting');
    const btn = document.getElementById('btn-tg-login');
    const subMeta = document.getElementById('account-sub-meta');
    if (!user) return;
    const display = user.firstName || (user.username ? `@${user.username}` : user.uid || 'User');
    if (lbl) lbl.textContent = user.username ? `${display} (@${user.username})` : display;
    if (pill) {
      pill.textContent = modeLabel;
      pill.className = 'edge-pill ok';
    }
    if (subMeta && user.uid) subMeta.textContent = `Account ID: ${String(user.uid).slice(0, 18)}…`;
    if (greeting) greeting.textContent = `${String(display).slice(0, 22)}${user.username ? ` • @${user.username}` : ''}`;
    if (btn) {
      btn.dataset.verified = '1';
      btn.textContent = t('reverify_tg');
    }
    updateUserAvatarDisplay({ name: display, photoUrl: user.photoUrl, online: true });
  }

  async function signInWithTelegramMiniApp({ silent = false } = {}) {
    if (!silent) haptic('light');
    const lbl = document.getElementById('auth-status-label');
    const pill = document.getElementById('auth-status-pill');
    const btn = document.getElementById('btn-tg-login');

    if (!tg || !tg.initData) {
      if (!silent) {
        if (lbl) lbl.textContent = 'Open inside Telegram for auto-login (or use Email / Google below).';
        if (pill) {
          pill.textContent = 'BROWSER';
          pill.className = 'edge-pill warn';
        }
      }
      return;
    }
    if (btn) btn.disabled = true;
    if (pill) {
      pill.textContent = silent ? 'AUTO-LOGIN' : 'VERIFYING';
      pill.className = 'edge-pill';
    }
    if (lbl && silent) lbl.textContent = 'Auto-signing in with Telegram…';

    try {
      const res = await fetch(`${API_BASE}/auth/telegram`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'webapp', initData: tg.initData }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.user) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      const fbSynced = await signIntoFirebaseWithCustomToken(data.customToken, data.user);
      try { sessionStorage.setItem('admxtv_tg_user', JSON.stringify(data.user)); } catch (_) {}
      showVerifiedUser(data.user, fbSynced ? 'SYNCED' : (silent ? 'VERIFIED' : 'VERIFIED'));
      if (!silent) haptic('success');
    } catch (err) {
      if (lbl) lbl.textContent = (err && err.message) || 'Auto-login failed. Tap Sign In to retry.';
      if (pill) {
        pill.textContent = 'RETRY';
        pill.className = 'edge-pill err';
      }
      if (!silent) haptic('error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function switchTab(tabId) {
    const valid = ['tv', 'apps', 'streak'].includes(tabId) ? tabId : 'tv';
    activeTab = valid;
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.dataset.tab === valid);
    });
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.target === valid);
    });
    syncBackButton();
    if (valid === 'apps') initDeviceSpotlight();
    if (valid === 'streak') pingServers();
  }

  function shareMiniApp() {
    haptic('light');
    if (tg && typeof tg.openTelegramLink === 'function') {
      tg.openTelegramLink(MINI_APP_SHARE_URL);
      return;
    }
    if (navigator.share) {
      navigator.share({
        title: 'ADMxTV — Live TV Mini App',
        text: 'Watch Live TV, Sports & Movies inside Telegram.',
        url: 'https://axtv.xup.workers.dev/TG/',
      }).catch(() => {});
      return;
    }
    openExternalUrl(MINI_APP_SHARE_URL, true);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    applyTelegramChrome();
    initTelegramUserPreview();
    loadGuestTimer();

    if (tg && typeof tg.onEvent === 'function') {
      tg.onEvent('themeChanged', applyTelegramChrome);
      if (tg.BackButton) {
        tg.onEvent('backButtonClicked', () => {
          const searchEl = document.getElementById('channel-search');
          if (searchEl && searchEl.value.trim()) {
            searchEl.value = '';
            renderChannels();
            return;
          }
          if (activeTab !== 'tv') {
            switchTab('tv');
          }
        });
      }
    }

    // Restore persisted language, favorites, recents, and playlist
    const [savedLang, savedFavs, savedRecent, savedPlaylist] = await Promise.all([
      storageGet(STORAGE_KEYS.lang),
      storageGet(STORAGE_KEYS.favs),
      storageGet(STORAGE_KEYS.recent),
      storageGet(STORAGE_KEYS.playlist),
    ]);

    if (savedLang === 'bn' || savedLang === 'en') {
      lang = savedLang;
    } else if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && String(tg.initDataUnsafe.user.language_code || '').startsWith('bn')) {
      lang = 'bn';
    }

    try {
      const parsedFavs = JSON.parse(savedFavs || '[]');
      if (Array.isArray(parsedFavs)) favorites = parsedFavs.filter((f) => f && safeUrl(f.url));
    } catch (_) {}

    try {
      const parsedRecent = JSON.parse(savedRecent || '[]');
      if (Array.isArray(parsedRecent)) recentChannels = parsedRecent.filter((r) => r && safeUrl(r.url));
    } catch (_) {}

    updateFavoriteBadge();
    applyTranslations();

    try {
      const cached = sessionStorage.getItem('admxtv_tg_user');
      if (cached) showVerifiedUser(JSON.parse(cached), 'VERIFIED');
    } catch (_) {}

    // Navigation & actions
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic('light');
        switchTab(btn.dataset.target);
      });
    });

    const streakMiniPill = document.getElementById('tv-streak-pill');
    if (streakMiniPill) {
      streakMiniPill.addEventListener('click', () => {
        haptic('light');
        switchTab('streak');
      });
    }

    const langBtn = document.getElementById('btn-lang-toggle');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        haptic('light');
        lang = lang === 'en' ? 'bn' : 'en';
        storageSet(STORAGE_KEYS.lang, lang);
        applyTranslations();
        renderGroupBar();
        renderChannels();
      });
    }

    const shareTop = document.getElementById('btn-share-app');
    const shareBot = document.getElementById('btn-share-bot');
    if (shareTop) shareTop.addEventListener('click', shareMiniApp);
    if (shareBot) shareBot.addEventListener('click', shareMiniApp);

    const communityLink = document.getElementById('btn-community-link');
    if (communityLink) {
      communityLink.addEventListener('click', (ev) => {
        if (tg) {
          ev.preventDefault();
          openExternalUrl(COMMUNITY_URL, true);
        }
      });
    }

    document.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        haptic('light');
        loadPlaylist(chip.dataset.playlist);
      });
    });

    const search = document.getElementById('channel-search');
    if (search) search.addEventListener('input', renderChannels);

    const clearBtn = document.getElementById('btn-clear-search');
    if (clearBtn && search) {
      clearBtn.addEventListener('click', () => {
        haptic('light');
        search.value = '';
        renderChannels();
      });
    }

    const refresh = document.getElementById('btn-refresh-channels');
    if (refresh) refresh.addEventListener('click', () => {
      haptic('light');
      loadPlaylist(activePlaylist);
    });

    const loadMoreBtn = document.getElementById('btn-load-more');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', () => {
        haptic('light');
        renderLimit += PAGE_SIZE;
        renderChannels();
      });
    }

    // Player controls
    const resumeBtn = document.getElementById('btn-resume-last');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', () => {
        if (recentChannels.length > 0) playChannel(recentChannels[0]);
      });
    }

    const prevBtn = document.getElementById('btn-prev-channel');
    const nextBtn = document.getElementById('btn-next-channel');
    if (prevBtn) prevBtn.addEventListener('click', () => zapChannel(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => zapChannel(1));

    const favCurrentBtn = document.getElementById('btn-fav-current');
    if (favCurrentBtn) {
      favCurrentBtn.addEventListener('click', () => {
        if (currentChannel) toggleFavorite(currentChannel);
      });
    }

    const muteBtn = document.getElementById('btn-mute');
    const videoEl = document.getElementById('video-player');
    if (muteBtn && videoEl) {
      muteBtn.addEventListener('click', () => {
        haptic('light');
        videoEl.muted = !videoEl.muted;
        muteBtn.classList.toggle('is-muted', videoEl.muted);
      });
    }

    const pipBtn = document.getElementById('btn-pip');
    if (pipBtn && videoEl) {
      pipBtn.addEventListener('click', async () => {
        haptic('light');
        try {
          if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
          } else if (document.pictureInPictureEnabled && typeof videoEl.requestPictureInPicture === 'function') {
            await videoEl.requestPictureInPicture();
          }
        } catch (_) {}
      });
    }

    const fsBtn = document.getElementById('btn-fullscreen');
    if (fsBtn && videoEl) {
      fsBtn.addEventListener('click', () => {
        haptic('light');
        if (videoEl.requestFullscreen) videoEl.requestFullscreen().catch(() => {});
        else if (videoEl.webkitEnterFullscreen) videoEl.webkitEnterFullscreen();
      });
    }

    // Auth, Streak & Server Ping controls
    const tgLoginBtn = document.getElementById('btn-tg-login');
    if (tgLoginBtn) tgLoginBtn.addEventListener('click', () => signInWithTelegramMiniApp({ silent: false }));

    const verifyBtn = document.getElementById('btn-verify-checkin');
    if (verifyBtn) verifyBtn.addEventListener('click', performCheckIn);

    const modeAuto = document.getElementById('btn-mode-auto');
    const modeManual = document.getElementById('btn-mode-manual');
    if (modeAuto) modeAuto.addEventListener('click', () => setClaimMode('auto'));
    if (modeManual) modeManual.addEventListener('click', () => setClaimMode('manual'));

    const pingBtn = document.getElementById('btn-ping-servers');
    if (pingBtn) {
      pingBtn.addEventListener('click', () => {
        haptic('light');
        pingServers();
      });
    }

    // 1-second timer & 30-second streak heartbeat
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
    }, 1000);

    setInterval(sendStreakHeartbeat, 30000);

    const params = new URLSearchParams(window.location.search);
    const initialTab = params.get('tab') || 'tv';
    switchTab(initialTab);

    const startPlaylist = PLAYLISTS[savedPlaylist] ? savedPlaylist : 'main';
    loadPlaylist(startPlaylist);

    ensureFirebase();

    if (tg && typeof tg.initData === 'string' && tg.initData.length > 0) {
      signInWithTelegramMiniApp({ silent: true });
    }
  });
})();
