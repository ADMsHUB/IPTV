# ADMxTV Playlist Studio

## Product Requirements Document (PRD) --- Developer Edition

**Project:** ADMxTV Personal IPTV Playlist Builder\
**Product:** ADMxTV Playlist Studio\
**Document Type:** Product Requirements & Technical Specification\
**Status:** Ready for Development Planning\
**Primary Formats:** M3U / M3U8\
**Creator Credit:** Created By : @ABsUP

------------------------------------------------------------------------

## 1. Executive Summary

ADMxTV Playlist Studio is a user-owned IPTV playlist management
platform. It will allow authenticated users to create, import, organize,
edit, validate, export, publish, and manage their own M3U/M3U8
playlists.

The product is more than a basic playlist editor. It combines:

-   Playlist Builder
-   Channel Library
-   Category Manager
-   M3U/M3U8 Import and Export Engine
-   Playlist Validator
-   Playlist Publishing and Hosting
-   Version History
-   ADMxTV Account Integration

The system must use a reusable playlist-processing core so that the same
engine can later be integrated into ADMxTV web, mobile, and desktop
applications.

## 2. Reference URLs

Use the following existing playlists as format and compatibility
references:

-   https://admshub.github.io/IPTV/iptv/index.m3u
-   https://axtv.xup.workers.dev/index.m3u

The new system must remain compatible with common M3U-compatible IPTV
players. Do not break or replace the existing public playlist behavior
without an explicit migration plan.

## 3. Product Vision and Goals

### 3.1 Vision

Give every ADMxTV user the ability to maintain independent IPTV
playlists using their own channels, metadata, categories, and publishing
preferences.

### 3.2 Primary Goals

1.  Allow users to create and manage multiple playlists.
2.  Import existing M3U/M3U8 files or authorized remote playlist URLs.
3.  Add, edit, delete, sort, search, and categorize channels.
4.  Generate valid M3U/M3U8 output.
5.  Validate playlist structure and report errors.
6.  Publish playlists through stable shareable URLs.
7.  Integrate playlist ownership with ADMxTV Unified Authentication.
8.  Preserve version history and support restoration.
9.  Keep the architecture reusable for future native applications.

### 3.3 Out of Scope for the Initial Release

-   Hosting or relaying live video streams.
-   Circumventing DRM, provider authentication, geo-restrictions, or
    access controls.
-   Providing unauthorized channel sources.
-   Building a full IPTV playback application.
-   Guaranteeing that a third-party stream will always be online.

The product manages playlist metadata and publishes playlist files; it
is not a stream-hosting or stream-unblocking service.

## 4. Target Users

-   ADMxTV account holders who want to build personal playlists.
-   Users importing and organizing playlists they are authorized to use.
-   Administrators responsible for platform-level moderation and
    operational oversight.
-   Future ADMxTV mobile and desktop clients using the playlist API.

## 5. Core User Journey

1.  User signs in through ADMxTV Unified Authentication.
2.  User opens Playlist Studio.
3.  User creates a playlist and enters its name and optional
    description.
4.  User adds channels manually or imports an authorized M3U/M3U8 file
    or URL.
5.  User reviews the import preview and resolves parsing warnings.
6.  User organizes channels into categories and changes their order.
7.  User previews and validates the playlist.
8.  User saves and optionally publishes it.
9.  The system provides a downloadable file and/or shareable playlist
    URL.
10. Later edits create a new published version while preserving the
    playlist URL, subject to publishing settings.

## 6. Functional Requirements

### 6.1 Playlist Management

Users must be able to:

-   Create a playlist.
-   View all playlists they own.
-   Edit playlist name, description, artwork, and settings.
-   Duplicate or clone a playlist they own.
-   Delete a playlist with a confirmation step.
-   Import content into a new or existing playlist.
-   Export a playlist as `.m3u` or `.m3u8`.
-   Publish or unpublish a playlist.
-   Set visibility to Public, Unlisted, or Private.
-   View playlist statistics such as channel and category counts.
-   View version history and restore a previous version.

Each playlist must have:

-   Unique playlist ID.
-   Owner UID.
-   Name and optional description.
-   Optional cover/logo.
-   Visibility and publication status.
-   Channel and category counts.
-   Current version number.
-   Created and updated timestamps.

### 6.2 Channel Management

