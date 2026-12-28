import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { buildPagesSite } from './build.mjs';
import { handlePagesRequest } from './_worker.js';

test('buildPagesSite creates a clean complete dist bundle for axtv.pages.dev', () => {
  const res = buildPagesSite({
    firebaseApiKey: '',
    commitSha: 'abcdef1234567890',
    branch: 'main'
  });

  assert.ok(res.fileCount > 10, 'Expected >10 output files in dist');
  assert.ok(fs.existsSync(path.join(res.distDir, 'index.html')));
  assert.ok(fs.existsSync(path.join(res.distDir, '_headers')));
  assert.ok(fs.existsSync(path.join(res.distDir, '_redirects')));
  assert.ok(fs.existsSync(path.join(res.distDir, '_worker.js')));
  assert.ok(fs.existsSync(path.join(res.distDir, '_routes.json')));
  assert.ok(fs.existsSync(path.join(res.distDir, 'build-info.json')));
  assert.ok(fs.existsSync(path.join(res.distDir, 'WEB', 'index.html')));
  assert.ok(fs.existsSync(path.join(res.distDir, 'TG', 'index.html')));
  assert.ok(fs.existsSync(path.join(res.distDir, 'APPs', 'index.html')));
  assert.ok(fs.existsSync(path.join(res.distDir, 'Status', 'index.html')));
  assert.equal(fs.existsSync(path.join(res.distDir, 'firebase-config.json')), false);

  const info = JSON.parse(fs.readFileSync(path.join(res.distDir, 'build-info.json'), 'utf8'));
  assert.equal(info.site, 'axtv.pages.dev');
  assert.equal(info.commit, 'abcdef123456');
  assert.equal(info.branch, 'main');
  assert.equal(info.firebaseConfigured, false);

  const routes = JSON.parse(fs.readFileSync(path.join(res.distDir, '_routes.json'), 'utf8'));
  assert.equal(routes.version, 1);
  assert.ok(routes.include.includes('/__edge-health'));
  assert.ok(routes.include.includes('/live/*'));
});

test('buildPagesSite stages firebase-config.json only for valid AIza keys', () => {
  const invalidRes = buildPagesSite({ firebaseApiKey: 'not-a-valid-key' });
  assert.equal(fs.existsSync(path.join(invalidRes.distDir, 'firebase-config.json')), false);

  const validKey = 'AIzaSyTestKey1234567890abcdefghij';
  const validRes = buildPagesSite({ firebaseApiKey: validKey });
  const cfgPath = path.join(validRes.distDir, 'firebase-config.json');
  assert.ok(fs.existsSync(cfgPath));
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  assert.equal(cfg.apiKey, validKey);
  assert.equal(cfg.streakApiUrl, 'https://ipxtv.xup.workers.dev');
  assert.equal(cfg.adminPortalUrl, 'https://ipstv.xup.workers.dev');

  // Leave dist clean without test key
  buildPagesSite({ firebaseApiKey: '' });
});

test('handlePagesRequest handles edge health, /AB redirect, /Status/Log 404, /live proxy, and static ASSETS', async () => {
  const healthRes = await handlePagesRequest(new Request('https://axtv.pages.dev/__edge-health'));
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.site, 'axtv.pages.dev');

  const abRes = await handlePagesRequest(new Request('https://axtv.pages.dev/AB/'));
  assert.equal(abRes.status, 301);
  assert.equal(abRes.headers.get('Location'), 'https://ipstv.xup.workers.dev/');

  const logRes = await handlePagesRequest(new Request('https://axtv.pages.dev/Status/Log/'));
  assert.equal(logRes.status, 404);
  assert.match(logRes.headers.get('X-Robots-Tag') || '', /noindex/i);

  const svgRes = await handlePagesRequest(
    new Request('https://axtv.pages.dev/live/status.svg'),
    {},
    async (targetUrl) => {
      assert.equal(targetUrl, 'https://axtv.xup.workers.dev/live/status.svg');
      return new Response('<svg/>', { status: 200, headers: { 'Content-Type': 'image/svg+xml' } });
    }
  );
  assert.equal(svgRes.status, 200);
  assert.equal(await svgRes.text(), '<svg/>');

  const staticRes = await handlePagesRequest(
    new Request('https://axtv.pages.dev/'),
    {
      ASSETS: {
        fetch: async () => new Response('<h1>OK</h1>', { status: 200, headers: { 'Content-Type': 'text/html' } })
      }
    }
  );
  assert.equal(staticRes.status, 200);
  assert.equal(staticRes.headers.get('X-Content-Type-Options'), 'nosniff');
});

