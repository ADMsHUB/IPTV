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

test('streak-client.js uses Firebase 13.4.0, shared auth state, ?next= return path, and matches Android web asset', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const pubStreak = fs.readFileSync(path.resolve('public/streak-client.js'), 'utf8');
  const appStreak = fs.readFileSync(path.resolve('app/src/main/assets/web/streak-client.js'), 'utf8');
  assert.equal(pubStreak, appStreak, 'public/streak-client.js and app/src/main/assets/web/streak-client.js must stay in sync');

  const pubAppJs = fs.readFileSync(path.resolve('public/app.js'), 'utf8');
  const appAppJs = fs.readFileSync(path.resolve('app/src/main/assets/web/app.js'), 'utf8');
  assert.equal(pubAppJs, appAppJs, 'public/app.js and app/src/main/assets/web/app.js must stay in sync');

  assert.equal(pubStreak.includes('firebasejs/10.14.1'), false, 'streak-client.js must not use mismatched Firebase 10.14.1 SDK');
  assert.ok(pubStreak.includes('firebasejs/13.4.0/firebase-auth.js'), 'streak-client.js must match Firebase 13.4.0 SDK');
  assert.ok(pubStreak.includes('browserLocalPersistence'), 'streak-client.js must enable browserLocalPersistence');
  assert.ok(pubStreak.includes('admxtv:auth-state'), 'streak-client.js must listen for host admxtv:auth-state sync');
  assert.ok(pubStreak.includes('auth.html?next='), 'streak-client.js Sign In link must preserve ?next= return URL');
  assert.ok(pubStreak.includes('requestGoogleSignIn'), 'streak-client.js must delegate Sign In to AndroidADMxTV when in native WebView');
  assert.ok(pubAppJs.includes('window.__ADMXTV_FB_USER__ = fbUser'), 'app.js must expose host Firebase user to streak-client.js');

  const pubStyles = fs.readFileSync(path.resolve('public/styles.css'), 'utf8');
  const appStyles = fs.readFileSync(path.resolve('app/src/main/assets/web/styles.css'), 'utf8');
  assert.equal(pubStyles, appStyles, 'public/styles.css and app/src/main/assets/web/styles.css must stay in sync');
  assert.ok(pubStyles.includes('.epg-reminder-banner[hidden]'), 'styles.css must explicitly hide .epg-reminder-banner[hidden]');

  const pubWebHtml = fs.readFileSync(path.resolve('public/WEB/index.html'), 'utf8');
  const appWebHtml = fs.readFileSync(path.resolve('app/src/main/assets/web/WEB/index.html'), 'utf8');
  assert.equal(pubWebHtml, appWebHtml, 'public/WEB/index.html and app/src/main/assets/web/WEB/index.html must stay in sync');
  assert.equal(pubWebHtml.includes('<a href="../" class="header-logo-area" id="brandReloadLink"'), false, '/WEB logo must not navigate back to /');
  assert.ok(pubWebHtml.includes('id="brandReloadLink"'), 'WEB/index.html must keep #brandReloadLink');
});

test('/ADsWEB keeps only HilltopAds ad codes, removes other networks, and maintains Android web asset parity', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const pubAds = fs.readFileSync(path.resolve('public/ADsWEB/index.html'), 'utf8');
  const appAds = fs.readFileSync(path.resolve('app/src/main/assets/web/ADsWEB/index.html'), 'utf8');
  assert.equal(pubAds, appAds, 'public/ADsWEB/index.html and app/src/main/assets/web/ADsWEB/index.html must stay in sync');

  const pubSw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  const appSw = fs.readFileSync(path.resolve('app/src/main/assets/web/sw.js'), 'utf8');
  assert.equal(pubSw, appSw, 'public/sw.js and app/src/main/assets/web/sw.js must stay in sync');

  assert.ok(pubAds.includes('smooth-survey.com'), 'ADsWEB must keep HilltopAds VAST 3.0 URLs');
  assert.ok(pubAds.includes('juvenilechoice.com'), 'ADsWEB must keep HilltopAds MultiTag Video Slider URL');
  assert.ok(pubSw.includes('smooth-survey.com') && pubSw.includes('juvenilechoice.com'), 'sw.js must bypass cache for HilltopAds domains');

  for (const removed of ['vast.vstserv.com', 'spot_id=2033429', 'youradexchange.com/video/select.php', 's.magsrv.com/v1/vast.php']) {
    assert.equal(pubAds.includes(removed), false, `ADsWEB must remove ${removed}`);
    assert.equal(pubSw.includes(removed), false, `sw.js must remove ${removed}`);
  }

  const inlineScriptMatch = pubAds.match(/<script>\s*\n\s*\(function\s*\(\)\s*\{[\s\S]*?\}\)\(\);\s*\n\s*<\/script>/);
  assert.ok(inlineScriptMatch, 'Expected inline sandbox script inside ADsWEB/index.html');
  const scriptBody = inlineScriptMatch[0].replace(/^<script>/, '').replace(/<\/script>$/, '');
  new Function(scriptBody);
});

