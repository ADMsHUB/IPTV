export const DEFAULT_REFERRAL_CONFIG = {
  enabled: true,
  registrationPoints: 50,
  verificationPoints: 50,
  firstLoginPoints: 50,
  activeDay3Points: 100,
  activeDay7Points: 200,
  watchSession5mPoints: 100,
  inviteeWelcomePoints: 50,
  inviteeWelcomeAdFreeMinutes: 1440,
  dailyCheckInRewardPoints: 25,
  attributionWindowHours: 168,
  maxReferralsPerDayPerSignal: 10,
  autoHoldRiskScoreThreshold: 70,
  leaderboardEnabled: true
};

export const REFERRAL_MILESTONES = [
  { tier: 1, title: 'First Invite', titleBn: 'প্রথম আমন্ত্রণ', bonusPoints: 50, badgeId: 'badge_first_invite', icon: '🌱' },
  { tier: 3, title: 'Starter', titleBn: 'স্টার্টার', bonusPoints: 150, badgeId: 'badge_starter', icon: '⚡' },
  { tier: 5, title: 'Rising Star', titleBn: 'রাইজিং স্টার', bonusPoints: 300, badgeId: 'badge_rising_star', icon: '🌟' },
  { tier: 10, title: 'Influencer', titleBn: 'ইনফ্লুয়েন্সার', bonusPoints: 600, badgeId: 'badge_influencer', icon: '📣' },
  { tier: 25, title: 'Ambassador', titleBn: 'অ্যাম্বাসেডর', bonusPoints: 1500, badgeId: 'badge_ambassador', icon: '🏅' },
  { tier: 50, title: 'Elite Ambassador', titleBn: 'এলিট অ্যাম্বাসেডর', bonusPoints: 3500, badgeId: 'badge_elite_ambassador', icon: '💠' },
  { tier: 100, title: 'Growth Legend', titleBn: 'গ্রোথ লেজেন্ড', bonusPoints: 7500, badgeId: 'badge_growth_legend', icon: '👑' },
  { tier: 250, title: 'ADMxTV Champion', titleBn: 'ADMxTV চ্যাম্পিয়ন', bonusPoints: 20000, badgeId: 'badge_admxtv_champion', icon: '🏆' }
];

