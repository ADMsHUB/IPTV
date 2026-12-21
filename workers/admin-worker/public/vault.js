/**
 * Vault & Quota UI module for IPSTV CORE (ipstv.xup.workers.dev).
 * Manages Live Cloudflare/Firestore/Telegram Quota Meters, Browser Large-File Collector,
 * Multi-Bot rotation + cooldown reset, Multi-Supergroup/Channel fan-out routing,
 * Operational Notification Channel config, Safe Prune, and Browser WebCrypto .admvault v1 restore.
 *
 * Security:
 * - Bot tokens, api_id/api_hash, and passphrases are NEVER stored in localStorage/sessionStorage.
 * - Browser large-file chunk encryption & archive decryption run strictly inside browser memory.
 */
import { esc } from './views.js';
import {
  bytesToBase64,
  clampChunkSize,
  decryptAndReassembleArchive,
  encryptChunkEnvelope,
  gzipBytes,
  sha256Hex
} from './vaultCrypto.js';

const $ = (id) => document.getElementById(id);

const vs = {
  apiFetch: null,
  getToken: null,
  getApiUrl: null,
  toast: () => {},
  openModal: null,
  closeModal: null,
  roleAtLeast: () => false,
  data: null,
  loading: false,
  selectedFile: null,
  collectorAbort: null,
  uploading: false
};

