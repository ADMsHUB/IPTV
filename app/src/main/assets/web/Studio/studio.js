import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth,
  browserLocalPersistence,
  setPersistence,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const DEFAULT_API_BASE = 'https://ipxtv.xup.workers.dev';
const DEFAULT_LOGO = 'https://github.com/ABsUP.png';
const FIREBASE_BASE_CONFIG = {
  authDomain: 'livefyiptv.firebaseapp.com',
  projectId: 'gen-lang-client-0569752142',
  storageBucket: 'gen-lang-client-0569752142.firebasestorage.app',
  messagingSenderId: '393236362373',
  appId: '1:393236362373:web:bd930b5b9c1ff63bf725ec'
};

const I18N = {
  bn: {
    hero_title: 'নিজস্ব IPTV প্লেলিস্ট তৈরি ও পাবলিশ করুন',
    hero_sub: 'M3U / M3U8 ইমপোর্ট, চ্যানেল ও ক্যাটাগরি সাজানো, ভ্যালিডেশন, ভার্সন হিস্ট্রি এবং লাইভ শেয়ারেবল লিংক—সব এক স্টুডিওতে।',
    btn_community: 'কমিউনিটি প্লেলিস্ট',
    btn_account: 'অ্যাকাউন্ট',
    btn_signin: 'সাইন ইন করুন',
    loading_title: 'Playlist Studio লোড হচ্ছে…',
    guest_title: 'আপনার প্লেলিস্ট ক্লাউডে সংরক্ষণ ও পাবলিশ করতে সাইন ইন করুন',
    guest_desc: 'সাইন ইন করলে আপনি আনলিমিটেড ড্রাফট, M3U/M3U8 ইউআরএল পাবলিশিং, আনলিস্টেড শেয়ার টোকেন, এবং ভার্সন রোলব্যাক পাবেন।',
    open_web_player: 'WEB Player খুলুন',
    btn_new: 'নতুন প্লেলিস্ট',
    btn_clone: 'ক্লোন',
    btn_import: 'ইমপোর্ট',
    btn_validate: 'ভ্যালিডেট',
    btn_versions: 'ভার্সন',
    btn_publish: 'পাবলিশ ও শেয়ার',
    empty_pl_title: 'এখনো কোনো প্লেলিস্ট তৈরি করা হয়নি',
    empty_pl_sub: 'নতুন প্লেলিস্ট তৈরি করুন অথবা ফাইল/লিংক থেকে সরাসরি ইমপোর্ট করুন।',
    btn_create_first: 'প্রথম প্লেলিস্ট তৈরি করুন',
    cats_title: 'ক্যাটাগরি',
    filter_all: 'সব চ্যানেল',
    filter_enabled: 'সক্রিয়',
    filter_disabled: 'নিষ্ক্রিয়',
    filter_issues: 'ত্রুটি/সতর্কতা',
    btn_add_channel: 'চ্যানেল যোগ',
    inspector_playlist: 'প্লেলিস্ট সেটিংস',
    inspector_channel: 'চ্যানেল এডিটর',
    btn_playlist_meta: 'মেটাডেটা',
    lbl_pl_name: 'প্লেলিস্টের নাম *',
    lbl_pl_desc: 'বিবরণ',
    lbl_pl_epg: 'EPG XMLTV URL (ঐচ্ছিক)',
    lbl_pl_vis: 'ভিজিবিলিটি',
    btn_save_meta: 'সংরক্ষণ',
    btn_delete_pl: 'মুছুন',
    lbl_live_url: 'লাইভ M3U লিংক',
    lbl_ch_name: 'চ্যানেলের নাম *',
    lbl_ch_url: 'স্ট্রিম URL (.m3u8 / .mp4 / rtsp) *',
    lbl_ch_logo: 'লোগো URL (tvg-logo)',
    lbl_ch_group: 'ক্যাটাগরি (group-title)',
    lbl_ch_enabled: 'প্লেলিস্ট আউটপুটে সক্রিয় রাখুন',
    btn_save_ch: 'চ্যানেল সংরক্ষণ',
    comm_title: 'কমিউনিটি পাবলিক প্লেলিস্ট',
    comm_sub: 'ব্যবহারকারীদের তৈরি ও পাবলিশ করা পাবলিক M3U প্লেলিস্ট—ক্লোন করুন বা সরাসরি WEB/TG প্লেয়ারে চালান।'
  },
  en: {
    hero_title: 'Build & Publish Your Own IPTV Playlists',
    hero_sub: 'Import M3U/M3U8, organize categories & channels, validate feeds, restore versions, and share live stream URLs.',
    btn_community: 'Community Playlists',
    btn_account: 'Account',
    btn_signin: 'Sign In',
    loading_title: 'Loading Playlist Studio…',
    guest_title: 'Sign in to save & publish cloud IPTV playlists',
    guest_desc: 'Create drafts, publish live .m3u / .m3u8 URLs, generate unlisted share tokens, and restore version snapshots.',
    open_web_player: 'Open WEB Player',
    btn_new: 'New Playlist',
    btn_clone: 'Clone',
    btn_import: 'Import',
    btn_validate: 'Validate',
    btn_versions: 'Versions',
    btn_publish: 'Publish & Share',
    empty_pl_title: 'No custom playlists yet',
    empty_pl_sub: 'Create a starter playlist or import an existing .m3u / .m3u8 file or URL.',
    btn_create_first: 'Create First Playlist',
    cats_title: 'Categories',
    filter_all: 'All Channels',
    filter_enabled: 'Enabled',
    filter_disabled: 'Disabled',
    filter_issues: 'Errors / Warnings',
    btn_add_channel: 'Add Channel',
    inspector_playlist: 'Playlist Settings',
    inspector_channel: 'Channel Editor',
    btn_playlist_meta: 'Playlist Meta',
    lbl_pl_name: 'Playlist Name *',
    lbl_pl_desc: 'Description',
    lbl_pl_epg: 'EPG XMLTV URL (Optional)',
    lbl_pl_vis: 'Visibility',
    btn_save_meta: 'Save',
    btn_delete_pl: 'Delete',
    lbl_live_url: 'Live M3U Feed URL',
    lbl_ch_name: 'Channel Name *',
    lbl_ch_url: 'Stream URL (.m3u8 / .mp4 / rtsp) *',
    lbl_ch_logo: 'Logo URL (tvg-logo)',
    lbl_ch_group: 'Category (group-title)',
    lbl_ch_enabled: 'Include channel in published output',
    btn_save_ch: 'Save Channel',
    comm_title: 'Community Public Playlists',
    comm_sub: 'Browse published community M3U playlists — clone to your Studio or launch directly in WEB / TG.'
  }
};

const PAGE_SIZE = 30;
const Engine = () => window.ADMxTVPlaylistEngine;
const el = (id) => document.getElementById(id);

let lang = (() => {
  try { return localStorage.getItem('admxtv_studio_lang') === 'en' ? 'en' : 'bn'; } catch (_) { return 'bn'; }
})();
const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;

