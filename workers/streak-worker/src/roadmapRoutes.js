/**
 * Authenticated RBAC API routes for ADMxTV Internal RoadMap & Engineering Control Center.
 * Mounted at /admin/roadmap/* inside ipxtv Worker.
 */
import {
  listCapabilities,
  hasCapability,
  isValidId,
  cleanText,
  validateProjectInput,
  validateItemInput,
  validateSprintInput,
  validateReleaseInput,
  validateIssueInput,
  validateAnnouncementInput,
  detectDependencyCycle,
  computeHierarchyRollup,
  computeProjectHealth,
  computeSprintVelocity,
  buildRuleBasedInsights,
  buildInitialRoadmapSeed
} from './roadmapLogic.js';
import {
  CHECKLIST_CATEGORIES,
  CHECKLIST_PHASES,
  computeChecklistRollup,
  mergeChecklistWithDocs
} from './roadmapChecklistCatalog.js';
import { handleChecklistRoute } from './roadmapChecklistRoutes.js';
import { dispatchTelegramEvent } from './vaultRoutes.js';
import { sha256Hex } from './vaultCrypto.js';
import { readHybridCache, writeHybridCache } from './hybridCache.js';

const PUBLIC_DATA_BASE = 'https://axtv.xup.workers.dev/data';
let externalCache = { atMs: 0, data: null };

function safeSettled(p, fallback) {
  return Promise.resolve(p).catch(() => fallback);
}

function docList(rows) {
  return (Array.isArray(rows) ? rows : []).map((r) => ({
    id: r.id,
    ...(typeof r.data === 'function' ? (r.data() || {}) : {})
  }));
}

async function fetchJsonWithTimeout(url, timeoutMs = 4000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'IPSTV-RoadMap-Sync/1.0' },
      signal: ctrl.signal
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadExternalTelemetry(force = false, env = {}, ctx = null) {
  const now = Date.now();
  if (!force && externalCache.data && now - externalCache.atMs < 60 * 1000) {
    return externalCache.data;
  }
  if (!force) {
    const cached = await readHybridCache('roadmap-external', { ttlSeconds: 60, env }).catch(() => ({ hit: false }));
    if (cached.hit && cached.value) {
      externalCache = { atMs: now, data: cached.value };
      return cached.value;
    }
  }
  const [roadmapFeed, statusFeed, streamFeed] = await Promise.all([
    fetchJsonWithTimeout(`${PUBLIC_DATA_BASE}/roadmap.json`),
    fetchJsonWithTimeout(`${PUBLIC_DATA_BASE}/status.json`),
    fetchJsonWithTimeout(`${PUBLIC_DATA_BASE}/stream-status.json`)
  ]);
  const data = {
    fetchedAt: new Date(now).toISOString(),
    roadmap: roadmapFeed && Array.isArray(roadmapFeed.recentUpdates) ? {
      branch: roadmapFeed.branch || 'AB',
      latestVersion: roadmapFeed.latestVersion || '',
      generatedAt: roadmapFeed.generatedAt || '',
      recentUpdates: roadmapFeed.recentUpdates.slice(0, 25),
      latestCommit: roadmapFeed.latestCommit || null
    } : { branch: 'AB', latestVersion: '', generatedAt: '', recentUpdates: [], latestCommit: null },
    status: statusFeed ? {
      overallStatus: statusFeed.overallStatus || 'operational',
      uptimePercent: typeof statusFeed.uptimePercent === 'number' ? statusFeed.uptimePercent : null,
      latestTag: statusFeed.github?.latestTag || '',
      totalReleaseDownloads: statusFeed.github?.totalReleaseDownloads || 0,
      generatedAt: statusFeed.generatedAt || ''
    } : null,
    streams: streamFeed && streamFeed.summary ? streamFeed.summary : null
  };
  externalCache = { atMs: now, data };
  await writeHybridCache('roadmap-external', data, { ttlSeconds: 60, env, ctx }).catch(() => {});
  return data;
}

