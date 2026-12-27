# ADMxTV — Unified Identity, Provider Linking & Account Migration System

**Product Requirements Document (PRD)**

| Property | Specification |
|---|---|
| Project | ADMxTV |
| Version | 2.0 |
| Module | Account & Identity Management |
| Priority | High |
| Status | Ready for Development |
| Creator | @ABsUP |

## 1. Project Objective

Build a centralized account system where users have one permanent ADMxTV account and can connect multiple authentication providers and external services.

Supported initial methods:

- Email + Password
- Google Account
- Telegram Account / Bot Connection
- Custom ADMxTV Username

**Core Concept:**

ONE USER = ONE PERMANENT UID = MULTIPLE PROVIDERS

The system must also support securely transferring an already-connected Provider from an existing ADMxTV account to another account, with an optional account-data merge.

---

## 2. Automatic Account Creation

Whenever a user successfully registers through any supported registration method:

1. Automatically create an ADMxTV user account.
2. Generate a permanent, unique UID.
3. Generate an initial random 8-character Username.
4. Create the user's Firestore profile.
5. Associate the registration provider with the new UID.
6. Set the account creation timestamp.
7. Activate the account.

### UID Requirements

- UID must be generated automatically.
- UID must be unique.
- UID must remain permanent.
- Users cannot manually change their UID.
- UID must be used as the primary ownership identifier across all ADMxTV services.

Example:

`UID: admxtv_8f72a91c...`

The example is illustrative; the actual UID format should use a secure unique identifier.

---

## 3. Automatic Username System

Every new account must receive an automatically generated random 8-character Username.

### Initial Username

Example:

`@a7Kp9xQ2`

Requirements:
- Exactly 8 characters for the initial generated Username.
- Use a suitable combination of letters and numbers.
- Ensure uniqueness through server-side validation.
- Reserve the Username atomically.
- Prevent duplicate Username assignments.

### Custom Username Availability

Users must wait 3 days after account creation before choosing their own Username.

Example:

| Account Age | Username Permission |
|---|---|
| Immediately after registration | Random Username assigned |
| First 24 hours | Cannot change |
| 24–48 hours | Cannot change |
| 48–72 hours | Cannot change |
| After 72 hours | Custom Username available |

After 72 hours:
- User can choose a preferred Username.
- System checks availability.
- User confirms the change.
- New Username is reserved.
- User profile is updated.

The initial random Username remains functional during the waiting period.

**Important:** Calculate eligibility using a trusted server timestamp, not the user's device clock.

The 8-character requirement applies to the automatically generated Username. Custom Username length and character rules should follow the configurable Username policy.

---

## 4. Authentication Provider Management

Users can connect multiple Providers to their existing ADMxTV account.

Initial supported Providers:

| Provider | Purpose |
|---|---|
| Email + Password | Primary authentication |
| Google | Alternative authentication |
| Telegram | External account connection and supported authentication |
| Future Providers | Expandable architecture |

All providers must be managed through one centralized Provider Linking System.

---

## 5. Universal Provider Linking

### 5.1 Normal Linking Scenario

Example:

A user creates an ADMxTV account using Email + Password.

Later, the user wants to connect Google.

Process:

1. Open Account Settings.
2. Select Login Methods.
3. Select Connect Google.
4. Authenticate with Google.
5. Backend verifies the Google identity.
6. If the Google identity is not associated with another ADMxTV UID, link it to the current UID.
7. Show Connected status.

The same principle applies to all supported Providers.

### 5.2 Existing Provider Conflict Scenario

This is a critical requirement.

Consider:

**Old Account**
- UID: OLD_UID
- Login Method: Google
- Existing user data: Available

**New Account**
- UID: NEW_UID
- Login Method: Email + Password
- Existing user data: Available

The user is currently logged into NEW_UID and tries to connect the same Google Account already associated with OLD_UID.

The system must detect the conflict.

It must NOT:
- Create another duplicate Google identity.
- Automatically overwrite the old connection.
- Silently merge accounts.
- Delete existing user data.

Instead, display an Account Conflict Popup.

---

## 6. Account Conflict Popup UI

### Suggested Popup Design

**Title: Existing Google Account Detected**

The selected Google Account is already connected to another ADMxTV account.

If you continue and move this Google Account to your current account, you may lose access to the old account through Google Login.

Your old account's data will remain separate unless you explicitly select the merge option.

### Account Comparison

**Current Account**
- UID: NEW_UID
- Login: Email + Password

**Existing Account**
- UID: OLD_UID
- Login: Google

### Optional Data Merge Checkbox

[ ] I want to merge the old account's data into my current ADMxTV account.

Description:

If selected, the eligible data from the old account will be transferred to the current account after successful verification.

If not selected, only the Google Provider will be moved. The old account's data will not be transferred.

### Popup Actions

- Cancel
- Continue / Transfer Provider

The Continue action must require explicit confirmation.

If the user selects the merge checkbox, the system must show a second confirmation explaining the data transfer and account consolidation.

**Important:** The checkbox must be optional and unchecked by default.

---