test('/TG/ Telegram Mini App uses @ABsUP design with live TV, streak, auth, zero demo text, and Android web asset parity', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  for (const rel of ['TG/index.html', 'TG/styles.css', 'TG/app.js']) {
    const pub = fs.readFileSync(path.resolve('public', rel), 'utf8');
    const app = fs.readFileSync(path.resolve('app/src/main/assets/web', rel), 'utf8');
    assert.equal(pub, app, `public/${rel} and app/src/main/assets/web/${rel} must stay in sync`);
  }

  const tgHtml = fs.readFileSync(path.resolve('public/TG/index.html'), 'utf8');
  const tgJs = fs.readFileSync(path.resolve('public/TG/app.js'), 'utf8');
  new Function(tgJs);

  for (const id of [
    'home',
    'live',
    'saved',
    'rewards',
    'profile',
    'video-player',
    'btnPrevCh',
    'btnNextCh',
    'btnFavCurrent',
    'btnPip',
    'btnMute',
    'btnFullscreen',
    'btnVerifyCheckIn',
    'milestonesContainer',
    'btnTgSignIn',
    'appsHub',
    'statusHub',
  ]) {
    assert.ok(tgHtml.includes(`id="${id}"`), `TG/index.html missing #${id}`);
  }

  assert.ok(tgHtml.includes('@ABsUP'), 'TG/index.html must include @ABsUP design credit');
  assert.ok(tgHtml.includes('t.me/ABsUPs'), 'TG/index.html must link to @ABsUPs on Telegram');
  assert.equal(/\bdemo\b/i.test(tgHtml), false, 'TG/index.html must not contain demo labels');
  assert.equal(/\bdemo\b/i.test(tgJs), false, 'TG/app.js must not contain demo labels or data');
  assert.ok(tgJs.includes('CloudStorage'), 'TG/app.js must support Telegram CloudStorage');
  assert.ok(tgJs.includes('BackButton'), 'TG/app.js must support Telegram BackButton');
  assert.ok(tgJs.includes('/auth/telegram'), 'TG/app.js must authenticate via /auth/telegram');
  const tgCss = fs.readFileSync(path.resolve('public/TG/styles.css'), 'utf8');
  assert.ok(tgJs.includes('/session/heartbeat'), 'TG/app.js must sync real Watch Streak heartbeats');
  assert.ok(tgCss.includes('.player-overlay.hidden'), 'TG/styles.css must hide .player-overlay.hidden');
  assert.ok(tgJs.includes('overlay.hidden = true'), 'TG/app.js must set overlay.hidden = true when playing');
  assert.ok(tgJs.includes('LIVE_SPORTS_URL') && tgJs.includes('MAIN_URL') && tgJs.includes('MOVIES_URL'), 'TG/app.js must use /WEB/ unified channel catalog');
  assert.ok(tgJs.includes('fetchTextWithProxyFallback'), 'TG/app.js must use proxy fallback like /WEB/');
  assert.ok(tgJs.includes('getActiveTelegramId') && tgJs.includes('scopedStorageKey'), 'TG/app.js must isolate storage per Telegram account');
  assert.ok(tgJs.includes('handlePossibleTelegramAccountSwitch') && tgJs.includes('mismatchedByClaim'), 'TG/app.js must auto-switch when Telegram account changes');
  assert.ok(tgHtml.includes('data-web-cat="live"') && tgHtml.includes('data-web-cat="movies"') && tgHtml.includes('data-web-cat="Bangla"'), 'TG/index.html must expose /WEB/ categories');
  const authHtml = fs.readFileSync(path.resolve('public/auth.html'), 'utf8');
  const appAuthHtml = fs.readFileSync(path.resolve('app/src/main/assets/web/auth.html'), 'utf8');
  assert.equal(authHtml, appAuthHtml, 'public/auth.html and app/src/main/assets/web/auth.html must stay in sync');
  assert.ok(authHtml.includes('getAuthTgInitData') && authHtml.includes('tgSwitchInFlight'), 'auth.html must auto-switch Telegram accounts inside Mini App');

  const webHtml = fs.readFileSync(path.resolve('public/WEB/index.html'), 'utf8');
  const webCss = fs.readFileSync(path.resolve('public/styles.css'), 'utf8');
  const webJs = fs.readFileSync(path.resolve('public/app.js'), 'utf8');
  assert.ok(webHtml.includes('id="webBottomNav"'), 'WEB/index.html must include floating 5-tab bottom nav');
  assert.equal(webHtml.includes('class="top-nav-pills"'), false, 'WEB/index.html must use bottom tabs only (no top-nav-pills)');
  assert.ok(webHtml.includes('id="minimalPlayerToggle"'), 'WEB/index.html Settings must include Minimal Player Mode toggle');
  assert.ok(webHtml.includes('id="webRewardsView"') && webHtml.includes('id="webProfileView"'), 'WEB/index.html must include Rewards and Profile tab views');
  assert.ok(webCss.includes('.video-player-container.minimal-player'), 'styles.css must style .minimal-player mode');
  assert.ok(webJs.includes('sf_minimal_player') && webJs.includes('initWebFiveTabShell'), 'app.js must wire Minimal Player toggle and 5-tab shell');

  for (const rel of ['home-dashboard.css', 'home-dashboard.js']) {
    const pub = fs.readFileSync(path.resolve('public', rel), 'utf8');
    const app = fs.readFileSync(path.resolve('app/src/main/assets/web', rel), 'utf8');
    assert.equal(pub, app, `public/${rel} and app/src/main/assets/web/${rel} must stay in sync`);
  }
  const hdJs = fs.readFileSync(path.resolve('public/home-dashboard.js'), 'utf8');
  const hdCss = fs.readFileSync(path.resolve('public/home-dashboard.css'), 'utf8');
  new Function(hdJs);
  assert.equal(/\bdemo\b/i.test(hdJs), false, 'home-dashboard.js must not contain mock/demo labels');
  assert.equal(hdJs.includes('root.className ='), false, 'home-dashboard.js must preserve host classes (use classList.add)');
  assert.ok(hdCss.includes('body.web-five-tab:not([data-web-tab="home"]) #webHomeDashboard'), 'home-dashboard.css must hide #webHomeDashboard on non-Home tabs');
  assert.ok(hdJs.includes('hideLivePulseCard'), 'home-dashboard.js must support hideLivePulseCard option');
  assert.ok(hdJs.includes('bindChartTooltip') && hdJs.includes('hd-resume-shelf') && hdJs.includes('CACHE_KEY'), 'home-dashboard.js must include tooltips, resume shelf, and telemetry cache');
  assert.ok(webJs.includes('onSelectCategory') && tgJs.includes('onSelectCategory'), 'WEB and TG must wire Home quick category chips');
  assert.ok(webHtml.includes('data-web-tab="live"'), 'WEB/index.html must default to live tab');
  assert.ok(webHtml.includes('id="webHomeDashboard"'), 'WEB/index.html must mount #webHomeDashboard');
  assert.ok(tgHtml.includes('id="tgHomeDashboard"'), 'TG/index.html must mount #tgHomeDashboard inside Home tab');
  assert.ok(tgHtml.includes('<button type="button" class="nav" data-page="home">'), 'TG/index.html must include inactive Home tab button');
  assert.ok(tgHtml.includes('class="page active" id="live" data-page="live"'), 'TG/index.html must default to Live TV page');
  assert.ok(tgJs.includes("let activePage = 'live';"), 'TG/app.js must default activePage to live');
  assert.ok(tgJs.includes('hideLivePulseCard: true'), 'TG/app.js must omit Live Stream Hub card on /TG/ Home tab');
  assert.ok(tgJs.includes('findChannelByHash') && tgJs.includes('slugifyChannelName') && tgJs.includes('hashchange'), 'TG/app.js must support channel URL hash deep-linking like /WEB/#deshe-bideshe');
});