async function generateOptionalGeminiBrief(env, summaryPayload, lang = 'en') {
  const apiKey = String((env && env.GEMINI_API_KEY) || '').trim();
  if (!apiKey) return { usedGemini: false, reason: 'unconfigured', brief: '' };

  const model = String((env && env.GEMINI_MODEL) || 'gemini-2.5-flash').trim();
  const safePrompt = [
    lang === 'bn'
      ? 'তুমি ADMxTV-এর একজন সিনিয়র ইঞ্জিনিয়ারিং ম্যানেজার। নিচের সারাংশ থেকে বাংলায় ৩–৪টি সংক্ষিপ্ত ও কার্যকরী পরামর্শ দাও (কোনো কোড বা মার্কডাউন হেডার ছাড়া)।'
      : 'You are a senior engineering manager for ADMxTV. Give a concise 3-4 bullet executive risk and priority brief in plain English based strictly on the aggregate metrics below.',
    JSON.stringify(summaryPayload)
  ].join('\n\n');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: safePrompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 400 }
        }),
        signal: ctrl.signal
      }
    );
    if (!res.ok) return { usedGemini: false, reason: `http_${res.status}`, brief: '' };
    const data = await res.json();
    const text = String(
      data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('') || ''
    ).trim().slice(0, 1800);
    if (!text) return { usedGemini: false, reason: 'empty', brief: '' };
    return { usedGemini: true, reason: 'ok', brief: text };
  } catch (_) {
    return { usedGemini: false, reason: 'timeout_or_network', brief: '' };
  } finally {
    clearTimeout(timer);
  }
}

