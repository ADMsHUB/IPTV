# Daily Watch Streak & Ad-Free Reward System — Deployment & Rollback Runbook

## 1. Required GitHub Actions / Firebase Secrets
Set these strictly in **GitHub Repository → Settings → Secrets and variables → Actions** and/or **Firebase Functions Secrets** (never commit values to git):

- `FIREBASE_SERVICE_ACCOUNT` — Service account JSON with Firestore Rules, Hosting, and Cloud Functions deploy permissions.
- `FIREBASE_WEB_API_KEY` — Firebase Web API key (for Hosting runtime injection).
- `TELEGRAM_BOT_TOKEN` — Bot token from `@BotFather` for server-side admin alerts.
- `TELEGRAM_CHAT_ID` — Developer Telegram chat/channel ID receiving alerts.

## 2. Deploy Cloud Functions
```bash
cd functions
npm install
npm test
firebase functions:secrets:set TELEGRAM_BOT_TOKEN
firebase functions:secrets:set TELEGRAM_CHAT_ID
firebase deploy --project gen-lang-client-0569752142 --only functions:streakApi
```

After deploying, note the HTTPS function URL printed by Firebase CLI (typically `https://asia-southeast1-gen-lang-client-0569752142.cloudfunctions.net/streakApi`). Clients automatically target this URL and can also override it via runtime config `streakApiUrl`.

## 3. Deploy Firestore Security Rules & Hosting
```bash
firebase deploy --project gen-lang-client-0569752142 --only firestore:rules,hosting
```
Note: Admin Dashboard is hosted at `/AB` (`https://admshub.github.io/IPTV/AB` on GitHub Pages and `https://livefyiptv.web.app/AB` on Firebase Hosting).

## 4. Bootstrap Additional Admins (Optional)
The verified email `hotgirlbybbc@gmail.com` (`email_verified == true`) is bootstrapped as owner admin. To authorize additional developer UIDs, create `/admins/{uid}` in Firestore Console with:
```json
{ "userId": "<uid>", "email": "<email>", "role": "admin", "createdAt": "<server timestamp>" }
```

## 5. Emergency Kill-Switch & Rollback
1. **Instant Pause (Zero Data Loss):** Open `/AB` → Rules & Milestones → toggle **Enable Watch Streak System** OFF. This immediately blocks new check-ins and rewards while leaving all existing accounts, Favorites, `/WEB/`, and ADsWEB intact.
2. **Rules Rollback:** Re-deploy previous `firestore.rules` release from Firebase Console → Firestore → Rules → History.
3. **Functions Rollback:** Re-deploy the previous git tag with `firebase deploy --only functions:streakApi`.
