<div align="center">

[<img src="public/assets/admxtv-logo.webp" alt="ADMxTV Official Logo" width="340" />](https://admshub.github.io/IPTV/)

# ADMxTV

**Ad-Free • Bufferless • Multi-Platform Live TV, Sports, News & Movies**

[![Release](https://img.shields.io/github/v/release/ADMsHUB/IPTV?style=for-the-badge&color=ff0000&label=Latest%20Release)](https://github.com/ADMsHUB/IPTV/releases)
[![Multi-Platform CI](https://img.shields.io/github/actions/workflow/status/ADMsHUB/IPTV/ci.yml?style=for-the-badge&label=CI%20Build)](https://github.com/ADMsHUB/IPTV/actions/workflows/ci.yml)
[![GitHub Pages](https://img.shields.io/github/actions/workflow/status/ADMsHUB/IPTV/deploy.yml?style=for-the-badge&label=Web%20Deploy)](https://admshub.github.io/IPTV/)

[**Official Home**](https://admshub.github.io/IPTV/) • [**WEB Player**](https://admshub.github.io/IPTV/WEB) • [**APPs Hub**](https://admshub.github.io/IPTV/APPs) • [**RoadMap**](https://admshub.github.io/IPTV/RoadMap) • [**Status**](https://admshub.github.io/IPTV/Status) • [**💻𝗔𝗕𝘀⚡𝗪𝗘𝗕🛡️ (Telegram)**](https://t.me/s/ABWEBS)

</div>

---

## Portal Routes (Official Website & Firebase Hosting)

| Route | Official Website (`admshub.github.io/IPTV`) | Firebase Hosting | Purpose |
| :--- | :--- | :--- | :--- |
| **Home** | [`/`](https://admshub.github.io/IPTV/) | [`livefyiptv.web.app/`](https://livefyiptv.web.app/) | Overview, live KPIs & ecosystem links |
| **WEB Player** | [`/WEB`](https://admshub.github.io/IPTV/WEB) | [`livefyiptv.web.app/WEB`](https://livefyiptv.web.app/WEB) | Full browser IPTV streaming app |
| **APPs** | [`/APPs`](https://admshub.github.io/IPTV/APPs) | [`livefyiptv.web.app/APPs`](https://livefyiptv.web.app/APPs) | All device installers + total & per-device download counters |
| **RoadMap** | [`/RoadMap`](https://admshub.github.io/IPTV/RoadMap) | [`livefyiptv.web.app/RoadMap`](https://livefyiptv.web.app/RoadMap) | Interactive version milestones |
| **Status** | [`/Status`](https://admshub.github.io/IPTV/Status) | [`livefyiptv.web.app/Status`](https://livefyiptv.web.app/Status) | Uptime, downtime history, live probes, total & guest users |
| **Privacy Policy** | [`/PrivacyPolicy`](https://admshub.github.io/IPTV/PrivacyPolicy) | [`livefyiptv.web.app/PrivacyPolicy`](https://livefyiptv.web.app/PrivacyPolicy) | Bilingual privacy & Cloud Sync policy |
| **Terms & Conditions** | [`/TermsAndConditions`](https://admshub.github.io/IPTV/TermsAndConditions) | [`livefyiptv.web.app/TermsAndConditions`](https://livefyiptv.web.app/TermsAndConditions) | Bilingual usage terms & disclaimers |
| **DMCA** | [`/DMCA`](https://admshub.github.io/IPTV/DMCA) | [`livefyiptv.web.app/DMCA`](https://livefyiptv.web.app/DMCA) | Copyright notice & takedown procedure |

---

## Overview

**ADMxTV** is a fast, completely ad-free streaming suite built for **Android, iPhone/iPad (iOS), Windows, macOS, Linux, and Web browsers**. Launch directly in **Guest Mode** with zero sign-in friction, or optionally connect Google Sign-In to sync your favorite channels across every device.

---

## Supported Platforms & Downloads

| Platform | Format / Package | Installation Notes |
| :--- | :--- | :--- |
| **Android** | `.apk`, `.aab`, `.xapk` | Native Jetpack Compose + Media3 ExoPlayer app (Phone, Tablet & TV) |
| **Windows PC** | `-setup.exe`, `-portable.exe` | Installer or zero-install portable desktop app |
| **macOS** | `-macos-universal.dmg`, `.zip` | Universal binary for Apple Silicon (`arm64`) & Intel (`x64`) |
| **Linux** | `.AppImage`, `.deb` | Portable AppImage or Debian/Ubuntu `.deb` package |
| **iPhone / iPad** | `-ios-unsigned.ipa` / **PWA** | Sideload via AltStore/Sideloadly, or use Safari **Share → Add to Home Screen** |
| **Web Suite** | `-web.zip` / GitHub Pages | Self-hostable static bundle or instant browser streaming |

> Grab the latest builds from the [**Releases Page**](https://github.com/ADMsHUB/IPTV/releases).

---

## Key Features

- **Guest Mode (Zero-Login Launch):** Start watching immediately on Android, Desktop, iOS, and Web without creating an account.
- **Cross-Device Cloud Favorites Sync:** Optional Google Sign-In backed by **Cloud Firestore** syncs favorites across devices and preserves them even if browser/app cache is cleared.
- **Buffer-Optimized Playback:** Adaptive HLS (`hls.js` / Media3 ExoPlayer), FLV (`flv.js`), automatic proxy fallback for restricted streams, quality/audio/subtitle controls, and Picture-in-Picture (PiP).
- **Offline Resilience (Service Worker + Cache API):** Pre-caches core assets, caches M3U playlists & manifests with network-first fallback, and preserves the last-used channel stream metadata for seamless offline recovery.
- **Hands-Free Voice Channel Search:** Built-in Web Speech API microphone search inside the channel search bar (`#channelSearch`).
- **Smart Extras:** Custom M3U playlist & single-stream URL support, TMDB movie poster enrichment, Continue Watching history, Sleep Timer, and Parental PIN Lock.
- **Dual Experience on Android:** Switch anytime between the **Native Cinema Player** (with AI channel search & live frame analysis) and the embedded **Web Suite**.

---

## Desktop & TV Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` | Play / Pause |
| `F` | Toggle Fullscreen |
| `M` | Mute / Unmute |
| `P` | Toggle Picture-in-Picture (PiP) |
| `S` | Open Settings modal |
| `Arrow Up` / `Arrow Down` / `ChannelUp` / `ChannelDown` | Previous / Next channel |
| `Arrow Left` / `Arrow Right` | Seek ±10s (Movies) or Switch channel (Live TV) |
| `Escape` | Close open modals or fullscreen drawer |

---

## Project Architecture

```text
IPTV/
├── app/                     # Native Android app (Kotlin, Jetpack Compose, Media3, Firebase)
├── public/                  # Responsive Web Suite, PWA manifest & Service Worker (sw.js)
├── desktop/                 # Electron desktop app (Windows, macOS, Linux via electron-builder)
├── ios/                     # Native SwiftUI + WKWebView iOS project (XcodeGen)
├── .github/
│   ├── scripts/             # Automated version progression helper (v1.1.01 .. v1.1.09 -> v1.2.0)
│   └── workflows/
│       ├── ci.yml           # Automated build verification on push & PR
│       ├── absup-attribution.yml # Automatic @ABsUP primary contributor attribution
│       ├── deploy.yml       # Automated GitHub Pages web deployment
│       └── release.yml      # Automated multi-platform GitHub Releases (incl. .apk, .aab, .xapk)
├── CHANGELOG.md             # Release highlights & asset summary
└── firestore.rules          # Zero-trust Firestore security rules for cloud favorites sync
```

---

## Automated CI/CD & Release Workflow

1. **Continuous Integration (`.github/workflows/ci.yml`):** Validates Web/Service Worker JS, Electron packaging, Android APK compilation, and iOS Xcode builds on every pull request to `AB` (default branch) / `main` / `master` or manual dispatch.
2. **GitHub Pages (`.github/workflows/deploy.yml`):** Automatically deploys `public/` to GitHub Pages on push to `AB`.
3. **Multi-Platform Releases (`.github/workflows/release.yml`):**
   - Run **Actions → Create Multi-Platform GitHub Release → Run workflow** (keep `tag_name: auto` for sequential versioning: `v1.1.01` → `v1.1.02` ... `v1.1.09` → `v1.2.0`), or push any `v*` tag.
   - Automatically builds and attaches installers for **Windows, macOS, Linux, Android (`.apk`, `.aab`, `.xapk`), iOS, and Web** to the GitHub Release.
   - *(Optional)* Add `GOOGLE_SERVICES_JSON` (or `GOOGLE_SERVICES_JSON_BASE64`) and `KEYSTORE_BASE64` / `STORE_PASSWORD` / `KEY_PASSWORD` in repository secrets to enable signed release APKs/AABs/XAPKs with Firebase Cloud Sync in CI builds.
   - *(Optional)* Add `ABSUP_RELEASE_TOKEN` (a GitHub token from `@ABsUP` with `Contents: Read & Write` / `repo` permission) in repository secrets so GitHub Releases display **`@ABsUP released this`** instead of `@github-actions released this` (falls back automatically to `github.token` if unset).

---

## Local Development

- **Android:** Open the project in Android Studio or run `gradle :app:assembleDebug` (uses `AppCheck` & `Firebase` when `app/google-services.json` is present; falls back cleanly to Guest Mode otherwise).
- **Web Suite:** Serve `public/` over HTTP/HTTPS (e.g., `npx serve public`).
- **Desktop (Windows / macOS / Linux):**
  ```bash
  cd desktop
  npm install
  npm start
  ```

---

## Contributors & Primary Author Attribution

- **Primary Author & Core Contributor:** [@ABsUP](https://github.com/ABsUP)
- **Automated Attribution:** Scheduled status updates (`.github/workflows/status-monitor.yml`) and push attribution (`.github/workflows/absup-attribution.yml`) author commits as `ABsUP` using `@ABsUP`'s GitHub noreply identity so `@ABsUP` is credited across GitHub Contributors.
- **Local Push Setup:** Run `bash .github/scripts/setup-author-absup.sh` once in your clone to configure local `git config user.name` / `user.email` and `.githooks`.

---

## Contact & Community

- **Maintainer & Primary Author:** [@ABsUP](https://github.com/ABsUP) (`ADMsHUB@ABsUP.dev`)
- **Telegram Channel:** [💻𝗔𝗕𝘀⚡𝗪𝗘𝗕🛡️](https://t.me/s/ABWEBS)
- **Releases & Issue Tracker:** [github.com/ADMsHUB/IPTV](https://github.com/ADMsHUB/IPTV)


<p align="center">
  <a href="https://Bio.ABsUP.Dev" target="_blank">
    <img alt="Moe Counter!" src="https://count.getloli.com/@ABsUP?theme=rule34&padding=7&offset=0&align=top&scale=1&pixelated=1&darkmode=auto">
  </a>
</p>
