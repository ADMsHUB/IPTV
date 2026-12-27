import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHANNELS_PER_CHUNK,
  parseM3U,
  serializeM3U,
  validatePlaylist,
  packChannelChunks,
  unpackChannelChunks
} from './src/playlistEngine.js';
import {
  isSafeRemoteUrl,
  safeFetchRemotePlaylist,
  handlePublicPlaylistRoute,
  handleStudioPlaylistRoute,
  handlePlaylistAdminRoute
} from './src/playlistRoutes.js';
import { handleAdminRoute } from './src/adminRoutes.js';

function createMemFirestore() {
  const store = new Map();
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const getDocSync = (path) => {
    const clean = String(path || '').replace(/^\/+|\/+$/g, '');
    const data = store.get(clean);
    if (!data) return { exists: false, id: clean.split('/').pop(), path: clean, data: () => null };
    return {
      exists: true,
      id: clean.split('/').pop(),
      name: `projects/p/databases/d/documents/${clean}`,
      path: clean,
      data: () => clone(data)
    };
  };

  return {
    configured: true,
    _store: store,
    async getDocument(path) {
      return getDocSync(path);
    },
    async setDocument(path, data, opts = {}) {
      const clean = String(path || '').replace(/^\/+|\/+$/g, '');
      const prev = opts.merge && store.has(clean) ? clone(store.get(clean)) : {};
      store.set(clean, { ...prev, ...clone(data) });
    },
    async updateDocument(path, data) {
      const clean = String(path || '').replace(/^\/+|\/+$/g, '');
      const prev = store.get(clean) || {};
      store.set(clean, { ...prev, ...clone(data) });
    },
    async deleteDocument(path) {
      const clean = String(path || '').replace(/^\/+|\/+$/g, '');
      store.delete(clean);
    },
    async batchDelete(docNames = []) {
      for (const name of docNames) {
        const clean = String(name || '').replace(/^projects\/[^/]+\/databases\/[^/]+\/documents\//, '').replace(/^\/+|\/+$/g, '');
        store.delete(clean);
      }
    },
    async batchSet(ops = []) {
      for (const op of ops) {
        const clean = String(op.path || '').replace(/^\/+|\/+$/g, '');
        const prev = op.merge && store.has(clean) ? clone(store.get(clean)) : {};
        store.set(clean, { ...prev, ...clone(op.data) });
      }
    },
    async runQuery({ parentPath = '', structuredQuery = {} } = {}) {
      const colId = structuredQuery.from && structuredQuery.from[0] ? structuredQuery.from[0].collectionId : '';
      const prefix = parentPath ? `${String(parentPath).replace(/^\/+|\/+$/g, '')}/${colId}/` : `${colId}/`;
      const filter = structuredQuery.where && structuredQuery.where.fieldFilter ? structuredQuery.where.fieldFilter : null;
      const limit = Number(structuredQuery.limit || 200);
      const results = [];
      for (const [k, val] of store.entries()) {
        if (!k.startsWith(prefix)) continue;
        const remainder = k.slice(prefix.length);
        if (remainder.includes('/')) continue; // Direct child documents only
        if (filter) {
          const fieldPath = filter.field && filter.field.fieldPath;
          const expected = filter.value && (filter.value.stringValue ?? filter.value.booleanValue ?? filter.value.integerValue);
          if (val[fieldPath] !== expected) continue;
        }
        results.push({
          exists: true,
          id: remainder,
          name: `projects/p/databases/d/documents/${k}`,
          data: () => clone(val)
        });
        if (results.length >= limit) break;
      }
      return results;
    },
    async runTransaction(fn) {
      const ops = [];
      const tx = {
        async get(path) {
          return getDocSync(path);
        },
        set(path, data, opts = {}) {
          ops.push({ type: 'set', path, data, opts });
        },
        update(path, data) {
          ops.push({ type: 'update', path, data });
        },
        delete(path) {
          ops.push({ type: 'delete', path });
        }
      };
      const result = await fn(tx);
      for (const op of ops) {
        const clean = String(op.path || '').replace(/^\/+|\/+$/g, '');
        if (op.type === 'set') {
          const prev = op.opts.merge && store.has(clean) ? clone(store.get(clean)) : {};
          store.set(clean, { ...prev, ...clone(op.data) });
        } else if (op.type === 'update') {
          const prev = store.get(clean) || {};
          store.set(clean, { ...prev, ...clone(op.data) });
        } else if (op.type === 'delete') {
          store.delete(clean);
        }
      }
      return result;
    }
  };
}

const jsonResponse = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers }
  });