let apiBase = DEFAULT_API_BASE;
let auth = null;
let currentUser = null;

const state = {
  playlists: [],
  limits: { studioEnabled: true, maxPlaylistsPerUser: 25, maxChannelsPerPlaylist: 2500 },
  activeId: '',
  activePlaylist: null,
  channels: [],
  categories: [],
  validation: null,
  versions: [],
  selectedCategory: 'ALL',
  searchQuery: '',
  issueFilter: 'all',
  page: 1,
  selectedChannelIds: new Set(),
  editingChannelId: '',
  communityPlaylists: [],
  communitySearch: ''
};

let toastTimer = null;
let searchDebounce = null;
let commDebounce = null;
let draggedChannelId = '';

function escapeHtml(raw) {
  return String(raw == null ? '' : raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, kind = '') {
  const node = el('stToast');
  if (!node) return;
  node.textContent = msg;
  node.className = `st-toast show${kind ? ` ${kind}` : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 3200);
}

function applyLanguage(nextLang) {
  lang = nextLang === 'en' ? 'en' : 'bn';
  document.documentElement.lang = lang;
  try { localStorage.setItem('admxtv_studio_lang', lang); } catch (_) {}
  el('stLangBn').classList.toggle('active', lang === 'bn');
  el('stLangEn').classList.toggle('active', lang === 'en');
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const k = node.getAttribute('data-i18n');
    if (k) node.textContent = t(k);
  });
}

async function loadFirebaseWebConfig() {
  const candidates = [
    '../firebase-config.json',
    'https://ipxtv.xup.workers.dev/web-config',
    'https://admshub.github.io/IPTV/firebase-config.json'
  ];
  for (const url of candidates) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) continue;
      const json = await r.json();
      if (json && json.streakApiUrl) apiBase = String(json.streakApiUrl).replace(/\/+$/, '');
      if (json && /^AIza[0-9A-Za-z_-]{20,}$/.test(String(json.apiKey || '').trim())) {
        return { ...FIREBASE_BASE_CONFIG, ...json };
      }
    } catch (_) {}
  }
  return null;
}

async function apiFetch(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (currentUser) {
    const token = await currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${apiBase}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store'
  });
  const json = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || !json.ok) {
    const err = new Error(json.error || `HTTP ${res.status}`);
    err.payload = json;
    throw err;
  }
  return json;
}

function openModal(title, bodyHtml, onMount) {
  el('stModalTitle').textContent = title;
  el('stModalBody').innerHTML = bodyHtml;
  el('stModal').classList.remove('st-hidden');
  if (typeof onMount === 'function') onMount(el('stModalBody'));
}

function closeModal() {
  el('stModal').classList.add('st-hidden');
  el('stModalBody').innerHTML = '';
}

function getFilteredChannels() {
  const cat = state.selectedCategory;
  const q = state.searchQuery.trim().toLowerCase();
  const filter = state.issueFilter;
  const issuesMap = (state.validation && state.validation.itemIssues) || {};

  return state.channels.filter((ch) => {
    if (cat !== 'ALL') {
      if (String(ch.groupTitle || 'Uncategorized').toLowerCase() !== cat.toLowerCase()) return false;
    }
    if (filter === 'enabled' && ch.enabled === false) return false;
    if (filter === 'disabled' && ch.enabled !== false) return false;
    if (filter === 'issues' && !(issuesMap[ch.id] && issuesMap[ch.id].length > 0)) return false;
    if (q) {
      const hay = `${ch.name || ''} ${ch.groupTitle || ''} ${ch.streamUrl || ''} ${ch.tvgId || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderTopBar() {
  const select = el('stPlaylistSelect');
  select.innerHTML = state.playlists.map((p) => (
    `<option value="${escapeHtml(p.id)}" ${p.id === state.activeId ? 'selected' : ''}>${escapeHtml(p.name)} (${p.channelCount || 0})</option>`
  )).join('');

  el('stQuotaPill').textContent = `${state.playlists.length} / ${state.limits.maxPlaylistsPerUser}`;
  const pl = state.activePlaylist;
  if (!pl) {
    el('stNoPlaylistsState').classList.remove('st-hidden');
    el('stEditorGrid').classList.add('st-hidden');
    return;
  }
  el('stNoPlaylistsState').classList.add('st-hidden');
  el('stEditorGrid').classList.remove('st-hidden');

  const statusPill = el('stStatusPill');
  statusPill.textContent = String(pl.status || 'draft').toUpperCase();
  statusPill.className = `st-pill ${pl.status === 'published' ? 'ok' : pl.status === 'disabled' ? 'err' : 'warn'}`;

  el('stVisPill').textContent = String(pl.visibility || 'private').toUpperCase();
  el('stVerPill').textContent = `v${pl.version || 1}`;
}

function renderCategories() {
  const container = el('stCategoryList');
  const datalist = el('stCategoryDatalist');
  const counts = new Map();
  for (const ch of state.channels) {
    const g = ch.groupTitle || 'Uncategorized';
    counts.set(g.toLowerCase(), (counts.get(g.toLowerCase()) || 0) + 1);
  }

  const allCats = Engine().deriveCategoriesFromChannels(state.categories, state.channels);
  state.categories = allCats;

  datalist.innerHTML = allCats.map((c) => `<option value="${escapeHtml(c.name)}"></option>`).join('');

  let html = `
    <div class="st-cat-item ${state.selectedCategory === 'ALL' ? 'active' : ''}" data-cat="ALL" role="button" tabindex="0">
      <span class="st-cat-name">All Channels</span>
      <span class="st-cat-count">${state.channels.length}</span>
    </div>
  `;

  html += allCats.map((c) => {
    const cnt = counts.get(c.name.toLowerCase()) || 0;
    const active = state.selectedCategory.toLowerCase() === c.name.toLowerCase();
    return `
      <div class="st-cat-item ${active ? 'active' : ''}" data-cat="${escapeHtml(c.name)}" role="button" tabindex="0">
        <span class="st-cat-name">${escapeHtml(c.name)}</span>
        <span class="st-cat-count">${cnt}</span>
        ${c.name !== 'Uncategorized' ? `
          <span class="st-cat-tools">
            <button type="button" class="st-icon-btn" style="min-width:34px;min-height:34px;" data-cat-edit="${escapeHtml(c.name)}" aria-label="Rename category ${escapeHtml(c.name)}"><i class="fas fa-pen"></i></button>
            <button type="button" class="st-icon-btn" style="min-width:34px;min-height:34px;" data-cat-del="${escapeHtml(c.name)}" aria-label="Remove category ${escapeHtml(c.name)}"><i class="fas fa-times"></i></button>
          </span>
        ` : ''}
      </div>
    `;
  }).join('');

  container.innerHTML = html;

  container.querySelectorAll('.st-cat-item').forEach((item) => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('[data-cat-edit]') || e.target.closest('[data-cat-del]')) return;
      state.selectedCategory = item.dataset.cat || 'ALL';
      state.page = 1;
      renderCategories();
      renderChannels();
    });
  });

  container.querySelectorAll('[data-cat-edit]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const oldName = btn.dataset.catEdit;
      openRenameCategoryModal(oldName);
    });
  });

  container.querySelectorAll('[data-cat-del]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const name = btn.dataset.catDel;
      try {
        const res = await apiFetch(`/api/playlists/${state.activeId}/channels`, {
          method: 'POST',
          body: { action: 'delete_category', name }
        });
        applyChannelMutationResponse(res);
        if (state.selectedCategory.toLowerCase() === name.toLowerCase()) state.selectedCategory = 'ALL';
        showToast(lang === 'bn' ? 'ক্যাটাগরি সরানো হয়েছে (চ্যানেল সুরক্ষিত আছে)।' : 'Category deleted (channels moved to Uncategorized).', 'ok');
      } catch (err) {
        showToast(err.message, 'err');
      }
    });
  });
}

