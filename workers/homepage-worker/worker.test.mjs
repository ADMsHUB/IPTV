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

test('returns empty 404 with noindex on /Status/Log and all subpaths', async () => {
  const mockAssets = {
    fetch: async () => new Response('<h1>SHOULD NOT SERVE</h1>', { status: 200 })
  };
  for (const path of ['/Status/Log', '/Status/Log/', '/status/log/', '/Status/Log/index.html', '/Status/Log/extra']) {
    const res = await handleHomepageRequest(
      new Request(`https://axtv.xup.workers.dev${path}`),
      { ASSETS: mockAssets }
    );
    assert.equal(res.status, 404, path);
    assert.equal(await res.text(), '', path);
    assert.ok(String(res.headers.get('x-robots-tag') || '').includes('noindex'), path);
    assert.equal(res.headers.get('cache-control'), 'no-store, max-age=0', path);
  }
});

test('keeps /Status/ forwarded to ASSETS as-is', async () => {
  const mockAssets = {
    fetch: async () => new Response('<h1>Status Page</h1>', { status: 200, headers: { 'Content-Type': 'text/html' } })
  };
  const res = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/Status/'),
    { ASSETS: mockAssets }
  );
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '<h1>Status Page</h1>');
});

test('allows CORS from ipstv.xup.workers.dev on /data/*.json and OPTIONS preflight while blocking untrusted origins', async () => {
  const mockAssets = {
    fetch: async () => new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } })
  };

  const allowedGet = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/data/change-logs.json', {
      headers: { Origin: 'https://ipstv.xup.workers.dev' }
    }),
    { ASSETS: mockAssets }
  );
  assert.equal(allowedGet.status, 200);
  assert.equal(allowedGet.headers.get('access-control-allow-origin'), 'https://ipstv.xup.workers.dev');

  const allowedPreflight = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/data/status.json', {
      method: 'OPTIONS',
      headers: { Origin: 'https://ipstv.xup.workers.dev' }
    }),
    { ASSETS: mockAssets }
  );
  assert.equal(allowedPreflight.status, 204);
  assert.equal(allowedPreflight.headers.get('access-control-allow-origin'), 'https://ipstv.xup.workers.dev');

  const blockedGet = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/data/change-logs.json', {
      headers: { Origin: 'https://evil.example' }
    }),
    { ASSETS: mockAssets }
  );
  assert.equal(blockedGet.status, 200);
  assert.equal(blockedGet.headers.get('access-control-allow-origin'), null);
});

test('/auth and /auth.html exclude Phone OTP login, support Google/Email/Telegram tabs, valid JS syntax, and Android web asset parity', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const pubAuth = fs.readFileSync(path.resolve('public/auth.html'), 'utf8');
  const appAuth = fs.readFileSync(path.resolve('app/src/main/assets/web/auth.html'), 'utf8');
  assert.equal(pubAuth, appAuth, 'public/auth.html and app/src/main/assets/web/auth.html must stay in sync');

  for (const removedToken of [
    'data-auth-tab="phone"',
    'id="pane-phone"',
    'id="phoneCountrySelect"',
    'id="phoneNumberInput"',
    'id="sendOtpBtn"',
    'id="phoneVerifyForm"',
    'id="otpCodeInput"',
    'id="verifyOtpBtn"',
    'id="resendOtpBtn"',
    'id="recaptchaContainer"',
    'RecaptchaVerifier',
    'signInWithPhoneNumber',
    'phoneRegionGuide'
  ]) {
    assert.equal(pubAuth.includes(removedToken), false, `Phone auth token ${removedToken} should be removed from auth.html`);
  }

  for (const keptToken of [
    'data-auth-tab="google"',
    'data-auth-tab="email"',
    'data-auth-tab="telegram"',
    'id="pane-google"',
    'id="pane-email"',
    'id="pane-telegram"'
  ]) {
    assert.ok(pubAuth.includes(keptToken), `Missing ${keptToken} in auth.html`);
  }

  const modMatch = pubAuth.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(modMatch, 'Expected module script inside auth.html');
  // Strip static ES import declarations before checking body syntax with AsyncFunction
  const strippedBody = modMatch[1].replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '');
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  new AsyncFunction(strippedBody);

  const mockAssets = {
    fetch: async () => new Response(pubAuth, { status: 200, headers: { 'Content-Type': 'text/html' } })
  };
  const authRes = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/auth'),
    { ASSETS: mockAssets }
  );
  assert.equal(authRes.status, 200);
  const body = await authRes.text();
  assert.equal(body.includes('id="pane-phone"'), false);
  assert.ok(body.includes('data-auth-tab="google"'));
});
