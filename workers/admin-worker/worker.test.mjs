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