Each channel record should support:

  Field          Description
  -------------- ---------------------------------------------------
  Channel ID     Unique channel record identifier
  Playlist ID    Parent playlist
  Channel Name   Display name
  Stream URL     Authorized stream address
  Logo URL       Optional channel logo
  Group Title    Category name
  TVG ID         Optional EPG identifier
  TVG Name       Optional EPG display name
  Language       Optional language metadata
  Country        Optional country metadata
  Description    Optional channel description
  Enabled        Whether the entry is included in generated output
  Sort Order     Position within the playlist

Users must be able to:

-   Add, edit, delete, and duplicate channels.
-   Move channels between categories.
-   Reorder channels using drag-and-drop or accessible ordering
    controls.
-   Search and filter channels.
-   Select multiple channels for bulk operations.
-   Enable or disable a channel without deleting it.
-   View validation warnings for individual entries.

### 6.3 Category Management

Users must be able to:

-   Create, rename, and delete categories.
-   Assign channels to categories.
-   Reorder categories.
-   Move multiple channels between categories.
-   Filter the channel list by category.
-   Optionally assign a category logo.

Deleting a category must not silently delete its channels. The user must
be able to move those channels to another category or leave them
uncategorized.

### 6.4 M3U/M3U8 Processing Engine

The processing engine is a core reusable module and must not depend on
the UI.

Supported capabilities:

-   `.m3u` and `.m3u8` parsing.
-   UTF-8 input and output.
-   Extended M3U metadata.
-   `#EXTM3U` header handling.
-   `#EXTINF` entry parsing.
-   Channel names and stream URL association.
-   `tvg-id`, `tvg-name`, `tvg-logo`, and `group-title` metadata.
-   Optional country and language metadata where present.
-   Preservation of supported unknown directives where practical.
-   Deterministic serialization and stable channel ordering.
-   Clear parser errors and non-fatal warnings.

Example output:

``` m3u
#EXTM3U

#EXTINF:-1 tvg-id="channel001" tvg-name="Example TV" tvg-logo="https://example.com/logo.png" group-title="Bangladesh",Example TV
https://authorized-provider.example/live/channel001.m3u8

#EXTINF:-1 tvg-id="sports001" group-title="Sports",Sports TV
https://authorized-provider.example/live/sports001.m3u8
```

Implementation requirements:

1.  Parse input into normalized internal records.
2.  Validate required fields and metadata.
3.  Preserve channel ordering unless the user changes it.
4.  Escape or serialize metadata safely.
5.  Generate valid UTF-8 output.
6.  Avoid corrupting URLs or metadata containing special characters.
7.  Provide parser warnings for unsupported or malformed directives.
8.  Include unit tests for common and edge-case playlist formats.

### 6.5 Import Center

Supported import methods:

-   Local `.m3u` or `.m3u8` file upload.
-   Authorized remote playlist URL.
-   Manual channel entry.

Import workflow:

1.  Receive file or URL.
2.  Enforce file size, timeout, and content limits.
3.  Validate file type using content inspection, not filename alone.
4.  Parse playlist.
5.  Extract channel metadata.
6.  Show import preview and error/warning report.
7.  Let the user select import behavior.
8.  Save the accepted records in a database transaction.

Import options:

-   Import all channels.
-   Import selected channels or categories.
-   Skip detected duplicates.
-   Merge into an existing playlist.
-   Replace existing playlist contents after confirmation.
-   Preserve original channel order.

Remote URL imports require strict SSRF protection. Only supported
HTTP/HTTPS URLs should be accepted, with private, loopback, link-local,
reserved, and cloud metadata destinations blocked. Redirects must be
revalidated. Apply response-size and timeout limits.

### 6.6 Playlist Validator

Validation should cover:

  Validation        Expected Result
  ----------------- ---------------------------
  M3U Header        Valid / Invalid
  Stream URL        Valid / Invalid / Missing
  Channel Name      Present / Missing
  Logo URL          Valid / Missing / Warning
  Category          Assigned / Unassigned
  Duplicate Entry   Found / Not Found
  Encoding          Valid / Invalid
  Metadata          Valid / Warning

The validator must distinguish errors from warnings. A missing logo or
optional metadata should not automatically prevent publishing.

Stream availability checking is optional. A failed check may indicate
temporary downtime, provider restrictions, or network limitations; it
must not be treated as definitive proof that a stream is permanently
invalid.

### 6.7 Publishing and Hosting

Proposed URL structure:

``` text
https://axtv.xup.workers.dev/p/{playlist_id}/index.m3u
https://axtv.xup.workers.dev/p/{playlist_id}/index.m3u8
```

Example:

``` text
https://axtv.xup.workers.dev/p/abc123/index.m3u
```

Publishing capabilities:

