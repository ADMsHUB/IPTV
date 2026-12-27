/**
 * Vault & Quota UI module for IPSTV CORE (ipstv.xup.workers.dev).
 * Manages Live Cloudflare/Firestore/Telegram Quota Meters, Envelope Encryption v2
 * (Per-Archive 256-bit DEK + Server VAULT_MASTER_KEY Rotation & Recovery Key + 6+ char VAULT_PASSPHRASE),
 * Browser Large-File Collector, Multi-Bot rotation + cooldown reset, Multi-Supergroup/Channel fan-out,
 * Operational Notification Channel config, Safe Prune, and Browser WebCrypto restore.
 *
 * Security:
 * - Bot tokens, api_id/api_hash, Master Keys, and passphrases are NEVER stored in localStorage/sessionStorage.
 * - Browser large-file chunk encryption, DEK generation & archive decryption run strictly inside browser memory.
 */
import { esc } from './views.js';
import {
  MIN_VAULT_PASSPHRASE_LENGTH,
  bytesToBase64,
  clampChunkSize,
  decryptArchiveAuto,
  encryptChunkWithDek,
  generateDekBytes,
  gzipBytes,
  sha256Hex,
  wrapDekInnerWithPassphrase
} from './vaultCrypto.js';
import { TOPIC_GROUPS, ALL_TOPIC_FIELDS, ALL_TOPIC_KEYS } from './vaultTopics.js';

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
  uploading: false,
  archiveFilter: 'all',
  archiveExpanded: false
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

