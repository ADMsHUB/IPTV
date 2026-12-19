# ADMxTV Multi-Domain Cloudflare Deployment Runbook (Free Tier — No Blaze Plan)

| Role | Domain | Technology |
| --- | --- | --- |
| **Homepage / Web Portal** | `https://axtv.xup.workers.dev` | Cloudflare Worker + Static Assets + Edge Middleware |
| **Homepage Mirror (Pages)** | `https://axtv.pages.dev` | Cloudflare Pages (`_redirects` & `_headers`) |
| **Serverless Backend API** | `https://ipxtv.xup.workers.dev` | Cloudflare Worker + Firestore REST + RS256 Auth + Telegram |
| **Dedicated Admin Portal** | `https://ipstv.xup.workers.dev` | Cloudflare Worker (`noindex`, anti-framing, Zero Trust ready) |

All legacy `/AB` URLs (`axtv.xup.workers.dev/AB`, `axtv.pages.dev/AB`, GitHub Pages `/IPTV/AB`, Firebase Hosting `/AB`) automatically redirect to `https://ipstv.xup.workers.dev/`.

## 1. Required GitHub Actions Secrets
Add in **GitHub Repository → Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN` — Token with **Workers Scripts Edit** and **Cloudflare Pages Edit** permissions.
- `CLOUDFLARE_ACCOUNT_ID` — Cloudflare Account ID owning `xup.workers.dev` and `axtv.pages.dev`.
- `FIREBASE_SERVICE_ACCOUNT` — Full raw JSON key for `gen-lang-client-0569752142`.
- `FIREBASE_WEB_API_KEY` — Firebase Web API key (for GitHub Actions staging, Worker env injection, and `ipxtv /web-config`).
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` — For server-side admin alerts via `ipxtv`.

## 2. One-Time Firebase Authorized Domains Step
Add all three Cloudflare domains in **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works seamlessly:
- `axtv.xup.workers.dev`
- `axtv.pages.dev`
- `ipstv.xup.workers.dev`

## 3. Optional Cloudflare Access Zero Trust (Later)
When you enable Cloudflare Access on `ipstv.xup.workers.dev`, set these two variables on the `ipstv` Worker in Cloudflare Dashboard → Settings → Variables:
- `ACCESS_TEAM_DOMAIN` (e.g. `yourteam.cloudflareaccess.com`)
- `ACCESS_AUD` (your Access application AUD tag)

Once set, `ipstv` automatically verifies `Cf-Access-Jwt-Assertion` before serving the Admin Portal.

## 4. 3-Way Firebase Web Config Fallback Chain
Every frontend checks in order:
1. Local/runtime `/firebase-config.json` (GitHub Actions staged OR Worker `FIREBASE_WEB_API_KEY` env OR manual dashboard file)
2. `https://ipxtv.xup.workers.dev/web-config` (public Web SDK fields only)
3. Legacy cross-origin fallback (`https://admshub.github.io/IPTV/firebase-config.json`)

## 5. Emergency Kill-Switch & Rollback
1. **Pause Streak Rewards:** Open `https://ipstv.xup.workers.dev` → Rules & Milestones → toggle **Enable Watch Streak System** OFF.
2. **Rollback Any Worker:** Cloudflare Dashboard → Workers & Pages → select `axtv`, `ipxtv`, or `ipstv` → Deployments → Rollback.