-   Public playlist.
-   Unlisted playlist.
-   Private playlist.
-   Publish and unpublish.
-   Copy share URL.
-   Download generated file.
-   Regenerate share token where applicable.
-   Disable or revoke a share link.
-   Dynamic updates at a stable URL.
-   Restore a prior version and republish it.

Private playlists must require authenticated, authorized access.
Unlisted links must use high-entropy tokens where appropriate. Never
expose private playlist data through cache keys or public endpoints.

Published output should use suitable content types, cache headers, and
an explicit cache invalidation strategy. Do not proxy or relay the
underlying video streams.

### 6.8 Version History

Store snapshots or equivalent reproducible version records when a
playlist is published or when a meaningful change is committed.

Users should be able to:

-   View version number and timestamp.
-   Identify who made a change.
-   Preview an earlier version.
-   Restore an earlier version.
-   Republish a restored version.

Version retention and storage quotas should be configurable.

### 6.9 ADMxTV Account Integration

Requirements:

-   Use ADMxTV Unified Authentication.
-   Use the authenticated account UID as playlist owner.
-   Enforce owner-based authorization on every private API operation.
-   Support multiple playlists per account.
-   Synchronize data across supported devices.
-   Prepare API contracts for future native clients.

The backend must never trust a client-supplied owner UID. Resolve
identity from a verified authentication token or trusted server-side
session.

## 7. User Interface Modules

Recommended navigation:

1.  Overview
2.  My Playlists
3.  Channel Library
4.  Categories
5.  Import Center
6.  Validator
7.  Published Playlists
8.  Version History
9.  Settings

### 7.1 Playlist Editor Layout

-   Top toolbar: Save, Preview, Validate, Publish.
-   Left panel: Categories and category filters.
-   Center panel: Channel list, search, sorting, bulk selection.
-   Right panel: Selected channel properties.
-   Bottom/status area: Import progress, validation results, and save
    status.

UI requirements:

-   Responsive mobile, tablet, and desktop layouts.
-   Accessible keyboard navigation and focus states.
-   Clear loading, empty, success, and error states.
-   Confirmation for destructive actions.
-   Autosave only if conflict handling and recovery are implemented.
-   No decorative controls that do not perform their advertised actions.

## 8. Recommended Technical Architecture

The existing ADMxTV Cloudflare infrastructure is a suitable starting
point.

  -----------------------------------------------------------------------
  Layer                   Recommended Technology  Responsibility
  ----------------------- ----------------------- -----------------------
  Frontend                HTML, CSS, JavaScript   Responsive Playlist
                                                  Studio

  API / Backend           Cloudflare Workers      Authenticated API and
                                                  publishing

  Database                Cloudflare D1           Playlist, channel,
                                                  category, and version
                                                  metadata

  Object Storage          Cloudflare R2           Imported files and
                                                  larger snapshots, if
                                                  needed

  Cache                   Cloudflare KV or        Published output and
                          suitable HTTP caching   low-risk cached data

  Authentication          ADMxTV Unified Auth     Identity and sessions

  Processing              Reusable JavaScript     M3U parsing,
                          module                  validation, and
                                                  generation

  Delivery                Cloudflare              HTTPS and global
                                                  delivery
  -----------------------------------------------------------------------

### 8.1 Architecture Principles

-   Keep frontend and backend responsibilities separate.
-   Build the M3U engine as a reusable module.
-   Keep API endpoints stateless where practical.
-   Use D1 for structured records and R2 only when object storage is
    beneficial.
-   Use cache selectively; do not cache private content publicly.
-   Minimize unnecessary D1 reads and writes.
-   Design for Cloudflare plan limits and verify current quotas before
    deployment.
-   Keep secrets and privileged credentials out of client-side code.

## 9. Database Design

Suggested tables:

### 9.1 `playlists`

  Field           Type      Notes
  --------------- --------- ------------------------------
  id              TEXT      Primary key
  owner_uid       TEXT      Authenticated owner
  name            TEXT      Required
  description     TEXT      Optional
  visibility      TEXT      public / unlisted / private
  status          TEXT      draft / published / disabled
  channel_count   INTEGER   Maintained count
  version         INTEGER   Current version
  created_at      INTEGER   Unix timestamp
  updated_at      INTEGER   Unix timestamp

### 9.2 `channels`

  Field          Type      Notes
  -------------- --------- --------------------
  id             TEXT      Primary key
  playlist_id    TEXT      Foreign key
  name           TEXT      Required
  stream_url     TEXT      Required
  logo_url       TEXT      Optional
  group_title    TEXT      Optional
  tvg_id         TEXT      Optional
  tvg_name       TEXT      Optional
  tvg_language   TEXT      Optional
  tvg_country    TEXT      Optional
  description    TEXT      Optional
  sort_order     INTEGER   Ordering
  enabled        INTEGER   Boolean-like value

