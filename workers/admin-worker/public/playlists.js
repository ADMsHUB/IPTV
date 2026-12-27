/**
 * ADMxTV IPSTV Admin — PlayList Control Center & Geo-Time Traffic Analytics.
 * Monitors country/hour traffic on /index.m3u and /p/{id}/index.m3u, configures
 * official feed routing/quotas, purges edge caches, and moderates Studio playlists.
 */

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString();
}

function fmtTime(ms) {
  const v = Number(ms || 0);
  if (!v) return '—';
  return new Date(v).toLocaleString();
}

function countryFlag(code) {
  const c = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || c === 'XX') return '🌐';
  const offset = 127397;
  return String.fromCodePoint(c.charCodeAt(0) + offset, c.charCodeAt(1) + offset);
}

const I18N = {
  en: {
    heroTitle: 'PlayList Control & Live Traffic',
    heroSub: 'Control /index.m3u delivery, inspect country & hour-of-day traffic spikes, and moderate Studio user playlists.',
    openFeed: 'Open /index.m3u',
    openStudio: 'Open Studio',
    purgePlatform: 'Purge Feed Cache',
    refresh: 'Refresh',
    kpiTotalReq: 'Total Feed Requests',
    kpiCountries: 'Active Countries',
    kpiPeakHour: 'Peak Traffic Hour',
    kpiPlaylists: 'Studio Playlists',
    geoTitle: 'Country-Wise Traffic Breakdown',
    geoSub: 'Hits grouped by Cloudflare viewer country (CF-IPCountry)',
    timeTitle: 'Time-of-Day Traffic (24h)',
    timeSub: 'Switch between BDT (UTC+6) and UTC to spot peak viewing hours',
    recentTitle: 'Recent Live Feed Requests',
    recentSub: 'Latest hits across /index.m3u, /iptv/index.m3u & /p/{id}/index.m3u',
    cfgTitle: 'Platform /index.m3u & Studio Quotas',
    cfgSub: 'Configure official playlist source aggregation, overrides, cache TTL & user Studio limits',
    saveCfg: 'Save PlayList Config',
    dirTitle: 'User Playlists Directory & Moderation',
    dirSub: 'Inspect M3U output, feature top playlists, purge caches, disable or remove feeds',
    noCountries: 'No country traffic recorded yet. Requests to /index.m3u or /p/{id}/index.m3u will appear here.',
    noRecent: 'No live playlist hits logged yet.',
    noPlaylists: 'No user playlists found for the selected filter.',
    searchPh: 'Search playlist name, ID, owner email or UID…',
    allStatus: 'All Status',
    allVis: 'All Visibility',
    published: 'Published',
    draft: 'Draft',
    disabled: 'Disabled',
    inspect: 'Inspect',
    purge: 'Purge',
    disable: 'Disable',
    enable: 'Enable',
    unpublish: 'Unpublish',
    feature: 'Feature',
    unfeature: 'Unfeature',
    remove: 'Delete'
  },
  bn: {
    heroTitle: 'প্লেলিস্ট কন্ট্রোল ও লাইভ ট্রাফিক',
    heroSub: 'কোন দেশ ও কোন সময়ে /index.m3u এবং ইউজার প্লেলিস্টে কত ট্রাফিক আসছে তা দেখুন ও কন্ট্রোল করুন।',
    openFeed: '/index.m3u খুলুন',
    openStudio: 'Studio খুলুন',
    purgePlatform: 'ক্যাশ পরিষ্কার',
    refresh: 'রিফ্রেশ',
    kpiTotalReq: 'মোট প্লেলিস্ট হিট',
    kpiCountries: 'সক্রিয় দেশ',
    kpiPeakHour: 'সর্বোচ্চ ব্যস্ত সময়',
    kpiPlaylists: 'ইউজার প্লেলিস্ট',
    geoTitle: 'দেশভিত্তিক ট্রাফিক বিশ্লেষণ',
    geoSub: 'Cloudflare CF-IPCountry অনুযায়ী প্রতিটি দেশের হিট ও শতকরা হার',
    timeTitle: 'সময়ভিত্তিক ট্রাফিক (২৪ ঘণ্টা)',
    timeSub: 'বাংলাদেশ সময় (BDT UTC+6) বা UTC অনুযায়ী ব্যস্ততম ঘণ্টা দেখুন',
    recentTitle: 'সাম্প্রতিক প্লেলিস্ট রিকোয়েস্ট',
    recentSub: '/index.m3u, /iptv/index.m3u ও /p/{id}/index.m3u থেকে লাইভ হিট',
    cfgTitle: 'প্ল্যাটফর্ম /index.m3u ও Studio কোটা সেটিংস',
    cfgSub: 'অফিশিয়াল প্লেলিস্ট সোর্স, কাস্টম ওভাররাইড, ক্যাশ মেয়াদ ও ইউজার লিমিট নিয়ন্ত্রণ করুন',
    saveCfg: 'সেটিংস সেভ করুন',
    dirTitle: 'ইউজার প্লেলিস্ট তালিকা ও মডারেশন',
    dirSub: 'M3U প্রিভিউ দেখুন, ফিচার করুন, ক্যাশ মুছুন, অথবা Disable / Delete করুন',
    noCountries: 'এখনো কোনো দেশের ট্রাফিক রেকর্ড হয়নি। /index.m3u বা /p/{id}/index.m3u কল হলে এখানে দেখা যাবে।',
    noRecent: 'এখনো কোনো লাইভ রিকোয়েস্ট লগ হয়নি।',
    noPlaylists: 'এই ফিল্টারে কোনো ইউজার প্লেলিস্ট পাওয়া যায়নি।',
    searchPh: 'প্লেলিস্ট নাম, ID, ইমেইল বা UID খুঁজুন…',
    allStatus: 'সব স্ট্যাটাস',
    allVis: 'সব দৃশ্যমানতা',
    published: 'পাবলিশড',
    draft: 'ড্রাফট',
    disabled: 'বন্ধ (Disabled)',
    inspect: 'দেখুন',
    purge: 'ক্যাশ মুছুন',
    disable: 'বন্ধ করুন',
    enable: 'চালু করুন',
    unpublish: 'আনপাবলিশ',
    feature: 'ফিচার',
    unfeature: 'আনফিচার',
    remove: 'ডিলিট'
  }
};

