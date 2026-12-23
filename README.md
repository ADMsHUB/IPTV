<!-- [DOCUMENTATION-STANDARD: Universal README & Project Documentation Standard v4.0] -->

<div align="center">

<a href="https://axtv.xup.workers.dev/">
  <img src="public/assets/admxtv-logo.webp" alt="ADMxTV official logo" width="240">
</a>

# ADMxTV

A cross-platform streaming ecosystem for watching Live TV, sports, news, and movies across Android, Desktop, iOS, browsers, and Telegram Mini Apps—with optional cloud sync and UTC-verified Watch Streak rewards.

<p>
  <a href="https://github.com/ADMsHUB/IPTV/releases">
    <img src="https://img.shields.io/github/v/release/ADMsHUB/IPTV?style=flat-square&color=8B5CF6&label=release" alt="Latest release">
  </a>
  <a href="https://github.com/ADMsHUB/IPTV/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/ADMsHUB/IPTV/ci.yml?style=flat-square&label=CI" alt="CI build status">
  </a>
  <a href="https://github.com/ADMsHUB/IPTV/actions/workflows/deploy.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/ADMsHUB/IPTV/deploy.yml?style=flat-square&label=pages" alt="GitHub Pages deploy status">
  </a>
  <a href="https://github.com/ADMsHUB/IPTV/actions/workflows/cloudflare-worker-deploy.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/ADMsHUB/IPTV/cloudflare-worker-deploy.yml?style=flat-square&color=00A8CC&label=workers" alt="Cloudflare Workers deploy status">
  </a>
</p>

<p>
  <a href="https://axtv.xup.workers.dev/"><strong>Portal</strong></a>
  &nbsp;·&nbsp;
  <a href="https://axtv.xup.workers.dev/WEB/"><strong>Web Player</strong></a>
  &nbsp;·&nbsp;
  <a href="https://axtv.xup.workers.dev/TG/"><strong>Telegram Mini App</strong></a>
  &nbsp;·&nbsp;
  <a href="https://axtv.xup.workers.dev/APPs/"><strong>Apps Hub</strong></a>
  &nbsp;·&nbsp;
  <a href="https://axtv.xup.workers.dev/Status/"><strong>Status</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/ADMsHUB/IPTV/releases"><strong>Releases</strong></a>
</p>

<sub>Documented under Universal README &amp; Project Documentation Standard v4.0 (Human-First · Developer-Friendly · AI-Compatible).</sub>

</div>

---

## Table of Contents

