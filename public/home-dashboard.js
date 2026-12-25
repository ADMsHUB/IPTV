/* ==========================================================================
   ADMxTV Reference Home Dashboard Engine (Zero Mock Data)
   Reads real live telemetry from ../data/status.json, ../data/stream-status.json,
   and live loaded channels in /WEB/ and /TG/.
   Optimized with 60s sessionStorage cache, signature diffing & interactive charts.
   ========================================================================== */
(() => {
  'use strict';

  const CARD_PALETTES = ['#1d4ed8', '#6d28d9', '#0e7490', '#be123c', '#047857', '#4338ca'];
  const CACHE_KEY = 'admxtv_hd_telemetry_v2';
  const CACHE_TTL_MS = 60 * 1000;
  let instanceCounter = 0;

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    const v = Number(n || 0);
    if (!Number.isFinite(v)) return '0';
    if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
    if (v >= 10000) return `${(v / 1000).toFixed(1)}K`;
    return Math.round(v).toLocaleString();
  }

  function fmtRelTime(iso) {
    if (!iso) return 'Just synced';
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return 'Live feed';
    const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (sec < 60) return 'Updated just now';
    const min = Math.round(sec / 60);
    if (min < 60) return `Updated ${min}m ago`;
    const hr = Math.round(min / 60);
    if (hr < 48) return `Updated ${hr}h ago`;
    return `Updated ${Math.round(hr / 24)}d ago`;
  }

  function colorFor(name) {
    let sum = 0;
    const s = String(name || 'TV');
    for (let i = 0; i < s.length; i++) sum += s.charCodeAt(i);
    return CARD_PALETTES[sum % CARD_PALETTES.length];
  }

  function initialsOf(name) {
    return String(name || 'TV')
      .replace(/[^A-Za-z0-9\u0980-\u09FF ]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || 'TV';
  }

  function safeUrl(raw) {
    try {
      const u = new URL(String(raw || '').trim());
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
    } catch (_) {
      return '';
    }
  }

  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.savedAt || (Date.now() - parsed.savedAt) > CACHE_TTL_MS) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeCache(statusData, streamData) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({
        savedAt: Date.now(),
        statusData: statusData || null,
        streamData: streamData || null,
      }));
    } catch (_) {}
  }

  function buildLineSvg(seriesList, labels, { height = 196, showArea = false, uid = 'g' } = {}) {
    const W = 560;
    const H = height;
    const padL = 38;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allVals = seriesList.flatMap((s) => s.values).filter((v) => Number.isFinite(v));
    const maxVal = Math.max(1, ...allVals);
    const minVal = 0;
    const count = Math.max(2, ...seriesList.map((s) => s.values.length));

    const xAt = (i) => padL + (count <= 1 ? 0 : (i / (count - 1)) * plotW);
    const yAt = (v) => padT + plotH - ((Math.max(minVal, Math.min(maxVal, v)) - minVal) / (maxVal - minVal)) * plotH;

    let gridSvg = '';
    for (let g = 0; g <= 4; g++) {
      const val = (maxVal / 4) * g;
      const y = yAt(val).toFixed(1);
      gridSvg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.12)" stroke-width="1"/>`;
      gridSvg += `<text x="${padL - 7}" y="${Number(y) + 3}" text-anchor="end" fill="#64748b" font-size="9.5">${fmtNum(val)}</text>`;
    }

    let xLabelsSvg = '';
    const step = Math.max(1, Math.floor((labels.length - 1) / 5));
    for (let i = 0; i < labels.length; i += step) {
      if (labels[i]) {
        xLabelsSvg += `<text x="${xAt(i).toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="#64748b" font-size="9.5">${esc(labels[i])}</text>`;
      }
    }

    let defs = '';
    let pathsSvg = '';
    seriesList.forEach((s, idx) => {
      const vals = s.values;
      if (!vals || vals.length < 2) return;
      const pts = vals.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const cx = ((pts[i - 1].x + pts[i].x) / 2).toFixed(1);
        d += ` C ${cx} ${pts[i - 1].y.toFixed(1)}, ${cx} ${pts[i].y.toFixed(1)}, ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
      }
      if (showArea || idx === 0) {
        const gid = `hdG_${uid}_${idx}`;
        const op = idx === 0 ? '0.32' : '0.16';
        defs += `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${s.color}" stop-opacity="${op}"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`;
        const areaD = `${d} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
        pathsSvg += `<path d="${areaD}" fill="url(#${gid})"/>`;
      }
      pathsSvg += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linecap="round"/>`;
      const peakIdx = vals.reduce((bi, v, i, arr) => (v >= arr[bi] ? i : bi), 0);
      pathsSvg += `<circle cx="${pts[peakIdx].x.toFixed(1)}" cy="${pts[peakIdx].y.toFixed(1)}" r="3.8" fill="${s.color}" stroke="#0d1528" stroke-width="1.6"/>`;
    });

    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs>${defs}</defs>${gridSvg}${pathsSvg}${xLabelsSvg}</svg>`;
  }

  function buildDonutSvg(segments) {
    const R = 40;
    const C = 2 * Math.PI * R;
    const total = Math.max(1, segments.reduce((s, x) => s + Math.max(0, x.value), 0));
    let offset = 0;
    let rings = `<circle cx="54" cy="54" r="${R}" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="14"/>`;
    segments.forEach((seg) => {
      const frac = Math.max(0, seg.value) / total;
      const dash = frac * C;
      if (dash > 0.4) {
        rings += `<circle cx="54" cy="54" r="${R}" fill="none" stroke="${seg.color}" stroke-width="14" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 54 54)"/>`;
      }
      offset += dash;
    });
    return `<svg class="hd-donut-svg" viewBox="0 0 108 108">${rings}</svg>`;
  }

  function buildEdgeMapSvg(endpoints) {
    const dots = [];
    const rows = [
      '0000111000000000111111000000',
      '0001111100000111111111110000',
      '0011111110000111111111111000',
      '0001111000000111111111110000',
      '0000110000000011111111000000',
      '0000111000000011110110000000',
      '0000011100000001100000110000',
      '0000011000000001000001111000',
      '0000010000000000000000110000',
    ];
    rows.forEach((r, ry) => {
      for (let rx = 0; rx < r.length; rx++) {
        if (r[rx] === '1') {
          const cx = 10 + rx * 9;
          const cy = 14 + ry * 11;
          const hot = ((ry === 3 || ry === 4) && rx >= 18 && rx <= 22) || (ry === 2 && rx >= 4 && rx <= 7);
          const mid = ((ry === 2 || ry === 3) && rx >= 13 && rx <= 17) || (ry === 5 && rx >= 19 && rx <= 21);
          const col = hot ? '#a78bfa' : (mid ? '#7c3aed' : 'rgba(139,92,246,0.34)');
          dots.push(`<circle cx="${cx}" cy="${cy}" r="${hot ? 3.1 : 2.4}" fill="${col}"/>`);
        }
      }
    });
    const activeNodes = Array.isArray(endpoints) ? endpoints.filter((e) => e && e.status === 'up').length : 0;
    const pulse = activeNodes > 0
      ? `<circle class="hd-map-pulse" cx="190" cy="48" r="7" fill="none" stroke="#22d3ee" stroke-width="1.6"/>
         <circle cx="190" cy="48" r="4.5" fill="#22d3ee"/>`
      : '';
    return `<svg viewBox="0 0 264 118" aria-label="Regional edge pulse map">${dots.join('')}${pulse}</svg>`;
  }

  function bindChartTooltip(box, seriesList, labels, unit = '') {
    if (!box || !labels || labels.length < 2) return;
    let tip = box.querySelector('.hd-chart-tip');
    let cross = box.querySelector('.hd-chart-cross');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'hd-chart-tip';
      tip.hidden = true;
      box.appendChild(tip);
    }
    if (!cross) {
      cross = document.createElement('div');
      cross.className = 'hd-chart-cross';
      cross.hidden = true;
      box.appendChild(cross);
    }

    const hide = () => {
      tip.hidden = true;
      cross.hidden = true;
    };

    const showAt = (clientX) => {
      const rect = box.getBoundingClientRect();
      if (!rect.width) return;
      const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const idx = Math.min(labels.length - 1, Math.max(0, Math.round(frac * (labels.length - 1))));
      const xPx = Math.max(30, Math.min(rect.width - 14, frac * rect.width));
      cross.style.left = `${xPx}px`;
      cross.hidden = false;

      const lines = seriesList.map((s) => {
        const val = Number(s.values[idx] || 0);
        return `<div><span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${s.color};margin-right:5px"></span>${esc(s.label)}: <strong>${fmtNum(val)}${esc(unit)}</strong></div>`;
      }).join('');
      tip.innerHTML = `<div style="color:#94a3b8;font-weight:700;margin-bottom:2px">${esc(labels[idx] || `Point ${idx + 1}`)}</div>${lines}`;
      tip.hidden = false;
      const preferLeft = frac > 0.56;
      tip.style.left = preferLeft ? '10px' : `${Math.min(rect.width - 165, Math.max(10, xPx + 10))}px`;
    };

    box.onpointermove = (ev) => showAt(ev.clientX);
    box.onpointerleave = hide;
    box.onpointercancel = hide;
  }

  function createHomeDashboard(opts = {}) {
    const root = typeof opts.container === 'string' ? document.getElementById(opts.container) : opts.container;
    if (!root) return null;

    const instId = `hd${++instanceCounter}`;
    const isCompact = Boolean(opts.compact);
    const hideLivePulseCard = Boolean(opts.hideLivePulseCard);
    const dataPrefix = opts.dataPrefix || '../data/';
    const onPlayChannel = typeof opts.onPlayChannel === 'function' ? opts.onPlayChannel : () => {};
    const onOpenLive = typeof opts.onOpenLive === 'function' ? opts.onOpenLive : () => {};
    const onSelectCategory = typeof opts.onSelectCategory === 'function' ? opts.onSelectCategory : null;
    const getChannels = typeof opts.getChannels === 'function' ? opts.getChannels : () => ({ all: [], movies: [], favorites: [], recent: [] });

    const cached = readCache();
    let statusData = cached && cached.statusData ? cached.statusData : null;
    let streamData = cached && cached.streamData ? cached.streamData : null;
    let chartMode = 'hourly';
    let topFilter = 'all';
    let lastSig = '';
    let loading = false;

    const quickCats = [
      { key: 'live', label: 'Live TV', accent: true },
      { key: 'Sports', label: 'Sports' },
      { key: 'Bangla', label: 'Bangla' },
      { key: 'News', label: 'News' },
      { key: 'Kids', label: 'Kids' },
      { key: 'movies', label: 'Movies' },
    ];

    root.classList.add('hd-root');
    root.classList.toggle('hd-compact', isCompact);
    root.innerHTML = `
      <div class="hd-topbar">
        <div class="hd-status-group">
          <span class="hd-sys-pill" data-hd-sys-pill><span class="hd-sys-dot"></span><span data-hd-sys-text>Syncing edge…</span></span>
          <span class="hd-sync-meta" data-hd-sync-meta>Live telemetry</span>
          <button type="button" class="hd-refresh-btn" data-hd-refresh aria-label="Refresh home telemetry">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"/></svg>
            <span>Refresh</span>
          </button>
        </div>
        <div class="hd-quick-chips" role="navigation" aria-label="Quick categories">
          ${quickCats.map((c) => `<button type="button" class="hd-chip ${c.accent ? 'accent' : ''}" data-hd-cat="${esc(c.key)}">${esc(c.label)}</button>`).join('')}
        </div>
      </div>

      <section class="hd-card hd-resume-shelf" data-hd-resume-shelf hidden aria-label="Continue watching and favorites">
        <div class="hd-card-head" style="margin-bottom:0">
          <h3 class="hd-card-title">Continue &amp; Saved <small>(Quick Resume)</small></h3>
          <button type="button" class="hd-view-all-btn" data-hd-open-favs>Open Live</button>
        </div>
        <div class="hd-resume-track" data-hd-resume-track></div>
      </section>

      <div class="hd-layout">
        <div class="hd-main-col">
          <div class="hd-kpi-grid" data-hd-kpis></div>

          <div class="hd-row-split">
            <div class="hd-card">
              <div class="hd-card-head">
                <h3 class="hd-card-title">Activity Over Time</h3>
                <select class="hd-select" data-hd-chart-mode aria-label="Select chart timeframe">
                  <option value="hourly">Last 48 Hours</option>
                  <option value="recent">Last Hour (5m)</option>
                  <option value="latency">Edge Latency (ms)</option>
                </select>
              </div>
              <div class="hd-legend" data-hd-chart-legend></div>
              <div class="hd-chart-box" data-hd-chart-box></div>
            </div>

            <div class="hd-card">
              <div class="hd-card-head">
                <h3 class="hd-card-title">Top Content <small>(Live Now)</small></h3>
                <select class="hd-select" data-hd-top-filter aria-label="Filter top content">
                  <option value="all">All</option>
                  <option value="sports">Sports</option>
                  <option value="bangla">Bangla</option>
                  <option value="news">News</option>
                  <option value="movies">Movies</option>
                </select>
              </div>
              <div class="hd-top-list" data-hd-top-list></div>
            </div>
          </div>

          <div class="hd-row-thirds">
            <div class="hd-card">
              <div class="hd-card-head"><h3 class="hd-card-title">Platform Share</h3></div>
              <div class="hd-donut-wrap" data-hd-device-donut></div>
            </div>

            <div class="hd-card">
              <div class="hd-card-head"><h3 class="hd-card-title">Edge Uptime Trend</h3></div>
              <div class="hd-chart-box compact" data-hd-uptime-box></div>
            </div>

            <div class="hd-card">
              <div class="hd-card-head"><h3 class="hd-card-title">Content Category Share</h3></div>
              <div class="hd-donut-wrap" data-hd-cat-donut></div>
            </div>
          </div>

          <div class="hd-card">
            <div class="hd-card-head">
              <h3 class="hd-card-title">Trending Now</h3>
              <div class="hd-head-actions">
                <button type="button" class="hd-scroll-btn" data-hd-scroll="-1" aria-label="Scroll trending left">‹</button>
                <button type="button" class="hd-scroll-btn" data-hd-scroll="1" aria-label="Scroll trending right">›</button>
                <button type="button" class="hd-view-all-btn" data-hd-view-all>View All</button>
              </div>
            </div>
            <div class="hd-carousel-shell">
              <div class="hd-trending-track" data-hd-trending></div>
            </div>
          </div>
        </div>

        <aside class="hd-side-col">
          ${hideLivePulseCard ? '' : `<div class="hd-live-pulse-card">
            <span class="hd-pulse-badge"><span class="hd-pulse-dot"></span> LIVE STREAM HUB</span>
            <h3 class="hd-pulse-title" data-hd-pulse-title>ADMxTV Live Ready</h3>
            <p class="hd-pulse-desc" data-hd-pulse-desc>Syncing live channels, sports feeds &amp; stream health telemetry.</p>
            <button type="button" class="hd-pulse-cta" data-hd-open-live>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>
              <span>Open Live Player</span>
            </button>
          </div>`}

          <div class="hd-card">
            <div class="hd-card-head"><h3 class="hd-card-title">Engagement &amp; Edge Map</h3></div>
            <div class="hd-map-wrap">
              <div data-hd-map style="flex:1;min-width:0"></div>
              <div class="hd-map-scale">
                <span>High</span>
                <span class="hd-map-bar"></span>
                <span>Low</span>
              </div>
            </div>
            <div class="hd-map-foot" data-hd-map-foot><span>Checking edge nodes…</span></div>
            <div class="hd-health-meter" data-hd-health-meter></div>
          </div>

          <div class="hd-card">
            <div class="hd-insights-split">
              <div>
                <div class="hd-mini-head">Platform Insights</div>
                <div data-hd-insights></div>
              </div>
              <div>
                <div class="hd-mini-head">Top Genres</div>
                <div data-hd-genres></div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    `;

    root.querySelector('[data-hd-chart-mode]')?.addEventListener('change', (e) => {
      chartMode = e.target.value;
      renderCharts();
    });
    root.querySelector('[data-hd-top-filter]')?.addEventListener('change', (e) => {
      topFilter = e.target.value;
      renderTopList();
    });
    root.querySelector('[data-hd-view-all]')?.addEventListener('click', onOpenLive);
    root.querySelector('[data-hd-open-live]')?.addEventListener('click', onOpenLive);
    root.querySelector('[data-hd-open-favs]')?.addEventListener('click', onOpenLive);
    root.querySelector('[data-hd-refresh]')?.addEventListener('click', () => loadTelemetry({ force: true }));

    root.querySelectorAll('[data-hd-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-hd-cat') || 'live';
        if (onSelectCategory) onSelectCategory(key);
        else onOpenLive();
      });
    });

    root.querySelectorAll('[data-hd-scroll]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const track = root.querySelector('[data-hd-trending]');
        if (!track) return;
        const dir = Number(btn.getAttribute('data-hd-scroll') || 1);
        track.scrollBy({ left: dir * 390, behavior: 'smooth' });
      });
    });

    function getStreamInfo(url) {
      if (!streamData || !streamData.channels || !url) return null;
      return streamData.channels[url] || null;
    }

    function computeSig() {
      const cat = getChannels();
      const sTime = statusData && statusData.generatedAt ? statusData.generatedAt : '';
      const stTime = streamData && streamData.generatedAt ? streamData.generatedAt : '';
      const fLen = (cat.favorites || []).length;
      const rLen = (cat.recent || []).length;
      const rFirst = rLen > 0 && cat.recent[0] ? String(cat.recent[0].url || cat.recent[0].name || '') : '';
      return [
        sTime,
        stTime,
        (cat.all || []).length,
        (cat.movies || []).length,
        fLen,
        rLen,
        rFirst,
        chartMode,
        topFilter,
      ].join('|');
    }

    function renderTopbar() {
      const pill = root.querySelector('[data-hd-sys-pill]');
      const text = root.querySelector('[data-hd-sys-text]');
      const meta = root.querySelector('[data-hd-sync-meta]');
      const overall = statusData && statusData.overallStatus ? String(statusData.overallStatus).toLowerCase() : '';
      const eps = Array.isArray(statusData && statusData.endpoints) ? statusData.endpoints : [];
      const upCnt = eps.filter((e) => e && e.status === 'up').length;

      if (pill && text) {
        const isOk = !overall || overall === 'operational' || upCnt === eps.length;
        pill.classList.toggle('warn', !isOk && eps.length > 0);
        text.textContent = eps.length > 0
          ? (isOk ? `All Systems Operational (${upCnt}/${eps.length})` : `Degraded (${upCnt}/${eps.length})`)
          : 'Live Edge Ready';
      }
      if (meta) {
        meta.textContent = fmtRelTime((statusData && statusData.generatedAt) || (streamData && streamData.generatedAt));
      }
    }

    function renderResumeShelf() {
      const shelf = root.querySelector('[data-hd-resume-shelf]');
      const track = root.querySelector('[data-hd-resume-track]');
      if (!shelf || !track) return;

      const cat = getChannels();
      const seen = new Set();
      const items = [];
      (cat.recent || []).slice(0, 6).forEach((ch) => {
        if (ch && ch.url && !seen.has(ch.url)) {
          seen.add(ch.url);
          items.push({ ch, kind: 'resume' });
        }
      });
      (cat.favorites || []).slice(0, 6).forEach((ch) => {
        if (ch && ch.url && !seen.has(ch.url)) {
          seen.add(ch.url);
          items.push({ ch, kind: 'fav' });
        }
      });

      if (items.length === 0) {
        shelf.hidden = true;
        return;
      }

      shelf.hidden = false;
      track.innerHTML = '';
      items.slice(0, 10).forEach(({ ch, kind }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hd-resume-card';
        const logo = safeUrl(ch.logo);
        btn.innerHTML = `
          <div class="hd-resume-logo" style="background:linear-gradient(135deg,${colorFor(ch.name)},#0a1024)">
            ${logo ? `<img src="${esc(logo)}" alt="${esc(ch.name)}" loading="lazy" decoding="async" onerror="this.remove()">` : `<span>${esc(initialsOf(ch.name))}</span>`}
          </div>
          <div class="hd-resume-meta">
            <div class="hd-resume-name">${esc(ch.name || 'Live Channel')}</div>
            <span class="hd-resume-tag ${kind === 'fav' ? 'fav' : ''}">${kind === 'fav' ? '★ SAVED' : '▶ RESUME'}</span>
          </div>
        `;
        btn.addEventListener('click', () => onPlayChannel(ch));
        track.appendChild(btn);
      });
    }

    function renderKpis() {
      const box = root.querySelector('[data-hd-kpis]');
      if (!box) return;
      const catalog = getChannels();
      const traffic = (statusData && statusData.analytics && statusData.analytics.traffic) || {};
      const gh = (statusData && statusData.github) || {};
      const sum = (streamData && streamData.summary) || {};
      const liveChCount = Number(sum.live || 0);
      const totalChCount = Number(sum.total || catalog.all.length || 0);
      const livePct = totalChCount > 0 ? Math.round((liveChCount / totalChCount) * 100) : 0;
      const uptime = statusData && typeof statusData.uptimePercent === 'number' ? `${statusData.uptimePercent.toFixed(2)}%` : '—';
      const eps = Array.isArray(statusData && statusData.endpoints) ? statusData.endpoints : [];
      const upEps = eps.filter((e) => e && e.status === 'up').length;

      const cards = [
        {
          cls: 'indigo',
          icon: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>',
          label: 'Stream Plays',
          val: fmtNum(traffic.streamPlays || 0),
          delta: `↑ ${fmtNum(traffic.engagedSessions || 0)}`,
          deltaCls: '',
          sub: 'engaged sessions',
        },
        {
          cls: 'blue',
          icon: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>',
          label: 'Live Channels',
          val: fmtNum(catalog.all.length || totalChCount),
          delta: livePct > 0 ? `${livePct}% UP` : 'READY',
          deltaCls: 'cyan',
          sub: liveChCount > 0 ? `${liveChCount} verified live` : 'Multi-source catalog',
        },
        {
          cls: 'violet',
          icon: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M3 12h4l3-7 4 14 3-7h4"/></svg>',
          label: 'Edge Uptime',
          val: uptime,
          delta: `${fmtNum(traffic.uniqueSessions || 0)} sess`,
          deltaCls: '',
          sub: `${upEps}/${eps.length} endpoints up`,
        },
        {
          cls: 'amber',
          icon: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm0 2h14v2H5v-2z"/></svg>',
          label: 'Page Views',
          val: fmtNum(traffic.pageViews || 0),
          delta: `${fmtNum(catalog.movies.length || 0)} VOD`,
          deltaCls: 'warn',
          sub: `${fmtNum(traffic.totalEvents || 0)} total events`,
        },
        {
          cls: 'cyan',
          icon: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>',
          label: 'Sign-Ins & Apps',
          val: fmtNum(traffic.signIns || 0),
          delta: `${fmtNum(gh.totalReleaseDownloads || 0)} DL`,
          deltaCls: '',
          sub: gh.latestTag ? `Latest ${gh.latestTag}` : 'Sync ready',
        },
      ];

      box.innerHTML = cards.map((c) => `
        <div class="hd-kpi-card ${c.cls}">
          <div class="hd-kpi-ico ${c.cls}" aria-hidden="true">${c.icon}</div>
          <div class="hd-kpi-body">
            <div class="hd-kpi-label">${esc(c.label)}</div>
            <div class="hd-kpi-val-row">
              <span class="hd-kpi-val">${esc(c.val)}</span>
              <span class="hd-kpi-delta ${c.deltaCls}">${esc(c.delta)}</span>
            </div>
            <div class="hd-kpi-sub">${esc(c.sub)}</div>
          </div>
        </div>
      `).join('');

      const pTitle = root.querySelector('[data-hd-pulse-title]');
      const pDesc = root.querySelector('[data-hd-pulse-desc]');
      if (pTitle) pTitle.textContent = catalog.all.length > 0 ? `${catalog.all.length} Live Channels Ready` : 'ADMxTV Live Hub';
      if (pDesc) {
        const up = liveChCount > 0 ? `${liveChCount} verified live` : 'Multi-source HLS ready';
        const mov = catalog.movies.length > 0 ? ` · ${catalog.movies.length} movies` : '';
        pDesc.textContent = `${up}${mov}. Tap Open Live Player or jump straight into a category above.`;
      }
    }

    function renderCharts() {
      const box = root.querySelector('[data-hd-chart-box]');
      const legend = root.querySelector('[data-hd-chart-legend]');
      const upBox = root.querySelector('[data-hd-uptime-box]');
      if (!box || !legend) return;

      const analytics = (statusData && statusData.analytics) || {};
      const history = Array.isArray(statusData && statusData.history) ? statusData.history : [];

      let series = [];
      let labels = [];
      let peakTxt = '';
      let unit = '';
      let emptyNote = '';

      if (chartMode === 'latency' && history.length >= 2) {
        const slice = history.slice(-24);
        const vals = slice.map((h) => Number(h.avgLatencyMs || 0));
        labels = slice.map((h) => {
          const d = new Date(h.timestamp);
          return Number.isNaN(d.getTime()) ? '' : `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
        });
        series = [{ label: 'Avg Latency', color: '#38bdf8', values: vals }];
        peakTxt = `${Math.max(...vals)} ms peak`;
        unit = ' ms';
      } else if (chartMode === 'recent' && Array.isArray(analytics.recentBuckets) && analytics.recentBuckets.length >= 2) {
        const b = analytics.recentBuckets;
        labels = b.map((x) => {
          const d = new Date(x.bucketIso);
          return Number.isNaN(d.getTime()) ? '' : `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
        });
        const s1 = b.map((x) => Number(x.totalEvents || 0));
        const s2 = b.map((x) => Number(x.streamPlays || 0));
        const s3 = b.map((x) => Number(x.pageViews || 0));
        const peak = Math.max(0, ...s1);
        series = [
          { label: 'Events', color: '#3b82f6', values: s1 },
          { label: 'Plays', color: '#8b5cf6', values: s2 },
          { label: 'Views', color: '#22d3ee', values: s3 },
        ];
        peakTxt = `${fmtNum(peak)} peak`;
        if (peak === 0 && history.length >= 2) {
          emptyNote = 'No events in the last hour — switch to Last 48 Hours or Edge Latency.';
        }
      } else {
        const b = Array.isArray(analytics.hourlyBuckets) ? analytics.hourlyBuckets.slice(-24) : [];
        labels = b.length >= 2 ? b.map((x) => {
          const d = new Date(x.hourIso);
          return Number.isNaN(d.getTime()) ? '' : `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}h`;
        }) : ['Start', 'Now'];
        const s1 = b.length >= 2 ? b.map((x) => Number(x.totalEvents || 0)) : [0, 0];
        const s2 = b.length >= 2 ? b.map((x) => Number(x.streamPlays || 0)) : [0, 0];
        const s3 = b.length >= 2 ? b.map((x) => Number(x.pageViews || 0)) : [0, 0];
        const peak = Math.max(0, ...s1);
        series = [
          { label: 'Events', color: '#3b82f6', values: s1 },
          { label: 'Plays', color: '#8b5cf6', values: s2 },
          { label: 'Views', color: '#22d3ee', values: s3 },
        ];
        peakTxt = `${fmtNum(peak)} peak`;
      }

      legend.innerHTML = series.map((s) => `<span class="hd-legend-item"><span class="hd-legend-line" style="background:${s.color}"></span>${esc(s.label)}</span>`).join('');
      box.innerHTML = `${buildLineSvg(series, labels, { height: 196, uid: `${instId}_main` })}<div class="hd-peak-pill">${esc(peakTxt)}</div>${emptyNote ? `<div class="hd-chart-empty">${esc(emptyNote)}</div>` : ''}`;
      bindChartTooltip(box, series, labels, unit);

      if (upBox) {
        const slice = history.length >= 2 ? history.slice(-18) : [{ upCount: 1, totalCount: 1 }, { upCount: 1, totalCount: 1 }];
        const upVals = slice.map((h) => {
          const tot = Math.max(1, Number(h.totalCount || 1));
          return Math.round((Number(h.upCount || 0) / tot) * 100);
        });
        const upLabels = slice.map((h, idx) => {
          if (h && h.timestamp) {
            const d = new Date(h.timestamp);
            if (!Number.isNaN(d.getTime())) return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
          }
          return idx === 0 ? 'Start' : idx === slice.length - 1 ? 'Now' : '';
        });
        const axisLabels = upLabels.map((lbl, idx) => (idx === 0 || idx === upLabels.length - 1 || idx === Math.floor(upLabels.length / 2) ? lbl : ''));
        const latest = upVals[upVals.length - 1] || 0;
        const upSeries = [{ label: 'Uptime', color: '#8b5cf6', values: upVals }];
        upBox.innerHTML = `${buildLineSvg(upSeries, axisLabels, { height: 136, showArea: true, uid: `${instId}_up` })}<div class="hd-peak-pill violet">${latest}%</div>`;
        bindChartTooltip(upBox, upSeries, upLabels, '%');
      }
    }

    function renderDonutsAndRail() {
      const devBox = root.querySelector('[data-hd-device-donut]');
      const catBox = root.querySelector('[data-hd-cat-donut]');
      const mapBox = root.querySelector('[data-hd-map]');
      const mapFoot = root.querySelector('[data-hd-map-foot]');
      const healthMeter = root.querySelector('[data-hd-health-meter]');
      const insBox = root.querySelector('[data-hd-insights]');
      const genBox = root.querySelector('[data-hd-genres]');

      const p = (statusData && statusData.github && statusData.github.perPlatformDownloads) || {};
      const devSegs = [
        { label: 'Android', value: Number(p.android || 0), color: '#3b82f6' },
        { label: 'Windows', value: Number(p.windows || 0), color: '#8b5cf6' },
        { label: 'Linux', value: Number(p.linux || 0), color: '#22d3ee' },
        { label: 'Web/Other', value: Number(p.web || 0) + Number(p.macos || 0) + Number(p.ios || 0), color: '#f59e0b' },
      ];
      const devRawSum = devSegs.reduce((s, x) => s + x.value, 0);
      const devTot = Math.max(1, devRawSum);
      if (devBox) {
        devBox.innerHTML = `
          <div class="hd-donut-stage">
            ${buildDonutSvg(devSegs)}
            <div class="hd-donut-center"><strong>${fmtNum(devRawSum)}</strong><small>Downloads</small></div>
          </div>
          <div class="hd-donut-legend">
            ${devSegs.map((s) => `<div class="hd-dl-row"><span class="hd-dl-left"><span class="hd-dl-dot" style="background:${s.color}"></span>${esc(s.label)}</span><span class="hd-dl-pct">${((s.value / devTot) * 100).toFixed(1)}%</span></div>`).join('')}
          </div>`;
      }

      const catalog = getChannels();
      const all = catalog.all || [];
      const movies = catalog.movies || [];
      let sportsC = 0;
      let newsC = 0;
      let entC = 0;
      all.forEach((c) => {
        const g = String(c.group || '').toLowerCase();
        if (g.includes('sport')) sportsC += 1;
        else if (g.includes('news')) newsC += 1;
        else entC += 1;
      });
      const catSegs = [
        { label: 'Sports', value: sportsC, color: '#3b82f6' },
        { label: 'Movies', value: movies.length, color: '#8b5cf6' },
        { label: 'Live / Ent', value: entC, color: '#22d3ee' },
        { label: 'News', value: newsC, color: '#f59e0b' },
      ];
      const catRawSum = catSegs.reduce((s, x) => s + x.value, 0);
      const catTot = Math.max(1, catRawSum);
      if (catBox) {
        catBox.innerHTML = `
          <div class="hd-donut-stage">
            ${buildDonutSvg(catSegs)}
            <div class="hd-donut-center"><strong>${fmtNum(catRawSum)}</strong><small>Titles</small></div>
          </div>
          <div class="hd-donut-legend">
            ${catSegs.map((s) => `<div class="hd-dl-row"><span class="hd-dl-left"><span class="hd-dl-dot" style="background:${s.color}"></span>${esc(s.label)}</span><span class="hd-dl-pct">${((s.value / catTot) * 100).toFixed(1)}%</span></div>`).join('')}
          </div>`;
      }

      const endpoints = Array.isArray(statusData && statusData.endpoints) ? statusData.endpoints : [];
      const upEps = endpoints.filter((e) => e && e.status === 'up').length;
      const avgLat = endpoints.length > 0
        ? Math.round(endpoints.reduce((s, e) => s + Number(e.latencyMs || 0), 0) / endpoints.length)
        : 0;

      if (mapBox) {
        mapBox.innerHTML = buildEdgeMapSvg(endpoints);
      }
      if (mapFoot) {
        mapFoot.innerHTML = `<span>${upEps}/${endpoints.length} Edge Nodes UP</span><strong>${avgLat ? `${avgLat} ms avg` : 'Live'}</strong>`;
      }

      const sum = (streamData && streamData.summary) || {};
      if (healthMeter) {
        const sLive = Number(sum.live || 0);
        const sMaint = Number(sum.maintenance || 0);
        const sOff = Number(sum.offline || 0);
        const sTot = Math.max(1, sLive + sMaint + sOff);
        if (sLive + sMaint + sOff > 0) {
          healthMeter.innerHTML = `
            <div class="hd-health-bar" role="img" aria-label="${sLive} live, ${sMaint} maintenance, ${sOff} offline">
              <span class="hd-health-seg live" style="width:${((sLive / sTot) * 100).toFixed(1)}%"></span>
              <span class="hd-health-seg maint" style="width:${((sMaint / sTot) * 100).toFixed(1)}%"></span>
              <span class="hd-health-seg off" style="width:${((sOff / sTot) * 100).toFixed(1)}%"></span>
            </div>
            <div class="hd-health-legend">
              <span><i style="background:#10b981"></i>${sLive} Live</span>
              <span><i style="background:#f59e0b"></i>${sMaint} Maint</span>
              <span><i style="background:#64748b"></i>${sOff} Off</span>
            </div>`;
        } else {
          healthMeter.innerHTML = '';
        }
      }

      const traffic = (statusData && statusData.analytics && statusData.analytics.traffic) || {};
      const engRate = traffic.uniqueSessions > 0
        ? `${Math.round((Number(traffic.engagedSessions || 0) / Number(traffic.uniqueSessions)) * 100)}%`
        : '—';
      if (insBox) {
        insBox.innerHTML = `
          <div class="hd-insight-item"><span class="hd-insight-ico">●</span><div><div class="hd-insight-lbl">Live Health</div><div class="hd-insight-val">${sum.live || 0}/${sum.total || all.length}</div></div></div>
          <div class="hd-insight-item"><span class="hd-insight-ico">⚡</span><div><div class="hd-insight-lbl">Avg Latency</div><div class="hd-insight-val">${avgLat ? `${avgLat} ms` : '—'}</div></div></div>
          <div class="hd-insight-item"><span class="hd-insight-ico">◈</span><div><div class="hd-insight-lbl">Engaged Rate</div><div class="hd-insight-val">${esc(engRate)}</div></div></div>
          <div class="hd-insight-item"><span class="hd-insight-ico">★</span><div><div class="hd-insight-lbl">Saved Favs</div><div class="hd-insight-val">${(catalog.favorites || []).length}</div></div></div>
        `;
      }

      if (genBox) {
        const gCounts = new Map();
        all.forEach((c) => {
          const g = String(c.group || 'General').trim() || 'General';
          gCounts.set(g, (gCounts.get(g) || 0) + 1);
        });
        const topG = Array.from(gCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
        const totG = Math.max(1, all.length);
        genBox.innerHTML = topG.length > 0
          ? topG.map(([name, cnt]) => {
            const pct = Math.max(4, Math.round((cnt / totG) * 100));
            return `<div class="hd-genre-row"><div class="hd-genre-head"><span>${esc(name.slice(0, 14))}</span><strong>${pct}%</strong></div><div class="hd-genre-track"><div class="hd-genre-fill" style="width:${pct}%"></div></div></div>`;
          }).join('')
          : `<div class="hd-skel" style="margin-bottom:8px"></div><div class="hd-skel" style="width:76%;margin-bottom:8px"></div><div class="hd-skel" style="width:58%"></div>`;
      }
    }

    function filterPool(pool, mode) {
      if (mode === 'all') return pool;
      return pool.filter((c) => {
        const g = String(c.group || '').toLowerCase();
        const n = String(c.name || '').toLowerCase();
        if (mode === 'bangla') return g.includes('bangla') || g.includes('bd') || n.includes('bangla') || n.includes('somoy') || n.includes('jamuna');
        return g.includes(mode) || n.includes(mode);
      });
    }

    function renderTopList() {
      const list = root.querySelector('[data-hd-top-list]');
      if (!list) return;
      const catalog = getChannels();
      const source = topFilter === 'movies' ? (catalog.movies || []) : filterPool(catalog.all || [], topFilter);

      const ranked = [...source]
        .map((ch) => ({ ch, st: getStreamInfo(ch.url) }))
        .sort((a, b) => {
          const al = a.st && a.st.status === 'live' ? 0 : 1;
          const bl = b.st && b.st.status === 'live' ? 0 : 1;
          if (al !== bl) return al - bl;
          const alt = a.st && a.st.latencyMs ? Number(a.st.latencyMs) : 9999;
          const blt = b.st && b.st.latencyMs ? Number(b.st.latencyMs) : 9999;
          return alt - blt;
        })
        .slice(0, 5);

      if (ranked.length === 0) {
        list.innerHTML = `<div class="hd-insight-lbl" style="padding:18px 4px;text-align:center">Syncing live channels…</div>`;
        return;
      }

      list.innerHTML = '';
      ranked.forEach(({ ch, st }, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hd-top-item';
        const logo = safeUrl(ch.logo);
        const isLive = st && st.status === 'live';
        const rightTxt = isLive ? `LIVE${st.latencyMs ? ` · ${st.latencyMs}ms` : ''}` : '▶ PLAY';
        const rankCls = idx === 0 ? 'r1' : (idx === 1 ? 'r2' : (idx === 2 ? 'r3' : ''));
        btn.innerHTML = `
          <span class="hd-top-rank ${rankCls}">${idx + 1}</span>
          <div class="hd-top-thumb" style="background:linear-gradient(135deg,${colorFor(ch.name)},#0a1024)">
            ${logo ? `<img src="${esc(logo)}" alt="${esc(ch.name)}" loading="lazy" decoding="async" onerror="this.remove()">` : `<span>${esc(initialsOf(ch.name))}</span>`}
          </div>
          <div class="hd-top-meta">
            <div class="hd-top-name">${esc(ch.name)}</div>
            <div class="hd-top-sub">${esc(ch.group || (topFilter === 'movies' ? 'Movie' : 'Live TV'))}</div>
          </div>
          <span class="hd-top-metric ${isLive ? 'live' : ''}">${esc(rightTxt)}</span>
        `;
        btn.addEventListener('click', () => onPlayChannel(ch));
        list.appendChild(btn);
      });
    }

    function renderTrending() {
      const track = root.querySelector('[data-hd-trending]');
      if (!track) return;
      const catalog = getChannels();
      const all = catalog.all || [];
      const picks = [...all]
        .map((ch) => ({ ch, st: getStreamInfo(ch.url) }))
        .sort((a, b) => {
          const al = a.st && a.st.status === 'live' ? 0 : 1;
          const bl = b.st && b.st.status === 'live' ? 0 : 1;
          if (al !== bl) return al - bl;
          const hasLogoA = a.ch.logo ? 0 : 1;
          const hasLogoB = b.ch.logo ? 0 : 1;
          if (hasLogoA !== hasLogoB) return hasLogoA - hasLogoB;
          const alt = a.st && a.st.latencyMs ? Number(a.st.latencyMs) : 9999;
          const blt = b.st && b.st.latencyMs ? Number(b.st.latencyMs) : 9999;
          return alt - blt;
        })
        .slice(0, 14);

      if (picks.length === 0) {
        track.innerHTML = `<div class="hd-skel" style="flex:0 0 180px;height:112px;border-radius:14px"></div><div class="hd-skel" style="flex:0 0 180px;height:112px;border-radius:14px"></div><div class="hd-skel" style="flex:0 0 180px;height:112px;border-radius:14px"></div>`;
        return;
      }

      track.innerHTML = '';
      picks.forEach(({ ch, st }) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'hd-trend-card';
        card.style.background = `linear-gradient(145deg, ${colorFor(ch.name)}, #070d1e)`;
        const logo = safeUrl(ch.logo);
        const isLive = !st || st.status === 'live';
        const lat = st && st.status === 'live' && st.latencyMs ? `${st.latencyMs}ms` : '';
        card.innerHTML = `
          <div class="hd-trend-art">
            <div class="hd-trend-logo-wrap">
              ${logo ? `<img src="${esc(logo)}" alt="${esc(ch.name)}" loading="lazy" decoding="async" onerror="this.parentElement.innerHTML='<span class=hd-trend-initials>${esc(initialsOf(ch.name))}</span>'">` : `<span class="hd-trend-initials">${esc(initialsOf(ch.name))}</span>`}
            </div>
          </div>
          <div class="hd-trend-scrim"></div>
          <div class="hd-trend-badges">
            ${isLive ? '<span class="hd-trend-live">LIVE</span>' : '<span></span>'}
            ${lat ? `<span class="hd-trend-lat">${esc(lat)}</span>` : ''}
          </div>
          <div class="hd-trend-info">
            <div class="hd-trend-name">${esc(ch.name)}</div>
            <div class="hd-trend-sub">${esc(ch.group || 'Live Stream')}</div>
          </div>
        `;
        card.addEventListener('click', () => onPlayChannel(ch));
        track.appendChild(card);
      });
    }

    function renderAll({ force = false } = {}) {
      const sig = computeSig();
      if (!force && sig === lastSig) {
        renderTopbar();
        return;
      }
      lastSig = sig;
      renderTopbar();
      renderResumeShelf();
      renderKpis();
      renderCharts();
      renderDonutsAndRail();
      renderTopList();
      renderTrending();
    }

    async function loadTelemetry({ force = false } = {}) {
      if (loading) return;
      if (!force && statusData && streamData && readCache()) {
        renderAll();
        return;
      }
      loading = true;
      const refBtn = root.querySelector('[data-hd-refresh]');
      if (refBtn) refBtn.classList.add('is-spinning');
      try {
        const [sRes, stRes] = await Promise.allSettled([
          fetch(`${dataPrefix}status.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
          fetch(`${dataPrefix}stream-status.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
        ]);
        if (sRes.status === 'fulfilled' && sRes.value) statusData = sRes.value;
        if (stRes.status === 'fulfilled' && stRes.value) streamData = stRes.value;
        if (statusData || streamData) writeCache(statusData, streamData);
        renderAll({ force: true });
      } finally {
        loading = false;
        if (refBtn) refBtn.classList.remove('is-spinning');
      }
    }

    renderAll({ force: true });
    loadTelemetry();

    return { refresh: () => renderAll(), reloadTelemetry: loadTelemetry };
  }

  window.ADMxTVHomeDashboard = { create: createHomeDashboard };
})();
