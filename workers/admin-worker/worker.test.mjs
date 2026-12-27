import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAdminRequest } from './src/index.js';

test('robots.txt blocks all crawlers with strict security headers', async () => {
  const res = await handleAdminRequest(new Request('https://ipstv.xup.workers.dev/robots.txt'), {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive, nosnippet');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.match(await res.text(), /Disallow:\s*\//);
});

test('redirects /AB on ipstv.xup.workers.dev back to root /', async () => {
  const res = await handleAdminRequest(new Request('https://ipstv.xup.workers.dev/AB'), {});
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), '/');
});

test('enforces Cloudflare Access Zero Trust header when ACCESS_TEAM_DOMAIN and ACCESS_AUD are configured', async () => {
  const res = await handleAdminRequest(
    new Request('https://ipstv.xup.workers.dev/'),
    {
      ACCESS_TEAM_DOMAIN: 'myteam.cloudflareaccess.com',
      ACCESS_AUD: 'expected-audience-tag'
    }
  );
  assert.equal(res.status, 403);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
});

test('serves dynamic /firebase-config.json and reports Zero Trust status via /__edge-health', async () => {
  const cfgRes = await handleAdminRequest(
    new Request('https://ipstv.xup.workers.dev/firebase-config.json'),
    {
      FIREBASE_WEB_API_KEY: 'AIzaSyAdminTestPublicKey1234567890',
      FIREBASE_SERVICE_ACCOUNT: '{"private_key":"SECRET"}'
    }
  );
  assert.equal(cfgRes.status, 200);
  const raw = await cfgRes.text();
  assert.equal(raw.includes('SECRET'), false);
  assert.equal(JSON.parse(raw).streakApiUrl, 'https://ipxtv.xup.workers.dev');

  const hRes = await handleAdminRequest(new Request('https://ipstv.xup.workers.dev/__edge-health'), {});
  assert.equal(hRes.status, 200);
  assert.equal(hRes.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
  assert.equal(hRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  const h = await hRes.json();
  assert.equal(h.worker, 'ipstv');
  assert.equal(h.zeroTrustEnabled, false);
});

test('preserves OAuth popup COOP header and X-Frame-Options DENY on static asset responses', async () => {
  const res = await handleAdminRequest(
    new Request('https://ipstv.xup.workers.dev/'),
    {
      ASSETS: {
        fetch: async () => new Response('<html></html>', { status: 200, headers: { 'Content-Type': 'text/html' } })
      }
    }
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
});

test('RoadMap Control Center modules are mounted in IPSTV index.html, bilingual, and free of hardcoded secrets', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const base = path.resolve('workers/admin-worker/public');
  const html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(base, 'app.js'), 'utf8');
  const rmJs = fs.readFileSync(path.join(base, 'roadmap.js'), 'utf8');
  const rmViews = fs.readFileSync(path.join(base, 'roadmapViews.js'), 'utf8');
  const rmI18n = fs.readFileSync(path.join(base, 'roadmapI18n.js'), 'utf8');
  const rmCss = fs.readFileSync(path.join(base, 'roadmap.css'), 'utf8');

  assert.ok(html.includes('./roadmap.css'), 'index.html must link ./roadmap.css');
  assert.ok(html.includes('data-page="roadmap"'), 'index.html must include RoadMap Center nav button');
  assert.ok(html.includes('id="roadmapMount"'), 'index.html must include #roadmapMount');
  assert.ok(appJs.includes('developer: 1') && appJs.includes('initRoadmap'), 'app.js must wire developer role and initRoadmap');
  assert.ok(rmI18n.includes("bn:") && rmI18n.includes("en:"), 'roadmapI18n must include EN & BN dictionaries');
  assert.ok(rmViews.includes('safeGhUrl') && rmViews.includes('esc('), 'roadmapViews must escape dynamic HTML and allowlist GitHub URLs');
  assert.ok(rmCss.includes('.rm-kanban') && rmCss.includes('.rm-gantt-wrap') && rmCss.includes('.rm-graph-wrap'), 'roadmap.css must style Kanban, Gantt, and Dependency Graph');
  for (const secret of ['GEMINI_API_KEY=', 'TELEGRAM_BOT_TOKEN', 'BEGIN PRIVATE KEY']) {
    assert.equal(rmJs.includes(secret) || rmViews.includes(secret), false, `Frontend must never embed ${secret}`);
  }
});

test('/__edge-health allows CORS for ADMxTV origins and blocks untrusted origins', async () => {
  const allowedOrigins = [
    'https://axtv.xup.workers.dev',
    'https://axtv.pages.dev',
    'https://ipstv.xup.workers.dev',
    'https://admshub.github.io',
    'https://livefyiptv.web.app',
    'https://appassets.androidplatform.net',
    'https://ais-dev-demo-123.asia-southeast1.run.app'
  ];
  for (const origin of allowedOrigins) {
    const res = await handleAdminRequest(
      new Request('https://ipstv.xup.workers.dev/__edge-health', { headers: { Origin: origin } }),
      {}
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), origin);
    assert.equal(res.headers.get('vary'), 'Origin');
  }

  const optRes = await handleAdminRequest(
    new Request('https://ipstv.xup.workers.dev/__edge-health', {
      method: 'OPTIONS',
      headers: { Origin: 'https://axtv.xup.workers.dev' }
    }),
    {}
  );
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get('access-control-allow-origin'), 'https://axtv.xup.workers.dev');

  const blocked = await handleAdminRequest(
    new Request('https://ipstv.xup.workers.dev/__edge-health', { headers: { Origin: 'https://evil.example' } }),
    {}
  );
  assert.equal(blocked.status, 200);
  assert.equal(blocked.headers.get('access-control-allow-origin'), null);
});

