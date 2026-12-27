/**
 * Interactive controller for the ADMxTV Internal RoadMap & Engineering Control Center (ipstv).
 */
import { getSavedLang, saveLang, t } from './roadmapI18n.js';
import {
  esc,
  renderOverviewTab,
  renderRoadmapTab,
  renderWorkspaceTab,
  renderReleasesTab,
  renderAdminVaultTab,
  renderInsightsTab
} from './roadmapViews.js';
import { renderCheckListTab } from './roadmapChecklistViews.js';

let ctx = {
  apiFetch: null,
  toast: () => {},
  openModal: () => {},
  closeModal: () => {}
};

const rmState = {
  loaded: false,
  loading: false,
  lang: getSavedLang(),
  tab: 'overview',
  subView: 'timeline',
  selectedGraphNode: '',
  filters: { projectId: '', query: '' },
  data: null,
  gemini: { brief: '', usedGemini: false },
  checklist: {
    projectId: '',
    phase: '',
    category: '',
    status: '',
    groupBy: 'phase',
    query: ''
  }
};

function caps() {
  return Array.isArray(rmState.data?.caller?.capabilities) ? rmState.data.caller.capabilities : [];
}
function hasCap(cap) {
  return caps().includes(cap);
}

function rootEl() {
  return document.getElementById('roadmapMount');
}

function updateNavBadge() {
  const badge = document.getElementById('roadmapNavBadge');
  if (!badge || !rmState.data) return;
  const n = (rmState.data.summary?.criticalIssues || 0) + (rmState.data.summary?.overdueCount || 0);
  badge.textContent = String(n);
  badge.classList.toggle('hidden', n === 0);
}

async function fetchDashboard({ force = false, silent = false } = {}) {
  if (!ctx.apiFetch) return;
  rmState.loading = true;
  if (!silent && !rmState.data) render();
  try {
    const res = await ctx.apiFetch(`/admin/roadmap/dashboard${force ? '?refresh=1' : ''}`);
    if (!res.ok || !res.data?.ok) {
      throw new Error(res.data?.error || `HTTP ${res.status}`);
    }
    rmState.data = res.data;
    rmState.loaded = true;
    updateNavBadge();
  } catch (err) {
    ctx.toast(err.message || 'Failed to load RoadMap data.');
  } finally {
    rmState.loading = false;
    render();
  }
}

function render() {
  const el = rootEl();
  if (!el) return;
  const L = rmState.lang;
  const d = rmState.data;
  const canWrite = hasCap('roadmap:write');
  const canIssues = hasCap('roadmap:issues');
  const canSubmit = hasCap('roadmap:submit_release');
  const canApprove = hasCap('roadmap:approve');
  const canAdmin = hasCap('roadmap:admin');
  const canVerify = hasCap('roadmap:verify');

  let bodyHtml = '';
  if (!d) {
    bodyHtml = `<div class="rm-empty">${rmState.loading ? 'Loading ADMxTV Engineering Control Center…' : 'Unable to load RoadMap data.'}</div>`;
  } else if (rmState.tab === 'overview') {
    bodyHtml = renderOverviewTab(d, L);
  } else if (rmState.tab === 'roadmap') {
    bodyHtml = renderRoadmapTab(d, L, rmState.subView, rmState.selectedGraphNode, rmState.filters, canWrite);
  } else if (rmState.tab === 'checklist') {
    bodyHtml = renderCheckListTab(d, L, rmState.checklist, { canWrite, canVerify, canAdmin });
  } else if (rmState.tab === 'workspace') {
    bodyHtml = renderWorkspaceTab(d, L, canWrite, canIssues);
  } else if (rmState.tab === 'releases') {
    bodyHtml = renderReleasesTab(d, L, canSubmit, canApprove);
  } else if (rmState.tab === 'admin') {
    bodyHtml = renderAdminVaultTab(d, L, caps());
  } else if (rmState.tab === 'insights') {
    bodyHtml = renderInsightsTab(d, L, rmState.gemini);
  }

  const clScore = d?.checklist?.summary?.globalScore;
  const tabs = [
    { id: 'overview', icon: '🏠', key: 'tab_overview' },
    { id: 'roadmap', icon: '🗺', key: 'tab_roadmap' },
    { id: 'checklist', icon: '✅', key: 'tab_checklist', badge: typeof clScore === 'number' ? `${clScore}%` : '' },
    { id: 'workspace', icon: '🧑‍💻', key: 'tab_workspace' },
    { id: 'releases', icon: '🚀', key: 'tab_releases' },
    { id: 'admin', icon: '🛡', key: 'tab_admin' },
    { id: 'insights', icon: '🧠', key: 'tab_insights' }
  ];

  el.innerHTML = `
    <div class="rm-wrap">
      <div class="rm-hero">
        <div class="rm-hero-left">
          <div class="rm-hero-icon" aria-hidden="true">🚀</div>
          <div>
            <h1>${esc(t(L, 'title'))}</h1>
            <p>${esc(t(L, 'subtitle'))} • <span style="color:var(--amber)">${esc(t(L, 'internal_only'))}</span></p>
          </div>
        </div>
        <div class="rm-hero-actions">
          <span class="rm-pill-status"><span class="rm-dot"></span> ${esc(t(L, 'online'))}</span>
          <div class="rm-lang-toggle" role="group" aria-label="Language">
            <button type="button" class="rm-lang-btn ${L === 'bn' ? 'active' : ''}" data-rm-lang="bn">বাংলা</button>
            <button type="button" class="rm-lang-btn ${L === 'en' ? 'active' : ''}" data-rm-lang="en">EN</button>
          </div>
          ${(canAdmin && (!d || (d.projects || []).length === 0)) ? `<button type="button" class="btn primary sm" id="rmBootstrapBtn">⚡ ${esc(t(L, 'seed_btn'))}</button>` : ''}
          <button type="button" class="btn sm" id="rmRefreshBtn">↻ ${esc(t(L, 'refresh'))}</button>
        </div>
      </div>

      <div class="rm-tabs" role="tablist">
        ${tabs.map((tb) => `
          <button type="button" class="rm-tab ${rmState.tab === tb.id ? 'active' : ''}" role="tab" data-rm-tab="${tb.id}">
            <span>${tb.icon}</span><span>${esc(t(L, tb.key))}</span>${tb.badge ? `<span class="rm-cl-cnt">${esc(tb.badge)}</span>` : ''}
          </button>
        `).join('')}
      </div>

      <div id="rmTabBody" style="display:flex;flex-direction:column;gap:14px">${bodyHtml}</div>
    </div>
  `;

  bindHandlers();
}