## 7. Provider Transfer Without Data Merge

If the user does not select the merge checkbox:

1. Verify ownership of the existing Provider.
2. Verify the current ADMxTV account.
3. Check whether the old account has another valid login or recovery method.
4. Transfer the Provider identity to NEW_UID.
5. Remove its association with OLD_UID.
6. Preserve OLD_UID and all its existing data.
7. Update both account records.
8. Display a successful transfer notification.

The old account must remain available through its remaining authentication methods.

If Google was the old account's only login method, the system must not leave that account inaccessible. Require the user to establish an alternative recovery method before completing the transfer.

---

## 8. Provider Transfer With Account Data Merge

If the user selects the merge checkbox, the system must perform a complete and secure account migration.

### Example

OLD_UID → NEW_UID

The old account's eligible data will be transferred to the current account.

### Data That Should Be Considered for Migration

| Data Category | Expected Action |
|---|---|
| User Profile | Merge eligible profile fields |
| Username | Preserve or resolve conflicts |
| Saved Channels | Combine without duplicates |
| Favorites | Combine without duplicates |
| Watch History | Merge records |
| Watch Preferences | Preserve compatible settings |
| Rewards | Merge according to reward rules |
| Watch Streaks | Apply defined consolidation rules |
| User Settings | Merge compatible preferences |
| Subscription Data | Preserve valid entitlements |
| Account Metadata | Preserve required history |
| Telegram Connection | Transfer if supported and verified |

### Important Data Rules

**Profile**
- Current account's primary UID remains unchanged.
- Preserve user profile information.
- Resolve conflicting fields using an explicit migration policy.

**Saved Channels and Favorites**
- Combine both accounts' records.
- Avoid duplicate entries.

**Watch History**
- Preserve historical records.
- Avoid duplicate events.

**Rewards and Balances**
- Never duplicate or multiply rewards during merging.
- Preserve transaction history.
- Recalculate balances using an authoritative transaction ledger.

**Username**
- NEW_UID keeps its existing Username unless the user explicitly changes it.
- OLD_UID's Username must be released or handled according to the Username reservation policy.
- Never silently replace the current Username.

**Subscriptions**
- Never lose valid subscriptions.
- Resolve duplicate entitlements without double-counting benefits.
- Preserve payment and transaction references.

### Final Migration Result

After a successful merge:

- NEW_UID remains the primary account.
- Google is linked to NEW_UID.
- Eligible OLD_UID data is merged into NEW_UID.
- OLD_UID becomes a merged/retired account record.
- OLD_UID cannot be used as a separate active account.
- The system preserves an audit trail of the migration.

The old account must not be physically deleted immediately.

---

## 9. Universal Provider Migration Rule

The same conflict detection, transfer and optional data-merge workflow must work for every supported Provider.

Examples:

| Current Login | Provider to Connect | Conflict Scenario |
|---|---|---|
| Email | Google | Google belongs to another UID |
| Email | Telegram | Telegram belongs to another UID |
| Google | Telegram | Telegram belongs to another UID |
| Telegram | Google | Google belongs to another UID |
| Any Provider | Future Provider | Existing UID conflict |

Do not create separate migration logic for Google and Telegram.

Build a reusable Universal Provider Linking & Migration Engine.

Each Provider must implement its own identity-verification adapter, while the common migration engine handles account ownership, conflict detection, transfer and data consolidation.

**Important distinction:** Telegram Bot Connection is not automatically an authentication provider. Telegram Login and Telegram Bot integration must be treated as separate capabilities, even if they use the same verified Telegram User ID.

---

## 10. Account Migration Security

Account migration is a high-risk operation.

The following security requirements are mandatory:

1. Verify ownership of the current account.
2. Verify ownership of the existing Provider.
3. Display both account identities before migration.
4. Require explicit user consent.
5. Never allow frontend-only authorization.
6. Use server-side transactions and migration locks.
7. Prevent duplicate Provider ownership.
8. Prevent duplicate rewards and transactions.
9. Maintain a complete migration audit log.
10. Make failed migrations recoverable.
11. Do not delete source data before migration is safely committed.
12. Protect against simultaneous linking and migration requests.

### Migration Reliability

Implement migration using an idempotent, staged process.

Recommended stages:

- PREPARED
- VERIFIED
- MIGRATING
- VALIDATING
- COMMITTED
- FAILED / ROLLED_BACK

If the migration fails, the system must not leave both accounts partially merged or the Provider attached to an unintended account.

Use backups or reversible migration records and define a recovery procedure.

---

## 11. Telegram Connection Requirements

Telegram integration must support:

- Connect Telegram.
- Verify Telegram identity.
- Store Telegram User ID.
- Store available Telegram Username.
- Generate temporary linking tokens.
- Expire and invalidate used tokens.
- Disconnect Telegram.
- Transfer Telegram connection during account migration.

Never request Telegram passwords or OTPs.

Never expose Bot Tokens in frontend code.

Telegram connection must be verified through the official ADMxTV Bot and backend.

---

## 12. Account Settings UI

Create a dedicated Account & Security dashboard.

