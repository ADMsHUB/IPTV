import {
  toUtcDateKey,
  isoUtcWeekKey,
  calculateStackedExpiration,
  sanitizePlatform
} from './streakLogic.js';
import {
  DEFAULT_REFERRAL_CONFIG,
  REFERRAL_MILESTONES,
  REWARD_STORE_CATALOG,
  normalizeReferralConfig,
  validateReferralConfigInput,
  normalizeReferralCode,
  generateCandidateCode,
  buildReferralUrls,
  maskUserDisplayName,
  computeTierLabel,
  getActiveCampaignMultiplier,
  evaluateReferralRisk,
  applyMultiplier
} from './referralLogic.js';

async function sha256Hex(input) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(input || '')));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function getClientIp(request) {
  return String(
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for') ||
    ''
  ).split(',')[0].trim();
}

function tsToIso(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val instanceof Date) return val.toISOString();
  return '';
}

function toMonthKey(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export async function loadReferralConfig(fs) {
  if (!fs || !fs.configured) return { ...DEFAULT_REFERRAL_CONFIG };
  const snap = await fs.getDocument('systemConfig/referralRewards').catch(() => ({ exists: false }));
  if (!snap.exists) return { ...DEFAULT_REFERRAL_CONFIG };
  return normalizeReferralConfig(snap.data());
}

export async function loadActiveCampaignMultiplier(fs, nowMs = Date.now()) {
  if (!fs || !fs.configured) return { multiplier: 1, activeCampaign: null, campaigns: [] };
  const docs = await fs.runQuery({
    structuredQuery: {
      from: [{ collectionId: 'referral_campaigns' }],
      limit: 20
    }
  }).catch(() => []);
  const campaigns = docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
  const res = getActiveCampaignMultiplier(campaigns, nowMs);
  return { ...res, campaigns };
}

export async function ensureReferralWalletAndCode(fs, uid, { decoded = null, ipHash = '', deviceHash = '' } = {}) {
  const walletPath = `reward_wallets/${uid}`;
  const existing = await fs.getDocument(walletPath).catch(() => ({ exists: false }));
  if (existing.exists) {
    const w = existing.data() || {};
    if (w.referralCode) {
      return {
        uid,
        referralCode: String(w.referralCode),
        invitedCount: Number(w.invitedCount || 0),
        registeredCount: Number(w.registeredCount || 0),
        verifiedCount: Number(w.verifiedCount || 0),
        successfulReferrals: Number(w.successfulReferrals || 0),
        earnedPoints: Number(w.earnedPoints || 0),
        availablePoints: Number(w.availablePoints || 0),
        pendingPoints: Number(w.pendingPoints || 0),
        bonusFreezes: Number(w.bonusFreezes || 0),
        unlockedBadges: Array.isArray(w.unlockedBadges) ? w.unlockedBadges : [],
        leaderboardOptOut: Boolean(w.leaderboardOptOut),
        lastDailyClaimDate: String(w.lastDailyClaimDate || ''),
        displayNameMasked: String(w.displayNameMasked || maskUserDisplayName(decoded && decoded.name, uid)),
        ipHash: String(w.ipHash || ipHash || ''),
        deviceHash: String(w.deviceHash || deviceHash || '')
      };
    }
  }

  const rawName = (decoded && (decoded.name || decoded.email)) || uid;
  const masked = maskUserDisplayName(rawName, uid);

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateCandidateCode(6);
    const codePath = `referral_codes/${candidate}`;
    const txRes = await fs.runTransaction(async (tx) => {
      const [wSnap, cSnap] = await Promise.all([tx.get(walletPath), tx.get(codePath)]);
      if (wSnap.exists && (wSnap.data() || {}).referralCode) {
        return { ok: true, wallet: { uid, ...(wSnap.data() || {}) } };
      }
      if (cSnap.exists) {
        return { ok: false, collision: true };
      }
      const nextWallet = {
        uid,
        referralCode: candidate,
        invitedCount: Number((wSnap.exists && wSnap.data().invitedCount) || 0),
        registeredCount: Number((wSnap.exists && wSnap.data().registeredCount) || 0),
        verifiedCount: Number((wSnap.exists && wSnap.data().verifiedCount) || 0),
        successfulReferrals: Number((wSnap.exists && wSnap.data().successfulReferrals) || 0),
        earnedPoints: Number((wSnap.exists && wSnap.data().earnedPoints) || 0),
        availablePoints: Number((wSnap.exists && wSnap.data().availablePoints) || 0),
        pendingPoints: Number((wSnap.exists && wSnap.data().pendingPoints) || 0),
        bonusFreezes: Number((wSnap.exists && wSnap.data().bonusFreezes) || 0),
        unlockedBadges: Array.isArray(wSnap.exists && wSnap.data().unlockedBadges)
          ? wSnap.data().unlockedBadges
          : [],
        leaderboardOptOut: Boolean(wSnap.exists && wSnap.data().leaderboardOptOut),
        lastDailyClaimDate: String((wSnap.exists && wSnap.data().lastDailyClaimDate) || ''),
        displayNameMasked: masked,
        ...(ipHash ? { ipHash } : {}),
        ...(deviceHash ? { deviceHash } : {})
      };
      tx.set(
        codePath,
        { code: candidate, ownerUid: uid, active: true },
        { serverTimestampFields: ['createdAt'] }
      );
      const tsFields = ['updatedAt'];
      if (!wSnap.exists) tsFields.push('createdAt');
      tx.set(walletPath, nextWallet, { merge: true, serverTimestampFields: tsFields });
      return { ok: true, wallet: nextWallet };
    });

    if (txRes && txRes.ok && txRes.wallet) {
      return txRes.wallet;
    }
  }
  throw new Error('Could not allocate unique referral code.');
}

async function syncLeaderboardForWallet(fs, uid, wallet, { deltaQualified = 0, deltaPoints = 0, nowMs = Date.now() } = {}) {
  const uidHash = (await sha256Hex(uid)).slice(0, 16);
  const periods = [
    { period: 'all', key: 'all' },
    { period: 'daily', key: toUtcDateKey(nowMs) },
    { period: 'weekly', key: isoUtcWeekKey(nowMs) },
    { period: 'monthly', key: toMonthKey(nowMs) }
  ];

  if (wallet && wallet.leaderboardOptOut) {
    await Promise.all(
      periods.map((p) => fs.deleteDocument(`referral_leaderboard/${p.period}_${uidHash}`).catch(() => {}))
    );
    return;
  }

  const displayName = (wallet && wallet.displayNameMasked) || maskUserDisplayName('', uid);
  const successfulReferrals = Math.max(0, Number((wallet && wallet.successfulReferrals) || 0));
  const totalEarned = Math.max(0, Number((wallet && wallet.earnedPoints) || 0));
  const tierLabel = computeTierLabel(successfulReferrals);

  await Promise.all(
    periods.map(async (p) => {
      const docPath = `referral_leaderboard/${p.period}_${uidHash}`;
      if (p.period === 'all') {
        await fs.setDocument(
          docPath,
          {
            entryId: `${p.period}_${uidHash}`,
            period: 'all',
            periodKey: 'all',
            displayName,
            tierLabel,
            qualifiedCount: successfulReferrals,
            points: totalEarned
          },
          { serverTimestampFields: ['updatedAt'] }
        ).catch(() => {});
        return;
      }
      await fs.runTransaction(async (tx) => {
        const snap = await tx.get(docPath);
        const ex = snap.exists ? snap.data() : null;
        const sameKey = ex && ex.periodKey === p.key;
        const prevQ = sameKey ? Number(ex.qualifiedCount || 0) : 0;
        const prevPts = sameKey ? Number(ex.points || 0) : 0;
        const nextQ = Math.max(0, prevQ + deltaQualified);
        const nextPts = Math.max(0, prevPts + deltaPoints);
        tx.set(
          docPath,
          {
            entryId: `${p.period}_${uidHash}`,
            period: p.period,
            periodKey: p.key,
            displayName,
            tierLabel,
            qualifiedCount: nextQ,
            points: nextPts
          },
          { serverTimestampFields: ['updatedAt'] }
        );
      }).catch(() => {});
    })
  );
}

