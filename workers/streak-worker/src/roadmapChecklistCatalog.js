/**
 * Canonical catalog of all 68 ADMxTV Engineering Standards + 12 Definition of Done items
 * (80 items total) derived from ADMxTV_Engineering_Standards_Roadmap.md v1.0.
 *
 * Initial statuses reflect real ADMxTV codebase evidence:
 * - verified: Implemented and covered by code/tests/rules in repo
 * - ready_for_review: Largely implemented; awaits admin/owner final sign-off
 * - in_progress: Partially implemented across services
 * - not_started: Planned / not yet implemented
 * - not_applicable: Managed natively by Firebase Auth, Firestore NoSQL, Cloudflare Workers, or stack
 */
import { cleanText, isSafeGitHubUrl, isValidId } from './roadmapLogic.js';

export const CHECKLIST_STATUSES = [
  'not_started',
  'in_progress',
  'ready_for_review',
  'verified',
  'not_applicable'
];

export const DEV_ALLOWED_STATUSES = [
  'not_started',
  'in_progress',
  'ready_for_review',
  'not_applicable'
];

export const CHECKLIST_CATEGORIES = [
  { id: 'performance', en: 'Performance & Speed', bn: 'পারফরম্যান্স ও স্পিড', count: 11 },
  { id: 'ux', en: 'UI/UX & Accessibility', bn: 'UI/UX ও অ্যাক্সেসিবিলিটি', count: 13 },
  { id: 'security', en: 'Security & File Protection', bn: 'সিকিউরিটি ও ফাইল প্রোটেকশন', count: 19 },
  { id: 'scalability', en: 'Scalability & Infrastructure', bn: 'স্কেলেবিলিটি ও ইনফ্রাস্ট্রাকচার', count: 11 },
  { id: 'reliability', en: 'Reliability, Testing & Monitoring', bn: 'নির্ভরযোগ্যতা, টেস্টিং ও মনিটরিং', count: 14 },
  { id: 'dod', en: 'Definition of Done', bn: 'Definition of Done (DoD)', count: 12 }
];

export const CHECKLIST_PHASES = [
  { id: 'P0', en: 'Phase 1 — Secure Foundation (P0)', bn: 'ফেজ ১ — নিরাপদ ভিত্তি (P0)' },
  { id: 'P1', en: 'Phase 2 — Core Performance & UX (P1)', bn: 'ফেজ ২ — পারফরম্যান্স ও UX (P1)' },
  { id: 'P2', en: 'Phase 3 — Production Reliability (P2)', bn: 'ফেজ ৩ — প্রোডাকশন নির্ভরযোগ্যতা (P2)' },
  { id: 'P3', en: 'Phase 4 — Growth & Scaling (P3)', bn: 'ফেজ ৪ — গ্রোথ ও স্কেলিং (P3)' },
  { id: 'DoD', en: 'Definition of Done (Release Criteria)', bn: 'Definition of Done (রিলিজ মানদণ্ড)' }
];

function std(id, code, category, phase, titleEn, titleBn, summaryEn, summaryBn, stackHint, cautionNote, defaultStatus, defaultNotes) {
  return {
    id,
    code,
    kind: category === 'dod' ? 'dod' : 'practice',
    category,
    phase,
    priority: phase,
    titleEn,
    titleBn,
    summaryEn,
    summaryBn,
    stackHint,
    cautionNote,
    defaultStatus,
    defaultNotes
  };
}