function renderChannels() {
  const listEl = el('stChannelList');
  const filtered = getFilteredChannels();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (state.page > totalPages) state.page = totalPages;
  const start = (state.page - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);
  const issuesMap = (state.validation && state.validation.itemIssues) || {};

  el('stPageInfoLbl').textContent = `Page ${state.page} / ${totalPages} (${filtered.length} channels)`;
  el('stPrevPageBtn').disabled = state.page <= 1;
  el('stNextPageBtn').disabled = state.page >= totalPages;

  const selectedCount = state.selectedChannelIds.size;
  el('stSelectedCountLbl').textContent = `${selectedCount} selected`;
  el('stBulkEnableBtn').disabled = selectedCount === 0;
  el('stBulkDisableBtn').disabled = selectedCount === 0;
  el('stBulkMoveBtn').disabled = selectedCount === 0;
  el('stBulkDeleteBtn').disabled = selectedCount === 0;
  el('stSelectPageChk').checked = pageItems.length > 0 && pageItems.every((c) => state.selectedChannelIds.has(c.id));

  if (pageItems.length === 0) {
    listEl.innerHTML = `
      <div class="st-center" style="padding:28px 12px;">
        <p class="st-muted">${lang === 'bn' ? 'কোনো চ্যানেল পাওয়া যায়নি। উপরে "চ্যানেল যোগ" বা "ইমপোর্ট" ব্যবহার করুন।' : 'No channels match. Use Add Channel or Import.'}</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = pageItems.map((ch) => {
    const isSel = state.editingChannelId === ch.id;
    const issues = issuesMap[ch.id] || [];
    const hasErr = issues.some((x) => x.level === 'error');
    const logo = ch.logoUrl || DEFAULT_LOGO;
    return `
      <div class="st-ch-row ${isSel ? 'selected' : ''} ${ch.enabled === false ? 'disabled' : ''}" data-ch-id="${escapeHtml(ch.id)}" draggable="true">
        <input type="checkbox" class="st-ch-chk" data-chk-id="${escapeHtml(ch.id)}" ${state.selectedChannelIds.has(ch.id) ? 'checked' : ''} aria-label="Select ${escapeHtml(ch.name)}">
        <img src="${escapeHtml(logo)}" alt="" class="st-ch-logo" onerror="this.src='${DEFAULT_LOGO}'">
        <div class="st-ch-main">
          <div class="st-ch-title-row">
            <strong>${escapeHtml(ch.name)}</strong>
            <span class="st-pill">${escapeHtml(ch.groupTitle || 'Uncategorized')}</span>
            ${ch.enabled === false ? '<span class="st-pill warn">DISABLED</span>' : ''}
            ${hasErr ? '<span class="st-pill err">ERR</span>' : (issues.length ? '<span class="st-pill warn">WARN</span>' : '')}
          </div>
          <div class="st-ch-url">${escapeHtml(ch.streamUrl)}</div>
        </div>
        <div class="st-ch-actions">
          <button type="button" class="st-icon-btn" data-move="up" data-id="${escapeHtml(ch.id)}" aria-label="Move up"><i class="fas fa-arrow-up"></i></button>
          <button type="button" class="st-icon-btn" data-move="down" data-id="${escapeHtml(ch.id)}" aria-label="Move down"><i class="fas fa-arrow-down"></i></button>
          <button type="button" class="st-icon-btn" data-toggle="${escapeHtml(ch.id)}" aria-label="Toggle enabled"><i class="fas ${ch.enabled === false ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.st-ch-row').forEach((row) => {
    const cid = row.dataset.chId;
    row.addEventListener('click', (e) => {
      if (e.target.closest('input[type="checkbox"]') || e.target.closest('button')) return;
      openChannelInspector(cid);
    });
    row.addEventListener('dragstart', () => { draggedChannelId = cid; });
    row.addEventListener('dragover', (e) => { e.preventDefault(); });
    row.addEventListener('drop', async (e) => {
      e.preventDefault();
      if (!draggedChannelId || draggedChannelId === cid) return;
      await moveChannelBefore(draggedChannelId, cid);
      draggedChannelId = '';
    });
  });

  listEl.querySelectorAll('.st-ch-chk').forEach((chk) => {
    chk.addEventListener('change', () => {
      const id = chk.dataset.chkId;
      if (chk.checked) state.selectedChannelIds.add(id);
      else state.selectedChannelIds.delete(id);
      renderChannels();
    });
  });

  listEl.querySelectorAll('[data-move]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await nudgeChannel(btn.dataset.id, btn.dataset.move === 'up' ? -1 : 1);
    });
  });

  listEl.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const cid = btn.dataset.toggle;
      const target = state.channels.find((c) => c.id === cid);
      if (!target) return;
      try {
        const res = await apiFetch(`/api/channels/${cid}`, {
          method: 'PATCH',
          body: { playlistId: state.activeId, enabled: target.enabled === false }
        });
        applyChannelMutationResponse(res);
      } catch (err) {
        showToast(err.message, 'err');
      }
    });
  });
}

