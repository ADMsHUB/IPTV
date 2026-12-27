/**
 * Pure HTML/SVG renderers for the ADMxTV Internal RoadMap & Engineering Control Center.
 * All dynamic strings are strictly escaped; external links allowlist https://github.com/ only.
 */
import { t } from './roadmapI18n.js';

export function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeGhUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' && u.hostname.toLowerCase() === 'github.com') return u.href;
  } catch (_) {}
  return '';
}

function sparkSvg(color, pts) {
  const p = Array.isArray(pts) && pts.length > 1 ? pts : [12, 18, 10, 22, 14, 20, 8, 16];
  const max = Math.max(...p, 1);
  const coords = p.map((v, i) => {
    const x = Math.round((i / (p.length - 1)) * 100);
    const y = Math.round(20 - (v / max) * 16);
    return `${x},${y}`;
  }).join(' ');
  return `<svg class="rm-spark" viewBox="0 0 100 22" preserveAspectRatio="none" aria-hidden="true">
    <polyline fill="none" stroke="${esc(color)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/>
  </svg>`;
}

function healthRingSvg(score) {
  const s = Math.max(0, Math.min(100, Number(score) || 0));
  const r = 62;
  const c = 2 * Math.PI * r;
  const offset = c - (s / 100) * c;
  const stroke = s >= 88 ? '#42d6a4' : s >= 72 ? '#4de2f2' : s >= 55 ? '#f7bd61' : '#ff7185';
  return `<svg width="152" height="152" viewBox="0 0 152 152" aria-label="Health Score ${s}%">
    <circle cx="76" cy="76" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="11"/>
    <circle cx="76" cy="76" r="${r}" fill="none" stroke="${stroke}" stroke-width="11"
      stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
      transform="rotate(-90 76 76)"/>
  </svg>`;
}

function fmtShortDate(iso) {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return String(iso).slice(0, 10);
  try {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(ms));
  } catch (_) {
    return String(iso).slice(0, 10);
  }
}