test('playlistEngine parses quoted comma #EXTINF attributes, serializes cleanly, validates, and chunks >400 channels', () => {
  const sampleM3u = [
    '#EXTM3U url-tvg="https://epg.example.com/guide.xml"',
    '#EXTINF:-1 tvg-id="spt.1" tvg-name="Sports One, HD" tvg-logo="https://cdn.example.com/s1.png" group-title="Sports, Live" tvg-country="BD" tvg-language="bn",Sports One, HD',
    '#EXTVLCOPT:http-referrer=https://example.com',
    'https://stream.example.com/live/s1.m3u8',
    '#EXTINF:-1 group-title="News",HTTP News',
    'http://stream.example.com/news.m3u8',
    '#EXTINF:-1 group-title="Bad",Broken XSS',
    'javascript:alert(1)'
  ].join('\n');

  const parsed = parseM3U(sampleM3u);
  assert.equal(parsed.headerMeta.epgUrl, 'https://epg.example.com/guide.xml');
  assert.equal(parsed.channels.length, 3);
  assert.equal(parsed.channels[0].name, 'Sports One, HD');
  assert.equal(parsed.channels[0].groupTitle, 'Sports, Live');
  assert.equal(parsed.channels[0].extraDirectives[0], '#EXTVLCOPT:http-referrer=https://example.com');
  assert.ok(parsed.warnings.some((w) => w.code === 'INVALID_STREAM_URL'));

  const validOnly = parsed.channels.slice(0, 2);
  const duped = [...validOnly, { ...validOnly[0], id: 'dup_1' }];
  const val = validatePlaylist({ name: 'Test List' }, duped);
  assert.equal(val.summary.duplicateUrlsCount, 1);
  assert.equal(val.summary.errorCount, 0);
  assert.equal(val.ok, true);

  const valInvalid = validatePlaylist({ name: 'Test List' }, parsed.channels);
  assert.equal(valInvalid.ok, false);
  assert.ok(valInvalid.summary.errorCount >= 1);

  const serialized = serializeM3U({ name: 'Test List', epgUrl: parsed.headerMeta.epgUrl }, validOnly);
  assert.ok(serialized.includes('x-tvg-url="https://epg.example.com/guide.xml"'));
  assert.ok(serialized.includes('#EXTVLCOPT:http-referrer=https://example.com'));
  const reparsed = parseM3U(serialized);
  assert.equal(reparsed.channels.length, 2);
  assert.equal(reparsed.channels[0].name, 'Sports One, HD');

  const many = Array.from({ length: CHANNELS_PER_CHUNK * 2 + 50 }, (_, i) => ({
    id: `ch_${i}`,
    name: `Channel ${i}`,
    streamUrl: `https://edge.example.com/live/${i}.m3u8`,
    groupTitle: i % 2 === 0 ? 'Sports' : 'Movies'
  }));
  const packed = packChannelChunks(many);
  assert.equal(packed.length, 3);
  const unpacked = unpackChannelChunks(packed);
  assert.equal(unpacked.length, many.length);
  assert.equal(unpacked[many.length - 1].name, `Channel ${many.length - 1}`);
});

test('SSRF guard blocks localhost, RFC1918, link-local metadata, IPv6 loopback, and malicious redirects', async () => {
  for (const blocked of [
    'http://localhost/list.m3u',
    'http://127.0.0.1:8080/list.m3u',
    'http://169.254.169.254/latest/meta-data/',
    'http://10.20.30.40/a.m3u',
    'http://192.168.0.10/a.m3u',
    'http://172.16.5.4/a.m3u',
    'http://[::1]/a.m3u',
    'http://metadata.google.internal/computeMetadata/v1/',
    'ftp://example.com/a.m3u',
    'https://user:pass@example.com/a.m3u'
  ]) {
    assert.equal(isSafeRemoteUrl(blocked), false, `Expected SSRF block for ${blocked}`);
  }
  assert.equal(isSafeRemoteUrl('https://raw.githubusercontent.com/org/repo/main/list.m3u'), true);

  const redirRes = await safeFetchRemotePlaylist('https://public.example.com/start.m3u', {
    fetchImpl: async () => new Response('', { status: 302, headers: { Location: 'http://169.254.169.254/secret' } })
  });
  assert.equal(redirRes.ok, false);
  assert.equal(redirRes.status, 400);
});

