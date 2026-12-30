export const DEFAULT_MILESTONES = [
  { day: 1, bonusMinutes: 15, label: '15 Min Ad-Free', enabled: true },
  { day: 3, bonusMinutes: 60, label: '1 Hour Ad-Free', enabled: true },
  { day: 7, bonusMinutes: 360, label: '6 Hours Ad-Free', enabled: true },
  { day: 14, bonusMinutes: 720, label: '12 Hours Ad-Free', enabled: true },
  { day: 30, bonusMinutes: 1440, label: '24 Hours Ad-Free', enabled: true },
  { day: 60, bonusMinutes: 2880, label: '48 Hours Ad-Free', enabled: true },
  { day: 100, bonusMinutes: 4320, label: '72 Hours Ad-Free', enabled: true }
];

export const DEFAULT_STREAK_CONFIG = {
  enabled: true,
  minSessionSeconds: 300,
  timezonePolicy: 'UTC',
  freezeEnabled: true,
  weeklyFreezeLimit: 1,
  defaultClaimMode: 'manual',
  maxStackedHours: 0,
  milestones: DEFAULT_MILESTONES
};

const VALID_PLATFORMS = new Set(['web', 'android', 'windows', 'macos', 'linux', 'ios', 'system']);

export function toUtcDateKey(ms = Date.now()) {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseUtcDateToMs(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const ms = Date.UTC(y, m - 1, d);
  if (toUtcDateKey(ms) !== dateKey) return null;
  return ms;
}

export function addUtcDays(dateKey, deltaDays) {
  const baseMs = parseUtcDateToMs(dateKey);
  if (baseMs === null) return null;
  return toUtcDateKey(baseMs + deltaDays * 86400000);
}

export function diffUtcDays(earlierKey, laterKey) {
  const a = parseUtcDateToMs(earlierKey);
  const b = parseUtcDateToMs(laterKey);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86400000);
}

export function isoUtcWeekKey(ms = Date.now()) {
  const d = new Date(ms);
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function normalizeConfig(rawConfig) {
  const cfg = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const milestones = Array.isArray(cfg.milestones) && cfg.milestones.length > 0
    ? cfg.milestones
        .map((m) => ({
          day: Math.max(1, Math.min(3650, Math.floor(Number(m.day) || 0))),
          bonusMinutes: Math.max(1, Math.min(43200, Math.floor(Number(m.bonusMinutes) || 0))),
          label: String(m.label || `${m.bonusMinutes}m Ad-Free`).slice(0, 60),
          enabled: m.enabled !== false
        }))
        .filter((m) => m.day >= 1 && m.bonusMinutes >= 1)
        .sort((a, b) => a.day - b.day)
        .slice(0, 12)
    : DEFAULT_MILESTONES;

  return {
    enabled: cfg.enabled !== false,
    minSessionSeconds: Math.max(30, Math.min(3600, Math.floor(Number(cfg.minSessionSeconds) || 300))),
    timezonePolicy: 'UTC',
    freezeEnabled: cfg.freezeEnabled !== false,
    weeklyFreezeLimit: Math.max(0, Math.min(3, Math.floor(cfg.weeklyFreezeLimit ?? 1))),
    defaultClaimMode: cfg.defaultClaimMode === 'auto' ? 'auto' : 'manual',
    maxStackedHours: Math.max(0, Math.min(8760, Math.floor(Number(cfg.maxStackedHours) || 0))),
    milestones
  };
}

export function validateConfigInput(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Config payload must be an object.' };
  }
  const minSessionSeconds = Number(raw.minSessionSeconds);
  if (!Number.isInteger(minSessionSeconds) || minSessionSeconds < 30 || minSessionSeconds > 3600) {
    return { ok: false, error: 'minSessionSeconds must be an integer between 30 and 3600.' };
  }
  const weeklyFreezeLimit = Number(raw.weeklyFreezeLimit);
  if (!Number.isInteger(weeklyFreezeLimit) || weeklyFreezeLimit < 0 || weeklyFreezeLimit > 3) {
    return { ok: false, error: 'weeklyFreezeLimit must be an integer between 0 and 3.' };
  }
  const maxStackedHours = Number(raw.maxStackedHours ?? 0);
  if (!Number.isInteger(maxStackedHours) || maxStackedHours < 0 || maxStackedHours > 8760) {
    return { ok: false, error: 'maxStackedHours must be an integer between 0 and 8760.' };
  }
  if (!['auto', 'manual'].includes(raw.defaultClaimMode)) {
    return { ok: false, error: 'defaultClaimMode must be "auto" or "manual".' };
  }
  if (!Array.isArray(raw.milestones) || raw.milestones.length < 1 || raw.milestones.length > 12) {
    return { ok: false, error: 'milestones must contain between 1 and 12 items.' };
  }
  const seenDays = new Set();
  const cleanMilestones = [];
  for (const item of raw.milestones) {
    const day = Number(item && item.day);
    const bonusMinutes = Number(item && item.bonusMinutes);
    if (!Number.isInteger(day) || day < 1 || day > 3650) {
      return { ok: false, error: 'Each milestone day must be an integer from 1 to 3650.' };
    }
    if (seenDays.has(day)) {
      return { ok: false, error: `Duplicate milestone day: ${day}` };
    }
    seenDays.add(day);
    if (!Number.isInteger(bonusMinutes) || bonusMinutes < 1 || bonusMinutes > 43200) {
      return { ok: false, error: `Invalid bonusMinutes for day ${day}.` };
    }
    cleanMilestones.push({
      day,
      bonusMinutes,
      label: String(item.label || `${bonusMinutes} Min Ad-Free`).trim().slice(0, 60),
      enabled: item.enabled !== false
    });
  }
  cleanMilestones.sort((a, b) => a.day - b.day);
  return {
    ok: true,
    value: {
      enabled: raw.enabled !== false,
      minSessionSeconds,
      timezonePolicy: 'UTC',
      freezeEnabled: raw.freezeEnabled !== false,
      weeklyFreezeLimit,
      defaultClaimMode: raw.defaultClaimMode,
      maxStackedHours,
      milestones: cleanMilestones
    }
  };
}

