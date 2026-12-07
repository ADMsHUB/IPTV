'use strict';

const fs = require('fs');
const path = require('path');

const OUT_FILE = path.resolve(__dirname, '..', '..', 'public', 'data', 'ai-knowledge.json');
const ANDROID_OUT_FILE = path.resolve(
  __dirname,
  '..',
  '..',
  'app',
  'src',
  'main',
  'assets',
  'web',
  'data',
  'ai-knowledge.json'
);

const FIRESTORE_INDEX_URL =
  'https://firestore.googleapis.com/v1/projects/gen-lang-client-0569752142/databases/ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79/documents/ai_knowledge_index/latest';

const PROXY_URL = 'https://white-meadow-5b0f.sksuruj345.workers.dev';

const PLAYLIST_SOURCES = [
  {
    id: 'sports_live',
    mediaType: 'live',
    url: 'https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u',
  },
  {
    id: 'main_tv',
    mediaType: 'live',
    url: 'https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u',
  },
  {
    id: 'movies_vod',
    mediaType: 'movie',
    url: 'https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u',
  },
];

const BASE_SYNONYMS = {
  cricket: ['sports', 't sports', 'gtv', 'star sports', 'ptv', 'willow', 'ten', 'sony', 'bpl', 'ipl', 'cpl', 'live match'],
  ক্রিকেট: ['cricket', 'sports', 't sports', 'gtv', 'star sports', 'ptv', 'willow', 'bpl', 'ipl'],
  খেলা: ['sports', 'cricket', 'football', 't sports', 'gtv', 'ten', 'sony', 'espn', 'bein'],
  স্পোর্টস: ['sports', 'cricket', 'football', 't sports', 'star sports', 'sony'],
  football: ['sports', 'bein', 'espn', 'sky', 'premier', 'fox', 'sony', 'ucl', 'fifa'],
  ফুটবল: ['football', 'sports', 'bein', 'espn', 'sky', 'sony'],
  match: ['sports', 'live', 't sports', 'star', 'ptv', 'gtv', 'sony'],
  news: ['news', 'somoy', 'jamuna', 'ekattor', 'independent', 'dbc', 'bbc', 'cnn', 'al jazeera', '24'],
  খবর: ['news', 'somoy', 'jamuna', 'ekattor', 'independent', 'dbc', 'bbc', 'cnn', '24'],
  নিউজ: ['news', 'somoy', 'jamuna', 'ekattor', 'bbc', 'cnn'],
  cartoon: ['kids', 'nick', 'disney', 'cartoon', 'pogo', 'duronto', 'anime', 'hungama', 'sonic'],
  কার্টুন: ['kids', 'cartoon', 'nick', 'disney', 'pogo', 'duronto'],
  বাচ্চাদের: ['kids', 'cartoon', 'nick', 'disney', 'duronto'],
  kids: ['kids', 'cartoon', 'disney', 'nick', 'pogo', 'duronto'],
  music: ['music', 'mtv', 'vh1', '9xm', 'gan', 'sangeet', 'b4u'],
  গান: ['music', 'mtv', '9xm', 'sangeet', 'b4u'],
  bangla: ['bangla', 'bd', 'somoy', 'jamuna', 'channel i', 'atn', 'ntv', 'rtv', 'gtv', 'maasranga', 'deepto'],
  বাংলা: ['bangla', 'bd', 'somoy', 'jamuna', 'channel i', 'atn', 'ntv', 'rtv', 'gtv', 'deepto'],
  natok: ['bangla', 'ntv', 'rtv', 'atn', 'channel i', 'maasranga', 'deepto', 'entertainment'],
  নাটক: ['bangla', 'ntv', 'rtv', 'atn', 'channel i', 'maasranga', 'deepto'],
  movie: ['movie', 'movies', 'cinema', 'film', 'hbo', 'star gold', 'sony max', 'zee cinema', 'action', 'thriller'],
  মুভি: ['movie', 'movies', 'cinema', 'film', 'hbo', 'star gold', 'sony max'],
  সিনেমা: ['movie', 'movies', 'cinema', 'film', 'hbo', 'zee cinema', 'star gold'],
  hindi: ['hindi', 'india', 'star', 'sony', 'zee', 'colors', 'sab', 'aaj tak', 'b4u'],
  হিন্দি: ['hindi', 'star', 'sony', 'zee', 'colors', 'sab'],
  islamic: ['islamic', 'peace tv', 'iqra', 'madani', 'makkah', 'madina', 'quran'],
  ইসলামিক: ['islamic', 'peace tv', 'iqra', 'madani', 'makkah', 'quran'],
  documentary: ['discovery', 'national geographic', 'nat geo', 'animal planet', 'history', 'science'],
  ডকুমেন্টারি: ['discovery', 'national geographic', 'nat geo', 'animal planet', 'history'],
  english: ['english', 'bbc', 'cnn', 'hbo', 'discovery', 'nat geo', 'espn', 'fox'],
  live: ['live', 'tv', 'hd', 'bangla', 'sports', 'news'],
  লাইভ: ['live', 'tv', 'sports', 'news', 't sports', 'somoy'],
};