export const REWARD_STORE_CATALOG = [
  {
    id: 'adfree_1h',
    kind: 'adfree',
    costPoints: 150,
    bonusMinutes: 60,
    title: '1-Hour Ad-Free Pass',
    titleBn: '১ ঘণ্টার বিজ্ঞাপন-মুক্ত পাস',
    description: 'Stacks +60 minutes onto your Ad-Free Pass',
    descriptionBn: 'আপনার বিজ্ঞাপন-মুক্ত পাসে +৬০ মিনিট যুক্ত হবে',
    icon: '🛡️'
  },
  {
    id: 'adfree_6h',
    kind: 'adfree',
    costPoints: 450,
    bonusMinutes: 360,
    title: '6-Hour Ad-Free Pass',
    titleBn: '৬ ঘণ্টার বিজ্ঞাপন-মুক্ত পাস',
    description: 'Stacks +6 hours onto your Ad-Free Pass',
    descriptionBn: 'আপনার বিজ্ঞাপন-মুক্ত পাসে +৬ ঘণ্টা যুক্ত হবে',
    icon: '⚡'
  },
  {
    id: 'adfree_24h',
    kind: 'adfree',
    costPoints: 1000,
    bonusMinutes: 1440,
    title: '24-Hour Ad-Free Pass',
    titleBn: '২৪ ঘণ্টার বিজ্ঞাপন-মুক্ত পাস',
    description: 'Stacks +24 hours onto your Ad-Free Pass',
    descriptionBn: 'আপনার বিজ্ঞাপন-মুক্ত পাসে +২৪ ঘণ্টা যুক্ত হবে',
    icon: '👑'
  },
  {
    id: 'streak_freeze_1',
    kind: 'freeze',
    costPoints: 300,
    freezeCount: 1,
    title: 'Streak Freeze Shield (+1)',
    titleBn: 'স্ট্রিক ফ্রিজ শিল্ড (+১)',
    description: 'Protects your Watch Streak if you miss 1 UTC day',
    descriptionBn: '১ দিন মিস হলেও আপনার ওয়াচ স্ট্রিক রক্ষা করবে',
    icon: '❄️'
  },
  {
    id: 'badge_vip_star',
    kind: 'badge',
    costPoints: 500,
    badgeId: 'badge_vip_star',
    title: 'VIP Star Badge',
    titleBn: 'ভিআইপি স্টার ব্যাজ',
    description: 'Exclusive collectible profile & leaderboard badge',
    descriptionBn: 'বিশেষ প্রোফাইল ও লিডারবোর্ড ব্যাজ আনলক করুন',
    icon: '💎'
  },
  {
    id: 'badge_cyber_crown',
    kind: 'badge',
    costPoints: 1200,
    badgeId: 'badge_cyber_crown',
    title: 'Cyber Crown Badge',
    titleBn: 'সাইবার ক্রাউন ব্যাজ',
    description: 'Prestige obsidian-cyan crown badge',
    descriptionBn: 'প্রিমিয়াম সাইবার ক্রাউন ব্যাজ আনলক করুন',
    icon: '🔱'
  },
  {
    id: 'badge_founder_flame',
    kind: 'badge',
    costPoints: 2500,
    badgeId: 'badge_founder_flame',
    title: 'Founder Flame Badge',
    titleBn: 'ফাউন্ডার ফ্লেম ব্যাজ',
    description: 'Limited creator-supporter prestige badge',
    descriptionBn: 'সীমিত ফাউন্ডার ফ্লেম ব্যাজ আনলক করুন',
    icon: '🔥'
  }
];

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function clampInt(val, min, max, fallback) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeReferralConfig(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: c.enabled !== false,
    registrationPoints: clampInt(c.registrationPoints, 0, 5000, DEFAULT_REFERRAL_CONFIG.registrationPoints),
    verificationPoints: clampInt(c.verificationPoints, 0, 5000, DEFAULT_REFERRAL_CONFIG.verificationPoints),
    firstLoginPoints: clampInt(c.firstLoginPoints, 0, 5000, DEFAULT_REFERRAL_CONFIG.firstLoginPoints),
    activeDay3Points: clampInt(c.activeDay3Points, 0, 10000, DEFAULT_REFERRAL_CONFIG.activeDay3Points),
    activeDay7Points: clampInt(c.activeDay7Points, 0, 20000, DEFAULT_REFERRAL_CONFIG.activeDay7Points),
    watchSession5mPoints: clampInt(c.watchSession5mPoints, 0, 10000, DEFAULT_REFERRAL_CONFIG.watchSession5mPoints),
    inviteeWelcomePoints: clampInt(c.inviteeWelcomePoints, 0, 5000, DEFAULT_REFERRAL_CONFIG.inviteeWelcomePoints),
    inviteeWelcomeAdFreeMinutes: clampInt(
      c.inviteeWelcomeAdFreeMinutes,
      0,
      43200,
      DEFAULT_REFERRAL_CONFIG.inviteeWelcomeAdFreeMinutes
    ),
    dailyCheckInRewardPoints: clampInt(
      c.dailyCheckInRewardPoints,
      0,
      1000,
      DEFAULT_REFERRAL_CONFIG.dailyCheckInRewardPoints
    ),
    attributionWindowHours: clampInt(
      c.attributionWindowHours,
      1,
      720,
      DEFAULT_REFERRAL_CONFIG.attributionWindowHours
    ),
    maxReferralsPerDayPerSignal: clampInt(
      c.maxReferralsPerDayPerSignal,
      1,
      100,
      DEFAULT_REFERRAL_CONFIG.maxReferralsPerDayPerSignal
    ),
    autoHoldRiskScoreThreshold: clampInt(
      c.autoHoldRiskScoreThreshold,
      20,
      100,
      DEFAULT_REFERRAL_CONFIG.autoHoldRiskScoreThreshold
    ),
    leaderboardEnabled: c.leaderboardEnabled !== false
  };
}

export function validateReferralConfigInput(input) {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid referral policy payload.' };
  }
  return {
    ok: true,
    value: normalizeReferralConfig(input)
  };
}

export function normalizeReferralCode(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/^REF[_:-]?/, '');
  if (!/^[A-Z0-9]{4,16}$/.test(cleaned)) return '';
  return cleaned;
}

export function generateCandidateCode(length = 6) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function buildReferralUrls(code, botUsername = 'ADMxTVBot') {
  const safeCode = normalizeReferralCode(code) || '';
  const safeBot = String(botUsername || 'ADMxTVBot').trim().replace(/^@/, '') || 'ADMxTVBot';
  return {
    code: safeCode,
    webUrl: safeCode ? `https://axtv.xup.workers.dev/WEB/?ref=${encodeURIComponent(safeCode)}` : 'https://axtv.xup.workers.dev/WEB/',
    portalUrl: safeCode ? `https://axtv.xup.workers.dev/?ref=${encodeURIComponent(safeCode)}` : 'https://axtv.xup.workers.dev/',
    telegramAppUrl: safeCode ? `https://t.me/${safeBot}?startapp=ref_${encodeURIComponent(safeCode)}` : `https://t.me/${safeBot}`,
    telegramBotUrl: safeCode ? `https://t.me/${safeBot}?start=ref_${encodeURIComponent(safeCode)}` : `https://t.me/${safeBot}`,
    androidDeepLink: safeCode ? `admxtv://ref?code=${encodeURIComponent(safeCode)}` : 'admxtv://ref'
  };
}

