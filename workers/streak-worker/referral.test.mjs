import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_REFERRAL_CONFIG,
  REFERRAL_MILESTONES,
  REWARD_STORE_CATALOG,
  normalizeReferralCode,
  generateCandidateCode,
  buildReferralUrls,
  maskUserDisplayName,
  getActiveCampaignMultiplier,
  evaluateReferralRisk,
  applyMultiplier,
  validateReferralConfigInput
} from './src/referralLogic.js';
import { evaluateCheckInTransition, DEFAULT_STREAK_CONFIG } from './src/streakLogic.js';
import { handleTelegramUpdate } from './src/telegramBot.js';

test('Referral code normalization, generation, and URL building across platforms', () => {
  assert.equal(normalizeReferralCode('ab12xy'), 'AB12XY');
  assert.equal(normalizeReferralCode('ref_ab12xy'), 'AB12XY');
  assert.equal(normalizeReferralCode('bad$code'), '');

  const generated = generateCandidateCode(6);
  assert.match(generated, /^[A-Z0-9]{6}$/);

  const urls = buildReferralUrls('AB12XY', 'ADMxTVBot');
  assert.equal(urls.webUrl, 'https://axtv.xup.workers.dev/WEB/?ref=AB12XY');
  assert.equal(urls.telegramAppUrl, 'https://t.me/ADMxTVBot?startapp=ref_AB12XY');
  assert.equal(urls.telegramBotUrl, 'https://t.me/ADMxTVBot?start=ref_AB12XY');
  assert.equal(urls.androidDeepLink, 'admxtv://ref?code=AB12XY');
});

test('Masking never leaks raw emails or full identifiers', () => {
  assert.equal(maskUserDisplayName('Rahim@gmail.com'), 'Ra***m');
  assert.equal(maskUserDisplayName('Ali'), 'A***i');
  assert.equal(maskUserDisplayName('Jo'), 'J***');
});

test('Campaign multiplier selects highest active promotional multiplier within UTC window', () => {
  const now = Date.UTC(2026, 11, 30, 12, 0, 0);
  const res = getActiveCampaignMultiplier(
    [
      { campaignId: 'expired', title: 'Old', multiplier: 5, active: true, endsAtMs: now - 10000 },
      { campaignId: 'inactive', title: 'Off', multiplier: 3, active: false },
      { campaignId: 'double', title: 'Weekend 2x', multiplier: 2, active: true, startsAtMs: now - 10000, endsAtMs: now + 60000 }
    ],
    now
  );
  assert.equal(res.multiplier, 2);
  assert.equal(res.activeCampaign.campaignId, 'double');
  assert.equal(applyMultiplier(50, res.multiplier), 100);
});

test('Risk evaluator rejects self-referrals and holds velocity or shared-device abuse', () => {
  const selfRes = evaluateReferralRisk({ inviterUid: 'u1', inviteeUid: 'u1' });
  assert.equal(selfRes.rejected, true);
  assert.equal(selfRes.reason, 'SELF_REFERRAL');

  const highRisk = evaluateReferralRisk({
    inviterUid: 'u1',
    inviteeUid: 'u2',
    dailyInvitesForIp: 12,
    inviterDeviceHash: 'dev_a',
    inviteeDeviceHash: 'dev_a',
    cfg: DEFAULT_REFERRAL_CONFIG
  });
  assert.equal(highRisk.rejected, false);
  assert.equal(highRisk.held, true);
  assert.ok(highRisk.riskScore >= 70);
});

test('Purchased bonus freeze shield saves a missed UTC day when weekly freeze is depleted', () => {
  const prevState = {
    currentStreak: 5,
    longestStreak: 5,
    totalActiveDays: 5,
    lastCheckInDate: '2026-12-27',
    freezeWeekKey: '2026-W53',
    freezesUsedThisWeek: 1,
    preferredClaimMode: 'manual'
  };
  const res = evaluateCheckInTransition({
    currentState: prevState,
    nowMs: Date.UTC(2026, 11, 29, 10, 0, 0),
    config: DEFAULT_STREAK_CONFIG,
    activeSeconds: 300,
    bonusFreezes: 1
  });
  assert.equal(res.ok, true);
  assert.equal(res.outcome, 'freeze_saved');
  assert.equal(res.usedBonusFreeze, true);
  assert.equal(res.nextState.currentStreak, 6);
});

test('Milestones and store catalog cover all requested tiers and redemption items', () => {
  assert.equal(REFERRAL_MILESTONES.length, 8);
  assert.deepEqual(
    REFERRAL_MILESTONES.map((m) => m.tier),
    [1, 3, 5, 10, 25, 50, 100, 250]
  );
  assert.ok(REWARD_STORE_CATALOG.some((x) => x.kind === 'adfree'));
  assert.ok(REWARD_STORE_CATALOG.some((x) => x.kind === 'freeze'));
  assert.ok(REWARD_STORE_CATALOG.some((x) => x.kind === 'badge'));

  const validCfg = validateReferralConfigInput({
    enabled: true,
    registrationPoints: 75,
    inviteeWelcomePoints: 60,
    inviteeWelcomeAdFreeMinutes: 1440
  });
  assert.equal(validCfg.ok, true);
  assert.equal(validCfg.value.registrationPoints, 75);
});

test('Telegram bot handles /start ref_CODE and /ref commands gracefully', async () => {
  const resStart = await handleTelegramUpdate(
    {
      message: {
        chat: { id: 12345, type: 'private' },
        from: { id: 12345, first_name: 'Hasan' },
        text: '/start ref_AB12XY'
      }
    },
    {},
    null
  );
  assert.equal(resStart.handled, '/start');

  const resRef = await handleTelegramUpdate(
    {
      message: {
        chat: { id: 12345, type: 'private' },
        from: { id: 12345, first_name: 'Hasan' },
        text: '/ref'
      }
    },
    {},
    null
  );
  assert.equal(resRef.handled, '/ref');
});
