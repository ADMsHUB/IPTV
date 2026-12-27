import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasCapability,
  listCapabilities,
  isSafeGitHubUrl,
  validateItemInput,
  validateProjectInput,
  detectDependencyCycle,
  computeHierarchyRollup,
  computeProjectHealth,
  computeSprintVelocity,
  buildRuleBasedInsights,
  buildInitialRoadmapSeed
} from './src/roadmapLogic.js';
import { handleRoadmapRoute } from './src/roadmapRoutes.js';
import { hasRequiredRole, normalizeRole } from './src/adminRoutes.js';

function createMemoryFirestore(initial = {}) {
  const store = new Map(Object.entries(initial).map(([k, v]) => [k, structuredClone(v)]));
  return {
    configured: true,
    store,
    async getDocument(path) {
      if (!store.has(path)) return { exists: false, data: () => null };
      return { exists: true, data: () => structuredClone(store.get(path)) };
    },
    async setDocument(path, data, opts = {}) {
      const prev = opts.merge && store.has(path) ? store.get(path) : {};
      store.set(path, { ...prev, ...structuredClone(data) });
    },
    async updateDocument(path, data) {
      const prev = store.get(path) || {};
      store.set(path, { ...prev, ...structuredClone(data) });
    },
    async deleteDocument(path) {
      store.delete(path);
    },
    async runQuery({ structuredQuery = {} }) {
      const colId = structuredQuery.from?.[0]?.collectionId;
      if (!colId) return [];
      const prefix = `${colId}/`;
      const out = [];
      for (const [k, v] of store.entries()) {
        if (!k.startsWith(prefix)) continue;
        const rest = k.slice(prefix.length);
        if (rest.includes('/')) continue;
        out.push({ id: rest, data: () => structuredClone(v) });
      }
      return out;
    }
  };
}

function makeJsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers }
  });
}

test('developer RBAC role gets roadmap write/issues/submit without gaining admin/moderator privileges', () => {
  assert.equal(normalizeRole('developer'), 'developer');
  assert.equal(hasRequiredRole('developer', 'analyst'), true);
  assert.equal(hasRequiredRole('developer', 'moderator'), false);
  assert.equal(hasRequiredRole('developer', 'admin'), false);
  assert.equal(hasRequiredRole('developer', 'owner'), false);

  assert.equal(hasCapability('developer', 'roadmap:write'), true);
  assert.equal(hasCapability('developer', 'roadmap:issues'), true);
  assert.equal(hasCapability('developer', 'roadmap:submit_release'), true);
  assert.equal(hasCapability('developer', 'roadmap:approve'), false);
  assert.equal(hasCapability('developer', 'roadmap:delete'), false);
  assert.equal(hasCapability('developer', 'roadmap:vault'), false);
  assert.equal(hasCapability('developer', 'admin:roles'), false);

  assert.equal(hasCapability('admin', 'roadmap:approve'), true);
  assert.equal(hasCapability('admin', 'roadmap:vault'), true);
  assert.equal(hasCapability('owner', 'admin:roles'), true);
  assert.ok(listCapabilities('analyst').includes('roadmap:read'));
  assert.equal(hasCapability('analyst', 'roadmap:write'), false);
});

test('isSafeGitHubUrl allows only https://github.com/ links and blocks XSS/other hosts', () => {
  assert.equal(isSafeGitHubUrl('https://github.com/ADMsHUB/IPTV/commit/30898fd'), true);
  assert.equal(isSafeGitHubUrl(''), true);
  assert.equal(isSafeGitHubUrl('javascript:alert(1)'), false);
  assert.equal(isSafeGitHubUrl('http://github.com/ADMsHUB/IPTV'), false);
  assert.equal(isSafeGitHubUrl('https://evil.example/github.com/repo'), false);
  assert.equal(validateProjectInput({ name: 'X', repoUrl: 'javascript:alert(1)' }).ok, false);
  assert.equal(validateItemInput({ projectId: 'p1', title: 'T', githubPrUrl: 'data:text/html,x' }).ok, false);
});

