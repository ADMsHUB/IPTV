/* ADMxTV Referral & Growth Hub UI (Shared by /WEB/ & /TG/, Zero innerHTML) */
(function () {
  'use strict';

  const DEFAULT_API_BASE = 'https://ipxtv.xup.workers.dev';
  const PENDING_REF_KEY = 'admxtv_pending_ref_v1';
  const DEVICE_FP_KEY = 'admxtv_dev_fp_v1';
  const LANG_KEY = 'admxtv_ref_lang_v1';

  const I18N = {
    en: {
      tabs: {
        daily: '🎁 Daily Rewards',
        streak: '🔥 Watch Streak',
        refer: '🚀 Refer & Earn',
        leaderboard: '🏆 Leaderboard',
        rewards: '💎 My Rewards & History'
      },
      eyebrow: 'REFER & EARN',
      active: 'ACTIVE',
      heroTitle: 'Invite Friends. Earn Rewards.',
      heroSub: 'Share ADMxTV with friends. You earn milestone points for every verified activity, and invited friends receive Welcome Points + a Welcome Ad-Free Trial!',
      kpiInvited: 'Invited Users',
      kpiSuccess: 'Successful Referrals',
      kpiEarned: 'Earned Points',
      kpiAvailable: 'Available Points',
      yourLink: 'YOUR PERSONAL REFERRAL LINK',
      yourCode: 'Invite Code',
      copyLink: 'Copy Link',
      copyCode: 'Copy Code',
      shareNative: 'Share Invitation',
      showQr: 'QR Code',
      downloadQr: 'Download PNG',
      manualLabel: 'Have an invite code?',
      manualApply: 'Apply Code',
      manualPlaceholder: 'Enter invite code (e.g. AB12XY)',
      mechanismTitle: 'Referral Reward Structure',
      mechanismRule: 'Each milestone is server-verified once per invited user.',
      milestonesTitle: 'Referral Milestones & Badges',
      trackingTitle: 'Invited Friends Funnel',
      emptyReferrals: 'No referrals yet. Share your link to start earning points!',
      dailyTitle: 'Daily Rewards Chest',
      dailySub: 'Claim your daily UTC check-in bonus points cleanly across Web, Android, and Telegram.',
      dailyClaimed: 'Claimed Today (UTC)',
      dailyClaimBtn: 'Claim Daily Reward',
      lbTitle: 'Referral Leaderboard',
      lbOptOut: 'Hide my name publicly (keep rewards)',
      lbYourRank: 'Your Current Standing',
      storeTitle: 'Redeem Points Store',
      badgesTitle: 'Unlockable Badges',
      historyTitle: 'Reward & Points Ledger',
      emptyHistory: 'No point transactions yet.',
      signInCta: 'Sign In to Unlock Referral Link & Rewards',
      welcomeFoundTitle: 'Invite Code Ready:',
      welcomeFoundSub: 'Sign in now to claim Welcome Bonus Points & your Welcome Ad-Free Trial Pass!',
      redeemBtn: 'Redeem',
      claimBtn: 'Claim Bonus',
      shareMsg: (url, code) =>
        `Watch Live TV, Sports & Movies ad-free on ADMxTV! Join with my invite code (${code}) to unlock Welcome Points + 24h Ad-Free Trial: ${url}`
    },
    bn: {
      tabs: {
        daily: '🎁 ডেইলি রিওয়ার্ড',
        streak: '🔥 ওয়াচ স্ট্রিক',
        refer: '🚀 রেফার অ্যান্ড আর্ন',
        leaderboard: '🏆 লিডারবোর্ড',
        rewards: '💎 আমার রিওয়ার্ড ও হিস্ট্রি'
      },
      eyebrow: 'রেফার অ্যান্ড আর্ন',
      active: 'সক্রিয়',
      heroTitle: 'বন্ধুদের আমন্ত্রণ জানান। পুরস্কার জিতুন।',
      heroSub: 'বন্ধুদের ADMxTV-তে আমন্ত্রণ জানান। প্রতিটি যাচাইকৃত ধাপে আপনি পয়েন্ট পাবেন, এবং আমন্ত্রিত বন্ধুরাও পাবেন ওয়েলকাম পয়েন্ট + বিজ্ঞাপন-মুক্ত স্বাগত ট্রায়াল!',
      kpiInvited: 'আমন্ত্রিত ইউজার',
      kpiSuccess: 'সফল রেফারেল',
      kpiEarned: 'অর্জিত পয়েন্ট',
      kpiAvailable: 'ব্যবহারযোগ্য পয়েন্ট',
      yourLink: 'আপনার ব্যক্তিগত রেফারেল লিংক',
      yourCode: 'ইনভাইট কোড',
      copyLink: 'লিংক কপি করুন',
      copyCode: 'কোড কপি করুন',
      shareNative: 'ইনভাইট শেয়ার করুন',
      showQr: 'QR কোড',
      downloadQr: 'QR ডাউনলোড',
      manualLabel: 'আপনার কাছে ইনভাইট কোড আছে?',
      manualApply: 'কোড যুক্ত করুন',
      manualPlaceholder: 'ইনভাইট কোড লিখুন (যেমন AB12XY)',
      mechanismTitle: 'রেফারেল পুরস্কার কাঠামো',
      mechanismRule: 'একই ব্যবহারকারীর জন্য একই পুরস্কার একাধিকবার দেওয়া হয় না।',
      milestonesTitle: 'মাইলস্টোন ও ব্যাজ প্রগ্রেস',
      trackingTitle: 'আমন্ত্রিত বন্ধুদের তালিকা',
      emptyReferrals: 'এখনও কোনো রেফারেল নেই। পয়েন্ট অর্জন শুরু করতে আপনার লিংক শেয়ার করুন!',
      dailyTitle: 'ডেইলি রিওয়ার্ড চেস্ট',
      dailySub: 'প্রতিদিন একবার UTC বোনাস পয়েন্ট সংগ্রহ করুন।',
      dailyClaimed: 'আজকের বোনাস সংগৃহীত',
      dailyClaimBtn: 'ডেইলি বোনাস নিন',
      lbTitle: 'রেফারেল লিডারবোর্ড',
      lbOptOut: 'পাবলিক লিডারবোর্ডে আমার নাম লুকিয়ে রাখুন',
      lbYourRank: 'আপনার বর্তমান অবস্থান',
      storeTitle: 'পয়েন্ট রিডিম স্টোর',
      badgesTitle: 'আনলকযোগ্য ব্যাজ',
      historyTitle: 'পয়েন্ট ও রিওয়ার্ড লেনদেন',
      emptyHistory: 'এখনও কোনো লেনদেন নেই।',
      signInCta: 'আপনার রেফারেল লিংক ও রিওয়ার্ড পেতে সাইন ইন করুন',
      welcomeFoundTitle: 'ইনভাইট কোড পাওয়া গেছে:',
      welcomeFoundSub: 'ওয়েলকাম বোনাস পয়েন্ট ও বিজ্ঞাপন-মুক্ত ট্রায়াল পেতে এখনই সাইন ইন করুন!',
      redeemBtn: 'রিডিম করুন',
      claimBtn: 'বোনাস নিন',
      shareMsg: (url, code) =>
        `ADMxTV-তে লাইভ টিভি, স্পোর্টস ও মুভি দেখুন! আমার ইনভাইট কোড (${code}) দিয়ে জয়েন করলেই পাবেন ওয়েলকাম পয়েন্ট ও ২৪ ঘণ্টার বিজ্ঞাপন-মুক্ত ট্রায়াল: ${url}`
    }
  };

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === 'object') {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') node.className = String(v);
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'onClick' && typeof v === 'function') node.addEventListener('click', v);
        else if (k === 'onChange' && typeof v === 'function') node.addEventListener('change', v);
        else if (k === 'disabled') node.disabled = Boolean(v);
        else if (k === 'checked') node.checked = Boolean(v);
        else node.setAttribute(k, String(v));
      }
    }
    if (Array.isArray(children)) {
      for (const c of children) {
        if (c === null || c === undefined || c === false) continue;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function normalizeCode(raw) {
    const cleaned = String(raw || '').trim().toUpperCase().replace(/^REF[_:-]?/, '');
    return /^[A-Z0-9]{4,16}$/.test(cleaned) ? cleaned : '';
  }

  function getDeviceFingerprint() {
    try {
      let fp = localStorage.getItem(DEVICE_FP_KEY);
      if (!fp) {
        const bytes = new Uint8Array(12);
        crypto.getRandomValues(bytes);
        fp = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem(DEVICE_FP_KEY, fp);
      }
      return fp;
    } catch (_) {
      return '';
    }
  }

  function capturePendingReferralCode() {
    try {
      const sp = new URLSearchParams(window.location.search || '');
      let candidate = sp.get('ref') || sp.get('referral') || '';
      if (!candidate && sp.get('startapp')) {
        candidate = sp.get('startapp');
      }
      if (!candidate && window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initDataUnsafe) {
        const st = window.Telegram.WebApp.initDataUnsafe.start_param || '';
        if (st) candidate = st;
      }
      if (!candidate && window.location.hash && window.location.hash.includes('ref=')) {
        const hp = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        candidate = hp.get('ref') || '';
      }
      const norm = normalizeCode(candidate);
      if (norm) {
        localStorage.setItem(PENDING_REF_KEY, norm);
        sessionStorage.setItem(PENDING_REF_KEY, norm);
        return norm;
      }
      return normalizeCode(localStorage.getItem(PENDING_REF_KEY) || sessionStorage.getItem(PENDING_REF_KEY) || '');
    } catch (_) {
      return '';
    }
  }

  function clearPendingReferralCode() {
    try {
      localStorage.removeItem(PENDING_REF_KEY);
      sessionStorage.removeItem(PENDING_REF_KEY);
    } catch (_) {}
  }

  // --- Lightweight Pure-JS QR Matrix Generator (Byte Mode, Version 1..5 ECC Level L) ---
  const QR_GF_EXP = new Uint8Array(512);
  const QR_GF_LOG = new Uint8Array(256);
  (function initGf() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      QR_GF_EXP[i] = x;
      QR_GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
  })();

  function qrGfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]];
  }

  function qrRsPoly(ecLen) {
    let g = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(g.length + 1).fill(0);
      const factor = QR_GF_EXP[i];
      for (let j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= qrGfMul(g[j], factor);
      }
      g = next;
    }
    return g;
  }

  function qrRsCompute(dataBytes, ecLen) {
    const gen = qrRsPoly(ecLen);
    const rem = new Uint8Array(ecLen);
    for (const b of dataBytes) {
      const factor = b ^ rem[0];
      for (let i = 0; i < ecLen - 1; i++) rem[i] = rem[i + 1];
      rem[ecLen - 1] = 0;
      for (let i = 0; i < ecLen; i++) {
        rem[i] ^= qrGfMul(gen[i + 1], factor);
      }
    }
    return rem;
  }

  function buildQrMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || 'https://axtv.xup.workers.dev/WEB/'));
    // Version table for Level L single-block simplicity (V1..V5: max data bytes = 17, 32, 53, 78, 106)
    const specs = [
      { ver: 1, total: 26, data: 19, ec: 7, align: [] },
      { ver: 2, total: 44, data: 34, ec: 10, align: [18] },
      { ver: 3, total: 70, data: 55, ec: 15, align: [22] },
      { ver: 4, total: 100, data: 80, ec: 20, align: [26] },
      { ver: 5, total: 134, data: 108, ec: 26, align: [30] }
    ];
    let spec = specs[specs.length - 1];
    for (const s of specs) {
      if (bytes.length + 2 <= s.data) {
        spec = s;
        break;
      }
    }
    const payload = bytes.slice(0, spec.data - 2);
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(payload.length, 8);
    for (const b of payload) pushBits(b, 8);
    pushBits(0, Math.min(4, spec.data * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let val = 0;
      for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
      codewords.push(val);
    }
    const pads = [0xec, 0x11];
    let pi = 0;
    while (codewords.length < spec.data) {
      codewords.push(pads[pi % 2]);
      pi += 1;
    }
    const ecc = qrRsCompute(codewords, spec.ec);
    const allBytes = [...codewords, ...ecc];

    const size = spec.ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const fixed = Array.from({ length: size }, () => new Uint8Array(size));

    const setMod = (r, c, val, isFixed = true) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      mat[r][c] = val ? 1 : 0;
      if (isFixed) fixed[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r;
          const cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const on =
            (r >= 0 && r <= 6 && c >= 0 && c <= 6) &&
            (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setMod(rr, cc, on ? 1 : 0, true);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (const a of spec.align) {
      for (const b of [6, a]) {
        for (const c of [6, a]) {
          if ((b === 6 && c === 6) || (b === 6 && c > size - 10) || (c === 6 && b > size - 10)) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const on = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
              setMod(b + dr, c + dc, on ? 1 : 0, true);
            }
          }
        }
      }
    }

    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0 ? 1 : 0, true);
      setMod(i, 6, i % 2 === 0 ? 1 : 0, true);
    }
    setMod(size - 8, 8, 1, true);

    // Reserve format strips
    for (let i = 0; i < 9; i++) {
      if (!fixed[8][i]) fixed[8][i] = 1;
      if (!fixed[i][8]) fixed[i][8] = 1;
    }
    for (let i = size - 8; i < size; i++) {
      fixed[8][i] = 1;
      fixed[i][8] = 1;
    }

    // Place data bits (mask pattern 0: (r + c) % 2 === 0)
    const totalBits = [];
    for (const byte of allBytes) {
      for (let i = 7; i >= 0; i--) totalBits.push((byte >> i) & 1);
    }
    let bitIdx = 0;
    let dir = -1;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const r = dir === -1 ? size - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (fixed[r][c]) continue;
          const bit = bitIdx < totalBits.length ? totalBits[bitIdx++] : 0;
          const masked = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
          mat[r][c] = masked;
        }
      }
      dir = -dir;
    }

    // Format info for ECC L (01) + Mask 0 (000) -> 0b01000 -> BCH & mask 0b101010000010010 = 0x77C4
    const fmt = 0x77c4;
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      if (i < 6) mat[i][8] = bit;
      else if (i < 8) mat[i + 1][8] = bit;
      else mat[size - 15 + i][8] = bit;

      if (i < 8) mat[8][size - 1 - i] = bit;
      else if (i < 9) mat[8][15 - i] = bit;
      else mat[8][14 - i] = bit;
    }
    return mat;
  }

  function renderQrCanvas(canvas, text) {
    if (!canvas) return;
    const mat = buildQrMatrix(text);
    const size = mat.length;
    const scale = 6;
    const pad = 16;
    const totalPx = size * scale + pad * 2;
    canvas.width = totalPx;
    canvas.height = totalPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, totalPx, totalPx);
    ctx.fillStyle = '#060c1a';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (mat[r][c] === 1) {
          ctx.fillRect(pad + c * scale, pad + r * scale, scale, scale);
        }
      }
    }
  }

  // --- Shared Hub Controller Factory ---
  function create(opts) {
    const o = opts || {};
    const apiBase = String(o.apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');
    const sourcePlatform = String(o.source || 'web');
    const getIdToken = typeof o.getIdToken === 'function' ? o.getIdToken : async () => '';
    const onToast = typeof o.onToast === 'function' ? o.onToast : () => {};
    const onSignInClick = typeof o.onSignInClick === 'function' ? o.onSignInClick : null;
    const watchStreakPaneEl = typeof o.watchStreakPane === 'string'
      ? document.getElementById(o.watchStreakPane)
      : o.watchStreakPane;

    let lang = 'en';
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'bn' || saved === 'en') lang = saved;
    } catch (_) {}

    const state = {
      activeSubTab: 'refer',
      lbPeriod: 'all',
      pendingCode: capturePendingReferralCode(),
      pendingResolved: null,
      loading: false,
      meData: null,
      referralsList: [],
      leaderboard: null,
      balanceData: null,
      historyItems: [],
      qrVisible: false,
      attributing: false
    };

    const mountRoot = typeof o.container === 'string' ? document.getElementById(o.container) : o.container;
    if (!mountRoot) return null;

    const welcomeBannerSlot = el('div', { id: 'refWelcomeBannerSlot' });
    const subnavEl = el('div', { className: 'ref-subnav-wrap' });
    const dailyPane = el('div', { className: 'ref-pane', 'data-ref-pane': 'daily' });
    const referPane = el('div', { className: 'ref-pane active', 'data-ref-pane': 'refer' });
    const leaderboardPane = el('div', { className: 'ref-pane', 'data-ref-pane': 'leaderboard' });
    const myRewardsPane = el('div', { className: 'ref-pane', 'data-ref-pane': 'rewards' });

    const hubShell = el('div', { className: 'ref-hub-shell' }, [
      welcomeBannerSlot,
      subnavEl,
      dailyPane,
      referPane,
      leaderboardPane,
      myRewardsPane
    ]);

    mountRoot.replaceChildren(hubShell);
    if (watchStreakPaneEl) {
      hubShell.insertBefore(watchStreakPaneEl, referPane);
      watchStreakPaneEl.classList.add('ref-pane');
      watchStreakPaneEl.setAttribute('data-ref-pane', 'streak');
    }

    function t() {
      return I18N[lang] || I18N.en;
    }

    async function apiFetch(path, { method = 'GET', bodyObj = null, auth = true } = {}) {
      const headers = { 'Content-Type': 'application/json' };
      if (auth) {
        const tok = await getIdToken().catch(() => '');
        if (!tok) return { ok: false, status: 401, error: 'Not signed in' };
        headers.Authorization = `Bearer ${tok}`;
      }
      const res = await fetch(`${apiBase}${path}`, {
        method,
        headers,
        body: bodyObj ? JSON.stringify(bodyObj) : undefined,
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, ...data };
    }

    function setSubTab(tabId) {
      state.activeSubTab = ['daily', 'streak', 'refer', 'leaderboard', 'rewards'].includes(tabId)
        ? tabId
        : 'refer';
      renderSubnav();
      hubShell.querySelectorAll('.ref-pane').forEach((p) => {
        p.classList.toggle('active', p.getAttribute('data-ref-pane') === state.activeSubTab);
      });
      if (state.activeSubTab === 'leaderboard') loadLeaderboard();
      if (state.activeSubTab === 'rewards') loadRewardsTab();
    }

    function renderWelcomeBanner() {
      welcomeBannerSlot.replaceChildren();
      if (!state.pendingCode || (state.meData && state.meData.referredBy)) return;
      const copy = t();
      const extraInfo = state.pendingResolved && state.pendingResolved.valid
        ? ` (+${state.pendingResolved.welcomePoints} Pts • ${Math.round((state.pendingResolved.welcomeAdFreeMinutes || 0) / 60)}h Ad-Free)`
        : '';
      const ctaNode = onSignInClick
        ? el('button', { type: 'button', className: 'ref-btn ref-btn-primary', text: copy.signInCta, onClick: onSignInClick })
        : el('a', { className: 'ref-btn ref-btn-primary', href: `../auth.html?ref=${encodeURIComponent(state.pendingCode)}`, text: copy.signInCta });

      welcomeBannerSlot.appendChild(
        el('div', { className: 'ref-welcome-banner' }, [
          el('div', { className: 'ref-wb-copy' }, [
            el('div', { className: 'ref-wb-title', text: `🎁 ${copy.welcomeFoundTitle} ${state.pendingCode}${extraInfo}` }),
            el('div', { className: 'ref-wb-sub', text: copy.welcomeFoundSub })
          ]),
          !state.meData ? ctaNode : null
        ])
      );
    }

    function renderSubnav() {
      const copy = t();
      subnavEl.replaceChildren();
      const tabsRow = el('div', { className: 'ref-subtabs', role: 'tablist' }, [
        ['daily', copy.tabs.daily],
        ['streak', copy.tabs.streak],
        ['refer', copy.tabs.refer],
        ['leaderboard', copy.tabs.leaderboard],
        ['rewards', copy.tabs.rewards]
      ].map(([id, label]) =>
        el('button', {
          type: 'button',
          className: `ref-subtab-btn ${state.activeSubTab === id ? 'active' : ''}`,
          'data-ref-subtab': id,
          text: label,
          onClick: () => setSubTab(id)
        })
      ));

      const langBox = el('div', { className: 'ref-lang-switch', 'aria-label': 'Language Toggle' }, [
        el('button', {
          type: 'button',
          className: `ref-lang-btn ${lang === 'en' ? 'active' : ''}`,
          text: 'EN',
          onClick: () => {
            lang = 'en';
            try { localStorage.setItem(LANG_KEY, 'en'); } catch (_) {}
            renderAll();
          }
        }),
        el('button', {
          type: 'button',
          className: `ref-lang-btn ${lang === 'bn' ? 'active' : ''}`,
          text: 'বাংলা',
          onClick: () => {
            lang = 'bn';
            try { localStorage.setItem(LANG_KEY, 'bn'); } catch (_) {}
            renderAll();
          }
        })
      ]);

      subnavEl.appendChild(tabsRow);
      subnavEl.appendChild(langBox);
    }

    function renderDailyPane() {
      const copy = t();
      dailyPane.replaceChildren();
      const bal = state.balanceData || {};
      const claimed = Boolean(bal.claimedDailyToday);
      const pts = Number(bal.dailyRewardPoints || (state.meData && state.meData.config && state.meData.config.dailyCheckInRewardPoints) || 25);
      const camp = state.meData && state.meData.activeCampaign;

      const card = el('div', { className: 'ref-card ref-hero-card' }, [
        el('div', { className: 'ref-eyebrow-row' }, [
          el('span', { className: 'ref-pill ref-pill-cyan', text: `UTC ${bal.utcDate || 'TODAY'}` }),
          camp ? el('span', { className: 'ref-pill ref-pill-promo', text: `🔥 ${camp.multiplier}x ${lang === 'bn' ? camp.titleBn : camp.title}` }) : null
        ]),
        el('h2', { className: 'ref-hero-title', text: copy.dailyTitle }),
        el('p', { className: 'ref-hero-sub', text: copy.dailySub }),
        el('div', { className: 'ref-btn-row' }, [
          state.meData
            ? el('button', {
                type: 'button',
                className: `ref-btn ${claimed ? '' : 'ref-btn-primary'}`,
                disabled: claimed,
                text: claimed ? `✅ ${copy.dailyClaimed}` : `🎁 ${copy.dailyClaimBtn} (+${pts} Pts)`,
                onClick: claimDailyReward
              })
            : (onSignInClick
                ? el('button', { type: 'button', className: 'ref-btn ref-btn-primary', text: copy.signInCta, onClick: onSignInClick })
                : el('a', { className: 'ref-btn ref-btn-primary', href: '../auth.html?next=/WEB/', text: copy.signInCta })),
          el('button', {
            type: 'button',
            className: 'ref-btn',
            text: copy.tabs.streak,
            onClick: () => setSubTab('streak')
          }),
          el('button', {
            type: 'button',
            className: 'ref-btn ref-btn-violet',
            text: copy.tabs.refer,
            onClick: () => setSubTab('refer')
          })
        ])
      ]);
      dailyPane.appendChild(card);
    }

    function renderReferPane() {
      const copy = t();
      referPane.replaceChildren();
      const me = state.meData;
      const w = (me && me.wallet) || {
        referralCode: '',
        invitedCount: 0,
        successfulReferrals: 0,
        earnedPoints: 0,
        availablePoints: 0,
        pendingPoints: 0
      };
      const urls = (me && me.urls) || {
        code: '',
        webUrl: 'https://axtv.xup.workers.dev/WEB/',
        telegramAppUrl: 'https://t.me/ADMxTVBot'
      };
      const camp = me && me.activeCampaign;
      const cfg = (me && me.config) || {
        registrationPoints: 50,
        verificationPoints: 50,
        firstLoginPoints: 50,
        activeDay3Points: 100,
        activeDay7Points: 200,
        watchSession5mPoints: 100,
        inviteeWelcomePoints: 50,
        inviteeWelcomeAdFreeMinutes: 1440
      };

      // Hero & Live KPIs (Strictly Real Backend Data)
      const kpis = el('div', { className: 'ref-kpi-grid' }, [
        [String(w.invitedCount || 0), copy.kpiInvited],
        [String(w.successfulReferrals || 0), copy.kpiSuccess],
        [String((w.earnedPoints || 0).toLocaleString()), copy.kpiEarned],
        [String((w.availablePoints || 0).toLocaleString()), copy.kpiAvailable]
      ].map(([val, lbl]) =>
        el('div', { className: 'ref-kpi-box' }, [
          el('div', { className: 'ref-kpi-val', text: val }),
          el('div', { className: 'ref-kpi-lbl', text: lbl })
        ])
      ));

      const shareUrl = urls.webUrl || 'https://axtv.xup.workers.dev/WEB/';
      const shareText = copy.shareMsg(shareUrl, w.referralCode || 'ADMXTV');

      const qrCanvas = el('canvas', { className: 'ref-qr-canvas' });
      const qrDrawer = el('div', { className: `ref-qr-drawer ${state.qrVisible ? '' : 'hidden'}` }, [
        qrCanvas,
        el('div', { style: 'display:flex;flex-direction:column;gap:8px;max-width:260px;' }, [
          el('div', { className: 'ref-tile-title', text: `${copy.yourCode}: ${w.referralCode || '--'}` }),
          el('div', { className: 'ref-tile-desc', text: shareUrl }),
          el('button', {
            type: 'button',
            className: 'ref-btn ref-btn-primary',
            text: `⬇ ${copy.downloadQr}`,
            onClick: () => {
              renderQrCanvas(qrCanvas, shareUrl);
              const link = document.createElement('a');
              link.download = `admxtv-invite-${w.referralCode || 'ref'}.png`;
              link.href = qrCanvas.toDataURL('image/png');
              link.click();
            }
          })
        ])
      ]);
      if (state.qrVisible && w.referralCode) {
        setTimeout(() => renderQrCanvas(qrCanvas, shareUrl), 0);
      }

      const linkBox = me
        ? el('div', { className: 'ref-link-box' }, [
            el('div', { className: 'ref-link-head' }, [
              el('span', { className: 'ref-pill ref-pill-cyan', text: copy.yourLink }),
              el('span', { className: 'ref-code-badge', text: w.referralCode || '---' })
            ]),
            el('div', { className: 'ref-url-bar' }, [
              el('input', { type: 'text', className: 'ref-url-input', readOnly: true, value: shareUrl }),
              el('button', {
                type: 'button',
                className: 'ref-btn ref-btn-primary',
                text: `📋 ${copy.copyLink}`,
                onClick: async () => {
                  await navigator.clipboard?.writeText(shareUrl).catch(() => {});
                  onToast('Referral link copied!');
                }
              }),
              el('button', {
                type: 'button',
                className: 'ref-btn',
                text: copy.copyCode,
                onClick: async () => {
                  await navigator.clipboard?.writeText(w.referralCode || '').catch(() => {});
                  onToast(`Code ${w.referralCode} copied!`);
                }
              })
            ]),
            el('div', { className: 'ref-btn-row' }, [
              el('button', {
                type: 'button',
                className: 'ref-btn ref-btn-violet',
                text: `🚀 ${copy.shareNative}`,
                onClick: async () => {
                  if (navigator.share) {
                    try {
                      await navigator.share({ title: 'ADMxTV Invite', text: shareText, url: shareUrl });
                      return;
                    } catch (_) {}
                  }
                  await navigator.clipboard?.writeText(shareText).catch(() => {});
                  onToast('Invitation message copied!');
                }
              }),
              el('a', {
                className: 'ref-btn ref-btn-tg',
                target: '_blank',
                rel: 'noopener noreferrer',
                href: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
                text: 'Telegram'
              }),
              el('a', {
                className: 'ref-btn ref-btn-wa',
                target: '_blank',
                rel: 'noopener noreferrer',
                href: `https://wa.me/?text=${encodeURIComponent(shareText)}`,
                text: 'WhatsApp'
              }),
              el('a', {
                className: 'ref-btn ref-btn-fb',
                target: '_blank',
                rel: 'noopener noreferrer',
                href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
                text: 'Facebook'
              }),
              el('button', {
                type: 'button',
                className: 'ref-btn',
                text: `▦ ${copy.showQr}`,
                onClick: () => {
                  state.qrVisible = !state.qrVisible;
                  renderReferPane();
                }
              })
            ]),
            qrDrawer
          ])
        : el('div', { className: 'ref-link-box' }, [
            el('p', { className: 'ref-tile-desc', text: copy.signInCta }),
            onSignInClick
              ? el('button', { type: 'button', className: 'ref-btn ref-btn-primary', text: copy.signInCta, onClick: onSignInClick })
              : el('a', { className: 'ref-btn ref-btn-primary', href: '../auth.html?next=/WEB/', text: copy.signInCta })
          ]);

      // Optional Manual Referral Code Entry if signed in and not yet referred
      let manualBox = null;
      if (me && !me.referredBy) {
        const manualInp = el('input', {
          type: 'text',
          className: 'ref-url-input',
          placeholder: copy.manualPlaceholder,
          value: state.pendingCode || ''
        });
        manualBox = el('div', { className: 'ref-link-box' }, [
          el('div', { className: 'ref-tile-title', text: `🎟 ${copy.manualLabel}` }),
          el('div', { className: 'ref-url-bar' }, [
            manualInp,
            el('button', {
              type: 'button',
              className: 'ref-btn ref-btn-primary',
              text: copy.manualApply,
              onClick: () => applyAttributionCode(manualInp.value, 'manual_input')
            })
          ])
        ]);
      }

      const heroCard = el('div', { className: 'ref-card ref-hero-card' }, [
        el('div', { className: 'ref-hero-top' }, [
          el('div', { className: 'ref-eyebrow-row' }, [
            el('span', { className: 'ref-pill ref-pill-cyan', text: `🚀 ${copy.eyebrow}` }),
            el('span', { className: 'ref-pill ref-pill-active', text: `● ${copy.active}` }),
            camp ? el('span', { className: 'ref-pill ref-pill-promo', text: `⚡ ${camp.multiplier}x ${lang === 'bn' ? camp.titleBn : camp.title}` }) : null
          ]),
          me && me.tierLabel ? el('span', { className: 'ref-pill ref-pill-cyan', text: `🏅 ${me.tierLabel}` }) : null
        ]),
        el('h2', { className: 'ref-hero-title', text: copy.heroTitle }),
        el('p', { className: 'ref-hero-sub', text: copy.heroSub }),
        kpis,
        linkBox,
        manualBox
      ]);
      referPane.appendChild(heroCard);

      // 8-Tier Milestones Ladder
      const msList = (me && me.milestones) || [];
      if (msList.length > 0) {
        const nextMs = msList.find((m) => !m.unlocked) || msList[msList.length - 1];
        const nextPct = nextMs ? Math.min(100, Math.round(((w.successfulReferrals || 0) / nextMs.tier) * 100)) : 100;
        const msCard = el('div', { className: 'ref-card' }, [
          el('div', { className: 'ref-section-head' }, [
            el('div', { className: 'ref-section-title', text: `🏆 ${copy.milestonesTitle}` }),
            el('span', { className: 'ref-pill ref-pill-cyan', text: `${w.successfulReferrals || 0} / ${nextMs.tier}` })
          ]),
          el('div', { className: 'ref-progress-bar' }, [
            el('div', { className: 'ref-progress-fill', style: `width:${nextPct}%` })
          ]),
          el('div', { className: 'ref-milestones-grid', style: 'margin-top:12px;' }, msList.map((m) =>
            el('div', { className: `ref-tile ${m.claimed ? 'claimed' : (m.unlocked ? 'unlocked' : '')}` }, [
              el('div', { className: 'ref-tile-head' }, [
                el('span', { className: 'ref-tile-icon', text: m.icon || '🏅' }),
                el('span', { className: 'ref-pill ref-pill-cyan', text: `+${m.bonusPoints} Pts` })
              ]),
              el('div', { className: 'ref-tile-title', text: `${lang === 'bn' ? (m.titleBn || m.title) : m.title} (${m.tier})` }),
              el('div', { className: 'ref-tile-desc', text: `${m.progress} / ${m.tier} qualified referrals` }),
              m.claimable
                ? el('button', {
                    type: 'button',
                    className: 'ref-btn ref-btn-primary',
                    text: copy.claimBtn,
                    onClick: () => claimMilestoneTier(m.tier)
                  })
                : el('span', {
                    className: `ref-pill ${m.claimed ? 'ref-pill-active' : 'ref-pill-cyan'}`,
                    text: m.claimed ? '✓ Claimed' : `${m.progress}/${m.tier}`
                  })
            ])
          ))
        ]);
        referPane.appendChild(msCard);
      }

      // Dynamic Reward Mechanism Table
      const mult = Number((me && me.multiplier) || 1);
      const rowsData = [
        [lang === 'bn' ? 'নতুন ইউজার রেজিস্ট্রেশন' : 'New User Registration', `+${Math.round(cfg.registrationPoints * mult)} Points`],
        [lang === 'bn' ? 'ইমেইল ভেরিফিকেশন' : 'Email Verification', `+${Math.round(cfg.verificationPoints * mult)} Points`],
        [lang === 'bn' ? 'প্রথম সফল লগইন' : 'First Successful Login', `+${Math.round(cfg.firstLoginPoints * mult)} Points`],
        [lang === 'bn' ? '৫ মিনিটের ওয়াচ সেশন' : '5-Minute Watch Session', `+${Math.round(cfg.watchSession5mPoints * mult)} Points`],
        [lang === 'bn' ? '৩ দিন সক্রিয়' : '3 Days Active', `+${Math.round(cfg.activeDay3Points * mult)} Points`],
        [lang === 'bn' ? '৭ দিন সক্রিয়' : '7 Days Active', `+${Math.round(cfg.activeDay7Points * mult)} Points`],
        [lang === 'bn' ? 'আমন্ত্রিত বন্ধুর ওয়েলকাম বোনাস' : 'Friend Two-Sided Welcome', `+${Math.round(cfg.inviteeWelcomePoints * mult)} Pts + ${Math.round((cfg.inviteeWelcomeAdFreeMinutes || 1440) / 60)}h Ad-Free`]
      ];
      const mechCard = el('div', { className: 'ref-card' }, [
        el('div', { className: 'ref-section-head' }, [
          el('div', { className: 'ref-section-title', text: `⚡ ${copy.mechanismTitle}` }),
          el('span', { className: 'ref-tile-desc', text: copy.mechanismRule })
        ]),
        el('div', { className: 'ref-table-wrap' }, [
          el('table', { className: 'ref-table' }, [
            el('thead', {}, [
              el('tr', {}, [
                el('th', { text: lang === 'bn' ? 'কার্যক্রম' : 'Activity' }),
                el('th', { text: lang === 'bn' ? 'পুরস্কার' : 'Reward' })
              ])
            ]),
            el('tbody', {}, rowsData.map(([a, r]) =>
              el('tr', {}, [
                el('td', { text: a }),
                el('td', { className: 'ref-delta-pos', text: r })
              ])
            ))
          ])
        ])
      ]);
      referPane.appendChild(mechCard);

      // Live Referrals Tracking List
      const refFeed = el('div', { className: 'ref-card' }, [
        el('div', { className: 'ref-section-head' }, [
          el('div', { className: 'ref-section-title', text: `👥 ${copy.trackingTitle}` }),
          el('span', { className: 'ref-pill ref-pill-cyan', text: String(state.referralsList.length) })
        ]),
        state.referralsList.length === 0
          ? el('div', { className: 'ref-empty', text: copy.emptyReferrals })
          : el('div', { className: 'ref-list-feed' }, state.referralsList.map((item) =>
              el('div', { className: 'ref-feed-row' }, [
                el('div', {}, [
                  el('div', { className: 'ref-tile-title', text: item.inviteeMasked || 'Viewer' }),
                  el('div', { className: 'ref-tile-desc', text: `${(item.createdAt || '').slice(0, 10)} • ${item.source || 'web'}` })
                ]),
                el('div', { style: 'display:flex;align-items:center;gap:8px;' }, [
                  el('span', { className: 'ref-pill ref-pill-cyan', text: String(item.status || 'registered').toUpperCase() }),
                  el('span', { className: 'ref-delta-pos', text: `+${item.earnedPoints || 0} Pts` })
                ])
              ])
            ))
      ]);
      referPane.appendChild(refFeed);
    }

    function renderLeaderboardPane() {
      const copy = t();
      leaderboardPane.replaceChildren();
      const lb = state.leaderboard || { period: state.lbPeriod, entries: [], myRank: null, leaderboardOptOut: false };

      const periodRow = el('div', { className: 'ref-btn-row' }, [
        ['daily', 'Daily'],
        ['weekly', 'Weekly'],
        ['monthly', 'Monthly'],
        ['all', 'All Time']
      ].map(([p, lbl]) =>
        el('button', {
          type: 'button',
          className: `ref-btn ${state.lbPeriod === p ? 'ref-btn-primary' : ''}`,
          text: lbl,
          onClick: () => {
            state.lbPeriod = p;
            loadLeaderboard();
          }
        })
      ));

      const optOutToggle = state.meData
        ? el('label', { className: 'ref-toggle-label' }, [
            el('input', {
              type: 'checkbox',
              checked: Boolean(lb.leaderboardOptOut),
              onChange: (ev) => updatePrivacyOptOut(Boolean(ev.target.checked))
            }),
            el('span', { text: copy.lbOptOut })
          ])
        : null;

      const entries = Array.isArray(lb.entries) ? lb.entries : [];
      const top3 = entries.slice(0, 3);
      const podium = top3.length > 0
        ? el('div', { className: 'ref-podium' }, top3.map((e, i) =>
            el('div', { className: `ref-podium-card rank-${i + 1}` }, [
              el('div', { style: 'font-size:22px;', text: i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉' }),
              el('div', { className: 'ref-tile-title', text: e.displayName }),
              el('span', { className: 'ref-pill ref-pill-cyan', text: e.tierLabel || 'Explorer' }),
              el('div', { className: 'ref-delta-pos', text: `${e.qualifiedCount} Refs • ${e.points} Pts` })
            ])
          ))
        : el('div', { className: 'ref-empty', text: 'No ranked referrers for this period yet.' });

      const tableRows = entries.map((e) =>
        el('tr', {}, [
          el('td', { text: `#${e.rank}` }),
          el('td', { text: `${e.displayName}${e.isMe ? ' (You)' : ''}` }),
          el('td', { text: e.tierLabel || 'Explorer' }),
          el('td', { text: String(e.qualifiedCount || 0) }),
          el('td', { className: 'ref-delta-pos', text: `${e.points || 0} Pts` })
        ])
      );

      const myRankCard = lb.myRank
        ? el('div', { className: 'ref-sticky-rank' }, [
            el('div', {}, [
              el('div', { className: 'ref-tile-title', text: `${copy.lbYourRank}: ${lb.myRank.rank ? `#${lb.myRank.rank}` : 'Unranked'}` }),
              el('div', { className: 'ref-tile-desc', text: `${lb.myRank.displayName} • ${lb.myRank.tierLabel}` })
            ]),
            el('div', { className: 'ref-delta-pos', text: `${lb.myRank.qualifiedCount || 0} Refs • ${lb.myRank.points || 0} Pts` })
          ])
        : null;

      leaderboardPane.appendChild(
        el('div', { className: 'ref-card' }, [
          el('div', { className: 'ref-section-head' }, [
            el('div', { className: 'ref-section-title', text: `🏆 ${copy.lbTitle}` }),
            optOutToggle
          ]),
          periodRow,
          el('div', { style: 'margin-top:12px;' }, [podium]),
          myRankCard,
          entries.length > 0
            ? el('div', { className: 'ref-table-wrap', style: 'margin-top:12px;' }, [
                el('table', { className: 'ref-table' }, [
                  el('thead', {}, [
                    el('tr', {}, [
                      el('th', { text: 'Rank' }),
                      el('th', { text: 'User' }),
                      el('th', { text: 'Tier' }),
                      el('th', { text: 'Qualified' }),
                      el('th', { text: 'Points' })
                    ])
                  ]),
                  el('tbody', {}, tableRows)
                ])
              ])
            : null
        ])
      );
    }

    function renderMyRewardsPane() {
      const copy = t();
      myRewardsPane.replaceChildren();
      const bal = state.balanceData || (state.meData && { wallet: state.meData.wallet, catalog: state.meData.catalog, milestoneBadges: state.meData.milestones }) || {};
      const w = bal.wallet || { availablePoints: 0, earnedPoints: 0, bonusFreezes: 0, unlockedBadges: [] };
      const unlockedSet = new Set(Array.isArray(w.unlockedBadges) ? w.unlockedBadges : []);
      const catalog = Array.isArray(bal.catalog) ? bal.catalog : [];
      const msBadges = Array.isArray(bal.milestoneBadges) ? bal.milestoneBadges : [];

      const summaryCard = el('div', { className: 'ref-card ref-hero-card' }, [
        el('div', { className: 'ref-kpi-grid' }, [
          el('div', { className: 'ref-kpi-box' }, [
            el('div', { className: 'ref-kpi-val', text: String((w.availablePoints || 0).toLocaleString()) }),
            el('div', { className: 'ref-kpi-lbl', text: copy.kpiAvailable })
          ]),
          el('div', { className: 'ref-kpi-box' }, [
            el('div', { className: 'ref-kpi-val', text: String(w.bonusFreezes || 0) }),
            el('div', { className: 'ref-kpi-lbl', text: '❄️ Bonus Freeze Shields' })
          ]),
          el('div', { className: 'ref-kpi-box' }, [
            el('div', { className: 'ref-kpi-val', text: String(unlockedSet.size) }),
            el('div', { className: 'ref-kpi-lbl', text: '🏅 Unlocked Badges' })
          ]),
          el('div', { className: 'ref-kpi-box' }, [
            el('div', { className: 'ref-kpi-val', text: bal.entitlement && bal.entitlement.isActive ? 'ACTIVE' : 'STANDARD' }),
            el('div', { className: 'ref-kpi-lbl', text: '🛡️ Ad-Free Pass' })
          ])
        ])
      ]);
      myRewardsPane.appendChild(summaryCard);

      // Redemption Store
      const storeCard = el('div', { className: 'ref-card' }, [
        el('div', { className: 'ref-section-head' }, [
          el('div', { className: 'ref-section-title', text: `🛍️ ${copy.storeTitle}` }),
          el('span', { className: 'ref-pill ref-pill-cyan', text: `${w.availablePoints || 0} Pts Available` })
        ]),
        el('div', { className: 'ref-store-grid' }, catalog.map((item) => {
          const isOwnedBadge = item.kind === 'badge' && unlockedSet.has(item.badgeId);
          const canAfford = Number(w.availablePoints || 0) >= Number(item.costPoints || 0);
          return el('div', { className: `ref-tile ${isOwnedBadge ? 'claimed' : ''}` }, [
            el('div', { className: 'ref-tile-head' }, [
              el('span', { className: 'ref-tile-icon', text: item.icon || '🎁' }),
              el('span', { className: 'ref-pill ref-pill-cyan', text: `${item.costPoints} Pts` })
            ]),
            el('div', { className: 'ref-tile-title', text: lang === 'bn' ? (item.titleBn || item.title) : item.title }),
            el('div', { className: 'ref-tile-desc', text: lang === 'bn' ? (item.descriptionBn || item.description) : item.description }),
            el('button', {
              type: 'button',
              className: `ref-btn ${canAfford && !isOwnedBadge ? 'ref-btn-primary' : ''}`,
              disabled: !state.meData || isOwnedBadge || !canAfford,
              text: isOwnedBadge ? '✓ Unlocked' : `${copy.redeemBtn} (${item.costPoints} Pts)`,
              onClick: () => redeemCatalogItem(item.id)
            })
          ]);
        }))
      ]);
      myRewardsPane.appendChild(storeCard);

      // Badge Shelf
      const allBadgeTiles = [
        ...msBadges.map((m) => ({
          id: m.badgeId,
          icon: m.icon || '🏅',
          title: lang === 'bn' ? (m.titleBn || m.title) : m.title,
          desc: `${m.tier} Referrals`
        })),
        ...catalog.filter((c) => c.kind === 'badge').map((c) => ({
          id: c.badgeId,
          icon: c.icon || '💎',
          title: lang === 'bn' ? (c.titleBn || c.title) : c.title,
          desc: `${c.costPoints} Pts Store`
        }))
      ];
      myRewardsPane.appendChild(
        el('div', { className: 'ref-card' }, [
          el('div', { className: 'ref-section-head' }, [
            el('div', { className: 'ref-section-title', text: `💎 ${copy.badgesTitle}` })
          ]),
          el('div', { className: 'ref-badges-grid' }, allBadgeTiles.map((b) => {
            const owned = unlockedSet.has(b.id);
            return el('div', { className: `ref-tile ${owned ? 'unlocked' : ''}` }, [
              el('div', { className: 'ref-tile-head' }, [
                el('span', { className: 'ref-tile-icon', text: b.icon }),
                el('span', { className: `ref-pill ${owned ? 'ref-pill-active' : 'ref-pill-cyan'}`, text: owned ? 'UNLOCKED' : 'LOCKED' })
              ]),
              el('div', { className: 'ref-tile-title', text: b.title }),
              el('div', { className: 'ref-tile-desc', text: b.desc })
            ]);
          }))
        ])
      );

      // History Ledger
      myRewardsPane.appendChild(
        el('div', { className: 'ref-card' }, [
          el('div', { className: 'ref-section-head' }, [
            el('div', { className: 'ref-section-title', text: `📜 ${copy.historyTitle}` })
          ]),
          state.historyItems.length === 0
            ? el('div', { className: 'ref-empty', text: copy.emptyHistory })
            : el('div', { className: 'ref-list-feed' }, state.historyItems.map((h) => {
                const pos = Number(h.pointsDelta || 0) >= 0;
                return el('div', { className: 'ref-feed-row' }, [
                  el('div', {}, [
                    el('div', { className: 'ref-tile-title', text: h.title || h.type }),
                    el('div', { className: 'ref-tile-desc', text: `${h.detail || ''} • ${(h.createdAt || '').slice(0, 10)}` })
                  ]),
                  el('span', {
                    className: pos ? 'ref-delta-pos' : 'ref-delta-neg',
                    text: `${pos ? '+' : ''}${h.pointsDelta} Pts`
                  })
                ]);
              }))
        ])
      );
    }

    function renderAll() {
      renderWelcomeBanner();
      renderSubnav();
      renderDailyPane();
      renderReferPane();
      renderLeaderboardPane();
      renderMyRewardsPane();
    }

    async function resolvePendingPublic() {
      if (!state.pendingCode) return;
      const res = await apiFetch('/api/v1/referrals/resolve', {
        method: 'POST',
        bodyObj: { code: state.pendingCode },
        auth: false
      }).catch(() => null);
      if (res && res.ok) {
        state.pendingResolved = res;
        renderWelcomeBanner();
      }
    }

    async function applyAttributionCode(rawCode, methodSource) {
      const code = normalizeCode(rawCode);
      if (!code || state.attributing) return;
      state.attributing = true;
      try {
        const res = await apiFetch('/api/v1/referrals/attribute', {
          method: 'POST',
          bodyObj: {
            code,
            source: methodSource || sourcePlatform,
            deviceFingerprint: getDeviceFingerprint()
          },
          auth: true
        });
        if (res.ok) {
          clearPendingReferralCode();
          state.pendingCode = '';
          if (!res.alreadyAttributed) {
            onToast(
              res.held
                ? 'Referral submitted and queued for quick verification.'
                : `Welcome Bonus unlocked: +${res.welcomePointsGranted || 50} Pts + Ad-Free Trial!`
            );
          }
          await refresh();
        } else if (res.error) {
          onToast(res.error);
          if (['SELF_REFERRAL', 'EXISTING_ACCOUNT', 'ATTRIBUTION_WINDOW_EXPIRED', 'CODE_NOT_FOUND'].includes(res.code)) {
            clearPendingReferralCode();
            state.pendingCode = '';
          }
          renderWelcomeBanner();
        }
      } finally {
        state.attributing = false;
      }
    }

    async function refresh() {
      const token = await getIdToken().catch(() => '');
      if (!token) {
        state.meData = null;
        state.referralsList = [];
        state.balanceData = null;
        state.historyItems = [];
        await resolvePendingPublic();
        renderAll();
        return;
      }

      if (state.pendingCode) {
        await applyAttributionCode(state.pendingCode, sourcePlatform).catch(() => {});
      }

      const [meRes, listRes, balRes] = await Promise.all([
        apiFetch('/api/v1/referrals/me').catch(() => null),
        apiFetch('/api/v1/referrals/list').catch(() => null),
        apiFetch('/api/v1/rewards/balance').catch(() => null)
      ]);
      if (meRes && meRes.ok) state.meData = meRes;
      if (listRes && listRes.ok) state.referralsList = listRes.items || [];
      if (balRes && balRes.ok) state.balanceData = balRes;

      if (state.activeSubTab === 'leaderboard') await loadLeaderboard();
      if (state.activeSubTab === 'rewards') await loadRewardsTab();
      renderAll();
    }

    async function loadLeaderboard() {
      const res = await apiFetch(`/api/v1/referrals/leaderboard?period=${encodeURIComponent(state.lbPeriod)}`).catch(() => null);
      if (res && res.ok) {
        state.leaderboard = res;
        renderLeaderboardPane();
      }
    }

    async function loadRewardsTab() {
      const [balRes, histRes] = await Promise.all([
        apiFetch('/api/v1/rewards/balance').catch(() => null),
        apiFetch('/api/v1/rewards/history').catch(() => null)
      ]);
      if (balRes && balRes.ok) state.balanceData = balRes;
      if (histRes && histRes.ok) state.historyItems = histRes.items || [];
      renderMyRewardsPane();
    }

    async function claimDailyReward() {
      const res = await apiFetch('/api/v1/rewards/daily-claim', {
        method: 'POST',
        bodyObj: { platform: sourcePlatform }
      });
      if (res.ok) {
        onToast(`Daily Reward claimed! +${res.pointsAwarded} Points`);
        await refresh();
      } else {
        onToast(res.error || 'Already claimed today.');
      }
    }

    async function claimMilestoneTier(tier) {
      const res = await apiFetch('/api/v1/referrals/milestones/claim', {
        method: 'POST',
        bodyObj: { tier }
      });
      if (res.ok) {
        onToast(`Milestone Bonus claimed! +${res.bonusPoints} Points`);
        await refresh();
      } else {
        onToast(res.error || 'Could not claim milestone.');
      }
    }

    async function redeemCatalogItem(itemId) {
      const res = await apiFetch('/api/v1/rewards/redeem', {
        method: 'POST',
        bodyObj: { itemId }
      });
      if (res.ok) {
        onToast(`Redeemed: ${res.item && res.item.title}!`);
        window.dispatchEvent(new CustomEvent('admxtv:rewards-updated', { detail: res }));
        await refresh();
      } else {
        onToast(res.error || 'Redemption failed.');
      }
    }

    async function updatePrivacyOptOut(optOut) {
      const res = await apiFetch('/api/v1/referrals/privacy', {
        method: 'POST',
        bodyObj: { leaderboardOptOut: optOut }
      });
      if (res.ok) {
        onToast(optOut ? 'Hidden from public leaderboard' : 'Visible on leaderboard');
        await loadLeaderboard();
      }
    }

    setSubTab(o.initialSubTab || 'refer');
    resolvePendingPublic();
    renderAll();

    return {
      refresh,
      setSubTab,
      applyAttributionCode,
      renderQrCanvas
    };
  }

  window.ADMxTVReferralUI = {
    create,
    capturePendingReferralCode,
    clearPendingReferralCode,
    normalizeCode,
    buildQrMatrix
  };
})();
