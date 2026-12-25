/* ==========================================================================
   ADMxTV Reference Home Dashboard Engine (Zero Mock Data)
   Reads real live telemetry from ../data/status.json, ../data/stream-status.json,
   and live loaded channels in /WEB/ and /TG/.
   ========================================================================== */
(() => {
  'use strict';

  const CARD_PALETTES = ['#1d4ed8', '#6d28d9', '#0e7490', '#be123c', '#047857', '#4338ca'];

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

  function buildLineSvg(seriesList, labels, { height = 190, showArea = false } = {}) {
    const W = 560;
    const H = height;
    const padL = 34;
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
      gridSvg += `<text x="${padL - 6}" y="${Number(y) + 3}" text-anchor="end" fill="#64748b" font-size="9.5">${fmtNum(val)}</text>`;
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
        const gid = `hdGrad_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        defs += `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${s.color}" stop-opacity="0.34"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`;
        const areaD = `${d} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
        pathsSvg += `<path d="${areaD}" fill="url(#${gid})"/>`;
      }
      pathsSvg += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linecap="round"/>`;
      const peakIdx = vals.reduce((bi, v, i, arr) => (v >= arr[bi] ? i : bi), 0);
      pathsSvg += `<circle cx="${pts[peakIdx].x.toFixed(1)}" cy="${pts[peakIdx].y.toFixed(1)}" r="3.6" fill="${s.color}" stroke="#0e1629" stroke-width="1.5"/>`;
    });

    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs>${defs}</defs>${gridSvg}${pathsSvg}${xLabelsSvg}</svg>`;
  }

  function buildDonutSvg(segments) {
    const R = 38;
    const C = 2 * Math.PI * R;
    const total = Math.max(1, segments.reduce((s, x) => s + Math.max(0, x.value), 0));
    let offset = 0;
    let rings = `<circle cx="52" cy="52" r="${R}" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="14"/>`;
    segments.forEach((seg) => {
      const frac = Math.max(0, seg.value) / total;
      const dash = frac * C;
      if (dash > 0.4) {
        rings += `<circle cx="52" cy="52" r="${R}" fill="none" stroke="${seg.color}" stroke-width="14" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 52 52)"/>`;
      }
      offset += dash;
    });
    return `<svg class="hd-donut-svg" viewBox="0 0 104 104">${rings}</svg>`;
  }

  function buildEdgeMapSvg(endpoints) {
    const dots = [];
    // Stylized dot-grid world silhouette coordinates (compact SVG matrix)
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
          dots.push(`<circle cx="${cx}" cy="${cy}" r="${hot ? 3.2 : 2.5}" fill="${col}"/>`);
        }
      }
    });
    const activeNodes = Array.isArray(endpoints) ? endpoints.filter((e) => e && e.status === 'up').length : 0;
    const pulse = activeNodes > 0
      ? `<circle cx="190" cy="48" r="5" fill="#22d3ee" opacity="0.85"/><circle cx="190" cy="48" r="10" fill="none" stroke="#22d3ee" stroke-opacity="0.45" stroke-width="1.4"/>`
      : '';
    return `<svg viewBox="0 0 264 118" aria-label="Regional edge pulse map">${dots.join('')}${pulse}</svg>`;
  }

  function createHomeDashboard(opts = {}) {
    const root = typeof opts.container === 'string' ? document.getElementById(opts.container) : opts.container;
    if (!root) return null;

    const isCompact = Boolean(opts.compact);
    const hideLivePulseCard = Boolean(opts.hideLivePulseCard);
    const dataPrefix = opts.dataPrefix || '../data/';
    const onPlayChannel = typeof opts.onPlayChannel === 'function' ? opts.onPlayChannel : () => {};
    const onOpenLive = typeof opts.onOpenLive === 'function' ? opts.onOpenLive : () => {};
    const getChannels = typeof opts.getChannels === 'function' ? opts.getChannels : () => ({ all: [], movies: [], favorites: [], recent: [] });

    let statusData = null;
    let streamData = null;
    let chartMode = 'hourly';
    let topFilter = 'all';

    root.classList.add('hd-root');
    root.classList.toggle('hd-compact', isCompact);
    root.innerHTML = `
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
              <button type="button" class="hd-view-all-btn" data-hd-view-all>View All</button>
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

    function getStreamInfo(url) {
      if (!streamData || !streamData.channels || !url) return null;
      return streamData.channels[url] || null;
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
          sub: liveChCount > 0 ? `${liveChCount} streams live` : 'Multi-source catalog',
        },
        {
          cls: 'violet',
          icon: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M3 12h4l3-7 4 14 3-7h4"/></svg>',
          label: 'Edge Uptime',
          val: uptime,
          delta: `${fmtNum(traffic.uniqueSessions || 0)} sess`,
          deltaCls: '',
          sub: `${statusData && statusData.endpoints ? statusData.endpoints.filter((e) => e.status === 'up').length : 0}/${statusData && statusData.endpoints ? statusData.endpoints.length : 0} endpoints up`,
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
        <div class="hd-kpi-card">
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
        pDesc.textContent = `${up}${mov}. Tap Open Live Player or pick any channel below.`;
      }
    }

    function renderCharts() {
      const box = root.querySelector('[data-hd-chart-box]');
      const legend = root.querySelector('[data-hd-chart-legend]');
      const upBox = root.querySelector('[data-hd-uptime-box]');
      if (!box || !legend) return;

      const analytics = (statusData && statusData.analytics) || {};
      const history = Array.isArray(statusData && statusData.history) ? statusData.history : [];

      if (chartMode === 'latency' && history.length >= 2) {
        const slice = history.slice(-24);
        const vals = slice.map((h) => Number(h.avgLatencyMs || 0));
        const labels = slice.map((h) => {
          const d = new Date(h.timestamp);
          return Number.isNaN(d.getTime()) ? '' : `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
        });
        const peak = Math.max(...vals);
        legend.innerHTML = `<span class="hd-legend-item"><span class="hd-legend-line" style="background:#38bdf8"></span>Avg Edge Latency (ms)</span>`;
        box.innerHTML = `${buildLineSvg([{ color: '#38bdf8', values: vals }], labels)}<div class="hd-peak-pill">${peak} ms peak</div>`;
      } else if (chartMode === 'recent' && Array.isArray(analytics.recentBuckets) && analytics.recentBuckets.length >= 2) {
        const b = analytics.recentBuckets;
        const labels = b.map((x) => {
          const d = new Date(x.bucketIso);
          return Number.isNaN(d.getTime()) ? '' : `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
        });
        const s1 = b.map((x) => Number(x.totalEvents || 0));
        const s2 = b.map((x) => Number(x.streamPlays || 0));
        const s3 = b.map((x) => Number(x.pageViews || 0));
        const peak = Math.max(0, ...s1);
        legend.innerHTML = `
          <span class="hd-legend-item"><span class="hd-legend-line" style="background:#3b82f6"></span>Total Events</span>
          <span class="hd-legend-item"><span class="hd-legend-line" style="background:#8b5cf6"></span>Stream Plays</span>
          <span class="hd-legend-item"><span class="hd-legend-line" style="background:#22d3ee"></span>Page Views</span>`;
        box.innerHTML = `${buildLineSvg([
          { color: '#3b82f6', values: s1 },
          { color: '#8b5cf6', values: s2 },
          { color: '#22d3ee', values: s3 },
        ], labels)}<div class="hd-peak-pill">${fmtNum(peak)} peak</div>`;
      } else {
        const b = Array.isArray(analytics.hourlyBuckets) ? analytics.hourlyBuckets.slice(-24) : [];
        const labels = b.length >= 2 ? b.map((x) => {
          const d = new Date(x.hourIso);
          return Number.isNaN(d.getTime()) ? '' : `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}h`;
        }) : ['Start', 'Now'];
        const s1 = b.length >= 2 ? b.map((x) => Number(x.totalEvents || 0)) : [0, 0];
        const s2 = b.length >= 2 ? b.map((x) => Number(x.streamPlays || 0)) : [0, 0];
        const s3 = b.length >= 2 ? b.map((x) => Number(x.pageViews || 0)) : [0, 0];
        const peak = Math.max(0, ...s1);
        legend.innerHTML = `
          <span class="hd-legend-item"><span class="hd-legend-line" style="background:#3b82f6"></span>Total Events</span>
          <span class="hd-legend-item"><span class="hd-legend-line" style="background:#8b5cf6"></span>Stream Plays</span>
          <span class="hd-legend-item"><span class="hd-legend-line" style="background:#22d3ee"></span>Page Views</span>`;
        box.innerHTML = `${buildLineSvg([
          { color: '#3b82f6', values: s1 },
          { color: '#8b5cf6', values: s2 },
          { color: '#22d3ee', values: s3 },
        ], labels)}<div class="hd-peak-pill">${fmtNum(peak)} peak</div>`;
      }

      if (upBox) {
        const slice = history.length >= 2 ? history.slice(-18) : [{ upCount: 1, totalCount: 1 }, { upCount: 1, totalCount: 1 }];
        const upVals = slice.map((h) => {
          const tot = Math.max(1, Number(h.totalCount || 1));
          return Math.round((Number(h.upCount || 0) / tot) * 100);
        });
        const labels = slice.map((_, idx) => (idx === 0 ? 'Start' : idx === slice.length - 1 ? 'Now' : ''));
        const latest = upVals[upVals.length - 1] || 0;
        upBox.innerHTML = `${buildLineSvg([{ color: '#8b5cf6', values: upVals }], labels, { height: 132, showArea: true })}<div class="hd-peak-pill violet">${latest}%</div>`;
      }
    }

    function renderDonutsAndRail() {
      const devBox = root.querySelector('[data-hd-device-donut]');
      const catBox = root.querySelector('[data-hd-cat-donut]');
      const mapBox = root.querySelector('[data-hd-map]');
      const insBox = root.querySelector('[data-hd-insights]');
      const genBox = root.querySelector('[data-hd-genres]');

      const p = (statusData && statusData.github && statusData.github.perPlatformDownloads) || {};
      const devSegs = [
        { label: 'Android', value: Number(p.android || 0), color: '#3b82f6' },
        { label: 'Windows', value: Number(p.windows || 0), color: '#8b5cf6' },
        { label: 'Linux', value: Number(p.linux || 0), color: '#22d3ee' },
        { label: 'Web/Other', value: Number(p.web || 0) + Number(p.macos || 0) + Number(p.ios || 0), color: '#f59e0b' },
      ];
      const devTot = Math.max(1, devSegs.reduce((s, x) => s + x.value, 0));
      if (devBox) {
        devBox.innerHTML = `
          ${buildDonutSvg(devSegs)}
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
      const catTot = Math.max(1, catSegs.reduce((s, x) => s + x.value, 0));
      if (catBox) {
        catBox.innerHTML = `
          ${buildDonutSvg(catSegs)}
          <div class="hd-donut-legend">
            ${catSegs.map((s) => `<div class="hd-dl-row"><span class="hd-dl-left"><span class="hd-dl-dot" style="background:${s.color}"></span>${esc(s.label)}</span><span class="hd-dl-pct">${((s.value / catTot) * 100).toFixed(1)}%</span></div>`).join('')}
          </div>`;
      }

      if (mapBox) {
        mapBox.innerHTML = buildEdgeMapSvg(statusData && statusData.endpoints);
      }

      const endpoints = Array.isArray(statusData && statusData.endpoints) ? statusData.endpoints : [];
      const avgLat = endpoints.length > 0
        ? Math.round(endpoints.reduce((s, e) => s + Number(e.latencyMs || 0), 0) / endpoints.length)
        : 0;
      const traffic = (statusData && statusData.analytics && statusData.analytics.traffic) || {};
      const engRate = traffic.uniqueSessions > 0
        ? `${Math.round((Number(traffic.engagedSessions || 0) / Number(traffic.uniqueSessions)) * 100)}%`
        : '—';
      const sum = (streamData && streamData.summary) || {};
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
            return `<div class="hd-genre-row"><div class="hd-genre-head"><span>${esc(name.slice(0, 13))}</span><strong>${pct}%</strong></div><div class="hd-genre-track"><div class="hd-genre-fill" style="width:${pct}%"></div></div></div>`;
          }).join('')
          : `<div class="hd-insight-lbl">Loading genres…</div>`;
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
        const rightTxt = isLive ? `LIVE${st.latencyMs ? ` · ${st.latencyMs}ms` : ''}` : 'PLAY';
        btn.innerHTML = `
          <div class="hd-top-thumb" style="background:linear-gradient(135deg,${colorFor(ch.name)},#0a1024)">
            ${logo ? `<img src="${esc(logo)}" alt="${esc(ch.name)}" loading="lazy" onerror="this.remove()">` : `<span>${esc(initialsOf(ch.name))}</span>`}
          </div>
          <span class="hd-top-rank">${idx + 1}</span>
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
          return hasLogoA - hasLogoB;
        })
        .slice(0, 12);

      if (picks.length === 0) {
        track.innerHTML = `<div class="hd-insight-lbl" style="padding:18px">Loading trending live channels…</div>`;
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
        card.innerHTML = `
          <div class="hd-trend-art">
            ${logo ? `<img src="${esc(logo)}" alt="${esc(ch.name)}" loading="lazy" onerror="this.style.display='none'">` : `<span class="hd-trend-initials">${esc(initialsOf(ch.name))}</span>`}
          </div>
          <div class="hd-trend-scrim"></div>
          ${isLive ? '<span class="hd-trend-live">LIVE</span>' : ''}
          <div class="hd-trend-info">
            <div class="hd-trend-name">${esc(ch.name)}</div>
            <div class="hd-trend-sub">${esc(ch.group || 'Live Stream')}</div>
          </div>
        `;
        card.addEventListener('click', () => onPlayChannel(ch));
        track.appendChild(card);
      });
    }

    function renderAll() {
      renderKpis();
      renderCharts();
      renderDonutsAndRail();
      renderTopList();
      renderTrending();
    }

    async function loadTelemetry() {
      const [sRes, stRes] = await Promise.allSettled([
        fetch(`${dataPrefix}status.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
        fetch(`${dataPrefix}stream-status.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      ]);
      if (sRes.status === 'fulfilled' && sRes.value) statusData = sRes.value;
      if (stRes.status === 'fulfilled' && stRes.value) streamData = stRes.value;
      renderAll();
    }

    renderAll();
    loadTelemetry();

    return { refresh: renderAll, reloadTelemetry: loadTelemetry };
  }

  window.ADMxTVHomeDashboard = { create: createHomeDashboard };
})();
