# ADMxTV — Unified Account & Identity Management System

**Product Requirements Document (PRD)**

- Version: 1.0
- Project: ADMxTV
- Module: Unified Account & Identity Management
- Status: Ready for Development
- Priority: High
- Created By : @ABsUP

---

## 1. Project Overview

### 1.1 Objective

Develop a centralized account management system where every user has one permanent ADMxTV account.

Users should be able to:
- Register using Email and Password.
- Connect an existing Google account.
- Connect a Telegram account through an official Telegram Bot.
- Choose a unique ADMxTV Username.
- Manage all connected login methods and external services.
- Access the same account and profile across supported ADMxTV platforms.

### 1.2 Core Concept

**One User = One Permanent UID = Multiple Linked Identities.**

Email, Google, Telegram and Username must not create separate ADMxTV accounts when they are connected to an existing account.

All user data, preferences, saved channels, rewards and other account-related information must remain associated with the same permanent UID.

---

## 2. System Architecture

The system should have four major identity components.

### A. Primary Account
The main ADMxTV account, identified by a permanent UID.

### B. Authentication Providers
Methods used to authenticate the user:
- Email + Password
- Google OAuth

### C. External Connections
External services connected to the account:
- Telegram Bot
- Future integrations

### D. Public Identity
The user's public-facing identity:
- Unique Username
- Display Name
- Profile Picture
- User Profile

### Architecture Flow

User → Authentication → Permanent UID → Identity & Connection Manager → Firestore Profile → ADMxTV Services

All ADMxTV services must use the permanent UID as their internal ownership identifier.

---

## 3. Functional Requirements

### 3.1 Email & Password Authentication

Users must be able to:

1. Register using an email address and password.
2. Verify their email address.
3. Log in using their credentials.
4. Reset forgotten passwords.
5. Change their password after re-authentication.
6. View their registered email address.
7. Manage account security.

**Requirements:**
- Email addresses must be validated.
- Passwords must never be stored as plaintext.
- Email verification should be required for sensitive account operations.
- Use secure authentication sessions.

### 3.2 Google Account Linking

Users who already have an ADMxTV account must be able to connect their Google account.

**Connection Flow:**

1. User logs into ADMxTV.
2. Opens Account Settings.
3. Selects Connect Google.
4. Google OAuth authentication starts.
5. User authorizes the connection.
6. Backend verifies the Google identity.
7. Google identity is linked to the existing ADMxTV UID.
8. Connection status changes to Connected.

**Important:**

Use Firebase Authentication account linking (such as `linkWithPopup` or an appropriate OAuth credential flow).

Do not create a second ADMxTV account when the intention is to link Google to an existing account.

If Google identity is already associated with another UID, stop the operation and provide a secure account recovery or linking process. Never automatically merge accounts based only on matching email addresses.

### 3.3 Telegram Bot Connection

Users must be able to connect their Telegram account through the official ADMxTV Telegram Bot.

**Connection Flow:**

1. User logs into ADMxTV.
2. Opens Account Settings.
3. Selects Connect Telegram.
4. ADMxTV generates a unique, temporary, single-use linking token.
5. User opens the official Telegram Bot using a deep link.
6. User presses Start or confirms the linking request.
7. Telegram Bot receives the user's Telegram ID.
8. Backend validates the linking token.
9. Backend associates the verified Telegram identity with the existing ADMxTV UID.
10. Connection status becomes Connected.

**Telegram Connection Requirements:**

- Store Telegram User ID as a unique external identity.
- Store Telegram Username when available.
- Store connection timestamp.
- Linking tokens must expire and cannot be reused.
- A Telegram ID must not be connected to multiple ADMxTV accounts.
- Users must be able to disconnect Telegram.
- Never request a user's Telegram password or OTP.
- Never store a Telegram Bot Token in frontend code.

**Important Technical Note:**

Telegram Bot Connection is an external service integration. It does not automatically provide Telegram-based website authentication.

If Telegram login is required in the future, implement a separate, officially supported Telegram authentication mechanism.

### 3.4 Custom Username System

Every user should be able to select a unique ADMxTV Username.

Example:

`@ABsUP`

**Requirements:**

- Username must be unique across the platform.
- Case-insensitive uniqueness.
- Allowed characters: English letters, numbers and underscore.
- Recommended length: 3–24 characters.
- No duplicate usernames.
- Reserved usernames must be blocked.
- Username availability must be checked server-side.
- Users should be able to change their username according to configurable limits.