function openProjectModal(existing = null) {
  const L = rmState.lang;
  ctx.openModal(existing ? 'Edit Project' : 'New Project', `
    <form id="rmProjectForm" class="rm-form-grid">
      <div class="field"><label>Name (EN)</label><input name="name" required value="${esc(existing?.name || '')}"></div>
      <div class="field"><label>Name (BN)</label><input name="nameBn" value="${esc(existing?.nameBn || '')}"></div>
      <div class="field"><label>Platform</label><input name="platform" value="${esc(existing?.platform || 'Web')}"></div>
      <div class="field"><label>Target Version</label><input name="targetVersion" value="${esc(existing?.targetVersion || 'v1.2.0')}"></div>
      <div class="field"><label>Status</label>
        <select name="status">
          ${['planning', 'active', 'maintenance', 'completed', 'paused'].map((s) => `<option value="${s}" ${existing?.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Accent Color</label>
        <select name="color">
          ${['cyan', 'green', 'purple', 'amber', 'red'].map((c) => `<option value="${c}" ${existing?.color === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="field rm-form-full"><label>GitHub Repo URL</label><input name="repoUrl" type="url" value="${esc(existing?.repoUrl || 'https://github.com/ADMsHUB/IPTV')}"></div>
      <div class="field rm-form-full"><label>Description</label><textarea name="description" rows="2">${esc(existing?.description || '')}</textarea></div>
      <div class="rm-form-full" style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">
        ${existing && hasCap('roadmap:delete') ? `<button type="button" class="btn danger sm" id="rmDelProjectBtn">${esc(t(L, 'delete'))}</button>` : ''}
        <button type="submit" class="btn primary">${esc(t(L, 'save'))}</button>
      </div>
    </form>
  `);
  document.getElementById('rmProjectForm').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = { id: existing?.id, ...Object.fromEntries(fd.entries()) };
    const res = await ctx.apiFetch('/admin/roadmap/projects/upsert', { method: 'POST', body: payload });
    if (!res.ok) return ctx.toast(res.data?.error || 'Could not save project.');
    ctx.closeModal();
    ctx.toast('Project saved.');
    fetchDashboard({ silent: true });
  };
  document.getElementById('rmDelProjectBtn')?.addEventListener('click', async () => {
    if (!existing?.id || !confirm('Delete this project?')) return;
    const res = await ctx.apiFetch('/admin/roadmap/projects/delete', { method: 'POST', body: { id: existing.id } });
    if (!res.ok) return ctx.toast(res.data?.error || 'Delete failed.');
    ctx.closeModal();
    fetchDashboard({ silent: true });
  });
}

function openItemModal(existing = null, prefill = {}) {
  const L = rmState.lang;
  const projects = rmState.data?.projects || [];
  const allItems = rmState.data?.items || [];
  const sprints = rmState.data?.sprints || [];
  const releases = rmState.data?.releases || [];
  const curDeps = Array.isArray(existing?.dependencies) ? existing.dependencies : [];
  const item = existing || prefill;

  ctx.openModal(existing ? 'Edit Roadmap Item' : 'New Module / Feature / Task', `
    <form id="rmItemForm" class="rm-form-grid">
      <div class="field"><label>Project</label>
        <select name="projectId" required>
          ${projects.map((p) => `<option value="${esc(p.id)}" ${item.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Level</label>
        <select name="level">
          ${['module', 'feature', 'task'].map((lv) => `<option value="${lv}" ${item.level === lv ? 'selected' : ''}>${lv}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Title (EN)</label><input name="title" required value="${esc(item.title || '')}"></div>
      <div class="field"><label>Title (BN)</label><input name="titleBn" value="${esc(item.titleBn || '')}"></div>
      <div class="field"><label>Status</label>
        <select name="status">
          ${['backlog', 'planned', 'in_progress', 'review', 'blocked', 'done'].map((s) => `<option value="${s}" ${item.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Priority</label>
        <select name="priority">
          ${['low', 'medium', 'high', 'critical'].map((p) => `<option value="${p}" ${item.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Progress %</label><input name="progress" type="number" min="0" max="100" value="${esc(item.progress ?? 0)}"></div>
      <div class="field"><label>Story Points</label><input name="points" type="number" min="0" max="100" value="${esc(item.points ?? 3)}"></div>
      <div class="field"><label>Sprint</label>
        <select name="sprintId"><option value="">— None —</option>
          ${sprints.map((s) => `<option value="${esc(s.id)}" ${item.sprintId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Release</label>
        <select name="releaseId"><option value="">— None —</option>
          ${releases.map((r) => `<option value="${esc(r.id)}" ${item.releaseId === r.id ? 'selected' : ''}>${esc(r.version)}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Start Date</label><input name="startDate" type="date" value="${esc(item.startDate || '')}"></div>
      <div class="field"><label>Due Date</label><input name="dueDate" type="date" value="${esc(item.dueDate || '')}"></div>
      <div class="field"><label>Owner Label</label><input name="ownerLabel" value="${esc(item.ownerLabel || rmState.data?.caller?.email || '@ABsUP')}"></div>
      <div class="field"><label>Code Review</label>
        <select name="reviewStatus">
          ${['none', 'pending', 'changes_requested', 'approved', 'merged'].map((rv) => `<option value="${rv}" ${item.reviewStatus === rv ? 'selected' : ''}>${rv}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>GitHub Commit URL</label><input name="githubCommitUrl" type="url" value="${esc(item.githubCommitUrl || '')}"></div>
      <div class="field"><label>GitHub PR URL</label><input name="githubPrUrl" type="url" value="${esc(item.githubPrUrl || '')}"></div>
      <div class="field rm-form-full"><label>Depends On (Hold Ctrl/Cmd to multi-select)</label>
        <select name="dependencies" multiple size="3">
          ${allItems.filter((x) => !existing || x.id !== existing.id).map((x) => `<option value="${esc(x.id)}" ${curDeps.includes(x.id) ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}
        </select>
      </div>
      <div class="field rm-form-full"><label>🔒 Internal-Only Notes (Never Public)</label><textarea name="internalNotes" rows="2">${esc(item.internalNotes || '')}</textarea></div>
      <label class="rm-check-row rm-form-full"><input type="checkbox" name="isBlocker" ${item.isBlocker ? 'checked' : ''}> Flag as Active Blocker</label>
      <div class="rm-form-full" style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px">
        ${existing && hasCap('roadmap:delete') ? `<button type="button" class="btn danger sm" id="rmDelItemBtn">${esc(t(L, 'delete'))}</button>` : ''}
        <button type="submit" class="btn primary">${esc(t(L, 'save'))}</button>
      </div>
    </form>
  `);

  document.getElementById('rmItemForm').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const deps = Array.from(form.querySelector('select[name="dependencies"]').selectedOptions).map((o) => o.value);
    const payload = {
      id: existing?.id,
      ...Object.fromEntries(fd.entries()),
      githubCommitSha: item.githubCommitSha || '',
      dependencies: deps,
      isBlocker: form.querySelector('input[name="isBlocker"]').checked
    };
    const res = await ctx.apiFetch('/admin/roadmap/items/upsert', { method: 'POST', body: payload });
    if (!res.ok) return ctx.toast(res.data?.error || 'Could not save item.');
    ctx.closeModal();
    ctx.toast('Roadmap item saved.');
    fetchDashboard({ silent: true });
  };
  document.getElementById('rmDelItemBtn')?.addEventListener('click', async () => {
    if (!existing?.id || !confirm('Delete this item?')) return;
    const res = await ctx.apiFetch('/admin/roadmap/items/delete', { method: 'POST', body: { id: existing.id } });
    if (!res.ok) return ctx.toast(res.data?.error || 'Delete failed.');
    ctx.closeModal();
    fetchDashboard({ silent: true });
  });
}

function openSprintModal() {
  ctx.openModal('New / Active Sprint', `
    <form id="rmSprintForm" class="rm-form-grid">
      <div class="field rm-form-full"><label>Sprint Name</label><input name="name" required placeholder="Sprint #13 — Casting & Performance"></div>
      <div class="field"><label>Start Date</label><input name="startDate" type="date"></div>
      <div class="field"><label>End Date</label><input name="endDate" type="date"></div>
      <div class="field"><label>Status</label><select name="status"><option value="active">active</option><option value="planned">planned</option><option value="completed">completed</option></select></div>
      <div class="field"><label>Planned Points</label><input name="plannedPoints" type="number" value="35"></div>
      <div class="field rm-form-full"><label>Sprint Goal</label><textarea name="goal" rows="2"></textarea></div>
      <div class="rm-form-full" style="display:flex;justify-content:flex-end"><button type="submit" class="btn primary">Save Sprint</button></div>
    </form>
  `);
  document.getElementById('rmSprintForm').onsubmit = async (e) => {
    e.preventDefault();
    const res = await ctx.apiFetch('/admin/roadmap/sprints/upsert', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) });
    if (!res.ok) return ctx.toast(res.data?.error || 'Sprint save failed.');
    ctx.closeModal();
    ctx.toast('Sprint saved.');
    fetchDashboard({ silent: true });
  };
}

function openReleaseModal(existing = null) {
  const chkText = (existing?.checklist || []).map((c) => `${c.done ? '[x]' : '[ ]'} ${c.label}`).join('\n');
  const rbText = (existing?.rollbackChecklist || []).map((c) => `${c.done ? '[x]' : '[ ]'} ${c.label}`).join('\n');
  ctx.openModal(existing ? `Edit Release ${existing.version}` : 'Plan New Release', `
    <form id="rmRelForm" class="rm-form-grid">
      <div class="field"><label>Version</label><input name="version" required placeholder="v1.3.0" value="${esc(existing?.version || '')}"></div>
      <div class="field"><label>Target Date</label><input name="targetDate" type="date" value="${esc(existing?.targetDate || '')}"></div>
      <div class="field rm-form-full"><label>Title</label><input name="title" required value="${esc(existing?.title || '')}"></div>
      <div class="field"><label>Deploy Status</label>
        <select name="deployStatus">
          ${['idle', 'building', 'testing', 'scanning', 'deploying', 'live', 'rolled_back', 'failed'].map((s) => `<option value="${s}" ${existing?.deployStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Pipeline Stage (1-5)</label><input name="pipelineStage" type="number" min="1" max="5" value="${esc(existing?.pipelineStage ?? 1)}"></div>
      <div class="field rm-form-full"><label>Changelog</label><textarea name="changelog" rows="3">${esc(existing?.changelog || '')}</textarea></div>
      <div class="field"><label>Release Checklist (one per line: [x] or [ ])</label><textarea name="checklistRaw" rows="3">${esc(chkText || '[ ] Tests passed\n[ ] Assets synced')}</textarea></div>
      <div class="field"><label>Rollback Checklist</label><textarea name="rollbackRaw" rows="3">${esc(rbText || '[ ] Previous version tagged\n[ ] Vault snapshot saved')}</textarea></div>
      <label class="rm-check-row rm-form-full"><input type="checkbox" name="rollbackReady" ${existing?.rollbackReady ? 'checked' : ''}> Rollback Readiness Confirmed</label>
      <div class="rm-form-full" style="display:flex;justify-content:flex-end"><button type="submit" class="btn primary">Save Release</button></div>
    </form>
  `);
  const parseLines = (raw) => String(raw || '').split('\n').map((l) => l.trim()).filter(Boolean).map((line, i) => ({
    id: `chk_${i + 1}`,
    done: /^\[x\]/i.test(line),
    label: line.replace(/^\[[ xX]\]\s*/, '')
  }));
  document.getElementById('rmRelForm').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const payload = {
      id: existing?.id,
      version: fd.get('version'),
      title: fd.get('title'),
      targetDate: fd.get('targetDate'),
      status: existing?.status || 'draft',
      deployStatus: fd.get('deployStatus'),
      pipelineStage: Number(fd.get('pipelineStage') || 1),
      changelog: fd.get('changelog'),
      checklist: parseLines(fd.get('checklistRaw')),
      rollbackChecklist: parseLines(fd.get('rollbackRaw')),
      rollbackReady: form.querySelector('input[name="rollbackReady"]').checked
    };
    const res = await ctx.apiFetch('/admin/roadmap/releases/upsert', { method: 'POST', body: payload });
    if (!res.ok) return ctx.toast(res.data?.error || 'Could not save release.');
    ctx.closeModal();
    ctx.toast('Release saved.');
    fetchDashboard({ silent: true });
  };
}

function openIssueModal(existing = null) {
  ctx.openModal(existing ? 'Edit Issue' : 'Report Bug / Issue', `
    <form id="rmIssueForm" class="rm-form-grid">
      <div class="field rm-form-full"><label>Title</label><input name="title" required value="${esc(existing?.title || '')}"></div>
      <div class="field"><label>Severity</label>
        <select name="severity">${['critical', 'high', 'medium', 'low'].map((s) => `<option value="${s}" ${existing?.severity === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </div>
      <div class="field"><label>Status</label>
        <select name="status">${['open', 'investigating', 'in_progress', 'resolved', 'closed'].map((s) => `<option value="${s}" ${existing?.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </div>
      <div class="field rm-form-full"><label>Assignee</label><input name="assigneeLabel" value="${esc(existing?.assigneeLabel || '')}"></div>
      <div class="field rm-form-full"><label>Description</label><textarea name="description" rows="3">${esc(existing?.description || '')}</textarea></div>
      <div class="rm-form-full" style="display:flex;justify-content:flex-end"><button type="submit" class="btn primary">Save Issue</button></div>
    </form>
  `);
  document.getElementById('rmIssueForm').onsubmit = async (e) => {
    e.preventDefault();
    const res = await ctx.apiFetch('/admin/roadmap/issues/upsert', { method: 'POST', body: { id: existing?.id, ...Object.fromEntries(new FormData(e.target).entries()) } });
    if (!res.ok) return ctx.toast(res.data?.error || 'Issue save failed.');
    ctx.closeModal();
    fetchDashboard({ silent: true });
  };
}

function openAnnouncementModal() {
  ctx.openModal('Post Internal Announcement', `
    <form id="rmAnnForm" class="rm-form-grid">
      <div class="field rm-form-full"><label>Title</label><input name="title" required></div>
      <div class="field"><label>Severity</label><select name="severity"><option value="info">info</option><option value="release">release</option><option value="warning">warning</option><option value="critical">critical</option></select></div>
      <label class="rm-check-row"><input type="checkbox" name="sendTelegram" checked> Also send to Telegram</label>
      <div class="field rm-form-full"><label>Message</label><textarea name="message" rows="3" required></textarea></div>
      <div class="rm-form-full" style="display:flex;justify-content:flex-end"><button type="submit" class="btn primary">Publish</button></div>
    </form>
  `);
  document.getElementById('rmAnnForm').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const res = await ctx.apiFetch('/admin/roadmap/announcements/upsert', {
      method: 'POST',
      body: { title: fd.get('title'), message: fd.get('message'), severity: fd.get('severity'), pinned: true, sendTelegram: form.querySelector('input[name="sendTelegram"]').checked }
    });
    if (!res.ok) return ctx.toast(res.data?.error || 'Announcement failed.');
    ctx.closeModal();
    ctx.toast(res.data?.announcement?.telegramSent ? 'Posted & sent to Telegram!' : 'Announcement posted.');
    fetchDashboard({ silent: true });
  };
}

function openChecklistItemModal(item) {
  if (!item) return;
  const L = rmState.lang;
  const projId = rmState.checklist.projectId || '';
  const canVerify = hasCap('roadmap:verify');
  const ov = projId && item.projectStatuses && item.projectStatuses[projId] ? item.projectStatuses[projId] : null;
  const curStatus = ov?.status || item.status || 'not_started';
  const curNotes = ov && typeof ov.notes === 'string' && ov.notes.length ? ov.notes : (item.notes || '');
  const curEv = ov?.evidenceUrl || item.evidenceUrl || '';
  const curOwner = ov?.ownerName || item.ownerName || '';
  const allowedStatuses = canVerify
    ? ['not_started', 'in_progress', 'ready_for_review', 'verified', 'not_applicable']
    : ['not_started', 'in_progress', 'ready_for_review', 'not_applicable'];

  ctx.openModal(`#${item.code} — ${L === 'bn' ? item.titleBn : item.titleEn}`, `
    <form id="rmClForm" class="rm-form-grid">
      <div class="rm-form-full" style="font-size:12.5px;color:#cbd5e1;line-height:1.45">
        <div>${esc(L === 'bn' ? item.summaryBn : item.summaryEn)}</div>
        ${item.cautionNote ? `<div style="margin-top:5px;color:var(--amber);font-size:11.5px">⚠ ${esc(item.cautionNote)}</div>` : ''}
      </div>
      <div class="field"><label>Scope</label>
        <input disabled value="${esc(projId ? (rmState.data?.projects?.find((p) => p.id === projId)?.name || projId) : 'Global ADMxTV')}">
      </div>
      <div class="field"><label>Status ${canVerify ? '' : '(Developer cannot self-verify)'}</label>
        <select name="status">
          ${allowedStatuses.map((s) => `<option value="${s}" ${curStatus === s ? 'selected' : ''}>${esc(t(L, `cl_status_${s}`))}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Owner</label><input name="ownerName" value="${esc(curOwner)}" placeholder="@ABsUP"></div>
      <div class="field"><label>GitHub Evidence URL (https://github.com/…)</label><input name="evidenceUrl" type="url" value="${esc(curEv)}" placeholder="https://github.com/..."></div>
      <div class="field rm-form-full"><label>Implementation Evidence / Notes</label><textarea name="notes" rows="3">${esc(curNotes)}</textarea></div>
      <div class="rm-form-full" style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px">
        <button type="submit" class="btn primary" id="rmClSaveBtn">${esc(t(L, 'save'))}</button>
      </div>
    </form>
  `);

  document.getElementById('rmClForm').onsubmit = async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('rmClSaveBtn');
    if (saveBtn) saveBtn.disabled = true;
    const fd = new FormData(e.target);
    const scrollY = window.scrollY;
    const res = await ctx.apiFetch('/admin/roadmap/checklist/update', {
      method: 'POST',
      body: {
        id: item.id,
        projectId: projId,
        status: fd.get('status'),
        ownerName: fd.get('ownerName'),
        evidenceUrl: fd.get('evidenceUrl'),
        notes: fd.get('notes')
      }
    });
    if (!res.ok) {
      if (saveBtn) saveBtn.disabled = false;
      return ctx.toast(res.data?.error || 'Could not update checklist item.');
    }
    ctx.closeModal();
    ctx.toast(`#${item.code} updated.`);
    await fetchDashboard({ silent: true });
    window.scrollTo({ top: scrollY, behavior: 'auto' });
  };
}

function bindCheckListHandlers(el) {
  const rerenderKeepScroll = () => {
    const y = window.scrollY;
    render();
    window.scrollTo({ top: y, behavior: 'auto' });
  };
  el.querySelector('#rmClProjectSel')?.addEventListener('change', (e) => {
    rmState.checklist.projectId = e.target.value;
    rerenderKeepScroll();
  });
  el.querySelector('#rmClStatusSel')?.addEventListener('change', (e) => {
    rmState.checklist.status = e.target.value;
    rerenderKeepScroll();
  });
  el.querySelector('#rmClGroupSel')?.addEventListener('change', (e) => {
    rmState.checklist.groupBy = e.target.value;
    rerenderKeepScroll();
  });
  el.querySelector('#rmClSearch')?.addEventListener('input', (e) => {
    rmState.checklist.query = e.target.value;
    clearTimeout(window.__rmClSearchT);
    window.__rmClSearchT = setTimeout(() => {
      const y = window.scrollY;
      render();
      const inp = document.getElementById('rmClSearch');
      if (inp) {
        inp.focus();
        const len = inp.value.length;
        inp.setSelectionRange(len, len);
      }
      window.scrollTo({ top: y, behavior: 'auto' });
    }, 300);
  });
  const resetFilters = () => {
    rmState.checklist.phase = '';
    rmState.checklist.category = '';
    rmState.checklist.status = '';
    rmState.checklist.query = '';
    rerenderKeepScroll();
  };
  el.querySelector('#rmClResetFilters')?.addEventListener('click', resetFilters);
  el.querySelector('#rmClResetFiltersEmpty')?.addEventListener('click', resetFilters);

  el.querySelectorAll('[data-cl-phase]').forEach((b) => {
    b.onclick = () => {
      const next = b.dataset.clPhase || '';
      rmState.checklist.phase = rmState.checklist.phase === next ? '' : next;
      rerenderKeepScroll();
    };
  });
  el.querySelectorAll('[data-cl-cat]').forEach((b) => {
    b.onclick = () => {
      rmState.checklist.category = b.dataset.clCat || '';
      rerenderKeepScroll();
    };
  });
  el.querySelector('#rmClBootstrapBtn')?.addEventListener('click', async () => {
    const res = await ctx.apiFetch('/admin/roadmap/checklist/bootstrap', { method: 'POST', body: {} });
    if (!res.ok) return ctx.toast(res.data?.error || 'Checklist seed failed.');
    ctx.toast(`Synced ${res.data?.created || 0} new, preserved ${res.data?.preserved || 0} existing.`);
    fetchDashboard({ silent: true });
  });
  el.querySelector('#rmClAlertBtn')?.addEventListener('click', async () => {
    const res = await ctx.apiFetch('/admin/roadmap/checklist/alert', {
      method: 'POST',
      body: { projectId: rmState.checklist.projectId || '' }
    });
    if (!res.ok) return ctx.toast(res.data?.error || 'Alert failed.');
    ctx.toast(res.data?.telegramSent
      ? `P0 Compliance alert sent (${res.data.p0OpenCount} open).`
      : `Checked: ${res.data?.p0OpenCount ?? 0} P0 open (Telegram unconfigured).`);
  });
  el.querySelector('#rmClExportJsonBtn')?.addEventListener('click', () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      scope: rmState.checklist.projectId || 'global',
      summary: rmState.data?.checklist?.summary || null,
      items: rmState.data?.checklist?.items || []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `admxtv-engineering-checklist-${rmState.checklist.projectId || 'global'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    ctx.toast('CheckList JSON report exported.');
  });
  el.querySelector('#rmClPrintBtn')?.addEventListener('click', () => window.print());

  const items = rmState.data?.checklist?.items || [];
  el.querySelectorAll('[data-cl-edit]').forEach((b) => {
    b.onclick = () => openChecklistItemModal(items.find((x) => x.id === b.dataset.clEdit));
  });
  el.querySelectorAll('[data-cl-verify]').forEach((b) => {
    b.onclick = async () => {
      const scrollY = window.scrollY;
      const res = await ctx.apiFetch('/admin/roadmap/checklist/verify', {
        method: 'POST',
        body: { id: b.dataset.clVerify, action: 'verify', projectId: rmState.checklist.projectId || '' }
      });
      if (!res.ok) return ctx.toast(res.data?.error || 'Verify failed.');
      ctx.toast('Standard verified!');
      await fetchDashboard({ silent: true });
      window.scrollTo({ top: scrollY, behavior: 'auto' });
    };
  });
  el.querySelectorAll('[data-cl-reject]').forEach((b) => {
    b.onclick = async () => {
      const reviewNote = prompt('Reviewer feedback (reason for requesting changes):') || '';
      const scrollY = window.scrollY;
      const res = await ctx.apiFetch('/admin/roadmap/checklist/verify', {
        method: 'POST',
        body: { id: b.dataset.clReject, action: 'reject', reviewNote, projectId: rmState.checklist.projectId || '' }
      });
      if (!res.ok) return ctx.toast(res.data?.error || 'Action failed.');
      ctx.toast('Returned to In Progress.');
      await fetchDashboard({ silent: true });
      window.scrollTo({ top: scrollY, behavior: 'auto' });
    };
  });
}

function bindHandlers() {
  const el = rootEl();
  if (!el) return;
  bindCheckListHandlers(el);

  el.querySelectorAll('[data-rm-lang]').forEach((b) => {
    b.onclick = () => { rmState.lang = b.dataset.rmLang; saveLang(rmState.lang); render(); };
  });
  el.querySelectorAll('[data-rm-tab]').forEach((b) => {
    b.onclick = () => { rmState.tab = b.dataset.rmTab; render(); };
  });
  el.querySelectorAll('[data-rm-jump-tab]').forEach((b) => {
    b.onclick = () => { rmState.tab = b.dataset.rmJumpTab; render(); };
  });
  el.querySelectorAll('[data-rm-jump-view]').forEach((b) => {
    b.onclick = () => { rmState.tab = 'roadmap'; rmState.subView = b.dataset.rmJumpView; render(); };
  });
  el.querySelectorAll('[data-rm-view]').forEach((b) => {
    b.onclick = () => { rmState.subView = b.dataset.rmView; render(); };
  });
  el.querySelectorAll('[data-rm-graph-node]').forEach((n) => {
    n.onclick = () => { rmState.selectedGraphNode = n.dataset.rmGraphNode || ''; render(); };
  });

  el.querySelector('#rmRefreshBtn')?.addEventListener('click', () => fetchDashboard({ force: true }));
  el.querySelector('#rmBootstrapBtn')?.addEventListener('click', async () => {
    const res = await ctx.apiFetch('/admin/roadmap/bootstrap', { method: 'POST', body: {} });
    if (!res.ok) return ctx.toast(res.data?.error || 'Bootstrap failed.');
    ctx.toast('ADMxTV Roadmap workspace initialized!');
    fetchDashboard({ force: true });
  });

  el.querySelector('#rmFilterProject')?.addEventListener('change', (e) => { rmState.filters.projectId = e.target.value; render(); });
  el.querySelector('#rmFilterQuery')?.addEventListener('input', (e) => {
    rmState.filters.query = e.target.value;
    clearTimeout(window.__rmSearchT);
    window.__rmSearchT = setTimeout(() => render(), 220);
  });

  el.querySelector('#rmAddProjectBtn')?.addEventListener('click', () => openProjectModal());
  el.querySelector('#rmAddItemBtn')?.addEventListener('click', () => openItemModal());
  el.querySelector('#rmAddItemBtnWs')?.addEventListener('click', () => openItemModal());
  el.querySelector('#rmAddSprintBtn')?.addEventListener('click', () => openSprintModal());
  el.querySelector('#rmAddReleaseBtn')?.addEventListener('click', () => openReleaseModal());
  el.querySelector('#rmAddIssueBtn')?.addEventListener('click', () => openIssueModal());
  el.querySelector('#rmAddAnnBtn')?.addEventListener('click', () => openAnnouncementModal());

  el.querySelectorAll('[data-rm-edit-project]').forEach((b) => {
    b.onclick = () => openProjectModal((rmState.data?.projects || []).find((x) => x.id === b.dataset.rmEditProject));
  });
  el.querySelectorAll('[data-rm-edit-item]').forEach((b) => {
    b.onclick = () => openItemModal((rmState.data?.items || []).find((x) => x.id === b.dataset.rmEditItem));
  });
  el.querySelectorAll('[data-rm-edit-release]').forEach((b) => {
    b.onclick = () => openReleaseModal((rmState.data?.releases || []).find((x) => x.id === b.dataset.rmEditRelease));
  });
  el.querySelectorAll('[data-rm-open-release]').forEach((b) => {
    b.onclick = () => { rmState.tab = 'releases'; render(); };
  });
  el.querySelectorAll('[data-rm-edit-issue]').forEach((b) => {
    b.onclick = () => openIssueModal((rmState.data?.issues || []).find((x) => x.id === b.dataset.rmEditIssue));
  });
  el.querySelectorAll('[data-rm-link-commit]').forEach((b) => {
    b.onclick = () => openItemModal(null, {
      title: b.dataset.rmLinkMsg || '',
      githubCommitSha: b.dataset.rmLinkCommit || '',
      githubCommitUrl: b.dataset.rmLinkUrl || '',
      status: 'done',
      progress: 100
    });
  });

  el.querySelectorAll('[data-rm-move-item]').forEach((b) => {
    b.onclick = async () => {
      const res = await ctx.apiFetch('/admin/roadmap/items/move', { method: 'POST', body: { id: b.dataset.rmMoveItem, status: b.dataset.rmNextStatus } });
      if (!res.ok) return ctx.toast(res.data?.error || 'Move failed.');
      fetchDashboard({ silent: true });
    };
  });

  el.querySelectorAll('[data-rm-approve-release]').forEach((b) => {
    b.onclick = async () => {
      const note = prompt('Optional approval/review note:') || '';
      const res = await ctx.apiFetch('/admin/roadmap/releases/approval', {
        method: 'POST',
        body: { id: b.dataset.rmApproveRelease, action: b.dataset.rmApproveAct, note }
      });
      if (!res.ok) return ctx.toast(res.data?.error || 'Approval action failed.');
      ctx.toast(`Release updated: ${res.data?.status}`);
      fetchDashboard({ silent: true });
    };
  });

  el.querySelector('#rmDispatchAlertsBtn')?.addEventListener('click', async () => {
    const res = await ctx.apiFetch('/admin/roadmap/alerts/dispatch', { method: 'POST', body: {} });
    ctx.toast(res.data?.telegramSent ? 'Deadline alert sent to Telegram!' : 'Alert checked (Telegram not configured).');
  });

  el.querySelector('#rmVaultBackupBtn')?.addEventListener('click', async () => {
    const res = await ctx.apiFetch('/admin/roadmap/vault-backup', { method: 'POST', body: {} });
    if (!res.ok) return ctx.toast(res.data?.error || 'Backup failed.');
    if (res.data?.payloadJson) {
      const blob = new Blob([res.data.payloadJson], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${res.data.snapshot?.id || 'roadmap-snapshot'}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }
    ctx.toast(res.data?.snapshot?.telegramNotified ? 'Snapshot saved & sent to Vault topic!' : 'Snapshot manifest saved & downloaded.');
    fetchDashboard({ silent: true });
  });

  el.querySelector('#rmGeminiBriefBtn')?.addEventListener('click', async () => {
    const res = await ctx.apiFetch('/admin/roadmap/ai-insights', { method: 'POST', body: { lang: rmState.lang, useGemini: true } });
    if (!res.ok) return ctx.toast(res.data?.error || 'Insights request failed.');
    rmState.gemini = res.data?.gemini || { brief: '' };
    if (!rmState.gemini.usedGemini) {
      ctx.toast('Using zero-cost rule-based insights (GEMINI_API_KEY unset or unavailable).');
    } else {
      ctx.toast('Gemini executive brief ready!');
    }
    render();
  });

  // Kanban Drag & Drop
  let draggedId = '';
  el.querySelectorAll('[data-rm-drag-id]').forEach((card) => {
    card.addEventListener('dragstart', (e) => {
      draggedId = card.dataset.rmDragId;
      e.dataTransfer?.setData('text/plain', draggedId);
    });
  });
  el.querySelectorAll('[data-rm-drop-status]').forEach((col) => {
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drag-over'); });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', async (e) => {
      e.preventDefault();
      col.classList.remove('drag-over');
      const id = draggedId || e.dataTransfer?.getData('text/plain');
      const nextStatus = col.dataset.rmDropStatus;
      if (!id || !nextStatus || !hasCap('roadmap:write')) return;
      const res = await ctx.apiFetch('/admin/roadmap/items/move', { method: 'POST', body: { id, status: nextStatus } });
      if (!res.ok) return ctx.toast(res.data?.error || 'Move failed.');
      ctx.toast(`Moved to ${nextStatus}`);
      fetchDashboard({ silent: true });
    });
  });
}

export function initRoadmap(options) {
  ctx = { ...ctx, ...options };
}

export function onRoadmapShown() {
  if (!rmState.loaded) fetchDashboard();
  else render();
}