async function copyTextSafe(txt, label = 'Copied') {
  try {
    await navigator.clipboard.writeText(String(txt || ''));
    vs.toast(`${label} copied to clipboard.`);
  } catch (_) {
    vs.toast('Copy blocked by browser — select and copy manually.');
  }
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
  if (metaEl) metaEl.textContent = `${fmtBytes(file.size)} · ${file.type || 'application/octet-stream'} · Encrypts cleanly with per-archive 256-bit DEK`;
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

  const doUsed = Number(cf.durableObjectsUsed || 0);
  const kvPaid = Number(cf.paidKvUsed || 0);
  setMeter(
    'qmCfDoTxt',
    'qmCfDoBar',
    `${doUsed} DO · ${kvPaid} Paid KV`,
    doUsed === 0 && kvPaid === 0 ? 100 : Math.min(100, Math.max(20, (doUsed + kvPaid) * 15)),
    doUsed === 0 && kvPaid === 0 ? 'violet' : 'warn'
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
    healthyBots === 0 ? 'err' : healthyBots < totalBots ? 'warn' : 'amber'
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

  if ($('vaultOptBadge')) {
    const optOk = doUsed === 0 && kvPaid === 0;
    $('vaultOptBadge').textContent = optOk ? 'Real-Time · Live' : 'Check Usage';
    $('vaultOptBadge').className = optOk ? 'vq-live-chip' : 'state warn';
  }
  if ($('vaultGhState')) {
    $('vaultGhState').textContent = d.githubDispatchConfigured ? 'TOKEN ARMED' : 'MANUAL WORKFLOW';
    $('vaultGhState').className = d.githubDispatchConfigured ? 'state vq-badge-green' : 'state warn';
  }
}

function renderMasterKeyPanel(d, isOwner) {
  const mk = d.masterKeyInfo || {};
  const initialized = Boolean(mk.initialized);
  const persisted = Boolean(mk.persistedInFirestore);
  const locked = Boolean(mk.sealedLocked);
  const ver = Number(mk.currentVersion || 0);

  if ($('vMkVersionBadge')) {
    $('vMkVersionBadge').textContent = locked
      ? `v${ver} · LOCKED (Recover Needed)`
      : initialized
        ? `v${ver} · ENVELOPE ARMED`
        : 'Uninitialized · Generate v1';
    $('vMkVersionBadge').className = locked ? 'pill err' : initialized ? 'pill cyan' : 'pill warn';
  }
  if ($('vMkActiveVer')) {
    $('vMkActiveVer').textContent = initialized ? `Key v${ver} (${mk.source || 'server'})` : 'Not Generated';
    $('vMkActiveVer').style.color = locked ? '#ef4444' : initialized ? '#10b981' : '#f59e0b';
  }
  if ($('vMkFingerprint')) {
    $('vMkFingerprint').textContent = mk.keyFingerprint
      ? `Fingerprint: #${mk.keyFingerprint}`
      : 'Click "Generate Server Master Key" to create v1';
  }
  if ($('vMkRecStatus')) {
    $('vMkRecStatus').textContent = mk.recoveryConfigured ? 'ARMED' : 'NO RECOVERY KEY';
    $('vMkRecStatus').style.color = mk.recoveryConfigured ? '#10b981' : '#f59e0b';
  }
  if ($('vMkRecoveryFp')) {
    $('vMkRecoveryFp').textContent = mk.recoveryFingerprint
      ? `Digest: #${mk.recoveryFingerprint}`
      : 'Generated automatically on Init / Rotate';
  }

  if ($('vMkInitBtn')) {
    $('vMkInitBtn').classList.toggle('hidden', !isOwner || persisted);
  }
  if ($('vMkRotateBtn')) {
    $('vMkRotateBtn').classList.toggle('hidden', !isOwner || !initialized);
    $('vMkRotateBtn').disabled = locked;
  }
  if ($('vMkRecoverBtn')) {
    $('vMkRecoverBtn').classList.toggle('hidden', !isOwner || !persisted);
  }

  const verBody = $('vaultKeyVersionsBody');
  if (verBody) {
    const versions = Array.isArray(mk.versions) ? mk.versions.slice().reverse() : [];
    if (versions.length === 0) {
      verBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted)">No server Master Key versions yet. Owner can generate Key v1 above.</td></tr>';
    } else {
      verBody.innerHTML = versions
        .map((v) => {
          const badge = v.status === 'active'
            ? (v.unsealed === false ? '<span class="state danger">Sealed</span>' : '<span class="state">Active</span>')
            : '<span class="state muted">Rotated</span>';
          const ts = v.rotatedAtMs || v.createdAtMs;
          return `<tr>
            <td><b>v${Number(v.version)}</b></td>
            <td>${badge}</td>
            <td><code>${esc(v.source || 'server_generated')}</code></td>
            <td><code>#${esc(v.keyFingerprint || '—')}</code></td>
            <td>${v.recoveryConfigured ? `<span class="state">Ready (#${esc(v.recoveryFingerprint || '')})</span>` : '<span class="state muted">None</span>'}</td>
            <td>${esc(fmtShortTime(ts))}</td>
          </tr>`;
        })
        .join('');
    }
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
  const mk = d.masterKeyInfo || {};

  const doCount = Number(d.quota?.cloudflare?.durableObjectsUsed || 0);
  if ($('vaultDoCount')) $('vaultDoCount').textContent = String(doCount);
  if ($('vaultDoCheck')) {
    const ok = doCount === 0;
    $('vaultDoCheck').className = `vq-check ${ok ? 'ok' : 'warn'}`;
    $('vaultDoCheck').textContent = ok ? '✓' : '!';
  }

  if ($('vaultBotCount')) $('vaultBotCount').textContent = String(bots.length);
  if ($('vaultBotHealthSub')) $('vaultBotHealthSub').textContent = `${healthyBots} healthy · ${coolingBots} cooldown`;
  if ($('vaultBotCheck')) {
    const tone = healthyBots === 0 ? 'err' : (coolingBots > 0 || healthyBots < bots.length) ? 'warn' : 'ok';
    $('vaultBotCheck').className = `vq-check ${tone}`;
    $('vaultBotCheck').textContent = tone === 'ok' ? '✓' : '!';
  }

  if ($('vaultArchiveCount')) $('vaultArchiveCount').textContent = String(archives.length);
  if ($('vaultArchiveBytesSub')) $('vaultArchiveBytesSub').textContent = `${fmtBytes(totalEncBytes)} encrypted in Telegram`;
  if ($('vaultArchCheck')) {
    $('vaultArchCheck').className = 'vq-check ok';
    $('vaultArchCheck').textContent = '✓';
  }

  if ($('vaultKeyStatus')) {
    $('vaultKeyStatus').textContent = mk.sealedLocked
      ? `LOCKED · v${mk.currentVersion || 0}`
      : d.masterKeyConfigured
        ? `ARMED · v${mk.currentVersion || 1}`
        : 'NEEDS INIT';
    $('vaultKeyStatus').style.color = mk.sealedLocked ? '#ef4444' : d.masterKeyConfigured ? '#10b981' : '#f59e0b';
  }
  if ($('vaultKeyCheck')) {
    const tone = mk.sealedLocked ? 'err' : d.masterKeyConfigured ? 'ok' : 'warn';
    $('vaultKeyCheck').className = `vq-check ${tone}`;
    $('vaultKeyCheck').textContent = tone === 'ok' ? '✓' : '!';
  }
  if ($('vaultKeySub')) {
    const parts = [
      d.masterKeyConfigured ? `MK #${mk.keyFingerprint || 'ready'}` : 'Generate Server Master Key',
      d.passphraseSecretConfigured ? 'CI Passphrase (6+) armed' : 'Dual-Factor: Passphrase (6+ chars)'
    ];
    $('vaultKeySub').textContent = parts.join(' · ');
  }

  renderQuotaMeters(d);
  const isOwner = vs.roleAtLeast('owner');
  renderMasterKeyPanel(d, isOwner);

  // Bots table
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
            <td>
              <div class="vq-bot-cell">
                <span class="vq-tg-badge" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M21.8 4.6c.2-.9-.6-1.6-1.5-1.3L2.8 10.1c-.9.3-.9 1.6 0 1.9l4.5 1.4 1.7 5.2c.2.8 1.2 1 1.8.4l2.5-2.5 4.8 3.5c.8.6 1.9.1 2.1-.8l1.6-14.6zM8.7 13.1l9.2-5.8-7.4 7.1-.3 3.2-1.5-4.5z"/></svg>
                </span>
                <div>
                  <b>${esc(b.label)}</b>
                  <div style="font-size:11px;color:var(--muted)">@${esc(b.username || 'bot')} · ${esc(b.maskedToken)}</div>
                </div>
              </div>
            </td>
            <td><span class="state ${b.role === 'primary' ? '' : 'purple'}">${esc(b.role)}</span></td>
            <td>${healthBadge}${b.lastError ? `<div style="font-size:10px;color:#fca5a5">${esc(b.lastError.slice(0, 48))}</div>` : ''}</td>
            <td>${Number(b.dailyRequests || 0)}</td>
            <td style="white-space:nowrap">${actions}</td>
          </tr>`;
        })
        .join('');
    }
  }

  // Chat type auto-detection helpers
  if (!vs.autoDetectedIds) vs.autoDetectedIds = new Set();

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
  renderNotifChatTypeHint(nCfg.chatKind ? nCfg : null);
  const botSel = $('vNotifBotSelect');
  if (botSel) {
    const opts = ['<option value="auto">Auto (Default Worker Bot / First Healthy)</option>'];
    for (const b of bots) {
      opts.push(`<option value="${esc(b.id)}">${esc(b.label)} (@${esc(b.username || b.id)})</option>`);
    }
    botSel.innerHTML = opts.join('');
    botSel.value = nCfg.preferredBotId || 'auto';
  }
  const colHint = $('vCollectorStatusHint');
  if (colHint) {
    const cs = d.collectorStatus || null;
    if (!cs || !cs.lastRunAtMs) {
      colHint.style.color = 'var(--muted)';
      colHint.textContent = 'Auto-collector: every 6h cron + live audit log forwarding to matching Telegram topic threads.';
    } else if (cs.lastOk) {
      const when = new Date(Number(cs.lastRunAtMs)).toLocaleString();
      const topicTxt = cs.lastThreadId ? `${cs.lastTopic || 'status'}:#${cs.lastThreadId}` : (cs.lastTopic || 'main');
      colHint.style.color = 'var(--emerald)';
      colHint.textContent = `✓ Last snapshot sent ${when} → ${cs.lastChatId || '—'} (${topicTxt})${cs.lastBotUsername ? ` via @${cs.lastBotUsername}` : ''}`;
    } else {
      const when = new Date(Number(cs.lastRunAtMs)).toLocaleString();
      colHint.style.color = 'var(--amber)';
      colHint.textContent = `⚠ Last snapshot failed ${when}: ${cs.lastError || 'unknown_error'}`;
    }
  }

  // Multi-Destinations table
  const destBody = $('vaultDestinationsBody');
  const pendingAutoDetect = [];
  if (destBody) {
    if (destinations.length === 0) {
      destBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted)">No supergroups or private channels added yet. Click "+ Add Supergroup / Channel".</td></tr>';
    } else {
      destBody.innerHTML = destinations
        .map((dest) => {
          const threads = dest.threads || {};
          const threadEntries = Object.entries(threads).filter(([, v]) => Number(v) > 0);
          const previewEntries = threadEntries.slice(0, 5);
          const previewChips = previewEntries
            .map(([k, v]) => `<span class="vq-topic-chip">${esc(k)}:#${Number(v)}</span>`)
            .join('');
          const modeBadge = dest.syncMode === 'mirror'
            ? '<span class="state purple">Mirror (All)</span>'
            : '<span class="state">Primary</span>';
          const statusBadge = dest.enabled !== false
            ? '<span class="state">Active</span>'
            : '<span class="state muted">Disabled</span>';
          const detectedKind = dest.chatKind || (dest.isForum === true ? 'forum_group' : '');
          const typeBadge = chatKindBadgeHtml(detectedKind, dest.chatKindLabel);
          const supportsTopics = detectedKind === 'forum_group'
            ? true
            : (detectedKind === 'channel' || detectedKind === 'supergroup' || detectedKind === 'group' || detectedKind === 'private')
              ? false
              : dest.supportsTopics !== false;

          if (!detectedKind && dest.chatId && /^\-?\d{5,20}$/.test(String(dest.chatId).trim()) && !vs.autoDetectedIds.has(dest.id)) {
            vs.autoDetectedIds.add(dest.id);
            pendingAutoDetect.push(dest);
          }

          const totalTopics = ALL_TOPIC_KEYS.length;
          const configuredCount = ALL_TOPIC_KEYS.filter((k) => Number(threads[k] || 0) > 0).length;
          const missingTopics = Math.max(0, totalTopics - configuredCount);
          const emptyThreadLabel = detectedKind === 'channel'
            ? '<span style="color:var(--muted);font-size:11px">Channel broadcast (no topics)</span>'
            : (detectedKind === 'supergroup' || detectedKind === 'group')
              ? '<span style="color:var(--muted);font-size:11px">Main chat (Topics OFF)</span>'
              : detectedKind === 'private'
                ? '<span style="color:var(--muted);font-size:11px">Direct chat (no topics)</span>'
                : '<span style="color:var(--muted);font-size:11px">Main chat (no topics)</span>';

          const showAllBtn = supportsTopics || threadEntries.length > 0
            ? `<button type="button" class="vq-topic-more-btn" data-vdest-showtopics="${esc(dest.id)}" title="Show all ${totalTopics} recommended &amp; core topic threads">Show All (${configuredCount}/${totalTopics})</button>`
            : '';
          const topicsCellHtml = threadEntries.length > 0
            ? `<div class="vq-topic-preview">${previewChips}${showAllBtn}</div>`
            : `<div class="vq-topic-preview">${emptyThreadLabel}${showAllBtn}</div>`;

          const autoTopicsBtn = isOwner && missingTopics > 0 && supportsTopics
            ? `<button type="button" class="btn sm tg" data-vdest-autotopics="${esc(dest.id)}" title="Auto-create next batch (up to 12) of ${missingTopics} missing Telegram forum topic(s)">⚡ Auto Topics (${missingTopics})</button>`
            : '';
          const detectBtn = `<button type="button" class="btn sm" data-vdest-detect="${esc(dest.id)}" title="Auto-detect whether this chat_id is a Channel, Group, or Topic-Based Group">Detect</button>`;
          const actions = isOwner
            ? `${autoTopicsBtn}
               ${detectBtn}
               <button type="button" class="btn sm" data-vdest-test="${esc(dest.id)}">Test</button>
               <button type="button" class="btn sm" data-vdest-edit="${esc(dest.id)}">Edit</button>
               ${dest.source !== 'worker_secret' ? `<button type="button" class="btn sm danger" data-vdest-del="${esc(dest.id)}">✕</button>` : ''}`
            : `${detectBtn}<button type="button" class="btn sm" data-vdest-test="${esc(dest.id)}">Test</button>`;
          const metaTitle = dest.chatTitle && dest.chatTitle !== dest.label
            ? `<div style="font-size:10px;color:var(--cyan)">${esc(dest.chatTitle)}${dest.chatUsername ? ` (@${esc(dest.chatUsername)})` : ''}</div>`
            : '';
          return `<tr>
            <td><b>${esc(dest.label || dest.id)}</b>${metaTitle}<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px">${typeBadge}<span style="font-size:10px;color:var(--muted)">${esc(dest.id)}</span></div></td>
            <td><code style="font-size:11px">${esc(dest.chatId || '—')}</code>${dest.backupChatId ? `<div style="font-size:10px;color:var(--muted)">Failover: ${esc(dest.backupChatId)}</div>` : ''}</td>
            <td>${modeBadge}</td>
            <td style="white-space:normal">${topicsCellHtml}</td>
            <td>${statusBadge}</td>
            <td style="white-space:nowrap">${actions}</td>
          </tr>`;
        })
        .join('');
    }
  }

  // Silently auto-detect legacy destination rows that don't have chatKind persisted yet
  if (pendingAutoDetect.length > 0 && vs.apiFetch) {
    Promise.allSettled(
      pendingAutoDetect.slice(0, 4).map((dest) =>
        vs.apiFetch('/admin/vault/destinations/detect', {
          method: 'POST',
          body: {
            chatId: dest.chatId,
            destId: dest.source !== 'worker_secret' ? dest.id : '',
            persist: Boolean(isOwner && dest.source !== 'worker_secret')
          }
        })
      )
    ).then((results) => {
      let updated = false;
      results.forEach((r, idx) => {
        if (r.status === 'fulfilled' && r.value.ok && r.value.data?.ok) {
          const dest = pendingAutoDetect[idx];
          const info = r.value.data;
          dest.chatType = info.type;
          dest.chatKind = info.chatKind;
          dest.chatKindLabel = info.chatKindLabel;
          dest.isForum = info.isForum;
          dest.supportsTopics = info.supportsTopics;
          dest.chatTitle = info.title;
          dest.chatUsername = info.username;
          updated = true;
        }
      });
      if (updated) renderVault();
    });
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

  // Archives catalog (category filter + collapse/expand)
  const filterSel = $('vaultArchiveFilter');
  if (filterSel && filterSel.value !== vs.archiveFilter) {
    filterSel.value = vs.archiveFilter || 'all';
  }
  const activeFilter = vs.archiveFilter || 'all';
  const filteredArchives = activeFilter === 'all'
    ? archives
    : archives.filter((a) => String(a.category || 'logs').toLowerCase() === activeFilter.toLowerCase());
  const visibleArchives = vs.archiveExpanded ? filteredArchives : filteredArchives.slice(0, 8);

  const expandBtn = $('vaultArchiveExpandBtn');
  if (expandBtn) {
    if (filteredArchives.length <= 8) {
      expandBtn.textContent = filteredArchives.length === 0 ? 'No Archives' : `${filteredArchives.length} Total`;
      expandBtn.disabled = true;
    } else {
      expandBtn.disabled = false;
      expandBtn.textContent = vs.archiveExpanded
        ? 'Show Latest 8'
        : `View All Archives (${filteredArchives.length}) →`;
    }
  }

  const archBody = $('vaultArchivesBody');
  if (archBody) {
    if (filteredArchives.length === 0) {
      const emptyMsg = activeFilter === 'all'
        ? 'No encrypted Telegram archives created yet. Upload a large file or click "System Snapshot" above.'
        : `No archives found under "${esc(activeFilter)}". Switch category filter to view other archives.`;
      archBody.innerHTML = `<tr><td colspan="8"><div class="vq-empty-catalog"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><span>${emptyMsg}</span></div></td></tr>`;
    } else {
      archBody.innerHTML = visibleArchives
        .map((a) => {
          const mirrorCount = Array.isArray(a.mirrorPointers) ? a.mirrorPointers.length : 0;
          const title = a.originalFilename || a.archiveId || a.id;
          const isEnv2 = a.encryptionScheme === 'envelope-v2' || a.hasWrappedDek || Number(a.v) === 2;
          const encBadge = isEnv2
            ? `<span class="state">Envelope v2</span> <span class="state purple">v${Number(a.keyVersion || 1)}</span>`
            : '<span class="state muted">Legacy v1</span>';
          return `<tr>
            <td><b>${esc(title)}</b><div style="font-size:10.5px;color:var(--muted)"><code>${esc(a.archiveId || a.id)}</code></div></td>
            <td><span class="state purple">${esc(a.category || 'logs')}</span></td>
            <td style="white-space:nowrap">${encBadge}</td>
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

function openMasterKeyRevealModal({
  title,
  keyVersion,
  keyFingerprint,
  masterKeyOneTime = '',
  recoveryKeyOneTime = '',
  rewrappedCount = null,
  summaryLine = ''
}) {
  vs.openModal(
    title,
    `<div style="display:flex;flex-direction:column;gap:12px">
      <div class="notice warn">
        <b>Save these keys immediately!</b> Neither key is stored in plaintext anywhere on the server and will <b>not</b> be shown again.
      </div>
      ${summaryLine ? `<div style="font-size:12.5px;color:var(--txt)">${esc(summaryLine)}</div>` : ''}
      ${rewrappedCount !== null ? `<div class="pill cyan">Key v${Number(keyVersion)} (#${esc(keyFingerprint || '')}) · ${Number(rewrappedCount)} archive DEK(s) re-wrapped without touching Telegram chunks</div>` : ''}
      ${masterKeyOneTime ? `<div class="field">
        <label>Server-Generated VAULT_MASTER_KEY (v${Number(keyVersion)}) — Paste into GitHub Secret <code>VAULT_MASTER_KEY</code></label>
        <div style="display:flex;gap:6px">
          <input id="vRevMkVal" type="text" readonly value="${esc(masterKeyOneTime)}" style="font-family:monospace;font-size:12px">
          <button type="button" class="btn sm primary" id="vRevMkCopy">Copy</button>
        </div>
      </div>` : ''}
      ${recoveryKeyOneTime ? `<div class="field">
        <label>Offline Recovery Key (Keep safe in a password manager — restores Master Key if sealed/lost)</label>
        <div style="display:flex;gap:6px">
          <input id="vRevRkVal" type="text" readonly value="${esc(recoveryKeyOneTime)}" style="font-family:monospace;font-size:12px">
          <button type="button" class="btn sm primary" id="vRevRkCopy">Copy</button>
        </div>
      </div>` : ''}
      <div class="modal-actions">
        <button type="button" class="btn" id="vRevDownloadKit">↓ Download Emergency Kit (.txt)</button>
        <button type="button" class="btn primary" id="vRevClose">I Have Saved These Keys</button>
      </div>
    </div>`
  );
  if ($('vRevMkCopy')) $('vRevMkCopy').onclick = () => copyTextSafe(masterKeyOneTime, 'VAULT_MASTER_KEY');
  if ($('vRevRkCopy')) $('vRevRkCopy').onclick = () => copyTextSafe(recoveryKeyOneTime, 'Recovery Key');
  if ($('vRevDownloadKit')) {
    $('vRevDownloadKit').onclick = () => {
      const kit = [
        `ADMxTV IPSTV Vault — Emergency Key Kit (Key Version v${Number(keyVersion)})`,
        `Generated: ${new Date().toISOString()}`,
        `Fingerprint: #${keyFingerprint || ''}`,
        '',
        masterKeyOneTime ? `VAULT_MASTER_KEY=${masterKeyOneTime}` : '',
        recoveryKeyOneTime ? `VAULT_RECOVERY_KEY=${recoveryKeyOneTime}` : '',
        '',
        'NOTE: Dual-factor access also requires your 6+ char VAULT_PASSPHRASE (GitHub Secret / Admin memory).'
      ].filter((l) => l !== '').join('\n');
      triggerDownloadBytes(`admxtv-vault-key-v${Number(keyVersion)}.txt`, kit, 'text/plain');
    };
  }
  if ($('vRevClose')) $('vRevClose').onclick = vs.closeModal;
}

function openRecoverMasterKeyModal() {
  const mk = vs.data?.masterKeyInfo || {};
  vs.openModal(
    'Recover Server Master Key via Recovery Key',
    `<form id="vRecForm" style="display:flex;flex-direction:column;gap:10px">
      <div class="notice info">
        Enter the offline <b>Recovery Key</b> generated when your Master Key was created or rotated. Recovering unseals your key and optionally rotates into a fresh version, re-wrapping all archive DEKs automatically.
      </div>
      <div class="field">
        <label for="vRecKeyInput">Recovery Key (ADMRK-…)</label>
        <input id="vRecKeyInput" type="password" autocomplete="off" required placeholder="ADMRK-XXXXXX-XXXXXX-…">
      </div>
      <div class="field">
        <label for="vRecTargetVer">Target Key Version (leave default for current v${Number(mk.currentVersion || 1)})</label>
        <input id="vRecTargetVer" type="number" min="1" value="${Number(mk.currentVersion || 1)}">
      </div>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px">
        <input id="vRecRotateAfter" type="checkbox" checked> Rotate immediately to a new Master Key &amp; Recovery Key after recovery (Recommended)
      </label>
      <div class="modal-actions">
        <button type="button" class="btn" id="vRecCancel">Cancel</button>
        <button type="submit" class="btn primary" id="vRecSubmit">Verify &amp; Recover Master Key</button>
      </div>
    </form>`
  );
  if ($('vRecCancel')) $('vRecCancel').onclick = vs.closeModal;
  const form = $('vRecForm');
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('vRecSubmit');
      if (btn) btn.disabled = true;
      try {
        const res = await vs.apiFetch('/admin/vault/master-key/recover', {
          method: 'POST',
          body: {
            recoveryKey: $('vRecKeyInput').value.trim(),
            targetVersion: Number($('vRecTargetVer').value || mk.currentVersion || 1),
            rotateAfterRecover: Boolean($('vRecRotateAfter').checked)
          }
        });
        if (!res.ok || !res.data.ok) {
          vs.toast(res.data?.error || 'Master Key recovery failed.');
          return;
        }
        vs.closeModal();
        openMasterKeyRevealModal({
          title: res.data.rotatedAfterRecover ? 'Master Key Recovered & Rotated' : 'Master Key Recovered & Re-Sealed',
          keyVersion: res.data.currentVersion || res.data.recoveredVersion,
          keyFingerprint: res.data.keyFingerprint || '',
          masterKeyOneTime: res.data.masterKeyOneTime || '',
          recoveryKeyOneTime: res.data.recoveryKeyOneTime || '',
          rewrappedCount: res.data.rotatedAfterRecover ? Number(res.data.rewrappedCount || 0) : null,
          summaryLine: `Recovered Master Key v${res.data.recoveredVersion}${res.data.rotatedAfterRecover ? ` and rotated cleanly to v${res.data.currentVersion}.` : '.'}`
        });
        await loadVaultOverview({ silent: true });
      } finally {
        if (btn) btn.disabled = false;
      }
    };
  }
}

