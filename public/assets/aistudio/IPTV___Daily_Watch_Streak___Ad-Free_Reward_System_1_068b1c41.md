# Livefy IPTV – Daily Watch Streak & Ad-Free Reward System

Implement a complete, production-ready **Daily Watch Streak & Ad-Free Reward System** for Livefy IPTV, using Firebase Firestore as the primary data store.

## 1. Core Objective

Develop an automated daily engagement system that tracks how many consecutive days a user actively opens and uses the Livefy IPTV application.

Reward users with progressively better bonuses based on their consecutive daily activity. Bonuses must provide temporary advertisement-free access across supported Livefy IPTV platforms.

The system must integrate with the existing authentication, Firestore database, ADsWEB advertising system, and 24-hour Reward Access Gate without breaking existing functionality.

## 2. Daily Watch Streak Tracking

- Track each authenticated user's daily app activity.
- Count a day only once per user, regardless of how many times they open the application.
- Maintain the current streak, longest streak, total active days, and last check-in date.
- A consecutive day must be calculated using the user's configured timezone.
- Reset the current streak when an eligible calendar day is missed.
- Prevent duplicate check-ins and multiple rewards for the same day.
- Support Web, Android, iOS, Desktop, and supported application wrappers.

Opening the application should initiate a check-in, but the system must distinguish an actual successful app session from background activity, automatic refreshes, and duplicate requests.

## 3. Streak Reward Structure

Implement configurable milestone-based rewards.

Suggested reward schedule:

| Consecutive Days | Bonus |
|---|---|
| 1 Day | 15 Minutes Ad-Free |
| 3 Days | 1 Hour Ad-Free |
| 7 Days | 6 Hours Ad-Free |
| 14 Days | 12 Hours Ad-Free |
| 30 Days | 24 Hours Ad-Free |
| 60 Days | 48 Hours Ad-Free |
| 100 Days | 72 Hours Ad-Free |

Requirements:
- Each milestone reward can be claimed only once per streak cycle, unless explicitly configured otherwise.
- Rewards must be granted automatically or through a secure claim action.
- Prevent duplicate claims and reward manipulation.
- Allow administrators to modify reward values without updating the application code.
- Clearly display earned, claimed, and upcoming rewards.

## 4. Firestore Database Architecture

Design a scalable Firestore structure.

Suggested structure:

users/{uid}/engagement/streak
- currentStreak
- longestStreak
- totalActiveDays
- lastCheckInDate
- timezone
- lastCheckInAt
- createdAt
- updatedAt

users/{uid}/streakHistory/{date}
- date
- checkInAt
- streakNumber
- platform
- sessionId

users/{uid}/rewardHistory/{rewardId}
- rewardType
- milestone
- bonusMinutes
- grantedAt
- expiresAt
- status
- source

users/{uid}/entitlements/adFree
- isActive
- totalRemainingSeconds
- expiresAt
- updatedAt

systemConfig/streakRewards
- enabled
- timezonePolicy
- rewardMilestones
- minimumSessionRequirements
- maximumDailyReward

Adjust the structure when necessary to optimize Firestore reads, writes, security, and scalability.

## 5. Ad-Free Reward Integration

Integrate the streak reward engine with the existing ADsWEB system.

Requirements:
- Combine valid ad-free entitlements from streak rewards and other eligible reward sources.
- Do not overwrite an existing active ad-free entitlement when granting a new reward.
- Use a consistent expiration and entitlement calculation system.
- Support accumulated reward time or configurable extension policies.
- Automatically bypass pre-roll, interstitial, and other applicable ad placements while an entitlement is active.
- Restore normal advertising when the entitlement expires.
- Display the remaining ad-free time in the application.
- Synchronize entitlement status across all supported devices.

The system must respect existing advertising network policies and must not bypass mandatory or non-rewardable advertising placements.

## 6. Anti-Cheat & Security

Implement server-side validation using Firebase Cloud Functions or an equivalent trusted backend.