test('RoadMap CheckList view is mounted, bilingual, escapes dynamic HTML, and exposes zero secrets', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const base = path.resolve('workers/admin-worker/public');
  const rmJs = fs.readFileSync(path.join(base, 'roadmap.js'), 'utf8');
  const clViews = fs.readFileSync(path.join(base, 'roadmapChecklistViews.js'), 'utf8');
  const rmI18n = fs.readFileSync(path.join(base, 'roadmapI18n.js'), 'utf8');
  const rmCss = fs.readFileSync(path.join(base, 'roadmap.css'), 'utf8');

  assert.ok(rmJs.includes('renderCheckListTab') && rmJs.includes("id: 'checklist'"), 'roadmap.js must wire CheckList tab');
  assert.ok(rmJs.includes("roadmap:verify"), 'roadmap.js must gate verify actions on roadmap:verify');
  assert.ok(clViews.includes('esc(') && clViews.includes('safeGhUrl('), 'roadmapChecklistViews must escape HTML and allowlist GitHub URLs');
  assert.ok(rmI18n.includes("tab_checklist: 'CheckList'") && rmI18n.includes("tab_checklist: 'চেকলিস্ট'"), 'roadmapI18n must include EN & BN CheckList keys');
  assert.ok(rmCss.includes('.rm-cl-score-card') && rmCss.includes('@media print'), 'roadmap.css must style CheckList and print reports');
  for (const secret of ['GEMINI_API_KEY=', 'TELEGRAM_BOT_TOKEN', 'BEGIN PRIVATE KEY']) {
    assert.equal(clViews.includes(secret), false, `CheckList UI must never embed ${secret}`);
  }
});

test('FAST optimizations: admin debounced searches, Load More pagination controls, and Vary: Accept-Encoding headers', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const base = path.resolve('workers/admin-worker/public');
  const appJs = fs.readFileSync(path.join(base, 'app.js'), 'utf8');
  const supJs = fs.readFileSync(path.join(base, 'support.js'), 'utf8');
  const vaultJs = fs.readFileSync(path.join(base, 'vault.js'), 'utf8');
  const viewsJs = fs.readFileSync(path.join(base, 'views.js'), 'utf8');
  const adminHeaders = fs.readFileSync(path.join(base, '_headers'), 'utf8');

  assert.ok(appJs.includes('userSearchTimer') && appJs.includes('auditSearchTimer'), 'admin app.js must debounce user and audit searches');
  assert.ok(appJs.includes('usersLoadMoreBtn') && appJs.includes('eventsLoadMoreBtn') && appJs.includes('auditLoadMoreBtn'), 'admin app.js must wire Load More pagination');
  assert.ok(supJs.includes('supSearchTimer') && supJs.includes('supLoadMoreBtn'), 'admin support.js must debounce search and wire pagination');
  assert.ok(vaultJs.includes('tmSearchTimer') && vaultJs.includes('destTopicSearchTimer'), 'admin vault.js must debounce topic searches');
  assert.ok(viewsJs.includes('redisConfigured') && viewsJs.includes('Hybrid Speed Cache'), 'admin views.js must render hybrid cache status');
  assert.ok(adminHeaders.includes('/*.webp') && adminHeaders.includes('/*.html\n  Cache-Control: no-store, max-age=0'));

  const assetRes = await handleAdminRequest(
    new Request('https://ipstv.xup.workers.dev/app.js'),
    {
      ASSETS: {
        fetch: async () => new Response('console.log("ok");', { status: 200, headers: { 'Content-Type': 'application/javascript' } })
      }
    }
  );
  assert.equal(assetRes.status, 200);
  assert.ok(String(assetRes.headers.get('vary') || '').toLowerCase().includes('accept-encoding'));
});

test('PlayList Control Center & Geo-Time Analytics module is wired into IPSTV Admin safely', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const base = path.resolve('workers/admin-worker/public');
  const html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(base, 'app.js'), 'utf8');
  const plJs = fs.readFileSync(path.join(base, 'playlists.js'), 'utf8');
  const css = fs.readFileSync(path.join(base, 'styles.css'), 'utf8');

  assert.ok(html.includes('data-page="playlists"') && html.includes('id="playlistsMount"'));
  assert.ok(appJs.includes('./playlists.js') && appJs.includes('initPlaylists') && appJs.includes('onPlaylistsShown'));
  assert.ok(plJs.includes('/admin/playlists/overview') && plJs.includes('/admin/playlists/config') && plJs.includes('/admin/playlists/moderate'));
  assert.ok(plJs.includes('esc(') && plJs.includes('countryFlag(') && plJs.includes('hourBdtLabel'));
  assert.ok(css.includes('.pl-hourly-chart') && css.includes('.pl-country-row'));
  for (const secret of ['GEMINI_API_KEY=', 'TELEGRAM_BOT_TOKEN', 'BEGIN PRIVATE KEY']) {
    assert.equal(plJs.includes(secret), false, `Admin PlayList module must never embed ${secret}`);
  }
});