### 9.3 `playlist_categories`

Suggested fields:

-   `id`
-   `playlist_id`
-   `name`
-   `logo_url`
-   `sort_order`
-   `created_at`

### 9.4 `playlist_versions`

Suggested fields:

-   `id`
-   `playlist_id`
-   `version_number`
-   `snapshot_key`
-   `created_at`
-   `created_by`

### 9.5 `playlist_shares`

Suggested fields:

-   `id`
-   `playlist_id`
-   `share_token_hash`
-   `access_type`
-   `expires_at`
-   `created_at`
-   `revoked_at`

### 9.6 Optional Operational Tables

Add separate tables if needed for:

-   Import jobs.
-   Validation reports.
-   Audit logs.
-   Background processing tasks.

### 9.7 Database Rules

-   Use foreign keys and appropriate indexes.
-   Enforce playlist ownership in server-side queries.
-   Use transactions for bulk imports and multi-record updates.
-   Do not rely on client-provided channel counts or ownership.
-   Define deletion behavior and retention rules.
-   Avoid storing duplicate metadata without a clear reason.

## 10. API Specification

Proposed endpoints:

  Method   Endpoint                                Purpose
  -------- --------------------------------------- -------------------------------
  POST     `/api/playlists`                        Create playlist
  GET      `/api/playlists`                        List current user's playlists
  GET      `/api/playlists/:id`                    Get playlist details
  PATCH    `/api/playlists/:id`                    Update playlist
  DELETE   `/api/playlists/:id`                    Delete playlist
  POST     `/api/playlists/:id/import`             Import M3U/M3U8
  POST     `/api/playlists/:id/channels`           Add channel
  PATCH    `/api/channels/:id`                     Update channel
  DELETE   `/api/channels/:id`                     Delete channel
  POST     `/api/playlists/:id/validate`           Validate playlist
  POST     `/api/playlists/:id/publish`            Publish playlist
  GET      `/api/playlists/:id/versions`           List versions
  POST     `/api/playlists/:id/restore/:version`   Restore version
  GET      `/p/:id/index.m3u`                      Serve published M3U
  GET      `/p/:id/index.m3u8`                     Serve published M3U8

API requirements:

-   JSON request and response formats for API routes.
-   Correct HTTP status codes.
-   Authentication middleware.
-   Server-side ownership authorization.
-   Input validation and output encoding.
-   Rate limiting.
-   Pagination for large collections.
-   Consistent error codes.
-   Request size and processing limits.
-   Idempotency or safe retry behavior for relevant operations.

Example error response:

``` json
{
  "success": false,
  "error": {
    "code": "PLAYLIST_NOT_FOUND",
    "message": "Playlist not found."
  }
}
```

## 11. Security and Privacy Requirements

Security is mandatory because imported playlists can contain arbitrary
URLs and untrusted metadata.

1.  Treat all imported playlist content as untrusted data.
2.  Never execute imported content as code.
3.  Validate URL schemes and input lengths.
4.  Protect remote imports against SSRF.
5.  Block private, loopback, link-local, reserved, and cloud metadata IP
    ranges.
6.  Revalidate redirect destinations.
7.  Apply upload size, response size, timeout, and parser resource
    limits.
8.  Enforce authentication and owner authorization server-side.
9.  Store share tokens as hashes where practical.
10. Rate-limit public and authenticated endpoints.
11. Protect against XSS, injection, and unsafe HTML rendering.
12. Use audit logs for important account and publishing actions.
13. Do not expose private playlists in public caches.
14. Do not bypass DRM, provider authentication, or other access
    controls.
15. Do not fetch or proxy stream URLs as part of ordinary playlist
    publishing.

## 12. Performance and Reliability

Initial test profiles should include playlists containing:

-   100 channels.
-   1,000 channels.
-   10,000 channels.

Requirements:

-   Paginate large channel libraries.
-   Process large imports in bounded chunks or background jobs.
-   Avoid unnecessary database reads and writes.
-   Cache public generated output with controlled invalidation.
-   Keep private data out of shared caches.
-   Preserve data integrity during imports and bulk edits.
-   Recover safely from interrupted imports.
-   Monitor API errors, publishing failures, and processing duration.

Set numeric latency and throughput targets after benchmarking on the
actual deployment plan and representative data.

## 13. Development Roadmap