function renderInspector() {
  const pl = state.activePlaylist;
  if (!pl) return;
  const ch = state.editingChannelId ? state.channels.find((c) => c.id === state.editingChannelId) : null;

  if (ch) {
    el('stInspectorTitle').innerHTML = `<i class="fas fa-tv" aria-hidden="true"></i> <span>${escapeHtml(t('inspector_channel'))}</span>`;
    el('stBackToPlaylistMetaBtn').classList.remove('st-hidden');
    el('stPlaylistMetaForm').classList.add('st-hidden');
    el('stChannelForm').classList.remove('st-hidden');
    el('stChId').value = ch.id;
    el('stChName').value = ch.name || '';
    el('stChUrl').value = ch.streamUrl || '';
    el('stChLogo').value = ch.logoUrl || '';
    el('stChGroup').value = ch.groupTitle || 'Uncategorized';
    el('stChTvgId').value = ch.tvgId || '';
    el('stChLang').value = ch.language || '';
    el('stChCountry').value = ch.country || '';
    el('stChEnabled').checked = ch.enabled !== false;
  } else {
    el('stInspectorTitle').innerHTML = `<i class="fas fa-sliders" aria-hidden="true"></i> <span>${escapeHtml(t('inspector_playlist'))}</span>`;
    el('stBackToPlaylistMetaBtn').classList.add('st-hidden');
    el('stPlaylistMetaForm').classList.remove('st-hidden');
    el('stChannelForm').classList.add('st-hidden');
    el('stMetaName').value = pl.name || '';
    el('stMetaDesc').value = pl.description || '';
    el('stMetaEpg').value = pl.epgUrl || '';
    el('stMetaVisibility').value = pl.visibility || 'private';
    const feedUrl = (pl.urls && pl.urls.m3u) || `https://axtv.xup.workers.dev/p/${pl.id}/index.m3u`;
    el('stLiveM3uText').textContent = feedUrl;
    el('stOpenInWebBtn').href = `../WEB/?playlist=${encodeURIComponent(feedUrl)}&name=${encodeURIComponent(pl.name || 'Custom')}`;
    el('stOpenInTgBtn').href = `../TG/?playlist=${encodeURIComponent(feedUrl)}&name=${encodeURIComponent(pl.name || 'Custom')}`;
  }
}

function openChannelInspector(channelId) {
  state.editingChannelId = channelId;
  renderChannels();
  renderInspector();
}

function applyChannelMutationResponse(res) {
  if (Array.isArray(res.channels)) state.channels = res.channels;
  if (Array.isArray(res.categories)) state.categories = res.categories;
  if (res.validation) state.validation = res.validation;
  const idx = state.playlists.findIndex((p) => p.id === state.activeId);
  if (idx >= 0 && state.activePlaylist) {
    state.activePlaylist.channelCount = state.channels.length;
    state.playlists[idx].channelCount = state.channels.length;
  }
  renderTopBar();
  renderCategories();
  renderChannels();
  renderInspector();
}

async function moveChannelBefore(sourceId, targetId) {
  const list = state.channels.slice();
  const sIdx = list.findIndex((c) => c.id === sourceId);
  const tIdx = list.findIndex((c) => c.id === targetId);
  if (sIdx < 0 || tIdx < 0) return;
  const [moved] = list.splice(sIdx, 1);
  list.splice(tIdx, 0, moved);
  const orderedIds = list.map((c) => c.id);
  try {
    const res = await apiFetch(`/api/playlists/${state.activeId}/channels`, {
      method: 'POST',
      body: { action: 'reorder', orderedIds }
    });
    applyChannelMutationResponse(res);
  } catch (err) {
    showToast(err.message, 'err');
  }
}

async function nudgeChannel(channelId, delta) {
  const idx = state.channels.findIndex((c) => c.id === channelId);
  if (idx < 0) return;
  const nextIdx = Math.max(0, Math.min(state.channels.length - 1, idx + delta));
  if (nextIdx === idx) return;
  const list = state.channels.slice();
  const [item] = list.splice(idx, 1);
  list.splice(nextIdx, 0, item);
  try {
    const res = await apiFetch(`/api/playlists/${state.activeId}/channels`, {
      method: 'POST',
      body: { action: 'reorder', orderedIds: list.map((c) => c.id) }
    });
    applyChannelMutationResponse(res);
  } catch (err) {
    showToast(err.message, 'err');
  }
}

async function loadActivePlaylist(id) {
  if (!id) return;
  state.activeId = id;
  state.editingChannelId = '';
  state.selectedChannelIds.clear();
  state.selectedCategory = 'ALL';
  state.page = 1;
  try {
    const res = await apiFetch(`/api/playlists/${id}`);
    state.activePlaylist = res.playlist;
    state.channels = res.channels || [];
    state.categories = res.categories || [];
    state.validation = res.validation || null;
    state.versions = res.versions || [];
    renderTopBar();
    renderCategories();
    renderChannels();
    renderInspector();
  } catch (err) {
    showToast(err.message, 'err');
  }
}

async function loadUserStudio() {
  try {
    const res = await apiFetch('/api/playlists');
    state.playlists = res.playlists || [];
    state.limits = res.limits || state.limits;
    if (state.playlists.length > 0) {
      const targetId = state.playlists.some((p) => p.id === state.activeId) ? state.activeId : state.playlists[0].id;
      await loadActivePlaylist(targetId);
    } else {
      state.activeId = '';
      state.activePlaylist = null;
      state.channels = [];
      renderTopBar();
    }
  } catch (err) {
    showToast(err.message, 'err');
  }
}

async function loadCommunityPlaylists() {
  try {
    const q = encodeURIComponent(state.communitySearch.trim());
    const res = await fetch(`${apiBase}/api/playlists/public?limit=24${q ? `&search=${q}` : ''}`, { cache: 'no-store' });
    const json = await res.json();
    state.communityPlaylists = Array.isArray(json.playlists) ? json.playlists : [];
    renderCommunityGrid();
  } catch (_) {}
}