export function calculateStackedExpiration({ currentExpiresAtMs, bonusMinutes, nowMs, maxStackedHours = 0 }) {
  const safeNow = Math.floor(Number(nowMs) || Date.now());
  const safeCurrent = Math.max(0, Math.floor(Number(currentExpiresAtMs) || 0));
  const safeBonusMs = Math.max(0, Math.floor(Number(bonusMinutes) || 0)) * 60000;
  const base = Math.max(safeNow, safeCurrent);
  let nextExpiresAtMs = base + safeBonusMs;
  if (maxStackedHours > 0) {
    const capMs = safeNow + maxStackedHours * 3600000;
    nextExpiresAtMs = Math.min(nextExpiresAtMs, capMs);
  }
  return {
    baseMs: base,
    addedMs: Math.max(0, nextExpiresAtMs - base),
    expiresAtMs: nextExpiresAtMs,
    isActive: nextExpiresAtMs > safeNow
  };
}

export function calculateRevokedExpiration({ currentExpiresAtMs, revokedBonusMinutes, nowMs }) {
  const safeNow = Math.floor(Number(nowMs) || Date.now());
  const safeCurrent = Math.max(0, Math.floor(Number(currentExpiresAtMs) || 0));
  const safeRevokeMs = Math.max(0, Math.floor(Number(revokedBonusMinutes) || 0)) * 60000;
  const nextExpiresAtMs = Math.max(safeNow, safeCurrent - safeRevokeMs);
  return {
    expiresAtMs: nextExpiresAtMs,
    isActive: nextExpiresAtMs > safeNow
  };
}