function openAddBotModal() {
  vs.openModal(
    'Add Telegram Bot to Rotation Pool',
    `<form id="vAddBotForm">
      <div class="field"><label for="vNewBotLabel">Label</label><input id="vNewBotLabel" type="text" placeholder="Archive Bot #2"></div>
      <div class="field" style="margin-top:8px"><label for="vNewBotToken">Bot Token (encrypted with Server Master Key)</label><input id="vNewBotToken" type="password" autocomplete="off" required placeholder="123456789:ABC…"></div>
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

const TOPIC_FIELDS = ALL_TOPIC_FIELDS;

function collectModalThreads() {
  const out = {};
  for (const f of TOPIC_FIELDS) {
    out[f.cat] = $(f.inputId)?.value ?? '';
  }
  return out;
}

function collectModalTopicNames() {
  const out = {};
  for (const f of TOPIC_FIELDS) {
    const v = String($(f.nameId)?.value || '').trim();
    if (v) out[f.cat] = v;
  }
  return out;
}

function chatKindMeta(kind, fallbackLabel = '') {
  switch (String(kind || '').toLowerCase()) {
    case 'forum_group':
      return { cls: '', icon: '🧵', label: 'Topic-Based Group', hint: 'Forum Topics ON — supports per-category Topic IDs & ⚡ Auto-Create.' };
    case 'channel':
      return { cls: 'purple', icon: '📢', label: 'Channel', hint: 'Broadcast Channel — Forum Topics are not supported; messages post directly to main channel.' };
    case 'supergroup':
      return { cls: 'pending', icon: '👥', label: 'Supergroup', hint: 'Standard Supergroup (Topics OFF). Enable "Topics" in Telegram Group Info to use Forum Threads.' };
    case 'group':
      return { cls: 'pending', icon: '👥', label: 'Group', hint: 'Basic Telegram Group — Forum Topics are not supported.' };
    case 'private':
      return { cls: 'cyan', icon: '👤', label: 'Private Chat', hint: 'Direct User / Bot chat — Forum Topics are not supported.' };
    default:
      return { cls: 'muted', icon: '❔', label: fallbackLabel || 'Unverified ID', hint: 'Click Detect to inspect this chat_id via Telegram Bot API.' };
  }
}

function chatKindBadgeHtml(kind, fallbackLabel = '') {
  const m = chatKindMeta(kind, fallbackLabel);
  return `<span class="state ${m.cls}" title="${esc(m.hint)}">${m.icon} ${esc(m.label)}</span>`;
}

function renderNotifChatTypeHint(info) {
  const el = $('vNotifChatTypeHint');
  const threadInput = $('vNotifThreadId');
  if (!el) return;
  if (!info || !info.chatKind) {
    el.innerHTML = '';
    if (threadInput) threadInput.placeholder = '0 = main channel/chat';
    return;
  }
  const m = chatKindMeta(info.chatKind, info.chatKindLabel);
  const titlePart = info.chatTitle || info.title ? ` · <b style="color:var(--txt)">${esc(info.chatTitle || info.title)}</b>` : '';
  el.innerHTML = `${chatKindBadgeHtml(info.chatKind, info.chatKindLabel)}${titlePart} <span style="margin-left:4px">${info.supportsTopics ? 'Topics supported' : 'No topics (use 0)'}</span>`;
  if (threadInput) {
    threadInput.placeholder = info.supportsTopics ? 'Enter Forum Topic ID (optional)' : '0 (no topics for this chat)';
  }
}

function openTopicsCatalogModal(dest) {
  if (!dest) return;
  const isOwner = vs.roleAtLeast('owner');
  const detectedKind = dest.chatKind || (dest.isForum === true ? 'forum_group' : '');
  const supportsTopics = detectedKind === 'forum_group'
    ? true
    : (detectedKind === 'channel' || detectedKind === 'supergroup' || detectedKind === 'group' || detectedKind === 'private')
      ? false
      : dest.supportsTopics !== false;

  const getThreads = () => dest.threads || {};
  const countStats = () => {
    const th = getThreads();
    const active = ALL_TOPIC_KEYS.filter((k) => Number(th[k] || 0) > 0).length;
    return { total: ALL_TOPIC_KEYS.length, active, missing: ALL_TOPIC_KEYS.length - active };
  };

  let mode = 'all';
  let query = '';
  const s0 = countStats();

  vs.openModal(
    `All Topic Threads · ${dest.label || dest.id}`,
    `<div style="display:flex;flex-direction:column;gap:11px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${chatKindBadgeHtml(detectedKind, dest.chatKindLabel)}
          <span class="pill cyan" id="tmStatBadge">${s0.active} / ${s0.total} Configured</span>
          <code style="font-size:11px;color:var(--muted)">${esc(dest.chatId || '—')}</code>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${isOwner && supportsTopics ? `<button type="button" class="btn sm tg" id="tmAutoAllBtn">⚡ Auto Create (Batch 12)</button>` : ''}
          ${isOwner ? `<button type="button" class="btn sm primary" id="tmEditBtn">Edit Topic IDs</button>` : ''}
        </div>
      </div>

      <div class="vq-tm-toolbar">
        <input type="search" id="tmSearchInput" class="vq-tm-search" placeholder="Search topic key or description (e.g. backup, error, bot, নিরাপত্তা)…">
        <div class="vq-tm-pills" id="tmFilterPills">
          <button type="button" class="vq-tm-pill active" data-tm-mode="all">All (${s0.total})</button>
          <button type="button" class="vq-tm-pill" data-tm-mode="active">Active (${s0.active})</button>
          <button type="button" class="vq-tm-pill" data-tm-mode="missing">Missing (${s0.missing})</button>
        </div>
      </div>

      <div id="tmStatusLine" style="display:none;font-size:11.5px;padding:7px 10px;border-radius:8px;border:1px solid var(--line);background:#091326"></div>
      <div class="vq-tm-groups" id="tmGroupsWrap"></div>

      <div class="modal-actions">
        <button type="button" class="btn" id="tmCloseBtn">Close</button>
      </div>
    </div>`
  );
  $('modalCard')?.classList.add('modal-wide');

  const setTmStatus = (msg, ok = true) => {
    const el = $('tmStatusLine');
    if (!el) return;
    el.style.display = 'block';
    el.style.color = ok ? 'var(--green)' : 'var(--red)';
    el.style.borderColor = ok ? '#42d6a444' : '#ff718544';
    el.textContent = msg;
  };

  const renderGroups = () => {
    const wrap = $('tmGroupsWrap');
    if (!wrap) return;
    const th = getThreads();
    const st = countStats();
    if ($('tmStatBadge')) $('tmStatBadge').textContent = `${st.active} / ${st.total} Configured`;
    const pillsWrap = $('tmFilterPills');
    if (pillsWrap) {
      pillsWrap.querySelectorAll('[data-tm-mode]').forEach((b) => {
        const m = b.dataset.tmMode;
        b.classList.toggle('active', m === mode);
        if (m === 'all') b.textContent = `All (${st.total})`;
        if (m === 'active') b.textContent = `Active (${st.active})`;
        if (m === 'missing') b.textContent = `Missing (${st.missing})`;
      });
    }
    const q = query.trim().toLowerCase();
    const html = TOPIC_GROUPS.map((group) => {
      const groupSetCount = group.items.filter((it) => Number(th[it.cat] || 0) > 0).length;
      const groupMissing = group.items.length - groupSetCount;
      const filtered = group.items.filter((it) => {
        const isSet = Number(th[it.cat] || 0) > 0;
        if (mode === 'active' && !isSet) return false;
        if (mode === 'missing' && isSet) return false;
        if (!q) return true;
        return (
          it.cat.toLowerCase().includes(q) ||
          it.defaultName.toLowerCase().includes(q) ||
          it.desc.toLowerCase().includes(q) ||
          group.title.toLowerCase().includes(q)
        );
      });
      if (filtered.length === 0) return '';
      const groupAutoBtn = isOwner && supportsTopics && groupMissing > 0
        ? `<button type="button" class="btn sm tg" data-tm-autogroup="${esc(group.id)}">⚡ Auto (${groupMissing})</button>`
        : '';
      const itemsHtml = filtered
        .map((it) => {
          const tid = Number(th[it.cat] || 0);
          const badge = tid > 0
            ? `<span class="state">#${tid}</span>`
            : '<span class="state muted">Unset</span>';
          return `<div class="vq-tm-item ${tid > 0 ? 'is-set' : ''}">
            <div class="vq-tm-item-meta">
              <code>${esc(it.cat)}</code>
              <small title="${esc(it.desc)}">${esc(it.desc)}</small>
            </div>
            ${badge}
          </div>`;
        })
        .join('');
      return `<div class="vq-tm-group">
        <div class="vq-tm-group-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <b>${esc(group.title)}</b>
            <span class="state muted" style="font-size:10px">${groupSetCount}/${group.items.length}</span>
          </div>
          ${groupAutoBtn}
        </div>
        <div class="vq-tm-grid">${itemsHtml}</div>
      </div>`;
    }).join('');
    wrap.innerHTML = html || '<div style="text-align:center;color:var(--muted);padding:18px">No matching topics found.</div>';
  };

  renderGroups();

  if ($('tmCloseBtn')) $('tmCloseBtn').onclick = vs.closeModal;
  if ($('tmEditBtn')) $('tmEditBtn').onclick = () => openDestinationModal(dest);
  if ($('tmSearchInput')) {
    let tmSearchTimer = null;
    $('tmSearchInput').addEventListener('input', (e) => {
      query = e.target.value || '';
      clearTimeout(tmSearchTimer);
      tmSearchTimer = setTimeout(() => {
        tmSearchTimer = null;
        renderGroups();
      }, 250);
    });
    $('tmSearchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(tmSearchTimer);
        query = e.target.value || '';
        renderGroups();
      }
    });
  }
  if ($('tmFilterPills')) {
    $('tmFilterPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tm-mode]');
      if (!btn) return;
      mode = btn.dataset.tmMode || 'all';
      renderGroups();
    });
  }

  const runBatchAuto = async (cats, btn) => {
    const prev = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Creating…';
    }
    try {
      const r = await vs.apiFetch('/admin/vault/destinations/auto-topics', {
        method: 'POST',
        body: {
          destId: dest.source !== 'worker_secret' ? dest.id : '',
          chatId: dest.chatId,
          categories: cats || undefined,
          maxPerBatch: 12,
          existingThreads: dest.threads || {}
        }
      });
      if (!r.ok || !r.data?.ok) {
        setTmStatus(r.data?.error || 'Auto-create topics failed. Check Topics ON & Bot Admin rights.', false);
        return;
      }
      dest.threads = r.data.threads || dest.threads || {};
      const createdCount = Object.keys(r.data.created || {}).length;
      const rem = Number(r.data.remainingMissing || 0);
      setTmStatus(
        createdCount > 0
          ? `Created ${createdCount} topic(s) via @${r.data.botUsed || 'bot'}.${rem > 0 ? ` ${rem} missing remaining — click Auto Create again for next batch.` : ' All requested topics are ready!'}`
          : 'All selected topics already have IDs configured.',
        true
      );
      renderGroups();
      renderVault();
      if (r.data.persisted) await loadVaultOverview({ silent: true });
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = prev;
      }
    }
  };

  if ($('tmAutoAllBtn')) {
    $('tmAutoAllBtn').onclick = () => runBatchAuto(null, $('tmAutoAllBtn'));
  }
  if ($('tmGroupsWrap')) {
    $('tmGroupsWrap').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tm-autogroup]');
      if (!btn) return;
      const group = TOPIC_GROUPS.find((g) => g.id === btn.dataset.tmAutogroup);
      if (!group) return;
      runBatchAuto(group.items.map((it) => it.cat), btn);
    });
  }
}

