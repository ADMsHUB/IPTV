# Daily Watch Streak & Ad-Free Reward System — Free-Tier Deployment Runbook (Cloudflare Worker + GitHub Actions)

No **Firebase Blaze Plan** is required. The entire Watch Streak verification API runs on **Cloudflare Workers Free Tier** (`https://axtv.xup.workers.dev`) using **Firestore REST API + atomic transactions** and **RS256 Firebase ID token verification**, deployed automatically by **GitHub Actions**.

## 1. Required GitHub Actions Secrets
Add these in **GitHub Repository → Settings → Secrets and variables → Actions** (never commit values to git):

- `CLOUDFLARE_API_TOKEN` — Cloudflare API token with **Edit Cloudflare Workers** permission.
- `CLOUDFLARE_ACCOUNT_ID` — Your Cloudflare Account ID (shown on the right sidebar of Cloudflare Dashboard → Workers & Pages).
- `FIREBASE_SERVICE_ACCOUNT` — Raw JSON content of your Firebase Service Account key for `gen-lang-client-0569752142`.
- `TELEGRAM_BOT_TOKEN` — Bot token from `@BotFather` for server-side admin alerts.
- `TELEGRAM_CHAT_ID` — Developer Telegram chat/channel ID receiving alerts.
- `FIREBASE_WEB_API_KEY` — Firebase Web API key (for Hosting runtime injection).

## 2. Automatic Deployment via GitHub Actions (Recommended)
1. Push your latest code (or open **GitHub → Actions → `ADMxTV // Cloudflare Worker Streak API Deploy` → Run workflow**).
2. The workflow automatically:
   - Syntax-checks and runs `node --test workers/streak-worker/worker.test.mjs`
   - Deploys `workers/streak-worker` to `https://axtv.xup.workers.dev`
   - Syncs `FIREBASE_SERVICE_ACCOUNT`, `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID` securely as encrypted Cloudflare Worker secrets (via stdin)
   - Verifies `https://axtv.xup.workers.dev/health`
3. Keep running `ADMxTV // ABxAG Firebase & Rules Deploy` for **free-tier Spark** Firestore Security Rules & Hosting deploys.

## 3. Manual CLI Deployment (Alternative)
```bash
cd workers/streak-worker
npx wrangler@3 deploy
npx wrangler@3 secret put FIREBASE_SERVICE_ACCOUNT
npx wrangler@3 secret put TELEGRAM_BOT_TOKEN
npx wrangler@3 secret put TELEGRAM_CHAT_ID
```

## 4. Bootstrap Additional Admins (Optional)
The verified email `hotgirlbybbc@gmail.com` (`email_verified == true`) is bootstrapped as owner admin. To authorize additional developer UIDs, create `/admins/{uid}` in Firestore Console with:
```json
{ "userId": "<uid>", "email": "<email>", "role": "admin", "createdAt": "<server timestamp>" }
```

## 5. Emergency Kill-Switch & Rollback
1. **Instant Pause (Zero Data Loss):** Open `/AB` → Rules & Milestones → toggle **Enable Watch Streak System** OFF.
2. **Rules Rollback:** Re-deploy previous `firestore.rules` release from Firebase Console → Firestore → Rules → History.
3. **Worker Rollback:** Cloudflare Dashboard → Workers & Pages → `axtv` → Deployments → Rollback.