export function maskUserDisplayName(rawName, fallbackSeed = 'Viewer') {
  const raw = String(rawName || '')
    .trim()
    .replace(/@.*/, '') // never expose email domain if someone passed an email as name
    .replace(/[^\p{L}\p{N}_ .-]/gu, '')
    .trim();
  const base = raw || String(fallbackSeed || 'Viewer').replace(/^tg_/, 'User ');
  if (base.length <= 2) return `${base[0] || 'U'}***`;
  if (base.length <= 4) return `${base[0]}***${base[base.length - 1]}`;
  return `${base.slice(0, 2)}***${base.slice(-1)}`;
}

export function computeTierLabel(successfulReferrals = 0) {
  const count = Math.max(0, Number(successfulReferrals) || 0);
  let current = { tier: 0, title: 'Explorer', icon: '📺' };
  for (const m of REFERRAL_MILESTONES) {
    if (count >= m.tier) current = m;
  }
  return current.title;
}

export function getActiveCampaignMultiplier(campaigns = [], nowMs = Date.now()) {
  let bestMultiplier = 1;
  let activeCampaign = null;
  for (const c of Array.isArray(campaigns) ? campaigns : []) {
    if (!c || c.active !== true) continue;
    const startMs = c.startsAtMs ? Number(c.startsAtMs) : (c.startsAt ? Date.parse(c.startsAt) : 0);
    const endMs = c.endsAtMs ? Number(c.endsAtMs) : (c.endsAt ? Date.parse(c.endsAt) : 0);
    if (Number.isFinite(startMs) && startMs > 0 && nowMs < startMs) continue;
    if (Number.isFinite(endMs) && endMs > 0 && nowMs > endMs) continue;
    const mult = Number(c.multiplier || 1);
    if (Number.isFinite(mult) && mult > bestMultiplier) {
      bestMultiplier = Math.min(10, Math.max(1, mult));
      activeCampaign = {
        campaignId: String(c.campaignId || c.id || ''),
        title: String(c.title || 'Bonus Campaign'),
        titleBn: String(c.titleBn || c.title || 'বোনাস ক্যাম্পেইন'),
        multiplier: bestMultiplier,
        endsAt: c.endsAt || ''
      };
    }
  }
  return { multiplier: bestMultiplier, activeCampaign };
}

export function evaluateReferralRisk({
  inviterUid,
  inviteeUid,
  dailyInvitesForIp = 0,
  dailyInvitesForDevice = 0,
  inviterIpHash = '',
  inviteeIpHash = '',
  inviterDeviceHash = '',
  inviteeDeviceHash = '',
  cfg = DEFAULT_REFERRAL_CONFIG
}) {
  if (inviterUid && inviteeUid && inviterUid === inviteeUid) {
    return {
      rejected: true,
      held: false,
      riskScore: 100,
      riskFlags: ['self_referral'],
      reason: 'SELF_REFERRAL'
    };
  }
  const flags = [];
  let score = 0;

  const limit = Math.max(1, Number(cfg.maxReferralsPerDayPerSignal || 10));
  if (dailyInvitesForIp >= limit) {
    flags.push('ip_velocity_exceeded');
    score += 45;
  }
  if (dailyInvitesForDevice >= limit) {
    flags.push('device_velocity_exceeded');
    score += 55;
  }
  if (inviterDeviceHash && inviteeDeviceHash && inviterDeviceHash === inviteeDeviceHash) {
    flags.push('same_device_fingerprint');
    score += 60;
  }
  if (inviterIpHash && inviteeIpHash && inviterIpHash === inviteeIpHash) {
    flags.push('same_ip_network');
    score += 25;
  }

  const boundedScore = Math.min(100, score);
  const threshold = Number(cfg.autoHoldRiskScoreThreshold || 70);
  return {
    rejected: false,
    held: boundedScore >= threshold,
    riskScore: boundedScore,
    riskFlags: flags,
    reason: flags[0] || ''
  };
}

export function applyMultiplier(basePoints, multiplier = 1) {
  const b = Math.max(0, Math.floor(Number(basePoints) || 0));
  const m = Math.max(1, Number(multiplier) || 1);
  return Math.round(b * m);
}