### Phase 1 --- Foundation (MVP)

-   ADMxTV authentication integration.
-   Database schema and migrations.
-   Playlist CRUD.
-   Basic dashboard.
-   Channel CRUD.
-   Ownership and authorization tests.

### Phase 2 --- M3U Engine

-   M3U/M3U8 parser.
-   Generator and serializer.
-   Metadata support.
-   File import and export.
-   Category management.
-   Parser and generator tests.

### Phase 3 --- Publishing

-   Public and private publishing.
-   Stable playlist URLs.
-   Download and share controls.
-   Cache strategy and invalidation.
-   Publish/unpublish controls.

### Phase 4 --- Advanced Tools

-   Playlist validator.
-   Duplicate detection.
-   Optional stream availability checks.
-   Version history and restore.
-   Bulk operations.
-   Import reports.

### Phase 5 --- Ecosystem Expansion

-   XMLTV/EPG integration.
-   Playlist collaboration.
-   Native app integration.
-   Advanced analytics.
-   Admin control center.
-   Scheduled validation.

## 14. MVP Acceptance Criteria

The MVP is accepted when all of the following are demonstrated:

-   [ ] A user can sign in through ADMxTV authentication.
-   [ ] A user can create and manage multiple playlists.
-   [ ] Playlist ownership is enforced by the backend.
-   [ ] Users can add, edit, delete, search, and reorder channels.
-   [ ] Users can create and manage categories.
-   [ ] M3U and M3U8 files can be imported.
-   [ ] Import preview and error reports are available.
-   [ ] Valid playlists can be exported as M3U/M3U8.
-   [ ] Generated output is tested in VLC and other compatible players.
-   [ ] A user can publish a playlist and receive a URL.
-   [ ] Playlist updates are reflected at the published URL according to
    cache rules.
-   [ ] Private playlists cannot be accessed without authorization.
-   [ ] Basic validation and duplicate detection work.
-   [ ] The UI works on mobile and desktop.
-   [ ] Security tests cover ownership, SSRF, input validation, and
    cache isolation.

## 15. Developer Deliverables

The development team must provide:

1.  Complete frontend source code.
2.  Backend Worker source code.
3.  Reusable M3U/M3U8 parser and generator module.
4.  Database schema and migration files.
5.  ADMxTV authentication integration.
6.  Import and export implementation.
7.  Playlist publishing and hosting implementation.
8.  Security controls and configuration.
9.  API documentation with request/response examples.
10. Unit and integration tests.
11. Deployment configuration.
12. Environment variable documentation.
13. Developer setup and maintenance documentation.
14. Known limitations and operational runbook.

## 16. Final Technical Decisions

  Area               Decision
  ------------------ ------------------------------
  Product Name       ADMxTV Playlist Studio
  Primary Formats    M3U / M3U8
  Frontend           HTML / CSS / JavaScript
  Backend            Cloudflare Workers
  Database           Cloudflare D1
  Object Storage     Cloudflare R2, when required
  Cache              Cloudflare KV / HTTP caching
  Authentication     ADMxTV Unified Auth
  Publishing         Cloudflare Worker endpoints
  Initial Platform   Web
  Future Platforms   Mobile and Desktop

## 17. Mandatory Developer Instructions

-   Do not break the existing `index.m3u` endpoints or their consumers.
-   Build the new playlist system as a separate module.
-   Clearly separate existing platform playlists from user-generated
    playlists.
-   Do not make playlist generation dependent on the frontend.
-   Keep the parser and generator reusable by future ADMxTV
    applications.
-   Do not implement core features as non-functional UI mockups.
-   Do not trust client-supplied owner IDs.
-   Do not proxy or host the underlying video streams.
-   Respect copyright, provider permissions, DRM, and access controls.
-   Document all deployment settings and plan-dependent service limits.

## 18. Final Product Summary

**ADMxTV Playlist Studio** will be a complete user-owned IPTV playlist
management platform. Authenticated users will be able to create, import,
organize, edit, validate, export, publish, and maintain their own
M3U/M3U8 playlists.

Each playlist will have independent ownership, metadata, categories,
version history, and configurable sharing. The platform will use a
reusable M3U processing engine, secure serverless APIs, and
Cloudflare-based infrastructure. It will integrate with ADMxTV Unified
Authentication and remain compatible with common IPTV players.

**Recommended delivery strategy:** Complete Phases 1--3 first and
release a functional MVP. Add advanced validation, EPG, collaboration,
analytics, and native integrations in later releases.

------------------------------------------------------------------------

**Created By : @ABsUP**
