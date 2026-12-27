/**
 * Pure HTML/SVG view renderer for the ADMxTV Engineering Standards CheckList (80 items)
 * inside the IPSTV Admin RoadMap Center. All dynamic strings pass through esc() and
 * all GitHub evidence links pass through safeGhUrl().
 */
import { t } from './roadmapI18n.js';
import { esc, safeGhUrl } from './roadmapViews.js';

function statusBadgeMeta(status, L) {
  switch (status) {
    case 'verified':
      return { cls: 'verified', icon: '✓', label: t(L, 'cl_status_verified') };
    case 'ready_for_review':
      return { cls: 'review', icon: '◎', label: t(L, 'cl_status_ready_for_review') };
    case 'in_progress':
      return { cls: 'progress', icon: '↻', label: t(L, 'cl_status_in_progress') };
    case 'not_applicable':
      return { cls: 'na', icon: '—', label: t(L, 'cl_status_not_applicable') };
    default:
      return { cls: 'pending', icon: '○', label: t(L, 'cl_status_not_started') };
  }
}

function priorityCls(priority) {
  const p = String(priority || '').toUpperCase();
  if (p === 'P0') return 'p0';
  if (p === 'P1') return 'p1';
  if (p === 'P2') return 'p2';
  if (p === 'P3') return 'p3';
  return 'dod';
}

function effectiveForProject(item, projectId) {
  if (projectId && item.projectStatuses && item.projectStatuses[projectId]) {
    const ov = item.projectStatuses[projectId];
    return {
      status: ov.status || item.status,
      notes: typeof ov.notes === 'string' && ov.notes.length ? ov.notes : item.notes,
      evidenceUrl: ov.evidenceUrl || item.evidenceUrl || '',
      ownerName: ov.ownerName || item.ownerName || '',
      reviewNote: ov.reviewNote || item.reviewNote || '',
      verifiedBy: ov.verifiedBy || '',
      verifiedAt: ov.verifiedAt || '',
      hasOverride: true
    };
  }
  return {
    status: item.status || 'not_started',
    notes: item.notes || '',
    evidenceUrl: item.evidenceUrl || '',
    ownerName: item.ownerName || '',
    reviewNote: item.reviewNote || '',
    verifiedBy: item.verifiedBy || '',
    verifiedAt: item.verifiedAt || '',
    hasOverride: false
  };
}

function computeClientRollup(items, categories, phases, projectId) {
  const make = () => ({ total: 0, applicable: 0, verified: 0, readyForReview: 0, inProgress: 0, notStarted: 0, notApplicable: 0, p0Pending: 0, score: 0, readiness: 0 });
  const push = (b, st, priority) => {
    b.total += 1;
    if (st === 'not_applicable') { b.notApplicable += 1; return; }
    b.applicable += 1;
    if (st === 'verified') b.verified += 1;
    else if (st === 'ready_for_review') b.readyForReview += 1;
    else if (st === 'in_progress') b.inProgress += 1;
    else b.notStarted += 1;
    if (priority === 'P0' && st !== 'verified') b.p0Pending += 1;
  };
  const fin = (b) => {
    b.score = b.applicable ? Math.round((b.verified / b.applicable) * 100) : 100;
    b.readiness = b.applicable ? Math.round(((b.verified + b.readyForReview * 0.5 + b.inProgress * 0.25) / b.applicable) * 100) : 100;
    return b;
  };

  const global = make();
  const active = make();
  const byPhase = {};
  const byCat = {};
  for (const ph of phases) byPhase[ph.id] = make();
  for (const cat of categories) byCat[cat.id] = make();

  for (const item of items) {
    push(global, item.status || 'not_started', item.priority);
    const eff = effectiveForProject(item, projectId);
    push(active, eff.status, item.priority);
    if (byPhase[item.phase]) push(byPhase[item.phase], eff.status, item.priority);
    if (byCat[item.category]) push(byCat[item.category], eff.status, item.priority);
  }
  fin(global);
  fin(active);
  Object.values(byPhase).forEach(fin);
  Object.values(byCat).forEach(fin);
  return { global, active, byPhase, byCat };
}