### Account Overview

Display:
- Profile Picture
- Display Name
- Username
- Permanent UID
- Registration Date
- Account Status

### Login Methods

Display:
- Email + Password
- Google Account
- Other supported authentication Providers

### Connected Services

Display:
- Telegram
- Future external integrations

### Available Actions

- Connect
- Disconnect
- Transfer
- Manage
- Verify

Show appropriate status indicators:

- Connected
- Not Connected
- Conflict Detected
- Verification Required
- Migration in Progress

The interface must support desktop and mobile devices.

---

## 13. Recommended Technology

| Component | Technology |
|---|---|
| Frontend | HTML / CSS / JavaScript |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| Backend | Cloudflare Workers |
| Google | Google OAuth / Firebase Auth |
| Telegram | Telegram Bot API |
| Hosting | Cloudflare Pages / Workers |

### Architecture Requirements

- Firebase UID must be the permanent account identifier.
- Provider identities must have unique ownership.
- Firestore must maintain user profile and connection metadata.
- Cloudflare Workers must validate sensitive operations.
- Firebase Admin credentials must remain server-side.
- Firestore Security Rules must prevent unauthorized data access.

---

## 14. Suggested Database Structure

### users/{uid}

Stores the main account profile.

### users/{uid}/connections/{providerId}

Stores connected authentication providers and external services.

### usernames/{normalizedUsername}

Stores unique Username ownership.

### providerIdentities/{providerKey}

Stores unique Provider ownership and associated UID.

Example:

```json
{
  "provider": "google.com",
  "providerUserId": "verified-provider-id",
  "uid": "NEW_UID",
  "status": "connected"
}
```

### accountMigrations/{migrationId}

Stores migration records.

Suggested fields:

- sourceUid
- destinationUid
- provider
- mergeData
- status
- requestedAt
- completedAt
- migrationVersion
- auditReference

### migrationRecords/{migrationId}

Stores detailed migration progress, data-category results and recovery references.

Use server-controlled writes for sensitive collections.

Do not store passwords, OAuth secrets or reusable authentication tokens in these documents.

---

## 15. Development Phases

### Phase 1 — Automatic Account Creation
- Automatic UID generation.
- Automatic random 8-character Username.
- Firestore profile creation.
- Email Registration and Login.

### Phase 2 — Username Management
- 72-hour waiting period.
- Username availability checking.
- Custom Username selection.
- Atomic Username reservation.

### Phase 3 — Universal Provider Linking
- Google Linking.
- Telegram integration.
- Provider ownership verification.
- Duplicate identity detection.

### Phase 4 — Account Conflict & Migration
- Conflict popup.
- Optional data-merge checkbox.
- Provider-only transfer.
- Full account data migration.
- Migration recovery.

### Phase 5 — Security & UI
- Account Settings.
- Login Methods Management.
- Connected Services.
- Audit Logs.
- Security validation.

### Phase 6 — Testing & Deployment
- Multi-provider testing.
- Account conflict testing.
- Data migration testing.
- Recovery testing.
- Production deployment.

---

## 16. Acceptance Criteria

The developer must verify:

- [ ] UID is generated automatically during registration.
- [ ] UID remains permanent.
- [ ] Initial Username is randomly generated and exactly 8 characters.
- [ ] Custom Username becomes available after 72 hours.
- [ ] Duplicate Usernames are rejected.
- [ ] Google can be linked to an existing account.
- [ ] Existing Provider conflicts are detected.
- [ ] Conflict popup displays both account identities.
- [ ] Data merge checkbox is optional and unchecked by default.
- [ ] Provider transfer without merge works.
- [ ] Provider transfer with merge works.
- [ ] All eligible old account data is migrated correctly.
- [ ] Rewards and balances are not duplicated.
- [ ] Source account remains recoverable until migration succeeds.
- [ ] Successful migration retains the destination UID.
- [ ] The old account is marked as merged/retired after successful consolidation.
- [ ] The same migration engine supports all Providers.
- [ ] Failed migrations can be recovered.
- [ ] Unauthorized migration requests are rejected.
- [ ] All operations are recorded in audit logs.

---

## 17. Final Developer Instructions

Do not implement this as a collection of independent login buttons.

Build a centralized identity architecture with a reusable Provider Linking and Account Migration Engine.

The developer must distinguish between:

**A. Provider Linking**
Connect a new Provider to an account.

**B. Provider Transfer**
Move an existing Provider from one ADMxTV UID to another without transferring account data.

**C. Account Merge**
Transfer eligible data from an old account into the current account, then retire the old account after successful migration.

These are separate operations and must have separate validation and recovery procedures.

The migration process must never silently destroy user data or transfer an identity without verified ownership and explicit consent.

### Final Product Vision

ONE PERMANENT UID  
AUTOMATIC USERNAME  
MULTIPLE LOGIN PROVIDERS  
UNIVERSAL PROVIDER TRANSFER  
OPTIONAL ACCOUNT DATA MERGE  
ONE UNIFIED ADMxTV ACCOUNT

**Created By : @ABsUP**