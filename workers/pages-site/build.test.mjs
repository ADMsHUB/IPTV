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