function fmtBytes(n) {
  const b = Number(n || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function fmtShortTime(ms) {
  const n = Number(ms || 0);
  if (!n) return '—';
  try {
    return new Date(n).toLocaleString();
  } catch (_) {
    return '—';
  }
}

function setMeter(txtId, barId, text, pct, tone = 'ok') {
  if ($(txtId)) $(txtId).textContent = text;
  const bar = $(barId);
  if (bar) {
    const clamped = Math.max(2, Math.min(100, Math.round(Number(pct) || 0)));
    bar.style.width = `${clamped}%`;
    bar.className = `qmeter-fill ${tone}`;
  }
}

function triggerDownloadBytes(filename, bytesOrText, mime = 'application/octet-stream') {
  const blob = new Blob([bytesOrText], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function updateFileEstimate() {
  const file = vs.selectedFile;
  const est = $('vCollectorEstimate');
  const nameEl = $('vCollectorFileName');
  const metaEl = $('vCollectorFileMeta');
  if (!file) {
    if (nameEl) nameEl.textContent = 'Drop a large file here or click to browse';
    if (metaEl) metaEl.textContent = 'Supports APK, ZIP, M3U8, JSON backups & binary archives. Passphrase never leaves your browser.';
    if (est) {
      est.textContent = 'No file selected';
      est.className = 'pill cyan';
    }
    return;
  }
  const chunkKb = Number($('vCollectorChunkKb')?.value || 1024);
  const chunkBytes = clampChunkSize(chunkKb * 1024);
  const estParts = Math.max(1, Math.ceil(file.size / chunkBytes));
  if (nameEl) nameEl.textContent = file.name;
  if (metaEl) metaEl.textContent = `${fmtBytes(file.size)} · ${file.type || 'application/octet-stream'} · Encrypts cleanly in browser`;
  if (est) {
    est.textContent = `${fmtBytes(file.size)} ≈ ${estParts} part${estParts > 1 ? 's' : ''}`;
    est.className = estParts > 100 ? 'pill warn' : 'pill cyan';
  }
}

function renderQuotaMeters(d) {
  const q = d.quota || {};
  const cf = q.cloudflare || {};
  const fsQ = q.firestore || {};
  const tg = q.telegram || {};

  const cfReq = Number(cf.estimatedDailyRequests || 0);
  const cfLim = Number(cf.freeDailyReqLimit || 100000);
  const cfPct = Math.round((cfReq / Math.max(1, cfLim)) * 100);
  setMeter(
    'qmCfReqTxt',
    'qmCfReqBar',
    `${cfReq.toLocaleString()} / ${cfLim.toLocaleString()} (${cfPct}%)`,
    cfPct,
    cfPct > 80 ? 'err' : cfPct > 55 ? 'warn' : 'ok'
  );

  setMeter(
    'qmCfDoTxt',
    'qmCfDoBar',
    `${Number(cf.durableObjectsUsed || 0)} DO · ${Number(cf.paidKvUsed || 0)} Paid KV`,
    100,
    'ok'
  );

  const chunkBytes = Number(tg.chunkBytes || d.settings?.chunkBytes || 1048576);
  const maxGetFile = Number(tg.maxGetFileBytes || 20 * 1024 * 1024);
  const chunkPct = Math.round((chunkBytes / maxGetFile) * 100);
  setMeter(
    'qmTgChunkTxt',
    'qmTgChunkBar',
    `${fmtBytes(chunkBytes)} / ${fmtBytes(maxGetFile)} (${tg.chunkHeadroomPct ?? (100 - chunkPct)}% headroom)`,
    chunkPct,
    chunkPct > 60 ? 'warn' : 'ok'
  );

  const healthyBots = Number(tg.healthyBots || 0);
  const totalBots = Number(tg.totalBots || 0);
  const msgPerMin = Number(tg.aggregateMsgPerMin || 0);
  const poolPct = totalBots > 0 ? Math.round((healthyBots / totalBots) * 100) : 0;
  setMeter(
    'qmTgPoolTxt',
    'qmTgPoolBar',
    `${msgPerMin} msg/min (${healthyBots}/${totalBots} bots healthy)`,
    poolPct,
    healthyBots === 0 ? 'err' : healthyBots < totalBots ? 'warn' : 'ok'
  );

  const archCount = Number(fsQ.archiveIndexCount || 0);
  const fsLoadPct = Math.min(100, Math.max(4, Math.round((archCount / 500) * 100)));
  setMeter(
    'qmFsTxt',
    'qmFsBar',
    `${archCount} index doc(s) · ${tg.enabledDestCount || 0} dest (${tg.mirrorDestCount || 0} mirror)`,
    fsLoadPct,
    'ok'
  );

  if ($('vaultGhState')) {
    $('vaultGhState').textContent = d.githubDispatchConfigured ? 'TOKEN ARMED' : 'MANUAL WORKFLOW';
    $('vaultGhState').className = d.githubDispatchConfigured ? 'state' : 'state warn';
  }
}

function renderVault() {
  const d = vs.data;
  if (!d) return;

  const bots = Array.isArray(d.bots) ? d.bots : [];
  const healthyBots = bots.filter((b) => b.healthy).length;
  const coolingBots = bots.filter((b) => b.cooldownRemainingSec > 0).length;
  const archives = Array.isArray(d.archives) ? d.archives : [];
  const destinations = Array.isArray(d.destinations) ? d.destinations : [];
  const totalEncBytes = archives.reduce((s, a) => s + Number(a.totalEncryptedBytes || 0), 0);

  if ($('vaultBotCount')) $('vaultBotCount').textContent = String(bots.length);
  if ($('vaultBotHealthSub')) $('vaultBotHealthSub').textContent = `${healthyBots} healthy · ${coolingBots} cooldown`;
  if ($('vaultArchiveCount')) $('vaultArchiveCount').textContent = String(archives.length);
  if ($('vaultArchiveBytesSub')) $('vaultArchiveBytesSub').textContent = `${fmtBytes(totalEncBytes)} encrypted in Telegram`;

  if ($('vaultKeyStatus')) {
    $('vaultKeyStatus').textContent = d.masterKeyConfigured ? 'ARMED' : 'NEEDS KEY';
    $('vaultKeyStatus').style.color = d.masterKeyConfigured ? '#10b981' : '#f59e0b';
  }
  if ($('vaultKeySub')) {
    const parts = [
      d.masterKeyConfigured ? 'Master key set' : 'Set VAULT_MASTER_KEY',
      d.passphraseSecretConfigured ? 'Passphrase secret set' : 'Zero-knowledge browser passphrase'
    ];
    $('vaultKeySub').textContent = parts.join(' · ');
  }

  renderQuotaMeters(d);

  // Bots table
  const isOwner = vs.roleAtLeast('owner');
  const botsBody = $('vaultBotsBody');
  if (botsBody) {
    if (bots.length === 0) {
      botsBody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted)">No bots configured yet. Add one or set TELEGRAM_BOT_TOKEN.</td></tr>';
    } else {
      botsBody.innerHTML = bots
        .map((b) => {
          const healthBadge = b.cooldownRemainingSec > 0
            ? `<span class="state pending">Cooldown ${b.cooldownRemainingSec}s</span>`
            : b.healthy
              ? '<span class="state">Healthy</span>'
              : '<span class="state muted">Paused</span>';
          const actions = b.source === 'vault' && isOwner
            ? `<button type="button" class="btn sm" data-vbot-test="${esc(b.id)}">Test</button>
               <button type="button" class="btn sm" data-vbot-toggle="${esc(b.id)}" data-enabled="${b.enabled ? '0' : '1'}">${b.enabled ? 'Pause' : 'Resume'}</button>
               <button type="button" class="btn sm danger" data-vbot-del="${esc(b.id)}">✕</button>`
            : `<button type="button" class="btn sm" data-vbot-test="${esc(b.id)}">Test</button>`;
          return `<tr>
            <td><b>${esc(b.label)}</b><div style="font-size:11px;color:var(--muted)">@${esc(b.username || 'bot')} · ${esc(b.maskedToken)}</div></td>
            <td><span class="state ${b.role === 'primary' ? '' : 'purple'}">${esc(b.role)}</span></td>
            <td>${healthBadge}${b.lastError ? `<div style="font-size:10px;color:#fca5a5">${esc(b.lastError.slice(0, 48))}</div>` : ''}</td>
            <td>${Number(b.dailyRequests || 0)}</td>
            <td style="white-space:nowrap">${actions}</td>
          </tr>`;
        })
        .join('');
    }
  }

  // Notification channel form
  const nCfg = d.notificationConfig || {};
  const ev = nCfg.events || {};
  if ($('vNotifChatId')) $('vNotifChatId').value = nCfg.chatId || '';
  if ($('vNotifThreadId')) $('vNotifThreadId').value = nCfg.threadId ? String(nCfg.threadId) : '';
  if ($('vNotifEnabled')) $('vNotifEnabled').checked = nCfg.enabled !== false;
  if ($('vNotifEvAuth')) $('vNotifEvAuth').checked = ev.auth !== false;
  if ($('vNotifEvConfig')) $('vNotifEvConfig').checked = ev.config !== false;
  if ($('vNotifEvHealth')) $('vNotifEvHealth').checked = ev.health !== false;
  if ($('vNotifEvVault')) $('vNotifEvVault').checked = ev.vault !== false;
  if ($('vNotifEvFraud')) $('vNotifEvFraud').checked = ev.fraud !== false;
  const botSel = $('vNotifBotSelect');
  if (botSel) {
    const opts = ['<option value="auto">Auto (Default Worker Bot / First Healthy)</option>'];
    for (const b of bots) {
      opts.push(`<option value="${esc(b.id)}">${esc(b.label)} (@${esc(b.username || b.id)})</option>`);
    }
    botSel.innerHTML = opts.join('');
    botSel.value = nCfg.preferredBotId || 'auto';
  }

  // Multi-Destinations table
  const destBody = $('vaultDestinationsBody');
  if (destBody) {
    if (destinations.length === 0) {
      destBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted)">No supergroups or private channels added yet. Click "+ Add Supergroup / Channel".</td></tr>';
    } else {
      destBody.innerHTML = destinations
        .map((dest) => {
          const threads = dest.threads || {};
          const threadChips = Object.entries(threads)
            .filter(([, v]) => Number(v) > 0)
            .map(([k, v]) => `<span class="state muted" style="font-size:10px">${esc(k)}:#${Number(v)}</span>`)
            .join(' ');
          const modeBadge = dest.syncMode === 'mirror'
            ? '<span class="state purple">Mirror (All)</span>'
            : '<span class="state">Primary</span>';
          const statusBadge = dest.enabled !== false
            ? '<span class="state">Active</span>'
            : '<span class="state muted">Disabled</span>';
          const actions = isOwner
            ? `<button type="button" class="btn sm" data-vdest-test="${esc(dest.id)}">Test</button>
               <button type="button" class="btn sm" data-vdest-edit="${esc(dest.id)}">Edit</button>
               ${dest.source !== 'worker_secret' ? `<button type="button" class="btn sm danger" data-vdest-del="${esc(dest.id)}">✕</button>` : ''}`
            : `<button type="button" class="btn sm" data-vdest-test="${esc(dest.id)}">Test</button>`;
          return `<tr>
            <td><b>${esc(dest.label || dest.id)}</b><div style="font-size:10.5px;color:var(--muted)">${esc(dest.id)}</div></td>
            <td><code style="font-size:11px">${esc(dest.chatId || '—')}</code>${dest.backupChatId ? `<div style="font-size:10px;color:var(--muted)">Failover: ${esc(dest.backupChatId)}</div>` : ''}</td>
            <td>${modeBadge}</td>
            <td style="max-width:260px;white-space:normal">${threadChips || '<span style="color:var(--muted);font-size:11px">Main chat (no topics)</span>'}</td>
            <td>${statusBadge}</td>
            <td style="white-space:nowrap">${actions}</td>
          </tr>`;
        })
        .join('');
    }
  }

  // Policy settings
  const s = d.settings || {};
  if ($('vChunkKb')) $('vChunkKb').value = String(Math.round(Number(s.chunkBytes || 1048576) / 1024));
  if ($('vMaxGroup')) $('vMaxGroup').value = String(s.maxUploadsPerMinPerGroup || 12);
  if ($('vMaxBot')) $('vMaxBot').value = String(s.maxReqPerMinPerBot || 20);
  if ($('vDelayMs')) $('vDelayMs').value = String(s.minDelayBetweenUploadsMs || 1100);
  if ($('vRetentionDays')) $('vRetentionDays').value = String(s.logRetentionDays || 30);
  if ($('vCompress')) $('vCompress').checked = s.compress !== false;

  // App credentials status (masked only)
  const ac = d.appCreds || {};
  if ($('vaultAppCredStatus')) {
    $('vaultAppCredStatus').textContent = ac.configured ? 'ENCRYPTED' : 'Not set';
    $('vaultAppCredStatus').className = ac.configured ? 'state' : 'state muted';
  }
  if ($('vaultAppCredMasked')) {
    $('vaultAppCredMasked').textContent = ac.configured
      ? `${ac.accountLabel || 'CLI'} · ID ${ac.maskedApiId} · Hash ${ac.maskedApiHash}`
      : 'No external CLI credentials stored';
  }

  // Archives catalog
  const archBody = $('vaultArchivesBody');
  if (archBody) {
    if (archives.length === 0) {
      archBody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--muted)">No encrypted Telegram archives created yet. Upload a large file or click "System Snapshot" above.</td></tr>';
    } else {
      archBody.innerHTML = archives
        .map((a) => {
          const mirrorCount = Array.isArray(a.mirrorPointers) ? a.mirrorPointers.length : 0;
          const title = a.originalFilename || a.archiveId || a.id;
          return `<tr>
            <td><b>${esc(title)}</b><div style="font-size:10.5px;color:var(--muted)"><code>${esc(a.archiveId || a.id)}</code></div></td>
            <td><span class="state purple">${esc(a.category || 'logs')}</span></td>
            <td>${Number(a.totalParts || 0)}/${Number(a.totalParts || 0)} ${a.verified ? '✓' : ''}${mirrorCount > 0 ? `<div style="font-size:10px;color:var(--cyan)">+${mirrorCount} mirror part(s)</div>` : ''}</td>
            <td>${fmtBytes(a.originalBytes)} → <b>${fmtBytes(a.totalEncryptedBytes)}</b></td>
            <td><code style="font-size:11px">${esc(String(a.originalSha256 || '').slice(0, 12) || 'per-chunk')}…</code></td>
            <td>${esc(fmtShortTime(a.createdAtMs))}</td>
            <td style="white-space:nowrap">
              <button type="button" class="btn sm primary" data-varch-decrypt="${esc(a.archiveId || a.id)}">Decrypt &amp; Restore</button>
              ${isOwner ? `<button type="button" class="btn sm danger" data-varch-del="${esc(a.archiveId || a.id)}">✕</button>` : ''}
            </td>
          </tr>`;
        })
        .join('');
    }
  }
}

export async function loadVaultOverview({ silent = false } = {}) {
  if (!vs.apiFetch || vs.loading) return;
  vs.loading = true;
  try {
    const res = await vs.apiFetch('/admin/vault/overview');
    if (!res.ok || !res.data.ok) {
      if (!silent) vs.toast(res.data?.error || 'Could not load Vault overview.');
      return;
    }
    vs.data = res.data;
    renderVault();
  } catch (e) {
    if (!silent) vs.toast(e.message || 'Vault fetch error.');
  } finally {
    vs.loading = false;
  }
}

function openAddBotModal() {
  vs.openModal(
    'Add Telegram Bot to Rotation Pool',
    `<form id="vAddBotForm">
      <div class="field"><label for="vNewBotLabel">Label</label><input id="vNewBotLabel" type="text" placeholder="Archive Bot #2"></div>
      <div class="field" style="margin-top:8px"><label for="vNewBotToken">Bot Token (encrypted immediately server-side)</label><input id="vNewBotToken" type="password" autocomplete="off" required placeholder="123456789:ABC…"></div>
      <div class="field" style="margin-top:8px">
        <label for="vNewBotRole">Role</label>
        <select id="vNewBotRole" class="ib" style="width:100%"><option value="primary">Primary Rotation</option><option value="backup">Backup Failover</option></select>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
        <button type="submit" class="btn primary" id="vNewBotSubmit">Verify &amp; Encrypt</button>
      </div>
    </form>`
  );
  const form = $('vAddBotForm');
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('vNewBotSubmit');
      if (btn) btn.disabled = true;
      try {
        const res = await vs.apiFetch('/admin/vault/bots/upsert', {
          method: 'POST',
          body: {
            label: $('vNewBotLabel').value.trim(),
            token: $('vNewBotToken').value.trim(),
            role: $('vNewBotRole').value
          }
        });
        if (!res.ok || !res.data.ok) {
          vs.toast(res.data?.error || 'Failed to add bot.');
          return;
        }
        vs.closeModal();
        vs.toast(`Bot @${res.data.bot.username || res.data.bot.id} encrypted & added.`);
        await loadVaultOverview({ silent: true });
      } finally {
        if (btn) btn.disabled = false;
      }
    };
  }
}