const plState = {
  apiFetch: null,
  toast: () => {},
  openModal: () => {},
  closeModal: () => {},
  roleAtLeast: () => false,
  lang: (() => {
    try {
      return localStorage.getItem('ipstv_playlists_lang') === 'bn' ? 'bn' : 'en';
    } catch (_) {
      return 'en';
    }
  })(),
  tzMode: 'bdt',
  loading: false,
  loaded: false,
  search: '',
  status: 'all',
  visibility: 'all',
  page: 1,
  seq: 0,
  data: null,
  searchTimer: null
};

function t(key) {
  return (I18N[plState.lang] && I18N[plState.lang][key]) || I18N.en[key] || key;
}

function mountEl() {
  return document.getElementById('playlistsMount');
}

export function initPlaylists({ apiFetch, toast, openModal, closeModal, roleAtLeast }) {
  plState.apiFetch = apiFetch;
  if (toast) plState.toast = toast;
  if (openModal) plState.openModal = openModal;
  if (closeModal) plState.closeModal = closeModal;
  if (roleAtLeast) plState.roleAtLeast = roleAtLeast;
  renderPlaylists();
}

export function onPlaylistsShown() {
  loadPlaylistsOverview({ silent: plState.loaded });
}

export async function loadPlaylistsOverview({ silent = false } = {}) {
  if (!plState.apiFetch) return;
  const seq = ++plState.seq;
  plState.loading = true;
  if (!plState.loaded) renderPlaylists();
  try {
    const params = new URLSearchParams({
      search: plState.search,
      status: plState.status,
      visibility: plState.visibility,
      page: String(plState.page),
      limit: '20'
    });
    const res = await plState.apiFetch(`/admin/playlists/overview?${params.toString()}`);
    if (seq !== plState.seq) return;
    if (!res.ok || !res.data?.ok) {
      throw new Error(res.data?.error || `HTTP ${res.status}`);
    }
    plState.data = res.data;
    plState.loaded = true;
    const badge = document.getElementById('playlistsNavBadge');
    if (badge) {
      const pubCount = Number(res.data?.kpis?.publishedPlaylists || 0);
      badge.textContent = pubCount > 99 ? '99+' : String(pubCount);
      badge.classList.toggle('hidden', pubCount <= 0);
    }
    if (!silent) plState.toast('PlayList analytics refreshed.');
  } catch (err) {
    if (!silent) plState.toast(err.message || 'Failed to load PlayList analytics.');
  } finally {
    if (seq === plState.seq) {
      plState.loading = false;
      renderPlaylists();
    }
  }
}