export async function handleRoadmapRoute({
  route,
  request,
  body,
  decoded,
  uid,
  env,
  fs,
  corsHeaders,
  jsonResponse,
  adminInfo,
  writeAuditLog,
  fetchExternalFn = null
}) {
  const role = adminInfo?.role || 'analyst';
  const actorEmail = decoded?.email || uid;
  const requireCap = (cap) => {
    if (!hasCapability(role, cap)) {
      return jsonResponse(
        { ok: false, error: `Permission "${cap}" is required (current role: "${role}").` },
        403,
        corsHeaders
      );
    }
    return null;
  };

  const hasCap = (cap) => hasCapability(role, cap);

  if (route.startsWith('/admin/roadmap/checklist')) {
    return handleChecklistRoute({
      route,
      request,
      body,
      uid,
      actorEmail,
      role,
      requireCap,
      hasCap,
      env,
      fs,
      corsHeaders,
      jsonResponse,
      writeAuditLog
    });
  }

  async function loadAllCollections() {
    const [pRows, iRows, sRows, rRows, issRows, annRows, appRows, snapRows, adminRows, auditRows, clRows] = await Promise.all([
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapProjects' }], limit: 100 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapItems' }], limit: 400 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapSprints' }], limit: 100 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapReleases' }], limit: 100 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapIssues' }], limit: 200 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapAnnouncements' }], limit: 60 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapApprovals' }], limit: 100 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapVaultSnapshots' }], limit: 40 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'admins' }], limit: 50 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'auditLogs' }], orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }], limit: 40 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapChecklistItems' }], limit: 150 } }), [])
    ]);
    return {
      projects: docList(pRows),
      items: docList(iRows),
      sprints: docList(sRows),
      releases: docList(rRows),
      issues: docList(issRows),
      announcements: docList(annRows),
      approvals: docList(appRows),
      snapshots: docList(snapRows),
      checklistDocs: docList(clRows),
      team: docList(adminRows).map((a) => ({
        uid: a.id,
        label: a.label || a.email || a.id,
        role: a.role || 'analyst',
        email: a.email || ''
      })),
      auditLogs: docList(auditRows)
    };
  }

  // ── GET /admin/roadmap/dashboard ──
  if (request.method === 'GET' && route === '/admin/roadmap/dashboard') {
    const denied = requireCap('roadmap:read');
    if (denied) return denied;
    const url = new URL(request.url);
    const forceExt = url.searchParams.get('refresh') === '1';
    const [store, external] = await Promise.all([
      loadAllCollections(),
      fetchExternalFn ? safeSettled(fetchExternalFn(), { roadmap: { recentUpdates: [] }, status: null, streams: null }) : loadExternalTelemetry(forceExt, env)
    ]);

    const rollup = computeHierarchyRollup(store.projects, store.items);
    const health = computeProjectHealth({
      counts: rollup.counts,
      issues: store.issues,
      releases: store.releases,
      externalStatus: external.status
    });
    const velocity = computeSprintVelocity(store.sprints, store.items);
    const insights = buildRuleBasedInsights({
      rollup,
      health,
      issues: store.issues,
      releases: store.releases,
      items: store.items,
      velocity,
      recentCommits: external.roadmap?.recentUpdates || []
    });

    const activeSprint = store.sprints.find((s) => s.status === 'active') || store.sprints[0] || null;
    const upcomingRelease = store.releases
      .filter((r) => r.status !== 'released')
      .sort((a, b) => String(a.targetDate || '9999').localeCompare(String(b.targetDate || '9999')))[0] || null;

    return jsonResponse({
      ok: true,
      caller: { uid, email: actorEmail, role, capabilities: listCapabilities(role) },
      geminiConfigured: Boolean(env && String(env.GEMINI_API_KEY || '').trim()),
      telegramConfigured: Boolean(env && String(env.TELEGRAM_BOT_TOKEN || '').trim()),
      external,
      summary: {
        ...rollup.counts,
        overallProgress: rollup.overallProgress,
        criticalIssues: health.openCritical,
        highIssues: health.openHigh,
        activeSprint,
        upcomingRelease,
        pendingApprovals: store.releases.filter((r) => r.status === 'in_review').length
      },
      health,
      velocity,
      deadlineAlerts: rollup.deadlineAlerts,
      insights,
      itemProgressMap: rollup.itemProgressMap,
      projects: rollup.projects,
      items: store.items,
      sprints: store.sprints,
      releases: store.releases,
      issues: store.issues,
      announcements: store.announcements.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)),
      approvals: store.approvals,
      snapshots: store.snapshots,
      team: store.team,
      auditLogs: store.auditLogs,
      checklist: {
        persistedCount: store.checklistDocs.length,
        categories: CHECKLIST_CATEGORIES,
        phases: CHECKLIST_PHASES,
        items: mergeChecklistWithDocs(store.checklistDocs),
        summary: computeChecklistRollup(mergeChecklistWithDocs(store.checklistDocs), store.projects, '')
      }
    }, 200, corsHeaders);
  }

  // ── GET /admin/roadmap/items (Paginated item query for large RoadMap workspaces) ──
  if (request.method === 'GET' && route === '/admin/roadmap/items') {
    const denied = requireCap('roadmap:read');
    if (denied) return denied;
    const url = new URL(request.url);
    const limit = Math.max(1, Math.min(100, Math.floor(Number(url.searchParams.get('limit') || 50))));
    const cursor = Math.max(0, Math.floor(Number(url.searchParams.get('cursor') || 0)));
    const projectIdFilter = cleanText(url.searchParams.get('projectId') || '', 96);
    const statusFilter = cleanText(url.searchParams.get('status') || '', 32).toLowerCase();
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();

    const rows = docList(
      await safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapItems' }], limit: 400 } }), [])
    );
    const filtered = rows
      .filter((it) => {
        if (projectIdFilter && it.projectId !== projectIdFilter) return false;
        if (statusFilter && String(it.status || '').toLowerCase() !== statusFilter) return false;
        if (q) {
          const hay = `${it.id} ${it.title || ''} ${it.owner || ''} ${it.projectId || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    const items = filtered.slice(cursor, cursor + limit);
    const hasMore = cursor + items.length < filtered.length;
    return jsonResponse(
      {
        ok: true,
        items,
        total: filtered.length,
        limit,
        cursor,
        nextCursor: hasMore ? cursor + items.length : null,
        hasMore
      },
      200,
      corsHeaders
    );
  }

  // ── POST /admin/roadmap/bootstrap (Seed real ADMxTV ecosystem workspace) ──
  if (request.method === 'POST' && route === '/admin/roadmap/bootstrap') {
    const denied = requireCap('roadmap:admin');
    if (denied) return denied;
    const existingProjects = await safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapProjects' }], limit: 1 } }), []);
    if (existingProjects.length > 0 && !body.force) {
      return jsonResponse({ ok: false, error: 'RoadMap workspace already has projects.' }, 409, corsHeaders);
    }
    const seed = buildInitialRoadmapSeed(adminInfo.label || actorEmail || '@ABsUP');
    const ops = [
      ...seed.projects.map((p) => ({ path: `roadmapProjects/${p.id}`, data: { ...p, createdBy: uid }, merge: true, serverTimestampFields: ['updatedAt'] })),
      ...seed.sprints.map((s) => ({ path: `roadmapSprints/${s.id}`, data: { ...s, createdBy: uid }, merge: true, serverTimestampFields: ['updatedAt'] })),
      ...seed.releases.map((r) => ({ path: `roadmapReleases/${r.id}`, data: { ...r, createdBy: uid }, merge: true, serverTimestampFields: ['updatedAt'] })),
      ...seed.items.map((it) => ({ path: `roadmapItems/${it.id}`, data: { ...it, createdBy: uid }, merge: true, serverTimestampFields: ['updatedAt'] })),
      ...seed.issues.map((iss) => ({ path: `roadmapIssues/${iss.id}`, data: { ...iss, createdBy: uid }, merge: true, serverTimestampFields: ['updatedAt'] })),
      ...seed.announcements.map((a) => ({ path: `roadmapAnnouncements/${a.id}`, data: { ...a, createdBy: uid }, merge: true, serverTimestampFields: ['updatedAt'] }))
    ];
    if (typeof fs.batchSet === 'function') {
      await fs.batchSet(ops);
    } else {
      await Promise.all(ops.map((op) => fs.setDocument(op.path, op.data, { merge: op.merge, serverTimestampFields: op.serverTimestampFields })));
    }
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_bootstrap', detail: `Seeded ${seed.projects.length} projects, ${seed.items.length} items` }).catch(() => {});
    return jsonResponse({ ok: true, counts: { projects: seed.projects.length, items: seed.items.length, releases: seed.releases.length, sprints: seed.sprints.length } }, 200, corsHeaders);
  }

  // ── Projects CRUD ──
  if (request.method === 'POST' && route === '/admin/roadmap/projects/upsert') {
    const denied = requireCap('roadmap:write');
    if (denied) return denied;
    const v = validateProjectInput(body);
    if (!v.ok) return jsonResponse({ ok: false, error: v.error }, 400, corsHeaders);
    await fs.setDocument(`roadmapProjects/${v.value.id}`, { ...v.value, updatedBy: actorEmail }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_project_saved', targetUid: v.value.id, detail: v.value.name }).catch(() => {});
    return jsonResponse({ ok: true, project: v.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/roadmap/projects/delete') {
    const denied = requireCap('roadmap:delete');
    if (denied) return denied;
    const id = cleanText(body.id, 96);
    if (!isValidId(id)) return jsonResponse({ ok: false, error: 'Valid project id required.' }, 400, corsHeaders);
    await fs.deleteDocument(`roadmapProjects/${id}`);
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_project_deleted', targetUid: id }).catch(() => {});
    return jsonResponse({ ok: true, id }, 200, corsHeaders);
  }

  // ── Items CRUD + Dependency Cycle Guard + Drag/Drop Move ──
  if (request.method === 'POST' && route === '/admin/roadmap/items/upsert') {
    const denied = requireCap('roadmap:write');
    if (denied) return denied;
    const v = validateItemInput(body);
    if (!v.ok) return jsonResponse({ ok: false, error: v.error }, 400, corsHeaders);
    if (v.value.dependencies.length > 0) {
      const existingItems = docList(await safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapItems' }], limit: 400 } }), []));
      if (detectDependencyCycle(existingItems, v.value.id, v.value.dependencies)) {
        return jsonResponse({ ok: false, error: 'Circular dependency detected. Remove the loop before saving.' }, 400, corsHeaders);
      }
    }
    await fs.setDocument(`roadmapItems/${v.value.id}`, { ...v.value, updatedBy: actorEmail }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_item_saved', targetUid: v.value.id, detail: `${v.value.level}:${v.value.status} ${v.value.title}` }).catch(() => {});
    return jsonResponse({ ok: true, item: v.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/roadmap/items/move') {
    const denied = requireCap('roadmap:write');
    if (denied) return denied;
    const id = cleanText(body.id, 96);
    if (!isValidId(id)) return jsonResponse({ ok: false, error: 'Valid item id required.' }, 400, corsHeaders);
    const snap = await fs.getDocument(`roadmapItems/${id}`);
    if (!snap.exists) return jsonResponse({ ok: false, error: 'Roadmap item not found.' }, 404, corsHeaders);
    const cur = { id, ...(snap.data() || {}) };
    const patch = {
      ...cur,
      ...(body.status ? { status: body.status } : {}),
      ...(body.order !== undefined ? { order: body.order } : {}),
      ...(body.startDate !== undefined ? { startDate: body.startDate } : {}),
      ...(body.dueDate !== undefined ? { dueDate: body.dueDate } : {}),
      ...(body.progress !== undefined ? { progress: body.progress } : {})
    };
    const v = validateItemInput(patch);
    if (!v.ok) return jsonResponse({ ok: false, error: v.error }, 400, corsHeaders);
    await fs.setDocument(`roadmapItems/${id}`, { ...v.value, updatedBy: actorEmail }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_item_moved', targetUid: id, detail: `status=${v.value.status}, due=${v.value.dueDate || '-'}` }).catch(() => {});
    return jsonResponse({ ok: true, item: v.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/roadmap/items/delete') {
    const denied = requireCap('roadmap:delete');
    if (denied) return denied;
    const id = cleanText(body.id, 96);
    if (!isValidId(id)) return jsonResponse({ ok: false, error: 'Valid item id required.' }, 400, corsHeaders);
    await fs.deleteDocument(`roadmapItems/${id}`);
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_item_deleted', targetUid: id }).catch(() => {});
    return jsonResponse({ ok: true, id }, 200, corsHeaders);
  }

  // ── Sprints ──
  if (request.method === 'POST' && route === '/admin/roadmap/sprints/upsert') {
    const denied = requireCap('roadmap:write');
    if (denied) return denied;
    const v = validateSprintInput(body);
    if (!v.ok) return jsonResponse({ ok: false, error: v.error }, 400, corsHeaders);
    await fs.setDocument(`roadmapSprints/${v.value.id}`, { ...v.value, updatedBy: actorEmail }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_sprint_saved', targetUid: v.value.id, detail: v.value.name }).catch(() => {});
    return jsonResponse({ ok: true, sprint: v.value }, 200, corsHeaders);
  }

  // ── Releases & Approval Workflow ──
  if (request.method === 'POST' && route === '/admin/roadmap/releases/upsert') {
    const denied = requireCap('roadmap:submit_release');
    if (denied) return denied;
    const v = validateReleaseInput(body);
    if (!v.ok) return jsonResponse({ ok: false, error: v.error }, 400, corsHeaders);
    // Developers can only set draft or in_review; approved/released require roadmap:approve
    if (['approved', 'released', 'rejected'].includes(v.value.status) && !hasCapability(role, 'roadmap:approve')) {
      return jsonResponse({ ok: false, error: 'Admin or Owner approval required to mark release approved/released.' }, 403, corsHeaders);
    }
    await fs.setDocument(`roadmapReleases/${v.value.id}`, { ...v.value, updatedBy: actorEmail }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_release_saved', targetUid: v.value.id, detail: `${v.value.version} (${v.value.status})` }).catch(() => {});
    return jsonResponse({ ok: true, release: v.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/roadmap/releases/approval') {
    const action = cleanText(body.action, 20).toLowerCase();
    const id = cleanText(body.id, 96);
    const note = cleanText(body.note || '', 400);
    if (!isValidId(id) || !['submit', 'approve', 'reject', 'mark_live'].includes(action)) {
      return jsonResponse({ ok: false, error: 'Valid release id and action (submit|approve|reject|mark_live) required.' }, 400, corsHeaders);
    }
    const denied = requireCap(action === 'submit' ? 'roadmap:submit_release' : 'roadmap:approve');
    if (denied) return denied;

    const snap = await fs.getDocument(`roadmapReleases/${id}`);
    if (!snap.exists) return jsonResponse({ ok: false, error: 'Release not found.' }, 404, corsHeaders);
    const cur = snap.data() || {};
    const nextStatus = action === 'submit' ? 'in_review' : action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'released';
    const patch = {
      status: nextStatus,
      approvalNote: note,
      ...(action === 'submit' ? { submittedBy: actorEmail } : { approvedBy: actorEmail }),
      ...(action === 'mark_live' ? { deployStatus: 'live', pipelineStage: 5 } : {})
    };
    await fs.updateDocument(`roadmapReleases/${id}`, patch);
    const approvalId = `apr_${Date.now()}_${id.slice(0, 8)}`;
    await fs.setDocument(`roadmapApprovals/${approvalId}`, {
      releaseId: id,
      version: cur.version || id,
      action,
      decision: nextStatus,
      actorUid: uid,
      actorEmail,
      note
    }, { serverTimestampFields: ['createdAt'] });

    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: `roadmap_release_${action}`, targetUid: id, detail: `${cur.version || id}: ${note || nextStatus}` }).catch(() => {});
    if (env && (action === 'approve' || action === 'mark_live')) {
      await safeSettled(dispatchTelegramEvent(fs, env, {
        severity: 'info',
        type: 'roadmap_release',
        category: 'announcements',
        title: `Release ${cur.version || id} ${nextStatus.toUpperCase()}`,
        message: `Action: ${action}\nBy: ${actorEmail}\nNote: ${note || '—'}`,
        ignoreEventFilter: true
      }), null);
    }
    return jsonResponse({ ok: true, id, status: nextStatus }, 200, corsHeaders);
  }

  // ── Issues & Bugs ──
  if (request.method === 'POST' && route === '/admin/roadmap/issues/upsert') {
    const denied = requireCap('roadmap:issues');
    if (denied) return denied;
    const v = validateIssueInput(body);
    if (!v.ok) return jsonResponse({ ok: false, error: v.error }, 400, corsHeaders);
    await fs.setDocument(`roadmapIssues/${v.value.id}`, { ...v.value, updatedBy: actorEmail }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_issue_saved', targetUid: v.value.id, detail: `[${v.value.severity}] ${v.value.title}` }).catch(() => {});
    return jsonResponse({ ok: true, issue: v.value }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/roadmap/issues/delete') {
    const denied = requireCap('roadmap:delete');
    if (denied) return denied;
    const id = cleanText(body.id, 96);
    if (!isValidId(id)) return jsonResponse({ ok: false, error: 'Valid issue id required.' }, 400, corsHeaders);
    await fs.deleteDocument(`roadmapIssues/${id}`);
    return jsonResponse({ ok: true, id }, 200, corsHeaders);
  }

  // ── Internal Announcements (+ Optional Telegram topic dispatch) ──
  if (request.method === 'POST' && route === '/admin/roadmap/announcements/upsert') {
    const denied = requireCap('roadmap:announce');
    if (denied) return denied;
    const v = validateAnnouncementInput(body);
    if (!v.ok) return jsonResponse({ ok: false, error: v.error }, 400, corsHeaders);
    let telegramSent = false;
    if (v.value.sendTelegram && env) {
      const tg = await safeSettled(dispatchTelegramEvent(fs, env, {
        severity: v.value.severity === 'critical' ? 'critical' : 'info',
        type: 'announcement',
        category: 'announcements',
        title: `Internal: ${v.value.title}`,
        message: `${v.value.message}\n\n— ${actorEmail}`,
        ignoreEventFilter: true
      }), { sent: false });
      telegramSent = tg?.sent === true;
    }
    await fs.setDocument(`roadmapAnnouncements/${v.value.id}`, {
      ...v.value,
      authorEmail: actorEmail,
      telegramSent
    }, { merge: true, serverTimestampFields: ['updatedAt'] });
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_announcement_posted', targetUid: v.value.id, detail: v.value.title }).catch(() => {});
    return jsonResponse({ ok: true, announcement: { ...v.value, telegramSent } }, 200, corsHeaders);
  }

  if (request.method === 'POST' && route === '/admin/roadmap/announcements/delete') {
    const denied = requireCap('roadmap:delete');
    if (denied) return denied;
    const id = cleanText(body.id, 96);
    if (!isValidId(id)) return jsonResponse({ ok: false, error: 'Valid announcement id required.' }, 400, corsHeaders);
    await fs.deleteDocument(`roadmapAnnouncements/${id}`);
    return jsonResponse({ ok: true, id }, 200, corsHeaders);
  }

  // ── Deadline Alerts Telegram Dispatch ──
  if (request.method === 'POST' && route === '/admin/roadmap/alerts/dispatch') {
    const denied = requireCap('roadmap:write');
    if (denied) return denied;
    const store = await loadAllCollections();
    const rollup = computeHierarchyRollup(store.projects, store.items);
    const lines = rollup.deadlineAlerts.slice(0, 8).map((a) =>
      `• ${a.kind === 'overdue' ? 'OVERDUE' : 'DUE SOON'}: ${a.title} (${a.dueDate})`
    );
    const text = lines.length ? lines.join('\n') : 'No overdue or due-soon milestones.';
    const tg = await safeSettled(dispatchTelegramEvent(fs, env, {
      severity: rollup.counts.overdueCount > 0 ? 'warning' : 'info',
      type: 'system_events',
      category: 'notifications',
      title: `RoadMap Deadline Alert (${rollup.counts.overdueCount} overdue, ${rollup.counts.dueSoonCount} soon)`,
      message: text,
      ignoreEventFilter: true
    }), { sent: false, reason: 'unavailable' });
    return jsonResponse({ ok: true, telegramSent: tg?.sent === true, alertsCount: rollup.deadlineAlerts.length, reason: tg?.reason || '' }, 200, corsHeaders);
  }

  // ── Hybrid AI Development Insights (Zero-cost rule-based + optional Gemini Worker API) ──
  if (request.method === 'POST' && route === '/admin/roadmap/ai-insights') {
    const denied = requireCap('roadmap:insights');
    if (denied) return denied;
    const lang = body.lang === 'bn' ? 'bn' : 'en';
    const useGemini = Boolean(body.useGemini);
    const store = await loadAllCollections();
    const external = fetchExternalFn ? await safeSettled(fetchExternalFn(), { roadmap: { recentUpdates: [] }, status: null }) : await loadExternalTelemetry(false);
    const rollup = computeHierarchyRollup(store.projects, store.items);
    const health = computeProjectHealth({ counts: rollup.counts, issues: store.issues, releases: store.releases, externalStatus: external.status });
    const velocity = computeSprintVelocity(store.sprints, store.items);
    const insights = buildRuleBasedInsights({ rollup, health, issues: store.issues, releases: store.releases, items: store.items, velocity, recentCommits: external.roadmap?.recentUpdates || [] });

    let geminiResult = { usedGemini: false, reason: 'skipped', brief: '' };
    if (useGemini) {
      geminiResult = await generateOptionalGeminiBrief(env, {
        overallProgress: rollup.overallProgress,
        counts: rollup.counts,
        healthScore: health.score,
        openCritical: health.openCritical,
        topAlerts: rollup.deadlineAlerts.slice(0, 5).map((a) => `${a.kind}: ${a.title} (${a.dueDate})`),
        releases: store.releases.map((r) => `${r.version}:${r.status}:rollback=${r.rollbackReady}`),
        latestVelocity: velocity.slice(-2)
      }, lang);
    }

    return jsonResponse({
      ok: true,
      lang,
      insights,
      gemini: geminiResult,
      geminiConfigured: Boolean(env && String(env.GEMINI_API_KEY || '').trim())
    }, 200, corsHeaders);
  }

  // ── Encrypted Snapshot Manifest & Telegram Vault Backup Hook ──
  if (request.method === 'POST' && route === '/admin/roadmap/vault-backup') {
    const denied = requireCap('roadmap:vault');
    if (denied) return denied;
    const store = await loadAllCollections();
    const snapshotBody = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      exportedBy: actorEmail,
      projects: store.projects,
      items: store.items,
      sprints: store.sprints,
      releases: store.releases,
      issues: store.issues,
      announcements: store.announcements,
      checklistItems: mergeChecklistWithDocs(store.checklistDocs)
    };
    const serialized = JSON.stringify(snapshotBody);
    const checksum = await sha256Hex(new TextEncoder().encode(serialized));
    const snapId = `rms_${Date.now()}_${checksum.slice(0, 8)}`;

    // Dispatch summary pointer to Telegram Vault backup topic (zero plaintext internal notes leaked in notification)
    const tg = await safeSettled(dispatchTelegramEvent(fs, env, {
      severity: 'info',
      type: 'vault_backup',
      category: 'vault_backup',
      title: `RoadMap Vault Snapshot ${snapId}`,
      message: `Projects: ${store.projects.length} | Items: ${store.items.length} | Releases: ${store.releases.length}\nSize: ${serialized.length} bytes\nSHA-256: ${checksum.slice(0, 24)}…\nBy: ${actorEmail}`,
      ignoreEventFilter: true
    }), { sent: false });

    const manifest = {
      id: snapId,
      sha256: checksum,
      bytes: serialized.length,
      counts: {
        projects: store.projects.length,
        items: store.items.length,
        sprints: store.sprints.length,
        releases: store.releases.length,
        issues: store.issues.length
      },
      telegramNotified: tg?.sent === true,
      createdBy: actorEmail
    };
    await fs.setDocument(`roadmapVaultSnapshots/${snapId}`, manifest, { serverTimestampFields: ['createdAt'] });
    await writeAuditLog(fs, { actorUid: uid, actorEmail, action: 'roadmap_vault_snapshot', targetUid: snapId, detail: `sha256=${checksum.slice(0, 12)}` }).catch(() => {});

    return jsonResponse({ ok: true, snapshot: manifest, payloadJson: serialized }, 200, corsHeaders);
  }

  return jsonResponse({ ok: false, error: 'RoadMap route not found.' }, 404, corsHeaders);
}
