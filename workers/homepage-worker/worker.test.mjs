import test from 'node:test';
import assert from 'node:assert/strict';
import { handleHomepageRequest } from './src/index.js';

test('redirects /AB, /ab, and /AB/subpaths to ipstv.xup.workers.dev with 301', async () => {
  for (const path of ['/AB', '/ab', '/AB/', '/AB/index.html', '/ab/users']) {
    const res = await handleHomepageRequest(new Request(`https://axtv.xup.workers.dev${path}`), {});
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), 'https://ipstv.xup.workers.dev/');
    assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  }
});

test('serves dynamic /firebase-config.json when FIREBASE_WEB_API_KEY is valid', async () => {
  const res = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/firebase-config.json'),
    {
      FIREBASE_WEB_API_KEY: 'AIzaSyHomepageTestKey1234567890abcd',
      FIREBASE_SERVICE_ACCOUNT: '{"private_key":"MUST_NOT_LEAK"}'
    }
  );
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.equal(text.includes('MUST_NOT_LEAK'), false);
  const cfg = JSON.parse(text);
  assert.equal(cfg.streakApiUrl, 'https://ipxtv.xup.workers.dev');
  assert.equal(cfg.adminPortalUrl, 'https://ipstv.xup.workers.dev');
  assert.equal(res.headers.get('cache-control'), 'no-store, max-age=0');
});

test('forwards normal requests to ASSETS binding with security headers', async () => {
  const mockAssets = {
    fetch: async () => new Response('<h1>ADMxTV</h1>', { status: 200, headers: { 'Content-Type': 'text/html' } })
  };
  const res = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/WEB/'),
    { ASSETS: mockAssets }
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await res.text(), '<h1>ADMxTV</h1>');
});

test('falls back to static /firebase-config.json asset when Worker env key is absent', async () => {
  let called = false;
  const mockAssets = {
    fetch: async () => {
      called = true;
      return new Response('{"apiKey":"from-static"}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
  };
  const res = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/firebase-config.json'),
    { ASSETS: mockAssets }
  );
  assert.equal(called, true);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store, max-age=0');
});

test('allows Telegram WebApp iframe framing on /TG/ Mini App paths', async () => {
  const mockAssets = {
    fetch: async () => new Response('<h1>Mini App</h1>', { status: 200, headers: { 'Content-Type': 'text/html' } })
  };
  const res = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/TG/'),
    { ASSETS: mockAssets }
  );
  assert.equal(res.status, 200);
  const csp = String(res.headers.get('content-security-policy') || '');
  assert.ok(csp.includes('https://web.telegram.org'));
  assert.ok(csp.includes('https://*.telegram.org'));
});

