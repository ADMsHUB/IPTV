const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_123";
const BOB_UID = "bob_456";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated user cannot read, list, create, or delete favorites", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const favRef = unauthDb.collection("users").doc(ALICE_UID).collection("favorites").doc("fav_espn_1");
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).collection("favorites").get());
  await assertFails(favRef.get());
  await assertFails(
    favRef.set({
      userId: ALICE_UID,
      channelName: "ESPN HD",
      streamUrl: "https://example.com/espn.m3u8",
      logoUrl: "https://example.com/espn.png",
      group: "Sports",
      mediaType: "live",
      createdAt: new Date(Date.now() - 1000),
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(favRef.delete());
});

test("Authenticated owner can create, read, list, update, and delete valid favorite channels", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const favCol = aliceDb.collection("users").doc(ALICE_UID).collection("favorites");
  const favDoc = favCol.doc("fav_tsports_hd");
  const now = new Date(Date.now() - 5000);

  await assertSucceeds(
    favDoc.set({
      userId: ALICE_UID,
      channelName: "T Sports HD",
      streamUrl: "https://example.com/tsports.m3u8",
      logoUrl: "https://example.com/tsports.png",
      group: "Sports",
      mediaType: "live",
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(favCol.get());
  await assertSucceeds(favDoc.get());

  await assertSucceeds(
    favDoc.update({
      channelName: "T Sports FHD",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  await assertSucceeds(favDoc.delete());
});

test("Authenticated user cannot read, list, update, or delete another user's favorites", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("users").doc(BOB_UID).collection("favorites").doc("fav_bob_1").set({
      userId: BOB_UID,
      channelName: "BBC World News",
      streamUrl: "https://example.com/bbc.m3u8",
      logoUrl: "",
      group: "News",
      mediaType: "live",
      createdAt: new Date(Date.now() - 5000),
      updatedAt: new Date(Date.now() - 5000),
    });
  });

  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobFavCol = aliceDb.collection("users").doc(BOB_UID).collection("favorites");
  const bobFavDoc = bobFavCol.doc("fav_bob_1");

  await assertFails(bobFavCol.get());
  await assertFails(bobFavDoc.get());
  await assertFails(
    bobFavDoc.update({
      channelName: "Hijacked",
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(bobFavDoc.delete());
});

test("Rejects shadow fields, @DocumentId id injection, cross-UID spoofing, invalid URLs, and tampered timestamps", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const favCol = aliceDb.collection("users").doc(ALICE_UID).collection("favorites");
  const now = new Date(Date.now() - 5000);

  // Ghost field / @DocumentId `id` injection
  await assertFails(
    favCol.doc("fav_ghost").set({
      id: "fav_ghost",
      userId: ALICE_UID,
      channelName: "HBO",
      streamUrl: "https://example.com/hbo.m3u8",
      group: "Entertainment",
      mediaType: "live",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Cross-user userId spoofing
  await assertFails(
    favCol.doc("fav_spoof").set({
      userId: BOB_UID,
      channelName: "HBO",
      streamUrl: "https://example.com/hbo.m3u8",
      group: "Entertainment",
      mediaType: "live",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Invalid javascript: scheme in streamUrl
  await assertFails(
    favCol.doc("fav_xss").set({
      userId: ALICE_UID,
      channelName: "Bad Channel",
      streamUrl: "javascript:alert(1)",
      group: "General",
      mediaType: "live",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Tampered future timestamp
  await assertFails(
    favCol.doc("fav_future").set({
      userId: ALICE_UID,
      channelName: "Future TV",
      streamUrl: "https://example.com/future.m3u8",
      group: "General",
      mediaType: "live",
      createdAt: new Date(Date.now() + 60000),
      updatedAt: new Date(Date.now() + 60000),
    })
  );

  // ID poisoning (>128 chars or invalid chars)
  await assertFails(
    favCol.doc("bad.id.with.dots").set({
      userId: ALICE_UID,
      channelName: "Dot TV",
      streamUrl: "https://example.com/dot.m3u8",
      group: "General",
      mediaType: "live",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Immutable createdAt mutation on update
  await assertSucceeds(
    favCol.doc("fav_valid").set({
      userId: ALICE_UID,
      channelName: "Valid TV",
      streamUrl: "https://example.com/valid.m3u8",
      group: "General",
      mediaType: "live",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    favCol.doc("fav_valid").update({
      createdAt: new Date(Date.now() - 1000),
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("User registration doc enforces owner isolation, immutable createdAt, and denies listing/deletion", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 4000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      platform: "web",
      createdAt: now,
      lastSeenAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      platform: "android",
      lastSeenAt: new Date(Date.now() - 1000),
    })
  );

  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(aliceDb.collection("users").get());
  await assertFails(aliceDb.collection("users").doc(ALICE_UID).delete());
});

test("Public metrics doc allows get and +1 increments only while blocking list, delete, decrements, and bulk inflation", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const liveRef = guestDb.collection("public_metrics").doc("live");
  const t1 = new Date(Date.now() - 4000);

  await assertSucceeds(
    liveRef.set({
      totalUsers: 1,
      guestUsers: 1,
      signedInUsers: 0,
      totalDownloads: 0,
      androidDownloads: 0,
      windowsDownloads: 0,
      macosDownloads: 0,
      linuxDownloads: 0,
      iosDownloads: 0,
      webDownloads: 0,
      updatedAt: t1,
    })
  );

  await assertSucceeds(liveRef.get());
  await assertFails(guestDb.collection("public_metrics").get());
  await assertFails(guestDb.collection("public_metrics").doc("other").get());

  // Valid +1 download increment
  await assertSucceeds(
    liveRef.update({
      totalDownloads: 1,
      androidDownloads: 1,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject bulk jump (+50)
  await assertFails(
    liveRef.update({
      totalDownloads: 51,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject decrement
  await assertFails(
    liveRef.update({
      totalUsers: 0,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject deletion
  await assertFails(liveRef.delete());
});

test("Channel stats doc supports real-time viewer enter/leave, peak tracking, and blocks listing, deletion, underflow, and bulk jumps", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const validChannelKey = "ch_0123456789abcdef0123456789abcdef";
  const channelRef = guestDb.collection("channel_stats").doc(validChannelKey);
  const t1 = new Date(Date.now() - 4000);

  // Create initial channel viewer stats (+1 active, +1 total, peak=1, android=1)
  await assertSucceeds(
    channelRef.set({
      channelName: "T Sports HD",
      group: "Sports",
      mediaType: "live",
      activeViewers: 1,
      totalViews: 1,
      peakViewers: 1,
      androidViewers: 1,
      webViewers: 0,
      desktopViewers: 0,
      updatedAt: t1,
    })
  );

  // Single document read allowed; collection list & invalid doc IDs denied
  await assertSucceeds(channelRef.get());
  await assertFails(guestDb.collection("channel_stats").get());
  await assertFails(guestDb.collection("channel_stats").doc("bad_id").get());

  // Second viewer joins from Web -> active=2, total=2, peak=2, web=1
  await assertSucceeds(
    aliceDb.collection("channel_stats").doc(validChannelKey).update({
      activeViewers: 2,
      totalViews: 2,
      peakViewers: 2,
      webViewers: 1,
      updatedAt: new Date(Date.now() - 2000),
    })
  );

  // First viewer leaves -> active=1, android=0, peak stays 2
  await assertSucceeds(
    channelRef.update({
      activeViewers: 1,
      androidViewers: 0,
      updatedAt: new Date(Date.now() - 1500),
    })
  );

  // Second viewer leaves -> active=0, web=0
  await assertSucceeds(
    aliceDb.collection("channel_stats").doc(validChannelKey).update({
      activeViewers: 0,
      webViewers: 0,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject negative underflow on activeViewers
  await assertFails(
    channelRef.update({
      activeViewers: -1,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject bulk counter inflation (+10)
  await assertFails(
    channelRef.update({
      activeViewers: 10,
      totalViews: 12,
      peakViewers: 10,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject totalViews decrement
  await assertFails(
    channelRef.update({
      totalViews: 1,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject channelName mutation or @DocumentId ghost field
  await assertFails(
    channelRef.update({
      channelName: "Hijacked Channel",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    guestDb.collection("channel_stats").doc("ch_fedcba9876543210fedcba9876543210").set({
      id: "ch_fedcba9876543210fedcba9876543210",
      channelName: "Ghost Field TV",
      group: "News",
      mediaType: "live",
      activeViewers: 1,
      totalViews: 1,
      peakViewers: 1,
      androidViewers: 0,
      webViewers: 1,
      desktopViewers: 0,
      updatedAt: t1,
    })
  );

  // Reject deletion
  await assertFails(channelRef.delete());
});

test("AI knowledge pool and index enforce strict schema, non-listing, +1 hit increments, and deny deletion", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const validQueryId = "q_0123456789abcdef0123456789abcdef";
  const poolRef = guestDb.collection("ai_knowledge_pool").doc(validQueryId);
  const indexRef = guestDb.collection("ai_knowledge_index").doc("latest");
  const t1 = new Date(Date.now() - 4000);

  await assertSucceeds(
    poolRef.set({
      normalizedQuery: "live cricket bd",
      displayQuery: "live cricket bd",
      intentKeywords: ["cricket", "sports", "bangla"],
      matchedChannels: ["T Sports HD", "GTV Live"],
      source: "firebase_ai",
      hits: 1,
      updatedAt: t1,
    })
  );

  await assertSucceeds(poolRef.get());
  await assertFails(guestDb.collection("ai_knowledge_pool").get());
  await assertFails(guestDb.collection("ai_knowledge_pool").doc("bad_query").get());

  // Valid +1 hit increment
  await assertSucceeds(
    poolRef.update({
      displayQuery: "Live Cricket BD",
      intentKeywords: ["cricket", "sports", "bangla", "tsports"],
      matchedChannels: ["T Sports HD", "GTV Live"],
      source: "byok",
      hits: 2,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject hit bulk jump (+10)
  await assertFails(
    poolRef.update({
      hits: 12,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject normalizedQuery mutation or ghost PII field
  await assertFails(
    poolRef.update({
      normalizedQuery: "hijacked query",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    guestDb.collection("ai_knowledge_pool").doc("q_abcdefabcdefabcdefabcdefabcdefab").set({
      normalizedQuery: "movies",
      displayQuery: "movies",
      intentKeywords: ["movie"],
      matchedChannels: ["HBO"],
      source: "byok",
      hits: 1,
      userId: ALICE_UID,
      updatedAt: t1,
    })
  );

  // Reject deletion
  await assertFails(poolRef.delete());

  // Singleton index doc 'latest'
  await assertSucceeds(
    indexRef.set({
      entriesJson: JSON.stringify([
        { q: "live cricket bd", kw: ["cricket", "sports"], ch: ["T Sports HD"], src: "firebase_ai" },
      ]),
      updatedAt: t1,
    })
  );
  await assertSucceeds(indexRef.get());
  await assertFails(guestDb.collection("ai_knowledge_index").get());
  await assertFails(guestDb.collection("ai_knowledge_index").doc("other").get());
  await assertFails(indexRef.delete());
});

test("Traffic metrics doc allows get and +1 increments while blocking list, delete, decrements, bulk jumps, and ghost fields", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const trafficRef = guestDb.collection("traffic_metrics").doc("live");
  const t1 = new Date(Date.now() - 4000);

  await assertSucceeds(
    trafficRef.set({
      pageViews: 1,
      uniqueSessions: 1,
      engagedSessions: 0,
      streamPlays: 0,
      downloads: 0,
      signIns: 0,
      totalEvents: 1,
      pageHome: 0,
      pageWeb: 0,
      pageApps: 0,
      pageVersions: 0,
      pageRoadmap: 0,
      pageStatus: 1,
      pageLegal: 0,
      updatedAt: t1,
    })
  );

  await assertSucceeds(trafficRef.get());
  await assertFails(guestDb.collection("traffic_metrics").get());
  await assertFails(guestDb.collection("traffic_metrics").doc("other").get());

  // Valid +1 update for StreamPlay + engagedSessions + pageWeb
  await assertSucceeds(
    aliceDb.collection("traffic_metrics").doc("live").update({
      pageViews: 2,
      engagedSessions: 1,
      streamPlays: 1,
      totalEvents: 2,
      pageWeb: 1,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject bulk jump (+25)
  await assertFails(
    trafficRef.update({
      pageViews: 27,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject decrement
  await assertFails(
    trafficRef.update({
      pageViews: 1,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject ghost field & future timestamp
  await assertFails(
    trafficRef.update({
      ghostMetric: 1,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    trafficRef.update({
      signIns: 1,
      updatedAt: new Date(Date.now() + 60000),
    })
  );

  // Reject deletion
  await assertFails(trafficRef.delete());
});

test("Activity buckets enforce deterministic bucketId regex, immutable keys, +1 increments, non-listing, and no deletion", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const validBucketId = "b_202612110845";
  const bucketRef = guestDb.collection("activity_buckets").doc(validBucketId);
  const t1 = new Date(Date.now() - 4000);

  await assertSucceeds(
    bucketRef.set({
      bucketKey: validBucketId,
      bucketIso: "2026-12-11T08:45:00.000Z",
      totalEvents: 1,
      pageViews: 1,
      streamPlays: 0,
      downloads: 0,
      signIns: 0,
      activeSessions: 1,
      updatedAt: t1,
    })
  );

  await assertSucceeds(bucketRef.get());
  await assertFails(guestDb.collection("activity_buckets").get());
  await assertFails(guestDb.collection("activity_buckets").doc("bad_bucket").get());

  // Reject mismatched bucketKey or invalid ISO format
  await assertFails(
    guestDb.collection("activity_buckets").doc("b_202612110850").set({
      bucketKey: validBucketId,
      bucketIso: "2026-12-11T08:50:00.000Z",
      totalEvents: 1,
      pageViews: 1,
      streamPlays: 0,
      downloads: 0,
      signIns: 0,
      activeSessions: 1,
      updatedAt: t1,
    })
  );

  // Valid +1 update for StreamPlay & Sign-In
  await assertSucceeds(
    aliceDb.collection("activity_buckets").doc(validBucketId).update({
      totalEvents: 2,
      streamPlays: 1,
      signIns: 1,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Valid +1 heartbeat update (activeSessions only, without inflating event counts)
  await assertSucceeds(
    guestDb.collection("activity_buckets").doc(validBucketId).update({
      activeSessions: 2,
      updatedAt: new Date(Date.now() - 800),
    })
  );

  // Reject immutable bucketKey/bucketIso mutation
  await assertFails(
    bucketRef.update({
      bucketIso: "2026-12-11T09:00:00.000Z",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject bulk jump
  await assertFails(
    bucketRef.update({
      pageViews: 10,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject deletion
  await assertFails(bucketRef.delete());
});

test("Live event logs allow bounded ordered queries and immutable zero-PII creation while rejecting PII, oversized fields, unbounded lists, updates, and deletes", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const logId = "ev_1765545600000_ab12cd";
  const logRef = guestDb.collection("live_event_logs").doc(logId);
  const t1 = new Date(Date.now() - 2000);

  await assertSucceeds(
    logRef.set({
      eventType: "stream_play",
      route: "web",
      label: "Stream Started",
      detail: "T Sports HD",
      platform: "web",
      createdAt: t1,
    })
  );

  // Get single valid document and bounded ordered list succeed
  await assertSucceeds(logRef.get());
  await assertSucceeds(guestDb.collection("live_event_logs").orderBy("createdAt", "desc").limit(60).get());

  // Unbounded list and limit > 100 fail
  await assertFails(guestDb.collection("live_event_logs").get());
  await assertFails(guestDb.collection("live_event_logs").limit(120).get());

  // Reject PII/ghost fields, invalid ID, future timestamp, invalid enum, update, and delete
  await assertFails(
    aliceDb.collection("live_event_logs").doc("ev_1765545600001_ab12ef").set({
      eventType: "sign_in",
      route: "auth",
      label: "Google Sign-In",
      detail: "Signed in",
      platform: "web",
      email: "user@example.com",
      createdAt: t1,
    })
  );
  await assertFails(
    guestDb.collection("live_event_logs").doc("bad_log_id").set({
      eventType: "page_view",
      route: "home",
      label: "Page View",
      detail: "Home",
      platform: "web",
      createdAt: t1,
    })
  );
  await assertFails(
    guestDb.collection("live_event_logs").doc("ev_1765545600002_ab12gh").set({
      eventType: "page_view",
      route: "home",
      label: "Page View",
      detail: "Future",
      platform: "web",
      createdAt: new Date(Date.now() + 60000),
    })
  );
  await assertFails(
    guestDb.collection("live_event_logs").doc("ev_1765545600003_ab12ij").set({
      eventType: "unknown_type",
      route: "home",
      label: "Page View",
      detail: "Bad enum",
      platform: "web",
      createdAt: t1,
    })
  );

  await assertFails(logRef.update({ detail: "Tampered" }));
  await assertFails(logRef.delete());
});

test("Ad unlocks enforce ymid document ID format, non-listing, immutable unlockedAt, and deny deletion or PII injection", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const ymid = "ymid_1765545600_demo01";
  const unlockRef = guestDb.collection("ad_unlocks").doc(ymid);
  const t1 = new Date(Date.now() - 2000);
  const expiresAtMs = Date.now() + 24 * 60 * 60 * 1000;

  await assertSucceeds(
    unlockRef.set({
      ymid,
      zoneId: "hilltop_vast3",
      requestVar: "sports_hd",
      mode: "sdk",
      rewardEventType: "pending",
      estimatedPrice: 0,
      unlockedAt: t1,
      expiresAtMs,
      updatedAt: t1,
    })
  );

  await assertSucceeds(unlockRef.get());
  await assertFails(guestDb.collection("ad_unlocks").get());
  await assertFails(guestDb.collection("ad_unlocks").doc("invalid_id").get());

  // Valid S2S Postback upgrade preserving unlockedAt/ymid/zoneId
  await assertSucceeds(
    unlockRef.update({
      mode: "postback",
      rewardEventType: "valued",
      estimatedPrice: 0.0037,
      expiresAtMs: Date.now() + 24 * 60 * 60 * 1000,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject immutable unlockedAt tamper, ghost PII fields, invalid mode, and deletion
  await assertFails(
    unlockRef.update({
      unlockedAt: new Date(Date.now() - 200),
      updatedAt: new Date(Date.now() - 100),
    })
  );
  await assertFails(
    guestDb.collection("ad_unlocks").doc("ymid_1765545601_ghost1").set({
      ymid: "ymid_1765545601_ghost1",
      zoneId: "hilltop_vast3",
      requestVar: "news_24",
      mode: "demo",
      rewardEventType: "simulated",
      estimatedPrice: 0,
      email: "leak@example.com",
      unlockedAt: t1,
      expiresAtMs,
      updatedAt: t1,
    })
  );
  await assertFails(
    guestDb.collection("ad_unlocks").doc("ymid_1765545602_badmode").set({
      ymid: "ymid_1765545602_badmode",
      zoneId: "hilltop_vast3",
      requestVar: "news_24",
      mode: "hacked",
      rewardEventType: "valued",
      estimatedPrice: 0,
      unlockedAt: t1,
      expiresAtMs,
      updatedAt: t1,
    })
  );
  await assertFails(unlockRef.delete());
});

test("Watch Streak: owner can read own streak/history/rewards/entitlement and toggle claim mode only; cannot manipulate counters or forge rewards", async () => {
  const past = new Date(Date.now() - 5000);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminFs = ctx.firestore();
    await adminFs.collection("users").doc(ALICE_UID).collection("engagement").doc("streak").set({
      currentStreak: 3,
      longestStreak: 5,
      totalActiveDays: 7,
      lastCheckInDate: "2026-12-18",
      freezeAvailable: 1,
      freezeWeekKey: "2026-W51",
      freezesUsedThisWeek: 0,
      lastFreezeDate: "",
      preferredClaimMode: "manual",
      timezonePolicy: "UTC",
      status: "active",
      createdAt: past,
      updatedAt: past,
    });
    await adminFs.collection("users").doc(ALICE_UID).collection("entitlements").doc("adFree").set({
      isActive: true,
      expiresAtMs: Date.now() + 3600000,
      totalBonusMinutesGranted: 60,
      lastRewardId: "rw_20261218_d3",
      source: "watch_streak",
      updatedAt: past,
    });
    await adminFs.collection("users").doc(ALICE_UID).collection("notifications").doc("n_1").set({
      type: "check_in",
      title: "Day 3 Verified",
      message: "Verified UTC check-in",
      read: false,
      createdAt: past,
    });
  });

  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const aliceStreakRef = aliceDb.collection("users").doc(ALICE_UID).collection("engagement").doc("streak");

  // Owner read allowed; Bob blocked
  await assertSucceeds(aliceStreakRef.get());
  await assertFails(bobDb.collection("users").doc(ALICE_UID).collection("engagement").doc("streak").get());

  // Owner can ONLY change preferredClaimMode + updatedAt
  await assertSucceeds(aliceStreakRef.update({ preferredClaimMode: "auto", updatedAt: new Date(Date.now() - 1000) }));

  // Owner CANNOT inflate currentStreak or freezeAvailable
  await assertFails(aliceStreakRef.update({ currentStreak: 100, updatedAt: new Date(Date.now() - 1000) }));
  await assertFails(aliceStreakRef.update({ freezeAvailable: 99, updatedAt: new Date(Date.now() - 1000) }));

  // Owner CANNOT write entitlement directly
  await assertFails(aliceDb.collection("users").doc(ALICE_UID).collection("entitlements").doc("adFree").set({
    isActive: true,
    expiresAtMs: Date.now() + 999999999,
    totalBonusMinutesGranted: 9999,
    lastRewardId: "hacked",
    source: "watch_streak",
    updatedAt: new Date(Date.now() - 1000),
  }));

  // Owner CAN mark own notification read, cannot edit message
  await assertSucceeds(aliceDb.collection("users").doc(ALICE_UID).collection("notifications").doc("n_1").update({ read: true }));
  await assertFails(aliceDb.collection("users").doc(ALICE_UID).collection("notifications").doc("n_1").update({ title: "Spoofed" }));

  // Sessions are strictly backend-only
  await assertFails(aliceDb.collection("streakSessions").doc("ss_123").get());
  await assertFails(aliceDb.collection("streakSessions").doc("ss_123").set({ userId: ALICE_UID }));
});

test("Admin /AB rules: rejects unverified spoofed admin email; allows verified owner admin to update config and read audit logs", async () => {
  const spoofDb = testEnv.authenticatedContext("spoof_uid", {
    email: "hotgirlbybbc@gmail.com",
    email_verified: false,
  }).firestore();
  const realAdminDb = testEnv.authenticatedContext("admin_uid", {
    email: "hotgirlbybbc@gmail.com",
    email_verified: true,
  }).firestore();

  const cfgPayload = {
    enabled: true,
    minSessionSeconds: 300,
    timezonePolicy: "UTC",
    freezeEnabled: true,
    weeklyFreezeLimit: 1,
    defaultClaimMode: "manual",
    maxStackedHours: 0,
    milestones: [{ day: 1, bonusMinutes: 15, label: "15m", enabled: true }],
    updatedBy: "hotgirlbybbc@gmail.com",
    updatedAt: new Date(Date.now() - 1000),
  };

  await assertFails(spoofDb.collection("systemConfig").doc("streakRewards").set(cfgPayload));
  await assertFails(spoofDb.collection("adminNotifications").get());
  await assertFails(spoofDb.collection("auditLogs").get());

  await assertSucceeds(realAdminDb.collection("systemConfig").doc("streakRewards").set(cfgPayload));
  await assertSucceeds(realAdminDb.collection("adminNotifications").get());
  await assertSucceeds(realAdminDb.collection("auditLogs").get());
  // Audit logs remain immutable even to admin clients
  await assertFails(realAdminDb.collection("auditLogs").doc("au_1").set({ actorUid: "admin_uid", action: "forge", detail: "x", createdAt: new Date(Date.now() - 1000) }));
});

test("Live chat rooms: allow bounded ordered reads and auth-bound immutable creates; deny guest writes, spoofing, updates, cross-user deletes, unbounded lists, and oversized payloads", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const adminDb = testEnv.authenticatedContext("admin_uid", {
    email: "hotgirlbybbc@gmail.com",
    email_verified: true,
  }).firestore();

  const chKey = "ch_0123456789abcdef0123456789abcdef";
  const msgId = "msg_1765545600_ab12cd";
  const aliceMsgRef = aliceDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc(msgId);
  const t1 = new Date(Date.now() - 1000);

  // Guest cannot send chat message
  await assertFails(
    guestDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_guest_1").set({
      userId: "guest_1",
      senderName: "Guest",
      text: "Hello",
      channelName: "T Sports HD",
      platform: "web",
      createdAt: t1,
    })
  );

  // Signed-in Alice cannot spoof Bob's userId
  await assertFails(
    aliceDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_spoof_1").set({
      userId: BOB_UID,
      senderName: "Alice",
      text: "Spoof",
      channelName: "T Sports HD",
      platform: "android",
      createdAt: t1,
    })
  );

  // Valid message create by Alice succeeds
  await assertSucceeds(
    aliceMsgRef.set({
      userId: ALICE_UID,
      senderName: "Alice",
      text: "Goal!! Amazing match!",
      channelName: "T Sports HD",
      platform: "android",
      senderPhotoUrl: "https://example.com/avatar.png",
      createdAt: t1,
    })
  );

  // Guest and Bob can read single message and bounded ordered list
  await assertSucceeds(guestDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc(msgId).get());
  await assertSucceeds(
    guestDb.collection("live_chat_rooms").doc(chKey).collection("messages").orderBy("createdAt", "desc").limit(50).get()
  );

  // Unbounded list and limit > 60 fail
  await assertFails(guestDb.collection("live_chat_rooms").doc(chKey).collection("messages").get());
  await assertFails(guestDb.collection("live_chat_rooms").doc(chKey).collection("messages").limit(80).get());

  // Insecure photo URL, future timestamp, oversized text, ghost field fail
  await assertFails(
    aliceDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_http_photo").set({
      userId: ALICE_UID,
      senderName: "Alice",
      text: "Hi",
      channelName: "T Sports HD",
      platform: "web",
      senderPhotoUrl: "http://insecure.example/a.png",
      createdAt: t1,
    })
  );
  await assertFails(
    aliceDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_future").set({
      userId: ALICE_UID,
      senderName: "Alice",
      text: "Hi",
      channelName: "T Sports HD",
      platform: "web",
      createdAt: new Date(Date.now() + 60000),
    })
  );
  await assertFails(
    aliceDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_long").set({
      userId: ALICE_UID,
      senderName: "Alice",
      text: "x".repeat(301),
      channelName: "T Sports HD",
      platform: "web",
      createdAt: t1,
    })
  );
  await assertFails(
    aliceDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_ghost").set({
      userId: ALICE_UID,
      senderName: "Alice",
      text: "Hi",
      channelName: "T Sports HD",
      platform: "web",
      email: "alice@example.com",
      createdAt: t1,
    })
  );

  // Messages are immutable (no updates allowed)
  await assertFails(aliceMsgRef.update({ text: "Edited" }));

  // Bob cannot delete Alice's message; Alice can delete her own; admin can delete another
  await assertFails(bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc(msgId).delete());
  await assertSucceeds(aliceMsgRef.delete());

  const bobMsgRef = bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_bob_1");
  await assertSucceeds(
    bobMsgRef.set({
      userId: BOB_UID,
      senderName: "Bob",
      text: "Nice goal",
      channelName: "T Sports HD",
      platform: "web",
      createdAt: t1,
    })
  );
  await assertSucceeds(adminDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_bob_1").delete());
});

test("Live chat XP leaderboard enforces auth-bound writes, +1..+15 anti-cheat bounds, bounded list, and owner delete", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const chKey = "ch_0123456789abcdef0123456789abcdef";
  const aliceXpRef = aliceDb.collection("live_chat_rooms").doc(chKey).collection("xp").doc(ALICE_UID);
  const t1 = new Date(Date.now() - 2000);
  const t2 = new Date(Date.now() - 1000);

  // Guest cannot create XP doc
  await assertFails(
    guestDb.collection("live_chat_rooms").doc(chKey).collection("xp").doc("guest_1").set({
      userId: "guest_1",
      displayName: "Guest",
      xp: 5,
      messageCount: 1,
      platform: "web",
      updatedAt: t1,
    })
  );

  // Alice cannot write Bob's XP doc or spoof userId
  await assertFails(
    aliceDb.collection("live_chat_rooms").doc(chKey).collection("xp").doc(BOB_UID).set({
      userId: ALICE_UID,
      displayName: "Alice",
      xp: 5,
      messageCount: 1,
      platform: "android",
      updatedAt: t1,
    })
  );

  // Initial XP cannot exceed 15 or skip messageCount
  await assertFails(
    aliceXpRef.set({
      userId: ALICE_UID,
      displayName: "Alice",
      xp: 100,
      messageCount: 1,
      platform: "android",
      updatedAt: t1,
    })
  );
  await assertFails(
    aliceXpRef.set({
      userId: ALICE_UID,
      displayName: "Alice",
      xp: 5,
      messageCount: 5,
      platform: "android",
      updatedAt: t1,
    })
  );

  // Valid create (+5 XP, messageCount 1)
  await assertSucceeds(
    aliceXpRef.set({
      userId: ALICE_UID,
      displayName: "Alice",
      photoUrl: "https://example.com/alice.png",
      xp: 5,
      messageCount: 1,
      platform: "android",
      updatedAt: t1,
    })
  );

  // Guest can read single doc and bounded top list; unbounded / limit > 30 fail
  await assertSucceeds(guestDb.collection("live_chat_rooms").doc(chKey).collection("xp").doc(ALICE_UID).get());
  await assertSucceeds(
    guestDb.collection("live_chat_rooms").doc(chKey).collection("xp").orderBy("xp", "desc").limit(20).get()
  );
  await assertFails(guestDb.collection("live_chat_rooms").doc(chKey).collection("xp").get());
  await assertFails(guestDb.collection("live_chat_rooms").doc(chKey).collection("xp").limit(50).get());

  // Valid update (+10 XP, messageCount 2)
  await assertSucceeds(
    aliceXpRef.update({
      xp: 15,
      messageCount: 2,
      updatedAt: t2,
    })
  );

  // Reject bulk jump (+50 XP), decrement, or wrong messageCount jump
  await assertFails(aliceXpRef.update({ xp: 65, messageCount: 3, updatedAt: t2 }));
  await assertFails(aliceXpRef.update({ xp: 10, messageCount: 3, updatedAt: t2 }));
  await assertFails(aliceXpRef.update({ xp: 20, messageCount: 5, updatedAt: t2 }));

  // Reject insecure http:// photo URL
  await assertFails(
    aliceXpRef.update({
      photoUrl: "http://insecure.example/a.png",
      xp: 20,
      messageCount: 3,
      updatedAt: t2,
    })
  );

  // Bob cannot update or delete Alice's XP; Alice can delete her own
  await assertFails(bobDb.collection("live_chat_rooms").doc(chKey).collection("xp").doc(ALICE_UID).delete());
  await assertSucceeds(aliceXpRef.delete());
});

test("Live chat supports immutable replies and auth-bound per-user emoji reactions", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const chKey = "ch_0123456789abcdef0123456789abcdef";
  const aliceMsgRef = aliceDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_orig_1");
  const bobReplyRef = bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_reply_1");
  const t1 = new Date(Date.now() - 1000);

  await assertSucceeds(
    aliceMsgRef.set({
      userId: ALICE_UID,
      senderName: "Alice",
      text: "Great goal!",
      channelName: "T Sports HD",
      platform: "android",
      createdAt: t1,
    })
  );

  // Valid reply by Bob with optional reply metadata
  await assertSucceeds(
    bobReplyRef.set({
      userId: BOB_UID,
      senderName: "Bob",
      text: "Totally agree!",
      channelName: "T Sports HD",
      platform: "web",
      replyToId: "msg_orig_1",
      replyToName: "Alice",
      replyToText: "Great goal!",
      createdAt: t1,
    })
  );

  // Guest cannot react
  await assertFails(
    guestDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_orig_1").update({
      reactionUsers: { guest_1: "❤️" },
    })
  );

  // Bob can add his own allowed reaction on Alice's message
  await assertSucceeds(
    bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_orig_1").update({
      reactionUsers: { [BOB_UID]: "❤️" },
    })
  );

  // Alice can add her own reaction without touching Bob's
  await assertSucceeds(
    aliceMsgRef.update({
      reactionUsers: { [BOB_UID]: "❤️", [ALICE_UID]: "🔥" },
    })
  );

  // Bob cannot modify Alice's reaction entry
  await assertFails(
    bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_orig_1").update({
      reactionUsers: { [BOB_UID]: "❤️", [ALICE_UID]: "😂" },
    })
  );

  // Bob cannot send arbitrary non-allowlisted reaction string
  await assertFails(
    bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_orig_1").update({
      reactionUsers: { [BOB_UID]: "spam_emoji", [ALICE_UID]: "🔥" },
    })
  );

  // Bob cannot combine reaction update with text edit
  await assertFails(
    bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_orig_1").update({
      text: "Tampered",
      reactionUsers: { [BOB_UID]: "😂", [ALICE_UID]: "🔥" },
    })
  );

  // Bob can change and remove his own reaction
  await assertSucceeds(
    bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_orig_1").update({
      reactionUsers: { [BOB_UID]: "🎉", [ALICE_UID]: "🔥" },
    })
  );
  await assertSucceeds(
    bobDb.collection("live_chat_rooms").doc(chKey).collection("messages").doc("msg_orig_1").update({
      reactionUsers: { [ALICE_UID]: "🔥" },
    })
  );
});

test("Referral & Rewards zero-trust rules protect wallets, ledgers, risk queue, and public config", async () => {
  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const adminDb = testEnv.authenticatedContext("admin_uid_1", {
    email: "hotgirlbybbc@gmail.com",
    email_verified: true,
  }).firestore();

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("systemConfig").doc("referralRewards").set({
      enabled: true,
      registrationPoints: 50,
    });
    await db.collection("referral_codes").doc("AB12XY").set({
      code: "AB12XY",
      ownerUid: ALICE_UID,
      active: true,
    });
    await db.collection("reward_wallets").doc(ALICE_UID).set({
      uid: ALICE_UID,
      referralCode: "AB12XY",
      earnedPoints: 250,
      availablePoints: 200,
      pendingPoints: 50,
    });
    await db.collection("reward_transactions").doc("tx_alice_1").set({
      txId: "tx_alice_1",
      uid: ALICE_UID,
      type: "earn",
      pointsDelta: 50,
      title: "Registration Bonus",
      status: "completed",
    });
    await db.collection("referrals").doc(BOB_UID).set({
      inviteeUid: BOB_UID,
      inviterUid: ALICE_UID,
      referralCode: "AB12XY",
      status: "qualified",
      earnedForInviter: 200,
    });
    await db.collection("referral_campaigns").doc("camp_double").set({
      campaignId: "camp_double",
      title: "2x Weekend",
      multiplier: 2,
      active: true,
    });
    await db.collection("referral_leaderboard").doc("all_1").set({
      entryId: "all_1",
      period: "all",
      displayName: "A***e",
      qualifiedCount: 5,
      points: 1200,
    });
    await db.collection("referral_risk_events").doc("risk_1").set({
      riskId: "risk_1",
      inviterUid: ALICE_UID,
      inviteeUid: BOB_UID,
      reason: "velocity_spike",
      status: "pending_review",
    });
  });

  // Public reads for referralRewards config, active campaigns, and bounded leaderboard
  await assertSucceeds(guestDb.collection("systemConfig").doc("referralRewards").get());
  await assertSucceeds(guestDb.collection("referral_campaigns").limit(10).get());
  await assertSucceeds(guestDb.collection("referral_leaderboard").limit(20).get());
  await assertFails(guestDb.collection("referral_leaderboard").get());

  // Wallet & ledger: Alice can read her own wallet & own filtered transactions; Bob and guests cannot
  await assertSucceeds(aliceDb.collection("reward_wallets").doc(ALICE_UID).get());
  await assertFails(bobDb.collection("reward_wallets").doc(ALICE_UID).get());
  await assertFails(guestDb.collection("reward_wallets").doc(ALICE_UID).get());
  await assertFails(
    aliceDb.collection("reward_wallets").doc(ALICE_UID).update({ availablePoints: 999999 })
  );

  await assertSucceeds(aliceDb.collection("reward_transactions").doc("tx_alice_1").get());
  await assertSucceeds(
    aliceDb.collection("reward_transactions").where("uid", "==", ALICE_UID).limit(20).get()
  );
  await assertFails(bobDb.collection("reward_transactions").doc("tx_alice_1").get());
  await assertFails(
    aliceDb.collection("reward_transactions").doc("tx_fake").set({ uid: ALICE_UID, pointsDelta: 500 })
  );

  // Referral code & attribution: Bob cannot steal or overwrite referral codes or referrals
  await assertSucceeds(aliceDb.collection("referral_codes").doc("AB12XY").get());
  await assertFails(bobDb.collection("referral_codes").doc("AB12XY").get());
  await assertFails(
    bobDb.collection("referrals").doc(BOB_UID).update({ status: "rewarded", inviterUid: BOB_UID })
  );
  await assertSucceeds(bobDb.collection("referrals").doc(BOB_UID).get());

  // Risk queue strictly admin-only
  await assertFails(aliceDb.collection("referral_risk_events").doc("risk_1").get());
  await assertSucceeds(adminDb.collection("referral_risk_events").doc("risk_1").get());
  await assertSucceeds(adminDb.collection("referral_risk_events").limit(20).get());
  await assertFails(adminDb.collection("referral_risk_events").doc("risk_1").update({ status: "approved" }));
});