test('detectDependencyCycle catches direct self-loops and transitive A->B->C->A cycles', () => {
  const items = [
    { id: 'a', dependencies: ['b'] },
    { id: 'b', dependencies: ['c'] },
    { id: 'c', dependencies: [] }
  ];
  assert.equal(detectDependencyCycle(items, 'c', ['c']), true);
  assert.equal(detectDependencyCycle(items, 'c', ['a']), true);
  assert.equal(detectDependencyCycle(items, 'd', ['a']), false);
});

test('computeHierarchyRollup, computeProjectHealth, computeSprintVelocity, and buildRuleBasedInsights work end-to-end', () => {
  const nowMs = Date.parse('2026-12-27T00:00:00Z');
  const seed = buildInitialRoadmapSeed('@ABsUP');
  const rollup = computeHierarchyRollup(seed.projects, seed.items, nowMs);
  assert.equal(rollup.counts.totalProjects, 4);
  assert.ok(rollup.overallProgress >= 0 && rollup.overallProgress <= 100);

  const health = computeProjectHealth({
    counts: { ...rollup.counts, overdueCount: 1, blockerCount: 1 },
    issues: [{ severity: 'critical', status: 'open' }],
    releases: seed.releases,
    externalStatus: { uptimePercent: 99 }
  });
  assert.ok(health.score >= 0 && health.score <= 100);
  assert.equal(health.openCritical, 1);

  const velocity = computeSprintVelocity(seed.sprints, seed.items);
  assert.equal(velocity.length, 2);

  const insights = buildRuleBasedInsights({ rollup, health, issues: seed.issues, releases: seed.releases, items: seed.items, velocity });
  assert.ok(insights.length >= 2);
  assert.ok(insights.every((i) => i.titleEn && i.titleBn));
});

test('handleRoadmapRoute enforces RBAC, blocks cyclic deps, handles approvals, vault snapshot, and zero-key Gemini fallback', async () => {
  const fs = createMemoryFirestore();
  const audits = [];
  const writeAuditLog = async (_fs, entry) => { audits.push(entry); };
  const fetchExternalFn = async () => ({
    roadmap: { branch: 'AB', recentUpdates: [{ shortSha: '30898fd', message: 'feat: test', url: 'https://github.com/ADMsHUB/IPTV/commit/30898fd' }] },
    status: { overallStatus: 'operational', uptimePercent: 99.5, latestTag: 'v1.1.06.5' },
    streams: { total: 420, live: 251 }
  });

  const call = (route, method, body, role, env = {}) => handleRoadmapRoute({
    route,
    request: new Request(`https://ipxtv.xup.workers.dev${route}`, { method }),
    body,
    decoded: { uid: `u_${role}`, email: `${role}@admxtv.test` },
    uid: `u_${role}`,
    env,
    fs,
    corsHeaders: {},
    jsonResponse: makeJsonResponse,
    adminInfo: { role, label: role },
    writeAuditLog,
    fetchExternalFn
  });

  // Bootstrap denied for developer, allowed for admin
  assert.equal((await call('/admin/roadmap/bootstrap', 'POST', {}, 'developer')).status, 403);
  const bootRes = await call('/admin/roadmap/bootstrap', 'POST', {}, 'admin');
  assert.equal(bootRes.status, 200);

  // Dashboard loads cleanly for analyst (read-only)
  const dashRes = await call('/admin/roadmap/dashboard', 'GET', {}, 'analyst');
  assert.equal(dashRes.status, 200);
  const dash = await dashRes.json();
  assert.equal(dash.projects.length, 4);
  assert.equal(dash.external.roadmap.recentUpdates.length, 1);

  // Developer can create items & submit release, CANNOT approve release or run vault backup
  const devItem = await call('/admin/roadmap/items/upsert', 'POST', {
    id: 'itm_dev_a',
    projectId: 'prj_web',
    level: 'task',
    title: 'Dev task A',
    status: 'in_progress',
    dependencies: ['itm_dev_b']
  }, 'developer');
  assert.equal(devItem.status, 200);

  // Cyclic dependency A -> B -> A must be rejected with 400
  const cyclic = await call('/admin/roadmap/items/upsert', 'POST', {
    id: 'itm_dev_b',
    projectId: 'prj_web',
    level: 'task',
    title: 'Dev task B',
    status: 'planned',
    dependencies: ['itm_dev_a']
  }, 'developer');
  assert.equal(cyclic.status, 400);

  // Move task (DnD)
  const moved = await call('/admin/roadmap/items/move', 'POST', { id: 'itm_dev_a', status: 'done' }, 'developer');
  assert.equal(moved.status, 200);
  assert.equal((await moved.json()).item.status, 'done');

  // Developer submit allowed, approve forbidden
  assert.equal((await call('/admin/roadmap/releases/approval', 'POST', { id: 'rel_v2_0', action: 'submit' }, 'developer')).status, 200);
  assert.equal((await call('/admin/roadmap/releases/approval', 'POST', { id: 'rel_v2_0', action: 'approve' }, 'developer')).status, 403);
  assert.equal((await call('/admin/roadmap/releases/approval', 'POST', { id: 'rel_v2_0', action: 'approve', note: 'LGTM' }, 'admin')).status, 200);

  // Zero-key Gemini fallback works cleanly
  const aiRes = await call('/admin/roadmap/ai-insights', 'POST', { lang: 'bn', useGemini: true }, 'developer', {});
  assert.equal(aiRes.status, 200);
  const aiData = await aiRes.json();
  assert.equal(aiData.gemini.usedGemini, false);
  assert.equal(aiData.gemini.reason, 'unconfigured');
  assert.ok(aiData.insights.length >= 1);

  // Vault backup forbidden for developer, allowed for admin (and never leaks secrets)
  assert.equal((await call('/admin/roadmap/vault-backup', 'POST', {}, 'developer')).status, 403);
  const bkRes = await call('/admin/roadmap/vault-backup', 'POST', {}, 'admin', { GEMINI_API_KEY: 'SUPER_SECRET_KEY' });
  assert.equal(bkRes.status, 200);
  const bkText = await bkRes.text();
  assert.equal(bkText.includes('SUPER_SECRET_KEY'), false);
  assert.ok(JSON.parse(bkText).snapshot.sha256.length === 64);
  assert.ok(audits.length >= 5);
});