export function evaluateCheckInTransition({ currentState, nowMs, config, activeSeconds, bonusFreezes = 0 }) {
  const cfg = normalizeConfig(config);
  if (!cfg.enabled) {
    return { ok: false, code: 'SYSTEM_DISABLED', error: 'Daily Watch Streak system is currently paused.' };
  }
  const safeNow = Math.floor(Number(nowMs) || Date.now());
  const todayUtc = toUtcDateKey(safeNow);
  const weekKey = isoUtcWeekKey(safeNow);

  if ((Number(activeSeconds) || 0) < cfg.minSessionSeconds) {
    return {
      ok: false,
      code: 'SESSION_TOO_SHORT',
      error: `At least ${cfg.minSessionSeconds} seconds of active foreground usage is required.`
    };
  }

  const prev = currentState && typeof currentState === 'object' ? currentState : null;
  const lastCheckInDate = prev ? String(prev.lastCheckInDate || '') : '';
  if (lastCheckInDate === todayUtc) {
    return {
      ok: false,
      code: 'ALREADY_CHECKED_IN',
      error: 'Already checked in for today (UTC).'
    };
  }

  const preferredClaimMode = prev && ['auto', 'manual'].includes(prev.preferredClaimMode)
    ? prev.preferredClaimMode
    : cfg.defaultClaimMode;

  let freezesUsedThisWeek = prev && prev.freezeWeekKey === weekKey
    ? Math.max(0, Number(prev.freezesUsedThisWeek) || 0)
    : 0;
  let freezeAvailable = cfg.freezeEnabled
    ? Math.max(0, cfg.weeklyFreezeLimit - freezesUsedThisWeek)
    : 0;
  let lastFreezeDate = prev ? String(prev.lastFreezeDate || '') : '';

  const prevStreak = prev ? Math.max(0, Number(prev.currentStreak) || 0) : 0;
  const prevLongest = prev ? Math.max(0, Number(prev.longestStreak) || 0) : 0;
  const prevTotal = prev ? Math.max(0, Number(prev.totalActiveDays) || 0) : 0;

  let nextStreak = 1;
  let status = 'active';
  let freezeConsumedDate = null;
  let brokenDate = null;
  let outcome = 'started';

  let usedBonusFreeze = false;

  if (lastCheckInDate && prevStreak > 0) {
    const gap = diffUtcDays(lastCheckInDate, todayUtc);
    if (gap !== null && gap < 0) {
      return { ok: false, code: 'CLOCK_ANOMALY', error: 'Server UTC date precedes last check-in.' };
    }
    if (gap === 1) {
      nextStreak = prevStreak + 1;
      outcome = 'continued';
      status = 'active';
    } else if (gap === 2 && cfg.freezeEnabled && freezeAvailable > 0) {
      freezeConsumedDate = addUtcDays(lastCheckInDate, 1);
      freezeAvailable -= 1;
      freezesUsedThisWeek += 1;
      lastFreezeDate = freezeConsumedDate;
      nextStreak = prevStreak + 1;
      outcome = 'freeze_saved';
      status = 'frozen';
    } else if (gap === 2 && Math.max(0, Number(bonusFreezes) || 0) > 0) {
      freezeConsumedDate = addUtcDays(lastCheckInDate, 1);
      lastFreezeDate = freezeConsumedDate;
      nextStreak = prevStreak + 1;
      outcome = 'freeze_saved';
      status = 'frozen';
      usedBonusFreeze = true;
    } else {
      brokenDate = addUtcDays(lastCheckInDate, 1);
      nextStreak = 1;
      outcome = 'reset';
      status = 'broken';
    }
  }

  const nextLongest = Math.max(prevLongest, nextStreak);
  const nextTotal = prevTotal + 1;

  const matchedMilestone = cfg.milestones.find((m) => m.enabled && m.day === nextStreak) || null;
  const nextMilestone = cfg.milestones.find((m) => m.enabled && m.day > nextStreak) || null;

  return {
    ok: true,
    todayUtc,
    weekKey,
    outcome,
    freezeConsumedDate,
    usedBonusFreeze,
    brokenDate,
    matchedMilestone,
    nextMilestone,
    claimMode: preferredClaimMode,
    nextState: {
      currentStreak: nextStreak,
      longestStreak: nextLongest,
      totalActiveDays: nextTotal,
      lastCheckInDate: todayUtc,
      freezeAvailable,
      freezeWeekKey: weekKey,
      freezesUsedThisWeek,
      lastFreezeDate,
      preferredClaimMode,
      timezonePolicy: 'UTC',
      status
    }
  };
}

export function sanitizePlatform(value) {
  const p = String(value || 'web').toLowerCase().trim();
  return VALID_PLATFORMS.has(p) ? p : 'web';
}
