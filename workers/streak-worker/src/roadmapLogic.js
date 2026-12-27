/**
 * Pure domain logic for the ADMxTV Internal RoadMap & Engineering Control Center.
 * Covers capability-based RBAC (with dedicated `developer` role), strict validation,
 * cycle detection, hierarchy progress rollup, health scoring, sprint velocity,
 * and zero-cost rule-based AI development insights (EN + BN).
 */

export const ROADMAP_ROLES = ['analyst', 'developer', 'moderator', 'admin', 'owner'];

export const ROLE_CAPABILITIES = {
  analyst: [
    'roadmap:read',
    'roadmap:insights'
  ],
  moderator: [
    'roadmap:read',
    'roadmap:insights',
    'roadmap:announce'
  ],
  developer: [
    'roadmap:read',
    'roadmap:insights',
    'roadmap:write',
    'roadmap:issues',
    'roadmap:submit_release'
  ],
  admin: [
    'roadmap:read',
    'roadmap:insights',
    'roadmap:write',
    'roadmap:issues',
    'roadmap:submit_release',
    'roadmap:approve',
    'roadmap:verify',
    'roadmap:delete',
    'roadmap:announce',
    'roadmap:vault',
    'roadmap:admin'
  ],
  owner: [
    'roadmap:read',
    'roadmap:insights',
    'roadmap:write',
    'roadmap:issues',
    'roadmap:submit_release',
    'roadmap:approve',
    'roadmap:verify',
    'roadmap:delete',
    'roadmap:announce',
    'roadmap:vault',
    'roadmap:admin',
    'admin:roles'
  ]
};

export function listCapabilities(role) {
  const key = String(role || '').trim().toLowerCase();
  return Array.isArray(ROLE_CAPABILITIES[key]) ? [...ROLE_CAPABILITIES[key]] : [];
}

export function hasCapability(role, capability) {
  return listCapabilities(role).includes(String(capability || '').trim());
}

export function isValidId(raw) {
  return /^[a-zA-Z0-9_\-]{1,96}$/.test(String(raw || '').trim());
}

export function cleanText(raw, maxLen = 200) {
  return String(raw ?? '').replace(/\r/g, '').trim().slice(0, maxLen);
}

export function clampInt(val, min, max, fallback = 0) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function isSafeGitHubUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return true;
  if (s.length > 400) return false;
  let parsed;
  try {
    parsed = new URL(s);
  } catch (_) {
    return false;
  }
  return parsed.protocol === 'https:' && parsed.hostname.toLowerCase() === 'github.com';
}

export function sanitizeDateIso(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const ms = Date.parse(s);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toISOString().slice(0, 10);
}

const VALID_ITEM_LEVELS = ['module', 'feature', 'task'];
const VALID_ITEM_STATUS = ['backlog', 'planned', 'in_progress', 'review', 'blocked', 'done'];
const VALID_PRIORITY = ['low', 'medium', 'high', 'critical'];
const VALID_RISK = ['low', 'medium', 'high'];
const VALID_REVIEW_STATUS = ['none', 'pending', 'changes_requested', 'approved', 'merged'];
const VALID_RELEASE_STATUS = ['draft', 'in_review', 'approved', 'rejected', 'released'];
const VALID_ISSUE_STATUS = ['open', 'investigating', 'in_progress', 'resolved', 'closed'];
const VALID_PROJECT_STATUS = ['planning', 'active', 'maintenance', 'completed', 'paused'];