test('Studio playlist CRUD, import, visibility rules, version rollback, and Admin moderation + Geo-Time analytics work end-to-end', async () => {
  const fs = createMemFirestore();
  const uid1 = 'user_alpha';
  const uid2 = 'user_beta';
  const adminUid = 'admin_owner';
  await fs.setDocument(`admins/${adminUid}`, { role: 'owner' });
  await fs.setDocument('admins/analyst_u', { role: 'analyst' });

  // 1. Create playlist as user_alpha
  const createRes = await handleStudioPlaylistRoute({
    route: '/api/playlists',
    request: new Request('https://ipxtv.xup.workers.dev/api/playlists', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/playlists'),
    body: { name: 'BD Sports Pack', description: 'Top cricket & football feeds', visibility: 'public' },
    decoded: { uid: uid1, email: 'alpha@example.com' },
    uid: uid1,
    fs,
    jsonResponse
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.ok, true);
  const pid = created.playlist.id;
  assert.ok(pid.startsWith('pl_'));

  // 2. Ownership enforcement: user_beta cannot import into user_alpha's playlist
  const forbiddenRes = await handleStudioPlaylistRoute({
    route: `/api/playlists/${pid}/import`,
    request: new Request(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/import`, { method: 'POST' }),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/import`),
    body: { sourceType: 'text', mode: 'replace', rawText: '#EXTM3U\n#EXTINF:-1,Hack\nhttps://x.com/h.m3u8' },
    decoded: { uid: uid2, email: 'beta@example.com' },
    uid: uid2,
    fs,
    jsonResponse
  });
  assert.equal(forbiddenRes.status, 403);

  // 3. Import M3U channels as user_alpha
  const impRes = await handleStudioPlaylistRoute({
    route: `/api/playlists/${pid}/import`,
    request: new Request(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/import`, { method: 'POST' }),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/import`),
    body: {
      sourceType: 'text',
      mode: 'replace',
      rawText: [
        '#EXTM3U',
        '#EXTINF:-1 group-title="Sports" tvg-logo="https://cdn.example.com/a.png",T Sports',
        'https://cdn.example.com/tsports.m3u8',
        '#EXTINF:-1 group-title="News",Somoy TV',
        'https://cdn.example.com/somoy.m3u8'
      ].join('\n')
    },
    decoded: { uid: uid1, email: 'alpha@example.com' },
    uid: uid1,
    fs,
    jsonResponse
  });
  assert.equal(impRes.status, 200);
  const impJson = await impRes.json();
  assert.equal(impJson.addedCount, 2);

  // 4. Publish playlist -> v2 & check public delivery
  const pubRes = await handleStudioPlaylistRoute({
    route: `/api/playlists/${pid}/publish`,
    request: new Request(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/publish`, { method: 'POST' }),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/publish`),
    body: { visibility: 'public', note: 'Initial launch' },
    decoded: { uid: uid1, email: 'alpha@example.com' },
    uid: uid1,
    fs,
    jsonResponse
  });
  assert.equal(pubRes.status, 200);
  const pubJson = await pubRes.json();
  assert.equal(pubJson.playlist.status, 'published');
  assert.equal(pubJson.playlist.version, 1);

  // Fetch public feed from BD & US + check community directory
  const feedBd = await handlePublicPlaylistRoute({
    route: `/p/${pid}/index.m3u`,
    request: new Request(`https://axtv.xup.workers.dev/p/${pid}/index.m3u`, {
      headers: { 'X-Viewer-Country': 'BD', 'X-Forwarded-Host': 'axtv.xup.workers.dev' }
    }),
    urlObj: new URL(`https://axtv.xup.workers.dev/p/${pid}/index.m3u`),
    fs,
    jsonResponse
  });
  assert.equal(feedBd.status, 200);
  const feedText = await feedBd.text();
  assert.ok(feedText.includes('#EXTM3U'));
  assert.ok(feedText.includes('T Sports'));
  assert.ok(feedText.includes('https://cdn.example.com/somoy.m3u8'));

  const dirRes = await handlePublicPlaylistRoute({
    route: '/api/playlists/public',
    request: new Request('https://ipxtv.xup.workers.dev/api/playlists/public'),
    urlObj: new URL('https://ipxtv.xup.workers.dev/api/playlists/public'),
    fs,
    jsonResponse
  });
  assert.equal(dirRes.status, 200);
  const dirJson = await dirRes.json();
  assert.equal(dirJson.playlists.length, 1);
  assert.equal(dirJson.playlists[0].id, pid);

  // 5. Switch to unlisted -> token gate enforcement
  const unlRes = await handleStudioPlaylistRoute({
    route: `/api/playlists/${pid}/publish`,
    request: new Request(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/publish`, { method: 'POST' }),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/publish`),
    body: { visibility: 'unlisted', note: 'Share link only' },
    decoded: { uid: uid1, email: 'alpha@example.com' },
    uid: uid1,
    fs,
    jsonResponse
  });
  const unlJson = await unlRes.json();
  assert.ok(unlJson.shareToken, 'Expected unlisted shareToken');

  const noTokenFeed = await handlePublicPlaylistRoute({
    route: `/p/${pid}/index.m3u`,
    request: new Request(`https://ipxtv.xup.workers.dev/p/${pid}/index.m3u`),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/p/${pid}/index.m3u`),
    fs,
    jsonResponse
  });
  assert.equal(noTokenFeed.status, 403);

  const validTokenFeed = await handlePublicPlaylistRoute({
    route: `/p/${pid}/index.m3u`,
    request: new Request(`https://ipxtv.xup.workers.dev/p/${pid}/index.m3u?token=${unlJson.shareToken}`, {
      headers: { 'CF-IPCountry': 'US' }
    }),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/p/${pid}/index.m3u?token=${unlJson.shareToken}`),
    fs,
    jsonResponse
  });
  assert.equal(validTokenFeed.status, 200);

  // 6. Switch to private -> unauthenticated returns 401 + no-store cache
  await handleStudioPlaylistRoute({
    route: `/api/playlists/${pid}/publish`,
    request: new Request(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/publish`, { method: 'POST' }),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/publish`),
    body: { visibility: 'private', note: 'Private vault' },
    decoded: { uid: uid1, email: 'alpha@example.com' },
    uid: uid1,
    fs,
    jsonResponse
  });
  const privDenied = await handlePublicPlaylistRoute({
    route: `/p/${pid}/index.m3u`,
    request: new Request(`https://ipxtv.xup.workers.dev/p/${pid}/index.m3u`),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/p/${pid}/index.m3u`),
    fs,
    jsonResponse
  });
  assert.equal(privDenied.status, 401);
  assert.ok(String(privDenied.headers.get('cache-control')).includes('no-store'));

  // 7. Restore back to v1 snapshot
  const restoreRes = await handleStudioPlaylistRoute({
    route: `/api/playlists/${pid}/restore/1`,
    request: new Request(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/restore/1`, { method: 'POST' }),
    urlObj: new URL(`https://ipxtv.xup.workers.dev/api/playlists/${pid}/restore/1`),
    body: {},
    decoded: { uid: uid1, email: 'alpha@example.com' },
    uid: uid1,
    fs,
    jsonResponse
  });
  assert.equal(restoreRes.status, 200);
  const restoreJson = await restoreRes.json();
  assert.equal(restoreJson.channels.length, 2);

  // 8. Platform /index.m3u & /iptv/index.m3u8 delivery + traffic logging
  const platRes = await handlePublicPlaylistRoute({
    route: '/index.m3u',
    request: new Request('https://axtv.pages.dev/index.m3u', {
      headers: { 'X-Viewer-Country': 'BD', 'X-Forwarded-Host': 'axtv.pages.dev' }
    }),
    urlObj: new URL('https://axtv.pages.dev/index.m3u'),
    fs,
    jsonResponse,
    fetchImpl: async () => new Response('#EXTM3U\n#EXTINF:-1 group-title="Sports",Channel Official\nhttps://official.example.com/1.m3u8\n', { status: 200 })
  });
  assert.equal(platRes.status, 200);
  assert.ok((await platRes.text()).includes('Channel Official'));

  // 9. Admin Overview Geo & Time analytics + Config + Moderation
  const adminOverview = await handleAdminRoute({
    route: '/admin/playlists/overview',
    request: new Request('https://ipxtv.xup.workers.dev/admin/playlists/overview'),
    body: {},
    decoded: { uid: 'analyst_u', email: 'analyst@example.com', email_verified: true },
    uid: 'analyst_u',
    env: {},
    fs,
    corsHeaders: {},
    jsonResponse,
    bootstrapEmail: 'owner@example.com',
    telegramConfigured: () => false,
    loadStreakConfig: async () => ({}),
    emitAdminAlert: async () => {},
    writeAuditLog: async () => {},
    pushUserNotification: async () => {}
  });
  assert.equal(adminOverview.status, 200);
  const ov = await adminOverview.json();
  assert.equal(ov.ok, true);
  assert.ok(ov.kpis.totalRequests >= 3);
  assert.ok(ov.countries.some((c) => c.code === 'BD' && c.hits >= 2));
  assert.ok(ov.countries.some((c) => c.code === 'US' && c.hits >= 1));
  assert.equal(ov.hourlySeries.length, 24);
  assert.ok(ov.dailySeries.length >= 1);

  // Analyst cannot update playlist config (403), Owner can (200)
  const deniedCfg = await handlePlaylistAdminRoute({
    route: '/admin/playlists/config',
    request: new Request('https://ipxtv.xup.workers.dev/admin/playlists/config', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/admin/playlists/config'),
    body: { platformFeedMode: 'custom_override', customOverrideUrl: 'http://127.0.0.1/bad.m3u' },
    decoded: { uid: 'analyst_u', email: 'analyst@example.com' },
    uid: 'analyst_u',
    fs,
    jsonResponse,
    requireRole: () => jsonResponse({ ok: false, error: 'Forbidden' }, 403),
    writeAuditLog: async () => {}
  });
  assert.equal(deniedCfg.status, 403);

  const ssrfAdminCfg = await handlePlaylistAdminRoute({
    route: '/admin/playlists/config',
    request: new Request('https://ipxtv.xup.workers.dev/admin/playlists/config', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/admin/playlists/config'),
    body: { platformFeedMode: 'custom_override', customOverrideUrl: 'http://169.254.169.254/bad.m3u' },
    decoded: { uid: adminUid, email: 'owner@example.com' },
    uid: adminUid,
    fs,
    jsonResponse,
    requireRole: () => null,
    writeAuditLog: async () => {}
  });
  assert.equal(ssrfAdminCfg.status, 400);

  // Admin disables user playlist -> public endpoint returns 403
  const modDis = await handlePlaylistAdminRoute({
    route: '/admin/playlists/moderate',
    request: new Request('https://ipxtv.xup.workers.dev/admin/playlists/moderate', { method: 'POST' }),
    urlObj: new URL('https://ipxtv.xup.workers.dev/admin/playlists/moderate'),
    body: { action: 'disable', playlistId: pid, reason: 'Policy review' },
    decoded: { uid: adminUid, email: 'owner@example.com' },
    uid: adminUid,
    fs,
    jsonResponse,
    requireRole: () => null,
    writeAuditLog: async () => {}
  });
  assert.equal(modDis.status, 200);

  const blockedFeed = await handlePublicPlaylistRoute({
    route: `/p/${pid}/index.m3u`,
    request: new Request(`https://axtv.xup.workers.dev/p/${pid}/index.m3u`),
    urlObj: new URL(`https://axtv.xup.workers.dev/p/${pid}/index.m3u`),
    fs,
    jsonResponse
  });
  assert.equal(blockedFeed.status, 403);
});