async function fetchTextWithTimeout(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'User-Agent': 'ADMxTV-KnowledgeSync/1.0' },
    });
    if (res.ok) return await res.text();
  } catch (_) {
    // ignore
  } finally {
    clearTimeout(timer);
  }
  return '';
}

async function fetchPlaylist(url) {
  const direct = await fetchTextWithTimeout(url, 12000);
  if (direct) return direct;
  return await fetchTextWithTimeout(`${PROXY_URL}/?url=${encodeURIComponent(url)}`, 12000);
}

function parseM3uEntries(content, defaultGroup) {
  const lines = String(content || '').split(/\r?\n/);
  const entries = [];
  let pending = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF:')) {
      const grpMatch = line.match(/group-title="([^"]*)"/i);
      const commaIdx = line.lastIndexOf(',');
      const name = (commaIdx >= 0 ? line.slice(commaIdx + 1) : '').trim();
      const group = (grpMatch ? grpMatch[1] : defaultGroup).trim() || defaultGroup;
      if (name) {
        pending = { name, group };
      }
    } else if (/^https?:\/\//i.test(line) && pending) {
      entries.push(pending);
      pending = null;
    }
  }
  return entries;
}

async function fetchFirestoreLearnedEntries() {
  const raw = await fetchTextWithTimeout(FIRESTORE_INDEX_URL, 10000);
  if (!raw) return [];
  try {
    const doc = JSON.parse(raw);
    const jsonStr = doc && doc.fields && doc.fields.entriesJson && doc.fields.entriesJson.stringValue;
    if (!jsonStr) return [];
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function writeJsonTargets(payload) {
  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  for (const target of [OUT_FILE, ANDROID_OUT_FILE]) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, serialized, 'utf8');
  }
}

