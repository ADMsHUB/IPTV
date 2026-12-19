# Daily Watch Streak & Ad-Free Reward System — Deployment & Rollback Runbook

## 1. Required GitHub Actions Secrets
Add these in **GitHub Repository → Settings → Secrets and variables → Actions** (never commit secret values to git):

- `FIREBASE_SERVICE_ACCOUNT` — Service account JSON with Firebase Hosting, Firestore Rules, and Cloud Functions deploy permissions.
- `FIREBASE_WEB_API_KEY` — Firebase Web API key (for Hosting runtime injection).
- `TELEGRAM_BOT_TOKEN` — Bot token from `@BotFather` for server-side admin alerts.
- `TELEGRAM_CHAT_ID` — Developer Telegram chat/channel ID receiving alerts.

> **Important (Firebase Plan):** Firebase Cloud Functions v2 requires the **Blaze (pay-as-you-go)** billing plan on project `gen-lang-client-0569752142`. Until Blaze is enabled and `functions:streakApi` is deployed, `/AB` continues to work with direct verified-admin Firestore reads/config saves.

## 2. Automatic Deployment via GitHub Actions (Recommended)
1. Push your latest code (or open **GitHub → Actions → `ADMxTV // ABxAG Firebase & Rules Deploy` → Run workflow**).
2. The workflow automatically:
   - Validates `firebase.json`, `firebase-blueprint.json`, and runs `node --test functions/streakLogic.test.js`
   - Deploys `firestore:rules` and `hosting`
   - Generates a temporary gitignored `functions/.env` from `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`, deploys `functions:streakApi`, and immediately deletes `functions/.env`

## 3. Manual CLI Deployment (Alternative)
```bash
cd functions
npm install
npm test
cat <<'EOF' > .env
TELEGRAM_BOT_TOKEN="YOUR_BOT_TOKEN"
TELEGRAM_CHAT_ID="YOUR_CHAT_ID"
EOF
firebase deploy --project gen-lang-client-0569752142 --only functions:streakApi
rm -f .env
```

Default deployed endpoint URL:
`https://asia-southeast1-gen-lang-client-0569752142.cloudfunctions.net/streakApi`

## 4. Bootstrap Additional Admins (Optional)
The verified email `hotgirlbybbc@gmail.com` (`email_verified == true`) is bootstrapped as owner admin. To authorize additional developer UIDs, create `/admins/{uid}` in Firestore Console with:
```json
{ "userId": "<uid>", "email": "<email>", "role": "admin", "createdAt": "<server timestamp>" }
```

## 5. Emergency Kill-Switch & Rollback
1. **Instant Pause (Zero Data Loss):** Open `/AB` → Rules & Milestones → toggle **Enable Watch Streak System** OFF.
2. **Rules Rollback:** Re-deploy previous `firestore.rules` release from Firebase Console → Firestore → Rules → History.
3. **Functions Rollback:** Re-deploy the previous git tag with `firebase deploy --only functions:streakApi`.