**Suggested Profile:**

- Username: @ABsUP
- Display Name: ABsUP
- Profile Picture: Custom / Google
- UID: Permanent internal identifier

Username must never replace the permanent UID.

---

## 4. Account Settings UI/UX

Create a dedicated Account & Security section.

### 4.1 Account Overview

Display:

- Profile Picture
- Display Name
- Username
- Permanent UID
- Account Creation Date
- Email Verification Status

### 4.2 Linked Accounts

Show each provider with its connection status.

| Provider | Available Actions |
|---|---|
| Email | Change Password / Manage |
| Google | Connect / Disconnect |
| Telegram | Connect / Disconnect |
| Username | Set / Edit |

Connection statuses:

- Connected
- Not Connected
- Verification Required
- Connection Failed

### 4.3 Security Settings

Include:

- Change Password
- Reset Password
- Active Sessions
- Sign Out from Other Devices
- Account Recovery
- Connected Devices
- Account Deletion

### 4.4 UI Design Direction

Use the existing ADMxTV `/WEB/` visual identity.

Design requirements:
- Modern Telegram Mini App-inspired interface.
- Dark Sci-Fi theme.
- Premium Glassmorphism cards.
- Blue, cyan and purple accent colors.
- Responsive mobile and desktop layouts.
- Clear provider icons.
- Connection status indicators.
- Loading, success and error states.
- Confirmation dialog before disconnecting an account.

---

## 5. Recommended Technology Stack

Use the following architecture unless the developer identifies a technically justified alternative.

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | HTML / CSS / JavaScript | Account UI |
| Authentication | Firebase Authentication | Email and Google |
| Database | Cloud Firestore | User profiles and connections |
| Backend | Cloudflare Workers | Secure API and identity linking |
| Telegram | Telegram Bot API | Account verification and connection |
| Hosting | Cloudflare Pages / Workers | Web application and APIs |

### Important Architecture Rule

Firebase Authentication should manage authentication identities.

Cloudflare Workers should validate sensitive linking operations.

Firestore should store account metadata and external connection information.

The frontend must never be trusted to decide whether an account connection is valid.

---

## 6. Suggested Database Structure

Use a centralized Firestore structure.

### Collection: `users`

Document ID: Permanent Firebase UID.

Example:

```json
{
  "uid": "firebase-user-uid",
  "username": "ABsUP",
  "displayName": "ABsUP",
  "photoURL": null,
  "email": "user@example.com",
  "emailVerified": true,
  "createdAt": "SERVER_TIMESTAMP",
  "updatedAt": "SERVER_TIMESTAMP",
  "status": "active"
}
```

### Collection: `users/{uid}/connections`

Example Google connection:

```json
{
  "provider": "google.com",
  "providerUserId": "google-provider-id",
  "email": "user@gmail.com",
  "connectedAt": "SERVER_TIMESTAMP",
  "status": "connected"
}
```

Example Telegram connection:

```json
{
  "provider": "telegram",
  "telegramUserId": "123456789",
  "telegramUsername": "example_user",
  "connectedAt": "SERVER_TIMESTAMP",
  "status": "connected"
}
```

### Collection: `usernames`

Document ID: Normalized username.

```json
{
  "uid": "firebase-user-uid",
  "username": "ABsUP",
  "createdAt": "SERVER_TIMESTAMP"
}
```

Username reservations must be atomic to prevent duplicate registration.

### Collection: `telegramLinkTokens`

Store temporary linking tokens with:

- Token Hash
- User UID
- Expiration Time
- Used Status
- Creation Timestamp

Do not store reusable plaintext linking tokens.

---

## 7. API Requirements

