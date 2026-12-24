<!-- [DOCUMENTATION-STANDARD: Universal README & Project Documentation Standard v4.0] -->

<div align="center">

<a href="https://axtv.xup.workers.dev/">
  <img src="public/assets/admxtv-logo.webp" alt="ADMxTV official logo" width="230">
</a>

# ADMxTV

**One streaming ecosystem for Live TV, sports, news, movies, and Telegram Mini Apps—built across Android, TV, Desktop, iOS, and the Web.**

<p>
  <a href="https://axtv.xup.workers.dev/Status/">
    <img src="https://axtv.xup.workers.dev/live/badge.svg?metric=status" alt="Live system status">
  </a>
  <a href="https://axtv.xup.workers.dev/Status/">
    <img src="https://axtv.xup.workers.dev/live/badge.svg?metric=streams" alt="Live monitored TV channels">
  </a>
  <a href="https://axtv.xup.workers.dev/Status/">
    <img src="https://axtv.xup.workers.dev/live/badge.svg?metric=plays" alt="Live total stream plays">
  </a>
  <a href="https://axtv.xup.workers.dev/Status/">
    <img src="https://axtv.xup.workers.dev/live/badge.svg?metric=users" alt="Live users">
  </a>
  <a href="https://axtv.xup.workers.dev/APPs/">
    <img src="https://axtv.xup.workers.dev/live/badge.svg?metric=downloads" alt="Live total downloads">
  </a>
  <a href="https://github.com/ADMsHUB/IPTV/releases">
    <img src="https://axtv.xup.workers.dev/live/badge.svg?metric=release" alt="Latest release tag">
  </a>
</p>

<p>
  <a href="https://github.com/ADMsHUB/IPTV/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/ADMsHUB/IPTV/ci.yml?style=flat-square&label=CI" alt="CI build status">
  </a>
  <a href="https://github.com/ADMsHUB/IPTV/actions/workflows/deploy.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/ADMsHUB/IPTV/deploy.yml?style=flat-square&color=0EA5E9&label=pages" alt="GitHub Pages status">
  </a>
  <a href="https://github.com/ADMsHUB/IPTV/actions/workflows/cloudflare-worker-deploy.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/ADMsHUB/IPTV/cloudflare-worker-deploy.yml?style=flat-square&color=06B6D4&label=workers" alt="Cloudflare Workers status">
  </a>
</p>

<p>
  <a href="https://axtv.xup.workers.dev/WEB/"><strong>▶ Watch on Web</strong></a>
  &nbsp;·&nbsp;
  <a href="https://axtv.xup.workers.dev/TG/"><strong>✈ Telegram Mini App</strong></a>
  &nbsp;·&nbsp;
  <a href="https://axtv.xup.workers.dev/APPs/"><strong>📦 Download Apps</strong></a>
  &nbsp;·&nbsp;
  <a href="https://axtv.xup.workers.dev/Status/"><strong>📡 Live Status</strong></a>
  &nbsp;·&nbsp;
  <a href="https://axtv.xup.workers.dev/RoadMap/"><strong>🗺 RoadMap</strong></a>
  &nbsp;·&nbsp;
  <a href="https://t.me/s/ABWEBS"><strong>💬 Community</strong></a>
</p>

<br>

<a href="https://axtv.xup.workers.dev/">
  <img src="public/assets/admxtv-logo-og.jpg" alt="ADMxTV banner showing Live TV, Movies, Series, Sports, World TV and 4K support" width="100%">
</a>

<sub>Documented under Universal README &amp; Project Documentation Standard v4.0 · Human-First · Developer-Friendly · AI-Compatible</sub>

</div>

---

## Quick Launch Portal

<table>
  <tr>
    <td align="center" width="25%">
      <a href="https://axtv.xup.workers.dev/WEB/">
        <h3>▶ Web Player</h3>
        <sub>Instant browser &amp; PWA player.<br>No login required.</sub>
      </a>
    </td>
    <td align="center" width="25%">
      <a href="https://axtv.xup.workers.dev/TG/">
        <h3>✈ Mini App</h3>
        <sub>5-tab Telegram WebApp with live HLS, CloudStorage &amp; streaks.</sub>
      </a>
    </td>
    <td align="center" width="25%">
      <a href="https://axtv.xup.workers.dev/APPs/">
        <h3>📦 Apps Hub</h3>
        <sub>Android, Windows, macOS, Linux, iOS &amp; Web bundles.</sub>
      </a>
    </td>
    <td align="center" width="25%">
      <a href="https://axtv.xup.workers.dev/Status/">
        <h3>📡 System Status</h3>
        <sub>Real-time uptime, endpoint latency &amp; stream health feeds.</sub>
      </a>
    </td>
  </tr>
</table>

---

## Live Status & Real-Time Telemetry