function openDestinationModal(existing = null) {
  const t = existing?.threads || {};
  vs.openModal(
    existing ? `Edit Destination · ${existing.label || existing.id}` : 'Add Archive Supergroup / Channel',
    `<form id="vDestModalForm" style="display:flex;flex-direction:column;gap:10px">
      <div class="form-grid">
        <div class="field"><label for="mDestLabel">Label</label><input id="mDestLabel" required maxlength="64" value="${esc(existing?.label || '')}" placeholder="ADMxTV Primary Vault SG"></div>
        <div class="field"><label for="mDestMode">Sync Mode</label>
          <select id="mDestMode">
            <option value="primary" ${existing?.syncMode !== 'mirror' ? 'selected' : ''}>Primary (Active Route)</option>
            <option value="mirror" ${existing?.syncMode === 'mirror' ? 'selected' : ''}>Mirror (Always Fan-Out Copy)</option>
          </select>
        </div>
        <div class="field"><label for="mDestChatId">Supergroup / Channel chat_id</label><input id="mDestChatId" required value="${esc(existing?.chatId || '')}" placeholder="-1001234567890"></div>
        <div class="field"><label for="mDestBackupChatId">Failover chat_id (optional)</label><input id="mDestBackupChatId" value="${esc(existing?.backupChatId || '')}" placeholder="-1009876543210"></div>
        <div class="field"><label for="mThConfigs">Topic ID: configs</label><input id="mThConfigs" type="number" min="0" value="${esc(t.configs ?? '')}" placeholder="e.g. 2"></div>
        <div class="field"><label for="mThLogs">Topic ID: logs</label><input id="mThLogs" type="number" min="0" value="${esc(t.logs ?? '')}" placeholder="e.g. 4"></div>
        <div class="field"><label for="mThStatus">Topic ID: status</label><input id="mThStatus" type="number" min="0" value="${esc(t.status ?? '')}" placeholder="e.g. 6"></div>
        <div class="field"><label for="mThFirestore">Topic ID: firestore</label><input id="mThFirestore" type="number" min="0" value="${esc(t.firestore ?? '')}" placeholder="e.g. 8"></div>
        <div class="field"><label for="mThUsers">Topic ID: users_rewards</label><input id="mThUsers" type="number" min="0" value="${esc(t.users_rewards ?? '')}" placeholder="e.g. 10"></div>
        <div class="field"><label for="mThCustom">Topic ID: custom_files</label><input id="mThCustom" type="number" min="0" value="${esc(t.custom_files ?? '')}" placeholder="e.g. 12"></div>
        <div class="field"><label for="mThManifests">Topic ID: manifests</label><input id="mThManifests" type="number" min="0" value="${esc(t.manifests ?? '')}" placeholder="e.g. 14"></div>
        <div class="field" style="display:flex;align-items:flex-end">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input id="mDestEnabled" type="checkbox" ${existing?.enabled !== false ? 'checked' : ''}> Destination Enabled</label>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" id="mDestCancel">Cancel</button>
        <button type="submit" class="btn primary" id="mDestSubmit">Save Destination</button>
      </div>
    </form>`
  );
  if ($('mDestCancel')) $('mDestCancel').onclick = vs.closeModal;
  const form = $('vDestModalForm');
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('mDestSubmit');
      if (btn) btn.disabled = true;
      try {
        const res = await vs.apiFetch('/admin/vault/destinations/upsert', {
          method: 'POST',
          body: {
            id: existing?.id && existing.source !== 'worker_secret' ? existing.id : '',
            label: $('mDestLabel').value.trim(),
            chatId: $('mDestChatId').value.trim(),
            backupChatId: $('mDestBackupChatId').value.trim(),
            syncMode: $('mDestMode').value,
            enabled: Boolean($('mDestEnabled').checked),
            threads: {
              configs: $('mThConfigs').value,
              logs: $('mThLogs').value,
              status: $('mThStatus').value,
              firestore: $('mThFirestore').value,
              users_rewards: $('mThUsers').value,
              custom_files: $('mThCustom').value,
              manifests: $('mThManifests').value
            }
          }
        });
        if (!res.ok || !res.data.ok) {
          vs.toast(res.data?.error || 'Could not save destination.');
          return;
        }
        vs.closeModal();
        vs.toast('Supergroup / channel destination saved.');
        await loadVaultOverview({ silent: true });
      } finally {
        if (btn) btn.disabled = false;
      }
    };
  }
}