export const ENGINEERING_STANDARDS_CATALOG = [
  // ── 3. Performance & Speed (11) ──
  std('std_01', '01', 'performance', 'P3',
    'Redis Caching', 'Redis ক্যাশিং',
    'Cache frequently accessed config and stats in shared memory to lower DB queries.',
    'ঘন ঘন ব্যবহৃত ডেটা ও স্ট্যাটস ইন-মেমরি ক্যাশে রাখা।',
    'Cloudflare KV / Upstash Redis', 'Define TTL, invalidation & privacy rules; use edge cache/KV first if Redis is unnecessary.',
    'not_started', 'Currently uses Cloudflare edgeCache.js & in-isolate 60s caching; shared KV/Redis not yet added.'),
  std('std_02', '02', 'performance', 'P1',
    'Browser Caching', 'ব্রাউজার ক্যাশিং',
    'Cache static assets with Cache-Control, ETag, and versioning.',
    'স্ট্যাটিক অ্যাসেট (CSS/JS/font/image) ব্রাউজারে ক্যাশ করা।',
    'Cache-Control, ETag, SW', 'Never apply long-lived cache headers to HTML or private API responses.',
    'verified', 'Configured via _headers, edgeCache.js, Service Worker sw.js, and no-store on private/config routes.'),
  std('std_03', '03', 'performance', 'P1',
    'Debounce Search', 'ডিবাউন্স সার্চ',
    'Delay search queries 250–400ms after typing stops and guard stale responses.',
    'টাইপ থামানোর ২৫০–৪০০ms পর সার্চ রিকোয়েস্ট পাঠানো।',
    'setTimeout / AbortController', 'Prevent stale search results from overwriting newer results.',
    'in_progress', 'Applied in RoadMap (220–300ms); needs audit across WEB, TG, and Vault searches.'),
  std('std_04', '04', 'performance', 'P1',
    'Lazy-load Images', 'ইমেজ লেজি-লোডিং',
    'Defer below-the-fold thumbnails and posters until near viewport.',
    'প্রয়োজনের কাছাকাছি এলে ইমেজ লোড করা।',
    'loading="lazy" / Observer', 'Do not lazy-load above-the-fold LCP or hero images.',
    'in_progress', 'Used on channel cards and posters; audit all portal and TG gallery images.'),
  std('std_05', '05', 'performance', 'P1',
    'Convert Images to WebP', 'ইমেজ WebP কনভার্সন',
    'Encode avatars, banners, and thumbnails in WebP with safe fallbacks.',
    'অ্যাভাটার, ব্যানার ও থাম্বনেইল WebP ফরম্যাটে অপ্টিমাইজ করা।',
    'WebP / AVIF + fallback', 'Preserve quality checks and fallback formats where needed.',
    'in_progress', 'bg-cyber-hud.webp and admxtv-logo.webp exist; bulk poster conversion pending.'),
  std('std_06', '06', 'performance', 'P1',
    'API Pagination', 'API পেজিনেশন',
    'Return large datasets in bounded pages or cursors with stable sorting.',
    'বড় লিস্ট একবারে না পাঠিয়ে পেজ/কার্সার অনুযায়ী পাঠানো।',
    'Cursor Pagination', 'Always enforce a max page size and deterministic order.',
    'in_progress', 'Firestore query limits set across admin/roadmap routes; unified cursor pagination pending.'),
  std('std_07', '07', 'performance', 'P1',
    'Fix N+1 Queries', 'N+1 কুয়েরি সমাধান',
    'Batch reads and avoid per-row DB round trips on lists and profiles.',
    'তালিকার প্রতিটি রেকর্ডের জন্য আলাদা কুয়েরি চালানো বন্ধ করা।',
    'Batched reads / denormalization', 'Firestore has no SQL joins; prefer batched Promise.all reads and summary docs.',
    'ready_for_review', 'Workers load collections via batched parallel queries; audit legacy user views.'),
  std('std_08', '08', 'performance', 'P1',
    'Brotli Compression', 'Brotli কম্প্রেশন',
    'Compress text responses (HTML, CSS, JS, JSON, SVG) at CDN/edge.',
    'টেক্সট-ভিত্তিক রেসপন্স Brotli দিয়ে কম্প্রেস করা।',
    'Cloudflare Edge Brotli', 'Do not re-compress already-compressed images/videos.',
    'ready_for_review', 'Cloudflare Workers/Pages edge serves Brotli automatically; verify header audit.'),
  std('std_09', '09', 'performance', 'P1',
    'Run Independent API Calls in Parallel', 'স্বাধীন API কল সমান্তরালে চালানো',
    'Execute independent fetches together with Promise.all / allSettled.',
    'পরস্পর অনির্ভরশীল API কল একসাথে Promise.all দিয়ে চালানো।',
    'Promise.all / Promise.allSettled', 'Handle partial failures cleanly; never parallelize dependent calls.',
    'verified', 'Used consistently in roadmapRoutes.js, accountRoutes.js, adminRoutes.js, and frontend pings.'),
  std('std_10', '10', 'performance', 'P1',
    'Virtual Scrolling', 'ভার্চুয়াল স্ক্রোলিং',
    'Render only visible items in huge channel, user, and log lists.',
    'হাজার হাজার আইটেমের তালিকায় শুধু দৃশ্যমান অংশ রেন্ডার করা।',
    'TanStack Virtual / windowing', 'Keep keyboard focus and screen reader semantics intact.',
    'not_started', 'Large IPTV lists still render full DOM chunks; add windowing if list sizes spike.'),
  std('std_11', '11', 'performance', 'P1',
    'Prevent Duplicate API Requests', 'ডুপ্লিকেট API রিকোয়েস্ট রোধ',
    'Deduplicate concurrent identical reads via shared in-flight cache.',
    'একই ডেটার জন্য বারবার অপ্রয়োজনীয় রিকোয়েস্ট আটকানো।',
    'In-flight cache / Query lib', 'Isolate cache keys per auth user and invalidate on mutations.',
    'in_progress', 'Busy flags and 60s telemetry cache exist; standardize shared request dedupe.'),

  // ── 4. UI/UX & Accessibility (13) ──
  std('std_12', '12', 'ux', 'P1',
    'Skeleton Loaders', 'স্কেলিটন লোডার',
    'Show content-shaped placeholders during async dashboard and list loads.',
    'লোডিং অবস্থায় কনটেন্টের আকৃতির প্লেসহোল্ডার দেখানো।',
    'CSS Shimmer Skeletons', 'Match final card dimensions to avoid layout flicker.',
    'in_progress', 'Add shimmer skeletons across RoadMap, CheckList, and Profile panels.'),
  std('std_13', '13', 'ux', 'P1',
    'Optimistic UI', 'অপ্টিমিস্টিক UI',
    'Reflect safe reversible actions immediately with rollback on server error.',
    'সার্ভার নিশ্চিত হওয়ার আগেই রিভার্সিবল আপডেট দেখানো ও ব্যর্থ হলে রোলব্যাক।',
    'State rollback pattern', 'Avoid blind optimism for payments or irreversible deletes.',
    'in_progress', 'Used on favorites/toggles; extend explicit rollback feedback to checklist updates.'),
  std('std_14', '14', 'ux', 'P1',
    'Prevent Layout Shifts', 'লেআউট শিফট (CLS) রোধ',
    'Reserve fixed aspect ratios and stable space for images, badges, and ads.',
    'ইমেজ ও কার্ড লোডের সময় লেআউট লাফানো বন্ধ করা।',
    'aspect-ratio / min-height', 'Measure Core Web Vitals CLS on mobile and desktop.',
    'in_progress', 'Verify explicit dimensions on channel posters, hero cards, and dynamic ad slots.'),
  std('std_15', '15', 'ux', 'P1',
    'Responsive Layouts', 'রেস্পন্সিভ লেআউট',
    'Adapt fluidly across mobile, tablet, TV, and desktop breakpoints.',
    'মোবাইল, ট্যাবলেট ও ডেস্কটপে সুন্দরভাবে খাপ খাওয়ানো।',
    'CSS Grid / Flex / breakpoints', 'Maintain 44–48px touch targets on interactive controls.',
    'ready_for_review', 'Responsive layouts implemented in WEB, TG, and IPSTV RoadMap CSS.'),
  std('std_16', '16', 'ux', 'P1',
    'Proper Empty States', 'সঠিক এম্পটি স্টেট',
    'Display clear guidance and next action when lists or searches are empty.',
    'ডেটা না থাকলে পরিষ্কার বার্তা ও পরবর্তী অ্যাকশন দেখানো।',
    'Empty Card + CTA', 'Never show blank panels without explanation.',
    'ready_for_review', 'RoadMap, Vault, and CheckList include descriptive empty states with seed/reset actions.'),
  std('std_17', '17', 'ux', 'P1',
    'Smooth Page Transitions', 'স্মুথ পেজ ট্রানজিশন',
    'Use subtle, GPU-friendly transitions between tabs, views, and modals.',
    'পেজ, ট্যাব ও মোডাল পরিবর্তনে হালকা ট্রানজিশন ব্যবহার।',
    'CSS transform / opacity', 'Respect prefers-reduced-motion automatically.',
    'ready_for_review', 'Restrained CSS transitions applied; keep 60fps on low-end mobile devices.'),
  std('std_18', '18', 'ux', 'P1',
    'Error States with Retry', 'রিট্রাইসহ এরর স্টেট',
    'Show clear user-friendly failure messages with retry action and backoff.',
    'API বা নেটওয়ার্ক ব্যর্থ হলে পরিষ্কার বার্তা ও পুনরায় চেষ্টার বাটন।',
    'Inline Alert + Retry', 'Do not expose raw stack traces or secrets in errors.',
    'in_progress', 'Toasts exist across portals; add explicit retry buttons on every panel load failure.'),
  std('std_19', '19', 'ux', 'P1',
    'Button Interaction Feedback', 'বাটন ইন্টারঅ্যাকশন ফিডব্যাক',
    'Provide loading, disabled, success, and failure states on actions.',
    'ক্লিকের পর লোডিং, ডিজেবল ও সফল/ব্যর্থ অবস্থা দেখানো।',
    'Pending guard + Toast', 'Disable submit buttons during in-flight writes to prevent double submits.',
    'in_progress', 'Enforce pending/disabled state on all CheckList, Release, and Auth forms.'),
  std('std_20', '20', 'ux', 'P1',
    'Shared Design Tokens', 'শেয়ারড ডিজাইন টোকেন',
    'Centralize color, typography, spacing, radius, and shadow CSS variables.',
    'রং, ফন্ট, স্পেসিং ও রেডিয়াস CSS ভ্যারিয়েবলে একত্র রাখা।',
    'CSS Custom Properties', 'Use tokens instead of hardcoded hex strings.',
    'ready_for_review', 'IPSTV styles.css and roadmap.css share unified CSS custom properties.'),
  std('std_21', '21', 'ux', 'P1',
    'Improve Colour Contrast', 'কালার কনট্রাস্ট উন্নয়ন',
    'Meet WCAG 2.2 AA contrast (>=4.5:1 normal, >=3:1 large text).',
    'টেক্সট ও ব্যাকগ্রাউন্ডের মধ্যে পর্যাপ্ত কনট্রাস্ট বজায় রাখা।',
    'WCAG 2.2 AA', 'Never convey status solely by color; include labels/icons.',
    'in_progress', 'Status badges pair icons + text; audit muted slate text on dark cards.'),
  std('std_22', '22', 'ux', 'P1',
    'Keyboard Navigation', 'কীবোর্ড নেভিগেশন',
    'Ensure logical tab order, visible focus outlines, and Escape dialog close.',
    'সম্পূর্ণ ইন্টারফেস কীবোর্ড দিয়ে ব্যবহারযোগ্য রাখা।',
    'Semantic HTML / ARIA / Focus', 'Use real button/select elements; test Kanban move alternatives.',
    'ready_for_review', 'Kanban has button moves alongside drag-drop; forms use semantic labels & tab order.'),
  std('std_23', '23', 'ux', 'P1',
    'Respect Reduced Motion', 'Reduced Motion মানা',
    'Honor OS prefers-reduced-motion media query across animations.',
    'OS-এর reduced-motion সেটিংস অনুযায়ী অ্যানিমেশন কমানো।',
    '@media (prefers-reduced-motion)', 'Disable continuous pulse/glow animations when requested.',
    'verified', 'Verified in roadmap.css, styles.css, interactiveSvg.js, liveSvg.js, and office3dScript.js.'),
  std('std_24', '24', 'ux', 'P1',
    'Preserve Scroll Position', 'স্ক্রোল অবস্থান সংরক্ষণ',
    'Restore previous scroll position when returning from modals or filters.',
    'ফিল্টার বা ডিটেইল ভিউ থেকে ফেরার সময় স্ক্রোল অবস্থান ধরে রাখা।',
    'Scroll restore state', 'Reset scroll safely when active filter or dataset changes drastically.',
    'in_progress', 'CheckList preserves scroll position across modal edits and language toggles.'),

  // ── 5.1 Authentication & Application Security (12) ──
  std('std_25', '25', 'security', 'P0',
    'Argon2id Password Hashing', 'Argon2id পাসওয়ার্ড হ্যাশিং',
    'Use Argon2id for self-managed password hashing (never plaintext).',
    'নিজস্ব পাসওয়ার্ড সিস্টেমে Argon2id হ্যাশিং ব্যবহার।',
    'Firebase Authentication', 'Firebase Auth handles password hashing; do not duplicate custom password storage.',
    'not_applicable', 'Managed natively by Firebase Authentication — no custom password hashes stored.'),
  std('std_26', '26', 'security', 'P0',
    'Keep API Keys on the Server', 'API কী সার্ভারে রাখা',
    'Store secrets only in Worker Secrets/env; zero secrets in frontend bundles.',
    'Bot Token, Gemini API key ও credentials কখনো ফ্রন্টএন্ডে না রাখা।',
    'Cloudflare Worker Secrets', 'Never log tokens or commit secrets; rotate if exposed.',
    'verified', 'Verified by unit tests: TELEGRAM_BOT_TOKEN, GEMINI_API_KEY & service account stay server-only.'),
  std('std_27', '27', 'security', 'P0',
    'Role-Based Access Control (RBAC)', 'রোল-ভিত্তিক অ্যাক্সেস কন্ট্রোল (RBAC)',
    'Enforce role and capability permissions strictly on backend endpoints.',
    'সার্ভার সাইডে প্রতিটি অ্যাকশনের আগে রোল ও পারমিশন যাচাই করা।',
    'ROLE_CAPABILITIES matrix', 'Hiding UI buttons is not security; always enforce in Worker routes.',
    'verified', 'owner/admin/moderator/developer/analyst enforced server-side incl. roadmap:verify split.'),
  std('std_28', '28', 'security', 'P0',
    'Prevent SQL Injection', 'SQL ইনজেকশন প্রতিরোধ',
    'Use parameterized queries (for SQL) or strict rules/validation (NoSQL).',
    'ইউজার ইনপুট কখনো সরাসরি কুয়েরি স্ট্রাকচারে না বসানো।',
    'Firestore Security Rules', 'ADMxTV uses Firestore NoSQL — enforce Security Rules & sanitizeDocPath.',
    'not_applicable', 'Firestore is NoSQL; protected by default-deny firestore.rules and sanitizeDocPath().'),
  std('std_29', '29', 'security', 'P0',
    'API Rate Limiting', 'API রেট লিমিটিং',
    'Throttle abuse-prone routes (auth, linking, support, public endpoints).',
    'Brute force ও স্প্যাম রোধে API রিকোয়েস্ট লিমিট করা।',
    'Firestore Tx / CF Rate Limit', 'Handle proxy IP headers safely and return HTTP 429.',
    'verified', 'Implemented via Firestore transactions (identityRateLimits, supportRoutes, check-in limit).'),
  std('std_30', '30', 'security', 'P0',
    'Configure Secure Cookies', 'সিকিউর কুকি কনফিগারেশন',
    'Set HttpOnly, Secure, SameSite attributes on session cookies if used.',
    'সেশন কুকিতে HttpOnly, Secure, SameSite অ্যাট্রিবিউট ব্যবহার।',
    'Bearer Token + Secure Flags', 'Applies whenever cookie sessions are added; match CSRF policy.',
    'not_applicable', 'Auth currently uses Firebase ID Bearer tokens; re-activate if session cookies are introduced.'),
  std('std_31', '31', 'security', 'P0',
    'CSRF Protection', 'CSRF সুরক্ষা',
    'Protect state-changing endpoints via origin allowlists, SameSite, or CSRF tokens.',
    'অন্য সাইট থেকে অননুমোদিত রিকোয়েস্ট পাঠানো প্রতিরোধ।',
    'Origin Allowlist + Bearer', 'Bearer header auth resists classic cookie CSRF; verify Origin/CORS strictly.',
    'ready_for_review', 'Strict CORS origin allowlist enforced across ipxtv, axtv, and ipstv health endpoint.'),
  std('std_32', '32', 'security', 'P0',
    'Content Security Policy (CSP)', 'কনটেন্ট সিকিউরিটি পলিসি (CSP)',
    'Restrict allowed script, frame, style, and resource origins via headers.',
    'XSS প্রতিরোধে CSP রেসপন্স হেডার প্রয়োগ।',
    'HTTP CSP Headers', 'Test strict script-src policies in Report-Only before tightening.',
    'verified', 'Active on admin-worker (frame-ancestors none, base-uri self, object-src none) and TG WebApp.'),
  std('std_33', '33', 'security', 'P0',
    'Validate Inputs on the Server', 'সার্ভারে ইনপুট ভ্যালিডেশন',
    'Validate types, lengths, IDs, URLs, and business rules on every Worker route.',
    'ক্লায়েন্ট সাইডের পাশাপাশি সার্ভারে সব ইনপুট যাচাই করা।',
    'Pure Validators + Allowlists', 'Pair validation with authorization and safe HTML output escaping.',
    'verified', 'Implemented in roadmapLogic.js, roadmapChecklistCatalog.js, accountRoutes.js & adminRoutes.js.'),
  std('std_34', '34', 'security', 'P0',
    'Rotate Refresh Tokens', 'রিফ্রেশ টোকেন রোটেশন',
    'Rotate and revoke refresh tokens on reuse in custom auth systems.',
    'কাস্টম অথ সিস্টেমে রিফ্রেশ টোকেন রোটেট ও বাতিল করা।',
    'Firebase Auth Lifecycle', 'Do not re-implement token rotation when Firebase Auth manages it.',
    'not_applicable', 'Managed natively by Firebase Authentication SDK & Google Identity tokens.'),
  std('std_35', '35', 'security', 'P0',
    'Single-use Password Reset Links', 'একবার ব্যবহারযোগ্য রিসেট/লিংক টোকেন',
    'Hash tokens, expire quickly, and consume atomically exactly once.',
    'টোকেন হ্যাশ করে, মেয়াদ দিয়ে ও একবারই ব্যবহারযোগ্য রাখা।',
    'SHA-256 + Tx Consumption', 'Revoke linked sessions after critical recovery events.',
    'verified', 'Implemented in telegramLinkTokens (SHA-256 hash, expiry, single-use transaction) + Firebase reset.'),
  std('std_36', '36', 'security', 'P0',
    'Force HTTPS Everywhere', 'সর্বত্র HTTPS বাধ্যতামূলক',
    'Serve all production apps and APIs strictly over TLS/HTTPS.',
    'সব প্রোডাকশন ট্র্যাফিক HTTPS/TLS-এ পরিচালনা করা।',
    'Cloudflare TLS / HSTS', 'Confirm all subdomains support HTTPS before enabling HSTS preload.',
    'verified', 'All workers.dev, pages.dev, GitHub links, and VAST URLs strictly enforce https://.'),

  // ── 5.2 Secure File Upload & Storage (7) ──
  std('std_37', '37', 'security', 'P0',
    'Verify the Real File Type', 'ফাইলের আসল ধরন যাচাই',
    'Validate magic bytes / content signatures instead of file extensions.',
    'এক্সটেনশন নয়, ফাইল কনটেন্ট (magic bytes) দেখে ফরম্যাট যাচাই।',
    'Magic Bytes / MIME Parser', 'Never trust client-supplied Content-Type headers alone.',
    'not_started', 'Apply before enabling user-uploaded avatars, screenshots, or Vault media uploads.'),
  std('std_38', '38', 'security', 'P0',
    'Generate Random Filenames', 'র‍্যান্ডম ফাইলনেম তৈরি',
    'Assign UUIDv4/crypto-random storage keys to uploaded files.',
    'আপলোড করা ফাইলের জন্য নিরাপদ র‍্যান্ডম স্টোরেজ নাম তৈরি।',
    'crypto.randomUUID()', 'Store sanitized original filename separately as metadata only.',
    'in_progress', 'Snapshot/migration IDs use crypto randomness; enforce on future R2 object uploads.'),
  std('std_39', '39', 'security', 'P0',
    'Isolate File Storage', 'ফাইল স্টোরেজ আলাদা রাখা',
    'Store uploaded objects outside app runtime inside private object buckets.',
    'আপলোড ফাইল অ্যাপ সার্ভার থেকে আলাদা প্রাইভেট বাকেটে রাখা।',
    'Private Cloudflare R2 / S3', 'Avoid public buckets; verify CORS and signed URL scopes.',
    'not_started', 'Vault currently uses Telegram encrypted storage; evaluate private R2 bucket for media.'),
  std('std_40', '40', 'security', 'P0',
    'Re-encode Uploaded Images', 'আপলোড করা ইমেজ রি-এনকোড',
    'Decode and re-encode images to strip metadata and trailing payloads.',
    'অপ্রয়োজনীয় মেটাডেটা বাদ দিতে ইমেজ পুনরায় এনকোড করা।',
    'Sharp / Image Pipeline', 'Keep decoders patched and enforce pixel/dimension caps.',
    'not_started', 'Required before allowing user-supplied profile images or banner uploads.'),
  std('std_41', '41', 'security', 'P0',
    'File Size & Processing Limits', 'ফাইল সাইজ ও প্রসেসিং লিমিট',
    'Enforce strict max bytes, dimensions, body limits, and timeouts.',
    'বড় ফাইল বা image bomb ঠেকাতে সাইজ ও মেমোরি লিমিট দেওয়া।',
    'MAX_BODY_BYTES + caps', 'Apply both upload size limits and downstream parser limits.',
    'in_progress', 'MAX_BODY_BYTES (32KB) active on ipxtv JSON routes; add media upload caps when enabled.'),
  std('std_42', '42', 'security', 'P0',
    'Malware Scanning & File Safety', 'ম্যালওয়্যার স্ক্যানিং ও ফাইল নিরাপত্তা',
    'Quarantine and scan untrusted uploads and guard archive expansion.',
    'ঝুঁকিপূর্ণ ফাইল স্ক্যান ও archive bomb থেকে সুরক্ষা।',
    'AV Scan + Quarantine', 'Keep scanners updated and isolate archive extraction.',
    'not_started', 'Needed if user document/archive upload endpoints are introduced.'),
  std('std_43', '43', 'security', 'P0',
    'Private Storage & Ownership Verification', 'প্রাইভেট স্টোরেজ ও মালিকানা যাচাই',
    'Authorize every file download by checking user ownership/RBAC.',
    'প্রতিটি প্রাইভেট ফাইল অ্যাক্সেসে মালিকানা ও রোল যাচাই করা।',
    'Short-lived Signed URLs', 'Knowing a UUID alone must never grant file access.',
    'in_progress', 'Firestore/Vault files are server-authorized; apply to R2 signed URLs if adopted.'),

  // ── 6. Scalability & Infrastructure (11) ──
  std('std_44', '44', 'scalability', 'P3',
    'Horizontal Scaling', 'হরিজন্টাল স্কেলিং',
    'Scale across multiple stateless instances when measured load rises.',
    'ট্রাফিক বাড়লে একাধিক ইনস্ট্যান্সে ওয়ার্কলোড ভাগ করা।',
    'Cloudflare Global Edge', 'Verify shared state and DB limits under scale.',
    'verified', 'Cloudflare Workers run globally distributed across edge PoPs automatically.'),
  std('std_45', '45', 'scalability', 'P3',
    'Background Job Queue', 'ব্যাকগ্রাউন্ড জব কিউ',
    'Offload slow backups, bulk notifications, and processing from HTTP path.',
    'ভারী কাজ মূল API রিকোয়েস্ট থেকে সরিয়ে কিউতে চালানো।',
    'Cloudflare Queues', 'Plan idempotency, retry limits, and DLQ handling.',
    'not_started', 'Evaluate Cloudflare Queues for bulk Telegram alerts and automated Vault exports.'),
  std('std_46', '46', 'scalability', 'P3',
    'Stateless Architecture', 'স্টেটলেস আর্কিটেকচার',
    'Keep durable state in Firestore/shared storage, never in process memory.',
    'ইনস্ট্যান্সের লোকাল মেমোরিতে স্থায়ী ইউজার স্টেট না রাখা।',
    'Firestore + signed JWTs', 'Short ephemeral caches (60s telemetry) are fine if rebuildable.',
    'verified', 'All user/admin/roadmap state lives in Firestore; only short TTL read caches stay in isolate.'),
  std('std_47', '47', 'scalability', 'P3',
    'Load Balancing', 'লোড ব্যালেন্সিং',
    'Distribute traffic across healthy backends with failover checks.',
    'একাধিক ব্যাকএন্ডের মধ্যে ট্রাফিক ভাগ করে দেওয়া।',
    'Cloudflare Anycast Edge', 'Pair with health checks (/__edge-health, /health).',
    'verified', 'Managed by Cloudflare Anycast routing with active Worker health probes.'),
  std('std_48', '48', 'scalability', 'P3',
    'Circuit Breakers', 'সার্কিট ব্রেকার',
    'Pause calls to repeatedly failing external APIs to prevent cascades.',
    'কোনো বাইরের API বারবার ফেল করলে সাময়িক ব্রেক দেওয়া।',
    'Open/Half-Open/Closed', 'Add fallback states for Telegram Bot & Gemini API outages.',
    'not_started', 'Currently uses timeouts and graceful fallback; full circuit breaker state not yet built.'),
  std('std_49', '49', 'scalability', 'P3',
    'Idempotency Keys', 'আইডেমপোটেন্সি কী',
    'Prevent duplicate effects when retried mutations hit the backend.',
    'একই রিকোয়েস্ট পুনরায় এলেও ডুপ্লিকেট এফেক্ট আটকানো।',
    'migrationEngine idempotencyKey', 'Scope keys per user/action and persist committed outcomes.',
    'verified', 'Implemented in account migrationEngine.js (idempotencyKey + idempotentReplay) & checklist bootstrap.'),
  std('std_50', '50', 'scalability', 'P3',
    'Autoscaling', 'অটোস্কেলিং',
    'Scale compute dynamically with demand on self-managed workloads.',
    'চাহিদা অনুযায়ী কম্পিউট ক্যাপাসিটি বাড়ানো বা কমানো।',
    'Cloudflare Workers Serverless', 'No manual autoscaler needed on serverless edge Workers.',
    'not_applicable', 'Cloudflare Workers auto-scale transparently without managed containers.'),
  std('std_51', '51', 'scalability', 'P3',
    'Database Read Replicas', 'ডেটাবেস রিড রেপ্লিকা',
    'Route heavy read traffic to replicas in relational SQL deployments.',
    'SQL ডেটাবেসে রিড লোড ভাগ করতে রেপ্লিকা ব্যবহার।',
    'Firestore Multi-region', 'Traditional SQL read replicas do not apply directly to Firestore.',
    'not_applicable', 'ADMxTV uses Cloud Firestore (managed NoSQL replication); not a SQL read-replica setup.'),
  std('std_52', '52', 'scalability', 'P3',
    'Object Storage', 'অবজেক্ট স্টোরেজ',
    'Store large files, backups, and media outside primary DB.',
    'বড় ফাইল ও ব্যাকআপ ডেটাবেসের বাইরে অবজেক্ট স্টোরেজে রাখা।',
    'Cloudflare R2 / Telegram Vault', 'Define encryption, lifecycle, and retention rules.',
    'in_progress', 'Encrypted Telegram Vault active; add R2 lifecycle policy when media grows.'),
  std('std_53', '53', 'scalability', 'P3',
    'Database Partitioning', 'ডেটাবেস পার্টিশনিং',
    'Partition massive historical log/analytics tables by query pattern.',
    'বড় হিস্টোরিক্যাল লগ ও অ্যানালিটিক্স ডেটা ভাগ করে রাখা।',
    'TTL / Collection Buckets', 'Do not over-partition small collections unnecessarily.',
    'not_started', 'Revisit time-bucketed collections once auditLogs exceeds 100k documents.'),
  std('std_54', '54', 'scalability', 'P3',
    'Backpressure', 'ব্যাকপ্রেশার',
    'Shed or cap load when queues, concurrency, or downstream DB saturate.',
    'অতিরিক্ত লোডে সিস্টেম ক্র্যাশ ঠেকাতে ট্রাফিক নিয়ন্ত্রণ।',
    'Concurrency & Queue limits', 'Return clear retryable errors (429/503) to clients.',
    'not_started', 'Add concurrency caps if bulk dispatch or ingestion jobs are added.'),

  // ── 7. Reliability, Testing & Monitoring (14) ──
  std('std_55', '55', 'reliability', 'P0',
    'Automated Backups', 'অটোমেটেড ব্যাকআপ',
    'Regularly back up critical DB records and practice restore drills.',
    'গুরুত্বপূর্ণ ডেটার নিয়মিত এনক্রিপ্টেড ব্যাকআপ ও রিস্টোর পরীক্ষা।',
    'Telegram Vault + Firestore Export', 'A backup is only valid after verifying a restore drill.',
    'in_progress', 'Manual encrypted Vault & RoadMap SHA-256 snapshots active; schedule automated exports + restore drill.'),
  std('std_56', '56', 'reliability', 'P2',
    'Structured Logging', 'স্ট্রাকচার্ড লগিং',
    'Emit structured JSON logs (timestamp, severity, action, actor, code).',
    'নির্দিষ্ট ফরম্যাটে অডিট ও সিস্টেম লগ সংরক্ষণ।',
    'auditLogs + JSON events', 'Never log passwords, tokens, secrets, or sensitive PII.',
    'in_progress', 'auditLogs captures structured actor/action/target; standardize requestId JSON logs across Workers.'),
  std('std_57', '57', 'reliability', 'P2',
    'OpenTelemetry Tracing', 'OpenTelemetry ট্রেসিং',
    'Trace requests end-to-end across frontend, Workers, cache, and DB.',
    'Frontend → Worker → Firestore রিকোয়েস্ট জার্নি ট্রেস করা।',
    'Cloudflare Tracing / OTel', 'Use sampling and redact sensitive headers/params.',
    'not_started', 'Not yet configured; add Cloudflare Workers Observability / OTel sampling when needed.'),
  std('std_58', '58', 'reliability', 'P2',
    'API Timeouts', 'API টাইমআউট',
    'Set explicit AbortController timeouts on all external network calls.',
    'সব এক্সটার্নাল API কলে নির্দিষ্ট টাইমআউট সেট করা।',
    'AbortController', 'A write timeout does not guarantee the write failed remotely.',
    'verified', 'Applied across roadmapRoutes, adminRoutes, telegramBot, supportRoutes, vaultRouter & frontend.'),
  std('std_59', '59', 'reliability', 'P2',
    'Integration Tests', 'ইন্টিগ্রেশন টেস্ট',
    'Test auth, linking, RBAC, CORS, and RoadMap flows end-to-end.',
    'একাধিক মডিউল একসাথে সঠিকভাবে কাজ করছে কি না পরীক্ষা।',
    'node --test suite', 'Use isolated test data and never hit production secrets.',
    'verified', '80+ automated Node tests pass across streak-worker, admin-worker, homepage-worker & pages-site.'),
  std('std_60', '60', 'reliability', 'P2',
    'Automated Rollbacks', 'অটোমেটেড রোলব্যাক',
    'Roll back failed deployments automatically when health checks fail.',
    'ডিপ্লয়মেন্ট হেলথ চেক ফেল করলে আগের স্টেবল ভার্সনে ফেরা।',
    'GitHub Actions + CF Rollback', 'Ensure schema/rules changes remain backward-compatible.',
    'in_progress', 'Release pipeline tracks rollback checklists; automate post-deploy health gate rollback.'),
  std('std_61', '61', 'reliability', 'P2',
    'Monitor p95 API Latency', 'p95 API লেটেন্সি মনিটরিং',
    'Track p50/p95/p99 latency, error rate, and throughput together.',
    'API রেসপন্স সময়ের p95/p99 ও এরর রেট পর্যবেক্ষণ।',
    'Cloudflare Workers Analytics', 'Watch slow tail latency alongside average response time.',
    'not_started', 'Live probes measure point latency; enable p95 dashboard alerts in Cloudflare Analytics.'),
  std('std_62', '62', 'reliability', 'P2',
    'Retry with Exponential Backoff', 'এক্সপোনেনশিয়াল ব্যাকঅফ রিট্রাই',
    'Retry transient failures with exponential delay, jitter, and max tries.',
    'সাময়িক ত্রুটিতে সময় বাড়িয়ে নিরাপদ রিট্রাই করা।',
    'Retry + Jitter', 'Only retry idempotent/safe operations; never retry 4xx errors.',
    'not_started', 'Standardize shared retry-with-jitter helper for Telegram API & telemetry sync.'),
  std('std_63', '63', 'reliability', 'P2',
    'Graceful Shutdown', 'গ্রেসফুল শাটডাউন',
    'Drain in-flight requests cleanly before process exit.',
    'সার্ভার বন্ধের আগে চলমান রিকোয়েস্ট নিরাপদে শেষ করা।',
    'Cloudflare Workers Lifecycle', 'Serverless edge isolates handle drain lifecycle natively.',
    'not_applicable', 'Managed serverless runtime (Cloudflare Workers) handles isolate lifecycle.'),
  std('std_64', '64', 'reliability', 'P2',
    'React Error Boundaries', 'এরর বাউন্ডারি (UI Isolation)',
    'Isolate widget render failures so one bug never breaks the whole console.',
    'একটি উইজেটের এররে যেন পুরো ড্যাশবোর্ড ভেঙে না যায়।',
    'Try/Catch + Fallback Panels', 'Vanilla JS portal uses try/catch guards instead of React class boundaries.',
    'not_applicable', 'ADMxTV Admin Portal uses vanilla ES modules (no React); use module try/catch fallback UI.'),
  std('std_65', '65', 'reliability', 'P2',
    'Dead-Letter Queue (DLQ)', 'ডেড-লেটার কিউ (DLQ)',
    'Quarantine repeatedly failing async jobs for inspection and safe redrive.',
    'বারবার ব্যর্থ জব আলাদা কিউতে রেখে পর্যালোচনা করা।',
    'Cloudflare Queues DLQ', 'Alert on DLQ growth and record failure reasons.',
    'not_started', 'Implement alongside Cloudflare Queues adoption (#45).'),
  std('std_66', '66', 'reliability', 'P2',
    'Uptime Monitoring & Alerts', 'আপটাইম মনিটরিং ও অ্যালার্ট',
    'Probe critical endpoints continuously and alert before users report.',
    'ডাউনটাইম হলে ইউজার রিপোর্টের আগেই অ্যালার্ট পাওয়া।',
    '/__edge-health + Better Stack', 'Route alerts to Telegram with deduplication.',
    'in_progress', 'Internal /__edge-health, /health & live SVGs active; attach external Better Stack/UptimeRobot alerts.'),
  std('std_67', '67', 'reliability', 'P2',
    'Version Database Migrations', 'ভার্সনড ডেটাবেস রুলস ও মাইগ্রেশন',
    'Keep Firestore rules, indexes, and data migrations under Git control.',
    'Firestore rules, indexes ও মাইগ্রেশন গিট ভার্সন কন্ট্রোলে রাখা।',
    'firestore.rules in Git', 'Review backward compatibility before deploying rule updates.',
    'verified', 'firestore.rules, wrangler.toml, and roadmap seed schemas version-controlled in repo.'),
  std('std_68', '68', 'reliability', 'P2',
    'Load Testing', 'লোড টেস্টিং',
    'Benchmark capacity, p95 latency, and failure limits safely before peaks.',
    'পিক ট্রাফিকের আগে ক্যাপাসিটি ও বটলনেক পরীক্ষা।',
    'k6 / Artillery / Locust', 'Run only against approved staging environments, never unapproved prod.',
    'not_started', 'Create safe k6 smoke script targeting staging /health and /public-config endpoints.'),

  // ── 10. Definition of Done — 12 Engineering Acceptance Criteria ──
  std('dod_01', 'DoD-01', 'dod', 'DoD',
    'Requirements Documented', 'রিকোয়ারমেন্ট ও আচরণ নথিভুক্ত',
    'Requirement and expected feature behavior are documented before shipping.',
    'ফিচারের প্রয়োজনীয়তা ও প্রত্যাশিত আচরণ ডকুমেন্ট করা হয়েছে।',
    'PRD / Spec / Plan', 'Keep PRDs and RoadMap notes synced with deployed behavior.',
    'ready_for_review', 'RoadMap & Account PRDs tracked; enforce for every release PR.'),
  std('dod_02', 'DoD-02', 'dod', 'DoD',
    'Server-side Auth & Authorization Verified', 'সার্ভারে Auth ও Permission যাচাই',
    'Authentication and authorization are checked on the server for every action.',
    'প্রতিটি প্রোটেক্টেড অ্যাকশনের আগে সার্ভারে Auth ও RBAC যাচাই।',
    'Worker JWT + RBAC', 'Never rely solely on client-side checks.',
    'verified', 'Verified across accountRoutes, adminRoutes, and roadmapRoutes.'),
  std('dod_03', 'DoD-03', 'dod', 'DoD',
    'Input Validation & Error Handling', 'ইনপুট ভ্যালিডেশন ও এরর হ্যান্ডলিং',
    'Inputs are validated server-side with safe, actionable error responses.',
    'ইনপুট ভ্যালিডেশন এবং নিরাপদ এরর হ্যান্ডলিং রয়েছে।',
    'Validators + HTTP codes', 'No raw stack traces or secret echoes in errors.',
    'verified', 'Enforced by pure validation modules across all Worker routes.'),
  std('dod_04', 'DoD-04', 'dod', 'DoD',
    'Loading, Success, Empty & Failure States', 'লোডিং, সফল, ফাঁকা ও ব্যর্থ স্টেট',
    'All applicable UI states are present and predictable.',
    'প্রযোজ্য সব ক্ষেত্রে Loading, Success, Empty ও Failure স্টেট আছে।',
    'UI States Checklist', 'Verify retry path when requests fail.',
    'in_progress', 'Audit every IPSTV & WEB panel to ensure complete 4-state coverage.'),
  std('dod_05', 'DoD-05', 'dod', 'DoD',
    'Mobile, Tablet & Desktop Tested', 'মোবাইল, ট্যাবলেট ও ডেস্কটপ পরীক্ষা',
    'Responsive layouts checked across phone, tablet, and desktop widths.',
    'মোবাইল, ট্যাবলেট ও ডেস্কটপ লেআউট পরীক্ষা করা হয়েছে।',
    'Responsive QA', 'Confirm zero horizontal overflow and >=44px touch targets.',
    'in_progress', 'Check CSS breakpoints after every new RoadMap / CheckList feature.'),
  std('dod_06', 'DoD-06', 'dod', 'DoD',
    'Keyboard & Reduced-Motion Accessibility', 'কীবোর্ড ও Reduced-Motion অ্যাক্সেসিবিলিটি',
    'Keyboard tab order, focus visibility, ARIA labels, and reduced-motion honored.',
    'কীবোর্ড ব্যবহারযোগ্যতা ও reduced-motion নীতি মানা হয়েছে।',
    'WCAG / A11y', 'Ensure status badges include text/icon, not color alone.',
    'ready_for_review', 'Reduced-motion active globally; verify tab order in new modals.'),
  std('dod_07', 'DoD-07', 'dod', 'DoD',
    'No Sensitive Data or Secrets Exposed', 'কোনো গোপন তথ্য বা টোকেন প্রকাশ হয় না',
    'Zero API keys, bot tokens, or private keys in frontend code or responses.',
    'ফ্রন্টএন্ড বা JSON রেসপন্সে কোনো গোপন কী বা টোকেন নেই।',
    'Secret Scan / Tests', 'Verified via automated test assertions on frontend modules.',
    'verified', 'Automated tests assert zero leaked tokens/keys in public assets and responses.'),
  std('dod_08', 'DoD-08', 'dod', 'DoD',
    'Automated Tests Passing', 'প্রয়োজনীয় টেস্ট পাস করেছে',
    'Unit and integration tests pass before merging or deploying.',
    'ইউনিট ও ইন্টিগ্রেশন টেস্ট সফলভাবে পাস করেছে।',
    'node --test', 'Keep critical flows (auth, RBAC, CORS, checklist) covered.',
    'verified', 'Node test suite runs cleanly across all Workers and pages-site build.'),
  std('dod_09', 'DoD-09', 'dod', 'DoD',
    'Logs & Monitoring Observability', 'লগ ও মনিটরিং পর্যবেক্ষণযোগ্যতা',
    'Critical events, errors, and admin changes emit auditable logs/alerts.',
    'প্রয়োজনীয় ইভেন্ট লগ ও মনিটরিং অ্যালার্টে যুক্ত রয়েছে।',
    'auditLogs + Telegram', 'Exclude passwords, tokens, and unnecessary PII.',
    'in_progress', 'auditLogs + Telegram Vault active; add p95 metrics & external uptime alerts.'),
  std('dod_10', 'DoD-10', 'dod', 'DoD',
    'Performance Regression Checked', 'পারফরম্যান্স রিগ্রেশন পরীক্ষা',
    'Bundle weight, API calls, and CLS/LCP checked before release.',
    'রিলিজের আগে পারফরম্যান্স ও নেটওয়ার্ক রিগ্রেশন পরীক্ষা করা হয়েছে।',
    'Core Web Vitals / Metrics', 'Verify caching and parallel fetches stay intact.',
    'not_started', 'Add lightweight bundle & latency baseline check before major releases.'),
  std('dod_11', 'DoD-11', 'dod', 'DoD',
    'Deployment & Rollback Impact Reviewed', 'ডিপ্লয়মেন্ট ও রোলব্যাক প্রভাব যাচাই',
    'Rollback plan, rules compatibility, and backup snapshot reviewed.',
    'রোলব্যাক পরিকল্পনা ও ডিপ্লয়মেন্ট প্রভাব বিবেচনা করা হয়েছে।',
    'Release Pipeline', 'Confirm Vault snapshot exists before high-risk migrations.',
    'in_progress', 'Release modal includes rollback checklist; verify before each production push.'),
  std('dod_12', 'DoD-12', 'dod', 'DoD',
    'Documentation Updated', 'ডকুমেন্টেশন আপডেট করা হয়েছে',
    'RoadMap feed, changelogs, and user/operator notes reflect the change.',
    'সংশ্লিষ্ট ডকুমেন্টেশন ও চেঞ্জলগ আপডেট করা হয়েছে।',
    'GitHub Roadmap Sync', 'Auto-sync /RoadMap/ metadata on code push.',
    'ready_for_review', 'Automated roadmap-sync.yml updates /RoadMap/; keep internal docs current.')
];

