# ADMxTV Referral & Growth System
## Product Requirements Document (PRD)

**Version:** 1.0  
**Product:** ADMxTV  
**Module:** Rewards → Refer & Earn  
**Target Platforms:** WEB, Telegram Mini App, Android, Desktop  
**Design Theme:** Hybrid — Modern Telegram + Premium Sci-Fi  
**Priority:** High  
**Document Type:** Developer Implementation Specification

---

# 1. Product Vision

Build a complete referral and viral growth ecosystem inside the existing ADMxTV Rewards system.

The system will encourage existing users to invite friends, reward successful referrals, motivate invited users to become active users, and encourage long-term engagement.

### Core Objectives

1. Increase new user registrations.
2. Increase verified accounts.
3. Increase daily and weekly active users.
4. Improve user retention.
5. Encourage organic sharing.
6. Build a competitive referral community.
7. Reward genuine user acquisition instead of fake registrations.

### Core Growth Loop

`Existing User → Invite → New Registration → Verification → Activation → Rewards → More Invitations`

# 2. Existing App Integration

## 2.1 Navigation Compatibility

Preserve the existing five-tab navigation:

| Navigation | Responsibility |
|---|---|
| Home | Main dashboard |
| Live TV | Streaming |
| Saved | Favorites and history |
| Rewards | Daily rewards and referrals |
| Profile | Account and settings |

Referral System must exist inside Rewards.

## 2.2 Rewards Tab Structure

The Rewards tab should contain these internal sections:

1. Daily Watch Streak
2. Daily Rewards
3. Refer & Earn
4. Referral Leaderboard
5. My Rewards
6. Reward History

Use an internal segmented navigation or compact section cards. Do not modify the existing global navigation.

## 2.3 Existing Features to Preserve

- Daily Watch Streak.
- Five-minute active watch session.
- Strict UTC-based streak verification.
- Weekly streak freeze.
- Streak milestones.
- Ad-Free Pass rewards.
- Auto-Grant and Manual Claim.
- Existing ADsWEB synchronization.
- Existing Firebase authentication.
- Existing account and cloud-sync functionality.

Referral rewards must not interfere with the existing watch-streak reward calculations.

# 3. Referral Dashboard

Create a premium dashboard with the following components.

## 3.1 Hero Section

**Title:** INVITE FRIENDS. EARN REWARDS.

Description:

"Bring your friends to ADMxTV and earn exclusive rewards for every successful referral."

Include:
- Premium gradient background.
- Animated referral illustration.
- Personal referral code.
- Copy referral link.
- Share invitation button.
- Referral campaign indicator.

## 3.2 Statistics

Display:

| Metric | Description |
|---|---|
| Total Invites | Total invitations attributed to the user |
| Registered | Invited users who registered |
| Verified | Users who completed verification |
| Active Referrals | Users who met activation requirements |
| Total Earned | Lifetime referral rewards |
| Available Rewards | Unspent reward balance |

Statistics must come from the backend, not hardcoded UI values.

## 3.3 Referral Link

Every account receives a permanent referral code.

Example:

`AB12XY`

Example referral URL:

`https://axtv.xup.workers.dev/WEB/?ref=AB12XY`

Requirements:

- Automatically generate a unique referral code.
- Allow copying the referral link.
- Allow sharing through supported native share APIs.
- Provide Telegram sharing.
- Support desktop clipboard.
- Preserve referral attribution during authentication redirects.
- Prevent referral code modification through client-side requests.
- Provide a fallback if native sharing is unavailable.

The referral code must remain associated with its original inviter.

# 4. Referral Registration Workflow

## 4.1 User Journey

1. User A copies their referral link.
2. User A shares it with User B.
3. User B opens the referral link.
4. ADMxTV captures the referral attribution.
5. User B registers or signs in.
6. Firebase Authentication verifies User B's identity.
7. Backend validates the referral.
8. Referral relationship is permanently recorded.
9. User B completes the required activation activities.
10. Eligible rewards are issued to User A and, where configured, User B.

## 4.2 Referral Attribution

Support:

- Direct WEB referral links.
- Telegram Mini App deep links.
- Android app links.
- Desktop application links.
- Cross-platform authentication redirects.

Attribution rules:

- Store a pending referral code before registration.
- Preserve it across page reloads and authentication redirects.
- Bind the attribution to the new Firebase UID after registration.
- Use a configurable attribution expiration window.
- Never overwrite an already-established referral relationship.
- First valid referral wins by default.
- Reject self-referrals.