function openDestinationModal(existing = null) {
  const t = existing?.threads || {};
  const topicGroupsHtml = TOPIC_GROUPS.map((group) => {
    const groupFields = TOPIC_FIELDS.filter((f) => f.groupId === group.id);
    const setCount = groupFields.filter((f) => Number(t[f.cat] || 0) > 0).length;
    const fieldsHtml = groupFields.map((f) => `
      <div class="field m-dest-topic-field" data-topic-search="${esc(`${f.cat} ${f.defaultName} ${f.desc}`.toLowerCase())}">
        <label for="${f.inputId}" title="${esc(f.desc)}">${esc(f.cat)} <span style="color:var(--muted);font-weight:400">· ${esc(f.desc)}</span></label>
        <div style="display:flex;gap:6px;align-items:center">
          <input id="${f.inputId}" type="number" min="0" value="${esc(t[f.cat] ?? '')}" placeholder="${f.placeholder}" style="flex:1;min-width:0">
          <button type="button" class="btn sm" data-auto-topic-cat="${f.cat}" title="Auto-create '${esc(f.defaultName)}' topic in Telegram &amp; fill ID">⚡</button>
        </div>
      </div>
    `).join('');
    return `<details class="vq-topic-details" data-dest-group="${esc(group.id)}" ${group.defaultOpen ? 'open' : ''}>
      <summary>
        <span>${esc(group.title)}</span>
        <span style="display:flex;align-items:center;gap:6px">
          <span class="state muted" style="font-size:10px">${setCount}/${groupFields.length}</span>
          <button type="button" class="btn sm tg" data-auto-topic-group="${esc(group.id)}" title="Auto-create missing topics in this group">⚡ Auto Group</button>
        </span>
      </summary>
      <div class="form-grid">${fieldsHtml}</div>
    </details>`;
  }).join('');

  const topicNamesHtml = TOPIC_FIELDS.map((f) => `
    <div class="field">
      <label for="${f.nameId}">${esc(f.cat)}</label>
      <input id="${f.nameId}" type="text" maxlength="64" value="${esc(f.defaultName)}" placeholder="${esc(f.defaultName)}">
    </div>
  `).join('');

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
        <div class="field">
          <label for="mDestChatId">Channel / Group / Topic Group chat_id</label>
          <div style="display:flex;gap:6px;align-items:center">
            <input id="mDestChatId" required value="${esc(existing?.chatId || '')}" placeholder="-1001234567890" style="flex:1;min-width:0">
            <button type="button" class="btn sm" id="mDestDetectBtn" title="Auto-detect whether this chat_id is a Channel, Group, or Topic-Based Group">Detect</button>
          </div>
        </div>
        <div class="field"><label for="mDestBackupChatId">Failover chat_id (optional)</label><input id="mDestBackupChatId" value="${esc(existing?.backupChatId || '')}" placeholder="-1009876543210"></div>

        <div id="mDestDetectCard" style="grid-column:1 / -1;background:#091326;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:11.5px;color:var(--muted);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <span>Enter a numeric <code>chat_id</code> to auto-detect whether it is a <b>Channel</b>, <b>Group</b>, or <b>Topic-Based Forum Group</b>.</span>
        </div>

        <div id="mDestTopicsBanner" style="grid-column:1 / -1;background:#0a1423;border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div id="mDestTopicsBannerText" style="font-size:11.5px;color:var(--muted);line-height:1.4;flex:1;min-width:210px">
            <b style="color:var(--txt)">Forum Topics (${ALL_TOPIC_KEYS.length}):</b> Expand any group below, click <b>⚡ Auto Group</b> or <b>⚡ Auto-Create (Batch 12)</b>, or enter Topic IDs manually.
          </div>
          <button type="button" class="btn sm tg" id="mDestAutoTopicsBtn">⚡ Auto-Create Missing (Batch 12)</button>
        </div>

        <div style="grid-column:1 / -1">
          <input id="mDestTopicSearch" type="search" class="vq-tm-search" style="width:100%" placeholder="Filter all ${ALL_TOPIC_KEYS.length} topics (e.g. vault, bot, security, support)…">
        </div>

        <div style="grid-column:1 / -1;display:flex;flex-direction:column;gap:8px;max-height:42vh;overflow-y:auto;padding-right:4px" id="mDestGroupsContainer">
          ${topicGroupsHtml}
        </div>

        <div class="field" style="grid-column:1 / -1;display:flex;align-items:center">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input id="mDestEnabled" type="checkbox" ${existing?.enabled !== false ? 'checked' : ''}> Destination Enabled</label>
        </div>
      </div>

      <details style="font-size:11.5px;color:var(--muted)">
        <summary style="cursor:pointer">Customize Topic Names (${ALL_TOPIC_KEYS.length} topics — used when clicking ⚡ Auto-Create)</summary>
        <div class="form-grid" style="margin-top:8px;max-height:220px;overflow-y:auto">${topicNamesHtml}</div>
      </details>

      <div id="mDestTopicStatus" style="display:none;font-size:11.5px;padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:#0a1423"></div>

      <div class="modal-actions">
        <button type="button" class="btn" id="mDestCancel">Cancel</button>
        <button type="submit" class="btn primary" id="mDestSubmit">Save Destination</button>
      </div>
    </form>`
  );
  $('modalCard')?.classList.add('modal-wide');

  if ($('mDestCancel')) $('mDestCancel').onclick = vs.closeModal;

  const setTopicStatus = (msg, ok = true) => {
    const el = $('mDestTopicStatus');
    if (!el) return;
    el.style.display = 'block';
    el.style.color = ok ? 'var(--green)' : 'var(--red)';
    el.style.borderColor = ok ? '#42d6a444' : '#ff718544';
    el.textContent = msg;
  };

  let detectTimer = null;
  let detectSeq = 0;

  const applyDetectedChatState = (info, errorMsg = '', inferred = null) => {
    const card = $('mDestDetectCard');
    const bannerText = $('mDestTopicsBannerText');
    const autoBtn = $('mDestAutoTopicsBtn');
    const topicFields = document.querySelectorAll('.m-dest-topic-field');
    if (!card) return;

    if (!info) {
      card.style.borderColor = errorMsg ? '#f7bd6155' : 'var(--line)';
      const inferredLine = inferred && inferred.chatKindLabel
        ? `<div style="margin-top:4px;color:var(--txt)">Format hint: ${esc(inferred.chatKindLabel)} — ${esc(inferred.hint || '')}</div>`
        : '';
      card.innerHTML = `<div style="line-height:1.45">${errorMsg ? `<span style="color:#fcd34d">⚠ ${esc(errorMsg)}</span>` : 'Enter a numeric <code>chat_id</code> to auto-detect type.'}${inferredLine}</div>`;
      if (autoBtn) {
        autoBtn.disabled = false;
        autoBtn.title = 'Auto-create missing Telegram Forum Topics';
      }
      if (bannerText) {
        bannerText.innerHTML = '<b style="color:var(--txt)">Forum Topics:</b> Click <b>⚡ Auto-Create</b> to create missing topics via Bot API (requires Group <b>Topics ON</b> + Bot Admin <b>Manage Topics</b>), or type/edit any ID manually below.';
      }
      topicFields.forEach((f) => { f.style.opacity = '1'; });
      return;
    }

    const m = chatKindMeta(info.chatKind, info.chatKindLabel);
    const supportsTopics = info.supportsTopics !== undefined ? Boolean(info.supportsTopics) : info.chatKind === 'forum_group';
    const titleStr = info.title || info.chatTitle || info.chatId || '';
    const userPart = info.username || info.chatUsername ? ` (@${esc(info.username || info.chatUsername)})` : '';
    const viaBot = info.botUsername ? ` · Verified via @${esc(info.botUsername)}` : '';
    card.style.borderColor = supportsTopics ? '#42d6a455' : info.chatKind === 'channel' ? '#a78bfa55' : '#f7bd6155';
    card.innerHTML = `<div style="display:flex;flex-direction:column;gap:4px;flex:1">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        ${chatKindBadgeHtml(info.chatKind, info.chatKindLabel)}
        <b style="color:var(--txt)">${esc(titleStr)}${userPart}</b>
        <span style="font-size:10.5px;color:var(--muted)">ID: <code>${esc(info.chatId)}</code>${viaBot}</span>
      </div>
      <div style="font-size:11px;color:var(--muted)">${esc(m.hint)}</div>
    </div>`;

    const labelEl = $('mDestLabel');
    if (labelEl && !labelEl.value.trim() && (info.title || info.chatTitle)) {
      labelEl.value = String(info.title || info.chatTitle).slice(0, 64);
    }

    if (autoBtn) {
      autoBtn.disabled = !supportsTopics;
      autoBtn.title = supportsTopics
        ? 'Auto-create missing Telegram Forum Topics'
        : `Disabled: ${m.label} does not support Forum Topics`;
    }
    if (bannerText) {
      bannerText.innerHTML = supportsTopics
        ? `<b style="color:var(--green)">Topic-Based Group Detected:</b> Forum Topics are <b>ON</b>. Click <b>⚡ Auto-Create</b> or edit per-category Topic IDs below.`
        : `<b style="color:var(--amber)">${m.icon} ${esc(m.label)} Detected:</b> ${esc(m.hint)} Topic IDs are optional/unused for this chat type.`;
    }
    topicFields.forEach((f) => {
      f.style.opacity = supportsTopics ? '1' : '0.58';
    });
  };

  const runDetectChat = async (manualTrigger = false) => {
    const chatId = $('mDestChatId')?.value.trim() || '';
    if (!/^-?\d{5,20}$/.test(chatId)) {
      applyDetectedChatState(null, manualTrigger ? 'Enter a valid numeric Telegram chat_id first (e.g. -1001234567890).' : '');
      return;
    }
    const seq = ++detectSeq;
    const btn = $('mDestDetectBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '…';
    }
    const card = $('mDestDetectCard');
    if (card) {
      card.style.borderColor = '#22d3ee55';
      card.innerHTML = '<span style="color:var(--cyan)">Auto-detecting Telegram chat type (Channel / Group / Topic Group)…</span>';
    }
    try {
      const res = await vs.apiFetch('/admin/vault/destinations/detect', {
        method: 'POST',
        body: {
          chatId,
          destId: existing?.id && existing.source !== 'worker_secret' ? existing.id : '',
          persist: Boolean(existing?.id && existing.source !== 'worker_secret' && vs.roleAtLeast('owner'))
        }
      });
      if (seq !== detectSeq) return;
      if (res.ok && res.data?.ok) {
        applyDetectedChatState(res.data);
        if (manualTrigger) vs.toast(`Detected: ${res.data.chatKindLabel}${res.data.title ? ` (${res.data.title})` : ''}`);
      } else {
        applyDetectedChatState(null, res.data?.error || 'Could not detect chat type.', res.data?.inferred || null);
      }
    } catch (e) {
      if (seq === detectSeq) applyDetectedChatState(null, e.message || 'Auto-detect request failed.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Detect';
      }
    }
  };

  if ($('mDestDetectBtn')) {
    $('mDestDetectBtn').onclick = () => runDetectChat(true);
  }
  if ($('mDestChatId')) {
    $('mDestChatId').addEventListener('input', () => {
      if (detectTimer) clearTimeout(detectTimer);
      detectTimer = setTimeout(() => runDetectChat(false), 650);
    });
  }
  if (existing?.chatKind) {
    applyDetectedChatState(existing);
  } else if (existing?.chatId && /^\-?\d{5,20}$/.test(String(existing.chatId).trim())) {
    runDetectChat(false);
  }

  const runAutoCreate = async (categories = null, overwriteExisting = false, triggerBtn = null) => {
    const chatId = $('mDestChatId')?.value.trim() || '';
    if (!/^-?\d{5,20}$/.test(chatId)) {
      return setTopicStatus('Enter a valid numeric Supergroup chat_id first (e.g. -1001234567890).', false);
    }
    const prevLabel = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = 'Creating…';
    }
    setTopicStatus(
      categories && categories.length === 1
        ? `Auto-creating Telegram topic for ${categories[0]}…`
        : 'Checking Supergroup forum status & auto-creating missing Telegram topics…',
      true
    );
    try {
      const res = await vs.apiFetch('/admin/vault/destinations/auto-topics', {
        method: 'POST',
        body: {
          destId: existing?.id && existing.source !== 'worker_secret' ? existing.id : '',
          chatId,
          categories: categories || undefined,
          maxPerBatch: 12,
          overwriteExisting,
          existingThreads: collectModalThreads(),
          topicNames: collectModalTopicNames()
        }
      });
      if (!res.ok || !res.data.ok) {
        const errMsg = res.data?.error || 'Could not auto-create Telegram topics.';
        setTopicStatus(errMsg, false);
        vs.toast(errMsg);
        return;
      }
      const createdMap = res.data.created || {};
      const allThreads = res.data.threads || {};
      for (const f of TOPIC_FIELDS) {
        const inputEl = $(f.inputId);
        if (inputEl && allThreads[f.cat] > 0) {
          inputEl.value = String(allThreads[f.cat]);
          if (createdMap[f.cat]) {
            inputEl.style.borderColor = 'var(--green)';
          }
        }
      }
      const createdNames = Object.entries(createdMap).map(([c, info]) => `${c} (#${info.threadId})`);
      const errCount = Array.isArray(res.data.errors) ? res.data.errors.length : 0;
      const rem = Number(res.data.remainingMissing || 0);
      if (createdNames.length > 0) {
        const saveNote = res.data.persisted
          ? 'Saved to destination!'
          : 'IDs filled below — click Save Destination.';
        const remNote = rem > 0 ? ` (${rem} missing remaining — click again for next batch.)` : '';
        setTopicStatus(
          `Created ${createdNames.length} topic(s) via @${res.data.botUsed || 'bot'}: ${createdNames.join(', ')}. ${saveNote}${remNote}`,
          errCount === 0
        );
        if (res.data.persisted) await loadVaultOverview({ silent: true });
      } else {
        setTopicStatus('All selected categories already have Topic IDs. Clear or edit an ID manually to regenerate.', true);
      }
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = prevLabel;
      }
    }
  };

  if ($('mDestAutoTopicsBtn')) {
    $('mDestAutoTopicsBtn').onclick = () => runAutoCreate(null, false, $('mDestAutoTopicsBtn'));
  }
  if ($('mDestTopicSearch')) {
    let destTopicSearchTimer = null;
    const applyDestTopicFilter = (rawVal) => {
      clearTimeout(destTopicSearchTimer);
      const q = String(rawVal || '').trim().toLowerCase();
      document.querySelectorAll('#mDestGroupsContainer [data-dest-group]').forEach((det) => {
        let matched = 0;
        det.querySelectorAll('.m-dest-topic-field').forEach((fld) => {
          const hay = fld.dataset.topicSearch || '';
          const show = !q || hay.includes(q);
          fld.style.display = show ? '' : 'none';
          if (show) matched++;
        });
        det.style.display = matched > 0 ? '' : 'none';
        if (q && matched > 0) det.open = true;
      });
    };
    $('mDestTopicSearch').addEventListener('input', (e) => {
      const val = e.target.value || '';
      clearTimeout(destTopicSearchTimer);
      destTopicSearchTimer = setTimeout(() => {
        destTopicSearchTimer = null;
        applyDestTopicFilter(val);
      }, 250);
    });
    $('mDestTopicSearch').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyDestTopicFilter(e.target.value || '');
      }
    });
  }

  const form = $('vDestModalForm');
  if (form) {
    form.querySelectorAll('[data-auto-topic-group]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const grp = TOPIC_GROUPS.find((g) => g.id === btn.dataset.autoTopicGroup);
        if (!grp) return;
        runAutoCreate(grp.items.map((it) => it.cat), false, btn);
      };
    });
    form.querySelectorAll('[data-auto-topic-cat]').forEach((btn) => {
      btn.onclick = () => {
        const cat = btn.dataset.autoTopicCat;
        const fieldDef = TOPIC_FIELDS.find((f) => f.cat === cat);
        const curVal = Number($(fieldDef?.inputId || '')?.value || 0);
        if (curVal > 0 && !confirm(`Topic ID for "${cat}" is already #${curVal}. Create a brand-new Telegram topic and replace this ID?`)) {
          return;
        }
        runAutoCreate([cat], curVal > 0, btn);
      };
    });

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
            threads: collectModalThreads()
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
    'Create Envelope v2 Encrypted Snapshot',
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
        <label for="vBakPass">Vault Passphrase (min ${MIN_VAULT_PASSPHRASE_LENGTH} chars — leave blank if VAULT_PASSPHRASE secret is set)</label>
        <input id="vBakPass" type="password" autocomplete="off" placeholder="Min ${MIN_VAULT_PASSPHRASE_LENGTH} chars — combined with Server VAULT_MASTER_KEY">
      </div>
      <div class="notice info" style="margin-top:10px">Generates a unique 256-bit DEK per archive, compresses &amp; encrypts chunks cleanly (ADMV2), and dual-wraps the DEK with Server <code>VAULT_MASTER_KEY</code> + <code>VAULT_PASSPHRASE</code>.</div>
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
          vs.toast(`Envelope v2(k${a.keyVersion || 1}) backup complete: ${a.totalParts} chunk(s), ${fmtBytes(a.totalEncryptedBytes)}.`);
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
  if (!fname && !mime) return true;
  if (mime.startsWith('text/') || mime.includes('json') || mime.includes('xml') || mime.includes('mpegurl')) return true;
  return /\.(json|txt|log|csv|m3u|m3u8|xml|md|yaml|yml|ini|conf)$/i.test(fname);
}