export function getCatalogItemById(id) {
  return ENGINEERING_STANDARDS_CATALOG.find((item) => item.id === String(id || '').trim()) || null;
}

export function buildChecklistSeedDocs() {
  return ENGINEERING_STANDARDS_CATALOG.map((item) => ({
    id: item.id,
    code: item.code,
    kind: item.kind,
    category: item.category,
    phase: item.phase,
    priority: item.priority,
    status: item.defaultStatus,
    evidenceUrl: '',
    notes: item.defaultNotes,
    ownerName: item.defaultStatus === 'verified' ? '@ABsUP' : '',
    reviewNote: '',
    updatedBy: 'system:audit-prefill',
    verifiedBy: item.defaultStatus === 'verified' ? 'system:codebase-audit' : '',
    verifiedAt: '',
    projectStatuses: {}
  }));
}

export function mergeChecklistWithDocs(docs = []) {
  const byId = new Map();
  for (const d of Array.isArray(docs) ? docs : []) {
    if (d && d.id) byId.set(d.id, d);
  }
  return ENGINEERING_STANDARDS_CATALOG.map((spec) => {
    const live = byId.get(spec.id);
    const status = live && CHECKLIST_STATUSES.includes(live.status) ? live.status : spec.defaultStatus;
    const rawOverrides = live && live.projectStatuses && typeof live.projectStatuses === 'object' ? live.projectStatuses : {};
    return {
      ...spec,
      persisted: Boolean(live),
      status,
      evidenceUrl: live?.evidenceUrl || '',
      notes: typeof live?.notes === 'string' && live.notes.length ? live.notes : spec.defaultNotes,
      ownerName: live?.ownerName || (status === 'verified' ? '@ABsUP' : ''),
      reviewNote: live?.reviewNote || '',
      updatedBy: live?.updatedBy || 'system:audit-prefill',
      updatedAt: live?.updatedAt || '',
      verifiedBy: live?.verifiedBy || '',
      verifiedAt: live?.verifiedAt || '',
      projectStatuses: rawOverrides
    };
  });
}