function randomId(prefix) {
  const b = new Uint8Array(4);
  crypto.getRandomValues(b);
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now()}_${hex}`;
}

export function validateProjectInput(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid project payload.' };
  const id = input.id ? String(input.id).trim() : randomId('prj');
  if (!isValidId(id)) return { ok: false, error: 'Invalid project ID.' };
  const name = cleanText(input.name, 100);
  if (!name) return { ok: false, error: 'Project name is required.' };
  const repoUrl = cleanText(input.repoUrl || '', 300);
  if (!isSafeGitHubUrl(repoUrl)) return { ok: false, error: 'Repository URL must be a valid https://github.com/ link.' };
  const status = VALID_PROJECT_STATUS.includes(input.status) ? input.status : 'active';
  const color = ['cyan', 'green', 'purple', 'amber', 'red'].includes(input.color) ? input.color : 'cyan';

  return {
    ok: true,
    value: {
      id,
      name,
      nameBn: cleanText(input.nameBn || '', 120),
      description: cleanText(input.description || '', 500),
      platform: cleanText(input.platform || 'Web', 40),
      status,
      color,
      ownerUid: cleanText(input.ownerUid || '', 128),
      ownerLabel: cleanText(input.ownerLabel || '', 80),
      repoUrl,
      targetVersion: cleanText(input.targetVersion || '', 32),
      manualProgress: clampInt(input.manualProgress, 0, 100, 0),
      order: clampInt(input.order, 0, 9999, 0)
    }
  };
}

export function validateItemInput(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid roadmap item payload.' };
  const id = input.id ? String(input.id).trim() : randomId('itm');
  if (!isValidId(id)) return { ok: false, error: 'Invalid item ID.' };
  const projectId = cleanText(input.projectId, 96);
  if (!isValidId(projectId)) return { ok: false, error: 'Valid projectId is required.' };
  const level = VALID_ITEM_LEVELS.includes(input.level) ? input.level : 'task';
  const title = cleanText(input.title, 140);
  if (!title) return { ok: false, error: 'Item title is required.' };
  const parentId = cleanText(input.parentId || '', 96);
  if (parentId && (!isValidId(parentId) || parentId === id)) {
    return { ok: false, error: 'Invalid parentId.' };
  }

  const githubCommitUrl = cleanText(input.githubCommitUrl || '', 350);
  const githubPrUrl = cleanText(input.githubPrUrl || '', 350);
  if (!isSafeGitHubUrl(githubCommitUrl) || !isSafeGitHubUrl(githubPrUrl)) {
    return { ok: false, error: 'GitHub commit and PR URLs must use https://github.com/.' };
  }

  const rawDeps = Array.isArray(input.dependencies) ? input.dependencies : [];
  const dependencies = Array.from(
    new Set(rawDeps.map((d) => String(d || '').trim()).filter((d) => isValidId(d) && d !== id))
  ).slice(0, 20);

  const status = VALID_ITEM_STATUS.includes(input.status) ? input.status : 'planned';
  const defaultProgress = status === 'done' ? 100 : (status === 'review' ? 85 : (status === 'in_progress' ? 45 : 0));

  const tags = (Array.isArray(input.tags) ? input.tags : [])
    .map((t) => cleanText(t, 32))
    .filter(Boolean)
    .slice(0, 8);

  return {
    ok: true,
    value: {
      id,
      projectId,
      parentId,
      level,
      title,
      titleBn: cleanText(input.titleBn || '', 160),
      description: cleanText(input.description || '', 800),
      status,
      priority: VALID_PRIORITY.includes(input.priority) ? input.priority : 'medium',
      risk: VALID_RISK.includes(input.risk) ? input.risk : 'low',
      isBlocker: Boolean(input.isBlocker) || status === 'blocked',
      progress: input.progress !== undefined && input.progress !== '' ? clampInt(input.progress, 0, 100, defaultProgress) : defaultProgress,
      points: clampInt(input.points, 0, 100, 3),
      sprintId: cleanText(input.sprintId || '', 96),
      releaseId: cleanText(input.releaseId || '', 96),
      ownerUid: cleanText(input.ownerUid || '', 128),
      ownerLabel: cleanText(input.ownerLabel || '', 80),
      startDate: sanitizeDateIso(input.startDate),
      dueDate: sanitizeDateIso(input.dueDate),
      dependencies,
      githubRepo: cleanText(input.githubRepo || 'ADMsHUB/IPTV', 120),
      githubBranch: cleanText(input.githubBranch || 'AB', 80),
      githubCommitSha: cleanText(input.githubCommitSha || '', 40).replace(/[^a-fA-F0-9]/g, ''),
      githubCommitUrl,
      githubPrUrl,
      reviewStatus: VALID_REVIEW_STATUS.includes(input.reviewStatus) ? input.reviewStatus : 'none',
      internalNotes: cleanText(input.internalNotes || '', 1500),
      tags,
      order: clampInt(input.order, 0, 9999, 0)
    }
  };
}

export function validateSprintInput(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid sprint payload.' };
  const id = input.id ? String(input.id).trim() : randomId('spr');
  if (!isValidId(id)) return { ok: false, error: 'Invalid sprint ID.' };
  const name = cleanText(input.name, 100);
  if (!name) return { ok: false, error: 'Sprint name is required.' };
  const startDate = sanitizeDateIso(input.startDate);
  const endDate = sanitizeDateIso(input.endDate);
  if (startDate && endDate && endDate < startDate) {
    return { ok: false, error: 'Sprint end date must be on or after start date.' };
  }
  const status = ['planned', 'active', 'completed'].includes(input.status) ? input.status : 'planned';
  return {
    ok: true,
    value: {
      id,
      name,
      goal: cleanText(input.goal || '', 400),
      status,
      startDate,
      endDate,
      plannedPoints: clampInt(input.plannedPoints, 0, 500, 30),
      completedPoints: clampInt(input.completedPoints, 0, 500, 0)
    }
  };
}

function sanitizeChecklist(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 30).map((c, idx) => ({
    id: isValidId(c && c.id) ? String(c.id) : `chk_${idx + 1}`,
    label: cleanText((c && c.label) || '', 160),
    done: Boolean(c && c.done)
  })).filter((c) => c.label);
}

export function validateReleaseInput(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid release payload.' };
  const id = input.id ? String(input.id).trim() : randomId('rel');
  if (!isValidId(id)) return { ok: false, error: 'Invalid release ID.' };
  const version = cleanText(input.version, 32);
  if (!version) return { ok: false, error: 'Release version is required (e.g. v1.2.0).' };
  const status = VALID_RELEASE_STATUS.includes(input.status) ? input.status : 'draft';
  const deployStatus = ['idle', 'building', 'testing', 'scanning', 'deploying', 'live', 'rolled_back', 'failed']
    .includes(input.deployStatus) ? input.deployStatus : 'idle';

  return {
    ok: true,
    value: {
      id,
      version,
      title: cleanText(input.title || version, 120),
      targetDate: sanitizeDateIso(input.targetDate),
      status,
      deployStatus,
      pipelineStage: clampInt(input.pipelineStage, 0, 5, deployStatus === 'live' ? 5 : 1),
      changelog: cleanText(input.changelog || '', 4000),
      checklist: sanitizeChecklist(input.checklist),
      rollbackChecklist: sanitizeChecklist(input.rollbackChecklist),
      rollbackReady: Boolean(input.rollbackReady),
      approvalNote: cleanText(input.approvalNote || '', 400),
      approvedBy: cleanText(input.approvedBy || '', 120),
      submittedBy: cleanText(input.submittedBy || '', 120)
    }
  };
}

export function validateIssueInput(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid issue payload.' };
  const id = input.id ? String(input.id).trim() : randomId('iss');
  if (!isValidId(id)) return { ok: false, error: 'Invalid issue ID.' };
  const title = cleanText(input.title, 140);
  if (!title) return { ok: false, error: 'Issue title is required.' };
  const githubUrl = cleanText(input.githubUrl || '', 350);
  if (!isSafeGitHubUrl(githubUrl)) return { ok: false, error: 'Issue URL must be a valid https://github.com/ link.' };
  return {
    ok: true,
    value: {
      id,
      title,
      description: cleanText(input.description || '', 1200),
      severity: VALID_PRIORITY.includes(input.severity) ? input.severity : 'medium',
      status: VALID_ISSUE_STATUS.includes(input.status) ? input.status : 'open',
      projectId: cleanText(input.projectId || '', 96),
      itemId: cleanText(input.itemId || '', 96),
      assigneeUid: cleanText(input.assigneeUid || '', 128),
      assigneeLabel: cleanText(input.assigneeLabel || '', 80),
      githubUrl,
      isRegression: Boolean(input.isRegression)
    }
  };
}

export function validateAnnouncementInput(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid announcement payload.' };
  const id = input.id ? String(input.id).trim() : randomId('ann');
  if (!isValidId(id)) return { ok: false, error: 'Invalid announcement ID.' };
  const title = cleanText(input.title, 140);
  const message = cleanText(input.message, 1500);
  if (!title || !message) return { ok: false, error: 'Announcement title and message are required.' };
  const severity = ['info', 'warning', 'critical', 'release'].includes(input.severity) ? input.severity : 'info';
  return {
    ok: true,
    value: {
      id,
      title,
      message,
      severity,
      pinned: Boolean(input.pinned),
      sendTelegram: Boolean(input.sendTelegram)
    }
  };
}

/**
 * Returns true if setting `itemId.dependencies = proposedDeps` creates a cycle.
 */
export function detectDependencyCycle(items, itemId, proposedDeps) {
  const target = String(itemId || '').trim();
  const deps = Array.isArray(proposedDeps) ? proposedDeps.map(String) : [];
  if (!target || deps.length === 0) return false;
  if (deps.includes(target)) return true;

  const adj = new Map();
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || !it.id) continue;
    adj.set(String(it.id), Array.isArray(it.dependencies) ? it.dependencies.map(String) : []);
  }
  adj.set(target, deps);

  // Check if any dependency path leads back to `target`
  const stack = [...deps];
  const visited = new Set();
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur === target) return true;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const nexts = adj.get(cur) || [];
    for (const n of nexts) stack.push(n);
  }
  return false;
}

/**
 * Rolls up progress from Task -> Feature -> Module -> Project -> Overall.
 */
export function computeHierarchyRollup(projects = [], items = [], nowMs = Date.now()) {
  const byParent = new Map();
  for (const it of items) {
    const pid = it.parentId || '';
    if (!byParent.has(pid)) byParent.set(pid, []);
    byParent.get(pid).push(it);
  }

  const effectiveProgress = new Map();
  const visiting = new Set();

  function calcItemProgress(it) {
    if (effectiveProgress.has(it.id)) return effectiveProgress.get(it.id);
    if (visiting.has(it.id)) return clampInt(it.progress, 0, 100, 0);
    visiting.add(it.id);
    const children = byParent.get(it.id) || [];
    let pct;
    if (children.length > 0) {
      pct = Math.round(children.reduce((acc, c) => acc + calcItemProgress(c), 0) / children.length);
    } else if (it.status === 'done') {
      pct = 100;
    } else {
      pct = clampInt(it.progress, 0, 100, 0);
    }
    visiting.delete(it.id);
    effectiveProgress.set(it.id, pct);
    return pct;
  }

  for (const it of items) calcItemProgress(it);

  const todayMs = Date.UTC(
    new Date(nowMs).getUTCFullYear(),
    new Date(nowMs).getUTCMonth(),
    new Date(nowMs).getUTCDate()
  );
  const dueSoonThresholdMs = todayMs + 3 * 24 * 60 * 60 * 1000;

  let pendingTasks = 0;
  let completedTasks = 0;
  let blockerCount = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;
  let openReviews = 0;

  const deadlineAlerts = [];

  for (const it of items) {
    const isDone = it.status === 'done';
    if (isDone) completedTasks += 1;
    else pendingTasks += 1;
    if (!isDone && (it.isBlocker || it.status === 'blocked')) blockerCount += 1;
    if (it.reviewStatus === 'pending' || it.reviewStatus === 'changes_requested') openReviews += 1;

    if (!isDone && it.dueDate) {
      const dueMs = Date.parse(`${it.dueDate}T00:00:00Z`);
      if (Number.isFinite(dueMs)) {
        const diffDays = Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000));
        if (dueMs < todayMs) {
          overdueCount += 1;
          deadlineAlerts.push({
            id: it.id,
            title: it.title,
            dueDate: it.dueDate,
            daysDelta: diffDays,
            kind: 'overdue',
            priority: it.priority || 'medium',
            ownerLabel: it.ownerLabel || ''
          });
        } else if (dueMs <= dueSoonThresholdMs) {
          dueSoonCount += 1;
          deadlineAlerts.push({
            id: it.id,
            title: it.title,
            dueDate: it.dueDate,
            daysDelta: diffDays,
            kind: 'due_soon',
            priority: it.priority || 'medium',
            ownerLabel: it.ownerLabel || ''
          });
        }
      }
    }
  }

  deadlineAlerts.sort((a, b) => a.daysDelta - b.daysDelta);

  const enrichedProjects = projects.map((p) => {
    const pItems = items.filter((it) => it.projectId === p.id);
    const roots = pItems.filter((it) => !it.parentId || !items.some((x) => x.id === it.parentId));
    const progress = roots.length > 0
      ? Math.round(roots.reduce((acc, r) => acc + (effectiveProgress.get(r.id) || 0), 0) / roots.length)
      : clampInt(p.manualProgress, 0, 100, 0);
    const openCount = pItems.filter((it) => it.status !== 'done').length;
    const blockedCount = pItems.filter((it) => it.status !== 'done' && (it.isBlocker || it.status === 'blocked')).length;
    return {
      ...p,
      progress,
      totalItems: pItems.length,
      openItems: openCount,
      blockedItems: blockedCount
    };
  });

  const overallProgress = enrichedProjects.length > 0
    ? Math.round((enrichedProjects.reduce((acc, p) => acc + p.progress, 0) / enrichedProjects.length) * 10) / 10
    : 0;

  return {
    overallProgress,
    projects: enrichedProjects,
    itemProgressMap: Object.fromEntries(effectiveProgress.entries()),
    counts: {
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.status === 'active').length,
      totalItems: items.length,
      pendingTasks,
      completedTasks,
      blockerCount,
      overdueCount,
      dueSoonCount,
      openReviews
    },
    deadlineAlerts: deadlineAlerts.slice(0, 16)
  };
}

export function computeProjectHealth({ counts, issues = [], releases = [], externalStatus = null }) {
  const openCritical = issues.filter((i) => i.severity === 'critical' && !['resolved', 'closed'].includes(i.status)).length;
  const openHigh = issues.filter((i) => i.severity === 'high' && !['resolved', 'closed'].includes(i.status)).length;

  let services = 96;
  if (externalStatus && typeof externalStatus.uptimePercent === 'number' && Number.isFinite(externalStatus.uptimePercent)) {
    services = clampInt(Math.round(externalStatus.uptimePercent), 0, 100, 96);
  } else if (externalStatus && externalStatus.overallStatus === 'degraded') {
    services = 78;
  } else if (externalStatus && externalStatus.overallStatus === 'down') {
    services = 45;
  }

  const failedReleases = releases.filter((r) => r.deployStatus === 'failed' || r.deployStatus === 'rolled_back').length;
  const readyReleases = releases.filter((r) => r.rollbackReady).length;
  const deployments = clampInt(
    94 - failedReleases * 14 + (releases.length > 0 && readyReleases === releases.length ? 4 : 0),
    35,
    100,
    92
  );

  const overduePenalty = (counts?.overdueCount || 0) * 6;
  const blockerPenalty = (counts?.blockerCount || 0) * 5;
  const performance = clampInt(96 - overduePenalty - blockerPenalty, 30, 100, 90);

  const security = clampInt(98 - openCritical * 16 - openHigh * 6, 30, 100, 96);

  const score = Math.round(services * 0.30 + deployments * 0.25 + performance * 0.20 + security * 0.25);
  const label = score >= 88 ? 'Excellent' : score >= 72 ? 'Good' : score >= 55 ? 'At Risk' : 'Critical';
  const labelBn = score >= 88 ? 'চমৎকার' : score >= 72 ? 'ভালো' : score >= 55 ? 'ঝুঁকিপূর্ণ' : 'জরুরি';

  return {
    score,
    label,
    labelBn,
    subScores: { services, deployments, performance, security },
    openCritical,
    openHigh
  };
}

export function computeSprintVelocity(sprints = [], items = []) {
  return sprints
    .slice()
    .sort((a, b) => String(a.startDate || a.id).localeCompare(String(b.startDate || b.id)))
    .map((s) => {
      const sprintItems = items.filter((it) => it.sprintId === s.id);
      const calcPlanned = sprintItems.reduce((acc, it) => acc + clampInt(it.points, 0, 100, 0), 0);
      const calcDone = sprintItems
        .filter((it) => it.status === 'done')
        .reduce((acc, it) => acc + clampInt(it.points, 0, 100, 0), 0);
      return {
        id: s.id,
        name: s.name,
        status: s.status,
        plannedPoints: calcPlanned > 0 ? calcPlanned : clampInt(s.plannedPoints, 0, 500, 0),
        completedPoints: sprintItems.length > 0 ? calcDone : clampInt(s.completedPoints, 0, 500, 0),
        taskCount: sprintItems.length,
        doneCount: sprintItems.filter((it) => it.status === 'done').length
      };
    });
}

export function buildRuleBasedInsights({ rollup, health, issues = [], releases = [], items = [], velocity = [], recentCommits = [] }) {
  const insights = [];
  const counts = rollup?.counts || {};

  if (health && health.openCritical > 0) {
    insights.push({
      id: 'ins_critical_issues',
      severity: 'critical',
      titleEn: `${health.openCritical} critical issue(s) need immediate triage`,
      titleBn: `${health.openCritical}টি জরুরি সমস্যায় তাৎক্ষণিক সমাধান প্রয়োজন`,
      detailEn: 'Resolve or isolate open critical bugs before approving the next production release.',
      detailBn: 'পরবর্তী প্রোডাকশন রিলিজ অনুমোদনের আগে জরুরি বাগগুলো সমাধান করুন।',
      actionTab: 'workspace'
    });
  }

  if ((counts.overdueCount || 0) > 0) {
    insights.push({
      id: 'ins_overdue',
      severity: 'warning',
      titleEn: `${counts.overdueCount} milestone/task item(s) are past deadline`,
      titleBn: `${counts.overdueCount}টি মাইলস্টোন/টাস্ক নির্ধারিত সময় পার করেছে`,
      detailEn: 'Reschedule via Gantt/Kanban or reassign ownership to keep sprint predictability high.',
      detailBn: 'স্প্রিন্ট ঠিক রাখতে Gantt/Kanban থেকে তারিখ পরিবর্তন বা ডেভেলপার পরিবর্তন করুন।',
      actionTab: 'roadmap'
    });
  }

  if ((counts.blockerCount || 0) > 0) {
    insights.push({
      id: 'ins_blockers',
      severity: 'warning',
      titleEn: `${counts.blockerCount} active blocker(s) are holding downstream work`,
      titleBn: `${counts.blockerCount}টি ব্লকার পরবর্তী কাজ আটকে রেখেছে`,
      detailEn: 'Inspect the Dependency Graph to clear upstream items first.',
      detailBn: 'Dependency Graph খুলে আগে আটকে থাকা মূল টাস্কগুলো শেষ করুন।',
      actionTab: 'roadmap'
    });
  }

  const unreadyReleases = releases.filter((r) => !r.rollbackReady && r.status !== 'released');
  if (unreadyReleases.length > 0) {
    insights.push({
      id: 'ins_rollback',
      severity: 'info',
      titleEn: `${unreadyReleases.length} upcoming release(s) lack rollback sign-off`,
      titleBn: `${unreadyReleases.length}টি আসন্ন রিলিজে রোলব্যাক প্রস্তুতি বাকি আছে`,
      detailEn: `Check rollback checklists for: ${unreadyReleases.map((r) => r.version).slice(0, 3).join(', ')}.`,
      detailBn: `রোলব্যাক চেকলিস্ট সম্পন্ন করুন: ${unreadyReleases.map((r) => r.version).slice(0, 3).join(', ')}।`,
      actionTab: 'releases'
    });
  }

  const staleReviews = items.filter((it) => it.reviewStatus === 'pending' || it.reviewStatus === 'changes_requested');
  if (staleReviews.length > 0) {
    insights.push({
      id: 'ins_reviews',
      severity: 'info',
      titleEn: `${staleReviews.length} item(s) waiting for code review`,
      titleBn: `${staleReviews.length}টি কাজের কোড রিভিউ অপেক্ষমাণ`,
      detailEn: 'Clearing review queues speeds up sprint velocity and lowers merge conflicts.',
      detailBn: 'দ্রুত কোড রিভিউ শেষ করলে স্প্রিন্ট গতি বাড়বে ও মার্জ কনফ্লিক্ট কমবে।',
      actionTab: 'workspace'
    });
  }

  if (velocity.length >= 2) {
    const latest = velocity[velocity.length - 1];
    const ratio = latest.plannedPoints > 0 ? Math.round((latest.completedPoints / latest.plannedPoints) * 100) : 0;
    insights.push({
      id: 'ins_velocity',
      severity: ratio >= 70 ? 'good' : 'warning',
      titleEn: `Latest sprint completion stands at ${ratio}% (${latest.completedPoints}/${latest.plannedPoints} pts)`,
      titleBn: `সর্বশেষ স্প্রিন্ট সম্পন্ন হয়েছে ${ratio}% (${latest.completedPoints}/${latest.plannedPoints} পয়েন্ট)`,
      detailEn: ratio >= 70
        ? 'Delivery pace is healthy across tracked engineering sprints.'
        : 'Consider deferring low-priority backlog items to protect the release date.',
      detailBn: ratio >= 70
        ? 'চলমান স্প্রিন্টের অগ্রগতি সন্তোষজনক রয়েছে।'
        : 'রিলিজ তারিখ ঠিক রাখতে কম গুরুত্বপূর্ণ কাজগুলো পরের স্প্রিন্টে সরান।',
      actionTab: 'insights'
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'ins_healthy',
      severity: 'good',
      titleEn: 'Engineering pipeline is clear and healthy',
      titleBn: 'ইঞ্জিনিয়ারিং পাইপলাইন সম্পূর্ণ সুস্থ ও স্বাভাবিক রয়েছে',
      detailEn: `Tracking ${counts.totalProjects || 0} project(s), ${counts.totalItems || 0} roadmap item(s), and ${recentCommits.length} synced commit(s).`,
      detailBn: `${counts.totalProjects || 0}টি প্রজেক্ট, ${counts.totalItems || 0}টি রোডম্যাপ আইটেম ও ${recentCommits.length}টি কমিট পর্যবেক্ষণ হচ্ছে।`,
      actionTab: 'overview'
    });
  }

  return insights;
}

/**
 * Generates real ADMxTV ecosystem starter roadmap data when explicitly initialized by Admin.
 */
export function buildInitialRoadmapSeed(actorLabel = '@ABsUP') {
  const today = new Date();
  const addDays = (d) => new Date(today.getTime() + d * 86400000).toISOString().slice(0, 10);

  const projects = [
    {
      id: 'prj_web',
      name: 'ADMxTV Web & PWA',
      nameBn: 'ADMxTV ওয়েব ও PWA',
      description: 'Live TV player, XMLTV EPG, Home Dashboard, and /WEB/account identity center.',
      platform: 'Web',
      status: 'active',
      color: 'green',
      ownerLabel: actorLabel,
      repoUrl: 'https://github.com/ADMsHUB/IPTV',
      targetVersion: 'v1.2.0',
      order: 1
    },
    {
      id: 'prj_android',
      name: 'ADMxTV Android & TV',
      nameBn: 'ADMxTV অ্যান্ড্রয়েড ও টিভি',
      description: 'Native Kotlin/Compose mobile app, WebSuiteView bridge, and Android TV Leanback UI.',
      platform: 'Android',
      status: 'active',
      color: 'cyan',
      ownerLabel: actorLabel,
      repoUrl: 'https://github.com/ADMsHUB/IPTV',
      targetVersion: 'v1.2.2',
      order: 2
    },
    {
      id: 'prj_ipxtv',
      name: 'IPxTV Serverless API',
      nameBn: 'IPxTV সার্ভারলেস API',
      description: 'Cloudflare Workers API, Watch Streak, Account Migration Engine, Telegram Bot & Vault.',
      platform: 'Worker',
      status: 'active',
      color: 'purple',
      ownerLabel: actorLabel,
      repoUrl: 'https://github.com/ADMsHUB/IPTV',
      targetVersion: 'v2.0.0',
      order: 3
    },
    {
      id: 'prj_tg',
      name: 'Telegram Mini App',
      nameBn: 'টেলিগ্রাম মিনি অ্যাপ',
      description: 'In-app TG player, hash deep-linking, Watch Streak sync, and /TG/account integration.',
      platform: 'TG',
      status: 'active',
      color: 'amber',
      ownerLabel: actorLabel,
      repoUrl: 'https://github.com/ADMsHUB/IPTV',
      targetVersion: 'v1.2.0',
      order: 4
    }
  ];

  const sprints = [
    {
      id: 'spr_11',
      name: 'Sprint #11 — Unified Identity',
      goal: 'Ship v2.0 UID, 8-char username, conflict merge, and /WEB/account + /TG/account routes.',
      status: 'completed',
      startDate: addDays(-21),
      endDate: addDays(-7),
      plannedPoints: 34,
      completedPoints: 34
    },
    {
      id: 'spr_12',
      name: 'Sprint #12 — Control Center & TV',
      goal: 'Launch IPSTV RoadMap Control Center, live push sync, and Leanback TV polish.',
      status: 'active',
      startDate: addDays(-6),
      endDate: addDays(8),
      plannedPoints: 40,
      completedPoints: 26
    }
  ];

  const releases = [
    {
      id: 'rel_v1_1',
      version: 'v1.1.0',
      title: 'Unified Account & Push RoadMap',
      targetDate: addDays(-5),
      status: 'released',
      deployStatus: 'live',
      pipelineStage: 5,
      rollbackReady: true,
      changelog: 'Unified permanent UID across Email/Google/Telegram, 72h username rule, /WEB/account & /TG/account routes, automated RoadMap push sync.',
      checklist: [
        { id: 'c1', label: 'Unit tests passed (69/69)', done: true },
        { id: 'c2', label: 'Firestore rules deployed', done: true },
        { id: 'c3', label: 'Android asset parity checked', done: true }
      ],
      rollbackChecklist: [
        { id: 'r1', label: 'Previous worker version tagged', done: true },
        { id: 'r2', label: 'Encrypted Vault snapshot verified', done: true }
      ]
    },
    {
      id: 'rel_v1_2',
      version: 'v1.2.0',
      title: 'IPSTV RoadMap Center & Cross-Device Sync',
      targetDate: addDays(7),
      status: 'in_review',
      deployStatus: 'testing',
      pipelineStage: 3,
      rollbackReady: true,
      changelog: 'Internal RoadMap Control Center (Timeline/Kanban/Gantt/Dependency Graph), developer RBAC role, hybrid AI Insights, and Telegram Vault backups.',
      checklist: [
        { id: 'c1', label: 'RBAC capability matrix verified', done: true },
        { id: 'c2', label: 'Bilingual BN/EN toggle checked', done: true },
        { id: 'c3', label: 'Admin final approval sign-off', done: false }
      ],
      rollbackChecklist: [
        { id: 'r1', label: 'Take encrypted Telegram Vault snapshot', done: true },
        { id: 'r2', label: 'Confirm revert commit SHA', done: false }
      ]
    },
    {
      id: 'rel_v2_0',
      version: 'v2.0.0',
      title: 'Smart TV Leanback & Multi-View Wall',
      targetDate: addDays(25),
      status: 'draft',
      deployStatus: 'idle',
      pipelineStage: 1,
      rollbackReady: false,
      changelog: 'Dedicated Android TV Leanback UI, AI schedule discovery, wireless Chromecast/AirPlay handoff, and 4-channel Multi-View wall.',
      checklist: [
        { id: 'c1', label: 'Leanback navigation QA', done: false },
        { id: 'c2', label: 'Multi-View performance benchmark', done: false }
      ],
      rollbackChecklist: [
        { id: 'r1', label: 'Document rollback playbook', done: false }
      ]
    }
  ];

  const items = [
    {
      id: 'mod_identity',
      projectId: 'prj_ipxtv',
      parentId: '',
      level: 'module',
      title: 'Unified Identity & Migration v2.0',
      status: 'done',
      priority: 'critical',
      risk: 'low',
      progress: 100,
      points: 13,
      sprintId: 'spr_11',
      releaseId: 'rel_v1_1',
      ownerLabel: actorLabel,
      startDate: addDays(-18),
      dueDate: addDays(-6),
      dependencies: [],
      reviewStatus: 'merged',
      internalNotes: 'Verified provider conflict merge popup and 99d:9h:9m:9s cooldown.'
    },
    {
      id: 'mod_roadmap_center',
      projectId: 'prj_ipxtv',
      parentId: '',
      level: 'module',
      title: 'IPSTV RoadMap Control Center',
      status: 'in_progress',
      priority: 'high',
      risk: 'low',
      progress: 75,
      points: 13,
      sprintId: 'spr_12',
      releaseId: 'rel_v1_2',
      ownerLabel: actorLabel,
      startDate: addDays(-5),
      dueDate: addDays(4),
      dependencies: ['mod_identity'],
      reviewStatus: 'pending',
      internalNotes: 'Includes Gantt, Kanban DnD, SVG Dependency Graph, and hybrid AI insights.'
    },
    {
      id: 'tsk_vault_snap',
      projectId: 'prj_ipxtv',
      parentId: 'mod_roadmap_center',
      level: 'task',
      title: 'Encrypted Telegram Vault snapshot backup',
      status: 'in_progress',
      priority: 'high',
      risk: 'medium',
      progress: 65,
      points: 5,
      sprintId: 'spr_12',
      releaseId: 'rel_v1_2',
      ownerLabel: actorLabel,
      startDate: addDays(-2),
      dueDate: addDays(2),
      dependencies: ['mod_identity'],
      reviewStatus: 'pending'
    },
    {
      id: 'tsk_push_sync',
      projectId: 'prj_web',
      parentId: '',
      level: 'feature',
      title: 'Automated GitHub Push RoadMap Sync',
      status: 'done',
      priority: 'high',
      risk: 'low',
      progress: 100,
      points: 8,
      sprintId: 'spr_12',
      releaseId: 'rel_v1_1',
      ownerLabel: actorLabel,
      startDate: addDays(-4),
      dueDate: addDays(-1),
      dependencies: [],
      reviewStatus: 'merged'
    },
    {
      id: 'mod_leanback',
      projectId: 'prj_android',
      parentId: '',
      level: 'module',
      title: 'Android TV Leanback & D-Pad Polish',
      status: 'in_progress',
      priority: 'high',
      risk: 'medium',
      progress: 55,
      points: 10,
      sprintId: 'spr_12',
      releaseId: 'rel_v2_0',
      ownerLabel: actorLabel,
      startDate: addDays(-3),
      dueDate: addDays(14),
      dependencies: ['tsk_push_sync'],
      reviewStatus: 'pending'
    },
    {
      id: 'feat_tg_deep',
      projectId: 'prj_tg',
      parentId: '',
      level: 'feature',
      title: 'TG Mini App Deep-Linking & /TG/account',
      status: 'done',
      priority: 'medium',
      risk: 'low',
      progress: 100,
      points: 8,
      sprintId: 'spr_11',
      releaseId: 'rel_v1_1',
      ownerLabel: actorLabel,
      startDate: addDays(-14),
      dueDate: addDays(-5),
      dependencies: ['mod_identity'],
      reviewStatus: 'merged'
    },
    {
      id: 'feat_multiview',
      projectId: 'prj_web',
      parentId: '',
      level: 'feature',
      title: 'Smart 4-Channel Multi-View Wall',
      status: 'planned',
      priority: 'medium',
      risk: 'medium',
      progress: 20,
      points: 12,
      sprintId: '',
      releaseId: 'rel_v2_0',
      ownerLabel: actorLabel,
      startDate: addDays(10),
      dueDate: addDays(24),
      dependencies: ['mod_leanback'],
      reviewStatus: 'none'
    }
  ];

  const issues = [
    {
      id: 'iss_epg_tz',
      title: 'Verify XMLTV timezone offset across DST regions',
      description: 'Double-check pre-show reminder offset when user timezone differs from feed UTC offset.',
      severity: 'medium',
      status: 'investigating',
      projectId: 'prj_web',
      assigneeLabel: actorLabel
    }
  ];

  const announcements = [
    {
      id: 'ann_launch',
      title: 'RoadMap Control Center Live on IPSTV',
      message: 'All engineering sprints, release checklists, and GitHub push links are now tracked centrally with bilingual BN/EN support.',
      severity: 'release',
      pinned: true
    }
  ];

  return { projects, sprints, releases, items, issues, announcements };
}