test('Cloudflare Pages bundle satisfies size/count/_routes/_headers limits and workflow does not mask Pages failures', () => {
  const res = buildPagesSite({ firebaseApiKey: '', commitSha: 'abcdef1234567890', branch: 'AB' });
  assert.ok(res.fileCount < 20000, 'Pages bundle must stay well below 20,000 file cap');

  const walkCheck = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkCheck(full);
      else if (entry.isFile()) {
        const size = fs.statSync(full).size;
        assert.ok(size < 25 * 1024 * 1024, `File exceeds Cloudflare Pages 25 MiB cap: ${full}`);
      }
    }
  };
  walkCheck(res.distDir);

  const routes = JSON.parse(fs.readFileSync(path.join(res.distDir, '_routes.json'), 'utf8'));
  const allRules = [...(routes.include || []), ...(routes.exclude || [])];
  assert.ok((routes.include || []).length >= 1, '_routes.json must have at least 1 include rule');
  assert.ok(allRules.length <= 100, '_routes.json cannot exceed 100 rules');
  for (const r of allRules) {
    assert.ok(r.startsWith('/') && r.length <= 100, `Invalid _routes.json pattern: ${r}`);
  }

  const headersText = fs.readFileSync(path.join(res.distDir, '_headers'), 'utf8');
  assert.ok(headersText.includes('/build-info.json\n  Cache-Control: no-store, max-age=0'));
  assert.ok(headersText.includes('/firebase-config.json\n  Cache-Control: no-store, max-age=0'));

  const workflow = fs.readFileSync(path.resolve('.github/workflows/cloudflare-worker-deploy.yml'), 'utf8');
  const deployPagesBlock = workflow.slice(workflow.indexOf('deploy_pages:'), workflow.indexOf('live_monitor:'));
  assert.equal(/^\s*continue-on-error:\s*true\s*$/m.test(deployPagesBlock.split('steps:')[0]), false, 'deploy_pages job must not silently swallow errors with continue-on-error: true');
  assert.ok(deployPagesBlock.includes('build-info.json'), 'deploy_pages must verify live deployed commit via build-info.json');
  assert.ok(workflow.includes('node --test workers/pages-site/build.test.mjs'), 'core job must execute pages-site build tests');
});

test('axtv.pages.dev includes /Studio/, /playlist-engine.js, and proxies /index.m3u, /iptv/*, and /p/*', async () => {
  const res = buildPagesSite({ firebaseApiKey: '', commitSha: 'abcdef1234567890', branch: 'main' });
  assert.ok(fs.existsSync(path.join(res.distDir, 'PlayList', 'index.html')));
  assert.ok(fs.existsSync(path.join(res.distDir, 'Studio', 'index.html')));
  assert.ok(fs.existsSync(path.join(res.distDir, 'playlist-engine.js')));

  const routes = JSON.parse(fs.readFileSync(path.join(res.distDir, '_routes.json'), 'utf8'));
  for (const r of ['/index.m3u', '/iptv/index.m3u', '/iptv/index.m3u8', '/p/*']) {
    assert.ok(routes.include.includes(r), `_routes.json missing ${r}`);
  }

  let forwardedCountry = '';
  const m3uRes = await handlePagesRequest(
    new Request('https://axtv.pages.dev/p/pl_demo/index.m3u', {
      headers: { 'CF-IPCountry': 'BD' }
    }),
    {},
    async (targetUrl, init) => {
      assert.equal(targetUrl, 'https://ipxtv.xup.workers.dev/p/pl_demo/index.m3u');
      forwardedCountry = init.headers instanceof Headers
        ? init.headers.get('X-Viewer-Country')
        : init.headers['X-Viewer-Country'];
      return new Response('#EXTM3U\n', { status: 200, headers: { 'Content-Type': 'audio/x-mpegurl' } });
    }
  );
  assert.equal(m3uRes.status, 200);
  assert.equal(forwardedCountry, 'BD');
});

test('axtv.pages.dev prefers API_WORKER Service Binding and falls back to default playlist on Error 1042', async () => {
  const wranglerToml = fs.readFileSync(path.resolve('workers/pages-site/wrangler.toml'), 'utf8');
  assert.ok(wranglerToml.includes('binding = "API_WORKER"'), 'pages-site wrangler.toml must declare API_WORKER binding');
  assert.ok(wranglerToml.includes('service = "ipxtv"'), 'pages-site wrangler.toml API_WORKER must bind to ipxtv');

  // 1. Service Binding preferred
  let httpCalled = false;
  const boundRes = await handlePagesRequest(
    new Request('https://axtv.pages.dev/index.m3u', { headers: { 'CF-IPCountry': 'US' } }),
    {
      API_WORKER: {
        fetch: async (req) => {
          assert.equal(req.url, 'https://ipxtv.xup.workers.dev/index.m3u');
          return new Response('#EXTM3U\n#EXTINF:-1,Pages Bound\nhttps://live.example/p.m3u8\n', {
            status: 200,
            headers: { 'Content-Type': 'audio/x-mpegurl' }
          });
        }
      }
    },
    async () => {
      httpCalled = true;
      throw new Error('HTTP fetch should not run when API_WORKER binding exists');
    }
  );
  assert.equal(boundRes.status, 200);
  assert.equal(httpCalled, false);
  assert.equal(boundRes.headers.get('X-Playlist-Source'), 'service-binding');

  // 2. Fallback on Error 1042
  const fallbackRes = await handlePagesRequest(
    new Request('https://axtv.pages.dev/index.m3u'),
    {},
    async (targetUrl) => {
      const u = String(targetUrl);
      if (u.startsWith('https://ipxtv.xup.workers.dev/')) {
        return new Response('error code: 1042', { status: 404, headers: { 'Content-Type': 'text/plain' } });
      }
      if (u.includes('tapmad_bd.m3u')) {
        return new Response('#EXTM3U\n#EXTINF:-1,Pages Fallback Sports\nhttps://cdn.example/s1.m3u8\n', { status: 200 });
      }
      return new Response('', { status: 500 });
    }
  );
  assert.equal(fallbackRes.status, 200);
  assert.equal(fallbackRes.headers.get('X-Playlist-Source'), 'default-fallback-1042');
  assert.equal(fallbackRes.headers.get('X-Channel-Count'), '1');
  const text = await fallbackRes.text();
  assert.ok(text.startsWith('#EXTM3U') && text.includes('Pages Fallback Sports'));
});