function renderCommunityGrid() {
  const grid = el('stCommunityGrid');
  if (!state.communityPlaylists.length) {
    grid.innerHTML = `<p class="st-muted">${lang === 'bn' ? 'এখনো কোনো পাবলিক প্লেলিস্ট পাবলিশ হয়নি। প্রথম প্লেলিস্ট পাবলিশ করুন!' : 'No public community playlists published yet.'}</p>`;
    return;
  }
  grid.innerHTML = state.communityPlaylists.map((p) => {
    const feedUrl = (p.urls && p.urls.m3u) || `https://axtv.xup.workers.dev/p/${p.id}/index.m3u`;
    const webHref = `../WEB/?playlist=${encodeURIComponent(feedUrl)}&name=${encodeURIComponent(p.name)}`;
    return `
      <article class="st-comm-card">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <strong style="font-size:15px;">${escapeHtml(p.name)}</strong>
            ${p.featured ? '<span class="st-pill cyan">FEATURED</span>' : ''}
          </div>
          <p class="st-muted">${escapeHtml(p.description || 'Community IPTV playlist')}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <span class="st-pill ok">${p.enabledCount || p.channelCount || 0} ch</span>
            <span class="st-pill">${p.hitCount || 0} hits</span>
          </div>
        </div>
        <div class="st-row-actions">
          <button type="button" class="st-btn secondary compact" data-comm-copy="${escapeHtml(feedUrl)}"><i class="far fa-copy"></i> M3U</button>
          <a href="${webHref}" class="st-btn primary compact" target="_blank" rel="noopener noreferrer"><i class="fas fa-play"></i> WEB</a>
          ${currentUser ? `<button type="button" class="st-btn secondary compact" data-comm-clone="${escapeHtml(p.id)}"><i class="far fa-clone"></i> Clone</button>` : ''}
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-comm-copy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.dataset.commCopy);
      showToast(lang === 'bn' ? 'M3U লিংক কপি হয়েছে!' : 'M3U URL copied!', 'ok');
    });
  });

  grid.querySelectorAll('[data-comm-clone]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiFetch(`/api/playlists/${btn.dataset.commClone}/clone`, { method: 'POST', body: {} });
        await loadUserStudio();
        await loadActivePlaylist(res.playlist.id);
        showToast(lang === 'bn' ? 'প্লেলিস্ট ক্লোন হয়েছে!' : 'Playlist cloned to your Studio!', 'ok');
      } catch (err) {
        showToast(err.message, 'err');
      }
    });
  });
}

function openCreatePlaylistModal() {
  openModal(
    lang === 'bn' ? 'নতুন প্লেলিস্ট তৈরি করুন' : 'Create New Playlist',
    `
      <form id="stNewPlForm" class="st-form">
        <div class="st-field">
          <label for="stNewPlName">${escapeHtml(t('lbl_pl_name'))}</label>
          <input type="text" id="stNewPlName" class="st-input" placeholder="Bangla Sports & News" required>
        </div>
        <div class="st-field">
          <label for="stNewPlDesc">${escapeHtml(t('lbl_pl_desc'))}</label>
          <textarea id="stNewPlDesc" class="st-input" rows="2"></textarea>
        </div>
        <div class="st-field">
          <label for="stNewPlVis">${escapeHtml(t('lbl_pl_vis'))}</label>
          <select id="stNewPlVis" class="st-select">
            <option value="public">Public</option>
            <option value="unlisted">Unlisted (Token Link)</option>
            <option value="private" selected>Private</option>
          </select>
        </div>
        <div class="st-row-actions">
          <button type="submit" class="st-btn primary"><i class="fas fa-plus"></i> ${escapeHtml(t('btn_new'))}</button>
        </div>
      </form>
    `,
    (box) => {
      box.querySelector('#stNewPlForm').onsubmit = async (e) => {
        e.preventDefault();
        try {
          const res = await apiFetch('/api/playlists', {
            method: 'POST',
            body: {
              name: box.querySelector('#stNewPlName').value.trim(),
              description: box.querySelector('#stNewPlDesc').value.trim(),
              visibility: box.querySelector('#stNewPlVis').value
            }
          });
          closeModal();
          await loadUserStudio();
          await loadActivePlaylist(res.playlist.id);
          showToast(lang === 'bn' ? 'প্লেলিস্ট তৈরি হয়েছে!' : 'Playlist created!', 'ok');
        } catch (err) {
          showToast(err.message, 'err');
        }
      };
    }
  );
}

function openAddChannelModal() {
  openModal(
    lang === 'bn' ? 'নতুন চ্যানেল যোগ করুন' : 'Add New Channel',
    `
      <form id="stNewChForm" class="st-form">
        <div class="st-field"><label>Channel Name *</label><input type="text" id="mChName" class="st-input" required></div>
        <div class="st-field"><label>Stream URL *</label><input type="url" id="mChUrl" class="st-input" placeholder="https://example.com/live.m3u8" required></div>
        <div class="st-two-inputs">
          <div class="st-field"><label>Category</label><input type="text" id="mChGroup" class="st-input" value="${state.selectedCategory !== 'ALL' ? escapeHtml(state.selectedCategory) : 'Live TV'}"></div>
          <div class="st-field"><label>Logo URL</label><input type="url" id="mChLogo" class="st-input" placeholder="https://..."></div>
        </div>
        <div class="st-row-actions"><button type="submit" class="st-btn primary"><i class="fas fa-plus"></i> Add Channel</button></div>
      </form>
    `,
    (box) => {
      box.querySelector('#stNewChForm').onsubmit = async (e) => {
        e.preventDefault();
        try {
          const res = await apiFetch(`/api/playlists/${state.activeId}/channels`, {
            method: 'POST',
            body: {
              action: 'add',
              name: box.querySelector('#mChName').value.trim(),
              streamUrl: box.querySelector('#mChUrl').value.trim(),
              groupTitle: box.querySelector('#mChGroup').value.trim() || 'Uncategorized',
              logoUrl: box.querySelector('#mChLogo').value.trim()
            }
          });
          closeModal();
          applyChannelMutationResponse(res);
          showToast(lang === 'bn' ? 'চ্যানেল যোগ হয়েছে!' : 'Channel added!', 'ok');
        } catch (err) {
          showToast(err.message, 'err');
        }
      };
    }
  );
}

function openRenameCategoryModal(oldName) {
  openModal(
    lang === 'bn' ? 'ক্যাটাগরি রিনেম করুন' : 'Rename Category',
    `
      <form id="stCatRenForm" class="st-form">
        <div class="st-field"><label>New Category Name *</label><input type="text" id="mCatToName" class="st-input" value="${escapeHtml(oldName)}" required></div>
        <button type="submit" class="st-btn primary">Update</button>
      </form>
    `,
    (box) => {
      box.querySelector('#stCatRenForm').onsubmit = async (e) => {
        e.preventDefault();
        const toName = box.querySelector('#mCatToName').value.trim();
        try {
          const res = await apiFetch(`/api/playlists/${state.activeId}/channels`, {
            method: 'POST',
            body: { action: 'rename_category', fromName: oldName, toName }
          });
          closeModal();
          state.selectedCategory = toName;
          applyChannelMutationResponse(res);
          showToast(lang === 'bn' ? 'ক্যাটাগরি আপডেট হয়েছে!' : 'Category renamed!', 'ok');
        } catch (err) {
          showToast(err.message, 'err');
        }
      };
    }
  );
}

function openImportModal() {
  let previewChannels = [];
  let rawSourceText = '';
  let resolvedSourceUrl = '';

  openModal(
    lang === 'bn' ? 'M3U / M3U8 ইমপোর্ট সেন্টার' : 'M3U / M3U8 Import Center',
    `
      <div class="st-form">
        <div class="st-two-inputs">
          <div class="st-field">
            <label>Upload .m3u / .m3u8 File</label>
            <input type="file" id="impFile" class="st-input" accept=".m3u,.m3u8,.txt">
          </div>
          <div class="st-field">
            <label>Or Fetch Public URL (SSRF-Safe)</label>
            <div style="display:flex;gap:8px;">
              <input type="url" id="impUrl" class="st-input" placeholder="https://.../playlist.m3u">
              <button type="button" class="st-btn secondary compact" id="impFetchUrlBtn">Fetch</button>
            </div>
          </div>
        </div>
        <div class="st-field">
          <label>Or Paste Raw M3U / Stream Lines</label>
          <textarea id="impRawText" class="st-input" rows="5" placeholder="#EXTM3U&#10;#EXTINF:-1 group-title=&quot;Sports&quot;,T Sports&#10;https://example.com/tsports.m3u8"></textarea>
        </div>
        <div class="st-row-actions">
          <button type="button" class="st-btn secondary" id="impPreviewBtn"><i class="fas fa-eye"></i> Preview Channels</button>
          <select id="impMode" class="st-select compact">
            <option value="merge">Merge (Skip Duplicate URLs)</option>
            <option value="append">Append All</option>
            <option value="replace">Replace Playlist Channels</option>
          </select>
          <button type="button" class="st-btn primary" id="impApplyBtn" disabled><i class="fas fa-check"></i> Import Selected</button>
        </div>
        <div id="impSummary" class="st-muted"></div>
        <div id="impPreviewList" class="st-preview-list st-hidden"></div>
      </div>
    `,
    (box) => {
      const renderPreview = (parsed) => {
        previewChannels = parsed.channels || [];
        const warnCount = (parsed.warnings || []).length;
        box.querySelector('#impSummary').innerHTML = `Parsed <strong>${previewChannels.length}</strong> channels • ${warnCount} warning(s)`;
        const list = box.querySelector('#impPreviewList');
        list.classList.remove('st-hidden');
        list.innerHTML = previewChannels.slice(0, 200).map((c, idx) => `
          <label class="st-preview-item">
            <input type="checkbox" class="imp-chk" value="${escapeHtml(c.id)}" checked>
            <strong>${idx + 1}. ${escapeHtml(c.name)}</strong>
            <span class="st-pill">${escapeHtml(c.groupTitle)}</span>
            <span class="st-muted" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(c.streamUrl)}</span>
          </label>
        `).join('');
        box.querySelector('#impApplyBtn').disabled = previewChannels.length === 0;
      };

      box.querySelector('#impFile').onchange = async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        rawSourceText = await f.text();
        resolvedSourceUrl = '';
        box.querySelector('#impRawText').value = rawSourceText.slice(0, 250000);
        const parsed = Engine().parseM3U(rawSourceText, { maxChannels: state.limits.maxChannelsPerPlaylist });
        renderPreview(parsed);
      };

      box.querySelector('#impPreviewBtn').onclick = () => {
        rawSourceText = box.querySelector('#impRawText').value;
        resolvedSourceUrl = '';
        const parsed = Engine().parseM3U(rawSourceText, { maxChannels: state.limits.maxChannelsPerPlaylist });
        renderPreview(parsed);
      };

      box.querySelector('#impFetchUrlBtn').onclick = async () => {
        const sourceUrl = box.querySelector('#impUrl').value.trim();
        if (!sourceUrl) return;
        try {
          box.querySelector('#impSummary').textContent = 'Fetching remote playlist...';
          const res = await apiFetch(`/api/playlists/${state.activeId}/import`, {
            method: 'POST',
            body: { mode: 'preview', sourceUrl }
          });
          rawSourceText = '';
          resolvedSourceUrl = sourceUrl;
          renderPreview(res);
        } catch (err) {
          box.querySelector('#impSummary').textContent = err.message;
        }
      };

      box.querySelector('#impApplyBtn').onclick = async () => {
        const checked = Array.from(box.querySelectorAll('.imp-chk:checked')).map((i) => i.value);
        const mode = box.querySelector('#impMode').value;
        const body = { mode };
        if (rawSourceText.trim()) body.rawText = rawSourceText;
        else body.sourceUrl = resolvedSourceUrl;
        if (previewChannels.length <= 200) body.selectedIds = checked;

        try {
          const res = await apiFetch(`/api/playlists/${state.activeId}/import`, { method: 'POST', body });
          closeModal();
          applyChannelMutationResponse(res);
          showToast(lang === 'bn' ? `${res.addedCount || res.channels.length}টি চ্যানেল ইমপোর্ট সম্পন্ন!` : 'Import completed!', 'ok');
        } catch (err) {
          showToast(err.message, 'err');
        }
      };
    }
  );
}

async function openValidateModal() {
  try {
    const res = await apiFetch(`/api/playlists/${state.activeId}/validate`, { method: 'POST', body: {} });
    state.validation = res.validation;
    renderChannels();
    const v = res.validation;
    const s = v.summary || {};
    const listHtml = [
      ...(v.errors || []).map((x) => `<div class="st-preview-item"><span class="st-pill err">ERR</span><span>${escapeHtml(x.message)}</span></div>`),
      ...(v.warnings || []).map((x) => `<div class="st-preview-item"><span class="st-pill warn">WARN</span><span>${escapeHtml(x.message)}</span></div>`)
    ].join('') || `<div class="st-preview-item"><span class="st-pill ok">PASS</span><span>Zero validation issues found!</span></div>`;

    openModal(
      lang === 'bn' ? 'প্লেলিস্ট ভ্যালিডেশন রিপোর্ট' : 'Playlist Preflight Validator',
      `
        <div class="st-status-strip">
          <span class="st-pill ok">Enabled: ${s.enabledCount || 0}</span>
          <span class="st-pill ${s.errorCount ? 'err' : 'ok'}">Errors: ${s.errorCount || 0}</span>
          <span class="st-pill ${s.warningCount ? 'warn' : 'ok'}">Warnings: ${s.warningCount || 0}</span>
          <span class="st-pill">Duplicate URLs: ${s.duplicateUrlsCount || 0}</span>
        </div>
        <div class="st-preview-list">${listHtml}</div>
      `
    );
  } catch (err) {
    showToast(err.message, 'err');
  }
}

function openPublishModal() {
  const pl = state.activePlaylist;
  if (!pl) return;
  openModal(
    lang === 'bn' ? 'পাবলিশ ও শেয়ার' : 'Publish & Share Playlist',
    `
      <form id="stPubForm" class="st-form">
        <div class="st-field">
          <label>Visibility</label>
          <select id="pubVis" class="st-select">
            <option value="public" ${pl.visibility === 'public' ? 'selected' : ''}>Public (Live URL + Community Directory)</option>
            <option value="unlisted" ${pl.visibility === 'unlisted' ? 'selected' : ''}>Unlisted (Only people with ?token= URL)</option>
            <option value="private" ${pl.visibility === 'private' ? 'selected' : ''}>Private (Owner Auth Token Required)</option>
          </select>
        </div>
        <div class="st-field">
          <label>Release Note (Version Snapshot)</label>
          <input type="text" id="pubNote" class="st-input" placeholder="Added Sports & HD channels">
        </div>
        <label class="st-toggle-line">
          <input type="checkbox" id="pubRegenToken">
          <span>Regenerate Secret Share Token (for Unlisted links)</span>
        </label>
        <div class="st-row-actions">
          <button type="submit" class="st-btn publish"><i class="fas fa-rocket"></i> Publish v${(pl.version || 1) + (pl.publishedAtMs ? 1 : 0)}</button>
        </div>
        <div id="pubResultBox" class="st-url-box ${pl.status === 'published' ? '' : 'st-hidden'}">
          <small class="st-muted">Live Feed (.m3u)</small>
          <div class="st-code-row">
            <code id="pubM3uOut">${escapeHtml((pl.urls && pl.urls.m3u) || '')}</code>
            <button type="button" class="st-icon-btn" id="pubCopyM3uBtn"><i class="far fa-copy"></i></button>
          </div>
          <small class="st-muted" style="display:block;margin-top:8px;">HLS Alias (.m3u8)</small>
          <div class="st-code-row">
            <code id="pubM3u8Out">${escapeHtml((pl.urls && pl.urls.m3u8) || '')}</code>
            <button type="button" class="st-icon-btn" id="pubCopyM3u8Btn"><i class="far fa-copy"></i></button>
          </div>
        </div>
      </form>
    `,
    (box) => {
      const bindCopies = () => {
        box.querySelector('#pubCopyM3uBtn').onclick = () => {
          navigator.clipboard.writeText(box.querySelector('#pubM3uOut').textContent);
          showToast('M3U URL copied!', 'ok');
        };
        box.querySelector('#pubCopyM3u8Btn').onclick = () => {
          navigator.clipboard.writeText(box.querySelector('#pubM3u8Out').textContent);
          showToast('M3U8 URL copied!', 'ok');
        };
      };
      bindCopies();
      box.querySelector('#stPubForm').onsubmit = async (e) => {
        e.preventDefault();
        try {
          const res = await apiFetch(`/api/playlists/${state.activeId}/publish`, {
            method: 'POST',
            body: {
              visibility: box.querySelector('#pubVis').value,
              note: box.querySelector('#pubNote').value.trim(),
              regenerateToken: box.querySelector('#pubRegenToken').checked
            }
          });
          state.activePlaylist = res.playlist;
          box.querySelector('#pubM3uOut').textContent = res.playlist.urls.m3u;
          box.querySelector('#pubM3u8Out').textContent = res.playlist.urls.m3u8;
          box.querySelector('#pubResultBox').classList.remove('st-hidden');
          renderTopBar();
          renderInspector();
          loadCommunityPlaylists();
          showToast(lang === 'bn' ? 'প্লেলিস্ট সফলভাবে পাবলিশ হয়েছে!' : 'Playlist published live!', 'ok');
        } catch (err) {
          showToast(err.message, 'err');
        }
      };
    }
  );
}

async function openVersionsModal() {
  try {
    const res = await apiFetch(`/api/playlists/${state.activeId}/versions`);
    const vers = res.versions || [];
    openModal(
      lang === 'bn' ? 'ভার্সন হিস্ট্রি ও রোলব্যাক' : 'Version History & Rollback',
      vers.length ? `
        <div class="st-preview-list" style="max-height:380px;">
          ${vers.map((v) => `
            <div class="st-preview-item" style="justify-content:space-between;">
              <div>
                <strong>v${v.version} — ${escapeHtml(v.name)}</strong>
                <div class="st-muted">${v.enabledCount}/${v.channelCount} ch • ${escapeHtml(v.note || '')}</div>
              </div>
              <button type="button" class="st-btn secondary compact" data-restore-ver="${v.version}">Restore</button>
            </div>
          `).join('')}
        </div>
      ` : '<p class="st-muted">Publish at least once to create version snapshots.</p>',
      (box) => {
        box.querySelectorAll('[data-restore-ver]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            try {
              const r = await apiFetch(`/api/playlists/${state.activeId}/restore/${btn.dataset.restoreVer}`, { method: 'POST', body: {} });
              closeModal();
              state.activePlaylist = r.playlist;
              applyChannelMutationResponse(r);
              showToast(`Restored snapshot v${btn.dataset.restoreVer}!`, 'ok');
            } catch (err) {
              showToast(err.message, 'err');
            }
          });
        });
      }
    );
  } catch (err) {
    showToast(err.message, 'err');
  }
}

function bindEvents() {
  el('stLangBn').onclick = () => applyLanguage('bn');
  el('stLangEn').onclick = () => applyLanguage('en');
  el('stModalCloseBtn').onclick = closeModal;
  el('stModal').onclick = (e) => { if (e.target === el('stModal')) closeModal(); };
  el('stCommunityBtn').onclick = () => el('stCommunitySection').scrollIntoView({ behavior: 'smooth' });

  el('stPlaylistSelect').onchange = () => loadActivePlaylist(el('stPlaylistSelect').value);
  el('stNewPlaylistBtn').onclick = openCreatePlaylistModal;
  el('stEmptyCreateBtn').onclick = openCreatePlaylistModal;
  el('stImportBtn').onclick = openImportModal;
  el('stValidateBtn').onclick = openValidateModal;
  el('stPublishBtn').onclick = openPublishModal;
  el('stVersionsBtn').onclick = openVersionsModal;
  el('stAddChannelBtn').onclick = openAddChannelModal;
  el('stAddCategoryBtn').onclick = () => {
    openModal('Add Category', `
      <form id="addCatF" class="st-form">
        <div class="st-field"><label>Category Name *</label><input type="text" id="newCatName" class="st-input" required></div>
        <button type="submit" class="st-btn primary">Create</button>
      </form>
    `, (box) => {
      box.querySelector('#addCatF').onsubmit = async (e) => {
        e.preventDefault();
        const name = box.querySelector('#newCatName').value.trim();
        if (!name) return;
        const cats = [...state.categories, { id: Engine().makeStableId('cat'), name, logoUrl: '', sortOrder: state.categories.length }];
        try {
          const res = await apiFetch(`/api/playlists/${state.activeId}`, { method: 'PATCH', body: { categories: cats } });
          state.categories = res.playlist.categories;
          closeModal();
          renderCategories();
        } catch (err) { showToast(err.message, 'err'); }
      };
    });
  };

  el('stClonePlaylistBtn').onclick = async () => {
    if (!state.activeId) return;
    try {
      const res = await apiFetch(`/api/playlists/${state.activeId}/clone`, { method: 'POST', body: {} });
      await loadUserStudio();
      await loadActivePlaylist(res.playlist.id);
      showToast('Playlist cloned!', 'ok');
    } catch (err) { showToast(err.message, 'err'); }
  };

  el('stDownloadM3uBtn').onclick = () => {
    if (!state.activePlaylist) return;
    const text = Engine().serializeM3U(state.activePlaylist, state.channels, { includeDisabled: false });
    const blob = new Blob([text], { type: 'audio/x-mpegurl;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(state.activePlaylist.name || 'playlist').replace(/[^a-zA-Z0-9_-]/g, '_')}.m3u`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  el('stChannelSearch').oninput = () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      state.searchQuery = el('stChannelSearch').value;
      state.page = 1;
      renderChannels();
    }, 180);
  };

  el('stCommunitySearch').oninput = () => {
    clearTimeout(commDebounce);
    commDebounce = setTimeout(() => {
      state.communitySearch = el('stCommunitySearch').value;
      loadCommunityPlaylists();
    }, 220);
  };

  el('stIssueFilter').onchange = () => {
    state.issueFilter = el('stIssueFilter').value;
    state.page = 1;
    renderChannels();
  };

  el('stPrevPageBtn').onclick = () => { if (state.page > 1) { state.page--; renderChannels(); } };
  el('stNextPageBtn').onclick = () => { state.page++; renderChannels(); };

  el('stSelectPageChk').onchange = () => {
    const filtered = getFilteredChannels();
    const start = (state.page - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(start, start + PAGE_SIZE);
    if (el('stSelectPageChk').checked) pageItems.forEach((c) => state.selectedChannelIds.add(c.id));
    else pageItems.forEach((c) => state.selectedChannelIds.delete(c.id));
    renderChannels();
  };

  const runBulk = async (action, extra = {}) => {
    const channelIds = Array.from(state.selectedChannelIds);
    if (!channelIds.length) return;
    try {
      const res = await apiFetch(`/api/playlists/${state.activeId}/channels/bulk`, {
        method: 'POST',
        body: { action, channelIds, ...extra }
      });
      if (action === 'delete') state.selectedChannelIds.clear();
      applyChannelMutationResponse(res);
      showToast('Bulk update applied!', 'ok');
    } catch (err) { showToast(err.message, 'err'); }
  };

  el('stBulkEnableBtn').onclick = () => runBulk('enable');
  el('stBulkDisableBtn').onclick = () => runBulk('disable');
  el('stBulkDeleteBtn').onclick = () => runBulk('delete');
  el('stBulkMoveBtn').onclick = () => {
    openModal('Move Selected Channels', `
      <form id="bulkMoveF" class="st-form">
        <div class="st-field"><label>Target Category Name</label><input type="text" id="bmGroup" class="st-input" list="stCategoryDatalist" required></div>
        <button type="submit" class="st-btn primary">Move Channels</button>
      </form>
    `, (box) => {
      box.querySelector('#bulkMoveF').onsubmit = async (e) => {
        e.preventDefault();
        const groupTitle = box.querySelector('#bmGroup').value.trim();
        closeModal();
        await runBulk('move_category', { groupTitle });
      };
    });
  };

  el('stBackToPlaylistMetaBtn').onclick = () => {
    state.editingChannelId = '';
    renderChannels();
    renderInspector();
  };

  el('stCopyM3uBtn').onclick = () => {
    navigator.clipboard.writeText(el('stLiveM3uText').textContent);
    showToast('Feed URL copied!', 'ok');
  };

  el('stPlaylistMetaForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch(`/api/playlists/${state.activeId}`, {
        method: 'PATCH',
        body: {
          name: el('stMetaName').value.trim(),
          description: el('stMetaDesc').value.trim(),
          epgUrl: el('stMetaEpg').value.trim(),
          visibility: el('stMetaVisibility').value
        }
      });
      state.activePlaylist = res.playlist;
      const idx = state.playlists.findIndex((p) => p.id === state.activeId);
      if (idx >= 0) state.playlists[idx] = res.playlist;
      renderTopBar();
      renderInspector();
      showToast(lang === 'bn' ? 'প্লেলিস্ট সংরক্ষিত হয়েছে!' : 'Playlist saved!', 'ok');
    } catch (err) { showToast(err.message, 'err'); }
  };

  el('stDeletePlaylistBtn').onclick = () => {
    if (!state.activePlaylist) return;
    openModal('Delete Playlist?', `<p class="st-muted">Delete "${escapeHtml(state.activePlaylist.name)}" permanently?</p><button type="button" class="st-btn danger" id="confirmDelPlBtn">Yes, Delete Permanently</button>`, (box) => {
      box.querySelector('#confirmDelPlBtn').onclick = async () => {
        try {
          await apiFetch(`/api/playlists/${state.activeId}`, { method: 'DELETE' });
          closeModal();
          state.activeId = '';
          await loadUserStudio();
          showToast('Playlist deleted', 'ok');
        } catch (err) { showToast(err.message, 'err'); }
      };
    });
  };

  el('stChannelForm').onsubmit = async (e) => {
    e.preventDefault();
    const cid = el('stChId').value;
    try {
      const res = await apiFetch(`/api/channels/${cid}`, {
        method: 'PATCH',
        body: {
          playlistId: state.activeId,
          name: el('stChName').value.trim(),
          streamUrl: el('stChUrl').value.trim(),
          logoUrl: el('stChLogo').value.trim(),
          groupTitle: el('stChGroup').value.trim() || 'Uncategorized',
          tvgId: el('stChTvgId').value.trim(),
          language: el('stChLang').value.trim(),
          country: el('stChCountry').value.trim(),
          enabled: el('stChEnabled').checked
        }
      });
      applyChannelMutationResponse(res);
      showToast(lang === 'bn' ? 'চ্যানেল আপডেট হয়েছে!' : 'Channel saved!', 'ok');
    } catch (err) { showToast(err.message, 'err'); }
  };

  el('stDelChBtn').onclick = async () => {
    const cid = el('stChId').value;
    if (!cid) return;
    try {
      const res = await apiFetch(`/api/channels/${cid}?playlistId=${encodeURIComponent(state.activeId)}`, { method: 'DELETE' });
      state.editingChannelId = '';
      applyChannelMutationResponse(res);
      showToast('Channel deleted', 'ok');
    } catch (err) { showToast(err.message, 'err'); }
  };

  el('stDupChBtn').onclick = async () => {
    const ch = state.channels.find((c) => c.id === el('stChId').value);
    if (!ch) return;
    try {
      const res = await apiFetch(`/api/playlists/${state.activeId}/channels`, {
        method: 'POST',
        body: {
          action: 'add',
          name: `${ch.name} (Copy)`,
          streamUrl: ch.streamUrl,
          logoUrl: ch.logoUrl,
          groupTitle: ch.groupTitle,
          tvgId: ch.tvgId,
          language: ch.language,
          country: ch.country
        }
      });
      applyChannelMutationResponse(res);
      showToast('Channel duplicated!', 'ok');
    } catch (err) { showToast(err.message, 'err'); }
  };
}

async function init() {
  applyLanguage(lang);
  bindEvents();
  const cfg = await loadFirebaseWebConfig();
  loadCommunityPlaylists();

  if (!cfg) {
    el('stLoadingCard').classList.add('st-hidden');
    el('stGuestCard').classList.remove('st-hidden');
    return;
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(cfg);
  auth = getAuth(app);
  await setPersistence(auth, browserLocalPersistence).catch(() => {});

  onAuthStateChanged(auth, async (user) => {
    currentUser = user || null;
    el('stLoadingCard').classList.add('st-hidden');
    if (!currentUser) {
      el('stWorkspace').classList.add('st-hidden');
      el('stGuestCard').classList.remove('st-hidden');
      el('stSignInBtn').classList.remove('st-hidden');
      el('stAccountBtn').classList.add('st-hidden');
      renderCommunityGrid();
      return;
    }
    el('stGuestCard').classList.add('st-hidden');
    el('stWorkspace').classList.remove('st-hidden');
    el('stSignInBtn').classList.add('st-hidden');
    el('stAccountBtn').classList.remove('st-hidden');
    await loadUserStudio();
    renderCommunityGrid();
  });
}

init();
