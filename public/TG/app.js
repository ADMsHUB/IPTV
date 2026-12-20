(() => {
  'use strict';

  const PLAYLISTS = {
    main: {
      label: 'All Channels',
      url: 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u',
    },
    sports: {
      label: 'Live Sports',
      url: 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u',
    },
    movies: {
      label: 'Movies & TV',
      url: 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u',
    },
  };

  const MAX_RENDER = 120;
  let activePlaylist = 'main';
  let allChannels = [];
  let activeUrl = '';
  let hlsInstance = null;

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor('#050816');
      if (tg.setBackgroundColor) tg.setBackgroundColor('#050816');
      const user = tg.initDataUnsafe && tg.initDataUnsafe.user;
      if (user && user.first_name) {
        const g = document.getElementById('user-greeting');
        if (g) g.textContent = `Welcome, ${String(user.first_name).slice(0, 28)}`;
      }
    } catch (_) {
      // Safe fallback when opened outside Telegram client
    }
  }

  function haptic() {
    try {
      if (tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred) {
        tg.HapticFeedback.impactOccurred('light');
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

  function parseM3u(text) {
    const lines = String(text || '').split(/\r?\n/);
    const out = [];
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
        if (url) {
          current.url = url;
          out.push(current);
        }
        current = null;
      }
    }
    return out;
  }

  function switchTab(tabId) {
    const valid = ['tv', 'apps', 'streak'].includes(tabId) ? tabId : 'tv';
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.dataset.tab === valid);
    });
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.target === valid);
    });
    if (valid === 'streak') pingServers();
  }

  function playChannel(ch) {
    haptic();
    activeUrl = ch.url;
    const video = document.getElementById('video-player');
    const overlay = document.getElementById('player-overlay');
    const npName = document.getElementById('np-name');
    const npMeta = document.getElementById('np-meta');

    if (npName) npName.textContent = ch.name;
    if (npMeta) npMeta.textContent = `${ch.group} • Playing live`;
    if (overlay) overlay.classList.add('hidden');

    if (hlsInstance) {
      try { hlsInstance.destroy(); } catch (_) {}
      hlsInstance = null;
    }

    if (window.Hls && window.Hls.isSupported() && /\.m3u8(\?|$)/i.test(ch.url)) {
      hlsInstance = new window.Hls({ enableWorker: true, lowLatencyMode: true });
      hlsInstance.loadSource(ch.url);
      hlsInstance.attachMedia(video);
      hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });
      hlsInstance.on(window.Hls.Events.ERROR, (_, data) => {
        if (data && data.fatal && npMeta) {
          npMeta.textContent = 'Stream unavailable — try another channel or Full Web.';
        }
      });
    } else {
      video.src = ch.url;
      video.play().catch(() => {});
    }

    document.querySelectorAll('.channel-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.url === ch.url);
    });
  }

  function renderChannels() {
    const list = document.getElementById('channel-list');
    const status = document.getElementById('channel-status');
    const query = String((document.getElementById('channel-search') || {}).value || '').trim().toLowerCase();
    if (!list) return;

    const filtered = query
      ? allChannels.filter((c) => c.name.toLowerCase().includes(query) || c.group.toLowerCase().includes(query))
      : allChannels;

    const slice = filtered.slice(0, MAX_RENDER);
    list.textContent = '';

    if (status) {
      status.textContent = filtered.length === 0
        ? 'No matching channels found.'
        : `Showing ${slice.length} of ${filtered.length} channels (${PLAYLISTS[activePlaylist].label})`;
    }

    const frag = document.createDocumentFragment();
    for (const ch of slice) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'channel-item' + (ch.url === activeUrl ? ' active' : '');
      btn.dataset.url = ch.url;

      if (ch.logo) {
        const img = document.createElement('img');
        img.className = 'ch-logo';
        img.src = ch.logo;
        img.alt = ch.name;
        img.loading = 'lazy';
        img.onerror = () => {
          img.replaceWith(makeFallbackLogo());
        };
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
      badge.textContent = ch.url === activeUrl ? 'PLAYING' : 'WATCH';

      btn.appendChild(info);
      btn.appendChild(badge);
      btn.addEventListener('click', () => playChannel(ch));
      frag.appendChild(btn);
    }
    list.appendChild(frag);
  }

  function makeFallbackLogo() {
    const div = document.createElement('div');
    div.className = 'ch-logo';
    div.textContent = '📺';
    return div;
  }

  async function loadPlaylist(key) {
    activePlaylist = PLAYLISTS[key] ? key : 'main';
    document.querySelectorAll('.chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.playlist === activePlaylist);
    });
    const status = document.getElementById('channel-status');
    if (status) status.textContent = `Loading ${PLAYLISTS[activePlaylist].label}...`;

    try {
      const res = await fetch(PLAYLISTS[activePlaylist].url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      allChannels = parseM3u(text);
      renderChannels();
    } catch (_) {
      allChannels = [];
      renderChannels();
      if (status) status.textContent = 'Could not load playlist. Tap ↻ or open Full Web.';
    }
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
      el.textContent = 'BLOCKED / ERR';
      el.className = 'edge-pill err';
    }
  }

  function pingServers() {
    pingOne('st-axtv', 'https://axtv.xup.workers.dev/__edge-health');
    pingOne('st-ipxtv', 'https://ipxtv.xup.workers.dev/health');
    pingOne('st-ipstv', 'https://ipstv.xup.workers.dev/__edge-health');
  }

  function showVerifiedUser(user) {
    const lbl = document.getElementById('auth-status-label');
    const pill = document.getElementById('auth-status-pill');
    const greeting = document.getElementById('user-greeting');
    const btn = document.getElementById('btn-tg-login');
    if (!user) return;
    const display = user.firstName || (user.username ? `@${user.username}` : user.uid || 'User');
    if (lbl) lbl.textContent = user.username ? `${display} (@${user.username})` : display;
    if (pill) {
      pill.textContent = 'VERIFIED';
      pill.className = 'edge-pill ok';
    }
    if (greeting) greeting.textContent = `Signed in: ${String(display).slice(0, 24)}`;
    if (btn) btn.textContent = 'Re-verify Telegram Session';
  }

  async function signInWithTelegramMiniApp() {
    haptic();
    const lbl = document.getElementById('auth-status-label');
    const pill = document.getElementById('auth-status-pill');
    const btn = document.getElementById('btn-tg-login');
    if (!tg || !tg.initData) {
      if (lbl) lbl.textContent = 'Open inside Telegram to use 1-tap login (or use Email / Google below).';
      if (pill) {
        pill.textContent = 'BROWSER';
        pill.className = 'edge-pill warn';
      }
      return;
    }
    if (btn) btn.disabled = true;
    if (pill) {
      pill.textContent = 'VERIFYING';
      pill.className = 'edge-pill';
    }
    try {
      const res = await fetch('https://ipxtv.xup.workers.dev/auth/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'webapp', initData: tg.initData }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.user) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      try {
        sessionStorage.setItem('admxtv_tg_user', JSON.stringify(data.user));
      } catch (_) {}
      showVerifiedUser(data.user);
    } catch (err) {
      if (lbl) lbl.textContent = (err && err.message) || 'Verification failed.';
      if (pill) {
        pill.textContent = 'FAILED';
        pill.className = 'edge-pill err';
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    try {
      const cached = sessionStorage.getItem('admxtv_tg_user');
      if (cached) showVerifiedUser(JSON.parse(cached));
    } catch (_) {}

    const tgLoginBtn = document.getElementById('btn-tg-login');
    if (tgLoginBtn) tgLoginBtn.addEventListener('click', signInWithTelegramMiniApp);

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        switchTab(btn.dataset.target);
      });
    });
    document.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        haptic();
        loadPlaylist(chip.dataset.playlist);
      });
    });
    const search = document.getElementById('channel-search');
    if (search) search.addEventListener('input', renderChannels);

    const refresh = document.getElementById('btn-refresh-channels');
    if (refresh) refresh.addEventListener('click', () => loadPlaylist(activePlaylist));

    const pingBtn = document.getElementById('btn-ping-servers');
    if (pingBtn) pingBtn.addEventListener('click', () => {
      haptic();
      pingServers();
    });

    const fsBtn = document.getElementById('btn-fullscreen');
    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        const video = document.getElementById('video-player');
        if (video && video.requestFullscreen) video.requestFullscreen().catch(() => {});
        else if (video && video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      });
    }

    const params = new URLSearchParams(window.location.search);
    const initialTab = params.get('tab') || 'tv';
    switchTab(initialTab);
    loadPlaylist('main');
  });
})();