- [Project Overview](#project-overview)
- [Features and Status](#features-and-status)
- [Demo and Preview](#demo-and-preview)
- [Getting Started](#getting-started)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage and Examples](#usage-and-examples)
- [API and Bot Command Reference](#api-and-bot-command-reference)
- [Project Structure](#project-structure)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security and Privacy](#security-and-privacy)
- [Limitations](#limitations)
- [Troubleshooting](#troubleshooting)
- [FAQ](#faq)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Support and Contact](#support-and-contact)
- [Documentation Index](#documentation-index)
- [License and Credits](#license-and-credits)

---

## Project Overview

Watching live channels across phones, TVs, computers, browsers, and messaging apps often requires separate players, duplicated playlists, and inconsistent interfaces. **ADMxTV** addresses this by sharing a unified web streaming suite, playlist format, and optional edge backend across every supported platform.

- **Intended audience:** Viewers looking for a browser, mobile, TV, desktop, or Telegram IPTV player, and developers maintaining the client apps, Telegram Bot, and Cloudflare Worker services.
- **Core workflow:** Open any client in **Guest Mode** to browse and play available streams immediately. Optionally sign in with Google, Email, or Telegram to synchronize favorites across devices and track UTC-verified Daily Watch Streaks.
- **Multi-component design:** Combines a native Android/TV app (Kotlin, Jetpack Compose, Media3), an Electron desktop wrapper, a SwiftUI/WKWebView iOS project, a shared PWA/Web Suite (`public/`), a 5-tab Telegram Mini App (`/TG/`), and three Cloudflare Workers (`axtv`, `ipxtv`, `ipstv`).

---

## Features and Status

Feature labels follow the Standard v4.0 status definitions:

- **Available:** Implemented and usable in the current codebase.
- **Experimental:** Implemented, but behavior depends on device, browser, or external configuration.
- **Planned:** Intended for future work and not yet available.
- **Deprecated:** Kept temporarily for compatibility and replaced by a newer route or flow.
- **Unsupported:** Outside the scope of this project.

### Core Playback and Discovery

| Feature | Status | Description and Notes |
|---|---|---|
| Guest Mode launch | Available | Play streams without creating an account on Web, Desktop, Android, and iOS. |
| Adaptive HLS and FLV playback | Available | Uses `hls.js` / `flv.js` on Web/Desktop/Mini App and Media3 ExoPlayer on native Android. Includes quality, audio/subtitle track, fullscreen, mute, and retry logic. |
| Custom M3U playlists and direct URLs | Available | Import personal playlists or stream URLs in supported players. |
| Favorites, history, sleep timer, and parental PIN | Available | Saved locally in browser/device storage; favorites can optionally sync via Firestore when signed in. |
| Voice channel search | Experimental | Uses the browser Web Speech API; availability varies by browser, OS permissions, and Electron environment. |
| Picture-in-Picture (PiP) | Available | Browser and Android activity PiP support (`supportsPictureInPicture="true"`). |
| TMDB poster enrichment | Experimental | Fetches movie posters where configured and reachable from external APIs. |
| Offline asset resilience | Available | Service Worker (`public/sw.js`) and Cache API cache portal assets and playlist metadata. Does not cache live video streams for offline playback. |
| Proxy fallback for restricted streams | Experimental | Optional fallback path for streams that permit proxied access; does not bypass DRM or geo-locked commercial services. |

### Telegram Mini App and Bot

| Feature | Status | Description and Notes |
|---|---|---|
| 5-tab Telegram Mini App (`/TG/`) | Available | Built with **@ABsUP**'s layout, featuring live HLS TV playback, Telegram `CloudStorage` favorites/recents, Watch Streak view, Apps Hub, and live edge latency probes. |
| Telegram Bot command menu | Available | Bilingual (Bengali / English) commands handled by `ipxtv` via webhook (`/telegram/webhook`). Requires `TELEGRAM_BOT_TOKEN`. |
| Telegram authentication | Available | Supports Mini App `initData` HMAC verification, Login Widget verification, and optional OIDC/PKCE flow via `POST /auth/telegram`. Requires `FIREBASE_SERVICE_ACCOUNT` and bot/OIDC secrets. |

### Accounts, Sync, and Rewards

| Feature | Status | Description and Notes |
|---|---|---|
| Multi-method sign-in | Available | Optional Google, Email, and Telegram authentication backed by Firebase Auth. |
| Cross-device cloud sync | Available | Optional Firestore sync gated by [`firestore.rules`](firestore.rules). Requires valid Firebase configuration. |
| Daily Watch Streak and Ad-Free Passes | Available | Strict UTC active-watch sessions, heartbeats, weekly freeze protection, Auto/Manual claim modes, and stacked pass expiration via `ipxtv`. |
| Dual Android experience | Available | Native Kotlin/Jetpack Compose player alongside the embedded Web Suite mirrored in `app/src/main/assets/web/`. |

### Infrastructure and Operations

| Feature | Status | Description and Notes |
|---|---|---|
| Dedicated RBAC Admin Console (`ipstv`) | Available | Separate admin Worker (`workers/admin-worker/`) protected by Firebase ID token verification and admin allowlist; legacy `/AB/*` paths on `axtv` return `301` redirects here. |
| Legacy `/Status/Log/*` route | Deprecated | Returns `404` on `axtv`; migrated to `ipstv.xup.workers.dev`. |
| Built-in signed iOS App Store distribution | Unsupported | iOS builds are currently unsigned `.ipa` files for sideloading or local Xcode signing, plus Safari PWA installation. |

---

## Demo and Preview

No login is required to try the live hosted endpoints:

| Surface | Primary Portal (`axtv`) | Cloudflare Pages Mirror | GitHub Pages | Firebase Hosting |
|---|---|---|---|---|
| **Home Portal** | [`/`](https://axtv.xup.workers.dev/) | [`/`](https://axtv.pages.dev/) | [`/`](https://admshub.github.io/IPTV/) | [`/`](https://livefyiptv.web.app/) |
| **Web Player** | [`/WEB/`](https://axtv.xup.workers.dev/WEB/) | [`/WEB/`](https://axtv.pages.dev/WEB/) | [`/WEB`](https://admshub.github.io/IPTV/WEB) | [`/WEB`](https://livefyiptv.web.app/WEB) |
| **Telegram Mini App** | [`/TG/`](https://axtv.xup.workers.dev/TG/) | [`/TG/`](https://axtv.pages.dev/TG/) | [`/TG`](https://admshub.github.io/IPTV/TG) | [`/TG`](https://livefyiptv.web.app/TG) |
| **Apps Hub** | [`/APPs/`](https://axtv.xup.workers.dev/APPs/) | [`/APPs/`](https://axtv.pages.dev/APPs/) | [`/APPs`](https://admshub.github.io/IPTV/APPs) | [`/APPs`](https://livefyiptv.web.app/APPs) |
| **Sign In** | [`/auth`](https://axtv.xup.workers.dev/auth) | [`/auth`](https://axtv.pages.dev/auth) | [`/auth.html`](https://admshub.github.io/IPTV/auth.html) | [`/auth.html`](https://livefyiptv.web.app/auth.html) |
| **RoadMap** | [`/RoadMap/`](https://axtv.xup.workers.dev/RoadMap/) | [`/RoadMap/`](https://axtv.pages.dev/RoadMap/) | [`/RoadMap`](https://admshub.github.io/IPTV/RoadMap) | [`/RoadMap`](https://livefyiptv.web.app/RoadMap) |
| **System Status** | [`/Status/`](https://axtv.xup.workers.dev/Status/) | [`/Status/`](https://axtv.pages.dev/Status/) | [`/Status`](https://admshub.github.io/IPTV/Status) | [`/Status`](https://livefyiptv.web.app/Status) |
| **Privacy Policy** | [`/PrivacyPolicy/`](https://axtv.xup.workers.dev/PrivacyPolicy/) | [`/PrivacyPolicy/`](https://axtv.pages.dev/PrivacyPolicy/) | [`/PrivacyPolicy`](https://admshub.github.io/IPTV/PrivacyPolicy) | [`/PrivacyPolicy`](https://livefyiptv.web.app/PrivacyPolicy) |
| **Terms** | [`/TermsAndConditions/`](https://axtv.xup.workers.dev/TermsAndConditions/) | [`/TermsAndConditions/`](https://axtv.pages.dev/TermsAndConditions/) | [`/TermsAndConditions`](https://admshub.github.io/IPTV/TermsAndConditions) | [`/TermsAndConditions`](https://livefyiptv.web.app/TermsAndConditions) |
| **DMCA** | [`/DMCA/`](https://axtv.xup.workers.dev/DMCA/) | [`/DMCA/`](https://axtv.pages.dev/DMCA/) | [`/DMCA`](https://admshub.github.io/IPTV/DMCA) | [`/DMCA`](https://livefyiptv.web.app/DMCA) |

### Supported Platform Packages

Package formats defined by [`CHANGELOG.md`](CHANGELOG.md) and [`desktop/package.json`](desktop/package.json):

| Platform | Formats | Notes |
|---|---|---|
| Android and TV | `.apk`, `.aab`, `.xapk` | Phone, tablet, and TV D-Pad; native Compose + embedded Web Suite |
| Windows (`x64`) | `-setup.exe`, `-portable.exe` | NSIS installer and portable executable via Electron |
| macOS (`universal`) | `.dmg`, `.zip` | Universal Apple Silicon and Intel build (`identity: null`, unsigned) |
| Linux (`x64`) | `.AppImage`, `.deb` | Portable AppImage and Debian/Ubuntu package |
| iPhone / iPad | Unsigned `.ipa`, PWA | Requires sideloading (e.g., AltStore / Sideloadly / Xcode) or Safari Home Screen install |
| Web Suite | `/WEB/`, `-web.zip` | Hosted PWA or standalone static bundle |

Check individual [GitHub Releases](https://github.com/ADMsHUB/IPTV/releases) for which binaries are attached to a given tag.

---

## Getting Started

The fastest way to try ADMxTV requires no installation:

1. **Watch in a browser:** Open [https://axtv.xup.workers.dev/WEB/](https://axtv.xup.workers.dev/WEB/).
2. **Watch inside Telegram:** Open [https://axtv.xup.workers.dev/TG/](https://axtv.xup.workers.dev/TG/) from a Telegram client or bot menu.
3. **Verify edge services:**

   ```bash
   curl -sS https://axtv.xup.workers.dev/__edge-health
   curl -sS https://ipxtv.xup.workers.dev/health
   ```

   Both endpoints return JSON with `"ok": true` when healthy.

---

## Installation

### Prerequisites

- **Git** — to clone the repository.
- **Node.js (with `npm` and `npx`)** — required for running Worker unit tests, previewing `public/`, and building the Electron desktop app.
- **Android Studio / Android SDK** — required only to compile the native Android app.
- **Xcode (macOS)** — required only to build or sign the iOS app.

### 1. Clone the repository

```bash
git clone https://github.com/ADMsHUB/IPTV.git
cd IPTV
```

### 2. Run the Web Suite and Mini App locally

```bash
npx serve public
```

Open the printed local URL and navigate to `/WEB/` for the player or `/TG/` for the Mini App preview.

### 3. Run or package the Desktop app

```bash
cd desktop
npm install
npm start
```

Additional scripts defined in [`desktop/package.json`](desktop/package.json):

| Command | Purpose |
|---|---|
| `npm run prepare-web` | Copies shared web assets into `desktop/www/` |
| `npm run pack` | Creates an unpacked Electron directory build in `desktop/dist/` |
| `npm run build:win` | Builds Windows `x64` NSIS installer and portable `.exe` |
| `npm run build:mac` | Builds macOS universal `.dmg` and `.zip` |
| `npm run build:linux` | Builds Linux `x64` `.AppImage` and `.deb` |

### 4. Build the Android app

Open the repository root in Android Studio or run:

```bash
./gradlew :app:assembleDebug
```

If `app/google-services.json` is configured, Firebase Cloud Sync is enabled. Without it, the app falls back to Guest Mode where supported.

### 5. Verify Worker unit tests

```bash
node --test workers/homepage-worker/worker.test.mjs
node --test workers/streak-worker/worker.test.mjs workers/streak-worker/vault.test.mjs workers/admin-worker/worker.test.mjs
```

### 6. Optional local author attribution helper

```bash
bash .github/scripts/setup-author-absup.sh
```

---

## Configuration

Production secrets are never stored in Git. Review [`.env.example`](.env.example) for the complete reference and configure values in **GitHub Repository → Settings → Secrets and variables → Actions**, Cloudflare Worker secrets, or your local environment.

### Key Environment Variables and Secrets

| Name | Required | Used By | Purpose |
|---|---|---|---|
| `FIREBASE_WEB_API_KEY` | Optional (needed for Auth/Sync) | `axtv`, `ipxtv`, Web/CI | Injects public Firebase Web SDK configuration dynamically at `/firebase-config.json` and `/web-config`. |
| `FIREBASE_SERVICE_ACCOUNT` | Optional (needed for Streak/Admin/Bot auth) | `ipxtv`, `ipstv`, CI | Enables Firestore REST access and RS256 Firebase custom token minting. |
| `CLOUDFLARE_API_TOKEN` | Required for Worker CI deploy | GitHub Actions | Deploys `axtv`, `ipxtv`, `ipstv`, and Pages mirror. |
| `CLOUDFLARE_ACCOUNT_ID` | Required for Worker CI deploy | GitHub Actions | Identifies the target Cloudflare account. |
| `TELEGRAM_BOT_TOKEN` | Required for Bot & TG login | `ipxtv` | Powers Telegram Bot API webhook responses and Mini App `initData` HMAC checks. |
| `TELEGRAM_CHAT_ID` | Optional | `ipxtv` | Destination chat/channel ID for automated admin alerts. |
| `TELEGRAM_WEBHOOK_SECRET` | Optional (recommended) | `ipxtv` | Verified against `x-telegram-bot-api-secret-token` on webhook POST requests. |
| `TELEGRAM_BOT_USERNAME` | Optional | `ipxtv` | Auto-resolved via `getMe` if omitted. |
| `TELEGRAM_OIDC_CLIENT_ID` | Optional | `ipxtv` | Enables Telegram OIDC/PKCE authentication alongside `TELEGRAM_OIDC_CLIENT_SECRET`. |
| `TELEGRAM_OIDC_CLIENT_SECRET` | Optional | `ipxtv` | Server-side secret for Telegram OIDC token exchange. |
| `ALLOWED_ORIGINS` | Optional | `ipxtv` | Comma-separated CORS origin override; defaults to official ADMxTV domains and localhost. |
| `AD_POSTBACK_SECRET` | Optional | Workers / Functions | Secures server-to-server ad postback verification. |
| `GOOGLE_SERVICES_JSON` | Optional | Android CI | Enables Firebase Auth and Firestore in Android release builds. |

### Safe Local Placeholder Example

```env
FIREBASE_WEB_API_KEY=your_firebase_web_api_key_here
FIREBASE_SERVICE_ACCOUNT=path_or_json_service_account_secret
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
TELEGRAM_WEBHOOK_SECRET=your_random_webhook_secret_here
ALLOWED_ORIGINS=https://axtv.xup.workers.dev,http://localhost
```

### Runtime Firebase Config Resolution

The web client resolves Firebase configuration dynamically: `axtv` serves `/firebase-config.json` when `FIREBASE_WEB_API_KEY` is set, and `ipxtv` serves `/web-config` with a 1-hour edge cache. See [`docs/STREAK_DEPLOYMENT.md`](docs/STREAK_DEPLOYMENT.md) for the full multi-domain setup and fallback order.

---

## Usage and Examples

### Common Viewer Actions

- **Play channels without login:** Open `/WEB/` or `/TG/`, choose a category, and select a channel.
- **Add custom streams:** Use the player settings or playlist import option to load an M3U playlist or direct HLS/FLV stream URL.
- **Sync favorites & earn Watch Streaks:** Sign in via Google, Email, or Telegram (`initData` auto-login inside `/TG/`). Watch in the foreground to progress the daily UTC check-in and claim stacked Ad-Free Passes.

### Desktop and Web Keyboard Shortcuts

| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `F` | Toggle Fullscreen |
| `M` | Mute / Unmute |
| `P` | Toggle Picture-in-Picture |
| `S` | Open Settings |
| `↑` / `↓` | Previous / Next channel |
| `ChannelUp` / `ChannelDown` | Previous / Next channel |
| `←` / `→` | Seek ±10 s (Movies) or switch channel (Live TV) |
| `Esc` | Close open modal or fullscreen drawer |

### Example API Checks

```bash
# 1. Check Portal Worker health
curl -sS https://axtv.xup.workers.dev/__edge-health

# 2. Check Streak & Bot API Worker health
curl -sS https://ipxtv.xup.workers.dev/health

# 3. Fetch public runtime config (platform, ads, streak rules — edge-cached 60s)
curl -sS https://ipxtv.xup.workers.dev/public-config

# 4. Check public Telegram login capability flags (never exposes secrets)
curl -sS https://ipxtv.xup.workers.dev/auth/telegram/config
```

Authenticated Watch Streak endpoints accept a Firebase ID token header:

```bash
curl -sS -X POST https://ipxtv.xup.workers.dev/session/start \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"platform":"web"}'
```

---

## API and Bot Command Reference

### Portal Worker (`https://axtv.xup.workers.dev`)

| Method | Path | Auth | Behavior |
|---|---|---|---|
| `GET` | `/__edge-health` | None | Returns JSON `{ ok, worker, apiOrigin, adminOrigin }`; CORS-enabled for `ipstv` probes. |
| `GET` | `/firebase-config.json` | None | Serves dynamic Firebase Web config (`no-store`) when `FIREBASE_WEB_API_KEY` is configured. |
| `GET` | `/TG/*` | None | Adds `Content-Security-Policy: frame-ancestors` for Telegram WebApp embedding. |
| `ANY` | `/AB`, `/AB/*` | None | `301` redirect to `https://ipstv.xup.workers.dev/`. |
| `ANY` | `/Status/Log`, `/Status/Log/*` | None | Returns `404` (`noindex`); migrated to `ipstv`. |

### Streak and Bot API Worker (`https://ipxtv.xup.workers.dev`)

All paths also accept an optional `/streakApi` prefix stripped by the router. JSON bodies are limited to 32 KB.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/`, `/status`, `/health`, `/api/health` | None | Service health JSON, or HTML status page when browser HTML is requested. |
| `GET` | `/web-config` | None | Public Firebase Web SDK config (1h edge cache); returns `503` if `FIREBASE_WEB_API_KEY` is unset. |
| `GET` | `/auth/telegram/config` | None | Public flags indicating enabled Telegram auth modes and bot username (5m edge cache). |
| `POST` | `/auth/telegram` | Telegram proof | Verifies Mini App `initData`, Login Widget payload, or OIDC/PKCE code/token and mints a Firebase Custom Token. |
| `GET` | `/telegram/webhook` | None | Returns webhook configuration status. |
| `POST` | `/telegram/webhook` | Optional secret header | Processes Telegram Bot updates. Verifies `x-telegram-bot-api-secret-token` when `TELEGRAM_WEBHOOK_SECRET` is set. |
| `GET` | `/public-config` | None | Unified runtime config (`platform`, sanitized `ads`, `streak`, UTC timestamp; 60s edge cache). |
| `GET` | `/config` | None | Backwards-compatible alias for public config (60s edge cache). |
| `POST` | `/session/start` | Bearer Firebase ID Token | Starts a rate-limited foreground watch session nonce (blocked during maintenance mode for non-admins). |
| `POST` | `/session/heartbeat` | Bearer Firebase ID Token | Reports foreground watch progress (capped at 90s per step). |
| `POST` | `/check-in` | Bearer Firebase ID Token | Evaluates strict UTC daily Watch Streak eligibility and updates streak history. |
| `POST` | `/claim-reward` | Bearer Firebase ID Token | Claims milestone Ad-Free Pass bonus minutes onto the user's stacked expiration. |
| `POST` | `/claim-mode` | Bearer Firebase ID Token | Sets `preferredClaimMode` to `"auto"` or `"manual"`. |
| `POST` | `/delete-account-data` | Bearer Firebase ID Token | Deletes the authenticated user's `engagement`, `streakHistory`, `rewardHistory`, `entitlements`, and `notifications` subcollections. |
| `ANY` | `/admin/*` | Bearer Firebase ID Token + RBAC | Admin management and encrypted vault backup routes (delegated to `adminRoutes.js`). |

Common error responses use JSON `{ ok: false, error: "..." }` with HTTP `400` (bad JSON/params), `401` (missing or invalid Firebase token), `413` (payload > 32 KB), or `503` (required Worker secret not configured).

### Telegram Bot Commands

Defined in [`workers/streak-worker/src/telegramBot.js`](workers/streak-worker/src/telegramBot.js):

| Command | Description |
|---|---|
| `/start` | Welcome message, language selector, persistent keyboard, and main menu |
| `/app` | Opens the ADMxTV Telegram Mini App (`/TG/`) |
| `/watch` | Opens Live TV inside Mini App (`?tab=tv`) or browser Web Player |
| `/apps` | Links to Android, Desktop, and iOS downloads |
| `/status` | Reports live server status and edge latency |
| `/streak` | Shows Daily Watch Streak and Ad-Free Pass status |
| `/lang` | Switches Bot UI between Bengali and English |
| `/help` | Displays all available commands and usage guidance |
| `/id` | Replies with your Telegram Chat ID |

---

## Project Structure

```text
IPTV/
├── app/                         # Native Android app (Kotlin, Compose, Media3) and mirrored web assets
├── public/                      # Shared Web Suite, PWA, /WEB, /TG, /APPs, /ADsWEB, /Status, assets
├── desktop/                     # Electron desktop client (Windows, macOS, Linux packaging)
├── ios/                         # SwiftUI / WKWebView iOS project
├── workers/
│   ├── homepage-worker/         # axtv.xup.workers.dev edge portal, security headers & config endpoint
│   ├── streak-worker/           # ipxtv.xup.workers.dev API, Telegram Bot, auth & Watch Streak engine
│   └── admin-worker/            # ipstv.xup.workers.dev RBAC admin portal
├── functions/                   # Firebase Cloud Functions
├── docs/
│   └── STREAK_DEPLOYMENT.md     # Multi-domain Cloudflare deployment, Zero Trust & rollback runbook
├── scripts/                     # Repository maintenance scripts
├── .github/
│   ├── scripts/                 # Version progression and author attribution helpers
│   └── workflows/               # CI, Pages, Releases, Workers, Firebase, backup & status monitors
├── .env.example                 # Environment variable and secret naming guide
├── AUTHORS.md                   # Primary author and repository origin record
├── CHANGELOG.md                 # Release notes and cross-platform package formats
├── CITATION.cff                 # Machine-readable software citation metadata (CFF 1.2.0)
├── firebase.json                # Firebase Hosting & Firestore configuration
├── firestore.rules              # Cloud Firestore security rules
├── firestore.test.js            # Firestore rules test file
└── README.md                    # Project documentation (Standard v4.0)
```

---

## Technology Stack

| Layer | Technology | Role | Requirement |
|---|---|---|---|
| Android Client | Kotlin, Jetpack Compose, Material 3, Media3 ExoPlayer | Native mobile and TV client | Required for Android builds |
| Web & Mini App | HTML, CSS, JavaScript, Telegram WebApp SDK | Browser player, PWA, and 5-tab `/TG/` Mini App | Core web surface |
| Media Playback | `hls.js`, `flv.js` | Adaptive HLS and FLV decoding in Web/Desktop/Mini App | Core web playback |
| Desktop Client | Electron (`^33.2.1`), electron-builder (`^25.1.8`) | Windows, macOS, and Linux packaging | Required for desktop builds |
| iOS Client | SwiftUI, WKWebView | Native iOS shell | Required for iOS builds |
| Edge & Bot Runtime | Cloudflare Workers (`axtv`, `ipxtv`, `ipstv`) | Static portal headers, Streak API, Bot webhook, Admin console | Required for hosted edge features |
| Auth & Database | Firebase Authentication, Cloud Firestore, Cloud Functions | Optional sign-in, sync, streaks, notifications, audit logs | Optional (needed for Auth/Sync/Streaks) |
| Offline & Client Storage | Service Worker (`sw.js`), Cache API, Telegram `CloudStorage` | Asset caching and local/Telegram favorites & recents | Built in |
| Metadata | TMDB API integration | Movie poster enrichment | Optional |
| CI/CD & Hosting | GitHub Actions, Cloudflare Workers/Pages, GitHub Pages, Firebase Hosting | Automated builds, deployments, and status checks | Maintained via `.github/workflows/` |

---

## Architecture

```mermaid
flowchart TB
    U["Viewer"]

    U --> A["Android / TV (Kotlin + Media3)"]
    U --> I["iOS (SwiftUI / WKWebView)"]
    U --> D["Desktop (Electron)"]
    U --> T["Telegram Mini App (/TG/)"]
    U --> W["Web Player (/WEB/)"]

    A --> Core["Shared Playlists & Playback Flow"]
    I --> Core
    D --> Core
    T --> Core
    W --> Core

    Core --> Media["External HLS / FLV Stream Sources"]
    Core --> Cache["Service Worker · Cache API · CloudStorage"]
    Core --> Edge["Cloudflare Workers (axtv · ipxtv · ipstv)"]

    Edge --> Auth["Optional Auth (Google · Email · Telegram)"]
    Auth --> DB["Cloud Firestore (firestore.rules)"]
    Edge --> Bot["Telegram Bot API Webhook"]
```

**Trust boundaries:**
- Clients run unprivileged and treat all stream URLs and local state as untrusted.
- `ipxtv` verifies Firebase ID tokens cryptographically before allowing Watch Streak mutations or account data deletion.
- `ipxtv` verifies Telegram `initData` / Login Widget HMACs or OIDC PKCE tokens server-side before minting Firebase custom tokens.
- `ipstv` and `/admin/*` endpoints require both a valid Firebase ID token and membership in the admin allowlist (`admins/{uid}` or bootstrap admin config).

---

## Testing

### Worker Unit Tests (Node.js built-in test runner)

Prerequisites: Node.js with `node --test` support (no external install required for these Worker tests).

```bash
node --test workers/homepage-worker/worker.test.mjs
node --test workers/streak-worker/worker.test.mjs workers/streak-worker/vault.test.mjs workers/admin-worker/worker.test.mjs
```

These tests verify:
- Portal routing, `/AB/*` redirects, `/Status/Log/*` `404` behavior, CSP headers, and CORS handling (`homepage-worker`).
- Streak calculation logic, check-in transitions, reward stacking, Bot handlers, and Worker API routing (`streak-worker`).
- Encrypted vault backup helpers (`vault.test.mjs`).
- Admin portal Worker handlers (`admin-worker`).

### Firestore Rules Tests

A Firestore rules test file exists at [`firestore.test.js`](firestore.test.js) alongside [`firestore.rules`](firestore.rules). Run it against a local Firebase Firestore emulator environment when modifying security rules.

### Testing Limitations

- End-to-end playback against third-party HLS/FLV stream URLs depends on external broadcaster availability and network conditions.
- No automated Android emulator/instrumented test results are asserted in this document.

---

## Deployment

Confirmed deployment targets managed by GitHub Actions in `.github/workflows/`:

| Workflow | Target / Responsibility |
|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Validates web/worker JS, Electron packaging, Android compilation, and iOS builds |
| [`deploy.yml`](.github/workflows/deploy.yml) | Deploys `public/` to GitHub Pages on pushes to `AB` |
| [`cloudflare-worker-deploy.yml`](.github/workflows/cloudflare-worker-deploy.yml) | Deploys `axtv`, `ipxtv`, and `ipstv` Cloudflare Workers and Cloudflare Pages mirror |
| [`firebase-deploy.yml`](.github/workflows/firebase-deploy.yml) | Deploys Firebase Hosting and `firestore.rules` |
| [`release.yml`](.github/workflows/release.yml) | Builds and attaches multi-platform binaries to GitHub Releases |
| [`status-monitor.yml`](.github/workflows/status-monitor.yml) | Updates portal and service availability data |
| [`stream-status-monitor.yml`](.github/workflows/stream-status-monitor.yml) | Updates stream status monitoring data |
| [`ai-knowledge-sync.yml`](.github/workflows/ai-knowledge-sync.yml) | Synchronizes published knowledge JSON |
| [`vault-backup.yml`](.github/workflows/vault-backup.yml) | Runs encrypted vault backup workflow |
| [`absup-attribution.yml`](.github/workflows/absup-attribution.yml) | Supports `@ABsUP` attribution automation |

### Creating a Release

1. Open [GitHub Actions](https://github.com/ADMsHUB/IPTV/actions).
2. Select **Create Multi-Platform GitHub Release**.
3. Run with `tag_name: auto` for sequential versioning (e.g., `v1.1.01` → `v1.1.02`), or push a `v*` tag.
4. Confirm generated assets and release notes appear on the [Releases page](https://github.com/ADMsHUB/IPTV/releases).

### Post-Deployment Verification and Rollback

After deploying Workers or Pages, check `https://axtv.xup.workers.dev/__edge-health` and `https://ipxtv.xup.workers.dev/health`. Full Cloudflare Zero Trust, kill-switch, and rollback instructions live in [`docs/STREAK_DEPLOYMENT.md`](docs/STREAK_DEPLOYMENT.md).

---

## Security and Privacy

- **Local vs. cloud data:** In Guest Mode, playback preferences, recents, and favorites stay in local browser/device storage (or Telegram `CloudStorage` inside `/TG/`). Only users who sign in store synced favorites, streak sessions, reward history, and notifications in Cloud Firestore.
- **Data deletion:** Signed-in users can remove their Watch Streak subcollections via `POST /delete-account-data` on `ipxtv`.
- **Android permissions declared in [`app/src/main/AndroidManifest.xml`](app/src/main/AndroidManifest.xml):**
  - `INTERNET` and `ACCESS_NETWORK_STATE` — stream loading and connectivity checks.
  - `RECORD_AUDIO` — optional voice channel search.
  - `POST_NOTIFICATIONS` — optional EPG/reminder notifications.
  - `usesCleartextTraffic="true"` — enabled to support HTTP IPTV stream sources that do not offer HTTPS.
- **Credential handling:** Private secrets (service accounts, bot tokens, webhook secrets, signing keystores) are injected via CI/platform secret stores and excluded from Git. Public Firebase Web config is served dynamically without exposing private credentials.
- **Access controls:** Firestore access is restricted by [`firestore.rules`](firestore.rules). `ipxtv` enforces Firebase ID token verification on state-changing streak routes and RBAC checks on `/admin/*`. `axtv` applies `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` headers on public routes.
- **External services involved:** Cloudflare (hosting/edge), Google Firebase (optional auth/database/hosting), Telegram (Mini App, Bot API, optional login), TMDB (optional poster metadata), and any third-party stream URLs played by the user.
- **Policy links:** [Privacy Policy](https://axtv.xup.workers.dev/PrivacyPolicy/), [Terms & Conditions](https://axtv.xup.workers.dev/TermsAndConditions/), and [DMCA Notice](https://axtv.xup.workers.dev/DMCA/).
- **Reporting vulnerabilities:** Do not post exploit details publicly. Report security issues privately via Telegram to [@ABsUPs](https://t.me/ABsUPs).

Note: No software system can guarantee zero risk; third-party stream endpoints are outside ADMxTV's operational control and handle their own network traffic and logging.

---

## Limitations

- **Third-party stream reliability:** ADMxTV does not host or broadcast commercial TV channels. Stream uptime, buffering, DRM, and geographic availability depend on each external source.
- **Unsigned iOS package:** The `.ipa` build is unsigned and requires sideloading or personal Xcode signing. macOS builds use `identity: null` (unsigned) and may require Gatekeeper approval on first launch.
- **Optional backend features require secrets:** Self-hosted deployments without `FIREBASE_WEB_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, or `TELEGRAM_BOT_TOKEN` will still run Guest Mode playback, but Auth, Cloud Sync, Watch Streaks, and Bot login will return `503` or remain disabled.
- **Browser feature differences:** Voice search (Web Speech API) and Picture-in-Picture behave differently across browsers and WebView environments.
- **HTTP stream compatibility:** Android permits cleartext traffic to play legacy HTTP streams; unencrypted HTTP streams do not provide transport confidentiality.
- **License file pending:** A standalone root `LICENSE` file is not currently included in the repository.

---

## Troubleshooting

| Problem | Possible Cause | Solution |
|---|---|---|
| Channel fails to play or spins indefinitely | External stream is offline, geo-blocked, or has CORS restrictions | Try another channel or fallback stream; verify the source URL opens directly in a media player. |
| `/web-config` returns HTTP `503` | `FIREBASE_WEB_API_KEY` is missing on `ipxtv` Worker | Set `FIREBASE_WEB_API_KEY` in Cloudflare Worker secrets or re-run Worker deploy workflow. |
| Telegram login or `/auth/telegram` fails | `FIREBASE_SERVICE_ACCOUNT` or `TELEGRAM_BOT_TOKEN` is missing, or `initData` expired | Configure required secrets on `ipxtv`, verify bot username, and reopen `/TG/` fresh from Telegram. |
| Bot webhook rejects updates | `TELEGRAM_WEBHOOK_SECRET` mismatch | Ensure the secret configured in Telegram's `setWebhook` call matches `TELEGRAM_WEBHOOK_SECRET` on `ipxtv`. |
| Watch Streak does not increment | User not signed in, app in background, or `maintenanceActive` is enabled | Sign in, keep the player in the foreground so heartbeats send, and check [`/Status/`](https://axtv.xup.workers.dev/Status/). |
| Changes in `public/` do not show in Android app | Android embeds a mirrored copy under `app/src/main/assets/web/` | Mirror updated web files into `app/src/main/assets/web/` and bump `CACHE_VERSION` in `sw.js`. |
| macOS app blocked on first open | Release build is unsigned (`identity: null`) | Right-click the app and choose **Open**, or allow it under System Settings → Privacy & Security. |

---

## FAQ

**Does ADMxTV require an account?**
No. Guest Mode works on Web, Desktop, Android, iOS, and the Telegram Mini App without logging in. Sign-in is only needed for cross-device favorite sync and Watch Streak rewards.

**Which platforms are supported?**
Android (phone, tablet, TV), Windows (`x64`), macOS (Universal), Linux (`x64`), iOS (unsigned `.ipa` and PWA), modern web browsers, and Telegram Mini App (`/TG/`).

**Why is the Mini App separate at `/TG/`?**
`/TG/` uses the Telegram WebApp SDK, Telegram `CloudStorage`, and `initData` authentication, and `axtv` adds Telegram-specific `frame-ancestors` CSP headers for embedding inside Telegram clients.

**Can I self-host the Web Player?**
Yes. You can serve `public/` on any static web host. Optional auth, streak, and bot features require deploying the Cloudflare Workers and setting your own secrets.

**How do I report a bug or request a feature?**
Open an issue on [GitHub Issues](https://github.com/ADMsHUB/IPTV/issues) or reach out via Telegram at [t.me/s/ABWEBS](https://t.me/s/ABWEBS).

**Is there an explicit open-source license file?**
Not currently. There is no `LICENSE` file in the repository root. See [License and Credits](#license-and-credits) and [`CITATION.cff`](CITATION.cff) before redistributing.

---

## Roadmap

Public milestones are also published at [`/RoadMap/`](https://axtv.xup.workers.dev/RoadMap/). No unconfirmed release dates are promised.

### Completed
- Guest Mode playback across Web, Desktop, Android, iOS, and Telegram Mini App.
- 5-tab Telegram Mini App (`/TG/`) using **@ABsUP**'s layout with live HLS playback, `CloudStorage`, and edge status probes.
- Split Cloudflare Worker architecture (`axtv`, `ipxtv`, `ipstv`) with dynamic config injection and RBAC admin console.
- UTC-verified Daily Watch Streak sessions, freeze logic, and stacked Ad-Free Passes.
- Multi-platform CI/CD release automation (`.github/workflows/release.yml`).

### In Progress
- Ongoing stream health monitoring and playback fallback improvements.
- Cross-surface documentation and status telemetry alignment.

### Planned
- Expanded release documentation and automated verification checks across client targets.
- Adding an explicit root `LICENSE` file to clarify reuse and redistribution terms.

### Under Consideration
- Signed iOS distribution options.
- Expanded EPG scheduling and reminder customization.

---

## Contributing

Bug reports, documentation fixes, and code pull requests are welcome.

1. **Report bugs or suggest features:** Open a [GitHub Issue](https://github.com/ADMsHUB/IPTV/issues) with steps to reproduce, platform/device details, and sanitized logs (remove tokens, emails, or personal IDs).
2. **Fork and clone:** Fork `ADMsHUB/IPTV` and clone your fork locally.
3. **Create a branch:** Use a descriptive branch name (for example, `fix/tg-player-retry` or `docs/readme-clarification`).
4. **Keep mirrored assets in sync:** When modifying files under `public/` (such as `TG/` or `WEB/`), mirror the matching changes to `app/src/main/assets/web/` and bump `CACHE_VERSION` in `sw.js` when appropriate.
5. **Run relevant checks:** Execute the Worker unit tests listed in [Testing](#testing) before opening a pull request.
6. **Submit a pull request:** Explain what changed, why it was needed, and how you tested it. Avoid modifying signing keystores or committing secrets.

---

## Support and Contact

- **Bug reports & feature requests:** [GitHub Issues](https://github.com/ADMsHUB/IPTV/issues)
- **Community updates & chat:** [ABs WEB (`t.me/s/ABWEBS`)](https://t.me/s/ABWEBS)
- **Maintainer / Creator on Telegram:** [@ABsUPs](https://t.me/ABsUPs)
- **Live service health:** [System Status](https://axtv.xup.workers.dev/Status/)
- **Releases & downloads:** [GitHub Releases](https://github.com/ADMsHUB/IPTV/releases)

---

## Documentation Index

All linked files exist in this repository:

| File | Purpose | Primary Audience |
|---|---|---|
| [`README.md`](README.md) | Main project overview, setup, API/bot reference, and guidance | Users, Developers & Reviewers |
| [`docs/STREAK_DEPLOYMENT.md`](docs/STREAK_DEPLOYMENT.md) | Multi-domain Cloudflare deployment, Zero Trust, kill-switch & rollback | Maintainers & Operators |
| [`CHANGELOG.md`](CHANGELOG.md) | Release highlights and package format list | Users & Release Managers |
| [`AUTHORS.md`](AUTHORS.md) | Primary author and repository origin record | Contributors & Auditors |
| [`CITATION.cff`](CITATION.cff) | Machine-readable software citation metadata (CFF 1.2.0) | Researchers & Forks |
| [`firestore.rules`](firestore.rules) | Cloud Firestore access rules | Security Reviewers & Backend Devs |
| [`firestore.test.js`](firestore.test.js) | Firestore security rules tests | Backend Developers |
| [`.env.example`](.env.example) | Environment variable and CI secret reference | Developers & DevOps |

---

## License and Credits

### License
No root `LICENSE` file is currently present in this repository. Until a formal license is added, please treat all rights as reserved except where otherwise stated by individual upstream dependencies or files, and contact the maintainer via Telegram ([@ABsUPs](https://t.me/ABsUPs)) with redistribution or licensing questions.

### Third-Party Components
ADMxTV builds on open-source projects and platform SDKs, including **hls.js**, **flv.js**, **Electron** / **electron-builder**, **Jetpack Compose**, **AndroidX Media3 (ExoPlayer)**, **Firebase SDKs**, **Cloudflare Workers**, and the **Telegram WebApp SDK**. Each third-party project remains owned by its respective authors under its own license.

### Project Attribution

<div align="center">

<a href="https://github.com/ABsUP">
  <img src="https://github.com/ABsUP.png" width="96" alt="ABsUP GitHub avatar">
</a>

**Created By : @ABsUP**

[GitHub (@ABsUP)](https://github.com/ABsUP)
&nbsp;·&nbsp;
[Telegram (@ABsUPs)](https://t.me/ABsUPs)
&nbsp;·&nbsp;
[Community (`t.me/s/ABWEBS`)](https://t.me/s/ABWEBS)

<sub>When citing, forking, or building upon this repository, please preserve attribution per <a href="CITATION.cff">CITATION.cff</a> and <a href="AUTHORS.md">AUTHORS.md</a>.</sub>

</div>