export function resolveEffectiveStatus(item, projectId = '') {
  if (projectId && item?.projectStatuses && item.projectStatuses[projectId]) {
    const ov = item.projectStatuses[projectId];
    if (ov && CHECKLIST_STATUSES.includes(ov.status)) return ov.status;
  }
  return CHECKLIST_STATUSES.includes(item?.status) ? item.status : 'not_started';
}

export function computeChecklistRollup(mergedItems = [], projects = [], projectId = '') {
  const tally = () => ({
    total: 0,
    applicable: 0,
    verified: 0,
    readyForReview: 0,
    inProgress: 0,
    notStarted: 0,
    notApplicable: 0,
    p0Pending: 0,
    score: 0,
    readinessScore: 0
  });

  const add = (bucket, st, priority) => {
    bucket.total += 1;
    if (st === 'not_applicable') {
      bucket.notApplicable += 1;
      return;
    }
    bucket.applicable += 1;
    if (st === 'verified') bucket.verified += 1;
    else if (st === 'ready_for_review') bucket.readyForReview += 1;
    else if (st === 'in_progress') bucket.inProgress += 1;
    else bucket.notStarted += 1;
    if (priority === 'P0' && st !== 'verified') bucket.p0Pending += 1;
  };

  const finalize = (bucket) => {
    if (bucket.applicable === 0) {
      bucket.score = 100;
      bucket.readinessScore = 100;
    } else {
      bucket.score = Math.round((bucket.verified / bucket.applicable) * 100);
      bucket.readinessScore = Math.round(
        ((bucket.verified + bucket.readyForReview * 0.5 + bucket.inProgress * 0.25) / bucket.applicable) * 100
      );
    }
    return bucket;
  };

  const global = tally();
  const active = tally();
  const byPhase = {};
  const byCategory = {};
  for (const ph of CHECKLIST_PHASES) byPhase[ph.id] = tally();
  for (const cat of CHECKLIST_CATEGORIES) byCategory[cat.id] = tally();

  for (const item of mergedItems) {
    add(global, item.status, item.priority);
    const eff = resolveEffectiveStatus(item, projectId);
    add(active, eff, item.priority);
    if (byPhase[item.phase]) add(byPhase[item.phase], eff, item.priority);
    if (byCategory[item.category]) add(byCategory[item.category], eff, item.priority);
  }

  finalize(global);
  finalize(active);
  Object.values(byPhase).forEach(finalize);
  Object.values(byCategory).forEach(finalize);

  const byProject = (Array.isArray(projects) ? projects : []).map((p) => {
    const b = tally();
    for (const item of mergedItems) {
      add(b, resolveEffectiveStatus(item, p.id), item.priority);
    }
    finalize(b);
    return { projectId: p.id, name: p.name || p.id, ...b };
  });

  return {
    projectId: projectId || '',
    globalScore: global.score,
    globalReadinessScore: global.readinessScore,
    global,
    active,
    byPhase,
    byCategory,
    byProject
  };
}

export function validateChecklistUpdateInput(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid checklist payload.' };
  const id = cleanText(input.id, 48);
  const spec = getCatalogItemById(id);
  if (!spec) return { ok: false, error: 'Unknown checklist standard ID.' };

  const status = cleanText(input.status, 32);
  if (!CHECKLIST_STATUSES.includes(status)) {
    return { ok: false, error: 'Invalid checklist status.' };
  }

  const evidenceUrl = cleanText(input.evidenceUrl, 400);
  if (!isSafeGitHubUrl(evidenceUrl)) {
    return { ok: false, error: 'Evidence URL must use https://github.com/.' };
  }

  const projectId = cleanText(input.projectId, 96);
  if (projectId && !isValidId(projectId)) {
    return { ok: false, error: 'Invalid projectId.' };
  }

  return {
    ok: true,
    spec,
    value: {
      id: spec.id,
      projectId,
      status,
      evidenceUrl,
      notes: cleanText(input.notes, 1000),
      ownerName: cleanText(input.ownerName, 80)
    }
  };
}
