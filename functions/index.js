'use strict';

const crypto = require('node:crypto');
const admin = require('firebase-admin');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { onRequest } = require('firebase-functions/v2/https');
const {
  DEFAULT_STREAK_CONFIG,
  toUtcDateKey,
  normalizeConfig,
  validateConfigInput,
  calculateStackedExpiration,
  calculateRevokedExpiration,
  evaluateCheckInTransition,
  sanitizePlatform
} = require('./streakLogic');
const { sendTelegramAlert } = require('./telegram');

const FIRESTORE_DB_ID = 'ai-studio-android-livefyip-9ed7463e-d4ae-44f6-8059-01ca3f252c79';
const BOOTSTRAP_ADMIN_EMAIL = 'hotgirlbybbc@gmail.com';
const MAX_HEARTBEAT_STEP_SECONDS = 90;
const RATE_LIMIT_WINDOW_MS = 60000;
const MAX_SESSIONS_PER_MINUTE = 6;

const ALLOWED_ORIGINS = [
  'https://admshub.github.io',
  'https://livefyiptv.web.app',
  'https://livefyiptv.firebaseapp.com',
  'http://localhost',
  'http://127.0.0.1'
];

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = getFirestore(admin.app(), FIRESTORE_DB_ID);

function applyCors(req, res) {
  const origin = String(req.headers.origin || '');
  const isAllowed =
    ALLOWED_ORIGINS.some((prefix) => origin === prefix || origin.startsWith(`${prefix}:`)) ||
    /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.asia-southeast1\.run\.app$/i.test(origin);
  if (isAllowed) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
  }
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Authorization,Content-Type');
  res.set('Access-Control-Max-Age', '3600');
}

function sendJson(res, status, payload) {
  res.status(status).set('Content-Type', 'application/json; charset=utf-8').send(JSON.stringify(payload));
}

async function verifyAuth(req) {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) {
    return null;
  }
  const idToken = header.slice(7).trim();
  if (!idToken) return null;
  try {
    return await admin.auth().verifyIdToken(idToken, true);
  } catch (_) {
    return null;
  }
}

async function isAdminDecoded(decoded) {
  if (!decoded || !decoded.uid) return false;
  if (decoded.email === BOOTSTRAP_ADMIN_EMAIL && decoded.email_verified === true) {
    return true;
  }
  const snap = await db.collection('admins').doc(decoded.uid).get();
  return snap.exists;
}

async function loadStreakConfig() {
  const snap = await db.collection('systemConfig').doc('streakRewards').get();
  if (!snap.exists) return normalizeConfig(DEFAULT_STREAK_CONFIG);
  return normalizeConfig(snap.data());
}

function sha256Short(input) {
  return crypto.createHash('sha256').update(String(input || '')).digest('hex').slice(0, 24);
}