test('Engineering Standards CheckList has exact 68 practices + 12 DoD items and computes compliance excluding N/A', async () => {
  const {
    ENGINEERING_STANDARDS_CATALOG,
    mergeChecklistWithDocs,
    computeChecklistRollup,
    validateChecklistUpdateInput
  } = await import('./src/roadmapChecklistCatalog.js');

  assert.equal(ENGINEERING_STANDARDS_CATALOG.length, 80);
  const practices = ENGINEERING_STANDARDS_CATALOG.filter((x) => x.kind === 'practice');
  const dods = ENGINEERING_STANDARDS_CATALOG.filter((x) => x.kind === 'dod');
  assert.equal(practices.length, 68);
  assert.equal(dods.length, 12);
  assert.equal(new Set(ENGINEERING_STANDARDS_CATALOG.map((x) => x.id)).size, 80);

  const merged = mergeChecklistWithDocs([]);
  const summary = computeChecklistRollup(merged, [{ id: 'prj_web', name: 'ADMxTV Web' }], '');
  assert.equal(summary.global.total, 80);
  assert.equal(summary.global.verified + summary.global.readyForReview + summary.global.inProgress + summary.global.notStarted + summary.global.notApplicable, 80);
  assert.ok(summary.global.notApplicable >= 5, 'Platform-managed items should start as not_applicable');
  assert.equal(
    summary.globalScore,
    Math.round((summary.global.verified / summary.global.applicable) * 100)
  );

  assert.equal(validateChecklistUpdateInput({ id: 'std_03', status: 'ready_for_review', evidenceUrl: 'https://evil.example/x' }).ok, false);
  assert.equal(validateChecklistUpdateInput({ id: 'std_03', status: 'ready_for_review', evidenceUrl: 'https://github.com/ADMsHUB/IPTV/pull/42' }).ok, true);
  assert.equal(validateChecklistUpdateInput({ id: 'std_999', status: 'in_progress' }).ok, false);
});