If the invited user already has an account, signing in must not create another referral.

## 4.3 Account Identity

Use the permanent Firebase UID as the unique account identifier.

Email, Google and Telegram identities must resolve to the same canonical UID when linked to the same account.

Do not use email addresses or usernames as the primary referral identity.

# 5. Referral Reward Engine

## 5.1 Reward Events

Create configurable reward events.

| Event | Eligibility |
|---|---|
| Registration | New account successfully created |
| Verification | Required email verification completed |
| First Login | First successful authenticated session |
| Active Day 3 | Three qualifying UTC activity days |
| Active Day 7 | Seven qualifying UTC activity days |
| First Watch Session | Verified active watch session |
| Referral Milestone | Inviter reaches a configured threshold |

Important: Registration, verification and first login must be separate events. The system must not pay multiple times for the same underlying event.

## 5.2 Example Reward Configuration

The following are proposed starting values, not fixed business rules.

| Achievement | Suggested Reward |
|---|---:|
| Successful Registration | 50 Points |
| Email Verification | 50 Points |
| First Active Session | 50 Points |
| Three Active Days | 100 Points |
| Seven Active Days | 200 Points |
| Verified Watch Milestone | 100 Points |

All values must be configurable from the Admin Console.

## 5.3 Two-Sided Rewards

Implement a configurable two-sided referral model.

**Inviter:**
- Receives referral rewards.
- Unlocks milestones.
- Gains leaderboard progress.

**Invited User:**
- Receives a welcome bonus.
- Can unlock onboarding rewards.
- Can participate in the regular Rewards system.

This creates an incentive for both users to participate.

## 5.4 Reward Types

Support multiple reward types:

1. ADMxTV Points.
2. Ad-Free Pass.
3. Premium Access (only if enabled).
4. Special Campaign Rewards.
5. Achievement Badges.

Keep reward types separate.

Points must not automatically become cash or withdrawable currency. Any redemption system must be explicitly configured and documented.

# 6. Referral Milestones

Create a milestone-based reward progression.

| Successful Referrals | Achievement |
|---:|---|
| 1 | First Invite |
| 3 | Starter |
| 5 | Rising Star |
| 10 | Influencer |
| 25 | Ambassador |
| 50 | Elite Ambassador |
| 100 | Growth Legend |
| 250 | ADMxTV Champion |

Each milestone should include:

- Achievement name.
- Icon or custom illustration.
- Progress bar.
- Remaining referrals.
- Reward description.
- Claim status.
- Unlock animation.

Milestone rewards must be configurable.

Do not award a milestone twice.

# 7. Referral Tracking

Provide a dedicated referral tracking interface.

## Referral Statuses

| Status | Meaning |
|---|---|
| Invited | Referral link opened or invitation tracked |
| Registered | New account created |
| Verification Pending | Verification incomplete |
| Verified | Account verified |
| Activation Pending | Activity requirements incomplete |
| Qualified | Referral eligibility achieved |
| Rewarded | Reward successfully credited |
| Rejected | Referral failed validation |

## Referral List UI

Each entry should display:

- Masked username or display name.
- Registration date.
- Referral status.
- Qualification progress.
- Reward earned.
- Last qualifying activity, where appropriate.

Never expose another user's email address, Firebase UID, private account details or security information.

# 8. Referral Leaderboard

Create a competitive leaderboard.

## Leaderboard Categories

- Daily.
- Weekly.
- Monthly.
- All Time.

## Ranking Metrics

Default ranking should use successful qualified referrals.

Secondary metrics can include:

- Total referral points.
- Referral activation rate.
- Campaign achievements.

## Leaderboard UI

Display:

- Top 3 podium.
- User rank.
- Avatar.
- Username.
- Qualified referrals.
- Earned points.
- Rank movement.

The current user's position must remain visible even when outside the top ranking.

Privacy settings should allow users to opt out of public display while retaining eligible rewards.

# 9. Referral Sharing System

Build a professional sharing interface.

## Sharing Channels

- Copy Link.
- Telegram.
- WhatsApp.
- Facebook.
- Messenger.
- Native Share.
- QR Code.

## Invitation Message

Provide a configurable default invitation:

"🚀 Join ADMxTV!

Enjoy Live TV, entertainment and more.

Use my invitation link to join ADMxTV:

[REFERRAL_LINK]