async function emitAdminAlert({ severity = 'info', type = 'system', title, message, targetUid = '', notifyTelegram = false }) {
  let telegramSent = false;
  if (notifyTelegram) {
    const tg = await sendTelegramAlert({ severity, title, message, targetUid });
    telegramSent = tg.sent === true;
  }
  const notifRef = db.collection('adminNotifications').doc(`an_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
  await notifRef.set({
    severity,
    type,
    title: String(title || 'System Alert').slice(0, 140),
    message: String(message || '').slice(0, 500),
    targetUid: String(targetUid || '').slice(0, 128),
    read: false,
    telegramSent,
    createdAt: FieldValue.serverTimestamp()
  });
  return { id: notifRef.id, telegramSent };
}

async function writeAuditLog({ actorUid, actorEmail = '', action, targetUid = '', reason = '', detail = '' }) {
  const id = `au_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  await db.collection('auditLogs').doc(id).set({
    actorUid: String(actorUid || 'system').slice(0, 128),
    actorEmail: String(actorEmail || '').slice(0, 160),
    action: String(action || 'unknown').slice(0, 80),
    targetUid: String(targetUid || '').slice(0, 128),
    reason: String(reason || '').slice(0, 240),
    detail: String(detail || '').slice(0, 500),
    createdAt: FieldValue.serverTimestamp()
  });
}

async function pushUserNotification(uid, { type, title, message }) {
  const id = `un_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  await db.collection('users').doc(uid).collection('notifications').doc(id).set({
    type,
    title: String(title || '').slice(0, 120),
    message: String(message || '').slice(0, 320),
    read: false,
    createdAt: FieldValue.serverTimestamp()
  });
}

function getRoutePath(req) {
  const raw = String(req.path || req.url || '/').split('?')[0];
  return raw.replace(/^\/streakApi/, '') || '/';
}

exports.streakApi = onRequest({ cors: false, region: 'asia-southeast1', maxInstances: 10 }, async (req, res) => {
  applyCors(req, res);
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  const route = getRoutePath(req);

  try {
    // Public read-only config endpoint
    if (req.method === 'GET' && route === '/config') {
      const config = await loadStreakConfig();
      return sendJson(res, 200, {
        ok: true,
        serverTimeMs: Date.now(),
        utcDate: toUtcDateKey(Date.now()),
        config
      });
    }

    // All remaining endpoints require verified Firebase Auth ID token
    const decoded = await verifyAuth(req);
    if (!decoded) {
      return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
    }
    const uid = decoded.uid;
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    // POST /session/start — Issue a server-side foreground session nonce
    if (req.method === 'POST' && route === '/session/start') {
      const config = await loadStreakConfig();
      if (!config.enabled) {
        return sendJson(res, 403, { ok: false, code: 'SYSTEM_DISABLED', error: 'Watch Streak is currently disabled.' });
      }
      const nowMs = Date.now();
      const recentSnap = await db.collection('streakSessions')
        .where('userId', '==', uid)
        .where('startedAtMs', '>=', nowMs - RATE_LIMIT_WINDOW_MS)
        .limit(MAX_SESSIONS_PER_MINUTE + 1)
        .get();

      if (recentSnap.size >= MAX_SESSIONS_PER_MINUTE) {
        await emitAdminAlert({
          severity: 'warning',
          type: 'fraud_flag',
          title: 'Rate Limit Triggered',
          message: `User exceeded ${MAX_SESSIONS_PER_MINUTE} streak session starts within 60s.`,
          targetUid: uid,
          notifyTelegram: true
        });
        return sendJson(res, 429, { ok: false, error: 'Too many session requests. Please wait a moment.' });
      }

      const sessionId = `ss_${nowMs}_${crypto.randomBytes(8).toString('hex')}`;
      const utcDate = toUtcDateKey(nowMs);
      const platform = sanitizePlatform(body.platform);
      await db.collection('streakSessions').doc(sessionId).set({
        userId: uid,
        utcDate,
        platform,
        accumulatedSeconds: 0,
        startedAtMs: nowMs,
        lastHeartbeatMs: nowMs,
        consumed: false,
        createdAt: FieldValue.serverTimestamp()
      });

      return sendJson(res, 200, {
        ok: true,
        sessionId,
        utcDate,
        serverTimeMs: nowMs,
        minSessionSeconds: config.minSessionSeconds
      });
    }

    // POST /session/heartbeat — Verify wall-clock elapsed foreground activity
    if (req.method === 'POST' && route === '/session/heartbeat') {
      const sessionId = String(body.sessionId || '').trim();
      if (!/^ss_[0-9]+_[a-f0-9]{16}$/.test(sessionId)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid session ID.' });
      }
      const config = await loadStreakConfig();
      const nowMs = Date.now();
      const sessionRef = db.collection('streakSessions').doc(sessionId);

      const result = await db.runTransaction(async (tx) => {
        const snap = await tx.get(sessionRef);
        if (!snap.exists) return { ok: false, status: 404, error: 'Session not found.' };
        const data = snap.data();
        if (data.userId !== uid) return { ok: false, status: 403, error: 'Forbidden session access.' };
        if (data.consumed) return { ok: false, status: 409, error: 'Session already consumed.' };

        const elapsedSec = Math.max(0, Math.floor((nowMs - Number(data.lastHeartbeatMs || nowMs)) / 1000));
        const creditedSec = Math.min(elapsedSec, MAX_HEARTBEAT_STEP_SECONDS);
        const nextTotal = Math.min(config.minSessionSeconds + 300, Number(data.accumulatedSeconds || 0) + creditedSec);

        tx.update(sessionRef, {
          accumulatedSeconds: nextTotal,
          lastHeartbeatMs: nowMs
        });

        return {
          ok: true,
          accumulatedSeconds: nextTotal,
          requiredSeconds: config.minSessionSeconds,
          readyToCheckIn: nextTotal >= config.minSessionSeconds,
          serverTimeMs: nowMs
        };
      });

      if (!result.ok) {
        return sendJson(res, result.status || 400, { ok: false, error: result.error });
      }
      return sendJson(res, 200, result);
    }

    // POST /check-in — Atomic transaction verifying 5-min session, UTC day, freeze, milestones & auto-stacking
    if (req.method === 'POST' && route === '/check-in') {
      const sessionId = String(body.sessionId || '').trim();
      if (!/^ss_[0-9]+_[a-f0-9]{16}$/.test(sessionId)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid session ID.' });
      }

      const config = await loadStreakConfig();
      const nowMs = Date.now();
      const sessionRef = db.collection('streakSessions').doc(sessionId);
      const streakRef = db.collection('users').doc(uid).collection('engagement').doc('streak');
      const entRef = db.collection('users').doc(uid).collection('entitlements').doc('adFree');

      const txResult = await db.runTransaction(async (tx) => {
        const [sessionSnap, streakSnap, entSnap] = await Promise.all([
          tx.get(sessionRef),
          tx.get(streakRef),
          tx.get(entRef)
        ]);

        if (!sessionSnap.exists) {
          return { ok: false, status: 404, code: 'SESSION_MISSING', error: 'Active session not found.' };
        }
        const session = sessionSnap.data();
        if (session.userId !== uid) {
          return { ok: false, status: 403, code: 'FORBIDDEN', error: 'Session does not belong to user.' };
        }
        if (session.consumed) {
          return { ok: false, status: 409, code: 'SESSION_USED', error: 'Session already used for check-in.' };
        }

        // Include final valid foreground delta up to MAX_HEARTBEAT_STEP_SECONDS
        const finalDelta = Math.min(
          MAX_HEARTBEAT_STEP_SECONDS,
          Math.max(0, Math.floor((nowMs - Number(session.lastHeartbeatMs || nowMs)) / 1000))
        );
        const totalActiveSec = Number(session.accumulatedSeconds || 0) + finalDelta;

        const currentState = streakSnap.exists ? streakSnap.data() : null;
        const evalRes = evaluateCheckInTransition({
          currentState,
          nowMs,
          config,
          activeSeconds: totalActiveSec
        });
        if (!evalRes.ok) {
          return { ok: false, status: 400, code: evalRes.code, error: evalRes.error };
        }

        const todayHistRef = db.collection('users').doc(uid).collection('streakHistory').doc(evalRes.todayUtc);
        const todayHistSnap = await tx.get(todayHistRef);
        if (todayHistSnap.exists) {
          return { ok: false, status: 409, code: 'ALREADY_CHECKED_IN', error: 'Daily check-in already recorded.' };
        }

        // Mark session consumed
        tx.update(sessionRef, {
          accumulatedSeconds: totalActiveSec,
          lastHeartbeatMs: nowMs,
          consumed: true
        });

        // Write freeze or broken marker day when applicable
        if (evalRes.freezeConsumedDate) {
          const freezeRef = db.collection('users').doc(uid).collection('streakHistory').doc(evalRes.freezeConsumedDate);
          tx.set(freezeRef, {
            date: evalRes.freezeConsumedDate,
            status: 'freeze',
            activeSeconds: 0,
            platform: 'system',
            streakAfter: currentState ? Number(currentState.currentStreak || 0) : 0,
            sessionIdHash: sha256Short(sessionId),
            createdAt: FieldValue.serverTimestamp()
          }, { merge: true });
        } else if (evalRes.brokenDate) {
          const brokenRef = db.collection('users').doc(uid).collection('streakHistory').doc(evalRes.brokenDate);
          tx.set(brokenRef, {
            date: evalRes.brokenDate,
            status: 'broken',
            activeSeconds: 0,
            platform: 'system',
            streakAfter: 0,
            sessionIdHash: sha256Short(sessionId),
            createdAt: FieldValue.serverTimestamp()
          }, { merge: true });
        }

        // Record verified UTC day check-in
        tx.set(todayHistRef, {
          date: evalRes.todayUtc,
          status: 'verified',
          activeSeconds: totalActiveSec,
          platform: sanitizePlatform(session.platform),
          streakAfter: evalRes.nextState.currentStreak,
          sessionIdHash: sha256Short(sessionId),
          createdAt: FieldValue.serverTimestamp()
        });

        // Update authoritative user streak state
        const streakPayload = {
          ...evalRes.nextState,
          lastCheckInAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        };
        if (!streakSnap.exists) {
          streakPayload.createdAt = FieldValue.serverTimestamp();
        }
        tx.set(streakRef, streakPayload, { merge: true });

        // Handle milestone reward creation & optional auto-stacking
        let rewardResult = null;
        let entitlementResult = entSnap.exists ? entSnap.data() : null;

        if (evalRes.matchedMilestone) {
          const m = evalRes.matchedMilestone;
          const rewardId = `rw_${evalRes.todayUtc.replace(/-/g, '')}_d${m.day}`;
          const rewardRef = db.collection('users').doc(uid).collection('rewardHistory').doc(rewardId);
          const autoClaim = evalRes.claimMode === 'auto';

          if (autoClaim) {
            const currentExp = entSnap.exists ? Number(entSnap.data().expiresAtMs || 0) : 0;
            const prevTotalMin = entSnap.exists ? Number(entSnap.data().totalBonusMinutesGranted || 0) : 0;
            const stacked = calculateStackedExpiration({
              currentExpiresAtMs: currentExp,
              bonusMinutes: m.bonusMinutes,
              nowMs,
              maxStackedHours: config.maxStackedHours
            });

            tx.set(rewardRef, {
              milestoneDay: m.day,
              bonusMinutes: m.bonusMinutes,
              claimMode: 'auto',
              status: 'claimed',
              source: 'watch_streak',
              streakCycleDate: evalRes.todayUtc,
              stackedExpiresAtMs: stacked.expiresAtMs,
              grantedAt: FieldValue.serverTimestamp(),
              claimedAt: FieldValue.serverTimestamp(),
              createdAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp()
            });

            entitlementResult = {
              isActive: stacked.isActive,
              expiresAtMs: stacked.expiresAtMs,
              totalBonusMinutesGranted: prevTotalMin + m.bonusMinutes,
              lastRewardId: rewardId,
              source: 'watch_streak',
              updatedAt: FieldValue.serverTimestamp()
            };
            tx.set(entRef, entitlementResult);

            rewardResult = {
              rewardId,
              milestoneDay: m.day,
              bonusMinutes: m.bonusMinutes,
              status: 'claimed',
              stackedExpiresAtMs: stacked.expiresAtMs
            };
          } else {
            tx.set(rewardRef, {
              milestoneDay: m.day,
              bonusMinutes: m.bonusMinutes,
              claimMode: 'manual',
              status: 'pending',
              source: 'watch_streak',
              streakCycleDate: evalRes.todayUtc,
              stackedExpiresAtMs: 0,
              grantedAt: FieldValue.serverTimestamp(),
              createdAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp()
            });

            rewardResult = {
              rewardId,
              milestoneDay: m.day,
              bonusMinutes: m.bonusMinutes,
              status: 'pending',
              stackedExpiresAtMs: 0
            };
          }
        }

        return {
          ok: true,
          outcome: evalRes.outcome,
          todayUtc: evalRes.todayUtc,
          streak: evalRes.nextState,
          reward: rewardResult,
          entitlement: entitlementResult ? {
            isActive: Number(entitlementResult.expiresAtMs || 0) > nowMs,
            expiresAtMs: Number(entitlementResult.expiresAtMs || 0),
            totalBonusMinutesGranted: Number(entitlementResult.totalBonusMinutesGranted || 0)
          } : null,
          serverTimeMs: nowMs
        };
      });

      if (!txResult.ok) {
        if (txResult.code === 'SESSION_TOO_SHORT') {
          await emitAdminAlert({
            severity: 'warning',
            type: 'check_in_error',
            title: 'Short Session Check-In Blocked',
            message: txResult.error,
            targetUid: uid,
            notifyTelegram: false
          });
        }
        return sendJson(res, txResult.status || 400, { ok: false, code: txResult.code, error: txResult.error });
      }

      // Send user notifications asynchronously
      const streakDay = txResult.streak.currentStreak;
      if (txResult.outcome === 'freeze_saved') {
        await pushUserNotification(uid, {
          type: 'freeze_used',
          title: 'Streak Freeze Activated!',
          message: `Your weekly freeze protected your streak! Day ${streakDay} is active.`
        });
      } else if (txResult.outcome === 'reset') {
        await pushUserNotification(uid, {
          type: 'streak_broken',
          title: 'New Streak Started',
          message: 'You missed a UTC day with no freeze remaining. Day 1 starts fresh!'
        });
      } else {
        await pushUserNotification(uid, {
          type: 'check_in',
          title: `Day ${streakDay} Verified`,
          message: `Daily 5-minute watch check-in recorded for ${txResult.todayUtc} UTC.`
        });
      }

      if (txResult.reward) {
        if (txResult.reward.status === 'claimed') {
          await pushUserNotification(uid, {
            type: 'reward_claimed',
            title: `${txResult.reward.milestoneDay}-Day Milestone Stacked!`,
            message: `+${txResult.reward.bonusMinutes} minutes Ad-Free Pass automatically added.`
          });
        } else {
          await pushUserNotification(uid, {
            type: 'milestone',
            title: `${txResult.reward.milestoneDay}-Day Milestone Unlocked!`,
            message: `Claim your +${txResult.reward.bonusMinutes} min Ad-Free reward now.`
          });
        }
      }

      return sendJson(res, 200, txResult);
    }

    // POST /claim-reward — Claim a pending milestone reward and stack time
    if (req.method === 'POST' && route === '/claim-reward') {
      const rewardId = String(body.rewardId || '').trim();
      if (!/^rw_[0-9]{8}_d[0-9]{1,4}$/.test(rewardId)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid rewardId.' });
      }
      const config = await loadStreakConfig();
      const nowMs = Date.now();
      const rewardRef = db.collection('users').doc(uid).collection('rewardHistory').doc(rewardId);
      const entRef = db.collection('users').doc(uid).collection('entitlements').doc('adFree');

      const result = await db.runTransaction(async (tx) => {
        const [rSnap, entSnap] = await Promise.all([tx.get(rewardRef), tx.get(entRef)]);
        if (!rSnap.exists) return { ok: false, status: 404, error: 'Reward not found.' };
        const reward = rSnap.data();
        if (reward.status !== 'pending') {
          return { ok: false, status: 409, error: `Reward is already ${reward.status}.` };
        }
        const currentExp = entSnap.exists ? Number(entSnap.data().expiresAtMs || 0) : 0;
        const prevTotalMin = entSnap.exists ? Number(entSnap.data().totalBonusMinutesGranted || 0) : 0;
        const stacked = calculateStackedExpiration({
          currentExpiresAtMs: currentExp,
          bonusMinutes: Number(reward.bonusMinutes || 0),
          nowMs,
          maxStackedHours: config.maxStackedHours
        });

        tx.update(rewardRef, {
          status: 'claimed',
          stackedExpiresAtMs: stacked.expiresAtMs,
          claimedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });

        const entitlement = {
          isActive: stacked.isActive,
          expiresAtMs: stacked.expiresAtMs,
          totalBonusMinutesGranted: prevTotalMin + Number(reward.bonusMinutes || 0),
          lastRewardId: rewardId,
          source: 'watch_streak',
          updatedAt: FieldValue.serverTimestamp()
        };
        tx.set(entRef, entitlement);

        return {
          ok: true,
          rewardId,
          bonusMinutes: Number(reward.bonusMinutes || 0),
          milestoneDay: Number(reward.milestoneDay || 0),
          expiresAtMs: stacked.expiresAtMs,
          isActive: stacked.isActive,
          serverTimeMs: nowMs
        };
      });

      if (!result.ok) {
        return sendJson(res, result.status || 400, { ok: false, error: result.error });
      }

      await pushUserNotification(uid, {
        type: 'reward_claimed',
        title: `Claimed +${result.bonusMinutes}m Ad-Free!`,
        message: `${result.milestoneDay}-day milestone reward stacked onto your active Ad-Free Pass.`
      });

      return sendJson(res, 200, result);
    }

    // POST /claim-mode — Update user's preferredClaimMode (auto or manual)
    if (req.method === 'POST' && route === '/claim-mode') {
      const mode = body.mode === 'auto' ? 'auto' : body.mode === 'manual' ? 'manual' : null;
      if (!mode) return sendJson(res, 400, { ok: false, error: 'mode must be "auto" or "manual".' });
      const streakRef = db.collection('users').doc(uid).collection('engagement').doc('streak');
      const snap = await streakRef.get();
      if (snap.exists) {
        await streakRef.update({
          preferredClaimMode: mode,
          updatedAt: FieldValue.serverTimestamp()
        });
      }
      return sendJson(res, 200, { ok: true, preferredClaimMode: mode });
    }

    // POST /delete-account-data — Clean up streak/reward/entitlement/notification subcollections
    if (req.method === 'POST' && route === '/delete-account-data') {
      const userRef = db.collection('users').doc(uid);
      const subs = ['engagement', 'streakHistory', 'rewardHistory', 'entitlements', 'notifications'];
      for (const sub of subs) {
        const snap = await userRef.collection(sub).limit(200).get();
        if (!snap.empty) {
          const batch = db.batch();
          snap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
        }
      }
      await writeAuditLog({
        actorUid: uid,
        actorEmail: decoded.email || '',
        action: 'user_streak_data_deleted',
        targetUid: uid,
        detail: 'Deleted user Watch Streak subcollections on request.'
      });
      return sendJson(res, 200, { ok: true });
    }

    // --- Admin Endpoints ---
    if (route.startsWith('/admin/')) {
      const adminOk = await isAdminDecoded(decoded);
      if (!adminOk) {
        return sendJson(res, 403, { ok: false, error: 'Verified Admin access required.' });
      }

      if (req.method === 'GET' && route === '/admin/overview') {
        const [config, streaksSnap, notifsSnap, logsSnap] = await Promise.all([
          loadStreakConfig(),
          db.collectionGroup('engagement').limit(100).get(),
          db.collection('adminNotifications').orderBy('createdAt', 'desc').limit(30).get(),
          db.collection('auditLogs').orderBy('createdAt', 'desc').limit(40).get()
        ]);
        const todayUtc = toUtcDateKey(Date.now());
        let activeStreaks = 0;
        let checkInsToday = 0;
        const users = [];
        streaksSnap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const userId = docSnap.ref.parent.parent ? docSnap.ref.parent.parent.id : '';
          if (Number(d.currentStreak || 0) > 0) activeStreaks += 1;
          if (d.lastCheckInDate === todayUtc) checkInsToday += 1;
          users.push({
            uid: userId,
            currentStreak: Number(d.currentStreak || 0),
            longestStreak: Number(d.longestStreak || 0),
            totalActiveDays: Number(d.totalActiveDays || 0),
            lastCheckInDate: d.lastCheckInDate || '',
            freezeAvailable: Number(d.freezeAvailable || 0),
            status: d.status || 'new',
            preferredClaimMode: d.preferredClaimMode || config.defaultClaimMode
          });
        });

        return sendJson(res, 200, {
          ok: true,
          serverTimeMs: Date.now(),
          utcDate: todayUtc,
          telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
          config,
          stats: {
            trackedUsers: users.length,
            activeStreaks,
            checkInsToday
          },
          users,
          notifications: notifsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
          auditLogs: logsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
        });
      }

      if (req.method === 'POST' && route === '/admin/config') {
        const validation = validateConfigInput(body);
        if (!validation.ok) {
          return sendJson(res, 400, { ok: false, error: validation.error });
        }
        await db.collection('systemConfig').doc('streakRewards').set({
          ...validation.value,
          updatedBy: decoded.email || uid,
          updatedAt: FieldValue.serverTimestamp()
        });
        await writeAuditLog({
          actorUid: uid,
          actorEmail: decoded.email || '',
          action: 'config_updated',
          detail: `enabled=${validation.value.enabled}, minSec=${validation.value.minSessionSeconds}, freeze=${validation.value.weeklyFreezeLimit}, defaultClaim=${validation.value.defaultClaimMode}`
        });
        await emitAdminAlert({
          severity: 'info',
          type: 'config_change',
          title: 'Streak Config Updated',
          message: `Updated by ${decoded.email || uid}: enabled=${validation.value.enabled}, minSession=${validation.value.minSessionSeconds}s, mode=${validation.value.defaultClaimMode}.`,
          notifyTelegram: true
        });
        return sendJson(res, 200, { ok: true, config: validation.value });
      }

      if (req.method === 'POST' && route === '/admin/revoke-reward') {
        const targetUid = String(body.targetUid || '').trim();
        const rewardId = String(body.rewardId || '').trim();
        const reason = String(body.reason || '').trim().slice(0, 240);
        if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(targetUid) || !/^[a-zA-Z0-9_\-]{1,128}$/.test(rewardId) || reason.length < 3) {
          return sendJson(res, 400, { ok: false, error: 'Valid targetUid, rewardId, and reason (>= 3 chars) required.' });
        }
        const nowMs = Date.now();
        const rewardRef = db.collection('users').doc(targetUid).collection('rewardHistory').doc(rewardId);
        const entRef = db.collection('users').doc(targetUid).collection('entitlements').doc('adFree');

        const txRes = await db.runTransaction(async (tx) => {
          const [rSnap, entSnap] = await Promise.all([tx.get(rewardRef), tx.get(entRef)]);
          if (!rSnap.exists) return { ok: false, status: 404, error: 'Reward not found.' };
          const r = rSnap.data();
          if (r.status === 'revoked') return { ok: false, status: 409, error: 'Reward already revoked.' };

          tx.update(rewardRef, {
            status: 'revoked',
            revokedReason: reason,
            revokedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          });

          let nextExp = 0;
          let isActive = false;
          if (r.status === 'claimed' && entSnap.exists) {
            const recalc = calculateRevokedExpiration({
              currentExpiresAtMs: Number(entSnap.data().expiresAtMs || 0),
              revokedBonusMinutes: Number(r.bonusMinutes || 0),
              nowMs
            });
            nextExp = recalc.expiresAtMs;
            isActive = recalc.isActive;
            tx.update(entRef, {
              isActive,
              expiresAtMs: nextExp,
              source: 'admin_adjustment',
              updatedAt: FieldValue.serverTimestamp()
            });
          }

          return { ok: true, bonusMinutes: Number(r.bonusMinutes || 0), expiresAtMs: nextExp, isActive };
        });

        if (!txRes.ok) {
          return sendJson(res, txRes.status || 400, { ok: false, error: txRes.error });
        }

        await pushUserNotification(targetUid, {
          type: 'reward_revoked',
          title: 'Reward Adjusted by Admin',
          message: `A streak reward (${txRes.bonusMinutes}m) was revoked. Reason: ${reason}`
        });
        await writeAuditLog({
          actorUid: uid,
          actorEmail: decoded.email || '',
          action: 'reward_revoked',
          targetUid,
          reason,
          detail: `Revoked ${rewardId} (${txRes.bonusMinutes}m).`
        });
        await emitAdminAlert({
          severity: 'warning',
          type: 'reward_revoked',
          title: 'Reward Revoked',
          message: `Revoked ${rewardId} (${txRes.bonusMinutes}m). Reason: ${reason}`,
          targetUid,
          notifyTelegram: true
        });
        return sendJson(res, 200, { ok: true, ...txRes });
      }

      if (req.method === 'POST' && route === '/admin/test-telegram') {
        const tg = await sendTelegramAlert({
          severity: 'info',
          title: 'ADMxTV /AB Telegram Test',
          message: `Test alert triggered by ${decoded.email || uid}. Connection verified.`
        });
        return sendJson(res, tg.sent ? 200 : 400, { ok: tg.sent, ...tg });
      }
    }

    return sendJson(res, 404, { ok: false, error: 'Route not found.' });
  } catch (err) {
    console.error('streakApi error:', err);
    return sendJson(res, 500, { ok: false, error: 'Internal server error.' });
  }
});