test('/live/*.svg endpoints serve dynamic no-cache SVG cards from live Status JSON + Firestore + ipxtv data', async () => {
  const sampleStatus = {
    generatedAt: '2026-12-23T21:00:00.000Z',
    overallStatus: 'operational',
    uptimePercent: 99.12,
    endpoints: [
      { id: 'gh_home', name: 'GitHub Pages Home (/)', status: 'up', httpCode: 200, latencyMs: 125 },
      { id: 'fb_home', name: 'Firebase Hosting', status: 'up', httpCode: 200, latencyMs: 68 }
    ],
    github: {
      latestTag: 'v1.1.06.5',
      totalReleaseDownloads: 95,
      perPlatformDownloads: { android: 32, windows: 24, macos: 5, linux: 20, ios: 2, web: 12 }
    },
    analytics: {
      traffic: { pageViews: 610, uniqueSessions: 350, engagedSessions: 195, streamPlays: 3900, downloads: 0, signIns: 40, totalEvents: 4600 }
    },
    history: [
      { avgLatencyMs: 140 },
      { avgLatencyMs: 112 },
      { avgLatencyMs: 98 }
    ]
  };
  const sampleStreams = {
    generatedAt: '2026-12-23T21:05:00.000Z',
    summary: { total: 420, live: 251, offline: 168, maintenance: 1 }
  };

  const mockAssets = {
    fetch: async (req) => {
      const p = new URL(req.url).pathname;
      if (p === '/data/status.json') {
        return new Response(JSON.stringify(sampleStatus), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (p === '/data/stream-status.json') {
        return new Response(JSON.stringify(sampleStreams), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not Found', { status: 404 });
    }
  };

  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes('/traffic_metrics/live')) {
      return new Response(JSON.stringify({
        fields: {
          pageViews: { integerValue: '742' },
          streamPlays: { integerValue: '4125' },
          totalEvents: { integerValue: '5010' },
          updatedAt: { timestampValue: '2026-12-23T21:15:00.000Z' }
        }
      }), { status: 200 });
    }
    if (u.includes('/public_metrics/live')) {
      return new Response(JSON.stringify({
        fields: {
          totalUsers: { integerValue: '184' },
          guestUsers: { integerValue: '129' },
          signedInUsers: { integerValue: '55' },
          totalDownloads: { integerValue: '14' },
          androidDownloads: { integerValue: '8' }
        }
      }), { status: 200 });
    }
    if (u.includes('/health')) {
      return new Response(JSON.stringify({ ok: true, colo: 'SIN' }), { status: 200 });
    }
    return new Response('', { status: 404 });
  };

  const env = { ASSETS: mockAssets };
  const opts = { fetchFn: mockFetch };

  const dashRes = await handleHomepageRequest(new Request('https://axtv.xup.workers.dev/live/status-dashboard.svg'), env, opts);
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  assert.ok(String(dashRes.headers.get('cache-control')).includes('no-store'));
  const dashSvg = await dashRes.text();
  assert.ok(dashSvg.includes('<svg'));
  assert.ok(dashSvg.includes('99.12%'));
  assert.ok(dashSvg.includes('251'));
  assert.ok(dashSvg.includes('4,125'), 'Must reflect fresher Firestore streamPlays count');
  assert.ok(dashSvg.includes('742'), 'Must reflect fresher Firestore pageViews count');
  assert.ok(dashSvg.includes('SIN'), 'Must reflect live edge POP from ipxtv/health');

  const streamRes = await handleHomepageRequest(new Request('https://axtv.xup.workers.dev/live/stream-health.svg'), env, opts);
  assert.equal(streamRes.status, 200);
  const streamSvg = await streamRes.text();
  assert.ok(streamSvg.includes('251'));
  assert.ok(streamSvg.includes('168'));

  const platRes = await handleHomepageRequest(new Request('https://axtv.xup.workers.dev/live/platform-downloads.svg'), env, opts);
  assert.equal(platRes.status, 200);
  const platSvg = await platRes.text();
  assert.ok(platSvg.includes('109'), 'Must combine 95 GitHub + 14 portal downloads');
  assert.ok(platSvg.includes('40'), 'Must combine 32 GitHub + 8 portal Android downloads');

  const epRes = await handleHomepageRequest(new Request('https://axtv.xup.workers.dev/live/endpoints.svg'), env, opts);
  assert.equal(epRes.status, 200);
  const epSvg = await epRes.text();
  assert.ok(epSvg.includes('GitHub Pages Home'));
  assert.ok(epSvg.includes('IPXTV Streak'));

  const badgeRes = await handleHomepageRequest(new Request('https://axtv.xup.workers.dev/live/badge.svg?metric=streams'), env, opts);
  assert.equal(badgeRes.status, 200);
  const badgeSvg = await badgeRes.text();
  assert.ok(badgeSvg.includes('live channels'));
  assert.ok(badgeSvg.includes('251 / 420'));
});

test('/live/*.svg degrades gracefully when ASSETS and remote telemetry fail', async () => {
  const res = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/live/status-dashboard.svg'),
    {},
    { fetchFn: async () => { throw new Error('network down'); } }
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  const svg = await res.text();
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.includes('ADMxTV LIVE SYSTEM STATUS'));
  assert.ok(svg.includes('<title>'));
  assert.ok(svg.includes('prefers-reduced-motion: reduce'));
});

test('/live/architecture.svg, /live/telemetry.json, and /live/interactive deliver animated interactive SVG with glow, tooltips, connected highlight & accessibility', async () => {
  const mockAssets = {
    fetch: async (req) => {
      const p = new URL(req.url).pathname;
      if (p === '/data/status.json') {
        return new Response(JSON.stringify({
          generatedAt: '2026-12-24T00:00:00.000Z',
          overallStatus: 'operational',
          uptimePercent: 99.5,
          endpoints: [
            { id: 'gh_web', name: 'GitHub Pages WEB', status: 'up', httpCode: 200, latencyMs: 74 },
            { id: 'hls_proxy', name: 'HLS Proxy Worker', status: 'degraded', httpCode: 400, latencyMs: 210 }
          ],
          github: { latestTag: 'v1.1.06.5', totalReleaseDownloads: 90, perPlatformDownloads: { android: 30, windows: 20, linux: 15, web: 10, macos: 10, ios: 5 } },
          analytics: { traffic: { pageViews: 800, streamPlays: 4500, totalEvents: 5400 } }
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (p === '/data/stream-status.json') {
        return new Response(JSON.stringify({
          summary: { total: 420, live: 260, offline: 159, maintenance: 1 }
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not Found', { status: 404 });
    }
  };
  const env = { ASSETS: mockAssets };
  const opts = { skipRemote: true };

  // 1) Standalone animated architecture SVG
  const archRes = await handleHomepageRequest(new Request('https://axtv.xup.workers.dev/live/architecture.svg'), env, opts);
  assert.equal(archRes.status, 200);
  assert.equal(archRes.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  assert.ok(String(archRes.headers.get('cache-control')).includes('no-store'));
  const archSvg = await archRes.text();
  assert.ok(archSvg.includes('<svg'));
  assert.ok(archSvg.includes('animateMotion'), 'Must include live moving data-flow particles');
  assert.ok(archSvg.includes('nodeGlow'), 'Must include SVG glow filter');
  assert.ok(archSvg.includes('prefers-reduced-motion: reduce'), 'Must respect reduced-motion preference');
  assert.ok(archSvg.includes('<title>'), 'Must include native SVG hover tooltips');
  assert.ok(archSvg.includes('data-status="degraded"'), 'Must dynamically reflect degraded HLS Proxy status');

  // 2) Live telemetry JSON
  const jsonRes = await handleHomepageRequest(new Request('https://axtv.xup.workers.dev/live/telemetry.json'), env, opts);
  assert.equal(jsonRes.status, 200);
  assert.equal(jsonRes.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(jsonRes.headers.get('access-control-allow-origin'), '*');
  const payload = await jsonRes.json();
  assert.ok(Array.isArray(payload.topology.nodes) && payload.topology.nodes.length >= 10);
  assert.ok(Array.isArray(payload.topology.edges) && payload.topology.edges.length >= 12);
  const hlsNode = payload.topology.nodes.find((n) => n.id === 'hls_proxy');
  assert.equal(hlsNode.statusKey, 'degraded');

  // 3) Full interactive HTML explorer
  const htmlRes = await handleHomepageRequest(new Request('https://axtv.xup.workers.dev/live/interactive'), env, opts);
  assert.equal(htmlRes.status, 200);
  assert.equal(htmlRes.headers.get('content-type'), 'text/html; charset=utf-8');
  const html = await htmlRes.text();
  for (const token of [
    'smartTooltip',
    'detailDrawer',
    'toggleMotionBtn',
    'refreshBtn',
    'positionTooltip',
    'getConnected',
    'ArrowRight',
    'Escape',
    'prefers-reduced-motion',
    'is-pinned'
  ]) {
    assert.ok(html.includes(token), `Interactive HTML missing ${token}`);
  }
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scriptMatches.length > 0, 'Expected inline interactive script');
  new Function(scriptMatches[scriptMatches.length - 1][1]);
});

test('public/interactive-map.js and Status/index.html stay in sync with Android web assets and have valid syntax', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const pubJs = fs.readFileSync(path.resolve('public/interactive-map.js'), 'utf8');
  const appJs = fs.readFileSync(path.resolve('app/src/main/assets/web/interactive-map.js'), 'utf8');
  assert.equal(pubJs, appJs, 'interactive-map.js must match Android web asset');
  new Function(pubJs);

  const pubCss = fs.readFileSync(path.resolve('public/interactive-map.css'), 'utf8');
  const appCss = fs.readFileSync(path.resolve('app/src/main/assets/web/interactive-map.css'), 'utf8');
  assert.equal(pubCss, appCss, 'interactive-map.css must match Android web asset');

  const pubStatus = fs.readFileSync(path.resolve('public/Status/index.html'), 'utf8');
  const appStatus = fs.readFileSync(path.resolve('app/src/main/assets/web/Status/index.html'), 'utf8');
  assert.equal(pubStatus, appStatus, 'Status/index.html must match Android web asset');
  assert.ok(pubStatus.includes('interactiveArchitectureMount'));
  assert.ok(pubStatus.includes('interactive-map.js'));
  assert.ok(pubStatus.includes('interactive-map.css'));
});

test('account.html, account.css, account.js, auth.html stay in sync with Android web assets, link cleanly from WEB/TG, enforce v2.0 controls, and expose zero secrets', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  for (const rel of ['account.html', 'account.css', 'account.js', 'auth.html', 'WEB/index.html', 'TG/index.html', 'WEB/account/index.html', 'TG/account/index.html', 'sw.js']) {
    const pub = fs.readFileSync(path.resolve('public', rel), 'utf8');
    const app = fs.readFileSync(path.resolve('app/src/main/assets/web', rel), 'utf8');
    assert.equal(pub, app, `public/${rel} and app/src/main/assets/web/${rel} must stay in sync`);
  }

  const accHtml = fs.readFileSync(path.resolve('public/account.html'), 'utf8');
  const accJs = fs.readFileSync(path.resolve('public/account.js'), 'utf8');
  const authHtml = fs.readFileSync(path.resolve('public/auth.html'), 'utf8');
  const webHtml = fs.readFileSync(path.resolve('public/WEB/index.html'), 'utf8');
  const tgHtml = fs.readFileSync(path.resolve('public/TG/index.html'), 'utf8');

  assert.ok(webHtml.includes('href="./account"'), 'WEB Profile must link to /WEB/account');
  assert.ok(tgHtml.includes('href="./account"'), 'TG Profile must link to /TG/account');
  assert.ok(accJs.includes('linkWithPopup') && accJs.includes('/api/account/telegram/link'), 'account.js must wire Google linkWithPopup and Telegram deep-link flow');
  assert.ok(authHtml.includes('/auth/resolve-provider-session'), 'auth.html must resolve permanent UID after Google transfer/merge');
  assert.ok(accHtml.includes('id="actionModal"') && accJs.includes('conflictMergeCheckbox'), 'account UI must include optional Merge checkbox in conflict popup');
  assert.ok(accHtml.includes('id="langBtnBn"') && accHtml.includes('id="langBtnEn"'), 'account.html must include bilingual BN/EN toggle buttons');
  assert.ok(accJs.includes('credentialFromError') && accJs.includes('/api/account/providers/migrate'), 'account.js must support universal conflict migration');
  assert.ok(accJs.includes('/api/account/telegram/link-status'), 'account.js must poll bot-verified Telegram link conflicts');
  assert.equal(accHtml.includes('TELEGRAM_BOT_TOKEN') || accJs.includes('TELEGRAM_BOT_TOKEN'), false, 'Frontend must never reference TELEGRAM_BOT_TOKEN');
  assert.equal(accJs.includes('FIREBASE_SERVICE_ACCOUNT') || accJs.includes('BEGIN PRIVATE KEY'), false, 'Frontend must never contain private keys or service accounts');
  assert.equal(/api\.telegram\.org\/bot/i.test(accJs), false, 'Frontend must never call Telegram Bot API directly');

  // Verify /WEB/account and /TG/account serve account.html directly (200 OK) with rewritten root-relative asset URLs
  const mockAssets = {
    fetch: async () => new Response(accHtml, { status: 200, headers: { 'Content-Type': 'text/html' } })
  };
  for (const route of ['/WEB/account', '/TG/account', '/account']) {
    const res = await handleHomepageRequest(new Request(`https://axtv.xup.workers.dev${route}`), { ASSETS: mockAssets });
    assert.equal(res.status, 200, `${route} must return 200 OK`);
    assert.equal(res.headers.get('cache-control'), 'no-store, max-age=0');
    const body = await res.text();
    assert.ok(body.includes('href="/account.css?v=2.0.2"'), `${route} must rewrite account.css to root-relative`);
    assert.ok(body.includes('src="/account.js?v=2.0.2"'), `${route} must rewrite account.js to root-relative`);
    assert.ok(body.includes('href="/auth.html?next=/account.html"'), `${route} must rewrite auth.html to root-relative`);
    if (route === '/TG/account') {
      assert.ok(String(res.headers.get('content-security-policy') || '').includes('web.telegram.org'));
    }
  }
});

test('RoadMap push-sync pipeline keeps public/Android parity, valid JSON/JS, safe links, and loop-free workflow', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  for (const rel of ['RoadMap/index.html', 'data/roadmap.json', 'sw.js']) {
    const pub = fs.readFileSync(path.resolve('public', rel), 'utf8');
    const app = fs.readFileSync(path.resolve('app/src/main/assets/web', rel), 'utf8');
    assert.equal(pub, app, `public/${rel} and app/src/main/assets/web/${rel} must stay in sync`);
  }

  const roadmapHtml = fs.readFileSync(path.resolve('public/RoadMap/index.html'), 'utf8');
  const roadmapJson = JSON.parse(fs.readFileSync(path.resolve('public/data/roadmap.json'), 'utf8'));
  const swJs = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  const workflowYml = fs.readFileSync(path.resolve('.github/workflows/roadmap-sync.yml'), 'utf8');

  assert.equal(roadmapJson.schemaVersion, 1);
  assert.ok(Array.isArray(roadmapJson.milestones) && roadmapJson.milestones.length >= 12);
  assert.ok(Array.isArray(roadmapJson.recentUpdates));
  assert.ok(roadmapHtml.includes("../data/roadmap.json"), 'RoadMap must fetch ../data/roadmap.json dynamically');
  assert.ok(roadmapHtml.includes('isSafeGitHubCommitUrl'), 'RoadMap must validate GitHub commit links');
  assert.ok(roadmapHtml.includes('escapeHtml(u.message)'), 'RoadMap must escape commit messages before DOM injection');
  assert.ok(swJs.includes('/data/roadmap.json'), 'sw.js must bypass cache for /data/roadmap.json');
  assert.ok(workflowYml.includes('paths-ignore:') && workflowYml.includes('public/data/roadmap.json'), 'workflow must ignore generated roadmap.json to prevent push loops');
  assert.equal(workflowYml.includes('[skip ci]'), false, 'workflow must not include [skip ci] so Cloudflare deploy runs automatically');

  const inlineMatch = roadmapHtml.match(/<script>\s*\n\s*\(function initRoadMap\(\)[\s\S]*?\n\s*<\/script>/);
  assert.ok(inlineMatch, 'Expected inline initRoadMap script in RoadMap/index.html');
  const scriptBody = inlineMatch[0].replace(/^<script>/, '').replace(/<\/script>$/, '');
  new Function(scriptBody);
});

test('FAST optimizations: WebP images with preserved icons/OG, debounced searches, CDN _headers, Vary: Accept-Encoding, and Android parity', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. WebP UI images exist & stay synced while PWA icons & OG backups stay untouched
  for (const rel of [
    'assets/tg-bot-avatar.webp',
    'assets/tg-bot-avatar.jpg',
    'assets/aistudio/ADMxTV_Neon_Streaming_Hub_527df586.webp',
    'assets/admxtv-logo.webp',
    'assets/icon-192.png',
    'assets/icon-512.png',
    'assets/admxtv-logo-og.jpg',
    '_headers'
  ]) {
    const pubPath = path.resolve('public', rel);
    const appPath = path.resolve('app/src/main/assets/web', rel);
    assert.ok(fs.existsSync(pubPath), `Missing public/${rel}`);
    assert.ok(fs.existsSync(appPath), `Missing app/src/main/assets/web/${rel}`);
    assert.equal(Buffer.compare(fs.readFileSync(pubPath), fs.readFileSync(appPath)), 0, `${rel} must match Android assets`);
  }

  const idxHtml = fs.readFileSync(path.resolve('public/index.html'), 'utf8');
  const appsHtml = fs.readFileSync(path.resolve('public/APPs/index.html'), 'utf8');
  const tgHtml = fs.readFileSync(path.resolve('public/TG/index.html'), 'utf8');
  const accHtml = fs.readFileSync(path.resolve('public/account.html'), 'utf8');
  const swJs = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  const headersTxt = fs.readFileSync(path.resolve('public/_headers'), 'utf8');

  assert.ok(idxHtml.includes('ADMxTV_Neon_Streaming_Hub_527df586.webp'), 'index.html must serve WebP hub artwork');
  assert.ok(appsHtml.includes('ADMxTV_Neon_Streaming_Hub_527df586.webp') && appsHtml.includes('loading="lazy"'), 'APPs/index.html must use WebP + lazy loading');
  assert.ok(tgHtml.includes('tg-bot-avatar.webp'), 'TG/index.html must serve tg-bot-avatar.webp');
  assert.ok(accHtml.includes('/assets/admxtv-logo.webp'), 'account.html must serve admxtv-logo.webp');
  assert.ok(swJs.includes('ADMxTV_Neon_Streaming_Hub_527df586.webp') && swJs.includes('tg-bot-avatar.webp'), 'sw.js must precache new WebP assets');

  // 2. Debounced search handlers exist across /WEB/ and /TG/
  const webJs = fs.readFileSync(path.resolve('public/app.js'), 'utf8');
  const tgJs = fs.readFileSync(path.resolve('public/TG/app.js'), 'utf8');
  assert.ok(webJs.includes('scheduleChannelSearch') && webJs.includes('fsDrawerSearchTimer') && webJs.includes('epgSearchTimer'), 'public/app.js must debounce search inputs');
  assert.ok(tgJs.includes('tgSearchTimer') && tgJs.includes("e.key === 'Enter'"), 'public/TG/app.js must debounce #search input');

  // 3. _headers + Vary: Accept-Encoding negotiation
  assert.ok(headersTxt.includes('stale-while-revalidate=86400') && headersTxt.includes('/firebase-config.json\n  Cache-Control: no-store, max-age=0'));
  const res = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/portal.js', { headers: { 'Accept-Encoding': 'br, gzip' } }),
    {
      ASSETS: {
        fetch: async () => new Response('console.log(1);', { status: 200, headers: { 'Content-Type': 'application/javascript' } })
      }
    }
  );
  assert.ok(String(res.headers.get('vary') || '').toLowerCase().includes('accept-encoding'));
});

test('Playlist Studio pages, portal links, Android parity, and /index.m3u + /p/* edge proxy work cleanly', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  for (const rel of [
    'playlist-engine.js',
    'portal.js',
    'PlayList/index.html',
    'PlayList/playlist.css',
    'PlayList/playlist.js',
    'Studio/index.html',
    'Studio/studio.css',
    'Studio/studio.js',
    'WEB/index.html',
    'app.js',
    'TG/index.html',
    'TG/app.js',
    'account.html',
    'account.js',
    'sw.js',
    '404.html'
  ]) {
    const pub = fs.readFileSync(path.resolve('public', rel), 'utf8');
    const app = fs.readFileSync(path.resolve('app/src/main/assets/web', rel), 'utf8');
    assert.equal(pub, app, `public/${rel} and app/src/main/assets/web/${rel} must stay in sync`);
  }
  const playListHtml = fs.readFileSync(path.resolve('public/PlayList/index.html'), 'utf8');
  assert.ok(playListHtml.includes('https://axtv.xup.workers.dev/index.m3u'), '/PlayList must expose primary M3U URL');
  assert.ok(playListHtml.includes('guidePanel'), '/PlayList must include step-by-step setup guide');

  const wranglerToml = fs.readFileSync(path.resolve('workers/homepage-worker/wrangler.toml'), 'utf8');
  for (const route of ['"/index.m3u"', '"/iptv/index.m3u"', '"/iptv/index.m3u8"', '"/p/*"']) {
    assert.ok(wranglerToml.includes(route), `wrangler.toml run_worker_first missing ${route}`);
  }
  const studioJs = fs.readFileSync(path.resolve('public/Studio/studio.js'), 'utf8');
  assert.ok(studioJs.includes('ADMxTVPlaylistEngine') && studioJs.includes('/api/playlists'));

  const captured = [];
  const res = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/index.m3u', {
      headers: { 'CF-IPCountry': 'BD', Authorization: 'Bearer tok_123' }
    }),
    {},
    {
      fetchFn: async (url, init) => {
        captured.push({ url: String(url), headers: init.headers });
        return new Response('#EXTM3U\n#EXTINF:-1,Ch 1\nhttps://a.com/1.m3u8\n', {
          status: 200,
          headers: { 'Content-Type': 'audio/x-mpegurl; charset=utf-8' }
        });
      }
    }
  );
  assert.equal(res.status, 200);
  assert.ok(captured[0].url.endsWith('/index.m3u'));
  assert.equal(captured[0].headers.get('X-Viewer-Country'), 'BD');
  assert.equal(captured[0].headers.get('Authorization'), 'Bearer tok_123');
});

test('Homepage worker prefers API_WORKER Service Binding and falls back to default playlist on Error 1042', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const wranglerToml = fs.readFileSync(path.resolve('workers/homepage-worker/wrangler.toml'), 'utf8');
  assert.ok(wranglerToml.includes('binding = "API_WORKER"'), 'wrangler.toml must declare API_WORKER binding');
  assert.ok(wranglerToml.includes('service = "ipxtv"'), 'wrangler.toml API_WORKER must bind to service ipxtv');

  // 1. Service Binding preferred over HTTP fetchFn
  let httpCalled = false;
  let boundReqUrl = '';
  const boundRes = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/index.m3u', {
      headers: { 'CF-IPCountry': 'BD' }
    }),
    {
      API_WORKER: {
        fetch: async (req) => {
          boundReqUrl = req.url;
          return new Response('#EXTM3U\n#EXTINF:-1,Bound Ch\nhttps://live.example/bound.m3u8\n', {
            status: 200,
            headers: { 'Content-Type': 'audio/x-mpegurl; charset=utf-8' }
          });
        }
      }
    },
    {
      fetchFn: async () => {
        httpCalled = true;
        throw new Error('HTTP fetch should not be called when API_WORKER binding is present');
      }
    }
  );
  assert.equal(boundRes.status, 200);
  assert.equal(httpCalled, false);
  assert.equal(boundReqUrl, 'https://ipxtv.xup.workers.dev/index.m3u');
  assert.equal(boundRes.headers.get('X-Playlist-Source'), 'service-binding');
  assert.ok((await boundRes.text()).includes('Bound Ch'));

  // 2. Fallback to assembled default playlist when HTTP upstream returns Cloudflare Error 1042
  const fallbackRes = await handleHomepageRequest(
    new Request('https://axtv.xup.workers.dev/iptv/index.m3u8'),
    {},
    {
      fetchFn: async (url) => {
        const u = String(url);
        if (u.startsWith('https://ipxtv.xup.workers.dev/')) {
          return new Response('error code: 1042', {
            status: 404,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        }
        if (u.includes('tapmad_bd.m3u')) {
          return new Response('#EXTM3U\n#EXTINF:-1 tvg-logo="https://img/a.png" group-title="Sports",Cricket HD\nhttps://cdn.example/c1.m3u8\n', { status: 200 });
        }
        if (u.includes('Mrgify-BDIX-IPTV')) {
          // Duplicate stream URL should be deduplicated
          return new Response('#EXTM3U\n#EXTINF:-1,Cricket Dup\nhttps://cdn.example/c1.m3u8\n#EXTINF:-1,News Live\nhttps://cdn.example/n1.m3u8\n', { status: 200 });
        }
        return new Response('', { status: 502 });
      }
    }
  );
  assert.equal(fallbackRes.status, 200);
  assert.equal(fallbackRes.headers.get('X-Playlist-Source'), 'default-fallback-1042');
  assert.equal(fallbackRes.headers.get('X-Channel-Count'), '2');
  assert.equal(fallbackRes.headers.get('X-Active-Sources'), 'sports,main');
  assert.ok(String(fallbackRes.headers.get('Content-Type') || '').includes('application/vnd.apple.mpegurl'));
  const m3uText = await fallbackRes.text();
  assert.ok(m3uText.startsWith('#EXTM3U'));
  assert.ok(m3uText.includes('Cricket HD') && m3uText.includes('News Live'));
  assert.ok(!m3uText.includes('Cricket Dup'));
});