export function renderOverviewTab(data, lang) {
  const sum = data.summary || {};
  const health = data.health || { score: 0, label: '—', labelBn: '—', subScores: {} };
  const releases = Array.isArray(data.releases) ? data.releases : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];
  const sprints = Array.isArray(data.sprints) ? data.sprints : [];
  const team = Array.isArray(data.team) ? data.team : [];
  const commits = data.external?.roadmap?.recentUpdates || [];
  const alerts = Array.isArray(data.deadlineAlerts) ? data.deadlineAlerts : [];
  const issues = Array.isArray(data.issues) ? data.issues : [];
  const criticalIssuesList = issues.filter((i) => i.severity === 'critical' && !['resolved', 'closed'].includes(i.status));
  const activeSprint = sum.activeSprint;
  const upcomingRel = sum.upcomingRelease;
  const activeSprintItems = activeSprint ? (data.items || []).filter((it) => it.sprintId === activeSprint.id) : [];
  const sprintDonePct = activeSprintItems.length
    ? Math.round((activeSprintItems.filter((it) => it.status === 'done').length / activeSprintItems.length) * 100)
    : (activeSprint && activeSprint.plannedPoints > 0 ? Math.round((activeSprint.completedPoints / activeSprint.plannedPoints) * 100) : 0);

  const stage = upcomingRel ? Number(upcomingRel.pipelineStage || 1) : (releases[0] ? Number(releases[0].pipelineStage || 5) : 1);
  const pipeStages = [
    { key: 'stage_build', icon: '⚙', n: 1 },
    { key: 'stage_test', icon: '✓', n: 2 },
    { key: 'stage_scan', icon: '🛡', n: 3 },
    { key: 'stage_deploy', icon: '🚀', n: 4 },
    { key: 'stage_live', icon: '👑', n: 5 }
  ];

  const sortedReleases = releases.slice().sort((a, b) => String(a.targetDate || a.version).localeCompare(String(b.targetDate || b.version)));
  const timelineNodes = sortedReleases.length > 0 ? sortedReleases.map((r) => `
    <div class="rm-milestone-node" data-rm-open-release="${esc(r.id)}" role="button" tabindex="0">
      <div class="rm-node-orb ${esc(r.status)}">${r.status === 'released' ? '✓' : r.status === 'in_review' ? '⚙' : r.status === 'approved' ? '★' : '🚀'}</div>
      <strong style="font-family:Orbitron,sans-serif;font-size:13px">${esc(r.version)}</strong>
      <span class="rm-badge ${esc(r.status)}">${esc(r.status.replace('_', ' '))}</span>
      <small style="color:var(--muted);font-size:11px">${esc(fmtShortDate(r.targetDate))}</small>
      <span class="rm-node-dot"></span>
    </div>
  `).join('') : `<div class="rm-empty" style="grid-column:1/-1">${esc(t(lang, 'no_data'))}</div>`;

  const sub = health.subScores || {};
  const healthLabel = lang === 'bn' ? (health.labelBn || health.label) : health.label;

  return `
    <div class="rm-kpi-grid">
      <div class="rm-kpi cyan">
        <div class="rm-kpi-label"><span>${esc(t(lang, 'kpi_projects'))}</span><span>📦</span></div>
        <div class="rm-kpi-val">${esc(sum.totalProjects || 0)}</div>
        <div class="rm-kpi-sub">${esc(sum.activeProjects || 0)} active</div>
        ${sparkSvg('#4de2f2', [2, 4, 3, 5, 4, 6, sum.totalProjects || 1])}
      </div>
      <div class="rm-kpi green">
        <div class="rm-kpi-label"><span>${esc(t(lang, 'kpi_progress'))}</span><span>✅</span></div>
        <div class="rm-kpi-val">${esc(sum.overallProgress || 0)}%</div>
        <div class="rm-bar green"><span style="width:${Math.min(100, Number(sum.overallProgress || 0))}%"></span></div>
        <div class="rm-kpi-sub">${esc(sum.completedTasks || 0)} / ${esc(sum.totalItems || 0)} done</div>
      </div>
      <div class="rm-kpi purple">
        <div class="rm-kpi-label"><span>${esc(t(lang, 'kpi_sprint'))}</span><span>⚡</span></div>
        <div class="rm-kpi-val" style="font-size:15px;line-height:1.3">${esc(activeSprint ? activeSprint.name.split('—')[0].trim() : '—')}</div>
        <div class="rm-kpi-sub">${activeSprint ? esc(fmtShortDate(activeSprint.endDate)) : 'No sprint'}</div>
      </div>
      <div class="rm-kpi amber">
        <div class="rm-kpi-label"><span>${esc(t(lang, 'kpi_tasks'))}</span><span>📋</span></div>
        <div class="rm-kpi-val">${esc(sum.pendingTasks || 0)}</div>
        <div class="rm-kpi-sub">${esc(sum.blockerCount || 0)} ${esc(t(lang, 'blocker').toLowerCase())}</div>
        ${sparkSvg('#f7bd61', [8, 12, 9, 14, 11, 13, Math.max(2, sum.pendingTasks || 0)])}
      </div>
      <div class="rm-kpi red">
        <div class="rm-kpi-label"><span>${esc(t(lang, 'kpi_issues'))}</span><span>⚠</span></div>
        <div class="rm-kpi-val">${esc(sum.criticalIssues || 0)}</div>
        <div class="rm-kpi-sub">${esc(sum.overdueCount || 0)} ${esc(t(lang, 'overdue').toLowerCase())}</div>
        ${sparkSvg('#ff7185', [5, 4, 6, 3, 2, Math.max(1, sum.criticalIssues || 0)])}
      </div>
      <div class="rm-kpi green">
        <div class="rm-kpi-label"><span>${esc(t(lang, 'kpi_release'))}</span><span>🚀</span></div>
        <div class="rm-kpi-val" style="font-size:19px">${esc(upcomingRel ? upcomingRel.version : (data.external?.status?.latestTag || '—'))}</div>
        <div class="rm-kpi-sub">${upcomingRel ? esc(fmtShortDate(upcomingRel.targetDate)) : 'Live'}</div>
      </div>
    </div>

    <div class="rm-main-split">
      <div class="rm-card">
        <div class="rm-card-head">
          <div>
            <h3 class="rm-card-title">🎯 ${esc(t(lang, 'timeline_title'))}</h3>
            <p class="rm-card-sub">${esc(t(lang, 'timeline_sub'))}</p>
          </div>
          <div class="rm-view-switch">
            <button type="button" class="rm-view-btn active" data-rm-jump-view="timeline">${esc(t(lang, 'view_timeline'))}</button>
            <button type="button" class="rm-view-btn" data-rm-jump-view="kanban">${esc(t(lang, 'view_kanban'))}</button>
            <button type="button" class="rm-view-btn" data-rm-jump-view="gantt">${esc(t(lang, 'view_gantt'))}</button>
            <button type="button" class="rm-view-btn" data-rm-jump-view="graph">${esc(t(lang, 'view_graph'))}</button>
          </div>
        </div>
        <div class="rm-timeline-ribbon">${timelineNodes}</div>
      </div>

      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">💓 ${esc(t(lang, 'health_title'))}</h3>
        </div>
        <div class="rm-health-ring-wrap">
          ${healthRingSvg(health.score)}
          <div class="rm-health-center">
            <div class="rm-health-score">${esc(health.score)}%</div>
            <div class="rm-health-label">${esc(healthLabel)}</div>
          </div>
        </div>
        <div class="rm-health-list">
          <div class="rm-health-row"><span>${esc(t(lang, 'health_services'))}</span><strong style="color:var(--green)">${esc(sub.services ?? 0)}%</strong></div>
          <div class="rm-health-row"><span>${esc(t(lang, 'health_deploys'))}</span><strong style="color:var(--cyan)">${esc(sub.deployments ?? 0)}%</strong></div>
          <div class="rm-health-row"><span>${esc(t(lang, 'health_perf'))}</span><strong style="color:var(--purple)">${esc(sub.performance ?? 0)}%</strong></div>
          <div class="rm-health-row"><span>${esc(t(lang, 'health_security'))}</span><strong style="color:var(--amber)">${esc(sub.security ?? 0)}%</strong></div>
        </div>
      </div>
    </div>

    <div class="rm-grid-3">
      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">⚡ ${esc(t(lang, 'active_sprints'))}</h3>
          <button type="button" class="btn sm" data-rm-jump-tab="roadmap">View →</button>
        </div>
        ${activeSprint ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <strong>${esc(activeSprint.name)}</strong>
            <span class="rm-badge cyan">${esc(activeSprint.status)}</span>
          </div>
          <p class="rm-card-sub">${esc(activeSprint.goal || '')}</p>
          <div class="rm-bar"><span style="width:${sprintDonePct}%"></span></div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted)">
            <span>📅 ${esc(fmtShortDate(activeSprint.endDate))}</span>
            <span><strong style="color:#fff">${sprintDonePct}%</strong> (${activeSprintItems.length} tasks)</span>
          </div>
        ` : `<div class="rm-empty">${esc(t(lang, 'no_data'))}</div>`}
        ${sprints.length > 1 ? `<small style="color:var(--muted)">${sprints.length} total sprints tracked</small>` : ''}
      </div>

      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">🧩 ${esc(t(lang, 'dev_projects'))}</h3>
          <button type="button" class="btn sm" data-rm-jump-tab="roadmap">View →</button>
        </div>
        <div class="rm-list">
          ${projects.length ? projects.slice(0, 5).map((p) => {
            const pName = lang === 'bn' && p.nameBn ? p.nameBn : p.name;
            const barCls = p.color === 'green' ? 'green' : p.color === 'amber' ? 'amber' : p.color === 'red' ? 'red' : '';
            return `
              <div style="display:flex;flex-direction:column;gap:4px">
                <div style="display:flex;justify-content:space-between;font-size:12.5px">
                  <span><strong>${esc(pName)}</strong> <small style="color:var(--muted)">(${esc(p.platform)})</small></span>
                  <strong style="color:var(--cyan)">${esc(p.progress || 0)}%</strong>
                </div>
                <div class="rm-bar ${barCls}"><span style="width:${esc(p.progress || 0)}%"></span></div>
              </div>
            `;
          }).join('') : `<div class="rm-empty">${esc(t(lang, 'no_data'))}</div>`}
        </div>
      </div>

      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">📈 ${esc(t(lang, 'recent_activity'))}</h3>
          <button type="button" class="btn sm" data-rm-jump-tab="workspace">Git →</button>
        </div>
        <div class="rm-list">
          ${commits.length ? commits.slice(0, 4).map((c) => {
            const url = safeGhUrl(c.url);
            return `
              <div class="rm-list-row" style="padding:8px 10px">
                <div style="min-width:0;flex:1">
                  <div style="font-size:12.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.message)}</div>
                  <small style="color:var(--muted)">${esc(c.author || 'ABsUP')} • ${esc(fmtShortDate(c.date))}</small>
                </div>
                ${url ? `<a class="rm-mono-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(c.shortSha)}</a>` : `<span class="rm-badge">${esc(c.shortSha)}</span>`}
              </div>
            `;
          }).join('') : `<div class="rm-empty">No synced commits yet.</div>`}
        </div>
      </div>
    </div>

    <div class="rm-grid-3">
      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">🚀 ${esc(t(lang, 'release_pipeline'))}</h3>
          <span class="rm-badge purple">${esc(upcomingRel ? upcomingRel.version : 'IDLE')}</span>
        </div>
        <div class="rm-pipeline">
          ${pipeStages.map((st) => {
            const cls = st.n < stage ? 'done' : st.n === stage ? (stage === 5 ? 'live' : 'active') : '';
            return `<div class="rm-pipe-step ${cls}">
              <div class="rm-pipe-circle">${st.n < stage ? '✓' : esc(st.icon)}</div>
              <span>${esc(t(lang, st.key))}</span>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">👥 ${esc(t(lang, 'team_overview'))}</h3>
          <span class="rm-badge cyan">${team.length}</span>
        </div>
        <div class="rm-team-grid">
          ${team.length ? team.slice(0, 6).map((m) => `
            <div class="rm-team-card">
              <div class="rm-avatar-ring">${esc((m.label || 'AD').slice(0, 2).toUpperCase())}</div>
              <strong style="font-size:12px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.label)}</strong>
              <span class="rm-badge ${m.role === 'owner' ? 'purple' : m.role === 'developer' ? 'cyan' : m.role === 'admin' ? 'green' : ''}">${esc(m.role)}</span>
            </div>
          `).join('') : `<div class="rm-empty" style="grid-column:1/-1">Add staff in Admin &amp; Roles.</div>`}
        </div>
      </div>

      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">🔔 ${esc(t(lang, 'system_alerts'))}</h3>
          <button type="button" class="btn sm" id="rmDispatchAlertsBtn">${esc(t(lang, 'dispatch_alerts'))}</button>
        </div>
        <div class="rm-list">
          ${criticalIssuesList.slice(0, 2).map((iss) => `
            <div class="rm-list-row" style="border-color:rgba(255,113,133,0.45)">
              <span style="font-size:12px"><strong>${esc(iss.title)}</strong></span>
              <span class="rm-badge red">CRITICAL</span>
            </div>
          `).join('')}
          ${alerts.slice(0, 3).map((a) => `
            <div class="rm-list-row">
              <span style="font-size:12px">${esc(a.title)} <small style="color:var(--muted)">(${esc(a.dueDate)})</small></span>
              <span class="rm-badge ${a.kind === 'overdue' ? 'red' : 'amber'}">${esc(t(lang, a.kind))}</span>
            </div>
          `).join('')}
          ${(criticalIssuesList.length === 0 && alerts.length === 0) ? `
            <div class="rm-list-row" style="border-color:rgba(66,214,164,0.35)">
              <span style="font-size:12.5px;color:var(--green)">✓ ${esc(t(lang, 'online'))}</span>
              <span class="rm-badge green">OK</span>
            </div>
          ` : ''}
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted);padding-top:4px;border-top:1px solid rgba(255,255,255,0.06)">
          <span>${esc(t(lang, 'commits'))}: <strong style="color:#fff">${commits.length}</strong></span>
          <span>${esc(t(lang, 'open_reviews'))}: <strong style="color:var(--amber)">${esc(sum.openReviews || 0)}</strong></span>
          <span>${esc(t(lang, 'deploys'))}: <strong style="color:var(--green)">${releases.length}</strong></span>
        </div>
      </div>
    </div>
  `;
}

export function renderRoadmapTab(data, lang, subView, selectedGraphNode, filters, canWrite) {
  const projects = Array.isArray(data.projects) ? data.projects : [];
  const items = Array.isArray(data.items) ? data.items : [];
  const pMap = new Map(projects.map((p) => [p.id, p]));
  const effPct = data.itemProgressMap || {};

  const filtered = items.filter((it) => {
    if (filters.projectId && it.projectId !== filters.projectId) return false;
    if (filters.query) {
      const q = filters.query.toLowerCase();
      if (!`${it.title} ${it.titleBn || ''} ${it.ownerLabel || ''} ${it.level}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  let viewHtml = '';
  if (subView === 'kanban') {
    const cols = ['backlog', 'planned', 'in_progress', 'review', 'done'];
    const blockedItems = filtered.filter((it) => it.status === 'blocked');
    viewHtml = `
      <div class="rm-kanban">
        ${cols.map((status) => {
          const cards = status === 'backlog'
            ? [...filtered.filter((it) => it.status === 'backlog'), ...blockedItems]
            : filtered.filter((it) => it.status === status);
          return `
            <div class="rm-kcol" data-rm-drop-status="${status}">
              <div class="rm-kcol-head">
                <span>${esc(t(lang, `status_${status}`))}</span>
                <span class="rm-badge">${cards.length}</span>
              </div>
              ${cards.map((it) => {
                const prj = pMap.get(it.projectId);
                const pct = effPct[it.id] !== undefined ? effPct[it.id] : (it.progress || 0);
                return `
                  <div class="rm-kcard ${it.isBlocker || it.status === 'blocked' ? 'is-blocker' : ''}" draggable="${canWrite ? 'true' : 'false'}" data-rm-drag-id="${esc(it.id)}">
                    <div class="rm-kcard-meta">
                      <span class="rm-badge ${it.priority === 'critical' ? 'red' : it.priority === 'high' ? 'amber' : 'cyan'}">${esc(it.level)}</span>
                      <span class="rm-badge ${it.isBlocker ? 'red' : ''}">${it.isBlocker ? esc(t(lang, 'blocker')) : `${pct}%`}</span>
                    </div>
                    <h4 class="rm-kcard-title">${esc(lang === 'bn' && it.titleBn ? it.titleBn : it.title)}</h4>
                    <div class="rm-kcard-meta">
                      <span>${esc(prj ? prj.name : it.projectId)}</span>
                      <span>${esc(it.dueDate || '—')}</span>
                    </div>
                    ${it.internalNotes ? `<small style="color:var(--amber);font-size:10.5px">🔒 ${esc(it.internalNotes.slice(0, 60))}</small>` : ''}
                    ${canWrite ? `
                      <div class="rm-kcard-actions">
                        <button type="button" class="btn sm" data-rm-edit-item="${esc(it.id)}">${esc(t(lang, 'edit'))}</button>
                        ${status !== 'done' ? `<button type="button" class="btn sm" data-rm-move-item="${esc(it.id)}" data-rm-next-status="done">✓</button>` : ''}
                        ${status !== 'in_progress' && status !== 'done' ? `<button type="button" class="btn sm" data-rm-move-item="${esc(it.id)}" data-rm-next-status="in_progress">→</button>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else if (subView === 'gantt') {
    const dated = filtered.filter((it) => it.startDate || it.dueDate);
    const minMs = dated.length
      ? Math.min(...dated.map((it) => Date.parse(`${it.startDate || it.dueDate}T00:00:00Z`))) - 2 * 86400000
      : Date.now() - 7 * 86400000;
    const maxMs = dated.length
      ? Math.max(...dated.map((it) => Date.parse(`${it.dueDate || it.startDate}T00:00:00Z`))) + 4 * 86400000
      : Date.now() + 21 * 86400000;
    const span = Math.max(7 * 86400000, maxMs - minMs);

    viewHtml = `
      <div class="rm-gantt-wrap">
        ${dated.length ? dated.map((it) => {
          const sMs = Date.parse(`${it.startDate || it.dueDate}T00:00:00Z`);
          const eMs = Math.max(sMs + 86400000, Date.parse(`${it.dueDate || it.startDate}T00:00:00Z`));
          const left = Math.max(0, Math.min(95, ((sMs - minMs) / span) * 100));
          const width = Math.max(6, Math.min(100 - left, ((eMs - sMs) / span) * 100));
          const cls = it.status === 'done' ? 'done' : (it.isBlocker || it.status === 'blocked' ? 'blocked' : '');
          return `
            <div class="rm-gantt-row">
              <div style="min-width:0">
                <div style="font-size:12.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.title)}</div>
                <small style="color:var(--muted)">${esc(it.startDate || '—')} → ${esc(it.dueDate || '—')}</small>
              </div>
              <div class="rm-gantt-track">
                <div class="rm-gantt-bar ${cls}" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%" data-rm-edit-item="${esc(it.id)}" title="${esc(it.title)} (${esc(effPct[it.id] ?? it.progress ?? 0)}%)">
                  ${esc(effPct[it.id] ?? it.progress ?? 0)}% ${it.dependencies?.length ? `⛓${it.dependencies.length}` : ''}
                </div>
              </div>
            </div>
          `;
        }).join('') : `<div class="rm-empty">Add start/due dates to roadmap items to visualize the Gantt chart.</div>`}
      </div>
    `;
  } else if (subView === 'graph') {
    const nodes = filtered.slice(0, 24);
    const idSet = new Set(nodes.map((n) => n.id));
    const colW = 220;
    const rowH = 82;
    const cols = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(nodes.length || 1))));
    const pos = new Map();
    nodes.forEach((n, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      pos.set(n.id, { x: 24 + c * colW, y: 24 + r * rowH });
    });
    const svgW = Math.max(520, cols * colW + 40);
    const svgH = Math.max(260, Math.ceil(nodes.length / cols) * rowH + 40);

    const edges = [];
    for (const n of nodes) {
      for (const dep of (Array.isArray(n.dependencies) ? n.dependencies : [])) {
        if (idSet.has(dep)) edges.push({ from: dep, to: n.id });
      }
    }
    const connected = new Set();
    if (selectedGraphNode) {
      connected.add(selectedGraphNode);
      for (const e of edges) {
        if (e.from === selectedGraphNode || e.to === selectedGraphNode) {
          connected.add(e.from);
          connected.add(e.to);
        }
      }
    }

    viewHtml = `
      <div class="rm-graph-wrap">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;color:var(--muted)">
          <span>Click any node to highlight upstream &amp; downstream dependencies (${edges.length} links)</span>
          ${selectedGraphNode ? `<button type="button" class="btn sm" data-rm-graph-node="">Clear focus</button>` : ''}
        </div>
        ${nodes.length ? `
          <svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="Dependency graph">
            <defs>
              <marker id="rmArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#4de2f2"/>
              </marker>
            </defs>
            ${edges.map((e) => {
              const a = pos.get(e.from);
              const b = pos.get(e.to);
              const hot = selectedGraphNode && (e.from === selectedGraphNode || e.to === selectedGraphNode);
              const dim = selectedGraphNode && !hot;
              return `<path class="rm-graph-edge ${hot ? 'hot' : ''} ${dim ? 'dimmed' : ''}" d="M${a.x + 172},${a.y + 26} C${a.x + 200},${a.y + 26} ${b.x - 28},${b.y + 26} ${b.x},${b.y + 26}" fill="none" stroke="rgba(148,163,184,0.45)" stroke-width="1.8" marker-end="url(#rmArrow)"/>`;
            }).join('')}
            ${nodes.map((n) => {
              const p = pos.get(n.id);
              const dim = selectedGraphNode && !connected.has(n.id);
              const stroke = n.id === selectedGraphNode ? '#4de2f2' : n.isBlocker ? '#ff7185' : n.status === 'done' ? '#42d6a4' : '#3b587e';
              return `
                <g class="rm-graph-node ${dim ? 'dimmed' : ''}" data-rm-graph-node="${esc(n.id)}" transform="translate(${p.x},${p.y})">
                  <rect width="172" height="52" rx="11" fill="#10203a" stroke="${stroke}" stroke-width="1.8"/>
                  <text x="10" y="21" fill="#f8fbff" font-size="11.5" font-weight="700">${esc(n.title.slice(0, 22))}</text>
                  <text x="10" y="39" fill="#8294ad" font-size="10">${esc(n.level.toUpperCase())} • ${esc(n.status)} • ${esc(effPct[n.id] ?? n.progress ?? 0)}%</text>
                </g>
              `;
            }).join('')}
          </svg>
        ` : `<div class="rm-empty">${esc(t(lang, 'no_data'))}</div>`}
      </div>
    `;
  } else {
    // Hierarchical Timeline Tree (Project -> Module -> Feature -> Task)
    viewHtml = projects.length ? projects
      .filter((p) => !filters.projectId || p.id === filters.projectId)
      .map((p) => {
        const pItems = filtered.filter((it) => it.projectId === p.id);
        return `
          <div class="rm-card">
            <div class="rm-card-head">
              <div>
                <h3 class="rm-card-title">📦 ${esc(lang === 'bn' && p.nameBn ? p.nameBn : p.name)} <span class="rm-badge cyan">${esc(p.platform)}</span></h3>
                <p class="rm-card-sub">${esc(p.description || '')} • ${esc(p.targetVersion || '')}</p>
              </div>
              <div style="display:flex;align-items:center;gap:8px">
                <strong style="font-family:Orbitron,sans-serif;color:var(--cyan)">${esc(p.progress || 0)}%</strong>
                ${canWrite ? `<button type="button" class="btn sm" data-rm-edit-project="${esc(p.id)}">${esc(t(lang, 'edit'))}</button>` : ''}
              </div>
            </div>
            <div class="rm-bar"><span style="width:${esc(p.progress || 0)}%"></span></div>
            <div class="rm-list">
              ${pItems.length ? pItems.map((it) => {
                const indent = it.level === 'task' ? 'margin-left:22px' : it.level === 'feature' ? 'margin-left:10px' : '';
                const pct = effPct[it.id] !== undefined ? effPct[it.id] : (it.progress || 0);
                return `
                  <div class="rm-list-row" style="${indent}">
                    <div style="display:flex;flex-direction:column;gap:3px;min-width:0;flex:1">
                      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">
                        <span class="rm-badge">${esc(it.level)}</span>
                        <strong>${esc(lang === 'bn' && it.titleBn ? it.titleBn : it.title)}</strong>
                        <span class="rm-badge ${esc(it.status)}">${esc(it.status)}</span>
                        ${it.isBlocker ? `<span class="rm-badge red">${esc(t(lang, 'blocker'))}</span>` : ''}
                      </div>
                      <small style="color:var(--muted)">${esc(it.ownerLabel || 'Unassigned')} • Due: ${esc(it.dueDate || '—')} • Risk: ${esc(it.risk)} ${it.dependencies?.length ? `• Deps: ${it.dependencies.length}` : ''}</small>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px">
                      <strong>${pct}%</strong>
                      ${canWrite ? `<button type="button" class="btn sm" data-rm-edit-item="${esc(it.id)}">${esc(t(lang, 'edit'))}</button>` : ''}
                    </div>
                  </div>
                `;
              }).join('') : `<small style="color:var(--muted)">No modules or tasks under this project yet.</small>`}
            </div>
          </div>
        `;
      }).join('') : `<div class="rm-empty">${esc(t(lang, 'no_data'))}</div>`;
  }

  return `
    <div class="rm-card">
      <div class="rm-card-head">
        <div class="rm-view-switch">
          <button type="button" class="rm-view-btn ${subView === 'timeline' ? 'active' : ''}" data-rm-view="timeline">${esc(t(lang, 'view_timeline'))}</button>
          <button type="button" class="rm-view-btn ${subView === 'kanban' ? 'active' : ''}" data-rm-view="kanban">${esc(t(lang, 'view_kanban'))}</button>
          <button type="button" class="rm-view-btn ${subView === 'gantt' ? 'active' : ''}" data-rm-view="gantt">${esc(t(lang, 'view_gantt'))}</button>
          <button type="button" class="rm-view-btn ${subView === 'graph' ? 'active' : ''}" data-rm-view="graph">${esc(t(lang, 'view_graph'))}</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
          <select id="rmFilterProject" class="btn sm" style="min-height:38px">
            <option value="">All Projects</option>
            ${projects.map((p) => `<option value="${esc(p.id)}" ${filters.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
          <input id="rmFilterQuery" type="search" placeholder="Search…" value="${esc(filters.query || '')}" style="min-height:38px;padding:0 10px;border-radius:9px;border:1px solid var(--line);background:#0a1425;color:#fff;font-size:12.5px">
          ${canWrite ? `
            <button type="button" class="btn sm" id="rmAddProjectBtn">${esc(t(lang, 'add_project'))}</button>
            <button type="button" class="btn primary sm" id="rmAddItemBtn">${esc(t(lang, 'add_item'))}</button>
            <button type="button" class="btn sm" id="rmAddSprintBtn">${esc(t(lang, 'add_sprint'))}</button>
          ` : ''}
        </div>
      </div>
    </div>
    ${viewHtml}
  `;
}

export function renderWorkspaceTab(data, lang, canWrite, canIssues) {
  const items = Array.isArray(data.items) ? data.items : [];
  const issues = Array.isArray(data.issues) ? data.issues : [];
  const commits = data.external?.roadmap?.recentUpdates || [];

  return `
    <div class="rm-grid-2">
      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">🧑‍💻 Ownership, PRs &amp; Code Review</h3>
          ${canWrite ? `<button type="button" class="btn sm primary" id="rmAddItemBtnWs">${esc(t(lang, 'add_item'))}</button>` : ''}
        </div>
        <div class="rm-table-wrap">
          <table class="rm-table">
            <thead><tr><th>Item</th><th>Owner</th><th>Review</th><th>GitHub</th></tr></thead>
            <tbody>
              ${items.length ? items.map((it) => {
                const prUrl = safeGhUrl(it.githubPrUrl);
                const cUrl = safeGhUrl(it.githubCommitUrl);
                return `<tr>
                  <td><strong>${esc(it.title)}</strong><br><small style="color:var(--muted)">${esc(it.githubBranch || 'AB')}</small></td>
                  <td>${esc(it.ownerLabel || '—')}</td>
                  <td><span class="rm-badge ${it.reviewStatus === 'approved' || it.reviewStatus === 'merged' ? 'green' : it.reviewStatus === 'changes_requested' ? 'red' : 'amber'}">${esc(it.reviewStatus || 'none')}</span></td>
                  <td>
                    ${prUrl ? `<a class="rm-mono-link" href="${esc(prUrl)}" target="_blank" rel="noopener noreferrer">PR ↗</a> ` : ''}
                    ${cUrl ? `<a class="rm-mono-link" href="${esc(cUrl)}" target="_blank" rel="noopener noreferrer">${esc((it.githubCommitSha || 'commit').slice(0, 7))}</a>` : ''}
                    ${canWrite ? `<button type="button" class="btn sm" data-rm-edit-item="${esc(it.id)}">${esc(t(lang, 'edit'))}</button>` : ''}
                  </td>
                </tr>`;
              }).join('') : `<tr><td colspan="4" style="color:var(--muted)">No items assigned yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">🐛 ${esc(t(lang, 'issues_title'))}</h3>
          ${canIssues ? `<button type="button" class="btn sm danger" id="rmAddIssueBtn">${esc(t(lang, 'add_issue'))}</button>` : ''}
        </div>
        <div class="rm-list">
          ${issues.length ? issues.map((iss) => `
            <div class="rm-list-row">
              <div style="min-width:0;flex:1">
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                  <span class="rm-badge ${iss.severity === 'critical' ? 'red' : iss.severity === 'high' ? 'amber' : 'cyan'}">${esc(iss.severity)}</span>
                  <strong>${esc(iss.title)}</strong>
                </div>
                <small style="color:var(--muted)">${esc(iss.status)} • ${esc(iss.assigneeLabel || 'Unassigned')}</small>
              </div>
              ${canIssues ? `<button type="button" class="btn sm" data-rm-edit-issue="${esc(iss.id)}">${esc(t(lang, 'edit'))}</button>` : ''}
            </div>
          `).join('') : `<div class="rm-empty">Zero open issues logged.</div>`}
        </div>
      </div>
    </div>

    <div class="rm-card">
      <div class="rm-card-head">
        <h3 class="rm-card-title">🔗 ${esc(t(lang, 'github_feed'))}</h3>
        <span class="rm-badge cyan">${esc(data.external?.roadmap?.branch || 'AB')}</span>
      </div>
      <div class="rm-list">
        ${commits.length ? commits.slice(0, 12).map((c) => {
          const url = safeGhUrl(c.url);
          return `
            <div class="rm-list-row">
              <div style="min-width:0;flex:1">
                <strong>${esc(c.message)}</strong>
                <div style="font-size:11.5px;color:var(--muted)">${esc(c.author || 'ABsUP')} • ${esc(fmtShortDate(c.date))} • +${esc(c.additions || 0)} / -${esc(c.deletions || 0)}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center">
                ${url ? `<a class="rm-mono-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(c.shortSha)} ↗</a>` : ''}
                ${canWrite ? `<button type="button" class="btn sm" data-rm-link-commit="${esc(c.shortSha)}" data-rm-link-url="${esc(url)}" data-rm-link-msg="${esc(c.message)}">Link Task</button>` : ''}
              </div>
            </div>
          `;
        }).join('') : `<div class="rm-empty">No synced GitHub commits available.</div>`}
      </div>
    </div>
  `;
}

export function renderReleasesTab(data, lang, canSubmit, canApprove) {
  const releases = Array.isArray(data.releases) ? data.releases : [];
  return `
    <div class="rm-card">
      <div class="rm-card-head">
        <div>
          <h3 class="rm-card-title">🚀 Release Engineering &amp; Approval Pipeline</h3>
          <p class="rm-card-sub">Live deploy status, interactive checklists, rollback readiness &amp; sign-off workflow.</p>
        </div>
        ${canSubmit ? `<button type="button" class="btn primary sm" id="rmAddReleaseBtn">${esc(t(lang, 'add_release'))}</button>` : ''}
      </div>
    </div>
    <div class="rm-grid-2">
      ${releases.length ? releases.map((r) => {
        const chk = Array.isArray(r.checklist) ? r.checklist : [];
        const rb = Array.isArray(r.rollbackChecklist) ? r.rollbackChecklist : [];
        const chkDone = chk.filter((c) => c.done).length;
        const rbDone = rb.filter((c) => c.done).length;
        return `
          <div class="rm-card">
            <div class="rm-card-head">
              <div>
                <h3 class="rm-card-title"><span style="font-family:Orbitron,sans-serif">${esc(r.version)}</span> — ${esc(r.title)}</h3>
                <p class="rm-card-sub">Target: ${esc(fmtShortDate(r.targetDate))} • Deploy: <strong>${esc(r.deployStatus)}</strong></p>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <span class="rm-badge ${esc(r.status)}">${esc(r.status.replace('_', ' '))}</span>
                <span class="rm-badge ${r.rollbackReady ? 'green' : 'amber'}">${esc(t(lang, r.rollbackReady ? 'rollback_ready' : 'rollback_pending'))}</span>
              </div>
            </div>
            <p style="margin:0;font-size:12.5px;color:#cbd5e1;white-space:pre-line">${esc(r.changelog || 'No changelog notes yet.')}</p>
            <div style="font-size:12px;color:var(--muted)">
              ✅ ${esc(t(lang, 'checklist'))}: <strong>${chkDone}/${chk.length}</strong> &nbsp;|&nbsp;
              🛟 ${esc(t(lang, 'rollback_checklist'))}: <strong>${rbDone}/${rb.length}</strong>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${canSubmit ? `<button type="button" class="btn sm" data-rm-edit-release="${esc(r.id)}">${esc(t(lang, 'edit'))}</button>` : ''}
              ${canSubmit && (r.status === 'draft' || r.status === 'rejected') ? `<button type="button" class="btn sm" data-rm-approve-release="${esc(r.id)}" data-rm-approve-act="submit">${esc(t(lang, 'approval_submit'))}</button>` : ''}
              ${canApprove && r.status === 'in_review' ? `
                <button type="button" class="btn primary sm" data-rm-approve-release="${esc(r.id)}" data-rm-approve-act="approve">${esc(t(lang, 'approval_approve'))}</button>
                <button type="button" class="btn danger sm" data-rm-approve-release="${esc(r.id)}" data-rm-approve-act="reject">${esc(t(lang, 'approval_reject'))}</button>
              ` : ''}
              ${canApprove && r.status === 'approved' ? `<button type="button" class="btn primary sm" data-rm-approve-release="${esc(r.id)}" data-rm-approve-act="mark_live">${esc(t(lang, 'approval_live'))}</button>` : ''}
            </div>
          </div>
        `;
      }).join('') : `<div class="rm-empty" style="grid-column:1/-1">${esc(t(lang, 'no_data'))}</div>`}
    </div>
  `;
}

export function renderAdminVaultTab(data, lang, caps) {
  const canAnnounce = caps.includes('roadmap:announce');
  const canVault = caps.includes('roadmap:vault');
  const anns = Array.isArray(data.announcements) ? data.announcements : [];
  const audits = Array.isArray(data.auditLogs) ? data.auditLogs : [];
  const snaps = Array.isArray(data.snapshots) ? data.snapshots : [];

  const matrix = [
    ['roadmap:read', '✓', '✓', '✓', '✓', '✓'],
    ['roadmap:write (Tasks / DnD / Sprints)', '—', '✓', '—', '✓', '✓'],
    ['roadmap:issues (Bug Tracker)', '—', '✓', '—', '✓', '✓'],
    ['roadmap:submit_release', '—', '✓', '—', '✓', '✓'],
    ['roadmap:approve (Release Sign-off)', '—', '—', '—', '✓', '✓'],
    ['roadmap:announce (Telegram Notice)', '—', '—', '✓', '✓', '✓'],
    ['roadmap:vault (Encrypted Snapshot)', '—', '—', '—', '✓', '✓'],
    ['admin:roles (Assign Roles)', '—', '—', '—', '—', '✓']
  ];

  return `
    <div class="rm-grid-2">
      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">📢 ${esc(t(lang, 'announcements_title'))}</h3>
          ${canAnnounce ? `<button type="button" class="btn primary sm" id="rmAddAnnBtn">${esc(t(lang, 'add_announcement'))}</button>` : ''}
        </div>
        <div class="rm-list">
          ${anns.length ? anns.map((a) => `
            <div class="rm-list-row">
              <div style="flex:1;min-width:0">
                <div style="display:flex;gap:6px;align-items:center">
                  <span class="rm-badge ${a.severity === 'critical' ? 'red' : a.severity === 'release' ? 'purple' : 'cyan'}">${esc(a.severity)}</span>
                  <strong>${esc(a.title)}</strong>
                  ${a.telegramSent ? `<span class="rm-badge green">TG</span>` : ''}
                </div>
                <p class="rm-card-sub" style="margin-top:4px">${esc(a.message)}</p>
              </div>
            </div>
          `).join('') : `<div class="rm-empty">No internal announcements posted yet.</div>`}
        </div>
      </div>

      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">🛡 ${esc(t(lang, 'vault_title'))}</h3>
          ${canVault ? `<button type="button" class="btn primary sm" id="rmVaultBackupBtn">${esc(t(lang, 'vault_backup'))}</button>` : ''}
        </div>
        <p class="rm-card-sub">Saves a SHA-256 verified snapshot manifest and notifies your Telegram Vault <code>vault_backup</code> topic.</p>
        <div class="rm-list">
          ${snaps.length ? snaps.slice(0, 6).map((s) => `
            <div class="rm-list-row">
              <div>
                <strong>${esc(s.id)}</strong><br>
                <small style="color:var(--muted)">${esc(s.counts?.projects || 0)}p / ${esc(s.counts?.items || 0)}i • ${esc(s.bytes || 0)} B • ${esc((s.sha256 || '').slice(0, 12))}…</small>
              </div>
              <span class="rm-badge ${s.telegramNotified ? 'green' : 'amber'}">${s.telegramNotified ? 'Vault OK' : 'Local'}</span>
            </div>
          `).join('') : `<div class="rm-empty">No RoadMap snapshots taken yet.</div>`}
        </div>
      </div>
    </div>

    <div class="rm-card">
      <div class="rm-card-head">
        <h3 class="rm-card-title">🛂 ${esc(t(lang, 'rbac_title'))}</h3>
        <span class="rm-badge purple">${esc(data.caller?.role || 'analyst')}</span>
      </div>
      <div class="rm-table-wrap">
        <table class="rm-table">
          <thead><tr><th>Capability</th><th>Analyst</th><th>Developer</th><th>Moderator</th><th>Admin</th><th>Owner</th></tr></thead>
          <tbody>
            ${matrix.map((row) => `<tr>${row.map((c, idx) => `<td>${idx === 0 ? `<strong>${esc(c)}</strong>` : esc(c)}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="rm-card">
      <div class="rm-card-head">
        <h3 class="rm-card-title">📜 ${esc(t(lang, 'audit_title'))}</h3>
      </div>
      <div class="rm-list">
        ${audits.length ? audits.slice(0, 12).map((a) => `
          <div class="rm-list-row" style="padding:7px 10px">
            <span style="font-size:12px"><strong>${esc(a.action)}</strong> — ${esc(a.detail || a.targetUid || '')}</span>
            <small style="color:var(--muted)">${esc(a.actorEmail || a.actorUid || '')}</small>
          </div>
        `).join('') : `<div class="rm-empty">Audit stream empty.</div>`}
      </div>
    </div>
  `;
}

export function renderInsightsTab(data, lang, geminiState) {
  const insights = Array.isArray(data.insights) ? data.insights : [];
  const velocity = Array.isArray(data.velocity) ? data.velocity : [];
  const maxPts = Math.max(10, ...velocity.map((v) => Math.max(v.plannedPoints || 0, v.completedPoints || 0)));

  return `
    <div class="rm-grid-2">
      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">🧠 ${esc(t(lang, 'ai_rule_head'))}</h3>
          <button type="button" class="btn primary sm" id="rmGeminiBriefBtn" ${data.geminiConfigured ? '' : 'title="Fallback to rule-based brief"'}>✨ ${esc(t(lang, 'ai_gemini_btn'))}</button>
        </div>
        ${!data.geminiConfigured ? `<p class="rm-card-sub">${esc(t(lang, 'ai_gemini_off'))}</p>` : ''}
        ${geminiState && geminiState.brief ? `
          <div style="padding:12px;border-radius:12px;border:1px solid rgba(167,139,250,0.45);background:rgba(167,139,250,0.1);font-size:13px;white-space:pre-line">
            <strong style="color:var(--purple)">✨ Gemini Executive Brief:</strong>\n${esc(geminiState.brief)}
          </div>
        ` : ''}
        <div class="rm-list">
          ${insights.map((ins) => `
            <div class="rm-list-row" style="align-items:flex-start">
              <div style="flex:1">
                <div style="display:flex;gap:6px;align-items:center;margin-bottom:3px">
                  <span class="rm-badge ${esc(ins.severity)}">${esc(ins.severity)}</span>
                  <strong>${esc(lang === 'bn' ? ins.titleBn : ins.titleEn)}</strong>
                </div>
                <p class="rm-card-sub">${esc(lang === 'bn' ? ins.detailBn : ins.detailEn)}</p>
              </div>
              <button type="button" class="btn sm" data-rm-jump-tab="${esc(ins.actionTab || 'overview')}">Open →</button>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="rm-card">
        <div class="rm-card-head">
          <h3 class="rm-card-title">📊 ${esc(t(lang, 'velocity_title'))}</h3>
        </div>
        <div class="rm-list">
          ${velocity.length ? velocity.map((v) => {
            const pPct = Math.round(((v.plannedPoints || 0) / maxPts) * 100);
            const cPct = Math.round(((v.completedPoints || 0) / maxPts) * 100);
            return `
              <div style="display:flex;flex-direction:column;gap:5px;padding:8px;border-radius:10px;background:rgba(255,255,255,0.03)">
                <div style="display:flex;justify-content:space-between;font-size:12.5px">
                  <strong>${esc(v.name)}</strong>
                  <span style="color:var(--muted)">${esc(v.completedPoints)}/${esc(v.plannedPoints)} pts</span>
                </div>
                <div class="rm-bar" title="Planned"><span style="width:${pPct}%;opacity:0.45"></span></div>
                <div class="rm-bar green" title="Completed"><span style="width:${cPct}%"></span></div>
              </div>
            `;
          }).join('') : `<div class="rm-empty">Create sprints to track velocity analytics.</div>`}
        </div>
      </div>
    </div>
  `;
}