async function main() {
  const catalogEntries = [];
  const catalogSeen = new Set();

  const playlists = await Promise.all(
    PLAYLIST_SOURCES.map(async (src) => {
      const text = await fetchPlaylist(src.url);
      return parseM3uEntries(text, src.mediaType === 'movie' ? 'Movies' : 'Live TV');
    })
  );

  playlists.flat().forEach((item) => {
    const key = item.name.toLowerCase();
    if (!catalogSeen.has(key)) {
      catalogSeen.add(key);
      catalogEntries.push(item);
    }
  });

  // Load existing knowledge pack to preserve curated learned queries even if network is offline
  let previousKnowledge = { synonyms: {}, learnedQueries: {}, groupKeywords: {} };
  try {
    if (fs.existsSync(OUT_FILE)) {
      previousKnowledge = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')) || previousKnowledge;
    }
  } catch (_) {}

  // Build group -> representative channels map from live catalog
  const groupKeywords = {};
  catalogEntries.forEach((entry) => {
    const gKey = entry.group.toLowerCase().trim();
    if (!gKey) return;
    if (!groupKeywords[gKey]) groupKeywords[gKey] = [];
    if (groupKeywords[gKey].length < 18) {
      groupKeywords[gKey].push(entry.name);
    }
  });

  // Merge base + previous + Firestore discovery pool entries
  const synonyms = {};
  Object.entries(BASE_SYNONYMS).forEach(([k, vals]) => {
    synonyms[k] = [...new Set(vals.map((v) => String(v).toLowerCase().trim()).filter(Boolean))];
  });
  if (previousKnowledge && typeof previousKnowledge.synonyms === 'object') {
    Object.entries(previousKnowledge.synonyms).forEach(([k, vals]) => {
      if (Array.isArray(vals)) {
        const cleanK = String(k).toLowerCase().trim();
        if (!cleanK) return;
        const merged = new Set([...(synonyms[cleanK] || []), ...vals.map((v) => String(v).toLowerCase().trim()).filter(Boolean)]);
        synonyms[cleanK] = [...merged].slice(0, 24);
      }
    });
  }

  // Dynamically enrich synonyms from top catalog groups/titles
  Object.entries(groupKeywords).slice(0, 40).forEach(([groupName, names]) => {
    const groupTokens = tokenize(groupName);
    groupTokens.forEach((tok) => {
      if (tok.length < 3) return;
      const existing = new Set(synonyms[tok] || []);
      names.slice(0, 6).forEach((chName) => {
        existing.add(chName.toLowerCase());
      });
      synonyms[tok] = [...existing].slice(0, 20);
    });
  });

  const learnedQueries = {};
  if (previousKnowledge && typeof previousKnowledge.learnedQueries === 'object') {
    Object.entries(previousKnowledge.learnedQueries).forEach(([q, rec]) => {
      if (rec && Array.isArray(rec.channels) && rec.channels.length > 0) {
        learnedQueries[String(q).toLowerCase().trim()] = {
          keywords: Array.isArray(rec.keywords) ? rec.keywords.slice(0, 12) : tokenize(q),
          channels: rec.channels.slice(0, 12),
          source: rec.source || 'global_cache',
          hits: Number(rec.hits) || 1,
        };
      }
    });
  }

  const remoteDiscoveries = await fetchFirestoreLearnedEntries();
  remoteDiscoveries.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const rawQ = String(entry.q || '').trim();
    const normQ = rawQ.toLowerCase();
    if (normQ.length < 2 || normQ.length > 100) return;

    const rawKw = Array.isArray(entry.kw) ? entry.kw : [];
    const cleanKw = [...new Set(rawKw.map((k) => String(k).toLowerCase().trim()).filter((k) => k.length >= 2 && k.length <= 40))].slice(0, 12);

    const rawCh = Array.isArray(entry.ch) ? entry.ch : [];
    const verifiedCh = [];
    rawCh.forEach((candidate) => {
      const candStr = String(candidate || '').trim();
      if (!candStr) return;
      if (catalogSeen.size > 0) {
        const exact = catalogEntries.find((c) => c.name.toLowerCase() === candStr.toLowerCase());
        if (exact && !verifiedCh.includes(exact.name)) {
          verifiedCh.push(exact.name);
        }
      } else if (!verifiedCh.includes(candStr)) {
        verifiedCh.push(candStr);
      }
    });

    if (verifiedCh.length === 0) return;

    const existing = learnedQueries[normQ];
    learnedQueries[normQ] = {
      keywords: cleanKw.length > 0 ? cleanKw : tokenize(normQ).slice(0, 8),
      channels: verifiedCh.slice(0, 12),
      source: 'global_cache',
      hits: (existing ? existing.hits : 0) + 1,
    };

    // Also promote tokens from learned query into synonym dictionary
    tokenize(normQ).forEach((tok) => {
      if (tok.length < 3) return;
      const merged = new Set(synonyms[tok] || []);
      cleanKw.slice(0, 6).forEach((kw) => merged.add(kw));
      verifiedCh.slice(0, 4).forEach((ch) => merged.add(ch.toLowerCase()));
      synonyms[tok] = [...merged].slice(0, 24);
    });
  });

  // Cap learnedQueries to the 250 most popular / recent entries to keep static bundle tiny
  const sortedLearnedEntries = Object.entries(learnedQueries)
    .sort((a, b) => (b[1].hits || 1) - (a[1].hits || 1))
    .slice(0, 250);
  const cappedLearnedQueries = Object.fromEntries(sortedLearnedEntries);

  const output = {
    version: 1,
    generatedAt: new Date().toISOString(),
    catalogCount: catalogEntries.length,
    learnedCount: sortedLearnedEntries.length,
    synonyms,
    groupKeywords,
    learnedQueries: cappedLearnedQueries,
  };

  writeJsonTargets(output);
  console.log(
    `[update-ai-knowledge] Synced catalog=${catalogEntries.length}, synonyms=${Object.keys(synonyms).length}, learnedQueries=${sortedLearnedEntries.length}`
  );
}

main().catch((err) => {
  console.error('[update-ai-knowledge] Fatal error:', err);
  process.exit(1);
});