test('CheckList routes enforce developer update vs admin/owner verify RBAC, idempotent bootstrap, and project overrides', async () => {
  const fs = createMemoryFirestore();
  const audits = [];
  const writeAuditLog = async (_fs, entry) => { audits.push(entry); };
  const call = (route, method, body, role, env = {}, query = '') => handleRoadmapRoute({
    route,
    request: new Request(`https://ipxtv.xup.workers.dev${route}${query}`, { method }),
    body,
    decoded: { uid: `u_${role}`, email: `${role}@admxtv.test` },
    uid: `u_${role}`,
    env,
    fs,
    corsHeaders: {},
    jsonResponse: makeJsonResponse,
    adminInfo: { role, label: role },
    writeAuditLog,
    fetchExternalFn: async () => ({ roadmap: { recentUpdates: [] }, status: null, streams: null })
  });

  // Bootstrap denied for developer, allowed for admin
  assert.equal((await call('/admin/roadmap/checklist/bootstrap', 'POST', {}, 'developer')).status, 403);
  const b1 = await (await call('/admin/roadmap/checklist/bootstrap', 'POST', {}, 'admin')).json();
  assert.equal(b1.created, 80);
  assert.equal(b1.preserved, 0);

  // Developer can move std_03 to ready_for_review with safe GitHub URL
  const devUp = await call('/admin/roadmap/checklist/update', 'POST', {
    id: 'std_03',
    status: 'ready_for_review',
    evidenceUrl: 'https://github.com/ADMsHUB/IPTV/commit/abc1234',
    notes: 'Added 300ms debounce'
  }, 'developer');
  assert.equal(devUp.status, 200);

  // Developer CANNOT self-verify via update OR via verify endpoint
  assert.equal((await call('/admin/roadmap/checklist/update', 'POST', { id: 'std_03', status: 'verified' }, 'developer')).status, 403);
  assert.equal((await call('/admin/roadmap/checklist/verify', 'POST', { id: 'std_03', action: 'verify' }, 'developer')).status, 403);

  // Developer blocked on unsafe evidence URL
  assert.equal((await call('/admin/roadmap/checklist/update', 'POST', { id: 'std_03', status: 'in_progress', evidenceUrl: 'javascript:alert(1)' }, 'developer')).status, 400);

  // Admin can verify globally and reject back to in_progress
  const verRes = await call('/admin/roadmap/checklist/verify', 'POST', { id: 'std_03', action: 'verify', reviewNote: 'Checked PR' }, 'admin');
  assert.equal(verRes.status, 200);
  assert.equal((await verRes.json()).status, 'verified');

  // Re-running bootstrap must preserve verified records (idempotent)
  const b2 = await (await call('/admin/roadmap/checklist/bootstrap', 'POST', {}, 'admin')).json();
  assert.equal(b2.created, 0);
  assert.equal(b2.preserved, 80);

  // Per-project override updates only that project's effective status
  assert.equal((await call('/admin/roadmap/checklist/update', 'POST', {
    id: 'std_03',
    projectId: 'prj_web',
    status: 'in_progress',
    notes: 'Pending WEB audit'
  }, 'developer')).status, 200);

  const listGlobal = await (await call('/admin/roadmap/checklist', 'GET', {}, 'analyst')).json();
  const listWeb = await (await call('/admin/roadmap/checklist', 'GET', {}, 'analyst', {}, '?projectId=prj_web')).json();
  assert.equal(listGlobal.items.find((x) => x.id === 'std_03').status, 'verified');
  assert.equal(listWeb.items.find((x) => x.id === 'std_03').projectStatuses.prj_web.status, 'in_progress');
  assert.equal(listGlobal.summary.globalScore, listGlobal.summary.active.score);
  assert.ok(listWeb.summary.active.verified <= listGlobal.summary.active.verified);

  // Reject returns item to in_progress
  const rej = await call('/admin/roadmap/checklist/verify', 'POST', { id: 'std_03', action: 'reject', reviewNote: 'Need test coverage' }, 'owner');
  assert.equal(rej.status, 200);
  assert.equal((await rej.json()).status, 'in_progress');

  // P0 alert route works gracefully without Telegram bot configured
  const alertRes = await call('/admin/roadmap/checklist/alert', 'POST', {}, 'developer', {});
  assert.equal(alertRes.status, 200);
  const alertData = await alertRes.json();
  assert.equal(alertData.telegramSent, false);
  assert.ok(typeof alertData.p0OpenCount === 'number');
  assert.ok(audits.length >= 5);
});

