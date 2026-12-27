/**
 * Authenticated RBAC routes for ADMxTV Engineering Standards CheckList (80 items).
 * Mounted under /admin/roadmap/checklist* inside ipxtv Worker.
 */
import { cleanText, isValidId } from './roadmapLogic.js';
import {
  CHECKLIST_CATEGORIES,
  CHECKLIST_PHASES,
  DEV_ALLOWED_STATUSES,
  buildChecklistSeedDocs,
  computeChecklistRollup,
  getCatalogItemById,
  mergeChecklistWithDocs,
  validateChecklistUpdateInput
} from './roadmapChecklistCatalog.js';
import { dispatchTelegramEvent } from './vaultRoutes.js';

function safeSettled(p, fallback) {
  return Promise.resolve(p).catch(() => fallback);
}

function docList(rows) {
  return (Array.isArray(rows) ? rows : []).map((r) => ({
    id: r.id,
    ...(typeof r.data === 'function' ? (r.data() || {}) : {})
  }));
}

export async function handleChecklistRoute({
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
}) {
  if (!route.startsWith('/admin/roadmap/checklist')) return null;

  async function loadChecklistAndProjects() {
    const [clRows, pRows] = await Promise.all([
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapChecklistItems' }], limit: 150 } }), []),
      safeSettled(fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapProjects' }], limit: 100 } }), [])
    ]);
    return {
      rawDocs: docList(clRows),
      projects: docList(pRows)
    };
  }

  // ── GET /admin/roadmap/checklist ──
  if (request.method === 'GET' && route === '/admin/roadmap/checklist') {
    const denied = requireCap('roadmap:read');
    if (denied) return denied;
    const url = new URL(request.url);
    const projectId = cleanText(url.searchParams.get('projectId') || '', 96);
    if (projectId && !isValidId(projectId)) {
      return jsonResponse({ ok: false, error: 'Invalid projectId.' }, 400, corsHeaders);
    }
    const { rawDocs, projects } = await loadChecklistAndProjects();
    const items = mergeChecklistWithDocs(rawDocs);
    const summary = computeChecklistRollup(items, projects, projectId);
    return jsonResponse({
      ok: true,
      categories: CHECKLIST_CATEGORIES,
      phases: CHECKLIST_PHASES,
      persistedCount: rawDocs.length,
      summary,
      items
    }, 200, corsHeaders);
  }

  // ── POST /admin/roadmap/checklist/bootstrap (Idempotent seed — never overwrites verified records) ──
  if (request.method === 'POST' && route === '/admin/roadmap/checklist/bootstrap') {
    const denied = requireCap('roadmap:admin');
    if (denied) return denied;
    const existingRows = await safeSettled(
      fs.runQuery({ structuredQuery: { from: [{ collectionId: 'roadmapChecklistItems' }], limit: 150 } }),
      []
    );
    const existingIds = new Set(docList(existingRows).map((d) => d.id));
    const seedDocs = buildChecklistSeedDocs();
    const toWrite = seedDocs.filter((doc) => !existingIds.has(doc.id));
    const created = toWrite.length;
    const preserved = seedDocs.length - created;
    if (toWrite.length > 0) {
      if (typeof fs.batchSet === 'function') {
        await fs.batchSet(
          toWrite.map((doc) => ({
            path: `roadmapChecklistItems/${doc.id}`,
            data: doc,
            serverTimestampFields: ['updatedAt']
          }))
        );
      } else {
        await Promise.all(
          toWrite.map((doc) =>
            fs.setDocument(`roadmapChecklistItems/${doc.id}`, doc, {
              serverTimestampFields: ['updatedAt']
            })
          )
        );
      }
    }
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail,
      action: 'roadmap_checklist_bootstrap',
      targetUid: 'standards_v1',
      detail: `created=${created} preserved=${preserved}`
    }).catch(() => {});
    return jsonResponse({ ok: true, created, preserved, total: seedDocs.length }, 200, corsHeaders);
  }

  // ── POST /admin/roadmap/checklist/update (Developer + Admin/Owner; blocks self-verify) ──
  if (request.method === 'POST' && route === '/admin/roadmap/checklist/update') {
    const denied = requireCap('roadmap:write');
    if (denied) return denied;

    const checked = validateChecklistUpdateInput(body);
    if (!checked.ok) {
      return jsonResponse({ ok: false, error: checked.error }, 400, corsHeaders);
    }
    const { spec, value } = checked;

    const canVerify = hasCap('roadmap:verify');
    if (value.status === 'verified' && !canVerify) {
      return jsonResponse(
        { ok: false, error: 'Only admin or owner can mark a standard as verified (requires roadmap:verify).' },
        403,
        corsHeaders
      );
    }
    if (!canVerify && !DEV_ALLOWED_STATUSES.includes(value.status)) {
      return jsonResponse({ ok: false, error: 'Status not permitted for developer role.' }, 403, corsHeaders);
    }

    const snap = await safeSettled(fs.getDocument(`roadmapChecklistItems/${spec.id}`), null);
    const existing = snap && snap.exists && typeof snap.data === 'function' ? (snap.data() || {}) : {};
    const nowIso = new Date().toISOString();

    const baseDoc = {
      id: spec.id,
      code: spec.code,
      kind: spec.kind,
      category: spec.category,
      phase: spec.phase,
      priority: spec.priority,
      status: existing.status || spec.defaultStatus,
      evidenceUrl: existing.evidenceUrl || '',
      notes: typeof existing.notes === 'string' && existing.notes.length ? existing.notes : spec.defaultNotes,
      ownerName: existing.ownerName || '',
      reviewNote: existing.reviewNote || '',
      updatedBy: actorEmail,
      verifiedBy: existing.verifiedBy || '',
      verifiedAt: existing.verifiedAt || '',
      projectStatuses: existing.projectStatuses && typeof existing.projectStatuses === 'object'
        ? { ...existing.projectStatuses }
        : {}
    };

    if (value.projectId) {
      const prevProj = baseDoc.projectStatuses[value.projectId] || {};
      baseDoc.projectStatuses[value.projectId] = {
        status: value.status,
        notes: value.notes,
        evidenceUrl: value.evidenceUrl,
        ownerName: value.ownerName || prevProj.ownerName || '',
        updatedBy: actorEmail,
        updatedAt: nowIso,
        verifiedBy: value.status === 'verified' ? actorEmail : (prevProj.status === 'verified' && value.status !== 'verified' ? '' : (prevProj.verifiedBy || '')),
        verifiedAt: value.status === 'verified' ? nowIso : ''
      };
    } else {
      baseDoc.status = value.status;
      baseDoc.notes = value.notes;
      baseDoc.evidenceUrl = value.evidenceUrl;
      baseDoc.ownerName = value.ownerName;
      if (value.status === 'verified') {
        baseDoc.verifiedBy = actorEmail;
        baseDoc.verifiedAt = nowIso;
      } else if (existing.status === 'verified') {
        baseDoc.verifiedBy = '';
        baseDoc.verifiedAt = '';
      }
    }

    await fs.setDocument(`roadmapChecklistItems/${spec.id}`, baseDoc, {
      serverTimestampFields: ['updatedAt']
    });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail,
      action: 'roadmap_checklist_update',
      targetUid: spec.id,
      detail: `${value.projectId || 'global'}:${value.status}`
    }).catch(() => {});

    return jsonResponse({ ok: true, item: baseDoc }, 200, corsHeaders);
  }

  // ── POST /admin/roadmap/checklist/verify (Strictly admin / owner via roadmap:verify) ──
  if (request.method === 'POST' && route === '/admin/roadmap/checklist/verify') {
    const denied = requireCap('roadmap:verify');
    if (denied) return denied;

    const id = cleanText(body?.id, 48);
    const spec = getCatalogItemById(id);
    if (!spec) return jsonResponse({ ok: false, error: 'Unknown checklist standard ID.' }, 400, corsHeaders);

    const action = body?.action === 'reject' ? 'reject' : 'verify';
    const reviewNote = cleanText(body?.reviewNote, 500);
    const projectId = cleanText(body?.projectId, 96);
    if (projectId && !isValidId(projectId)) {
      return jsonResponse({ ok: false, error: 'Invalid projectId.' }, 400, corsHeaders);
    }

    const snap = await safeSettled(fs.getDocument(`roadmapChecklistItems/${spec.id}`), null);
    const existing = snap && snap.exists && typeof snap.data === 'function' ? (snap.data() || {}) : {};
    const nowIso = new Date().toISOString();
    const nextStatus = action === 'verify' ? 'verified' : 'in_progress';

    const baseDoc = {
      id: spec.id,
      code: spec.code,
      kind: spec.kind,
      category: spec.category,
      phase: spec.phase,
      priority: spec.priority,
      status: existing.status || spec.defaultStatus,
      evidenceUrl: existing.evidenceUrl || '',
      notes: typeof existing.notes === 'string' && existing.notes.length ? existing.notes : spec.defaultNotes,
      ownerName: existing.ownerName || '',
      reviewNote: existing.reviewNote || '',
      updatedBy: actorEmail,
      verifiedBy: existing.verifiedBy || '',
      verifiedAt: existing.verifiedAt || '',
      projectStatuses: existing.projectStatuses && typeof existing.projectStatuses === 'object'
        ? { ...existing.projectStatuses }
        : {}
    };

    if (projectId) {
      const prevProj = baseDoc.projectStatuses[projectId] || {};
      baseDoc.projectStatuses[projectId] = {
        ...prevProj,
        status: nextStatus,
        reviewNote,
        updatedBy: actorEmail,
        updatedAt: nowIso,
        verifiedBy: action === 'verify' ? actorEmail : '',
        verifiedAt: action === 'verify' ? nowIso : ''
      };
    } else {
      baseDoc.status = nextStatus;
      baseDoc.reviewNote = reviewNote;
      baseDoc.verifiedBy = action === 'verify' ? actorEmail : '';
      baseDoc.verifiedAt = action === 'verify' ? nowIso : '';
    }

    await fs.setDocument(`roadmapChecklistItems/${spec.id}`, baseDoc, {
      serverTimestampFields: ['updatedAt']
    });
    await writeAuditLog(fs, {
      actorUid: uid,
      actorEmail,
      action: action === 'verify' ? 'roadmap_checklist_verified' : 'roadmap_checklist_rejected',
      targetUid: spec.id,
      detail: `${projectId || 'global'}${reviewNote ? `:${reviewNote.slice(0, 80)}` : ''}`
    }).catch(() => {});

    return jsonResponse({ ok: true, action, status: nextStatus, item: baseDoc }, 200, corsHeaders);
  }

  // ── POST /admin/roadmap/checklist/alert (Telegram P0 gap summary — zero internal notes leaked) ──
  if (request.method === 'POST' && route === '/admin/roadmap/checklist/alert') {
    const denied = requireCap('roadmap:write');
    if (denied) return denied;
    const projectId = cleanText(body?.projectId, 96);
    if (projectId && !isValidId(projectId)) {
      return jsonResponse({ ok: false, error: 'Invalid projectId.' }, 400, corsHeaders);
    }
    const { rawDocs, projects } = await loadChecklistAndProjects();
    const merged = mergeChecklistWithDocs(rawDocs);
    const rollup = computeChecklistRollup(merged, projects, projectId);
    const p0Open = merged.filter((x) => {
      const st = projectId && x.projectStatuses?.[projectId]?.status ? x.projectStatuses[projectId].status : x.status;
      return x.priority === 'P0' && st !== 'verified' && st !== 'not_applicable';
    });
    const summaryLines = p0Open.slice(0, 10).map((x) => `• #${x.code} ${x.titleEn} [${x.status}]`);
    const tg = await safeSettled(dispatchTelegramEvent(fs, env, {
      severity: p0Open.length > 0 ? 'warning' : 'info',
      type: 'system_events',
      category: 'notifications',
      title: `Standards CheckList Compliance: ${rollup.active.score}% (${p0Open.length} P0 open)`,
      message: summaryLines.length
        ? `Scope: ${projectId || 'Global ADMxTV'}\n${summaryLines.join('\n')}${p0Open.length > 10 ? `\n… +${p0Open.length - 10} more` : ''}`
        : `All applicable P0 security & foundation standards are verified!`,
      ignoreEventFilter: true
    }), { sent: false, reason: 'unavailable' });

    return jsonResponse({
      ok: true,
      telegramSent: tg?.sent === true,
      p0OpenCount: p0Open.length,
      score: rollup.active.score,
      reason: tg?.reason || ''
    }, 200, corsHeaders);
  }

  return jsonResponse({ ok: false, error: 'Checklist route not found.' }, 404, corsHeaders);
}
