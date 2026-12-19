'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  toUtcDateKey,
  diffUtcDays,
  isoUtcWeekKey,
  calculateStackedExpiration,
  calculateRevokedExpiration,
  evaluateCheckInTransition,
  validateConfigInput,
  DEFAULT_STREAK_CONFIG
} = require('./streakLogic');

test('UTC date key and day diff handle boundaries accurately', () => {
  const day1 = Date.UTC(2026, 11, 18, 23, 59, 59);
  const day2 = Date.UTC(2026, 11, 19, 0, 0, 1);
  assert.equal(toUtcDateKey(day1), '2026-12-18');
  assert.equal(toUtcDateKey(day2), '2026-12-19');
  assert.equal(diffUtcDays('2026-12-18', '2026-12-19'), 1);
  assert.equal(diffUtcDays('2026-12-17', '2026-12-19'), 2);
});

test('Rejects check-in shorter than 5 minutes (300s)', () => {
  const res = evaluateCheckInTransition({
    currentState: null,
    nowMs: Date.UTC(2026, 11, 19, 12, 0, 0),
    config: DEFAULT_STREAK_CONFIG,
    activeSeconds: 299
  });
  assert.equal(res.ok, false);
  assert.equal(res.code, 'SESSION_TOO_SHORT');
});

test('First check-in starts Day 1 and matches Day 1 milestone (15m)', () => {
  const res = evaluateCheckInTransition({
    currentState: null,
    nowMs: Date.UTC(2026, 11, 19, 12, 0, 0),
    config: DEFAULT_STREAK_CONFIG,
    activeSeconds: 300
  });
  assert.equal(res.ok, true);
  assert.equal(res.nextState.currentStreak, 1);
  assert.equal(res.nextState.totalActiveDays, 1);
  assert.equal(res.matchedMilestone.day, 1);
  assert.equal(res.matchedMilestone.bonusMinutes, 15);
});

test('Rejects duplicate check-in on same UTC date', () => {
  const nowMs = Date.UTC(2026, 11, 19, 18, 0, 0);
  const res = evaluateCheckInTransition({
    currentState: {
      currentStreak: 3,
      longestStreak: 5,
      totalActiveDays: 10,
      lastCheckInDate: '2026-12-19',
      freezeWeekKey: isoUtcWeekKey(nowMs),
      freezesUsedThisWeek: 0
    },
    nowMs,
    config: DEFAULT_STREAK_CONFIG,
    activeSeconds: 360
  });
  assert.equal(res.ok, false);
  assert.equal(res.code, 'ALREADY_CHECKED_IN');
});

test('Single missed UTC day consumes weekly freeze and preserves streak', () => {
  const nowMs = Date.UTC(2026, 11, 19, 10, 0, 0);
  const res = evaluateCheckInTransition({
    currentState: {
      currentStreak: 6,
      longestStreak: 6,
      totalActiveDays: 6,
      lastCheckInDate: '2026-12-17',
      freezeWeekKey: isoUtcWeekKey(nowMs),
      freezesUsedThisWeek: 0
    },
    nowMs,
    config: DEFAULT_STREAK_CONFIG,
    activeSeconds: 310
  });
  assert.equal(res.ok, true);
  assert.equal(res.outcome, 'freeze_saved');
  assert.equal(res.freezeConsumedDate, '2026-12-18');
  assert.equal(res.nextState.currentStreak, 7);
  assert.equal(res.nextState.freezeAvailable, 0);
  assert.equal(res.nextState.freezesUsedThisWeek, 1);
  assert.equal(res.matchedMilestone.day, 7);
  assert.equal(res.matchedMilestone.bonusMinutes, 360);
});

test('Missed UTC day with no freeze remaining resets streak cleanly to 1', () => {
  const nowMs = Date.UTC(2026, 11, 19, 10, 0, 0);
  const res = evaluateCheckInTransition({
    currentState: {
      currentStreak: 12,
      longestStreak: 12,
      totalActiveDays: 15,
      lastCheckInDate: '2026-12-17',
      freezeWeekKey: isoUtcWeekKey(nowMs),
      freezesUsedThisWeek: 1
    },
    nowMs,
    config: DEFAULT_STREAK_CONFIG,
    activeSeconds: 310
  });
  assert.equal(res.ok, true);
  assert.equal(res.outcome, 'reset');
  assert.equal(res.nextState.currentStreak, 1);
  assert.equal(res.nextState.longestStreak, 12);
  assert.equal(res.nextState.totalActiveDays, 16);
});

test('Missing 2+ UTC days resets streak even if freeze is available', () => {
  const nowMs = Date.UTC(2026, 11, 19, 10, 0, 0);
  const res = evaluateCheckInTransition({
    currentState: {
      currentStreak: 5,
      longestStreak: 8,
      totalActiveDays: 9,
      lastCheckInDate: '2026-12-16',
      freezeWeekKey: isoUtcWeekKey(nowMs),
      freezesUsedThisWeek: 0
    },
    nowMs,
    config: DEFAULT_STREAK_CONFIG,
    activeSeconds: 310
  });
  assert.equal(res.ok, true);
  assert.equal(res.outcome, 'reset');
  assert.equal(res.nextState.currentStreak, 1);
});

test('Stacks bonus time onto existing active entitlement and handles revocation', () => {
  const nowMs = Date.UTC(2026, 11, 19, 12, 0, 0);
  const existingExp = nowMs + 2 * 3600000;
  const stacked = calculateStackedExpiration({
    currentExpiresAtMs: existingExp,
    bonusMinutes: 60,
    nowMs
  });
  assert.equal(stacked.expiresAtMs, existingExp + 3600000);
  assert.equal(stacked.isActive, true);

  const revoked = calculateRevokedExpiration({
    currentExpiresAtMs: stacked.expiresAtMs,
    revokedBonusMinutes: 60,
    nowMs
  });
  assert.equal(revoked.expiresAtMs, existingExp);
  assert.equal(revoked.isActive, true);
});

test('validateConfigInput enforces bounds and rejects duplicate milestone days', () => {
  assert.equal(validateConfigInput(DEFAULT_STREAK_CONFIG).ok, true);
  assert.equal(
    validateConfigInput({
      ...DEFAULT_STREAK_CONFIG,
      milestones: [
        { day: 1, bonusMinutes: 15, label: 'a', enabled: true },
        { day: 1, bonusMinutes: 30, label: 'b', enabled: true }
      ]
    }).ok,
    false
  );
  assert.equal(
    validateConfigInput({ ...DEFAULT_STREAK_CONFIG, minSessionSeconds: 5 }).ok,
    false
  );
});