function ringSvg(score) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const off = c - (Math.max(0, Math.min(100, score)) / 100) * c;
  const color = score >= 80 ? 'var(--green)' : score >= 50 ? 'var(--cyan)' : score >= 25 ? 'var(--amber)' : 'var(--red)';
  return `
    <div class="rm-cl-ring" role="img" aria-label="Compliance score ${score} percent">
      <svg width="112" height="112" viewBox="0 0 112 112">
        <circle cx="56" cy="56" r="${r}" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="10"/>
        <circle cx="56" cy="56" r="${r}" fill="none" stroke="${color}" stroke-width="10"
          stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"
          transform="rotate(-90 56 56)"/>
      </svg>
      <div class="rm-cl-ring-txt">
        <strong style="color:${color}">${score}%</strong>
        <span>${score >= 80 ? 'Strong' : score >= 50 ? 'Active' : 'Audit'}</span>
      </div>
    </div>
  `;
}

export function renderCheckListTab(data, L, clState, { canWrite, canVerify, canAdmin }) {
  const cl = data?.checklist || {};
  const items = Array.isArray(cl.items) ? cl.items : [];
  const categories = Array.isArray(cl.categories) ? cl.categories : [];
  const phases = Array.isArray(cl.phases) ? cl.phases : [];
  const projects = Array.isArray(data?.projects) ? data.projects : [];
  const persistedCount = Number(cl.persistedCount || 0);

  if (items.length === 0) {
    return `
      <div class="rm-card rm-empty">
        <h3>${esc(t(L, 'cl_title'))}</h3>
        <p>${esc(t(L, 'cl_empty'))}</p>
        ${canAdmin ? `<button type="button" class="btn primary" id="rmClBootstrapBtn">⚡ ${esc(t(L, 'cl_bootstrap_btn'))}</button>` : ''}
      </div>
    `;
  }

  const projectId = clState.projectId || '';
  const rollup = computeClientRollup(items, categories, phases, projectId);
  const q = String(clState.query || '').trim().toLowerCase();

  const filtered = items.filter((item) => {
    const eff = effectiveForProject(item, projectId);
    if (clState.phase && item.phase !== clState.phase) return false;
    if (clState.category && item.category !== clState.category) return false;
    if (clState.status && eff.status !== clState.status) return false;
    if (q) {
      const hay = `${item.code} ${item.titleEn} ${item.titleBn} ${item.summaryEn} ${item.summaryBn} ${item.stackHint} ${eff.notes} ${eff.ownerName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const groupMode = clState.groupBy === 'category' ? 'category' : 'phase';
  const groups = (groupMode === 'category' ? categories : phases).map((g) => ({
    ...g,
    rows: filtered.filter((x) => (groupMode === 'category' ? x.category : x.phase) === g.id)
  })).filter((g) => g.rows.length > 0);

  const selectedProjName = projectId
    ? (projects.find((p) => p.id === projectId)?.name || projectId)
    : t(L, 'cl_global_scope');

  return `
    <div class="rm-cl-top-grid">
      <div class="rm-card rm-cl-score-card">
        ${ringSvg(rollup.active.score)}
        <div class="rm-cl-score-meta">
          <div class="rm-cl-eyebrow">${esc(t(L, 'cl_compliance_label'))} • ${esc(selectedProjName)}</div>
          <h2>${esc(t(L, 'cl_title'))}</h2>
          <p class="rm-cl-sub">${esc(t(L, 'cl_subtitle'))}</p>
          <div class="rm-cl-stats-row">
            <span class="rm-cl-stat verified">✓ ${rollup.active.verified} ${esc(t(L, 'cl_verified_short'))}</span>
            <span class="rm-cl-stat review">◎ ${rollup.active.readyForReview} ${esc(t(L, 'cl_review_short'))}</span>
            <span class="rm-cl-stat progress">↻ ${rollup.active.inProgress} ${esc(t(L, 'cl_progress_short'))}</span>
            <span class="rm-cl-stat pending">○ ${rollup.active.notStarted} ${esc(t(L, 'cl_pending_short'))}</span>
            <span class="rm-cl-stat na">— ${rollup.active.notApplicable} N/A</span>
            ${rollup.active.p0Pending > 0 ? `<span class="rm-cl-stat p0">⚠ ${rollup.active.p0Pending} P0 ${esc(t(L, 'cl_open'))}</span>` : `<span class="rm-cl-stat verified">🛡 0 P0 ${esc(t(L, 'cl_open'))}</span>`}
          </div>
          <div class="rm-cl-global-note">
            ${esc(t(L, 'cl_global_score'))}: <strong>${rollup.global.score}%</strong> (${rollup.global.verified}/${rollup.global.applicable})
            • ${esc(t(L, 'cl_readiness'))}: <strong>${rollup.active.readiness}%</strong>
            • ${persistedCount}/${items.length} ${esc(t(L, 'cl_synced_db'))}
          </div>
        </div>
      </div>

      <div class="rm-card rm-cl-phases-card">
        <div class="rm-card-head">
          <h3>${esc(t(L, 'cl_phase_readiness'))}</h3>
          <span class="rm-chip-subtle">80 ${esc(t(L, 'cl_items'))}</span>
        </div>
        <div class="rm-cl-phase-list">
          ${phases.map((ph) => {
            const b = rollup.byPhase[ph.id] || { verified: 0, applicable: 0, score: 0, p0Pending: 0 };
            const isSel = clState.phase === ph.id;
            return `
              <button type="button" class="rm-cl-phase-btn ${isSel ? 'active' : ''}" data-cl-phase="${esc(ph.id)}">
                <div class="rm-cl-phase-top">
                  <span class="rm-cl-prio ${priorityCls(ph.id)}">${esc(ph.id)}</span>
                  <span class="rm-cl-phase-title">${esc(L === 'bn' ? ph.bn : ph.en)}</span>
                  <strong>${b.score}%</strong>
                </div>
                <div class="rm-bar"><span class="${priorityCls(ph.id)}" style="width:${b.score}%"></span></div>
                <div class="rm-cl-phase-foot">
                  <span>${b.verified}/${b.applicable} ${esc(t(L, 'cl_verified_short'))}</span>
                  ${b.p0Pending > 0 ? `<span style="color:var(--red)">${b.p0Pending} P0 ${esc(t(L, 'cl_open'))}</span>` : ''}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </div>

    <div class="rm-card rm-cl-toolbar">
      <div class="rm-cl-filters">
        <select id="rmClProjectSel" aria-label="Filter by Project">
          <option value="" ${!projectId ? 'selected' : ''}>🌐 ${esc(t(L, 'cl_global_scope'))}</option>
          ${projects.map((p) => `<option value="${esc(p.id)}" ${projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
        </select>
        <select id="rmClStatusSel" aria-label="Filter by Status">
          <option value="" ${!clState.status ? 'selected' : ''}>${esc(t(L, 'cl_all_statuses'))}</option>
          ${['verified', 'ready_for_review', 'in_progress', 'not_started', 'not_applicable'].map((st) => {
            const m = statusBadgeMeta(st, L);
            return `<option value="${st}" ${clState.status === st ? 'selected' : ''}>${esc(m.label)}</option>`;
          }).join('')}
        </select>
        <select id="rmClGroupSel" aria-label="Group By">
          <option value="phase" ${groupMode === 'phase' ? 'selected' : ''}>${esc(t(L, 'cl_group_phase'))}</option>
          <option value="category" ${groupMode === 'category' ? 'selected' : ''}>${esc(t(L, 'cl_group_category'))}</option>
        </select>
        <input id="rmClSearch" type="search" placeholder="${esc(t(L, 'cl_search_ph'))}" value="${esc(clState.query || '')}" aria-label="Search checklist standards">
        ${(clState.phase || clState.category || clState.status || clState.query) ? `<button type="button" class="btn sm" id="rmClResetFilters">✕ ${esc(t(L, 'cl_reset'))}</button>` : ''}
      </div>

      <div class="rm-cl-actions">
        ${canAdmin && persistedCount < items.length ? `<button type="button" class="btn primary sm" id="rmClBootstrapBtn">⚡ ${esc(t(L, 'cl_bootstrap_btn'))}</button>` : ''}
        ${canWrite ? `<button type="button" class="btn sm" id="rmClAlertBtn">🔔 ${esc(t(L, 'cl_alert_p0'))}</button>` : ''}
        <button type="button" class="btn sm" id="rmClExportJsonBtn">⬇ JSON</button>
        <button type="button" class="btn sm" id="rmClPrintBtn">🖨 ${esc(t(L, 'cl_print'))}</button>
      </div>
    </div>

    <div class="rm-cl-cat-chips" role="group" aria-label="Categories">
      <button type="button" class="rm-cl-cat-chip ${!clState.category ? 'active' : ''}" data-cl-cat="">
        ${esc(t(L, 'cl_all_categories'))} <span class="rm-cl-cnt">${items.length}</span>
      </button>
      ${categories.map((cat) => {
        const b = rollup.byCat[cat.id] || { verified: 0, applicable: 0, total: cat.count };
        return `
          <button type="button" class="rm-cl-cat-chip ${clState.category === cat.id ? 'active' : ''}" data-cl-cat="${esc(cat.id)}">
            ${esc(L === 'bn' ? cat.bn : cat.en)} <span class="rm-cl-cnt">${b.verified}/${b.applicable}</span>
          </button>
        `;
      }).join('')}
    </div>

    ${filtered.length === 0 ? `
      <div class="rm-card rm-empty">
        <p>${esc(t(L, 'cl_no_match'))}</p>
        <button type="button" class="btn sm" id="rmClResetFiltersEmpty">${esc(t(L, 'cl_reset'))}</button>
      </div>
    ` : groups.map((g) => `
      <section class="rm-card rm-cl-group">
        <div class="rm-cl-group-head">
          <h3>${esc(L === 'bn' ? g.bn : g.en)}</h3>
          <span class="rm-chip-subtle">${g.rows.length} ${esc(t(L, 'cl_items'))}</span>
        </div>
        <div class="rm-cl-list">
          ${g.rows.map((item) => {
            const eff = effectiveForProject(item, projectId);
            const sm = statusBadgeMeta(eff.status, L);
            const ghLink = safeGhUrl(eff.evidenceUrl);
            return `
              <article class="rm-cl-item st-${sm.cls}" data-cl-item="${esc(item.id)}">
                <div class="rm-cl-item-head">
                  <div class="rm-cl-item-badges">
                    <span class="rm-cl-code">#${esc(item.code)}</span>
                    <span class="rm-cl-prio ${priorityCls(item.priority)}">${esc(item.priority)}</span>
                    ${eff.hasOverride ? `<span class="rm-cl-ovr">${esc(selectedProjName)}</span>` : ''}
                    ${item.stackHint ? `<span class="rm-cl-stack">${esc(item.stackHint)}</span>` : ''}
                  </div>
                  <span class="rm-cl-status ${sm.cls}">${sm.icon} ${esc(sm.label)}</span>
                </div>
                <h4 class="rm-cl-item-title">${esc(L === 'bn' ? item.titleBn : item.titleEn)}</h4>
                <p class="rm-cl-item-desc">${esc(L === 'bn' ? item.summaryBn : item.summaryEn)}</p>
                ${eff.notes ? `<div class="rm-cl-note"><strong>${esc(t(L, 'cl_evidence_note'))}:</strong> ${esc(eff.notes)}</div>` : ''}
                ${eff.reviewNote ? `<div class="rm-cl-review-note"><strong>${esc(t(L, 'cl_review_note'))}:</strong> ${esc(eff.reviewNote)}</div>` : ''}
                <div class="rm-cl-item-foot">
                  <div class="rm-cl-meta">
                    ${eff.ownerName ? `<span>👤 ${esc(eff.ownerName)}</span>` : ''}
                    ${eff.verifiedBy ? `<span style="color:var(--green)">✔ ${esc(eff.verifiedBy)}</span>` : ''}
                    ${ghLink ? `<a href="${esc(ghLink)}" target="_blank" rel="noopener noreferrer" class="rm-cl-link">↗ GitHub Evidence</a>` : ''}
                  </div>
                  <div class="rm-cl-btns">
                    ${canWrite ? `<button type="button" class="btn sm" data-cl-edit="${esc(item.id)}">${esc(t(L, 'cl_update_btn'))}</button>` : ''}
                    ${canVerify && eff.status !== 'verified' && eff.status !== 'not_applicable' ? `<button type="button" class="btn primary sm" data-cl-verify="${esc(item.id)}">✓ ${esc(t(L, 'cl_verify_btn'))}</button>` : ''}
                    ${canVerify && (eff.status === 'ready_for_review' || eff.status === 'verified') ? `<button type="button" class="btn danger sm" data-cl-reject="${esc(item.id)}">↩ ${esc(t(L, 'cl_reject_btn'))}</button>` : ''}
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>
    `).join('')}
  `;
}