Let's grow the ADMxTV community together! 🎁"

Support localized Bengali and English templates.

## QR Code

Generate a QR code containing the user's referral URL.

Include:
- Download QR.
- Share QR.
- Copy Link.
- Regenerate QR presentation without changing the permanent referral code.

# 10. Growth Campaign System

Create a campaign engine for special referral events.

Examples:

- Double Referral Rewards.
- Weekend Growth Campaign.
- New User Welcome Campaign.
- Holiday Referral Event.
- Limited-Time Milestone Bonus.
- Monthly Referral Challenge.

Each campaign should support:

- Campaign name.
- Start and end time in UTC.
- Eligibility requirements.
- Reward multiplier.
- Maximum reward limit.
- Eligible platforms.
- User eligibility.
- Campaign status.

Campaign rewards must be processed through the same secure reward ledger.

# 11. Anti-Fraud & Security

This is a mandatory component.

## 11.1 Fraud Prevention

Detect and prevent:

- Self-referrals.
- Duplicate accounts.
- Repeated reward claims.
- Referral loops.
- Automated registrations.
- Suspicious account creation patterns.
- Reused device or session signals.
- Invalid or manipulated referral codes.
- Artificial watch-time activity.
- Repeated campaign abuse.

Device signals must be treated as risk indicators, not conclusive proof of fraud.

Avoid invasive device fingerprinting.

## 11.2 Reward Protection

- All reward calculations must happen server-side.
- Clients cannot directly modify balances.
- Use idempotency keys for reward events.
- Enforce one-time reward issuance.
- Validate account ownership.
- Verify Firebase ID tokens.
- Apply rate limits.
- Maintain immutable reward transaction records.
- Require admin authorization for manual adjustments.

## 11.3 Suspicious Referral Handling

Use these internal statuses:

- Pending Review.
- Temporarily Held.
- Approved.
- Rejected.
- Reversed.

Never automatically confiscate legitimate rewards based solely on one weak risk signal.

# 12. Backend Architecture

## 12.1 Recommended Infrastructure

| Component | Responsibility |
|---|---|
| Firebase Authentication | Identity verification |
| Cloud Firestore | Referral records and rewards |
| Cloudflare Workers | Referral API and business logic |
| Existing ADMxTV WEB | User interface |
| Existing /TG/ | Telegram integration |
| Existing /AB/ Admin | Administrative management |

Recommended API host:

`https://ipxtv.xup.workers.dev`

The API implementation must reuse the existing authentication and backend conventions wherever available.

## 12.2 Authentication

Every protected request must include a valid Firebase ID token.

Example:

`Authorization: Bearer FIREBASE_ID_TOKEN`

Backend must verify the token and derive the UID from the verified identity.

Never trust a client-supplied UID.

## 12.3 API Endpoints

Proposed additive API contract:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/referrals/me` | Current user's referral dashboard |
| GET | `/api/v1/referrals/code` | Get referral code |
| POST | `/api/v1/referrals/resolve` | Validate referral code |
| POST | `/api/v1/referrals/attribute` | Register pending attribution |
| GET | `/api/v1/referrals/list` | List invited users |
| GET | `/api/v1/referrals/stats` | Referral statistics |
| GET | `/api/v1/referrals/leaderboard` | Leaderboard |
| GET | `/api/v1/rewards/balance` | Reward balance |
| GET | `/api/v1/rewards/history` | Transaction history |
| POST | `/api/v1/rewards/claim` | Claim eligible rewards |
| GET | `/api/v1/referrals/milestones` | Milestone progress |
| GET | `/api/v1/referrals/campaigns` | Active campaigns |

These are proposed routes, not claims about existing deployed endpoints.

Before implementation, inspect the current API router and avoid replacing, renaming or changing any existing route.

## 12.4 Example API Response

`GET /api/v1/referrals/me`

```json
{
  "success": true,
  "data": {
    "referralCode": "AB12XY",
    "referralLink": "https://axtv.xup.workers.dev/WEB/?ref=AB12XY",
    "stats": {
      "invited": 128,
      "registered": 100,
      "verified": 92,
      "qualified": 86
    },
    "rewards": {
      "lifetimePoints": 2450,
      "availablePoints": 850,
      "pendingPoints": 150
    }
  }
}
```

All values above are illustrative.

# 13. Firestore Data Structure

Recommended collections:

```text
users/{uid}
    referralCode
    referredBy
    referralCreatedAt