function renderHourlyChartHtml(series, tzMode) {
  const raw = Array.isArray(series) ? series : [];
  if (!raw.length) {
    return `<div class="sup-empty">${esc(t('noRecent'))}</div>`;
  }
  const ordered = tzMode === 'bdt'
    ? [...raw].sort((a, b) => Number(a.hourBdt) - Number(b.hourBdt))
    : [...raw].sort((a, b) => Number(a.hourUtc) - Number(b.hourUtc));
  const maxHits = Math.max(1, ...ordered.map((x) => Number(x.hits || 0)));

  const bars = ordered.map((slot) => {
    const hits = Number(slot.hits || 0);
    const pct = Math.max(4, Math.round((hits / maxHits) * 100));
    const isPeak = hits > 0 && hits === maxHits;
    const hrLabel = tzMode === 'bdt' ? slot.hourBdtLabel : slot.hourUtcLabel;
    const shortHr = String(hrLabel || '00').slice(0, 2);
    const tip = `${slot.hourBdtLabel} BDT (${slot.hourUtcLabel} UTC): ${fmtNum(hits)} hits`;
    return `
      <div class="pl-bar-col ${isPeak ? 'is-peak' : ''}" title="${esc(tip)}">
        <span class="pl-bar-val">${hits > 0 ? esc(fmtNum(hits)) : ''}</span>
        <div class="pl-bar-track">
          <div class="pl-bar-fill" style="height:${hits > 0 ? pct : 3}%"></div>
        </div>
        <span class="pl-bar-lbl">${esc(shortHr)}</span>
      </div>`;
  }).join('');

  return `<div class="pl-hourly-chart">${bars}</div>`;
}