function openBackupModal() {
  vs.openModal(
    'Create Encrypted System Snapshot',
    `<form id="vBackupForm">
      <div class="field">
        <label for="vBakCat">Snapshot Category</label>
        <select id="vBakCat" class="ib" style="width:100%">
          <option value="configs">Configs (Platform, Ads, Streak, Vault)</option>
          <option value="logs">Logs, Audit Trail &amp; Notifications</option>
          <option value="status">Status &amp; Change-Log JSON Archive</option>
          <option value="users_rewards">Users, Streaks &amp; Reward History</option>
          <option value="firestore">Full Firestore Backup (GitHub Actions Offload)</option>
        </select>
      </div>
      <div class="field" style="margin-top:8px">
        <label for="vBakPass">Vault Passphrase (leave blank if VAULT_PASSPHRASE secret is set)</label>
        <input id="vBakPass" type="password" autocomplete="off" placeholder="Min 8 chars — kept strictly in memory">
      </div>
      <div class="notice info" style="margin-top:10px">Files are gzip-compressed, sliced into uniform chunks, encrypted with AES-256-GCM, and routed across your healthy rotating bots.</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
        <button type="submit" class="btn primary" id="vBakSubmit">Start Encrypted Backup</button>
      </div>
    </form>`
  );
  const form = $('vBackupForm');
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('vBakSubmit');
      if (btn) btn.disabled = true;
      btn.textContent = 'Encrypting & Uploading…';
      try {
        const res = await vs.apiFetch('/admin/vault/backup', {
          method: 'POST',
          body: {
            category: $('vBakCat').value,
            passphrase: $('vBakPass').value
          }
        });
        if (!res.ok || !res.data.ok) {
          vs.toast(res.data?.error || 'Backup failed.');
          return;
        }
        vs.closeModal();
        if (res.data.offloaded) {
          vs.toast('Full Firestore backup dispatched to GitHub Actions.');
        } else {
          const a = res.data.archive;
          vs.toast(`Encrypted backup complete: ${a.totalParts} chunk(s), ${fmtBytes(a.totalEncryptedBytes)}.`);
        }
        await loadVaultOverview({ silent: true });
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Start Encrypted Backup';
        }
      }
    };
  }
}