referral_codes/{code}
    ownerUid
    createdAt
    status

referrals/{referralId}
    inviterUid
    inviteeUid
    referralCode
    platform
    status
    createdAt
    qualifiedAt
    rewardedAt

referral_events/{eventId}
    referralId
    eventType
    source
    verified
    createdAt
    idempotencyKey

reward_wallets/{uid}
    availablePoints
    pendingPoints
    lifetimeEarned
    updatedAt

reward_transactions/{transactionId}
    uid
    type
    source
    amount
    status
    referralId
    createdAt

referral_campaigns/{campaignId}
    name
    startAt
    endAt
    rules
    rewards
    status

referral_milestones/{uid_campaignId}
    progress
    unlocked
    claimed
    updatedAt

referral_risk_events/{eventId}
    uid
    referralId
    riskType
    status
    createdAt
```

Use appropriate composite indexes for referral lists, leaderboard queries and transaction history.

Never store secrets, raw authentication tokens or sensitive device data in referral documents.

# 14. Transaction & Reward Processing

Reward processing must be atomic and idempotent.

Example workflow:

1. Receive a verified activity event.
2. Validate the Firebase identity.
3. Find the referral relationship.
4. Check event eligibility.
5. Check whether the event was already rewarded.
6. Validate fraud controls.
7. Calculate the reward.
8. Create a unique transaction.
9. Update the wallet.
10. Update referral progress.
11. Record the audit event.
12. Return the resulting status.

Use Firestore transactions or an equivalent server-side atomic processing mechanism.

Do not rely on browser timers or client-generated watch-time claims.

# 15. Admin Control Center

Integrate referral management into the existing ADMxTV administrative environment.

Admin interface should provide:

### Overview
- Total referral invitations.
- Total registrations.
- Qualified referrals.
- Conversion rate.
- Total rewards issued.
- Pending rewards.
- Fraud alerts.

### Configuration
- Enable/disable referral system.
- Referral reward values.
- Two-sided reward settings.
- Milestone configuration.
- Campaign creation.
- Eligibility requirements.
- Referral limits.
- Attribution expiration.
- Leaderboard visibility.

### Moderation
- Review suspicious referrals.
- Approve or reject pending rewards.
- Hold suspicious transactions.
- Reverse incorrect reward transactions with audit records.
- Search by referral code or UID.

### Permissions

- Super Admin: Full access.
- Admin: Configurable management permissions.
- Moderator: Referral review permissions.
- Developer: Technical diagnostics.
- User: Own referral information only.

All privileged actions must be authorized server-side and logged.

# 16. UI/UX Design Requirements

## Theme: Hybrid

Combine:

- Modern Telegram Mini App interface.
- Premium futuristic dashboard.
- Glassmorphism cards.
- Blue/violet gradient accents.
- Subtle neon highlights.
- Clean typography.
- Responsive mobile-first layout.

### Desktop

- Spacious referral dashboard.
- Two-column statistics.
- Detailed referral table.
- Leaderboard panel.
- Campaign cards.

### Mobile

- Compact hero section.
- Large copy/share controls.
- Horizontal statistic cards.
- Referral progress indicators.
- Scrollable referral list.
- Bottom-navigation compatibility.

### Interactions

- Animated progress bars.
- Smooth section transitions.
- Copy confirmation.
- Share-sheet integration.
- Milestone unlock animation.
- Leaderboard rank movement.
- Loading skeletons.
- Empty states.
- Error and offline states.

Animations must respect reduced-motion accessibility preferences.

# 17. Notifications

Implement in-app notifications for:

- Successful referral registration.
- Verification completion.
- Referral qualification.
- Reward credited.
- Milestone unlocked.
- Campaign started.
- Campaign ending soon.
- Leaderboard rank changes.

Use the existing notification infrastructure if available.

Notifications must not expose private information about referred users.

# 18. Cross-Platform Synchronization

Referral data must be associated with the same permanent Firebase UID across:

- WEB.
- Telegram Mini App.
- Android.
- Desktop.
- Supported mobile clients.

The same referral must never be counted multiple times because a user switched platforms.

Telegram deep links must preserve attribution through the Telegram Mini App launch process.

Do not create a separate Telegram referral identity if the Telegram account is linked to an existing ADMxTV account.

# 19. API & Compatibility Requirements

These are non-negotiable engineering requirements.

1. Preserve existing global navigation.
2. Preserve existing authentication behavior.
3. Preserve Firebase UID identity.
4. Preserve existing account-linking behavior.
5. Preserve existing Rewards and streak functionality.
6. Preserve existing ADsWEB synchronization.
7. Preserve existing player instance and playback state during tab switching.
8. Do not break existing API consumers.
9. Add new endpoints rather than replacing existing contracts.
10. Keep existing response fields and meanings unchanged.
11. Use backward-compatible schema additions.
12. Use feature flags for controlled rollout.
13. Avoid unnecessary Firestore reads and writes.
14. Ensure referral features do not delay initial player loading.

If an existing collection, endpoint or field already serves the same purpose, extend it rather than creating conflicting duplicate systems.

# 20. Performance & Reliability

Requirements:

- Lazy-load referral UI.
- Paginate referral lists.
- Limit leaderboard queries.
- Cache non-sensitive campaign configuration.
- Avoid unnecessary real-time listeners.
- Use server timestamps.
- Retry safe requests with idempotency.
- Handle offline and reconnect scenarios.
- Keep referral functionality isolated from streaming operations.

# 21. Analytics & Growth KPIs

Track the complete referral funnel.

| KPI | Measurement |
|---|---|
| Invitation Rate | Users sending invitations |
| Click-through Rate | Referral link opens |
| Registration Conversion | Registrations / unique visitors |
| Verification Rate | Verified / registered |
| Activation Rate | Qualified / registered |
| Referral Retention | Referred users remaining active |
| Reward Cost | Total issued reward value |
| Fraud Rate | Rejected / reviewed referrals |

Admin analytics should support daily, weekly and monthly comparisons.

Do not expose individual users' private analytics publicly.

# 22. Implementation Roadmap

### Phase 1 — Foundation
- Inspect existing API and Firestore schema.
- Define referral attribution.
- Generate unique referral codes.
- Implement authentication verification.
- Create referral relationship records.

### Phase 2 — Referral Dashboard
- Build Rewards → Refer & Earn.
- Add referral links.
- Add sharing options.
- Add statistics.
- Add referral tracking list.

### Phase 3 — Reward Engine
- Implement event processing.
- Implement wallet and transaction ledger.
- Add milestone rewards.
- Add two-sided reward configuration.
- Integrate with existing Rewards system.

### Phase 4 — Growth Features
- Leaderboard.
- Campaigns.
- QR sharing.
- Notifications.
- Referral achievements.

### Phase 5 — Security & Admin
- Fraud detection.
- Moderation workflow.
- Admin configuration.
- Audit logs.
- Rate limits.

### Phase 6 — Cross-Platform & Release
- WEB integration.
- Telegram Mini App integration.
- Android/Desktop compatibility.
- Regression testing.
- Gradual feature rollout.

# 23. Acceptance Criteria

The system is ready for production only when:

- [ ] Referral code is unique per account.
- [ ] Referral link works across supported platforms.
- [ ] Attribution survives authentication redirects.
- [ ] Existing users cannot be counted as new referrals.
- [ ] Self-referrals are rejected.
- [ ] A referral relationship is immutable after acceptance.
- [ ] Referral status updates correctly.
- [ ] Eligible rewards are issued exactly once.
- [ ] Wallet balances cannot be modified by clients.
- [ ] Milestone rewards cannot be duplicated.
- [ ] Leaderboard data is accurate.
- [ ] Campaign limits are enforced.
- [ ] Fraud review is functional.
- [ ] Referral data synchronizes across devices.
- [ ] Existing watch-streak rewards continue working.
- [ ] Existing ADsWEB integration remains operational.
- [ ] Existing navigation and playback remain unaffected.
- [ ] Unauthorized API requests are rejected.
- [ ] Admin actions are auditable.

# 24. Final Developer Instructions

Build the Referral & Growth System as a modular extension of the existing ADMxTV Rewards architecture.

Do not redesign the entire WEB application.

Do not replace existing authentication, navigation, playback, watch-streak or reward functionality.

Do not assume that proposed API routes or Firestore collections already exist. Inspect the actual project first and reconcile the design with existing implementations.

All rewards must be server-verified, auditable, idempotent and configurable.

The final implementation must be production-oriented, responsive, secure, lightweight and compatible with the existing ADMxTV ecosystem.

**Product Principle:**

> Reward genuine growth. Protect the ecosystem. Make every invitation count.

---

**Created By : @ABsUP**