function renderPlaylists() {
  const root = mountEl();
  if (!root) return;

  const d = plState.data;
  const kpis = d?.kpis || {};
  const cfg = d?.config || {};
  const countries = Array.isArray(d?.countries) ? d.countries : [];
  const hourlySeries = Array.isArray(d?.hourlySeries) ? d.hourlySeries : [];
  const dailySeries = Array.isArray(d?.dailySeries) ? d.dailySeries : [];
  const recent = Array.isArray(d?.recentRequests) ? d.recentRequests : [];
  const playlists = Array.isArray(d?.playlists) ? d.playlists : [];
  const pag = d?.pagination || { page: 1, totalPages: 1, total: 0 };

  const canMod = plState.roleAtLeast('moderator');
  const canAdmin = plState.roleAtLeast('admin');
  const peak = kpis.peakHourUtc || { utcLabel: '—', bdtLabel: '—', hits: 0 };
  const topCountry = kpis.topCountry || { code: 'XX', name: '—', hits: 0, sharePct: 0 };

  const countryRowsHtml = countries.length
    ? countries.slice(0, 14).map((c) => `
        <div class="pl-country-row">
          <div class="pl-country-meta">
            <span class="pl-flag" aria-hidden="true">${esc(countryFlag(c.code))}</span>
            <b>${esc(c.name || c.code)}</b>
            <code>${esc(c.code)}</code>
          </div>
          <div class="pl-country-bar-wrap">
            <div class="pl-country-bar-fill" style="width:${Math.max(2, Math.min(100, Number(c.sharePct || 0)))}%"></div>
          </div>
          <div class="pl-country-nums">
            <strong>${esc(fmtNum(c.hits))}</strong>
            <small>${esc(String(c.sharePct || 0))}%</small>
          </div>
        </div>
      `).join('')
    : `<div class="sup-empty">${esc(t('noCountries'))}</div>`;

  const dailyHtml = dailySeries.length
    ? `<div class="pl-daily-strip">
        ${dailySeries.slice(-7).map((day) => `
          <div class="pl-daily-chip">
            <small>${esc(day.date)}</small>
            <strong>${esc(fmtNum(day.totalRequests))}</strong>
            <span>P:${esc(fmtNum(day.platformRequests))} · U:${esc(fmtNum(day.userPlaylistRequests))}</span>
          </div>
        `).join('')}
      </div>`
    : '';

  const recentRowsHtml = recent.length
    ? recent.slice(0, 15).map((r) => `
        <tr>
          <td><span class="pl-flag">${esc(countryFlag(r.country))}</span> <strong>${esc(r.country || 'XX')}</strong></td>
          <td><code>${esc(String(r.bdtHour ?? 0).padStart(2, '0'))}:00 BDT</code> <small style="color:var(--muted)">(${esc(String(r.hourUtc ?? 0).padStart(2, '0'))}:00 UTC)</small></td>
          <td><span class="sup-pill ${r.target === 'platform' ? 'open' : 'replied'}">${esc(r.target || 'platform')}</span></td>
          <td><strong>${esc(r.playlistName || r.playlistId || '—')}</strong></td>
          <td><code>${esc(r.host || '—')}</code></td>
          <td><span class="vq-topic-chip">${esc(r.cacheTier || 'miss')}</span></td>
          <td><small>${esc(fmtTime(r.ts))}</small></td>
        </tr>
      `).join('')
    : `<tr><td colspan="7" class="sup-empty">${esc(t('noRecent'))}</td></tr>`;

  const plRowsHtml = playlists.length
    ? playlists.map((p) => {
        const st = String(p.status || 'draft');
        const pillCls = st === 'published' ? 'closed' : (st === 'disabled' ? 'open' : 'replied');
        const feedUrl = p.urls?.m3u || '';
        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong>${esc(p.name || 'Untitled')}</strong>
                ${p.featured ? '<span class="vq-topic-chip" style="border-color:rgba(251,191,36,0.6);color:#fde68a;">★ Featured</span>' : ''}
              </div>
              <small style="color:var(--muted);display:block;"><code>${esc(p.id)}</code>${feedUrl ? ` · <a href="${esc(feedUrl)}" target="_blank" rel="noopener noreferrer" style="color:#67e8f9;">feed</a>` : ''}</small>
            </td>
            <td>
              <div>${esc(p.ownerEmail || p.ownerUid || '—')}</div>
              <small style="color:var(--muted)"><code>${esc(p.ownerUid || '')}</code></small>
            </td>
            <td><strong>${esc(fmtNum(p.channelCount || 0))}</strong> <small style="color:var(--muted)">(${esc(fmtNum(p.enabledCount || 0))} on · v${esc(p.version || 1)})</small></td>
            <td>
              <span class="sup-pill ${pillCls}">${esc(st)}</span>
              <span class="vq-topic-chip">${esc(p.visibility || 'public')}</span>
            </td>
            <td><strong>${esc(fmtNum(p.hitCount || 0))}</strong></td>
            <td>
              <div class="pl-row-actions">
                <button type="button" class="btn sm" data-pl-act="inspect" data-pl-id="${esc(p.id)}">${esc(t('inspect'))}</button>
                ${canMod ? `<button type="button" class="btn sm" data-pl-act="purge_cache" data-pl-id="${esc(p.id)}">${esc(t('purge'))}</button>` : ''}
                ${canAdmin ? `
                  <button type="button" class="btn sm" data-pl-act="${p.featured ? 'unfeature' : 'feature'}" data-pl-id="${esc(p.id)}">${esc(t(p.featured ? 'unfeature' : 'feature'))}</button>
                  <button type="button" class="btn sm" data-pl-act="${st === 'disabled' ? 'enable' : 'disable'}" data-pl-id="${esc(p.id)}">${esc(t(st === 'disabled' ? 'enable' : 'disable'))}</button>
                  ${st === 'published' ? `<button type="button" class="btn sm" data-pl-act="unpublish" data-pl-id="${esc(p.id)}">${esc(t('unpublish'))}</button>` : ''}
                  <button type="button" class="btn sm danger" data-pl-act="delete" data-pl-id="${esc(p.id)}">${esc(t('remove'))}</button>
                ` : ''}
              </div>
            </td>
          </tr>
        `;
      }).join('')
    : `<tr><td colspan="6" class="sup-empty">${esc(t('noPlaylists'))}</td></tr>`;

  root.innerHTML = `
    <div class="vq-hero">
      <div class="vq-hero-left">
        <div class="vq-hero-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
        </div>
        <div>
          <h1>${esc(t('heroTitle'))}</h1>
          <p>${esc(t('heroSub'))}</p>
        </div>
      </div>
      <div class="vq-hero-actions">
        <div class="vq-tm-pills">
          <button type="button" class="vq-tm-pill ${plState.lang === 'en' ? 'active' : ''}" data-pl-lang="en">EN</button>
          <button type="button" class="vq-tm-pill ${plState.lang === 'bn' ? 'active' : ''}" data-pl-lang="bn">বাংলা</button>
        </div>
        <a href="https://axtv.xup.workers.dev/index.m3u" target="_blank" rel="noopener noreferrer" class="btn vq-btn-glass">${esc(t('openFeed'))}</a>
        <a href="https://axtv.xup.workers.dev/Studio/" target="_blank" rel="noopener noreferrer" class="btn vq-btn-blue">${esc(t('openStudio'))}</a>
        ${canMod ? `<button type="button" class="btn vq-btn-amber" id="plPurgePlatformBtn">${esc(t('purgePlatform'))}</button>` : ''}
        <button type="button" class="btn vq-btn-glass" id="plRefreshBtn" ${plState.loading ? 'disabled' : ''}>↻ ${esc(t('refresh'))}</button>
      </div>
    </div>

    <div class="vq-kpi-grid">
      <div class="vq-kpi blue">
        <div class="vq-kpi-body">
          <div class="vq-kpi-label">${esc(t('kpiTotalReq'))}</div>
          <div class="vq-kpi-val">${esc(fmtNum(kpis.totalRequests || 0))}</div>
          <div class="vq-kpi-sub">Platform: ${esc(fmtNum(kpis.platformRequests || 0))} · User: ${esc(fmtNum(kpis.userPlaylistRequests || 0))}</div>
        </div>
      </div>
      <div class="vq-kpi emerald">
        <div class="vq-kpi-body">
          <div class="vq-kpi-label">${esc(t('kpiCountries'))}</div>
          <div class="vq-kpi-val">${esc(fmtNum(kpis.uniqueCountries || 0))}</div>
          <div class="vq-kpi-sub">Top: ${esc(countryFlag(topCountry.code))} ${esc(topCountry.name)} (${esc(String(topCountry.sharePct || 0))}%)</div>
        </div>
      </div>
      <div class="vq-kpi amber">
        <div class="vq-kpi-body">
          <div class="vq-kpi-label">${esc(t('kpiPeakHour'))}</div>
          <div class="vq-kpi-val vq-kpi-val-sm">${esc(plState.tzMode === 'bdt' ? peak.bdtLabel : peak.utcLabel)}</div>
          <div class="vq-kpi-sub">${esc(peak.utcLabel)} · ${esc(fmtNum(peak.hits || 0))} hits</div>
        </div>
      </div>
      <div class="vq-kpi purple">
        <div class="vq-kpi-body">
          <div class="vq-kpi-label">${esc(t('kpiPlaylists'))}</div>
          <div class="vq-kpi-val">${esc(fmtNum(kpis.publishedPlaylists || 0))} <small style="font-size:13px;opacity:0.7;">/ ${esc(fmtNum(kpis.totalPlaylists || 0))}</small></div>
          <div class="vq-kpi-sub">${esc(fmtNum(kpis.totalUserChannels || 0))} total user channels</div>
        </div>
      </div>
    </div>

    <div class="vq-equal-row">
      <div class="card vq-glass">
        <div class="vq-card-head">
          <div class="vq-title-wrap">
            <span class="vq-head-ico cyan">🌍</span>
            <div>
              <h3>${esc(t('geoTitle'))}</h3>
              <p>${esc(t('geoSub'))}</p>
            </div>
          </div>
          <span class="vq-live-chip">${esc(fmtNum(countries.length))} GEO</span>
        </div>
        <div class="pl-country-list">${countryRowsHtml}</div>
      </div>

      <div class="card vq-glass">
        <div class="vq-card-head">
          <div class="vq-title-wrap">
            <span class="vq-head-ico blue">⏰</span>
            <div>
              <h3>${esc(t('timeTitle'))}</h3>
              <p>${esc(t('timeSub'))}</p>
            </div>
          </div>
          <div class="vq-tm-pills">
            <button type="button" class="vq-tm-pill ${plState.tzMode === 'bdt' ? 'active' : ''}" data-pl-tz="bdt">BDT (UTC+6)</button>
            <button type="button" class="vq-tm-pill ${plState.tzMode === 'utc' ? 'active' : ''}" data-pl-tz="utc">UTC</button>
          </div>
        </div>
        ${renderHourlyChartHtml(hourlySeries, plState.tzMode)}
        ${dailyHtml}
      </div>
    </div>

    <div class="card vq-glass vq-section-gap">
      <div class="vq-card-head">
        <div class="vq-title-wrap">
          <span class="vq-head-ico cyan">⚙️</span>
          <div>
            <h3>${esc(t('cfgTitle'))}</h3>
            <p>${esc(t('cfgSub'))}</p>
          </div>
        </div>
      </div>
      <form id="plConfigForm" class="pl-cfg-form">
        <div class="pl-cfg-grid">
          <div class="field">
            <label for="plFeedMode">Platform /index.m3u Mode</label>
            <select id="plFeedMode" ${canAdmin ? '' : 'disabled'}>
              <option value="default_merged" ${cfg.platformFeedMode !== 'custom_override' ? 'selected' : ''}>default_merged (Official GitHub Sources + Extra)</option>
              <option value="custom_override" ${cfg.platformFeedMode === 'custom_override' ? 'selected' : ''}>custom_override (Use Custom URL + Extra)</option>
            </select>
          </div>
          <div class="field">
            <label for="plCacheTtl">Feed Edge Cache TTL (15–3600s)</label>
            <input id="plCacheTtl" type="number" min="15" max="3600" value="${esc(cfg.feedCacheTtlSec ?? 120)}" ${canAdmin ? '' : 'disabled'}>
          </div>
          <div class="field">
            <label for="plMaxPlaylists">Max Playlists Per User (1–200)</label>
            <input id="plMaxPlaylists" type="number" min="1" max="200" value="${esc(cfg.maxPlaylistsPerUser ?? 25)}" ${canAdmin ? '' : 'disabled'}>
          </div>
          <div class="field">
            <label for="plMaxChannels">Max Channels Per Playlist (10–10000)</label>
            <input id="plMaxChannels" type="number" min="10" max="10000" value="${esc(cfg.maxChannelsPerPlaylist ?? 2500)}" ${canAdmin ? '' : 'disabled'}>
          </div>
        </div>

        <div class="pl-cfg-toggles">
          <label class="vq-switch-row compact">
            <span>Studio User Creation Enabled</span>
            <span class="vq-switch"><input id="plStudioEnabled" type="checkbox" ${cfg.studioEnabled !== false ? 'checked' : ''} ${canAdmin ? '' : 'disabled'}><span class="vq-switch-track"><i></i></span></span>
          </label>
          <label class="vq-switch-row compact">
            <span>Include Sports Feed</span>
            <span class="vq-switch"><input id="plSrcSports" type="checkbox" ${cfg.includeSports !== false ? 'checked' : ''} ${canAdmin ? '' : 'disabled'}><span class="vq-switch-track"><i></i></span></span>
          </label>
          <label class="vq-switch-row compact">
            <span>Include Main Hub Feed</span>
            <span class="vq-switch"><input id="plSrcMain" type="checkbox" ${cfg.includeMain !== false ? 'checked' : ''} ${canAdmin ? '' : 'disabled'}><span class="vq-switch-track"><i></i></span></span>
          </label>
          <label class="vq-switch-row compact">
            <span>Include Movies &amp; Series Feed</span>
            <span class="vq-switch"><input id="plSrcMovies" type="checkbox" ${cfg.includeMovies !== false ? 'checked' : ''} ${canAdmin ? '' : 'disabled'}><span class="vq-switch-track"><i></i></span></span>
          </label>
        </div>

        <div class="field" style="margin-top:10px;">
          <label for="plOverrideUrl">Custom Override HTTPS M3U URL (optional)</label>
          <input id="plOverrideUrl" type="url" value="${esc(cfg.customOverrideUrl || '')}" placeholder="https://example.com/custom.m3u" ${canAdmin ? '' : 'disabled'}>
        </div>
        <div class="field" style="margin-top:10px;">
          <label for="plExtraM3u">Extra Channels M3U Snippet (appended to /index.m3u)</label>
          <textarea id="plExtraM3u" rows="3" placeholder="#EXTINF:-1 group-title=&quot;Official&quot;,Channel Name&#10;https://stream.example.com/live.m3u8" ${canAdmin ? '' : 'disabled'}>${esc(cfg.extraChannelsM3u || '')}</textarea>
        </div>
        ${canAdmin ? `
          <div style="display:flex;justify-content:flex-end;margin-top:12px;">
            <button type="submit" class="btn vq-btn-glow" id="plSaveCfgBtn">${esc(t('saveCfg'))}</button>
          </div>` : ''}
      </form>
    </div>

    <div class="card vq-glass vq-section-gap">
      <div class="vq-card-head">
        <div class="vq-title-wrap">
          <span class="vq-head-ico blue">📋</span>
          <div>
            <h3>${esc(t('dirTitle'))}</h3>
            <p>${esc(t('dirSub'))}</p>
          </div>
        </div>
      </div>

      <div class="sup-toolbar">
        <input id="plSearchInput" type="search" class="vq-tm-search" value="${esc(plState.search)}" placeholder="${esc(t('searchPh'))}">
        <select id="plStatusFilter" class="vq-mini-select">
          <option value="all" ${plState.status === 'all' ? 'selected' : ''}>${esc(t('allStatus'))}</option>
          <option value="published" ${plState.status === 'published' ? 'selected' : ''}>${esc(t('published'))}</option>
          <option value="draft" ${plState.status === 'draft' ? 'selected' : ''}>${esc(t('draft'))}</option>
          <option value="disabled" ${plState.status === 'disabled' ? 'selected' : ''}>${esc(t('disabled'))}</option>
        </select>
        <select id="plVisFilter" class="vq-mini-select">
          <option value="all" ${plState.visibility === 'all' ? 'selected' : ''}>${esc(t('allVis'))}</option>
          <option value="public" ${plState.visibility === 'public' ? 'selected' : ''}>public</option>
          <option value="unlisted" ${plState.visibility === 'unlisted' ? 'selected' : ''}>unlisted</option>
          <option value="private" ${plState.visibility === 'private' ? 'selected' : ''}>private</option>
        </select>
      </div>

      <div class="table-wrap">
        <table class="vq-table">
          <thead>
            <tr>
              <th>Playlist</th>
              <th>Owner</th>
              <th>Channels</th>
              <th>Status / Visibility</th>
              <th>Hits</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>${plRowsHtml}</tbody>
        </table>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap;">
        <small style="color:var(--muted)">Page ${esc(pag.page)} of ${esc(pag.totalPages)} · ${esc(fmtNum(pag.total))} playlists</small>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn sm" id="plPrevPageBtn" ${pag.page <= 1 ? 'disabled' : ''}>← Prev</button>
          <button type="button" class="btn sm" id="plNextPageBtn" ${pag.page >= pag.totalPages ? 'disabled' : ''}>Next →</button>
        </div>
      </div>
    </div>

    <div class="card vq-glass vq-section-gap">
      <div class="vq-card-head">
        <div class="vq-title-wrap">
          <span class="vq-head-ico cyan">📡</span>
          <div>
            <h3>${esc(t('recentTitle'))}</h3>
            <p>${esc(t('recentSub'))}</p>
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="vq-table">
          <thead>
            <tr>
              <th>Country</th>
              <th>Time (BDT / UTC)</th>
              <th>Target</th>
              <th>Playlist</th>
              <th>Host</th>
              <th>Cache</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>${recentRowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;

  bindPlaylistEvents(root);
}

function bindPlaylistEvents(root) {
  root.querySelectorAll('[data-pl-lang]').forEach((btn) => {
    btn.onclick = () => {
      plState.lang = btn.dataset.plLang === 'bn' ? 'bn' : 'en';
      try { localStorage.setItem('ipstv_playlists_lang', plState.lang); } catch (_) {}
      renderPlaylists();
    };
  });

  root.querySelectorAll('[data-pl-tz]').forEach((btn) => {
    btn.onclick = () => {
      plState.tzMode = btn.dataset.plTz === 'utc' ? 'utc' : 'bdt';
      renderPlaylists();
    };
  });

  const refBtn = document.getElementById('plRefreshBtn');
  if (refBtn) refBtn.onclick = () => loadPlaylistsOverview();

  const purgeAllBtn = document.getElementById('plPurgePlatformBtn');
  if (purgeAllBtn) {
    purgeAllBtn.onclick = async () => {
      purgeAllBtn.disabled = true;
      try {
        const res = await plState.apiFetch('/admin/playlists/moderate', {
          method: 'POST',
          body: { action: 'purge_platform_cache' }
        });
        if (!res.ok || !res.data?.ok) throw new Error(res.data?.error || 'Purge failed.');
        plState.toast('Platform /index.m3u edge & Redis caches purged.');
      } catch (err) {
        plState.toast(err.message || 'Purge failed.');
      } finally {
        purgeAllBtn.disabled = false;
      }
    };
  }

  const cfgForm = document.getElementById('plConfigForm');
  if (cfgForm) {
    cfgForm.onsubmit = async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('plSaveCfgBtn');
      if (saveBtn) saveBtn.disabled = true;
      try {
        const body = {
          platformFeedMode: document.getElementById('plFeedMode')?.value || 'default_merged',
          feedCacheTtlSec: Number(document.getElementById('plCacheTtl')?.value || 120),
          maxPlaylistsPerUser: Number(document.getElementById('plMaxPlaylists')?.value || 25),
          maxChannelsPerPlaylist: Number(document.getElementById('plMaxChannels')?.value || 2500),
          studioEnabled: Boolean(document.getElementById('plStudioEnabled')?.checked),
          includeSports: Boolean(document.getElementById('plSrcSports')?.checked),
          includeMain: Boolean(document.getElementById('plSrcMain')?.checked),
          includeMovies: Boolean(document.getElementById('plSrcMovies')?.checked),
          customOverrideUrl: document.getElementById('plOverrideUrl')?.value.trim() || '',
          extraChannelsM3u: document.getElementById('plExtraM3u')?.value || ''
        };
        const res = await plState.apiFetch('/admin/playlists/config', { method: 'POST', body });
        if (!res.ok || !res.data?.ok) throw new Error(res.data?.error || 'Could not save config.');
        plState.toast('PlayList configuration saved & edge cache cleared.');
        await loadPlaylistsOverview({ silent: true });
      } catch (err) {
        plState.toast(err.message || 'Config update failed.');
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    };
  }

  const searchEl = document.getElementById('plSearchInput');
  if (searchEl) {
    searchEl.oninput = () => {
      clearTimeout(plState.searchTimer);
      plState.searchTimer = setTimeout(() => {
        plState.search = searchEl.value.trim();
        plState.page = 1;
        loadPlaylistsOverview({ silent: true });
      }, 280);
    };
  }

  const statusSel = document.getElementById('plStatusFilter');
  if (statusSel) {
    statusSel.onchange = () => {
      plState.status = statusSel.value || 'all';
      plState.page = 1;
      loadPlaylistsOverview({ silent: true });
    };
  }

  const visSel = document.getElementById('plVisFilter');
  if (visSel) {
    visSel.onchange = () => {
      plState.visibility = visSel.value || 'all';
      plState.page = 1;
      loadPlaylistsOverview({ silent: true });
    };
  }

  const prevBtn = document.getElementById('plPrevPageBtn');
  if (prevBtn) {
    prevBtn.onclick = () => {
      if (plState.page > 1) {
        plState.page -= 1;
        loadPlaylistsOverview({ silent: true });
      }
    };
  }

  const nextBtn = document.getElementById('plNextPageBtn');
  if (nextBtn) {
    nextBtn.onclick = () => {
      plState.page += 1;
      loadPlaylistsOverview({ silent: true });
    };
  }

  root.querySelectorAll('[data-pl-act]').forEach((btn) => {
    btn.onclick = () => handleModerationAction(btn.dataset.plAct, btn.dataset.plId, btn);
  });
}

async function handleModerationAction(action, playlistId, btn) {
  if (!action || !playlistId) return;

  if (action === 'inspect') {
    btn.disabled = true;
    try {
      const res = await plState.apiFetch('/admin/playlists/moderate', {
        method: 'POST',
        body: { action: 'inspect', playlistId }
      });
      if (!res.ok || !res.data?.ok) throw new Error(res.data?.error || 'Inspect failed.');
      const p = res.data.playlist || {};
      const urls = p.urls || {};
      document.getElementById('modalCard')?.classList.add('modal-wide');
      plState.openModal(
        `Inspect: ${p.name || playlistId}`,
        `<div style="display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:12px;color:#93c5fd;">
            ID: <code>${esc(p.id)}</code> · Owner: <code>${esc(p.ownerEmail || p.ownerUid)}</code> · Channels: <strong>${esc(fmtNum(res.data.channelCount || 0))}</strong>
          </div>
          ${urls.m3u ? `<div class="field"><label>Primary M3U URL</label><input type="text" readonly value="${esc(urls.m3u)}"></div>` : ''}
          ${urls.pagesM3u ? `<div class="field"><label>Pages M3U URL</label><input type="text" readonly value="${esc(urls.pagesM3u)}"></div>` : ''}
          <div class="field">
            <label>Generated M3U Preview</label>
            <textarea readonly rows="12" style="font-family:monospace;font-size:11.5px;">${esc(res.data.m3uPreview || '#EXTM3U')}</textarea>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn primary" id="plInspectClose">Close</button>
          </div>
        </div>`
      );
      const closeBtn = document.getElementById('plInspectClose');
      if (closeBtn) closeBtn.onclick = plState.closeModal;
    } catch (err) {
      plState.toast(err.message || 'Could not inspect playlist.');
    } finally {
      btn.disabled = false;
    }
    return;
  }

  let reason = '';
  if (action === 'disable') {
    plState.openModal(
      'Disable Playlist',
      `<form id="plDisableForm" style="display:flex;flex-direction:column;gap:10px;">
        <p style="font-size:12.5px;margin:0;color:var(--muted);">Blocking playlist <code>${esc(playlistId)}</code> immediately stops public /p/${esc(playlistId)}/index.m3u delivery.</p>
        <div class="field"><label for="plDisableReason">Reason</label><input id="plDisableReason" required minlength="3" placeholder="Policy violation / broken stream report"></div>
        <div class="modal-actions">
          <button type="button" class="btn" id="plModCancel">Cancel</button>
          <button type="submit" class="btn danger">Disable Playlist</button>
        </div>
      </form>`
    );
    document.getElementById('plModCancel').onclick = plState.closeModal;
    document.getElementById('plDisableForm').onsubmit = async (e) => {
      e.preventDefault();
      reason = document.getElementById('plDisableReason').value.trim();
      plState.closeModal();
      await runModeratePost('disable', playlistId, reason);
    };
    return;
  }

  if (action === 'delete') {
    plState.openModal(
      'Delete Playlist Permanently',
      `<div style="display:flex;flex-direction:column;gap:12px;">
        <p style="font-size:12.5px;margin:0;color:#fca5a5;">Permanently delete playlist <code>${esc(playlistId)}</code> along with all channel chunks and version snapshots? This cannot be undone.</p>
        <div class="modal-actions">
          <button type="button" class="btn" id="plDelCancel">Cancel</button>
          <button type="button" class="btn danger" id="plDelConfirm">Delete Forever</button>
        </div>
      </div>`
    );
    document.getElementById('plDelCancel').onclick = plState.closeModal;
    document.getElementById('plDelConfirm').onclick = async () => {
      plState.closeModal();
      await runModeratePost('delete', playlistId, 'Admin permanent delete');
    };
    return;
  }

  btn.disabled = true;
  try {
    await runModeratePost(action, playlistId, reason);
  } finally {
    btn.disabled = false;
  }
}

async function runModeratePost(action, playlistId, reason = '') {
  try {
    const res = await plState.apiFetch('/admin/playlists/moderate', {
      method: 'POST',
      body: { action, playlistId, reason }
    });
    if (!res.ok || !res.data?.ok) throw new Error(res.data?.error || `Action ${action} failed.`);
    plState.toast(`Action "${action}" completed for ${playlistId}.`);
    await loadPlaylistsOverview({ silent: true });
  } catch (err) {
    plState.toast(err.message || `Action ${action} failed.`);
  }
}