Developer should implement secure backend endpoints.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/account/profile` | Get account profile |
| PATCH | `/api/account/profile` | Update profile |
| POST | `/api/account/username` | Set or change username |
| GET | `/api/account/username/check` | Check availability |
| POST | `/api/account/telegram/link` | Generate linking token |
| POST | `/api/account/telegram/verify` | Verify Telegram linking |
| DELETE | `/api/account/telegram` | Disconnect Telegram |
| POST | `/api/account/google/link` | Initiate Google linking |
| DELETE | `/api/account/google` | Disconnect Google |
| GET | `/api/account/connections` | Get connected identities |
| GET | `/api/account/sessions` | Get active sessions |

All protected endpoints must verify the authenticated user's identity.

The backend must derive the UID from a verified authentication token, not from a UID supplied by the frontend.

---

## 8. Security Requirements

Security is a critical requirement.

1. Never store passwords in Firestore.
2. Never expose Firebase Admin credentials.
3. Never expose Telegram Bot Tokens.
4. Validate all provider identities on the backend.
5. Use HTTPS for all communication.
6. Use server-side authorization checks.
7. Prevent duplicate provider linking.
8. Use one-time, expiring Telegram linking tokens.
9. Implement rate limiting for sensitive operations.
10. Prevent unauthorized account merging.
11. Require recent authentication for sensitive changes.
12. Maintain audit logs for identity linking and unlinking.

### Account Unlinking Rule

Users must not be able to disconnect every available authentication method and permanently lock themselves out.

Before removing an authentication provider, verify that another valid login or recovery method remains available.

---

## 9. Error Handling

Developer must implement clear user-friendly messages.

| Situation | Expected Response |
|---|---|
| Google already linked | Show existing account conflict |
| Telegram already linked | Reject duplicate connection |
| Invalid linking token | Show invalid token |
| Expired token | Request a new token |
| Username unavailable | Suggest another username |
| Email not verified | Request verification |
| Network failure | Allow retry |
| Unauthorized request | Reject access |
| Last login method removal | Block until alternative is available |

All failures must be logged securely without exposing sensitive credentials or tokens.

---

## 10. Acceptance Criteria

The project will be considered complete when all the following tests pass.

- [ ] A user can register with Email and Password.
- [ ] A user can verify their email.
- [ ] A user can log in with Email and Password.
- [ ] A user can link an existing Google identity.
- [ ] Google login can access the same linked UID.
- [ ] A user can connect the official Telegram Bot.
- [ ] Telegram identity is verified before connection.
- [ ] Duplicate Telegram connections are rejected.
- [ ] A user can create a unique Username.
- [ ] Duplicate usernames are rejected.
- [ ] All linked identities belong to one permanent UID.
- [ ] Disconnecting a provider does not delete the main account.
- [ ] Existing profile data remains intact.
- [ ] Security checks prevent unauthorized linking.
- [ ] The interface works on mobile and desktop.
- [ ] All loading, success and failure states work correctly.

---

## 11. Development Phases

### Phase 1 — Core Account
- Firebase Authentication setup.
- Email Registration and Login.
- Permanent UID.
- User Profile creation.

### Phase 2 — Identity Linking
- Google Account Linking.
- Telegram Bot Connection.
- Provider conflict handling.

### Phase 3 — Username System
- Username creation.
- Availability validation.
- Username reservation.
- Profile integration.

### Phase 4 — Security
- Account recovery.
- Session management.
- Provider unlinking.
- Audit logs.
- Rate limiting.

### Phase 5 — UI Integration
- Account Settings page.
- Linked Accounts interface.
- Mobile responsive layout.
- Integration with ADMxTV `/WEB/`.

### Phase 6 — Testing & Deployment
- Functional testing.
- Security testing.
- Duplicate identity testing.
- Multi-device testing.
- Production deployment.

---

## 12. Future Expansion

The architecture should support future integrations without requiring a complete account-system redesign.

Potential future providers:

- Apple Sign-In
- GitHub Login
- Microsoft Account
- Additional Telegram integrations
- Other external services

These are future-compatible requirements, not part of the initial implementation.

---

## 13. Developer Deliverables

The developer must provide:

1. Complete frontend source code.
2. Backend API source code.
3. Firebase Authentication configuration instructions.
4. Firestore database structure and security rules.
5. Telegram Bot integration.
6. Cloudflare Workers deployment configuration.
7. Environment variable documentation.
8. Account linking and recovery documentation.
9. Testing report.
10. Deployment instructions.

All source code must be maintainable, documented and suitable for future expansion.

---

## 14. Final Development Instructions

**The most important requirement:**

Do not build Email Login, Google Login and Telegram Connection as separate user accounts.

Build one centralized ADMxTV account system.

Every user must have one permanent UID. All authentication providers and external service connections must be associated with that UID.

If a user logs in using Email today and Google tomorrow, the user must access the same account when those identities have been securely linked.

Connecting or disconnecting an external service must never accidentally create, delete or duplicate the user's main account.

**Final Product Vision:**

ONE ACCOUNT  
ONE UID  
MULTIPLE LOGIN METHODS  
MULTIPLE EXTERNAL CONNECTIONS  
ONE UNIFIED ADMxTV EXPERIENCE

**Created By : @ABsUP**