function isTextPreviewable(archive) {
  const mime = String(archive.mimeType || '').toLowerCase();
  const fname = String(archive.originalFilename || '').toLowerCase();
  if (!fname && !mime) return true; // server JSON snapshots
  if (mime.startsWith('text/') || mime.includes('json') || mime.includes('xml') || mime.includes('mpegurl')) return true;
  return /\.(json|txt|log|csv|m3u|m3u8|xml|md|yaml|yml|ini|conf)$/i.test(fname);
}

function openDecryptModal(archive) {
  const fname = archive.originalFilename || `${archive.archiveId}.json`;
  vs.openModal(
    `Decrypt & Restore · ${fname}`,
    `<form id="vDecForm">
      <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
        File: <b>${esc(fname)}</b> · Category: <b>${esc(archive.category)}</b> · Chunks: <b>${Number(archive.totalParts || 0)}</b>
      </div>
      <div class="field">
        <label for="vDecPass">Vault Passphrase (decrypted strictly in your browser memory)</label>
        <input id="vDecPass" type="password" autocomplete="off" required placeholder="Enter secret Vault Passphrase">
      </div>
      <div id="vDecProgress" style="font-size:12px;color:var(--cyan);margin-top:8px"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
        <button type="submit" class="btn primary" id="vDecSubmit">Download, Verify &amp; Decrypt</button>
      </div>
      <pre id="vDecPreview" style="display:none;margin-top:12px;max-height:220px;overflow:auto;background:#020617;padding:10px;border-radius:8px;font-size:11px"></pre>
    </form>`
  );

  const form = $('vDecForm');
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const pass = $('vDecPass').value;
    const prog = $('vDecProgress');
    const btn = $('vDecSubmit');
    btn.disabled = true;
    try {
      const token = await vs.getToken();
      const apiUrl = vs.getApiUrl();
      const pointers = Array.isArray(archive.partPointers) ? archive.partPointers.slice() : [];
      pointers.sort((a, b) => Number(a.partIndex) - Number(b.partIndex));
      const hashByPart = {};
      const envelopes = [];

      for (let i = 0; i < pointers.length; i++) {
        const ptr = pointers[i];
        prog.textContent = `Downloading encrypted chunk ${ptr.partIndex}/${pointers.length}…`;
        const r = await fetch(
          `${apiUrl}/admin/vault/chunk?archiveId=${encodeURIComponent(archive.archiveId)}&part=${encodeURIComponent(ptr.partIndex)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.error || `Chunk ${ptr.partIndex} download failed (HTTP ${r.status}).`);
        }
        const ab = await r.arrayBuffer();
        envelopes.push({ partIndex: Number(ptr.partIndex), bytes: new Uint8Array(ab) });
        if (ptr.chunkSha256) hashByPart[ptr.partIndex] = ptr.chunkSha256;
      }

      prog.textContent = 'Verifying SHA-256 & decrypting with AES-256-GCM…';
      const restored = await decryptAndReassembleArchive(envelopes, pass, {
        expectedOriginalSha256: archive.originalSha256 || '',
        expectedChunkSha256ByPart: hashByPart
      });
      prog.textContent = `Verified & decrypted ${restored.partsVerified} chunk(s) (${fmtBytes(restored.bytes.length)}). Downloading…`;

      const prev = $('vDecPreview');
      if (prev && isTextPreviewable(archive)) {
        prev.style.display = 'block';
        prev.textContent = restored.text.slice(0, 2500) + (restored.text.length > 2500 ? '\n…(truncated preview)' : '');
      }
      triggerDownloadBytes(
        archive.originalFilename || `${archive.archiveId}.json`,
        restored.bytes,
        archive.mimeType || 'application/json'
      );
      vs.toast('Archive verified & restored cleanly.');
    } catch (err) {
      prog.textContent = '';
      vs.toast(err.message || 'Decryption failed.');
    } finally {
      btn.disabled = false;
    }
  };
}

function setCollectorUiActive(active, { status = '', pct = 0 } = {}) {
  vs.uploading = active;
  if ($('vCollectorProgressWrap')) $('vCollectorProgressWrap').classList.toggle('hidden', !active && pct === 0);
  if ($('vCollectorCancelBtn')) $('vCollectorCancelBtn').classList.toggle('hidden', !active);
  if ($('vCollectorStartBtn')) $('vCollectorStartBtn').disabled = active;
  if ($('vCollectorStatus') && status) $('vCollectorStatus').textContent = status;
  if ($('vCollectorBar')) $('vCollectorBar').style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
  if ($('vCollectorPct')) $('vCollectorPct').textContent = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
}

async function startBrowserLargeFileUpload() {
  const file = vs.selectedFile;
  if (!file) return vs.toast('Select a file first in the Large-File Collector.');
  const passphrase = String($('vCollectorPass')?.value || '');
  if (passphrase.length < 8) return vs.toast('Enter a Zero-Knowledge passphrase (minimum 8 characters).');

  const category = $('vCollectorCategory')?.value || 'custom_files';
  const chunkBytes = clampChunkSize(Number($('vCollectorChunkKb')?.value || 1024) * 1024);
  const wantCompress = Boolean($('vCollectorCompress')?.checked);
  const syncAllDestinations = Boolean($('vCollectorSyncAll')?.checked);

  const ac = new AbortController();
  vs.collectorAbort = ac;
  const archiveId = `va_file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const mimeType = file.type || 'application/octet-stream';

  try {
    setCollectorUiActive(true, { status: 'Preparing file & checksum…', pct: 3 });

    let packedBuffer = null;
    let compressed = false;
    let originalSha256 = '';
    let packedSha256 = '';
    let packedBytesLen = file.size;

    if (file.size <= 64 * 1024 * 1024) {
      const rawBytes = new Uint8Array(await file.arrayBuffer());
      originalSha256 = await sha256Hex(rawBytes);
      if (wantCompress) {
        setCollectorUiActive(true, { status: 'Compressing with gzip…', pct: 8 });
        const gz = await gzipBytes(rawBytes);
        if (gz.compressed && gz.bytes.length < rawBytes.length) {
          packedBuffer = gz.bytes;
          compressed = true;
          packedBytesLen = gz.bytes.length;
        } else {
          packedBuffer = rawBytes;
        }
      } else {
        packedBuffer = rawBytes;
      }
      packedSha256 = await sha256Hex(packedBuffer);
    }

    const totalParts = Math.max(1, Math.ceil(packedBytesLen / chunkBytes));
    const metaBytes = new TextEncoder().encode(
      JSON.stringify({
        originalFilename: file.name,
        mimeType,
        category,
        originalBytes: file.size,
        compressed,
        createdAt: new Date().toISOString()
      })
    );
    const metaEnv = await encryptChunkEnvelope(metaBytes, {
      passphrase,
      partIndex: 1,
      totalParts: 1,
      compressed: false
    });
    const encryptedMeta = bytesToBase64(metaEnv.envelope);

    const apiUrl = vs.getApiUrl();
    const partPointers = [];
    const mirrorPointers = [];
    let totalEncryptedBytes = 0;

    for (let i = 0; i < totalParts; i++) {
      if (ac.signal.aborted) throw new Error('Upload aborted by admin.');
      const token = await vs.getToken();
      const partIndex = i + 1;
      const start = i * chunkBytes;
      const end = Math.min(packedBytesLen, start + chunkBytes);
      const slice = packedBuffer
        ? packedBuffer.subarray(start, end)
        : new Uint8Array(await file.slice(start, end).arrayBuffer());

      const pctBase = 10 + Math.round((i / totalParts) * 82);
      setCollectorUiActive(true, {
        status: `Encrypting part ${partIndex}/${totalParts} (${fmtBytes(slice.length)})…`,
        pct: pctBase
      });

      const enc = await encryptChunkEnvelope(slice, {
        passphrase,
        partIndex,
        totalParts,
        compressed
      });

      setCollectorUiActive(true, {
        status: `Uploading encrypted chunk ${partIndex}/${totalParts} to Telegram…`,
        pct: pctBase + 2
      });

      const qs = new URLSearchParams({
        archiveId,
        partIndex: String(partIndex),
        totalParts: String(totalParts),
        category,
        chunkSha256: enc.chunkSha256,
        filename: file.name.slice(0, 120),
        syncAll: syncAllDestinations ? '1' : '0'
      });

      const upRes = await fetch(`${apiUrl}/admin/vault/chunk-upload?${qs.toString()}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/octet-stream'
        },
        body: enc.envelope,
        signal: ac.signal
      });
      const upJson = await upRes.json().catch(() => ({}));
      if (!upRes.ok || !upJson.ok || !upJson.primaryPointer) {
        throw new Error(upJson.error || `Chunk ${partIndex}/${totalParts} upload failed (HTTP ${upRes.status}).`);
      }
      totalEncryptedBytes += enc.sizeBytes;
      partPointers.push(upJson.primaryPointer);
      if (Array.isArray(upJson.mirrorPointers)) {
        mirrorPointers.push(...upJson.mirrorPointers);
      }
    }

    setCollectorUiActive(true, { status: 'Publishing encrypted manifest to Telegram & Firestore index…', pct: 95 });
    const finRes = await vs.apiFetch('/admin/vault/archive-finalize', {
      method: 'POST',
      body: {
        archiveId,
        category,
        originalFilename: file.name,
        mimeType,
        compressed,
        originalBytes: file.size,
        packedBytes: packedBytesLen,
        totalEncryptedBytes,
        originalSha256,
        packedSha256,
        totalParts,
        encryptedMeta,
        partPointers,
        mirrorPointers,
        syncAllDestinations
      }
    });
    if (!finRes.ok || !finRes.data.ok) {
      throw new Error(finRes.data?.error || 'Could not finalize archive manifest.');
    }

    setCollectorUiActive(false, {
      status: `Verified & archived: ${file.name} (${totalParts} chunk${totalParts > 1 ? 's' : ''})`,
      pct: 100
    });
    if ($('vCollectorPass')) $('vCollectorPass').value = '';
    vs.toast(`Encrypted "${file.name}" into ${totalParts} Telegram chunk(s).`);
    await loadVaultOverview({ silent: true });
  } catch (err) {
    setCollectorUiActive(false, { status: err.message || 'Upload stopped.', pct: 0 });
    vs.toast(err.message || 'Large-file upload failed.');
  } finally {
    vs.collectorAbort = null;
  }
}

function bindVaultEvents() {
  if ($('vaultRefreshBtn')) $('vaultRefreshBtn').onclick = () => loadVaultOverview({ silent: false });
  if ($('vaultAddBotBtn')) $('vaultAddBotBtn').onclick = openAddBotModal;
  if ($('vaultRunBackupBtn')) $('vaultRunBackupBtn').onclick = openBackupModal;
  if ($('vaultAddDestBtn')) $('vaultAddDestBtn').onclick = () => openDestinationModal(null);

  if ($('vaultClearCooldownsBtn')) {
    $('vaultClearCooldownsBtn').onclick = async () => {
      const r = await vs.apiFetch('/admin/vault/bots/clear-cooldowns', { method: 'POST', body: {} });
      if (r.ok && r.data.ok) {
        vs.toast(`Cleared cooldowns on ${r.data.cleared || 0} bot(s).`);
        loadVaultOverview({ silent: true });
      } else {
        vs.toast(r.data?.error || 'Could not reset cooldowns.');
      }
    };
  }

  // Large-file collector file input + drag-drop
  const fileInput = $('vCollectorFile');
  const dropZone = $('vCollectorDrop');
  if (fileInput) {
    fileInput.onchange = () => {
      vs.selectedFile = (fileInput.files && fileInput.files[0]) || null;
      updateFileEstimate();
    };
  }
  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) {
        vs.selectedFile = f;
        updateFileEstimate();
      }
    });
  }
  if ($('vCollectorChunkKb')) $('vCollectorChunkKb').onchange = updateFileEstimate;
  if ($('vCollectorStartBtn')) $('vCollectorStartBtn').onclick = startBrowserLargeFileUpload;
  if ($('vCollectorCancelBtn')) {
    $('vCollectorCancelBtn').onclick = () => {
      if (vs.collectorAbort) vs.collectorAbort.abort();
    };
  }

  // Operational Notification Channel controls
  if ($('vaultNotifSaveBtn')) {
    $('vaultNotifSaveBtn').onclick = async () => {
      const res = await vs.apiFetch('/admin/vault/notifications', {
        method: 'POST',
        body: {
          enabled: Boolean($('vNotifEnabled')?.checked),
          chatId: $('vNotifChatId')?.value.trim() || '',
          threadId: Number($('vNotifThreadId')?.value || 0),
          preferredBotId: $('vNotifBotSelect')?.value || 'auto',
          events: {
            auth: Boolean($('vNotifEvAuth')?.checked),
            config: Boolean($('vNotifEvConfig')?.checked),
            health: Boolean($('vNotifEvHealth')?.checked),
            vault: Boolean($('vNotifEvVault')?.checked),
            fraud: Boolean($('vNotifEvFraud')?.checked)
          }
        }
      });
      if (res.ok && res.data.ok) {
        vs.toast('Operational notification channel saved.');
        loadVaultOverview({ silent: true });
      } else {
        vs.toast(res.data?.error || 'Could not save notification channel.');
      }
    };
  }

  if ($('vaultNotifTestBtn')) {
    $('vaultNotifTestBtn').onclick = async () => {
      const r = await vs.apiFetch('/admin/vault/notifications/test', { method: 'POST', body: {} });
      vs.toast(r.ok && r.data.ok ? `Test alert sent to ${r.data.chatId}` : (r.data?.error || r.data?.reason || 'Notification test failed.'));
    };
  }

  if ($('vaultSaveSettingsBtn')) {
    $('vaultSaveSettingsBtn').onclick = async () => {
      const res = await vs.apiFetch('/admin/vault/settings', {
        method: 'POST',
        body: {
          chunkBytes: Number($('vChunkKb').value || 1024) * 1024,
          compress: Boolean($('vCompress').checked),
          maxUploadsPerMinPerGroup: Number($('vMaxGroup').value || 12),
          maxReqPerMinPerBot: Number($('vMaxBot').value || 20),
          minDelayBetweenUploadsMs: Number($('vDelayMs').value || 1100),
          logRetentionDays: Number($('vRetentionDays').value || 30)
        }
      });
      if (res.ok && res.data.ok) {
        vs.toast('Vault chunking & rate-limit policy saved.');
        loadVaultOverview({ silent: true });
      } else {
        vs.toast(res.data?.error || 'Could not save policy.');
      }
    };
  }

  if ($('vaultSaveAppCredsBtn')) {
    $('vaultSaveAppCredsBtn').onclick = async () => {
      const res = await vs.apiFetch('/admin/vault/app-creds', {
        method: 'POST',
        body: {
          accountLabel: $('vAppLabel').value.trim(),
          apiId: $('vAppApiId').value.trim(),
          apiHash: $('vAppApiHash').value.trim()
        }
      });
      if (res.ok && res.data.ok) {
        $('vAppApiId').value = '';
        $('vAppApiHash').value = '';
        vs.toast('External CLI API credentials encrypted & stored.');
        loadVaultOverview({ silent: true });
      } else {
        vs.toast(res.data?.error || 'Could not store API credentials.');
      }
    };
  }

  if ($('vaultPruneBtn')) {
    $('vaultPruneBtn').onclick = async () => {
      const days = Number($('vRetentionDays').value || 30);
      if (!confirm(`Prune expired sessions & live_event_logs older than ${days} days? (Requires a verified Logs archive first. Users & rewards are never deleted.)`)) return;
      const res = await vs.apiFetch('/admin/vault/prune', { method: 'POST', body: { retentionDays: days } });
      if (res.ok && res.data.ok) {
        vs.toast(`Pruned ${res.data.deletedSessions} expired sessions & ${res.data.deletedEvents} old event logs.`);
      } else {
        vs.toast(res.data?.error || 'Prune blocked or failed.');
      }
    };
  }

  const botsBody = $('vaultBotsBody');
  if (botsBody) {
    botsBody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.vbotTest) {
        btn.disabled = true;
        const r = await vs.apiFetch('/admin/vault/bots/test', { method: 'POST', body: { botId: btn.dataset.vbotTest } });
        btn.disabled = false;
        vs.toast(r.ok && r.data.ok ? `Bot OK (@${r.data.username}, ${r.data.latencyMs}ms)` : (r.data?.error || 'Bot test failed.'));
      } else if (btn.dataset.vbotToggle) {
        const enabled = btn.dataset.enabled === '1';
        const r = await vs.apiFetch('/admin/vault/bots/toggle', { method: 'POST', body: { botId: btn.dataset.vbotToggle, enabled, clearCooldown: enabled } });
        if (r.ok) {
          vs.toast(enabled ? 'Bot resumed & cooldown cleared.' : 'Bot paused.');
          loadVaultOverview({ silent: true });
        }
      } else if (btn.dataset.vbotDel) {
        if (!confirm('Remove this bot from the Vault rotation pool?')) return;
        const r = await vs.apiFetch('/admin/vault/bots/remove', { method: 'POST', body: { botId: btn.dataset.vbotDel } });
        if (r.ok) {
          vs.toast('Bot removed from pool.');
          loadVaultOverview({ silent: true });
        }
      }
    });
  }

  const destBody = $('vaultDestinationsBody');
  if (destBody) {
    destBody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.vdestEdit) {
        const d = (vs.data?.destinations || []).find((x) => x.id === btn.dataset.vdestEdit);
        if (d) openDestinationModal(d);
      } else if (btn.dataset.vdestTest) {
        btn.disabled = true;
        const r = await vs.apiFetch('/admin/vault/destinations/test', {
          method: 'POST',
          body: { destId: btn.dataset.vdestTest, category: 'custom_files' }
        });
        btn.disabled = false;
        vs.toast(r.ok && r.data.ok ? `Destination probe delivered via @${r.data.botUsername || r.data.botId}` : (r.data?.error || 'Probe failed.'));
      } else if (btn.dataset.vdestDel) {
        if (!confirm('Remove this supergroup/channel destination?')) return;
        const r = await vs.apiFetch('/admin/vault/destinations/remove', { method: 'POST', body: { destId: btn.dataset.vdestDel } });
        if (r.ok) {
          vs.toast('Destination removed.');
          loadVaultOverview({ silent: true });
        }
      }
    });
  }

  const archBody = $('vaultArchivesBody');
  if (archBody) {
    archBody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.varchDecrypt) {
        const id = btn.dataset.varchDecrypt;
        const arch = (vs.data?.archives || []).find((a) => (a.archiveId || a.id) === id);
        if (arch) openDecryptModal(arch);
      } else if (btn.dataset.varchDel) {
        if (!confirm('Remove this archive from the index? (Encrypted chunks in Telegram stay untouched.)')) return;
        const r = await vs.apiFetch('/admin/vault/archives/remove', { method: 'POST', body: { archiveId: btn.dataset.varchDel } });
        if (r.ok) {
          vs.toast('Archive index removed.');
          loadVaultOverview({ silent: true });
        }
      }
    });
  }
}

export function onVaultShown() {
  loadVaultOverview({ silent: true });
}

export function initVault({ apiFetch, getToken, getApiUrl, toast, openModal, closeModal, roleAtLeast }) {
  vs.apiFetch = apiFetch;
  vs.getToken = getToken;
  vs.getApiUrl = getApiUrl;
  vs.toast = toast || (() => {});
  vs.openModal = openModal;
  vs.closeModal = closeModal;
  vs.roleAtLeast = roleAtLeast || (() => false);
  bindVaultEvents();
}