- Use Firebase Authentication UID as the user identity.
- Use server timestamps for authoritative check-in records.
- Use Firestore transactions to prevent duplicate daily check-ins and reward claims.
- Validate timezone and calendar-day transitions.
- Prevent client-side manipulation of streak values, reward durations, and expiration timestamps.
- Apply rate limiting and suspicious activity detection.
- Enforce strict Firestore Security Rules.
- Never trust client-submitted reward amounts or entitlement status.
- Ensure that repeated API calls cannot generate additional rewards.

## 7. User Interface & Experience

Create a premium, futuristic Daily Streak interface consistent with the Livefy IPTV Sci-Fi design language.

Include:

- Current Streak Counter with animated flame.
- Today's Check-In status.
- Seven-day activity calendar.
- Monthly activity history.
- Longest Streak record.
- Total Active Days.
- Reward Milestone Timeline.
- Upcoming Reward Countdown.
- Active Ad-Free Pass indicator.
- Remaining Ad-Free Time.
- Reward Claim History.
- Streak Recovery information, if enabled.

Provide clear visual states:
- Active Today
- Check-In Available
- Streak Continued
- Milestone Unlocked
- Reward Claimed
- Streak Broken

The interface must be fully responsive and accessible on mobile and desktop.

## 8. Notifications

Integrate optional notifications through the existing notification infrastructure.

- Daily check-in confirmation.
- Streak milestone achievement.
- New ad-free reward unlocked.
- Upcoming streak expiration reminder.
- Reward expiration notification.
- Streak recovery notification, when supported.

Support in-app notifications and optional Telegram notifications.

## 9. Admin Control Center

Add a dedicated Watch Streak management section to the ADsWEB/Admin Dashboard.

Administrators should be able to:
- Enable or disable the streak system.
- Configure milestone rewards.
- Set minimum daily session requirements.
- Configure timezone policies.
- View active streak statistics.
- Monitor reward distribution.
- Identify suspicious reward activity.
- View failed check-ins and backend errors.
- Revoke fraudulent rewards with an audit record.
- Export engagement and reward reports.

## 10. Analytics & Monitoring

Track:
- Daily active streak users.
- Total check-ins.
- Average streak duration.
- Longest active streak.
- Milestone completion rates.
- Total ad-free minutes distributed.
- Active ad-free entitlements.
- Reward expiration statistics.
- Duplicate and suspicious check-in attempts.

Provide real-time or near-real-time statistics using Firestore listeners where appropriate.

## 11. Reliability & Edge Cases

Handle:
- Multiple devices using the same account.
- Offline application launches.
- Timezone changes.
- Daylight Saving Time transitions.
- Missed calendar days.
- Repeated login and logout.
- Concurrent check-in requests.
- Expired rewards.
- Account deletion.
- Temporary Firebase outages.

Offline activity must not automatically qualify for rewards until securely validated by the backend.

## 12. Testing & Deployment

Provide:
- Firestore schema and indexes.
- Firebase Cloud Functions implementation.
- Firestore Security Rules.
- Frontend integration.
- Admin controls.
- Unit and integration tests.
- Duplicate reward and concurrent request tests.
- Timezone and date-boundary tests.
- Deployment instructions.
- Rollback strategy.

## 13. Critical Implementation Requirements

1. Inspect the existing Livefy IPTV codebase before making changes.
2. Preserve all existing authentication, streaming, analytics, advertising, and reward functionality.
3. Reuse existing Firebase configuration and established database conventions.
4. Do not create duplicate reward systems or conflicting ad-free entitlement logic.
5. Keep all sensitive reward calculations and validation server-side.
6. Avoid unnecessary Firestore reads and writes.
7. Do not introduce fake statistics or simulated production rewards.
8. Maintain compatibility across Web, Desktop, Android, iOS, and supported wrappers.
9. Document every new collection, function, configuration, and integration point.
10. Implement the feature incrementally and verify each stage before deployment.

## Expected Deliverables

- Complete Firestore database architecture.
- Secure backend reward engine.
- Daily Watch Streak tracking.
- Automated milestone rewards.
- ADsWEB Ad-Free entitlement integration.
- Premium responsive user interface.
- Admin management dashboard.
- Analytics and notification integration.
- Security Rules and automated tests.
- Production deployment documentation.

**Final Objective:** Transform daily Livefy IPTV engagement into a secure, transparent, and rewarding loyalty system that encourages consistent app usage while providing users with progressively better ad-free benefits.