function getStageConfigPoints(stage, cfg) {
  switch (stage) {
    case 'registration':
      return { base: cfg.registrationPoints, title: 'Referral Registration Bonus' };
    case 'verification':
      return { base: cfg.verificationPoints, title: 'Invited Friend Verified' };
    case 'first_login':
      return { base: cfg.firstLoginPoints, title: 'Invited Friend First Login' };
    case 'watch_session_5m':
      return { base: cfg.watchSession5mPoints, title: 'Invited Friend 5-Min Watch Session' };
    case 'active_day_3':
      return { base: cfg.activeDay3Points, title: 'Invited Friend 3 Days Active' };
    case 'active_day_7':
      return { base: cfg.activeDay7Points, title: 'Invited Friend 7 Days Active' };
    default:
      return null;
  }
}

export async function awardReferralStageIdempotent(
  fs,
  {
    inviteeUid,
    stage,
    cfg = null,
    multiplier = 1,
    nowMs = Date.now(),
    pushUserNotification = null
  }
) {
  if (!fs || !fs.configured || !inviteeUid) return { ok: false, skipped: true };
  const conf = cfg || (await loadReferralConfig(fs));
  if (!conf.enabled) return { ok: false, skipped: true, reason: 'disabled' };

  const spec = getStageConfigPoints(stage, conf);
  if (!spec || spec.base <= 0) return { ok: false, skipped: true, reason: 'zero_points' };

  const points = applyMultiplier(spec.base, multiplier);
  const eventKey = `refev_${inviteeUid}_${stage}`;
  const refPath = `referrals/${inviteeUid}`;
  const eventPath = `referral_events/${eventKey}`;

  // Pre-read referral doc to find inviterUid so transaction can read inviterWallet
  const preRef = await fs.getDocument(refPath).catch(() => ({ exists: false }));
  if (!preRef.exists) return { ok: false, skipped: true, reason: 'not_referred' };
  const preData = preRef.data() || {};
  const inviterUid = String(preData.inviterUid || '').trim();
  if (!inviterUid || ['rejected', 'reversed'].includes(preData.status)) {
    return { ok: false, skipped: true, reason: 'ineligible_status' };
  }

  const inviterWalletPath = `reward_wallets/${inviterUid}`;
  const txId = `tx_${nowMs}_${stage}_${inviteeUid.slice(0, 10)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const txPath = `reward_transactions/${txId}`;

  const txResult = await fs.runTransaction(async (tx) => {
    const [refSnap, evSnap, invWalletSnap] = await Promise.all([
      tx.get(refPath),
      tx.get(eventPath),
      tx.get(inviterWalletPath)
    ]);

    if (!refSnap.exists || evSnap.exists) {
      return { ok: true, alreadyAwarded: true };
    }
    const ref = refSnap.data() || {};
    if (['rejected', 'reversed'].includes(ref.status)) {
      return { ok: true, skipped: true };
    }

    const invW = invWalletSnap.exists ? invWalletSnap.data() : {};
    const isHeld = ref.status === 'held';
    const prevStages = Array.isArray(ref.awardedStages) ? ref.awardedStages : [];
    if (prevStages.includes(stage)) {
      return { ok: true, alreadyAwarded: true };
    }

    const nextStages = [...prevStages, stage];
    let nextStatus = ref.status || 'registered';
    let qualifiedDelta = 0;
    let verifiedDelta = 0;

    if (!isHeld) {
      if (stage === 'verification' && !['qualified', 'rewarded'].includes(nextStatus)) {
        nextStatus = 'verified';
        verifiedDelta = 1;
      }
      if (stage === 'watch_session_5m') {
        if (!ref.qualified) qualifiedDelta = 1;
        nextStatus = 'rewarded';
      }
    }

    tx.set(
      eventPath,
      {
        eventKey,
        eventType: stage,
        inviterUid,
        inviteeUid,
        pointsAwarded: points,
        multiplierApplied: multiplier,
        status: isHeld ? 'held' : 'awarded'
      },
      { serverTimestampFields: ['createdAt'] }
    );

    const refUpdates = {
      awardedStages: nextStages,
      status: nextStatus,
      earnedForInviter: Number(ref.earnedForInviter || 0) + (isHeld ? 0 : points),
      heldPoints: Number(ref.heldPoints || 0) + (isHeld ? points : 0),
      ...(qualifiedDelta > 0 ? { qualified: true } : {})
    };
    const refTs = ['updatedAt'];
    if (qualifiedDelta > 0) refTs.push('qualifiedAt');
    tx.update(refPath, refUpdates, { serverTimestampFields: refTs });

    const nextWalletState = {
      uid: inviterUid,
      referralCode: String(invW.referralCode || ref.referralCode || ''),
      invitedCount: Number(invW.invitedCount || 0),
      registeredCount: Number(invW.registeredCount || 0),
      verifiedCount: Number(invW.verifiedCount || 0) + verifiedDelta,
      successfulReferrals: Number(invW.successfulReferrals || 0) + qualifiedDelta,
      earnedPoints: Number(invW.earnedPoints || 0) + (isHeld ? 0 : points),
      availablePoints: Number(invW.availablePoints || 0) + (isHeld ? 0 : points),
      pendingPoints: Number(invW.pendingPoints || 0) + (isHeld ? points : 0)
    };
    tx.set(inviterWalletPath, nextWalletState, {
      merge: true,
      serverTimestampFields: ['updatedAt']
    });

    tx.set(
      txPath,
      {
        txId,
        uid: inviterUid,
        type: 'earn',
        pointsDelta: points,
        title: spec.title,
        detail: `${ref.maskedInviteeName || 'Invited friend'} • ${stage.replace(/_/g, ' ')}`,
        status: isHeld ? 'pending' : 'completed',
        referenceId: eventKey
      },
      { serverTimestampFields: ['createdAt'] }
    );

    return {
      ok: true,
      awarded: true,
      isHeld,
      inviterUid,
      points,
      qualifiedDelta,
      wallet: { ...invW, ...nextWalletState }
    };
  });

  if (txResult && txResult.awarded && !txResult.isHeld) {
    await syncLeaderboardForWallet(fs, txResult.inviterUid, txResult.wallet, {
      deltaQualified: txResult.qualifiedDelta,
      deltaPoints: txResult.points,
      nowMs
    }).catch(() => {});

    if (typeof pushUserNotification === 'function') {
      await pushUserNotification(fs, txResult.inviterUid, {
        type: 'milestone',
        title: `+${txResult.points} Referral Points!`,
        message: `${spec.title} credited to your Rewards balance.`
      }).catch(() => {});
    }
  }

  return txResult;
}

export async function handleReferralProgressOnStreakActivity(fs, uid, { streakAfter = 0, totalActiveDays = 0, activeSeconds = 0, pushUserNotification = null }) {
  if (!fs || !fs.configured || !uid) return;
  const refSnap = await fs.getDocument(`referrals/${uid}`).catch(() => ({ exists: false }));
  if (!refSnap.exists) return;
  const [cfg, camp] = await Promise.all([
    loadReferralConfig(fs),
    loadActiveCampaignMultiplier(fs, Date.now())
  ]);

  if (activeSeconds >= 300) {
    await awardReferralStageIdempotent(fs, {
      inviteeUid: uid,
      stage: 'watch_session_5m',
      cfg,
      multiplier: camp.multiplier,
      pushUserNotification
    }).catch(() => {});
  }
  const activeCount = Math.max(Number(streakAfter || 0), Number(totalActiveDays || 0));
  if (activeCount >= 3) {
    await awardReferralStageIdempotent(fs, {
      inviteeUid: uid,
      stage: 'active_day_3',
      cfg,
      multiplier: camp.multiplier,
      pushUserNotification
    }).catch(() => {});
  }
  if (activeCount >= 7) {
    await awardReferralStageIdempotent(fs, {
      inviteeUid: uid,
      stage: 'active_day_7',
      cfg,
      multiplier: camp.multiplier,
      pushUserNotification
    }).catch(() => {});
  }
}

export async function handlePublicReferralRoute({
  route,
  request,
  body,
  fs,
  corsHeaders,
  jsonResponse
}) {
  if (request.method === 'POST' && route === '/api/v1/referrals/resolve') {
    const code = normalizeReferralCode(body.code || body.referralCode || '');
    if (!code) {
      return jsonResponse({ ok: true, valid: false, error: 'Invalid code format.' }, 200, corsHeaders);
    }
    if (!fs || !fs.configured) {
      return jsonResponse({ ok: true, valid: false }, 200, corsHeaders);
    }
    const [codeSnap, cfg, camp] = await Promise.all([
      fs.getDocument(`referral_codes/${code}`).catch(() => ({ exists: false })),
      loadReferralConfig(fs),
      loadActiveCampaignMultiplier(fs, Date.now())
    ]);
    const valid = Boolean(codeSnap.exists && (codeSnap.data() || {}).active !== false && cfg.enabled);
    return jsonResponse(
      {
        ok: true,
        valid,
        code: valid ? code : '',
        welcomePoints: valid ? cfg.inviteeWelcomePoints : 0,
        welcomeAdFreeMinutes: valid ? cfg.inviteeWelcomeAdFreeMinutes : 0,
        activeCampaign: camp.activeCampaign
      },
      200,
      corsHeaders
    );
  }

  if (request.method === 'GET' && route === '/api/v1/referrals/campaigns') {
    const nowMs = Date.now();
    const [cfg, camp] = await Promise.all([
      loadReferralConfig(fs),
      loadActiveCampaignMultiplier(fs, nowMs)
    ]);
    return jsonResponse(
      {
        ok: true,
        enabled: cfg.enabled,
        multiplier: camp.multiplier,
        activeCampaign: camp.activeCampaign,
        campaigns: camp.campaigns.filter((c) => c.active === true)
      },
      200,
      corsHeaders
    );
  }

  return null;
}

export async function handleReferralRoute({
  route,
  request,
  urlObj,
  body,
  decoded,
  uid,
  env,
  fs,
  corsHeaders,
  jsonResponse,
  emitAdminAlert,
  pushUserNotification
}) {
  if (!route.startsWith('/api/v1/referrals/') && !route.startsWith('/api/v1/rewards/')) {
    return null;
  }

  const nowMs = Date.now();
  const todayUtc = toUtcDateKey(nowMs);
  const botUsername = String((env && env.TELEGRAM_BOT_USERNAME) || 'ADMxTVBot').trim().replace(/^@/, '') || 'ADMxTVBot';

  // --- REFERRALS ROUTES ---

  if (
    request.method === 'GET' &&
    (route === '/api/v1/referrals/me' || route === '/api/v1/referrals/code' || route === '/api/v1/referrals/stats')
  ) {
    const clientIp = getClientIp(request);
    const ipHash = clientIp ? (await sha256Hex(clientIp)).slice(0, 20) : '';
    const [wallet, cfg, camp, attributionSnap, milestoneDocs] = await Promise.all([
      ensureReferralWalletAndCode(fs, uid, { decoded, ipHash }),
      loadReferralConfig(fs),
      loadActiveCampaignMultiplier(fs, nowMs),
      fs.getDocument(`referrals/${uid}`).catch(() => ({ exists: false })),
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'referral_milestones' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'uid' },
              op: 'EQUAL',
              value: { stringValue: uid }
            }
          },
          limit: 30
        }
      }).catch(() => [])
    ]);

    // Auto-evaluate first_login & email_verification stages if user was invited
    if (attributionSnap.exists) {
      await awardReferralStageIdempotent(fs, {
        inviteeUid: uid,
        stage: 'first_login',
        cfg,
        multiplier: camp.multiplier,
        nowMs,
        pushUserNotification
      }).catch(() => {});

      if (decoded && decoded.email_verified === true) {
        await awardReferralStageIdempotent(fs, {
          inviteeUid: uid,
          stage: 'verification',
          cfg,
          multiplier: camp.multiplier,
          nowMs,
          pushUserNotification
        }).catch(() => {});
      }
    }

    const claimedMap = new Map();
    for (const mDoc of milestoneDocs) {
      const md = mDoc.data() || {};
      claimedMap.set(Number(md.tier), Boolean(md.claimed));
    }

    const milestones = REFERRAL_MILESTONES.map((m) => ({
      ...m,
      progress: Math.min(m.tier, wallet.successfulReferrals),
      unlocked: wallet.successfulReferrals >= m.tier,
      claimed: claimedMap.get(m.tier) === true,
      claimable: wallet.successfulReferrals >= m.tier && claimedMap.get(m.tier) !== true
    }));

    const urls = buildReferralUrls(wallet.referralCode, botUsername);

    return jsonResponse(
      {
        ok: true,
        serverTimeMs: nowMs,
        utcDate: todayUtc,
        config: cfg,
        multiplier: camp.multiplier,
        activeCampaign: camp.activeCampaign,
        wallet,
        urls,
        tierLabel: computeTierLabel(wallet.successfulReferrals),
        referredBy: attributionSnap.exists
          ? {
              code: String((attributionSnap.data() || {}).referralCode || ''),
              status: String((attributionSnap.data() || {}).status || 'registered')
            }
          : null,
        milestones,
        catalog: REWARD_STORE_CATALOG
      },
      200,
      corsHeaders
    );
  }

  if (request.method === 'POST' && route === '/api/v1/referrals/attribute') {
    const code = normalizeReferralCode(body.code || body.referralCode || '');
    if (!code) {
      return jsonResponse({ ok: false, code: 'INVALID_CODE', error: 'Invalid referral code format.' }, 400, corsHeaders);
    }

    const source = String(body.source || 'web').trim().slice(0, 40) || 'web';
    const rawDevFp = String(body.deviceFingerprint || '').trim().slice(0, 128);
    const clientIp = getClientIp(request);
    const [ipHash, deviceHash, cfg, camp, codeSnap, existingRefSnap, streakSnap, userSnap] = await Promise.all([
      clientIp ? sha256Hex(clientIp).then((h) => h.slice(0, 20)) : Promise.resolve(''),
      rawDevFp ? sha256Hex(rawDevFp).then((h) => h.slice(0, 20)) : Promise.resolve(''),
      loadReferralConfig(fs),
      loadActiveCampaignMultiplier(fs, nowMs),
      fs.getDocument(`referral_codes/${code}`).catch(() => ({ exists: false })),
      fs.getDocument(`referrals/${uid}`).catch(() => ({ exists: false })),
      fs.getDocument(`users/${uid}/engagement/streak`).catch(() => ({ exists: false })),
      fs.getDocument(`users/${uid}`).catch(() => ({ exists: false }))
    ]);

    if (!cfg.enabled) {
      return jsonResponse({ ok: false, code: 'SYSTEM_DISABLED', error: 'Referral program is temporarily paused.' }, 403, corsHeaders);
    }
    if (!codeSnap.exists || (codeSnap.data() || {}).active === false) {
      return jsonResponse({ ok: false, code: 'CODE_NOT_FOUND', error: 'Referral code not found or inactive.' }, 404, corsHeaders);
    }
    const inviterUid = String((codeSnap.data() || {}).ownerUid || '').trim();
    if (!inviterUid) {
      return jsonResponse({ ok: false, code: 'CODE_NOT_FOUND', error: 'Referral code owner missing.' }, 404, corsHeaders);
    }
    if (inviterUid === uid) {
      return jsonResponse({ ok: false, code: 'SELF_REFERRAL', error: 'You cannot refer yourself.' }, 400, corsHeaders);
    }
    if (existingRefSnap.exists) {
      const ex = existingRefSnap.data() || {};
      return jsonResponse(
        {
          ok: true,
          alreadyAttributed: true,
          code: ex.referralCode || code,
          status: ex.status || 'registered'
        },
        200,
        corsHeaders
      );
    }

    // Check account eligibility (must not already have prior streak history or aged account beyond attribution window)
    if (streakSnap.exists && Number((streakSnap.data() || {}).totalActiveDays || 0) > 0) {
      return jsonResponse(
        { ok: false, code: 'EXISTING_ACCOUNT', error: 'Referral attribution is only available for newly joined accounts.' },
        409,
        corsHeaders
      );
    }
    if (userSnap.exists) {
      const uCreatedIso = tsToIso((userSnap.data() || {}).createdAt);
      const uCreatedMs = uCreatedIso ? Date.parse(uCreatedIso) : 0;
      const maxWindowMs = cfg.attributionWindowHours * 3600000;
      if (uCreatedMs > 0 && nowMs - uCreatedMs > maxWindowMs) {
        return jsonResponse(
          { ok: false, code: 'ATTRIBUTION_WINDOW_EXPIRED', error: 'Referral attribution window has expired for this account.' },
          409,
          corsHeaders
        );
      }
    }

    // Ensure wallet for invitee and inspect inviter wallet for shared-signal fraud scoring
    const [inviteeWallet, inviterWalletSnap, sameIpSignals, sameDevSignals] = await Promise.all([
      ensureReferralWalletAndCode(fs, uid, { decoded, ipHash, deviceHash }),
      fs.getDocument(`reward_wallets/${inviterUid}`).catch(() => ({ exists: false })),
      ipHash
        ? fs.runQuery({
            structuredQuery: {
              from: [{ collectionId: 'referrals' }],
              where: {
                fieldFilter: { field: { fieldPath: 'ipHash' }, op: 'EQUAL', value: { stringValue: ipHash } }
              },
              limit: 20
            }
          }).catch(() => [])
        : Promise.resolve([]),
      deviceHash
        ? fs.runQuery({
            structuredQuery: {
              from: [{ collectionId: 'referrals' }],
              where: {
                fieldFilter: { field: { fieldPath: 'deviceHash' }, op: 'EQUAL', value: { stringValue: deviceHash } }
              },
              limit: 20
            }
          }).catch(() => [])
        : Promise.resolve([])
    ]);

    const invW = inviterWalletSnap.exists ? inviterWalletSnap.data() : {};
    const risk = evaluateReferralRisk({
      inviterUid,
      inviteeUid: uid,
      dailyInvitesForIp: sameIpSignals.length,
      dailyInvitesForDevice: sameDevSignals.length,
      inviterIpHash: String(invW.ipHash || ''),
      inviteeIpHash: ipHash,
      inviterDeviceHash: String(invW.deviceHash || ''),
      inviteeDeviceHash: deviceHash,
      cfg
    });

    if (risk.rejected) {
      return jsonResponse({ ok: false, code: risk.reason || 'REJECTED', error: 'Referral rejected.' }, 400, corsHeaders);
    }

    const maskedInviteeName = inviteeWallet.displayNameMasked || maskUserDisplayName(decoded && decoded.name, uid);
    const welcomePts = !risk.held ? applyMultiplier(cfg.inviteeWelcomePoints, camp.multiplier) : 0;
    const welcomeAdFreeMin = !risk.held ? cfg.inviteeWelcomeAdFreeMinutes : 0;
    const inviteeEntPath = `users/${uid}/entitlements/adFree`;
    const inviteeWalletPath = `reward_wallets/${uid}`;
    const inviterWalletPath = `reward_wallets/${inviterUid}`;
    const refPath = `referrals/${uid}`;
    const welcomeTxId = `tx_w_${nowMs}_${uid.slice(0, 12)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');

    const attrResult = await fs.runTransaction(async (tx) => {
      const [rSnap, invSnap, myWSnap, myEntSnap] = await Promise.all([
        tx.get(refPath),
        tx.get(inviterWalletPath),
        tx.get(inviteeWalletPath),
        tx.get(inviteeEntPath)
      ]);
      if (rSnap.exists) {
        return { ok: true, alreadyAttributed: true, referral: rSnap.data() };
      }

      const invData = invSnap.exists ? invSnap.data() : {};
      const myData = myWSnap.exists ? myWSnap.data() : inviteeWallet;

      tx.set(
        refPath,
        {
          inviteeUid: uid,
          inviterUid,
          referralCode: code,
          status: risk.held ? 'held' : 'registered',
          source,
          maskedInviteeName,
          ipHash,
          deviceHash,
          riskScore: risk.riskScore,
          riskFlags: risk.riskFlags,
          earnedForInviter: 0,
          heldPoints: 0,
          awardedStages: [],
          qualified: false
        },
        { serverTimestampFields: ['createdAt', 'updatedAt'] }
      );

      tx.set(
        inviterWalletPath,
        {
          uid: inviterUid,
          referralCode: String(invData.referralCode || code),
          invitedCount: Number(invData.invitedCount || 0) + 1,
          registeredCount: Number(invData.registeredCount || 0) + 1
        },
        { merge: true, serverTimestampFields: ['updatedAt'] }
      );

      let stackedEnt = null;
      if (welcomePts > 0 || welcomeAdFreeMin > 0) {
        tx.set(
          inviteeWalletPath,
          {
            earnedPoints: Number(myData.earnedPoints || 0) + welcomePts,
            availablePoints: Number(myData.availablePoints || 0) + welcomePts
          },
          { merge: true, serverTimestampFields: ['updatedAt'] }
        );

        if (welcomePts > 0) {
          tx.set(
            `reward_transactions/${welcomeTxId}`,
            {
              txId: welcomeTxId,
              uid,
              type: 'welcome',
              pointsDelta: welcomePts,
              title: 'Referral Welcome Bonus',
              detail: `Joined with invite code ${code}`,
              status: 'completed',
              referenceId: `ref_welcome_${uid}`
            },
            { serverTimestampFields: ['createdAt'] }
          );
        }

        if (welcomeAdFreeMin > 0) {
          const curExp = myEntSnap.exists ? Number(myEntSnap.data().expiresAtMs || 0) : 0;
          const prevTotal = myEntSnap.exists ? Number(myEntSnap.data().totalBonusMinutesGranted || 0) : 0;
          stackedEnt = calculateStackedExpiration({
            currentExpiresAtMs: curExp,
            bonusMinutes: welcomeAdFreeMin,
            nowMs,
            maxStackedHours: 0
          });
          tx.set(
            inviteeEntPath,
            {
              isActive: stackedEnt.isActive,
              expiresAtMs: stackedEnt.expiresAtMs,
              totalBonusMinutesGranted: prevTotal + welcomeAdFreeMin,
              lastRewardId: `welcome_${code}`,
              source: 'referral_welcome'
            },
            { serverTimestampFields: ['updatedAt'] }
          );
        }
      }

      return {
        ok: true,
        alreadyAttributed: false,
        welcomePointsGranted: welcomePts,
        welcomeAdFreeMinutesGranted: welcomeAdFreeMin,
        adFreeExpiresAtMs: stackedEnt ? stackedEnt.expiresAtMs : 0
      };
    });

    if (attrResult.alreadyAttributed) {
      return jsonResponse(attrResult, 200, corsHeaders);
    }

    if (risk.held) {
      const riskId = `rk_${nowMs}_${uid.slice(0, 10)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
      await fs.setDocument(
        `referral_risk_events/${riskId}`,
        {
          riskId,
          inviterUid,
          inviteeUid: uid,
          referralCode: code,
          reason: risk.reason || 'risk_threshold_exceeded',
          riskScore: risk.riskScore,
          riskFlags: risk.riskFlags,
          status: 'held'
        },
        { serverTimestampFields: ['createdAt'] }
      ).catch(() => {});

      if (typeof emitAdminAlert === 'function') {
        await emitAdminAlert(fs, env, {
          severity: 'warning',
          type: 'fraud_flag',
          title: 'Referral Held for Risk Review',
          message: `Code ${code} triggered ${risk.riskFlags.join(', ')} (score ${risk.riskScore}).`,
          targetUid: inviterUid,
          notifyTelegram: true
        }).catch(() => {});
      }
    }

    // Trigger registration & first_login (and verification if already email_verified)
    await awardReferralStageIdempotent(fs, {
      inviteeUid: uid,
      stage: 'registration',
      cfg,
      multiplier: camp.multiplier,
      nowMs,
      pushUserNotification
    }).catch(() => {});

    await awardReferralStageIdempotent(fs, {
      inviteeUid: uid,
      stage: 'first_login',
      cfg,
      multiplier: camp.multiplier,
      nowMs,
      pushUserNotification
    }).catch(() => {});

    if (decoded && decoded.email_verified === true) {
      await awardReferralStageIdempotent(fs, {
        inviteeUid: uid,
        stage: 'verification',
        cfg,
        multiplier: camp.multiplier,
        nowMs,
        pushUserNotification
      }).catch(() => {});
    }

    if (typeof pushUserNotification === 'function' && !risk.held) {
      await pushUserNotification(fs, uid, {
        type: 'reward_claimed',
        title: `Welcome! +${attrResult.welcomePointsGranted} Pts & Ad-Free Trial`,
        message: `Invite code ${code} applied! Enjoy your welcome points and Ad-Free viewing.`
      }).catch(() => {});
    }

    return jsonResponse(
      {
        ok: true,
        attributed: true,
        held: risk.held,
        code,
        ...attrResult
      },
      200,
      corsHeaders
    );
  }

  if (request.method === 'GET' && route === '/api/v1/referrals/list') {
    const docs = await fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'referrals' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'inviterUid' },
            op: 'EQUAL',
            value: { stringValue: uid }
          }
        },
        limit: 60
      }
    }).catch(() => []);

    const items = docs
      .map((d) => {
        const data = d.data() || {};
        return {
          inviteeMasked: String(data.maskedInviteeName || 'U***r'),
          status: String(data.status || 'registered'),
          source: String(data.source || 'web'),
          earnedPoints: Number(data.earnedForInviter || 0),
          heldPoints: Number(data.heldPoints || 0),
          awardedStages: Array.isArray(data.awardedStages) ? data.awardedStages : [],
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt)
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    return jsonResponse({ ok: true, items }, 200, corsHeaders);
  }

  if (request.method === 'GET' && route === '/api/v1/referrals/leaderboard') {
    const rawPeriod = String(urlObj.searchParams.get('period') || 'all').toLowerCase();
    const period = ['daily', 'weekly', 'monthly', 'all'].includes(rawPeriod) ? rawPeriod : 'all';
    const expectedKey =
      period === 'daily'
        ? todayUtc
        : period === 'weekly'
          ? isoUtcWeekKey(nowMs)
          : period === 'monthly'
            ? toMonthKey(nowMs)
            : 'all';

    const [wallet, docs, uidHashFull] = await Promise.all([
      ensureReferralWalletAndCode(fs, uid, { decoded }),
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'referral_leaderboard' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'period' },
              op: 'EQUAL',
              value: { stringValue: period }
            }
          },
          limit: 50
        }
      }).catch(() => []),
      sha256Hex(uid)
    ]);

    const myEntryId = `${period}_${uidHashFull.slice(0, 16)}`;
    const filtered = docs
      .map((d) => {
        const x = d.data() || {};
        return {
          entryId: String(x.entryId || d.id),
          period: String(x.period || period),
          periodKey: String(x.periodKey || 'all'),
          displayName: String(x.displayName || 'Viewer'),
          tierLabel: String(x.tierLabel || 'Explorer'),
          qualifiedCount: Number(x.qualifiedCount || 0),
          points: Number(x.points || 0),
          isMe: String(x.entryId || d.id) === myEntryId
        };
      })
      .filter((x) => x.periodKey === expectedKey && (x.points > 0 || x.qualifiedCount > 0))
      .sort((a, b) => (b.qualifiedCount - a.qualifiedCount) || (b.points - a.points))
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

    const myRankObj = filtered.find((e) => e.isMe) || {
      rank: null,
      displayName: wallet.displayNameMasked,
      tierLabel: computeTierLabel(wallet.successfulReferrals),
      qualifiedCount: period === 'all' ? wallet.successfulReferrals : 0,
      points: period === 'all' ? wallet.earnedPoints : 0,
      isMe: true
    };

    return jsonResponse(
      {
        ok: true,
        period,
        periodKey: expectedKey,
        leaderboardOptOut: Boolean(wallet.leaderboardOptOut),
        entries: filtered.slice(0, 30),
        myRank: myRankObj
      },
      200,
      corsHeaders
    );
  }

  if (request.method === 'GET' && route === '/api/v1/referrals/milestones') {
    const [wallet, milestoneDocs] = await Promise.all([
      ensureReferralWalletAndCode(fs, uid, { decoded }),
      fs.runQuery({
        structuredQuery: {
          from: [{ collectionId: 'referral_milestones' }],
          where: {
            fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: uid } }
          },
          limit: 30
        }
      }).catch(() => [])
    ]);
    const claimedMap = new Map();
    for (const d of milestoneDocs) {
      const m = d.data() || {};
      claimedMap.set(Number(m.tier), Boolean(m.claimed));
    }
    const milestones = REFERRAL_MILESTONES.map((m) => ({
      ...m,
      progress: Math.min(m.tier, wallet.successfulReferrals),
      unlocked: wallet.successfulReferrals >= m.tier,
      claimed: claimedMap.get(m.tier) === true,
      claimable: wallet.successfulReferrals >= m.tier && claimedMap.get(m.tier) !== true
    }));
    return jsonResponse({ ok: true, successfulReferrals: wallet.successfulReferrals, milestones }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/api/v1/referrals/milestones/claim') {
    const tier = Math.floor(Number(body.tier || 0));
    const milestone = REFERRAL_MILESTONES.find((m) => m.tier === tier);
    if (!milestone) {
      return jsonResponse({ ok: false, error: 'Invalid referral milestone tier.' }, 400, corsHeaders);
    }

    const recordId = `${uid}_t${tier}`;
    const recordPath = `referral_milestones/${recordId}`;
    const walletPath = `reward_wallets/${uid}`;
    const txId = `tx_ms_${nowMs}_t${tier}_${uid.slice(0, 8)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');

    const res = await fs.runTransaction(async (tx) => {
      const [wSnap, mSnap] = await Promise.all([tx.get(walletPath), tx.get(recordPath)]);
      if (!wSnap.exists) return { ok: false, status: 404, error: 'Wallet not initialized.' };
      const w = wSnap.data() || {};
      if (Number(w.successfulReferrals || 0) < tier) {
        return { ok: false, status: 400, error: `Requires ${tier} qualified referrals to unlock.` };
      }
      if (mSnap.exists && (mSnap.data() || {}).claimed) {
        return { ok: false, status: 409, error: 'Milestone already claimed.' };
      }

      const prevBadges = Array.isArray(w.unlockedBadges) ? w.unlockedBadges : [];
      const nextBadges = prevBadges.includes(milestone.badgeId)
        ? prevBadges
        : [...prevBadges, milestone.badgeId];

      const nextWallet = {
        ...w,
        earnedPoints: Number(w.earnedPoints || 0) + milestone.bonusPoints,
        availablePoints: Number(w.availablePoints || 0) + milestone.bonusPoints,
        unlockedBadges: nextBadges
      };

      tx.set(
        recordPath,
        {
          recordId,
          uid,
          tier,
          bonusPoints: milestone.bonusPoints,
          badgeId: milestone.badgeId,
          claimed: true
        },
        { serverTimestampFields: ['claimedAt'] }
      );
      tx.set(walletPath, nextWallet, { merge: true, serverTimestampFields: ['updatedAt'] });
      tx.set(
        `reward_transactions/${txId}`,
        {
          txId,
          uid,
          type: 'milestone',
          pointsDelta: milestone.bonusPoints,
          title: `${milestone.title} Milestone Bonus`,
          detail: `Tier ${tier} referrals • Unlocked ${milestone.badgeId}`,
          status: 'completed',
          referenceId: recordId
        },
        { serverTimestampFields: ['createdAt'] }
      );

      return { ok: true, tier, bonusPoints: milestone.bonusPoints, badgeId: milestone.badgeId, wallet: nextWallet };
    });

    if (!res.ok) {
      return jsonResponse({ ok: false, error: res.error }, res.status || 400, corsHeaders);
    }

    await syncLeaderboardForWallet(fs, uid, res.wallet, { deltaPoints: res.bonusPoints, nowMs }).catch(() => {});
    if (typeof pushUserNotification === 'function') {
      await pushUserNotification(fs, uid, {
        type: 'milestone',
        title: `${milestone.title} Claimed (+${milestone.bonusPoints} Pts)!`,
        message: `You also unlocked the ${milestone.title} badge.`
      }).catch(() => {});
    }
    return jsonResponse(res, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/api/v1/referrals/privacy') {
    const optOut = Boolean(body.leaderboardOptOut);
    const wallet = await ensureReferralWalletAndCode(fs, uid, { decoded });
    const nextWallet = { ...wallet, leaderboardOptOut: optOut };
    await fs.setDocument(
      `reward_wallets/${uid}`,
      { leaderboardOptOut: optOut },
      { merge: true, serverTimestampFields: ['updatedAt'] }
    );
    await syncLeaderboardForWallet(fs, uid, nextWallet, { nowMs }).catch(() => {});
    return jsonResponse({ ok: true, leaderboardOptOut: optOut }, 200, corsHeaders);
  }

  // --- REWARDS STORE, DAILY CHEST & LEDGER ROUTES ---

  if (request.method === 'GET' && route === '/api/v1/rewards/balance') {
    const [wallet, cfg, entSnap] = await Promise.all([
      ensureReferralWalletAndCode(fs, uid, { decoded }),
      loadReferralConfig(fs),
      fs.getDocument(`users/${uid}/entitlements/adFree`).catch(() => ({ exists: false }))
    ]);
    const ent = entSnap.exists ? entSnap.data() || {} : {};
    const expiresAtMs = Number(ent.expiresAtMs || 0);
    return jsonResponse(
      {
        ok: true,
        serverTimeMs: nowMs,
        utcDate: todayUtc,
        wallet,
        claimedDailyToday: wallet.lastDailyClaimDate === todayUtc,
        dailyRewardPoints: cfg.dailyCheckInRewardPoints,
        entitlement: {
          isActive: Boolean(ent.isActive) && expiresAtMs > nowMs,
          expiresAtMs,
          totalBonusMinutesGranted: Number(ent.totalBonusMinutesGranted || 0)
        },
        catalog: REWARD_STORE_CATALOG,
        milestoneBadges: REFERRAL_MILESTONES
      },
      200,
      corsHeaders
    );
  }

  if (request.method === 'GET' && route === '/api/v1/rewards/history') {
    const docs = await fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'reward_transactions' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'uid' },
            op: 'EQUAL',
            value: { stringValue: uid }
          }
        },
        limit: 50
      }
    }).catch(() => []);

    const items = docs
      .map((d) => {
        const x = d.data() || {};
        return {
          txId: String(x.txId || d.id),
          type: String(x.type || 'earn'),
          pointsDelta: Number(x.pointsDelta || 0),
          title: String(x.title || ''),
          detail: String(x.detail || ''),
          status: String(x.status || 'completed'),
          createdAt: tsToIso(x.createdAt)
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    return jsonResponse({ ok: true, items }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/api/v1/rewards/daily-claim') {
    const wallet = await ensureReferralWalletAndCode(fs, uid, { decoded });
    const cfg = await loadReferralConfig(fs);
    const rewardPts = Math.max(1, Number(cfg.dailyCheckInRewardPoints || 25));
    const walletPath = `reward_wallets/${uid}`;
    const txId = `tx_daily_${todayUtc.replace(/-/g, '')}_${uid.slice(0, 10)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');

    const res = await fs.runTransaction(async (tx) => {
      const [wSnap, tSnap] = await Promise.all([tx.get(walletPath), tx.get(`reward_transactions/${txId}`)]);
      const w = wSnap.exists ? wSnap.data() : wallet;
      if (w.lastDailyClaimDate === todayUtc || tSnap.exists) {
        return { ok: false, status: 409, code: 'ALREADY_CLAIMED_TODAY', error: 'Daily reward already claimed today (UTC).' };
      }
      const nextWallet = {
        ...w,
        earnedPoints: Number(w.earnedPoints || 0) + rewardPts,
        availablePoints: Number(w.availablePoints || 0) + rewardPts,
        lastDailyClaimDate: todayUtc
      };
      tx.set(walletPath, nextWallet, { merge: true, serverTimestampFields: ['updatedAt'] });
      tx.set(
        `reward_transactions/${txId}`,
        {
          txId,
          uid,
          type: 'daily',
          pointsDelta: rewardPts,
          title: 'Daily Rewards Chest',
          detail: `UTC Check-In (${todayUtc}) • ${sanitizePlatform(body.platform)}`,
          status: 'completed',
          referenceId: `daily_${todayUtc}`
        },
        { serverTimestampFields: ['createdAt'] }
      );
      return { ok: true, pointsAwarded: rewardPts, utcDate: todayUtc, wallet: nextWallet };
    });

    if (!res.ok) {
      return jsonResponse({ ok: false, code: res.code, error: res.error }, res.status || 400, corsHeaders);
    }
    return jsonResponse(res, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/api/v1/rewards/redeem') {
    const itemId = String(body.itemId || '').trim();
    const item = REWARD_STORE_CATALOG.find((x) => x.id === itemId);
    if (!item) {
      return jsonResponse({ ok: false, error: 'Reward item not found.' }, 404, corsHeaders);
    }

    await ensureReferralWalletAndCode(fs, uid, { decoded });
    const walletPath = `reward_wallets/${uid}`;
    const entPath = `users/${uid}/entitlements/adFree`;
    const txId = `tx_rdm_${nowMs}_${itemId}_${uid.slice(0, 8)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');

    const res = await fs.runTransaction(async (tx) => {
      const [wSnap, entSnap] = await Promise.all([tx.get(walletPath), tx.get(entPath)]);
      if (!wSnap.exists) return { ok: false, status: 404, error: 'Wallet not found.' };
      const w = wSnap.data() || {};
      const available = Number(w.availablePoints || 0);
      if (available < item.costPoints) {
        return {
          ok: false,
          status: 400,
          code: 'INSUFFICIENT_POINTS',
          error: `Need ${item.costPoints} points (you have ${available}).`
        };
      }

      const prevBadges = Array.isArray(w.unlockedBadges) ? w.unlockedBadges : [];
      if (item.kind === 'badge' && prevBadges.includes(item.badgeId)) {
        return { ok: false, status: 409, code: 'BADGE_ALREADY_OWNED', error: 'You have already unlocked this badge.' };
      }

      const nextWalletUpdates = {
        availablePoints: available - item.costPoints
      };
      let entitlementRes = null;

      if (item.kind === 'freeze') {
        nextWalletUpdates.bonusFreezes = Number(w.bonusFreezes || 0) + Number(item.freezeCount || 1);
      } else if (item.kind === 'badge') {
        nextWalletUpdates.unlockedBadges = [...prevBadges, item.badgeId];
      } else if (item.kind === 'adfree') {
        const currentExp = entSnap.exists ? Number(entSnap.data().expiresAtMs || 0) : 0;
        const prevTotalMin = entSnap.exists ? Number(entSnap.data().totalBonusMinutesGranted || 0) : 0;
        const stacked = calculateStackedExpiration({
          currentExpiresAtMs: currentExp,
          bonusMinutes: item.bonusMinutes,
          nowMs,
          maxStackedHours: 0
        });
        entitlementRes = {
          isActive: stacked.isActive,
          expiresAtMs: stacked.expiresAtMs,
          totalBonusMinutesGranted: prevTotalMin + item.bonusMinutes,
          lastRewardId: txId,
          source: 'referral_redeem'
        };
        tx.set(entPath, entitlementRes, { serverTimestampFields: ['updatedAt'] });
      }

      tx.update(walletPath, nextWalletUpdates, { serverTimestampFields: ['updatedAt'] });
      tx.set(
        `reward_transactions/${txId}`,
        {
          txId,
          uid,
          type: 'redeem',
          pointsDelta: -item.costPoints,
          title: `Redeemed: ${item.title}`,
          detail: item.description,
          status: 'completed',
          referenceId: item.id
        },
        { serverTimestampFields: ['createdAt'] }
      );

      return {
        ok: true,
        txId,
        item,
        availablePoints: nextWalletUpdates.availablePoints,
        bonusFreezes: nextWalletUpdates.bonusFreezes !== undefined ? nextWalletUpdates.bonusFreezes : Number(w.bonusFreezes || 0),
        unlockedBadges: nextWalletUpdates.unlockedBadges || prevBadges,
        entitlement: entitlementRes
      };
    });

    if (!res.ok) {
      return jsonResponse({ ok: false, code: res.code, error: res.error }, res.status || 400, corsHeaders);
    }

    if (typeof pushUserNotification === 'function') {
      await pushUserNotification(fs, uid, {
        type: 'reward_claimed',
        title: `Redeemed: ${item.title}`,
        message: `Spent ${item.costPoints} points. Enjoy your reward!`
      }).catch(() => {});
    }

    return jsonResponse(res, 200, corsHeaders);
  }

  return jsonResponse({ ok: false, error: 'Referral/Rewards route not found.' }, 404, corsHeaders);
}

export async function handleReferralAdminRoute({
  route,
  request,
  body,
  decoded,
  uid,
  env,
  fs,
  corsHeaders,
  jsonResponse,
  requireRole,
  writeAuditLog,
  emitAdminAlert,
  pushUserNotification
}) {
  if (!route.startsWith('/admin/referrals/')) return null;

  const nowMs = Date.now();

  if (request.method === 'GET' && route === '/admin/referrals/overview') {
    const denied = requireRole('analyst');
    if (denied) return denied;

    const [cfg, campInfo, referralDocs, riskDocs, walletDocs] = await Promise.all([
      loadReferralConfig(fs),
      loadActiveCampaignMultiplier(fs, nowMs),
      fs.runQuery({ structuredQuery: { from: [{ collectionId: 'referrals' }], limit: 120 } }).catch(() => []),
      fs.runQuery({ structuredQuery: { from: [{ collectionId: 'referral_risk_events' }], limit: 80 } }).catch(() => []),
      fs.runQuery({ structuredQuery: { from: [{ collectionId: 'reward_wallets' }], limit: 120 } }).catch(() => [])
    ]);

    let totalReferrals = 0;
    let qualifiedCount = 0;
    let heldCount = 0;
    let rejectedCount = 0;

    const referrals = referralDocs
      .map((d) => {
        const x = d.data() || {};
        totalReferrals += 1;
        if (x.qualified || ['qualified', 'rewarded'].includes(x.status)) qualifiedCount += 1;
        if (x.status === 'held') heldCount += 1;
        if (['rejected', 'reversed'].includes(x.status)) rejectedCount += 1;
        return {
          inviteeUid: String(x.inviteeUid || d.id),
          inviterUid: String(x.inviterUid || ''),
          referralCode: String(x.referralCode || ''),
          maskedInviteeName: String(x.maskedInviteeName || ''),
          status: String(x.status || 'registered'),
          source: String(x.source || 'web'),
          riskScore: Number(x.riskScore || 0),
          riskFlags: Array.isArray(x.riskFlags) ? x.riskFlags : [],
          earnedForInviter: Number(x.earnedForInviter || 0),
          heldPoints: Number(x.heldPoints || 0),
          createdAt: tsToIso(x.createdAt)
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    let totalIssuedPoints = 0;
    let totalAvailablePoints = 0;
    let totalPendingPoints = 0;
    for (const wDoc of walletDocs) {
      const w = wDoc.data() || {};
      totalIssuedPoints += Number(w.earnedPoints || 0);
      totalAvailablePoints += Number(w.availablePoints || 0);
      totalPendingPoints += Number(w.pendingPoints || 0);
    }

    const riskEvents = riskDocs
      .map((r) => {
        const x = r.data() || {};
        return {
          riskId: String(x.riskId || r.id),
          inviterUid: String(x.inviterUid || ''),
          inviteeUid: String(x.inviteeUid || ''),
          referralCode: String(x.referralCode || ''),
          reason: String(x.reason || ''),
          riskScore: Number(x.riskScore || 0),
          riskFlags: Array.isArray(x.riskFlags) ? x.riskFlags : [],
          status: String(x.status || 'held'),
          createdAt: tsToIso(x.createdAt)
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const conversionRate = totalReferrals > 0 ? Math.round((qualifiedCount / totalReferrals) * 1000) / 10 : 0;

    return jsonResponse(
      {
        ok: true,
        config: cfg,
        multiplier: campInfo.multiplier,
        activeCampaign: campInfo.activeCampaign,
        campaigns: campInfo.campaigns,
        kpis: {
          totalReferrals,
          qualifiedCount,
          heldCount,
          rejectedCount,
          conversionRate,
          totalIssuedPoints,
          totalAvailablePoints,
          totalPendingPoints,
          walletsCount: walletDocs.length,
          openRiskAlerts: riskEvents.filter((r) => ['pending_review', 'held'].includes(r.status)).length
        },
        referrals: referrals.slice(0, 80),
        riskEvents: riskEvents.slice(0, 50)
      },
      200,
      corsHeaders
    );
  }

  if (request.method === 'POST' && route === '/admin/referrals/config') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const val = validateReferralConfigInput(body);
    if (!val.ok) {
      return jsonResponse({ ok: false, error: val.error }, 400, corsHeaders);
    }
    await fs.setDocument(
      'systemConfig/referralRewards',
      { ...val.value, updatedBy: decoded.email || uid },
      { serverTimestampFields: ['updatedAt'] }
    );
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'referral_config_updated',
      detail: `enabled=${val.value.enabled}, reg=${val.value.registrationPoints}, welcome=${val.value.inviteeWelcomePoints}, adFreeTrial=${val.value.inviteeWelcomeAdFreeMinutes}m`
    }).catch(() => {});
    return jsonResponse({ ok: true, config: val.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/referrals/campaigns') {
    const denied = requireRole('admin');
    if (denied) return denied;
    const campaignId = String(body.campaignId || `camp_${nowMs}`).replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 48);
    const title = String(body.title || '').trim().slice(0, 80);
    const titleBn = String(body.titleBn || title).trim().slice(0, 80);
    const multiplier = Math.min(10, Math.max(1, Number(body.multiplier || 2)));
    const active = body.active !== false;
    const startsAt = String(body.startsAt || '').trim();
    const endsAt = String(body.endsAt || '').trim();

    if (!title) {
      return jsonResponse({ ok: false, error: 'Campaign title is required.' }, 400, corsHeaders);
    }

    const docData = {
      campaignId,
      title,
      titleBn,
      multiplier,
      active,
      ...(startsAt ? { startsAt } : {}),
      ...(endsAt ? { endsAt } : {})
    };
    await fs.setDocument(`referral_campaigns/${campaignId}`, docData, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: 'referral_campaign_saved',
      detail: `${campaignId} (${title}, ${multiplier}x, active=${active})`
    }).catch(() => {});
    return jsonResponse({ ok: true, campaign: docData }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/referrals/moderate') {
    const denied = requireRole('moderator');
    if (denied) return denied;
    const inviteeUid = String(body.inviteeUid || '').trim();
    const action = String(body.action || '').trim().toLowerCase();
    const reason = String(body.reason || '').trim().slice(0, 200) || `Admin moderation: ${action}`;
    if (!inviteeUid || !['approve', 'hold', 'reject', 'reverse'].includes(action)) {
      return jsonResponse({ ok: false, error: 'Valid inviteeUid and action (approve|hold|reject|reverse) required.' }, 400, corsHeaders);
    }

    const refPath = `referrals/${inviteeUid}`;
    const preRef = await fs.getDocument(refPath).catch(() => ({ exists: false }));
    if (!preRef.exists) {
      return jsonResponse({ ok: false, error: 'Referral record not found.' }, 404, corsHeaders);
    }
    const preData = preRef.data() || {};
    const inviterUid = String(preData.inviterUid || '').trim();
    const inviterWalletPath = `reward_wallets/${inviterUid}`;

    const modRes = await fs.runTransaction(async (tx) => {
      const [rSnap, wSnap] = await Promise.all([tx.get(refPath), tx.get(inviterWalletPath)]);
      if (!rSnap.exists) return { ok: false, status: 404, error: 'Referral not found.' };
      const r = rSnap.data() || {};
      const w = wSnap.exists ? wSnap.data() : {};

      if (action === 'approve') {
        const heldPts = Math.max(0, Number(r.heldPoints || 0));
        const hasQualified = Array.isArray(r.awardedStages) && r.awardedStages.includes('watch_session_5m');
        const nextStatus = hasQualified ? 'rewarded' : 'registered';
        const qualDelta = hasQualified && !r.qualified ? 1 : 0;

        tx.update(
          refPath,
          {
            status: nextStatus,
            earnedForInviter: Number(r.earnedForInviter || 0) + heldPts,
            heldPoints: 0,
            ...(qualDelta > 0 ? { qualified: true } : {})
          },
          { serverTimestampFields: ['updatedAt'] }
        );
        tx.set(
          inviterWalletPath,
          {
            earnedPoints: Number(w.earnedPoints || 0) + heldPts,
            availablePoints: Number(w.availablePoints || 0) + heldPts,
            pendingPoints: Math.max(0, Number(w.pendingPoints || 0) - heldPts),
            successfulReferrals: Number(w.successfulReferrals || 0) + qualDelta
          },
          { merge: true, serverTimestampFields: ['updatedAt'] }
        );
        if (heldPts > 0) {
          const txId = `tx_app_${nowMs}_${inviteeUid.slice(0, 8)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
          tx.set(
            `reward_transactions/${txId}`,
            {
              txId,
              uid: inviterUid,
              type: 'admin_adjust',
              pointsDelta: heldPts,
              title: 'Held Referral Approved',
              detail: reason,
              status: 'completed',
              referenceId: inviteeUid
            },
            { serverTimestampFields: ['createdAt'] }
          );
        }
        return { ok: true, action, nextStatus, releasedPoints: heldPts };
      }

      if (action === 'hold') {
        tx.update(refPath, { status: 'held' }, { serverTimestampFields: ['updatedAt'] });
        return { ok: true, action, nextStatus: 'held' };
      }

      // Reject or Reverse
      const clawbackPts = action === 'reverse' ? Math.max(0, Number(r.earnedForInviter || 0)) : 0;
      const clearHeld = Math.max(0, Number(r.heldPoints || 0));
      const qualSubtract = r.qualified ? 1 : 0;
      const nextStatus = action === 'reverse' ? 'reversed' : 'rejected';

      tx.update(
        refPath,
        {
          status: nextStatus,
          heldPoints: 0,
          earnedForInviter: action === 'reverse' ? 0 : Number(r.earnedForInviter || 0),
          qualified: false
        },
        { serverTimestampFields: ['updatedAt'] }
      );
      tx.set(
        inviterWalletPath,
        {
          pendingPoints: Math.max(0, Number(w.pendingPoints || 0) - clearHeld),
          availablePoints: Math.max(0, Number(w.availablePoints || 0) - clawbackPts),
          successfulReferrals: Math.max(0, Number(w.successfulReferrals || 0) - qualSubtract)
        },
        { merge: true, serverTimestampFields: ['updatedAt'] }
      );

      if (clawbackPts > 0) {
        const txId = `tx_rev_${nowMs}_${inviteeUid.slice(0, 8)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
        tx.set(
          `reward_transactions/${txId}`,
          {
            txId,
            uid: inviterUid,
            type: 'reverse',
            pointsDelta: -clawbackPts,
            title: 'Referral Reward Reversed',
            detail: reason,
            status: 'reversed',
            referenceId: inviteeUid
          },
          { serverTimestampFields: ['createdAt'] }
        );
      }

      return { ok: true, action, nextStatus, clawbackPts };
    });

    if (!modRes.ok) {
      return jsonResponse({ ok: false, error: modRes.error }, modRes.status || 400, corsHeaders);
    }

    // Update risk docs if matching inviteeUid
    const riskDocs = await fs.runQuery({
      structuredQuery: {
        from: [{ collectionId: 'referral_risk_events' }],
        where: { fieldFilter: { field: { fieldPath: 'inviteeUid' }, op: 'EQUAL', value: { stringValue: inviteeUid } } },
        limit: 10
      }
    }).catch(() => []);
    await Promise.all(
      riskDocs.map((rd) =>
        fs.updateDocument(`referral_risk_events/${rd.id}`, { status: modRes.nextStatus }).catch(() => {})
      )
    );

    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail: decoded.email || '',
      action: `referral_${action}`,
      targetUid: inviterUid,
      reason,
      detail: `invitee=${inviteeUid}`
    }).catch(() => {});

    if (action === 'reverse' && typeof emitAdminAlert === 'function') {
      await emitAdminAlert(fs, env, {
        severity: 'warning',
        type: 'reward_revoked',
        title: 'Referral Reward Reversed',
        message: `${modRes.clawbackPts || 0} pts clawed back on invitee ${inviteeUid}. Reason: ${reason}`,
        targetUid: inviterUid,
        notifyTelegram: true
      }).catch(() => {});
    }

    if (action === 'approve' && typeof pushUserNotification === 'function') {
      await pushUserNotification(fs, inviterUid, {
        type: 'reward_claimed',
        title: 'Referral Verified & Released!',
        message: modRes.releasedPoints > 0
          ? `+${modRes.releasedPoints} held referral points released to your balance.`
          : 'Your referral has been verified.'
      }).catch(() => {});
    }

    return jsonResponse(modRes, 200, corsHeaders);
  }

  return jsonResponse({ ok: false, error: 'Admin referral route not found.' }, 404, corsHeaders);
}