These `.svg` telemetry cards are rendered dynamically at the edge by [`axtv.xup.workers.dev/live/*`](workers/homepage-worker/src/liveSvg.js) with `no-store` caching—pulling live data directly from the [**ADMxTV Status Page**](https://axtv.xup.workers.dev/Status/) feeds (`status.json`, `stream-status.json`), live Cloud Firestore counters (`traffic_metrics/live`, `public_metrics/live`), and `ipxtv.xup.workers.dev/health`.

<div align="center">

<a href="https://axtv.xup.workers.dev/Status/">
  <img src="https://axtv.xup.workers.dev/live/status-dashboard.svg" alt="ADMxTV Live System Status Dashboard SVG" width="100%">
</a>

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://axtv.xup.workers.dev/Status/">
        <img src="https://axtv.xup.workers.dev/live/stream-health.svg" alt="ADMxTV Live Stream Health Monitor SVG" width="100%">
      </a>
    </td>
    <td width="50%" align="center">
      <a href="https://axtv.xup.workers.dev/APPs/">
        <img src="https://axtv.xup.workers.dev/live/platform-downloads.svg" alt="ADMxTV Live Users and Platform Downloads SVG" width="100%">
      </a>
    </td>
  </tr>
</table>

<a href="https://axtv.xup.workers.dev/Status/">
  <img src="https://axtv.xup.workers.dev/live/endpoints.svg" alt="ADMxTV Live Endpoint Health and Latency Matrix SVG" width="100%">
</a>

<br>

<a href="https://axtv.xup.workers.dev/live/interactive">
  <img src="https://axtv.xup.workers.dev/live/architecture.svg" alt="ADMxTV Interactive Live Ecosystem Architecture SVG with Animated Data Flow" width="100%">
</a>

<p>
  <sub>
    <strong>Interactive Explorer:</strong> GitHub sanitizes JavaScript inside README images, so click the map above or open
    <a href="https://axtv.xup.workers.dev/live/interactive"><strong>axtv.xup.workers.dev/live/interactive</strong></a>
    (or the <a href="https://axtv.xup.workers.dev/Status/"><strong>Status Hub</strong></a>) for full <strong>hover glow</strong>,
    <strong>smart viewport-clamped tooltips</strong>, <strong>connected highlighting</strong>, <strong>click-for-details drawer</strong>,
    <strong>touch tap support</strong>, <strong>keyboard navigation</strong>, and <strong>reduced-motion controls</strong>.
  </sub>
</p>

</div>

---

## Table of Contents

| User Guide | Developer & API | Operations & Trust |
|---|---|---|
| [Project Overview](#project-overview) | [Getting Started & Installation](#getting-started) | [Deployment & CI/CD](#deployment-and-cicd) |
| [Features and Status](#features-and-status) | [Configuration & Secrets](#configuration) | [Security and Privacy](#security-and-privacy) |
| [Watch Streak Rewards](#watch-streak-and-ad-free-rewards) | [API & Bot Reference](#api-and-bot-command-reference) | [Limitations](#limitations) |
| [Platforms & Downloads](#platforms-and-downloads) | [Architecture & Tech Stack](#architecture) | [Troubleshooting](#troubleshooting) |
| [Live Hosting Mirrors](#live-hosting-and-route-parity) | [Project Structure](#project-structure) | [FAQ](#faq) |
| [Usage & Shortcuts](#usage-and-shortcuts) | [Testing](#testing) | [Roadmap](#roadmap) |
| [Support & Community](#support-and-contact) | [Contributing](#contributing) | [License & Credits](#license-and-credits) |

---

## Project Overview

Watching live channels across phones, smart TVs, desktops, browsers, and messaging apps usually means juggling incompatible players, duplicate playlists, and broken links. **ADMxTV** solves this by uniting one shared web suite, playlist workflow, and optional Cloudflare edge backend across every major screen.

- **Who it is for:** Everyday viewers who want immediate Live TV, sports, news, and movies on any device, plus developers operating cross-platform streaming clients, Telegram Bots, and edge APIs.
- **How it works:** Open any client in **Guest Mode** with zero mandatory sign-up. Optionally connect **Google, Email, or Telegram** to sync favorites across devices, check live channel health, and earn UTC-verified **Ad-Free Passes** through daily Watch Streaks.
- **Ecosystem composition:** Native Android/TV app (Kotlin, Jetpack Compose, Media3), Electron desktop client, SwiftUI/WKWebView iOS shell, installable PWA & Web Suite (`public/`), 5-tab Telegram Mini App (`/TG/`), and three Cloudflare Workers (`axtv`, `ipxtv`, `ipstv`).

---

## Features and Status

Status labels follow **Standard v4.0**: `Available` (implemented & usable) · `Experimental` (device/browser/config dependent) · `Planned` (future work) · `Deprecated` (replaced by a newer route) · `Unsupported` (out of scope).

### Core Playback & Discovery

| Feature | Status | Details & Requirements |
|---|---|---|
| **Guest Mode Launch** | `Available` | Start streaming immediately on Web, Desktop, Android, iOS, and `/TG/` without creating an account. |
| **Adaptive HLS & FLV Engine** | `Available` | `hls.js` / `flv.js` on Web, Desktop & Mini App; Media3 ExoPlayer on Android. Quality selector, audio/subtitle tracks, mute, fullscreen & retry recovery. |
| **Custom M3U & Stream URLs** | `Available` | Import personal M3U playlists or direct HLS/FLV links in supported players. |
| **Favorites, History & Utilities** | `Available` | Local recents, favorites, Continue Watching, Sleep Timer, and Parental PIN lock; favorites optionally sync via Firestore. |
| **Picture-in-Picture (PiP)** | `Available` | Floating playback on supported browsers and native Android (`supportsPictureInPicture="true"`). |
| **Offline Asset Resilience** | `Available` | Service Worker (`public/sw.js`) & Cache API cache portal assets and playlist metadata (does not cache live video streams offline). |
| **Voice Channel Search** | `Experimental` | Web Speech API microphone search; depends on browser, OS permissions, and Electron support. |
| **TMDB Poster Enrichment** | `Experimental` | Enriches movie cards with poster artwork when external metadata endpoints are reachable. |
| **Proxy Fallback Support** | `Experimental` | Optional fallback path for streams allowing proxied playback; does not bypass DRM or commercial geo-locks. |

### Telegram Mini App & Bot

| Feature | Status | Details & Requirements |
|---|---|---|
| **5-Tab Telegram Mini App (`/TG/`)** | `Available` | Designed with **@ABsUP**'s modern layout: live HLS TV player, Telegram `CloudStorage` favorites/recents, Watch Streak hub, Apps spotlight, and live edge pings. |
| **Bilingual Telegram Bot** | `Available` | English & Bengali bot commands via `ipxtv` webhook (`/telegram/webhook`). Requires `TELEGRAM_BOT_TOKEN`. |
| **Telegram Authentication** | `Available` | Verifies Mini App `initData` HMAC, Login Widget payload, or optional OIDC/PKCE flow via `POST /auth/telegram`. |

### Accounts, Sync & Edge Operations

| Feature | Status | Details & Requirements |
|---|---|---|
| **Multi-Method Cloud Sync** | `Available` | Optional Google, Email, and Telegram auth via Firebase Auth & Cloud Firestore (`firestore.rules`). |
| **UTC Watch Streak Engine** | `Available` | Server-verified active foreground watch sessions, heartbeats, weekly freeze protection, Auto/Manual claim mode, and stacked Ad-Free Passes. |
| **Live SVG Telemetry Cards** | `Available` | Dynamic no-cache `.svg` badges & status charts served from `axtv.xup.workers.dev/live/*` backed by live `/Status/` telemetry. |
| **Dual Android Experience** | `Available` | Native Kotlin/Jetpack Compose cinema player paired with the embedded Web Suite (`app/src/main/assets/web/`). |
| **Dedicated Admin Console (`ipstv`)** | `Available` | Separate RBAC-protected Worker portal (`workers/admin-worker/`). Legacy `/AB/*` routes on `axtv` return `301` redirects here. |
| **Legacy `/Status/Log/*`** | `Deprecated` | Returns `404` on `axtv`; migrated to `ipstv.xup.workers.dev`. |
| **Signed iOS App Store Builds** | `Unsupported` | Distributed as unsigned `.ipa` (sideloading / Xcode signing) plus Safari PWA. |

---

## Watch Streak and Ad-Free Rewards

Verified server-side defaults from [`workers/streak-worker/src/streakLogic.js`](workers/streak-worker/src/streakLogic.js):

- **Qualification rule:** `300` seconds (5 minutes) minimum active foreground watch session per UTC day.
- **Freeze protection:** Enabled by default (`1` weekly streak freeze per ISO UTC week).
- **Claim mode:** `manual` by default; signed-in users can switch between `auto` and `manual` via `POST /claim-mode`.
- **Anti-abuse:** Heartbeats are capped at `90` seconds per step, session creation is rate-limited (`6`/min), and timestamps are strictly evaluated in UTC.

| Streak Milestone | Ad-Free Bonus | Label |
|---|---|---|
| Day **1** | `15 min` | 15 Min Ad-Free |
| Day **3** | `60 min` | 1 Hour Ad-Free |
| Day **7** | `360 min` | 6 Hours Ad-Free |
| Day **14** | `720 min` | 12 Hours Ad-Free |
| Day **30** | `1,440 min` | 24 Hours Ad-Free |
| Day **60** | `2,880 min` | 48 Hours Ad-Free |
| Day **100** | `4,320 min` | 72 Hours Ad-Free |

---

## Platforms and Downloads

Package targets defined in [`CHANGELOG.md`](CHANGELOG.md) and [`desktop/package.json`](desktop/package.json):

| Platform | Formats | Distribution / Notes |
|---|---|---|
| **Android & TV** | `.apk` · `.aab` · `.xapk` | Phone, tablet & TV D-Pad; native Compose + embedded Web Suite |
| **Windows** (`x64`) | `-setup.exe` · `-portable.exe` | NSIS installer or portable build (Electron) |
| **macOS** (`universal`) | `.dmg` · `.zip` | Apple Silicon & Intel (`identity: null`, unsigned) |
| **Linux** (`x64`) | `.AppImage` · `.deb` | Portable AppImage or Debian/Ubuntu package |
| **iPhone / iPad** | Unsigned `.ipa` · PWA | AltStore / Sideloadly / Xcode signing, or Safari **Add to Home Screen** |
| **Telegram Mini App** | [`/TG/`](https://axtv.xup.workers.dev/TG/) | 5-tab WebApp inside Telegram with `CloudStorage` & auto-login |
| **Web Suite / PWA** | [`/WEB/`](https://axtv.xup.workers.dev/WEB/) · `-web.zip` | Instant browser app, installable PWA, or self-hosted static bundle |

> Availability of specific binaries varies per tag. Always inspect the assets list on [GitHub Releases](https://github.com/ADMsHUB/IPTV/releases).

---

## Live Hosting and Route Parity

| Route | Primary Portal (`axtv`) | Cloudflare Pages | GitHub Pages | Firebase Hosting |
|---|---|---|---|---|
| **Home** | [`/`](https://axtv.xup.workers.dev/) | [`/`](https://axtv.pages.dev/) | [`/`](https://admshub.github.io/IPTV/) | [`/`](https://livefyiptv.web.app/) |
| **Web Player** | [`/WEB/`](https://axtv.xup.workers.dev/WEB/) | [`/WEB/`](https://axtv.pages.dev/WEB/) | [`/WEB`](https://admshub.github.io/IPTV/WEB) | [`/WEB`](https://livefyiptv.web.app/WEB) |
| **Telegram Mini App** | [`/TG/`](https://axtv.xup.workers.dev/TG/) | [`/TG/`](https://axtv.pages.dev/TG/) | [`/TG`](https://admshub.github.io/IPTV/TG) | [`/TG`](https://livefyiptv.web.app/TG) |
| **Apps Hub** | [`/APPs/`](https://axtv.xup.workers.dev/APPs/) | [`/APPs/`](https://axtv.pages.dev/APPs/) | [`/APPs`](https://admshub.github.io/IPTV/APPs) | [`/APPs`](https://livefyiptv.web.app/APPs) |
| **Sign In** | [`/auth`](https://axtv.xup.workers.dev/auth) | [`/auth`](https://axtv.pages.dev/auth) | [`/auth.html`](https://admshub.github.io/IPTV/auth.html) | [`/auth.html`](https://livefyiptv.web.app/auth.html) |
| **RoadMap** | [`/RoadMap/`](https://axtv.xup.workers.dev/RoadMap/) | [`/RoadMap/`](https://axtv.pages.dev/RoadMap/) | [`/RoadMap`](https://admshub.github.io/IPTV/RoadMap) | [`/RoadMap`](https://livefyiptv.web.app/RoadMap) |
| **System Status** | [`/Status/`](https://axtv.xup.workers.dev/Status/) | [`/Status/`](https://axtv.pages.dev/Status/) | [`/Status`](https://admshub.github.io/IPTV/Status) | [`/Status`](https://livefyiptv.web.app/Status) |
| **Privacy Policy** | [`/PrivacyPolicy/`](https://axtv.xup.workers.dev/PrivacyPolicy/) | [`/PrivacyPolicy/`](https://axtv.pages.dev/PrivacyPolicy/) | [`/PrivacyPolicy`](https://admshub.github.io/IPTV/PrivacyPolicy) | [`/PrivacyPolicy`](https://livefyiptv.web.app/PrivacyPolicy) |
| **Terms** | [`/TermsAndConditions/`](https://axtv.xup.workers.dev/TermsAndConditions/) | [`/TermsAndConditions/`](https://axtv.pages.dev/TermsAndConditions/) | [`/TermsAndConditions`](https://admshub.github.io/IPTV/TermsAndConditions) | [`/TermsAndConditions`](https://livefyiptv.web.app/TermsAndConditions) |
| **DMCA** | [`/DMCA/`](https://axtv.xup.workers.dev/DMCA/) | [`/DMCA/`](https://axtv.pages.dev/DMCA/) | [`/DMCA`](https://admshub.github.io/IPTV/DMCA) | [`/DMCA`](https://livefyiptv.web.app/DMCA) |

---

## Getting Started

### Fastest Path (Zero Setup)

1. Open the [**Web Player**](https://axtv.xup.workers.dev/WEB/) in any modern browser, or launch the [**Telegram Mini App**](https://axtv.xup.workers.dev/TG/) inside Telegram.
2. Verify edge services respond cleanly:

```bash
curl -sS https://axtv.xup.workers.dev/__edge-health
curl -sS https://ipxtv.xup.workers.dev/health
```

Both endpoints return JSON with `"ok": true` when operational.

### Local Development Setup

**Prerequisites:** Git · Node.js with `npm`/`npx` (Web preview, Desktop & Worker tests) · Android Studio / SDK (Android only) · Xcode on macOS (iOS only).

```bash
# 1. Clone the repository
git clone https://github.com/ADMsHUB/IPTV.git
cd IPTV

# 2. Preview Web Suite & Mini App locally
npx serve public
```

Open `/WEB/` for the browser player or `/TG/` for the Mini App preview.

<details>
<summary><strong>Build Desktop App (Windows / macOS / Linux)</strong></summary>

```bash
cd desktop
npm install
npm start
```

Packaging scripts from [`desktop/package.json`](desktop/package.json):
- `npm run prepare-web` — syncs shared web assets into `desktop/www/`
- `npm run pack` — builds unpacked directory output in `desktop/dist/`
- `npm run build:win` — builds Windows `x64` NSIS installer & portable `.exe`
- `npm run build:mac` — builds macOS universal `.dmg` & `.zip`
- `npm run build:linux` — builds Linux `x64` `.AppImage` & `.deb`

</details>

<details>
<summary><strong>Build Native Android App</strong></summary>

Open the repository root in Android Studio or run:

```bash
./gradlew :app:assembleDebug
```

When `app/google-services.json` is configured, Firebase Cloud Sync is enabled. Without it, the app falls back to Guest Mode where supported.

</details>

<details>
<summary><strong>Optional Local Author Attribution Helper</strong></summary>

```bash
bash .github/scripts/setup-author-absup.sh
```

</details>

---

## Usage and Shortcuts

### Common Workflows

- **Instant viewing:** Open `/WEB/` or `/TG/`, pick a category, and click any channel to start adaptive streaming.
- **Custom playlists:** Use the player settings / import option to load your own M3U list or direct HLS/FLV stream URL.
- **Sync & Streaks:** Sign in via Google, Email, or Telegram (`initData` auto-login inside `/TG/`). Foreground viewing progresses your daily UTC check-in and unlocks claimable Ad-Free Passes.

### Keyboard Shortcuts (Desktop & Web)

| Key | Action | Key | Action |
|---|---|---|---|
| `Space` | Play / Pause | `↑` / `↓` | Previous / Next channel |
| `F` | Toggle Fullscreen | `ChannelUp` / `ChannelDown` | Previous / Next channel |
| `M` | Mute / Unmute | `←` / `→` | Seek ±10 s (Movies) / Switch channel (Live TV) |
| `P` | Picture-in-Picture | `S` | Open Settings |
| `Esc` | Close open modal or drawer | | |

### Copy-Paste API Checks

```bash
# Public runtime config (platform, sanitized ads, streak rules — cached 60s)
curl -sS https://ipxtv.xup.workers.dev/public-config

# Public Telegram login capability flags (never exposes secrets)
curl -sS https://ipxtv.xup.workers.dev/auth/telegram/config

# Start an authenticated Watch Streak foreground session
curl -sS -X POST https://ipxtv.xup.workers.dev/session/start \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"platform":"web"}'
```

---

## Configuration

Never commit secrets to Git. See [`.env.example`](.env.example) for the complete list and configure production values in **GitHub Repository → Settings → Secrets and variables → Actions** or Cloudflare Worker secrets.

```env
FIREBASE_WEB_API_KEY=your_firebase_web_api_key_here
FIREBASE_SERVICE_ACCOUNT=path_or_json_service_account_secret
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
TELEGRAM_WEBHOOK_SECRET=your_random_webhook_secret_here
ALLOWED_ORIGINS=https://axtv.xup.workers.dev,http://localhost
```

<details>
<summary><strong>View Full Environment Variable & Secret Reference</strong></summary>

| Variable / Secret | Required | Used By | Purpose |
|---|---|---|---|
| `FIREBASE_WEB_API_KEY` | Needed for Auth/Sync | `axtv`, `ipxtv`, Web/CI | Injects public Firebase Web config at `/firebase-config.json` & `/web-config` |
| `FIREBASE_SERVICE_ACCOUNT` | Needed for Streak/Bot auth | `ipxtv`, `ipstv`, CI | Firestore REST access & RS256 Firebase custom token minting |
| `CLOUDFLARE_API_TOKEN` | Required for Worker CI | GitHub Actions | Deploys `axtv`, `ipxtv`, `ipstv` & Pages mirror |
| `CLOUDFLARE_ACCOUNT_ID` | Required for Worker CI | GitHub Actions | Identifies the Cloudflare account owning `xup.workers.dev` |
| `TELEGRAM_BOT_TOKEN` | Required for Bot & TG login | `ipxtv` | Telegram Bot webhook & `initData` HMAC verification |
| `TELEGRAM_CHAT_ID` | Optional | `ipxtv` | Target chat/channel for automated admin alerts |
| `TELEGRAM_WEBHOOK_SECRET` | Optional (recommended) | `ipxtv` | Validated against `x-telegram-bot-api-secret-token` header |
| `TELEGRAM_BOT_USERNAME` | Optional | `ipxtv` | Auto-resolved via `getMe` if omitted |
| `TELEGRAM_OIDC_CLIENT_ID` | Optional | `ipxtv` | Enables Telegram OIDC/PKCE auth with client secret |
| `TELEGRAM_OIDC_CLIENT_SECRET` | Optional | `ipxtv` | Server-side secret for Telegram OIDC token exchange |
| `ALLOWED_ORIGINS` | Optional | `ipxtv` | Comma-separated CORS origin override |
| `AD_POSTBACK_SECRET` | Optional | Workers / Functions | Secures server-to-server ad postback verification |
| `GOOGLE_SERVICES_JSON` | Optional | Android CI | Enables Firebase Auth & Firestore in Android releases |

</details>

Runtime Firebase resolution uses `axtv`'s `/firebase-config.json` (`no-store`) and `ipxtv`'s `/web-config` (`1h` edge cache). See [`docs/STREAK_DEPLOYMENT.md`](docs/STREAK_DEPLOYMENT.md) for full multi-domain setup.

---

## API and Bot Command Reference

<details>
<summary><strong>Portal Worker &amp; Live SVG Endpoints — <code>https://axtv.xup.workers.dev</code></strong></summary>

| Method | Path | Auth | Behavior |
|---|---|---|---|
| `GET` | `/__edge-health` | None | Returns `{ ok, worker, apiOrigin, adminOrigin }`; CORS-enabled for `ipstv` probes |
| `GET` | `/live/status-dashboard.svg` | None | Live system status & latency sparkline SVG (`no-store`, sourced from `/Status/` + Firestore) |
| `GET` | `/live/stream-health.svg` | None | Live IPTV channel health summary SVG (`live` / `offline` / `maintenance`) |
| `GET` | `/live/platform-downloads.svg` | None | Live combined user & per-platform download breakdown SVG |
| `GET` | `/live/endpoints.svg` | None | Live endpoint availability & latency bar matrix SVG |
| `GET` | `/live/architecture.svg` | None | Animated ecosystem topology SVG with pulsing nodes & data-flow particles (`no-store`) |
| `GET` | `/live/interactive` | None | Full interactive animated SVG explorer (hover glow, smart tooltips, connected highlight, details drawer, touch/keyboard) |
| `GET` | `/live/telemetry.json` | None | Live merged JSON telemetry & graph topology powering the interactive map (CORS `*`, `no-store`) |
| `GET` | `/live/badge.svg?metric=...` | None | Dynamic pill SVG (`status`, `uptime`, `streams`, `plays`, `views`, `users`, `downloads`, `release`) |
| `GET` | `/firebase-config.json` | None | Serves dynamic Firebase Web config (`no-store`) when `FIREBASE_WEB_API_KEY` is set |
| `GET` | `/TG/*` | None | Adds `Content-Security-Policy: frame-ancestors` for Telegram WebApp embedding |
| `ANY` | `/AB`, `/AB/*` | None | `301` redirect to `https://ipstv.xup.workers.dev/` |
| `ANY` | `/Status/Log`, `/Status/Log/*` | None | Returns `404` (`noindex`); migrated to `ipstv` |

</details>

<details>
<summary><strong>Streak &amp; Bot API Worker — <code>https://ipxtv.xup.workers.dev</code></strong></summary>

All paths accept an optional `/streakApi` prefix. Request JSON bodies are limited to `32 KB`. Errors return `{ ok: false, error: "..." }` (`400`, `401`, `413`, or `503`).

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/`, `/status`, `/health`, `/api/health` | None | Health JSON, or HTML status page for browser requests |
| `GET` | `/web-config` | None | Public Firebase Web SDK config (`1h` edge cache; `503` if key unset) |
| `GET` | `/auth/telegram/config` | None | Enabled Telegram auth modes & bot username (`5m` edge cache) |
| `POST` | `/auth/telegram` | Telegram proof | Verifies `initData`, Login Widget, or OIDC/PKCE & mints Firebase Custom Token |
| `GET` | `/telegram/webhook` | None | Webhook readiness status |
| `POST` | `/telegram/webhook` | Optional secret header | Handles Telegram Bot updates (`x-telegram-bot-api-secret-token` if configured) |
| `GET` | `/public-config` | None | Unified runtime config (`platform`, sanitized `ads`, `streak`; `60s` edge cache) |
| `GET` | `/config` | None | Backwards-compatible alias for public config (`60s` edge cache) |
| `POST` | `/session/start` | Bearer Firebase ID Token | Starts a rate-limited foreground watch session nonce |
| `POST` | `/session/heartbeat` | Bearer Firebase ID Token | Reports foreground watch progress (capped at 90s per step) |
| `POST` | `/check-in` | Bearer Firebase ID Token | Evaluates strict UTC daily Watch Streak eligibility |
| `POST` | `/claim-reward` | Bearer Firebase ID Token | Claims milestone Ad-Free Pass bonus minutes |
| `POST` | `/claim-mode` | Bearer Firebase ID Token | Sets `preferredClaimMode` to `"auto"` or `"manual"` |
| `POST` | `/delete-account-data` | Bearer Firebase ID Token | Deletes user's `engagement`, `streakHistory`, `rewardHistory`, `entitlements` & `notifications` subcollections |
| `ANY` | `/admin/*` | Bearer ID Token + RBAC | Admin management & encrypted vault backup routes |

</details>

<details>
<summary><strong>Telegram Bot Commands — <code>workers/streak-worker/src/telegramBot.js</code></strong></summary>

| Command | Description |
|---|---|
| `/start` | Welcome message, language selector, persistent keyboard & main menu |
| `/app` | Launches the ADMxTV Telegram Mini App (`/TG/`) |
| `/watch` | Opens Live TV inside Mini App (`?tab=tv`) or browser Web Player |
| `/apps` | Download links for Android, Desktop & iOS |
| `/status` | Live server status & edge latency check |
| `/streak` | Daily Watch Streak & Ad-Free Pass summary |
| `/lang` | Switches Bot UI between Bengali and English |
| `/help` | Shows all available commands & usage guide |
| `/id` | Replies with your Telegram Chat ID |

</details>

---

## Architecture

```mermaid
flowchart TB
    U["Viewer"]

    U --> A["Android / TV (Kotlin · Compose · Media3)"]
    U --> I["iOS (SwiftUI · WKWebView)"]
    U --> D["Desktop (Electron)"]
    U --> T["Telegram Mini App (/TG/)"]
    U --> W["Web Player (/WEB/)"]

    A --> Core["Shared Playlists & Playback Flow"]
    I --> Core
    D --> Core
    T --> Core
    W --> Core

    Core --> Media["External HLS / FLV Sources"]
    Core --> Cache["Service Worker · Cache API · CloudStorage"]
    Core --> Edge["Cloudflare Edge (axtv · ipxtv · ipstv)"]

    Edge --> Auth["Optional Auth (Google · Email · Telegram)"]
    Auth --> DB["Cloud Firestore (firestore.rules)"]
    Edge --> Bot["Telegram Bot API Webhook"]
    Edge --> Svg["Live Telemetry SVGs (/live/*.svg)"]
```

**Trust boundaries:**
- Client apps are untrusted; local state only controls UI preferences.
- `ipxtv` cryptographically verifies Firebase ID tokens before any Watch Streak mutation or account deletion.
- `ipxtv` verifies Telegram HMAC / OIDC PKCE proofs server-side before minting Firebase custom tokens.
- `ipstv` and `/admin/*` require a verified Firebase ID token plus membership in the admin allowlist (`admins/{uid}` or bootstrap admin config).

### Technology Stack

| Layer | Technologies | Requirement |
|---|---|---|
| **Android Client** | Kotlin · Jetpack Compose · Material 3 · Media3 ExoPlayer | Required for Android builds |
| **Web & Mini App** | HTML · CSS · JavaScript · Telegram WebApp SDK | Core web surface |
| **Media Engines** | `hls.js` · `flv.js` | Core web playback |
| **Desktop Client** | Electron (`^33.2.1`) · electron-builder (`^25.1.8`) | Required for desktop builds |
| **iOS Client** | SwiftUI · WKWebView | Required for iOS builds |
| **Edge & Bot Runtime** | Cloudflare Workers (`axtv`, `ipxtv`, `ipstv`) · Telegram Bot API | Required for hosted edge features & live SVGs |
| **Auth & Database** | Firebase Authentication · Cloud Firestore · Cloud Functions | Optional (for Auth/Sync/Streaks) |
| **Offline & Storage** | Service Worker (`sw.js`) · Cache API · Telegram `CloudStorage` | Built in |
| **Metadata** | TMDB poster enrichment | Optional |
| **CI/CD & Hosting** | GitHub Actions · Cloudflare Workers/Pages · GitHub Pages · Firebase Hosting | Automated via `.github/workflows/` |

---

## Project Structure

<details>
<summary><strong>Expand Verified Repository Tree</strong></summary>

```text
IPTV/
├── app/                         # Native Android app (Kotlin, Compose, Media3) & mirrored web assets
├── public/                      # Shared Web Suite, PWA, /WEB, /TG, /APPs, /ADsWEB, /Status & data JSON
├── desktop/                     # Electron desktop app (Windows, macOS, Linux packaging)
├── ios/                         # SwiftUI / WKWebView iOS project
├── workers/
│   ├── homepage-worker/         # axtv.xup.workers.dev edge portal, live/interactive SVGs (liveSvg.js, interactiveSvg.js), CORS & CSP
│   ├── streak-worker/           # ipxtv.xup.workers.dev API, Telegram Bot, auth & Watch Streak engine
│   └── admin-worker/            # ipstv.xup.workers.dev RBAC admin portal
├── functions/                   # Firebase Cloud Functions
├── docs/
│   └── STREAK_DEPLOYMENT.md     # Multi-domain Cloudflare deployment, Zero Trust & rollback runbook
├── scripts/                     # Repository maintenance helpers
├── .github/
│   ├── scripts/                 # Status probes, version progression & author attribution helpers
│   └── workflows/               # 10 CI, deploy, release, backup & monitor workflows
├── .env.example                 # Environment variable & secret naming guide
├── AUTHORS.md                   # Primary author & repository origin record
├── CHANGELOG.md                 # Release highlights & package formats
├── CITATION.cff                 # Machine-readable citation metadata (CFF 1.2.0)
├── firebase.json                # Firebase Hosting & Firestore config
├── firestore.rules              # Cloud Firestore security rules
├── firestore.test.js            # Firestore rules test file
└── README.md                    # Project documentation (Standard v4.0)
```

</details>

---

## Testing

Run the Worker test suites locally using Node.js's built-in test runner (no extra packages needed):

```bash
node --test workers/homepage-worker/worker.test.mjs
node --test workers/streak-worker/worker.test.mjs workers/streak-worker/vault.test.mjs workers/admin-worker/worker.test.mjs
```

- **Coverage:** Routing, `/live/*.svg` telemetry rendering & fallback safety, `/AB/*` redirects, `/Status/Log/*` `404` handling, CSP/CORS headers, UTC streak logic, reward stacking, Telegram bot handlers, vault helpers, and admin handlers.
- **Firestore rules:** [`firestore.test.js`](firestore.test.js) tests [`firestore.rules`](firestore.rules) against a local Firestore emulator when modifying rules.
- **Testing limitations:** Third-party stream playback depends on live broadcaster availability. No automated Android emulator/instrumented test results are claimed here.

---

## Deployment and CI/CD

```mermaid
flowchart LR
    P["Push / PR"] --> CI["CI Validation"]
    CI --> B["Multi-Platform Builds"]
    B --> R["GitHub Release"]
    P --> GHP["GitHub Pages & Firebase"]
    P --> CF["Cloudflare Workers & Pages"]
```

<details>
<summary><strong>View All 10 GitHub Actions Workflows</strong></summary>

| Workflow | Responsibility |
|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Validates web/worker JS, Electron packaging, Android compilation & iOS builds |
| [`deploy.yml`](.github/workflows/deploy.yml) | Deploys `public/` to GitHub Pages on pushes to `AB` |
| [`cloudflare-worker-deploy.yml`](.github/workflows/cloudflare-worker-deploy.yml) | Deploys `axtv`, `ipxtv`, `ipstv` Workers & Pages mirror |
| [`firebase-deploy.yml`](.github/workflows/firebase-deploy.yml) | Deploys Firebase Hosting & `firestore.rules` |
| [`release.yml`](.github/workflows/release.yml) | Builds & attaches multi-platform binaries to GitHub Releases |
| [`status-monitor.yml`](.github/workflows/status-monitor.yml) | Refreshes `data/status.json` availability & analytics snapshot |
| [`stream-status-monitor.yml`](.github/workflows/stream-status-monitor.yml) | Refreshes `data/stream-status.json` channel health feed |
| [`ai-knowledge-sync.yml`](.github/workflows/ai-knowledge-sync.yml) | Synchronizes published knowledge JSON |
| [`vault-backup.yml`](.github/workflows/vault-backup.yml) | Runs encrypted vault backup workflow |
| [`absup-attribution.yml`](.github/workflows/absup-attribution.yml) | Supports `@ABsUP` attribution automation |

</details>

**Creating a release:** Open [GitHub Actions](https://github.com/ADMsHUB/IPTV/actions) → **Create Multi-Platform GitHub Release** → run with `tag_name: auto` (or push a `v*` tag). For Cloudflare Zero Trust, kill-switch, and rollback steps, see [`docs/STREAK_DEPLOYMENT.md`](docs/STREAK_DEPLOYMENT.md).

---

## Security and Privacy

- **Local vs. cloud data:** Guest Mode keeps preferences, recents, and favorites locally (or in Telegram `CloudStorage` inside `/TG/`). Signed-in users store synced favorites, streak sessions, reward history, and notifications in Cloud Firestore.
- **Data deletion:** Signed-in users can remove their Watch Streak subcollections via `POST /delete-account-data` on `ipxtv`.
- **Android permissions ([`app/src/main/AndroidManifest.xml`](app/src/main/AndroidManifest.xml)):** `INTERNET`, `ACCESS_NETWORK_STATE`, `RECORD_AUDIO` (optional voice search), `POST_NOTIFICATIONS` (optional EPG reminders), and `usesCleartextTraffic="true"` (for legacy HTTP IPTV streams).
- **Credential & access controls:** Private secrets stay outside Git in platform secret stores. Firestore rules ([`firestore.rules`](firestore.rules)), Firebase ID token verification, RBAC admin checks, XML escaping on SVG outputs, and security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) restrict access.
- **External services:** Cloudflare, Google Firebase, Telegram, TMDB (optional), and user-selected third-party stream URLs.
- **Policies & reporting:** [Privacy Policy](https://axtv.xup.workers.dev/PrivacyPolicy/) · [Terms](https://axtv.xup.workers.dev/TermsAndConditions/) · [DMCA](https://axtv.xup.workers.dev/DMCA/). Report vulnerabilities privately via Telegram to [@ABsUPs](https://t.me/ABsUPs).

> No software system can guarantee zero risk; external stream hosts control their own network traffic, availability, and logging.

---

## Limitations

- **External stream uptime:** ADMxTV does not broadcast or host commercial TV channels; playback depends on third-party stream availability, DRM, and geo-restrictions.
- **Unsigned Apple packages:** iOS `.ipa` builds require sideloading or personal Xcode signing, and macOS builds use `identity: null` (unsigned).
- **Optional backend features:** Without `FIREBASE_WEB_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, or `TELEGRAM_BOT_TOKEN`, self-hosted clones run Guest Mode only while Auth/Streak/Bot APIs stay disabled (`503`).
- **Browser variance:** Web Speech API voice search and Picture-in-Picture vary across browsers and WebViews.
- **Cleartext HTTP compatibility:** Android enables `usesCleartextTraffic="true"` for legacy HTTP streams, which lack transport encryption.
- **Pending root license file:** No standalone `LICENSE` file currently exists in the repository root.

---

## Troubleshooting

| Problem | Possible Cause | Solution |
|---|---|---|
| Channel buffers or fails to play | External stream is offline, geo-blocked, or CORS-restricted | Switch channels or check [`/Status/`](https://axtv.xup.workers.dev/Status/) / `stream-status.json` for live status. |
| Live `.svg` cards show cached or fallback numbers | Worker not yet deployed after latest push, or GitHub image proxy TTL | Wait for `cloudflare-worker-deploy.yml` to finish; live endpoints return `Cache-Control: no-store, max-age=0`. |
| `/web-config` returns HTTP `503` | `FIREBASE_WEB_API_KEY` not set on `ipxtv` | Add `FIREBASE_WEB_API_KEY` to Cloudflare Worker secrets and redeploy. |
| Telegram login fails | Missing `FIREBASE_SERVICE_ACCOUNT`/`TELEGRAM_BOT_TOKEN` or expired `initData` | Verify Worker secrets and reopen `/TG/` fresh inside Telegram. |
| Bot webhook rejects POST requests | `TELEGRAM_WEBHOOK_SECRET` mismatch | Match Telegram's `setWebhook` secret token with `TELEGRAM_WEBHOOK_SECRET` on `ipxtv`. |
| Watch Streak does not advance | Signed out, background tab, or maintenance mode active | Sign in, keep the player in the foreground, and verify `/Status/`. |
| Web edits missing in Android app | Android bundles a mirrored copy at `app/src/main/assets/web/` | Mirror changed files from `public/` to `app/src/main/assets/web/` and bump `CACHE_VERSION` in `sw.js`. |
| macOS blocks unsigned app launch | Release binary has `identity: null` | Right-click → **Open**, or allow under System Settings → Privacy & Security. |

---

## FAQ

<details>
<summary><strong>How do the live .svg images in this README stay up to date?</strong></summary>
Each <code>/live/*.svg</code> route on <code>axtv.xup.workers.dev</code> reads the latest <code>/data/status.json</code>, <code>/data/stream-status.json</code>, live Cloud Firestore counters (<code>traffic_metrics/live</code> and <code>public_metrics/live</code>), and <code>ipxtv/health</code>, then serves fresh <code>image/svg+xml</code> with <code>Cache-Control: no-store, max-age=0</code>.
</details>

<details>
<summary><strong>Does ADMxTV require an account?</strong></summary>
No. Guest Mode works across every client without login. Accounts are only needed for cross-device favorite sync and Watch Streak rewards.
</details>

<details>
<summary><strong>Which platforms are supported?</strong></summary>
Android (phone, tablet, TV), Windows (<code>x64</code>), macOS (Universal), Linux (<code>x64</code>), iOS (unsigned <code>.ipa</code> &amp; PWA), modern web browsers, and Telegram Mini App (<code>/TG/</code>).
</details>

<details>
<summary><strong>Why is the Telegram Mini App at a dedicated <code>/TG/</code> route?</strong></summary>
It integrates the Telegram WebApp SDK, <code>CloudStorage</code>, and <code>initData</code> auth, and <code>axtv</code> applies Telegram-specific <code>frame-ancestors</code> CSP headers.
</details>

<details>
<summary><strong>Can I self-host ADMxTV?</strong></summary>
Yes. Serve <code>public/</code> on any static host for Guest Mode playback; deploy the Cloudflare Workers with your own secrets for Auth, Streaks, live SVGs, and Bot support.
</details>

<details>
<summary><strong>Is a root license file included?</strong></summary>
Not currently. Please review <a href="CITATION.cff"><code>CITATION.cff</code></a> and contact <a href="https://t.me/ABsUPs">@ABsUPs</a> before redistributing.
</details>

---

## Roadmap

Also published at [`/RoadMap/`](https://axtv.xup.workers.dev/RoadMap/). No unconfirmed release dates are promised.

| Stage | Items |
|---|---|
| **Completed** | Guest Mode on all clients · 5-tab `/TG/` Mini App designed by **@ABsUP** · Split Cloudflare Workers (`axtv`, `ipxtv`, `ipstv`) · Live dynamic `/live/*.svg` status cards · UTC Watch Streak & stacked Ad-Free Passes · Multi-platform release CI/CD |
| **In Progress** | Automated stream health monitoring · Playback fallback & cross-surface telemetry alignment |
| **Planned** | Explicit root `LICENSE` file · Expanded release notes and client verification checks |
| **Under Consideration** | Signed iOS distribution options · Expanded EPG scheduling & reminders |

---

## Contributing

1. Report bugs or request features via [GitHub Issues](https://github.com/ADMsHUB/IPTV/issues) with device info, reproduction steps, and sanitized logs.
2. Fork `ADMsHUB/IPTV`, clone locally, and create a descriptive branch.
3. When editing shared web files under `public/`, mirror the changes to `app/src/main/assets/web/` and bump `CACHE_VERSION` in `sw.js` when needed.
4. Run the Worker unit tests listed in [Testing](#testing) before opening a pull request.
5. Never commit API keys, tokens, private emails, or signing keystores.

---

## Support and Contact

- **Issues & Feature Requests:** [GitHub Issues](https://github.com/ADMsHUB/IPTV/issues)
- **Community Channel:** [ABs WEB (`t.me/s/ABWEBS`)](https://t.me/s/ABWEBS)
- **Creator / Maintainer:** [@ABsUPs on Telegram](https://t.me/ABsUPs)
- **Live Status & Releases:** [Status](https://axtv.xup.workers.dev/Status/) · [GitHub Releases](https://github.com/ADMsHUB/IPTV/releases)

---

## Documentation Index

| File | Purpose | Audience |
|---|---|---|
| [`README.md`](README.md) | Main project overview, live telemetry SVGs, setup, API/bot reference & guidance | Users, Developers & Reviewers |
| [`docs/STREAK_DEPLOYMENT.md`](docs/STREAK_DEPLOYMENT.md) | Cloudflare deployment, Zero Trust, kill-switch & rollback | Maintainers & Operators |
| [`CHANGELOG.md`](CHANGELOG.md) | Release highlights & package formats | Users & Release Managers |
| [`AUTHORS.md`](AUTHORS.md) | Primary author, upstream origin & branch record | Contributors & Auditors |
| [`CITATION.cff`](CITATION.cff) | Machine-readable citation metadata (CFF 1.2.0) | Researchers & Forks |
| [`firestore.rules`](firestore.rules) | Cloud Firestore security rules | Security Reviewers & Backend Devs |
| [`firestore.test.js`](firestore.test.js) | Firestore security rules tests | Backend Developers |
| [`.env.example`](.env.example) | Environment variable & secret naming guide | Developers & DevOps |

---

## License and Credits

- **License:** No root `LICENSE` file is currently present in this repository. Treat all rights as reserved except where covered by third-party dependency licenses, and contact [@ABsUPs](https://t.me/ABsUPs) regarding redistribution.
- **Third-Party Credits:** Built with open-source libraries and SDKs including **hls.js**, **flv.js**, **Electron** / **electron-builder**, **Jetpack Compose**, **AndroidX Media3 (ExoPlayer)**, **Firebase SDKs**, **Cloudflare Workers**, and the **Telegram WebApp SDK**. Each remains the property of its respective authors.

<div align="center">

<br>

<a href="https://github.com/ABsUP">
  <img src="https://github.com/ABsUP.png" width="104" alt="ABsUP GitHub avatar">
</a>

### Created By : @ABsUP

[GitHub (@ABsUP)](https://github.com/ABsUP)
&nbsp;·&nbsp;
[Telegram (@ABsUPs)](https://t.me/ABsUPs)
&nbsp;·&nbsp;
[Community (`t.me/s/ABWEBS`)](https://t.me/s/ABWEBS)

<sub>Repository: <a href="https://github.com/GIRLsAB/LivefyIPTV">GIRLsAB/LivefyIPTV</a> · Upstream: <a href="https://github.com/ADMsHUB/IPTV">ADMsHUB/IPTV</a> · Default branch: <code>AB</code> · Please credit <strong>@ABsUP</strong> per <a href="CITATION.cff">CITATION.cff</a> and <a href="AUTHORS.md">AUTHORS.md</a>.</sub>

</div>