function openDecryptModal(archive) {
  const fname = archive.originalFilename || `${archive.archiveId}.json`;
  const isEnv2 = archive.encryptionScheme === 'envelope-v2' || archive.hasWrappedDek || Number(archive.v) === 2;
  vs.openModal(
    `Decrypt & Restore · ${fname}`,
    `<form id="vDecForm">
      <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
        File: <b>${esc(fname)}</b> · Scheme: <b>${isEnv2 ? `Envelope v2 (Master Key v${Number(archive.keyVersion || 1)})` : 'Legacy v1'}</b> · Chunks: <b>${Number(archive.totalParts || 0)}</b>
      </div>
      <div class="field">
        <label for="vDecPass">Vault Passphrase (min ${MIN_VAULT_PASSPHRASE_LENGTH} chars — combined with Server VAULT_MASTER_KEY)</label>
        <input id="vDecPass" type="password" autocomplete="off" required minlength="${MIN_VAULT_PASSPHRASE_LENGTH}" placeholder="Enter 6+ char VAULT_PASSPHRASE">
      </div>
      ${isEnv2 ? `<details style="margin-top:8px;font-size:11.5px;color:var(--muted)">
        <summary style="cursor:pointer">Optional: Provide external VAULT_MASTER_KEY override (only for unregistered CI archives)</summary>
        <div class="field" style="margin-top:6px">
          <input id="vDecOverrideMk" type="password" autocomplete="off" placeholder="Optional override VAULT_MASTER_KEY (leave blank to use server key)">
        </div>
      </details>` : ''}
      <div id="vDecProgress" style="font-size:12px;color:var(--cyan);margin-top:8px"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
        <button type="submit" class="btn primary" id="vDecSubmit">Verify Master Key &amp; Decrypt</button>
      </div>
      <pre id="vDecPreview" style="display:none;margin-top:12px;max-height:220px;overflow:auto;background:#020617;padding:10px;border-radius:8px;font-size:11px"></pre>
    </form>`
  );

  const form = $('vDecForm');
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const pass = $('vDecPass').value;
    if (pass.length < MIN_VAULT_PASSPHRASE_LENGTH) {
      return vs.toast(`Passphrase must be at least ${MIN_VAULT_PASSPHRASE_LENGTH} characters.`);
    }
    const overrideMk = String($('vDecOverrideMk')?.value || '').trim();
    const prog = $('vDecProgress');
    const btn = $('vDecSubmit');
    btn.disabled = true;
    try {
      let innerWrappedDek = '';
      if (isEnv2) {
        prog.textContent = `Verifying Server VAULT_MASTER_KEY (v${Number(archive.keyVersion || 1)})…`;
        const peelRes = await vs.apiFetch('/admin/vault/peel-master-layer', {
          method: 'POST',
          body: { archiveId: archive.archiveId, overrideMasterKey: overrideMk }
        });
        if (!peelRes.ok || !peelRes.data.ok) {
          throw new Error(peelRes.data?.error || 'Server Master Key could not unwrap this archive.');
        }
        innerWrappedDek = peelRes.data.innerWrappedDek || '';
      }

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

      prog.textContent = 'Unwrapping Archive DEK with passphrase & verifying SHA-256 chunks…';
      const restored = await decryptArchiveAuto(envelopes, {
        innerWrappedDek,
        passphrase: pass,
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
      vs.toast('Dual-factor archive verified & restored cleanly.');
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
  if (!vs.data?.masterKeyConfigured) {
    return vs.toast('Initialize Server VAULT_MASTER_KEY first so the dual-factor DEK envelope can be sealed.');
  }
  const passphrase = String($('vCollectorPass')?.value || '');
  if (passphrase.length < MIN_VAULT_PASSPHRASE_LENGTH) {
    return vs.toast(`Enter a Vault passphrase (minimum ${MIN_VAULT_PASSPHRASE_LENGTH} characters).`);
  }

  const category = $('vCollectorCategory')?.value || 'custom_files';
  const chunkBytes = clampChunkSize(Number($('vCollectorChunkKb')?.value || 1024) * 1024);
  const wantCompress = Boolean($('vCollectorCompress')?.checked);
  const syncAllDestinations = Boolean($('vCollectorSyncAll')?.checked);
  const keyVersion = Math.max(1, Number(vs.data?.masterKeyInfo?.currentVersion || 1));

  const ac = new AbortController();
  vs.collectorAbort = ac;
  const archiveId = `va_file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const mimeType = file.type || 'application/octet-stream';

  try {
    setCollectorUiActive(true, { status: 'Generating per-archive 256-bit DEK & preparing file…', pct: 3 });
    const dekBytes = generateDekBytes();
    const innerWrappedDek = await wrapDekInnerWithPassphrase(dekBytes, passphrase);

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
        keyVersion,
        encryptionScheme: 'envelope-v2',
        originalBytes: file.size,
        compressed,
        createdAt: new Date().toISOString()
      })
    );
    const metaEnv = await encryptChunkWithDek(metaBytes, {
      dekBytes,
      keyVersion,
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
        status: `Encrypting part ${partIndex}/${totalParts} with Archive DEK (${fmtBytes(slice.length)})…`,
        pct: pctBase
      });

      const enc = await encryptChunkWithDek(slice, {
        dekBytes,
        keyVersion,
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

    setCollectorUiActive(true, { status: 'Sealing DEK envelope with Server Master Key & publishing manifest…', pct: 95 });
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
        innerWrappedDek,
        partPointers,
        mirrorPointers,
        syncAllDestinations
      }
    });
    if (!finRes.ok || !finRes.data.ok) {
      throw new Error(finRes.data?.error || 'Could not finalize Envelope v2 archive manifest.');
    }

    setCollectorUiActive(false, {
      status: `Verified & archived (Envelope v2 · k${finRes.data.archive?.keyVersion || keyVersion}): ${file.name}`,
      pct: 100
    });
    if ($('vCollectorPass')) $('vCollectorPass').value = '';
    vs.toast(`Envelope v2 archived "${file.name}" across ${totalParts} Telegram chunk(s).`);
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

  if ($('vMkInitBtn')) {
    $('vMkInitBtn').onclick = async () => {
      const btn = $('vMkInitBtn');
      btn.disabled = true;
      try {
        const res = await vs.apiFetch('/admin/vault/master-key/init', {
          method: 'POST',
          body: { mode: 'generate' }
        });
        if (!res.ok || !res.data.ok) {
          vs.toast(res.data?.error || 'Could not generate Server Master Key.');
          return;
        }
        openMasterKeyRevealModal({
          title: 'Server VAULT_MASTER_KEY Generated (v1)',
          keyVersion: res.data.keyVersion || 1,
          keyFingerprint: res.data.keyFingerprint || '',
          masterKeyOneTime: res.data.masterKeyOneTime || '',
          recoveryKeyOneTime: res.data.recoveryKeyOneTime || '',
          summaryLine: 'Copy VAULT_MASTER_KEY to GitHub Secrets (for CI backups) and save your offline Recovery Key securely.'
        });
        await loadVaultOverview({ silent: true });
      } finally {
        btn.disabled = false;
      }
    };
  }

  if ($('vMkRotateBtn')) {
    $('vMkRotateBtn').onclick = async () => {
      if (!confirm('Rotate Server Master Key to a new version and re-wrap all Envelope v2 archive DEKs? (Telegram chunks are not re-uploaded and VAULT_PASSPHRASE stays unchanged.)')) return;
      const btn = $('vMkRotateBtn');
      btn.disabled = true;
      btn.textContent = 'Rotating…';
      try {
        const res = await vs.apiFetch('/admin/vault/master-key/rotate', {
          method: 'POST',
          body: {}
        });
        if (!res.ok || !res.data.ok) {
          vs.toast(res.data?.error || 'Master Key rotation failed.');
          return;
        }
        openMasterKeyRevealModal({
          title: `Master Key Rotated (v${res.data.previousVersion} → v${res.data.currentVersion})`,
          keyVersion: res.data.currentVersion,
          keyFingerprint: res.data.keyFingerprint || '',
          masterKeyOneTime: res.data.masterKeyOneTime || '',
          recoveryKeyOneTime: res.data.recoveryKeyOneTime || '',
          rewrappedCount: res.data.rewrappedCount || 0,
          summaryLine: `Update VAULT_MASTER_KEY in GitHub Secrets if you run scheduled CLI backups. (${res.data.skippedLegacyCount || 0} legacy v1 archive(s) unchanged.)`
        });
        await loadVaultOverview({ silent: true });
      } finally {
        btn.disabled = false;
        btn.textContent = '↻ Rotate & Re-Wrap DEKs';
      }
    };
  }

  if ($('vMkRecoverBtn')) {
    $('vMkRecoverBtn').onclick = openRecoverMasterKeyModal;
  }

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

  // Operational Notification Channel auto-detect
  const runNotifDetect = async (manual = false) => {
    const chatId = $('vNotifChatId')?.value.trim() || '';
    const hint = $('vNotifChatTypeHint');
    if (!/^-?\d{5,20}$/.test(chatId)) {
      if (hint) {
        hint.textContent = manual ? 'Enter a valid numeric chat_id first (e.g. -1001234567890).' : '';
        hint.style.color = 'var(--amber)';
      }
      return;
    }
    const btn = $('vNotifDetectBtn');
    if (btn) { btn.disabled = true; btn.textContent = '…'; }
    if (hint) { hint.style.color = 'var(--cyan)'; hint.textContent = 'Detecting chat type…'; }
    try {
      const r = await vs.apiFetch('/admin/vault/destinations/detect', {
        method: 'POST',
        body: { chatId }
      });
      if (r.ok && r.data?.ok) {
        renderNotifChatTypeHint(r.data);
        if (manual) vs.toast(`Detected: ${r.data.chatKindLabel}${r.data.title ? ` (${r.data.title})` : ''}`);
      } else if (hint) {
        const inf = r.data?.inferred?.chatKindLabel ? ` (${r.data.inferred.chatKindLabel})` : '';
        hint.style.color = 'var(--amber)';
        hint.textContent = `⚠ ${r.data?.error || 'Could not detect chat type.'}${inf}`;
      }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Detect'; }
    }
  };
  let notifDetectTimer = null;
  if ($('vNotifDetectBtn')) $('vNotifDetectBtn').onclick = () => runNotifDetect(true);
  if ($('vNotifChatId')) {
    $('vNotifChatId').addEventListener('input', () => {
      if (notifDetectTimer) clearTimeout(notifDetectTimer);
      notifDetectTimer = setTimeout(() => runNotifDetect(false), 700);
    });
  }

  if ($('vaultCollectNowBtn')) {
    $('vaultCollectNowBtn').onclick = async () => {
      const btn = $('vaultCollectNowBtn');
      btn.disabled = true;
      btn.textContent = 'Collecting...';
      try {
        const r = await vs.apiFetch('/admin/vault/collect-now', { method: 'POST', body: {} });
        if (r.ok && r.data.ok) {
          const topicTxt = r.data.threadId ? `${r.data.matchedCategory || 'status'}:#${r.data.threadId}` : (r.data.matchedCategory || 'main');
          vs.toast(`Snapshot uploaded to ${r.data.chatId} (${topicTxt}).`);
        } else {
          vs.toast(r.data?.error || 'Snapshot collection failed.');
        }
        loadVaultOverview({ silent: true });
      } finally {
        btn.disabled = false;
        btn.textContent = 'Collect Now';
      }
    };
  }

  if ($('vaultNotifTestBtn')) {
    $('vaultNotifTestBtn').onclick = async () => {
      const r = await vs.apiFetch('/admin/vault/notifications/test', { method: 'POST', body: {} });
      vs.toast(
        r.ok && r.data.ok
          ? `Test alert sent to ${r.data.chatId}${r.data.threadId ? ` (#${r.data.threadId})` : ''}${r.data.threadFallback ? ' (fallback to main chat)' : ''}`
          : (r.data?.error || r.data?.reason || 'Notification test failed.')
      );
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
      if (btn.dataset.vdestShowtopics) {
        const d = (vs.data?.destinations || []).find((x) => x.id === btn.dataset.vdestShowtopics);
        if (d) openTopicsCatalogModal(d);
      } else if (btn.dataset.vdestEdit) {
        const d = (vs.data?.destinations || []).find((x) => x.id === btn.dataset.vdestEdit);
        if (d) openDestinationModal(d);
      } else if (btn.dataset.vdestDetect) {
        const d = (vs.data?.destinations || []).find((x) => x.id === btn.dataset.vdestDetect);
        if (!d) return;
        const origLabel = btn.textContent;
        btn.disabled = true;
        btn.textContent = '…';
        try {
          const r = await vs.apiFetch('/admin/vault/destinations/detect', {
            method: 'POST',
            body: {
              chatId: d.chatId,
              destId: d.source !== 'worker_secret' ? d.id : '',
              persist: Boolean(vs.roleAtLeast('owner') && d.source !== 'worker_secret')
            }
          });
          if (!r.ok || !r.data?.ok) {
            const inf = r.data?.inferred?.chatKindLabel ? ` (${r.data.inferred.chatKindLabel})` : '';
            vs.toast((r.data?.error || 'Could not detect chat type.') + inf);
            return;
          }
          const info = r.data;
          d.chatType = info.type;
          d.chatKind = info.chatKind;
          d.chatKindLabel = info.chatKindLabel;
          d.isForum = info.isForum;
          d.supportsTopics = info.supportsTopics;
          d.chatTitle = info.title;
          d.chatUsername = info.username;
          renderVault();
          vs.toast(`Detected ${info.chatKindLabel}${info.title ? ` — ${info.title}` : ''}${info.persisted ? ' (saved)' : ''}`);
        } finally {
          btn.disabled = false;
          btn.textContent = origLabel;
        }
      } else if (btn.dataset.vdestAutotopics) {
        const d = (vs.data?.destinations || []).find((x) => x.id === btn.dataset.vdestAutotopics);
        if (!d) return;
        const origLabel = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Creating…';
        try {
          const r = await vs.apiFetch('/admin/vault/destinations/auto-topics', {
            method: 'POST',
            body: {
              destId: d.source !== 'worker_secret' ? d.id : '',
              chatId: d.chatId,
              maxPerBatch: 12,
              existingThreads: d.threads || {}
            }
          });
          if (!r.ok || !r.data.ok) {
            vs.toast(r.data?.error || 'Auto-create topics failed. Check Group Topics ON & Bot Admin rights.');
            return;
          }
          const createdCount = Object.keys(r.data.created || {}).length;
          const rem = Number(r.data.remainingMissing || 0);
          vs.toast(
            createdCount > 0
              ? `Auto-created ${createdCount} Telegram topic(s) for ${d.label || d.chatId}.${rem > 0 ? ` ${rem} remaining.` : ''}`
              : 'All topics already configured.'
          );
          if (!r.data.persisted && createdCount > 0) {
            openDestinationModal({ ...d, threads: r.data.threads || d.threads });
          } else {
            await loadVaultOverview({ silent: true });
          }
        } finally {
          btn.disabled = false;
          btn.textContent = origLabel;
        }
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

  const archFilter = $('vaultArchiveFilter');
  if (archFilter) {
    archFilter.addEventListener('change', () => {
      vs.archiveFilter = archFilter.value || 'all';
      vs.archiveExpanded = false;
      renderVault();
    });
  }
  const archExpandBtn = $('vaultArchiveExpandBtn');
  if (archExpandBtn) {
    archExpandBtn.addEventListener('click', () => {
      vs.archiveExpanded = !vs.archiveExpanded;
      renderVault();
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
