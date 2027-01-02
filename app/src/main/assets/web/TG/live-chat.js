(() => {
  'use strict';

  const MAX_FETCH_LIMIT = 50;
  const MAX_TEXT_LENGTH = 300;
  const MAX_SENDER_LENGTH = 60;
  const MAX_CHANNEL_LENGTH = 160;
  const QUICK_REACTIONS = ['❤️', '😂', '🎉', '😲', '💯'];
  const EMOJI_PICKER_LIST = ['❤️', '🔥', '😂', '🎉', '👏', '💯', '😲', '👍', '⚽', '🏏', '🎬', '📺', '🙏', '😎'];

  async function computeRoomKey(streamUrl, channelName) {
    const cleanUrl = String(streamUrl || '').trim().toLowerCase();
    const cleanName = String(channelName || '').trim().toLowerCase();
    const normalized = cleanUrl || `name:${cleanName}`;
    try {
      if (window.crypto && window.crypto.subtle) {
        const bytes = new TextEncoder().encode(normalized);
        const digest = await window.crypto.subtle.digest('SHA-256', bytes);
        const hex = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
          .slice(0, 32);
        return `ch_${hex}`;
      }
    } catch (_) {}
    // Deterministic fallback only if WebCrypto is unavailable in an older WebView
    let h1 = 0xdeadbeef ^ normalized.length;
    let h2 = 0x41c6ce57 ^ normalized.length;
    for (let i = 0; i < normalized.length; i++) {
      const ch = normalized.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
    const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
    return `ch_${p1}${p2}${p1}${p2}`.slice(0, 35);
  }

  function levelForXp(xp) {
    const safe = Math.max(0, Number(xp) || 0);
    return Math.floor(Math.sqrt(safe / 10)) + 1;
  }

  function safeHttpsUrl(raw) {
    const str = String(raw || '').trim();
    if (!str || !str.startsWith('https://') || str.length > 500) return '';
    try {
      const u = new URL(str);
      return u.protocol === 'https:' ? u.href : '';
    } catch (_) {
      return '';
    }
  }

  function createSvg(pathD, viewBox = '0 0 24 24', fill = 'none', stroke = 'currentColor') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathD);
    path.setAttribute('fill', fill);
    if (stroke !== 'none') {
      path.setAttribute('stroke', stroke);
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
    }
    svg.appendChild(path);
    return svg;
  }

  function create(opts = {}) {
    const overlay = document.getElementById(opts.overlayId || 'tgChatOverlay');
    const stageEl = document.getElementById(opts.stageId || 'playerStage');
    const toggleBtn = document.getElementById(opts.toggleBtnId || 'tgChatToggleBtn');
    const getFirebaseCtx = typeof opts.getFirebaseCtx === 'function' ? opts.getFirebaseCtx : () => null;
    const onRequestSignIn = typeof opts.onRequestSignIn === 'function' ? opts.onRequestSignIn : () => {};
    const onToast = typeof opts.onToast === 'function' ? opts.onToast : () => {};

    if (!overlay) return null;

    let isOpen = false;
    let currentChannel = null;
    let roomKey = '';
    let messages = [];
    let userXp = 0;
    let replyTo = null;
    let emojiOpen = false;
    let chromeHideTimer = null;
    let unsubMsgs = null;
    let unsubXp = null;
    let attachSeq = 0;

    // Build translucent overlay UI with safe DOM APIs only
    overlay.textContent = '';

    const header = document.createElement('div');
    header.className = 'tg-chat-head';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'tg-chat-title-wrap';
    const titleDot = document.createElement('span');
    titleDot.className = 'live-dot';
    const titleEl = document.createElement('strong');
    titleEl.textContent = 'Live Chat';
    const xpBadge = document.createElement('span');
    xpBadge.className = 'tg-chat-xp-badge';
    xpBadge.textContent = 'Lv 1 · 0 XP';
    titleWrap.appendChild(titleDot);
    titleWrap.appendChild(titleEl);
    titleWrap.appendChild(xpBadge);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'tg-chat-icon-btn';
    closeBtn.setAttribute('aria-label', 'Close Live Chat');
    closeBtn.appendChild(createSvg('M18 6 6 18M6 6l12 12'));
    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    const msgList = document.createElement('div');
    msgList.className = 'tg-chat-messages';
    msgList.setAttribute('role', 'log');
    msgList.setAttribute('aria-live', 'polite');

    const replyBar = document.createElement('div');
    replyBar.className = 'tg-chat-reply-bar';
    replyBar.hidden = true;
    const replyText = document.createElement('span');
    replyText.className = 'tg-chat-reply-preview';
    const replyCancel = document.createElement('button');
    replyCancel.type = 'button';
    replyCancel.className = 'tg-chat-reply-cancel';
    replyCancel.setAttribute('aria-label', 'Cancel reply');
    replyCancel.textContent = '✕';
    replyBar.appendChild(replyText);
    replyBar.appendChild(replyCancel);

    const emojiBar = document.createElement('div');
    emojiBar.className = 'tg-chat-emoji-bar';
    emojiBar.hidden = true;
    for (const em of EMOJI_PICKER_LIST) {
      const eb = document.createElement('button');
      eb.type = 'button';
      eb.className = 'tg-chat-emoji-btn';
      eb.textContent = em;
      eb.addEventListener('click', () => {
        if (!inputEl.disabled) {
          inputEl.value = (inputEl.value + em).slice(0, MAX_TEXT_LENGTH);
          inputEl.focus();
          pokeChrome();
        }
      });
      emojiBar.appendChild(eb);
    }

    const composer = document.createElement('form');
    composer.className = 'tg-chat-composer';

    const emojiToggle = document.createElement('button');
    emojiToggle.type = 'button';
    emojiToggle.className = 'tg-chat-icon-btn';
    emojiToggle.setAttribute('aria-label', 'Toggle emoji picker');
    emojiToggle.textContent = '😊';

    const inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.className = 'tg-chat-input';
    inputEl.maxLength = MAX_TEXT_LENGTH;
    inputEl.placeholder = 'Say something live…';
    inputEl.autocomplete = 'off';

    const sendBtn = document.createElement('button');
    sendBtn.type = 'submit';
    sendBtn.className = 'tg-chat-send-btn';
    sendBtn.setAttribute('aria-label', 'Send message');
    sendBtn.appendChild(createSvg('M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z'));

    const signInRow = document.createElement('div');
    signInRow.className = 'tg-chat-signin-row';
    signInRow.hidden = true;
    const signInBtn = document.createElement('button');
    signInBtn.type = 'button';
    signInBtn.className = 'cta compact-cta tg-chat-signin-btn';
    signInBtn.textContent = 'Sign in to chat live';
    signInRow.appendChild(signInBtn);

    composer.appendChild(emojiToggle);
    composer.appendChild(inputEl);
    composer.appendChild(sendBtn);

    overlay.appendChild(header);
    overlay.appendChild(msgList);
    overlay.appendChild(replyBar);
    overlay.appendChild(emojiBar);
    overlay.appendChild(composer);
    overlay.appendChild(signInRow);

    function pokeChrome() {
      overlay.classList.remove('chrome-idle');
      clearTimeout(chromeHideTimer);
      if (isOpen && !emojiOpen && document.activeElement !== inputEl) {
        chromeHideTimer = setTimeout(() => {
          overlay.classList.add('chrome-idle');
        }, 3500);
      }
    }

    function detachListeners() {
      if (unsubMsgs) { try { unsubMsgs(); } catch (_) {} unsubMsgs = null; }
      if (unsubXp) { try { unsubXp(); } catch (_) {} unsubXp = null; }
    }

    function syncAuthUi() {
      const ctx = getFirebaseCtx();
      const signedIn = Boolean(ctx && ctx.user);
      composer.hidden = !signedIn;
      signInRow.hidden = signedIn;
      inputEl.disabled = !signedIn;
      sendBtn.disabled = !signedIn;
      if (!signedIn) {
        emojiOpen = false;
        emojiBar.hidden = true;
        replyTo = null;
        replyBar.hidden = true;
      }
      xpBadge.textContent = `Lv ${levelForXp(userXp)} · ${userXp} XP`;
    }

    function renderMessages() {
      msgList.textContent = '';
      const ctx = getFirebaseCtx();
      const myUid = ctx && ctx.user ? ctx.user.uid : '';

      if (!currentChannel) {
        const empty = document.createElement('div');
        empty.className = 'tg-chat-empty';
        empty.textContent = 'Select a channel to join its live chat room.';
        msgList.appendChild(empty);
        return;
      }
      if (messages.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'tg-chat-empty';
        empty.textContent = 'No messages yet. Start the conversation!';
        msgList.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      for (const m of messages) {
        const isMine = Boolean(myUid && m.userId === myUid);
        const item = document.createElement('div');
        item.className = 'tg-chat-msg' + (isMine ? ' mine' : '');

        if (m.replyToName && m.replyToText) {
          const quote = document.createElement('div');
          quote.className = 'tg-chat-quote';
          quote.textContent = `↩ ${m.replyToName}: ${m.replyToText}`;
          item.appendChild(quote);
        }

        const head = document.createElement('div');
        head.className = 'tg-chat-msg-head';
        const author = document.createElement('span');
        author.className = 'tg-chat-author';
        author.textContent = m.senderName || 'Viewer';
        head.appendChild(author);

        const body = document.createElement('span');
        body.className = 'tg-chat-text';
        body.textContent = m.text || '';
        head.appendChild(body);
        item.appendChild(head);

        const reactionMap = m.reactionUsers && typeof m.reactionUsers === 'object' ? m.reactionUsers : {};
        const counts = new Map();
        for (const em of Object.values(reactionMap)) {
          if (typeof em === 'string' && QUICK_REACTIONS.includes(em)) {
            counts.set(em, (counts.get(em) || 0) + 1);
          }
        }

        const footer = document.createElement('div');
        footer.className = 'tg-chat-msg-actions';

        if (counts.size > 0) {
          const chips = document.createElement('div');
          chips.className = 'tg-chat-reactions-summary';
          for (const [em, cnt] of counts.entries()) {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'tg-chat-react-chip' + (myUid && reactionMap[myUid] === em ? ' active' : '');
            chip.textContent = `${em} ${cnt}`;
            chip.addEventListener('click', () => {
              toggleReaction(m.id, em);
              pokeChrome();
            });
            chips.appendChild(chip);
          }
          footer.appendChild(chips);
        }

        const quickBar = document.createElement('div');
        quickBar.className = 'tg-chat-quick-actions';
        for (const em of QUICK_REACTIONS) {
          const qb = document.createElement('button');
          qb.type = 'button';
          qb.className = 'tg-chat-mini-act';
          qb.textContent = em;
          qb.setAttribute('aria-label', `React ${em}`);
          qb.addEventListener('click', () => {
            toggleReaction(m.id, em);
            pokeChrome();
          });
          quickBar.appendChild(qb);
        }
        const repBtn = document.createElement('button');
        repBtn.type = 'button';
        repBtn.className = 'tg-chat-mini-act';
        repBtn.textContent = 'Reply';
        repBtn.addEventListener('click', () => {
          replyTo = { id: m.id, senderName: m.senderName || 'Viewer', text: String(m.text || '').slice(0, 120) };
          replyText.textContent = `Replying to ${replyTo.senderName}: ${replyTo.text}`;
          replyBar.hidden = false;
          inputEl.focus();
          pokeChrome();
        });
        quickBar.appendChild(repBtn);

        if (isMine) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'tg-chat-mini-act del';
          delBtn.textContent = 'Del';
          delBtn.addEventListener('click', () => deleteMessage(m.id));
          quickBar.appendChild(delBtn);
        }

        footer.appendChild(quickBar);
        item.appendChild(footer);
        frag.appendChild(item);
      }
      msgList.appendChild(frag);
      msgList.scrollTop = msgList.scrollHeight;
    }

    async function subscribeRoom() {
      detachListeners();
      const seq = ++attachSeq;
      syncAuthUi();
      if (!isOpen || !currentChannel) {
        renderMessages();
        return;
      }
      const ctx = getFirebaseCtx();
      if (!ctx || !ctx.fbDb || !ctx.fsMod) {
        msgList.textContent = '';
        const info = document.createElement('div');
        info.className = 'tg-chat-empty';
        info.textContent = 'Connecting to live chat…';
        msgList.appendChild(info);
        return;
      }
      const key = await computeRoomKey(currentChannel.url, currentChannel.name);
      if (seq !== attachSeq) return;
      roomKey = key;

      const { collection, doc, query, orderBy, limit, onSnapshot } = ctx.fsMod;
      const msgQuery = query(
        collection(ctx.fbDb, 'live_chat_rooms', key, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(MAX_FETCH_LIMIT)
      );
      unsubMsgs = onSnapshot(msgQuery, (snap) => {
        const rows = [];
        snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
        messages = rows.reverse();
        renderMessages();
      }, () => {
        messages = [];
        renderMessages();
      });

      if (ctx.user && ctx.user.uid) {
        unsubXp = onSnapshot(doc(ctx.fbDb, 'live_chat_rooms', key, 'xp', ctx.user.uid), (snap) => {
          userXp = snap.exists() ? Number(snap.data().xp || 0) : 0;
          syncAuthUi();
        }, () => {});
      } else {
        userXp = 0;
        syncAuthUi();
      }
    }

    async function sendMessage(rawText) {
      const ctx = getFirebaseCtx();
      if (!ctx || !ctx.user || !ctx.fbDb || !ctx.fsMod) {
        onRequestSignIn();
        return;
      }
      if (!currentChannel || !roomKey) return;
      const text = String(rawText || '').trim().slice(0, MAX_TEXT_LENGTH);
      if (!text) return;

      const { doc, setDoc, runTransaction, serverTimestamp } = ctx.fsMod;
      const uid = ctx.user.uid;
      const senderName = String(ctx.user.displayName || ctx.user.email || 'Viewer').trim().slice(0, MAX_SENDER_LENGTH) || 'Viewer';
      const photoUrl = safeHttpsUrl(ctx.user.photoURL);
      const msgId = `msg_${Date.now()}_${Math.random().toString(16).slice(2, 12)}`;

      const payload = {
        userId: uid,
        senderName,
        text,
        channelName: String(currentChannel.name || 'Live Channel').trim().slice(0, MAX_CHANNEL_LENGTH),
        platform: 'telegram-miniapp',
        createdAt: serverTimestamp(),
      };
      if (photoUrl) payload.senderPhotoUrl = photoUrl;
      if (replyTo && replyTo.id) {
        payload.replyToId = String(replyTo.id).slice(0, 100);
        payload.replyToName = String(replyTo.senderName || 'Viewer').slice(0, MAX_SENDER_LENGTH);
        payload.replyToText = String(replyTo.text || '').slice(0, 120);
      }

      inputEl.value = '';
      replyTo = null;
      replyBar.hidden = true;
      emojiOpen = false;
      emojiBar.hidden = true;

      try {
        await setDoc(doc(ctx.fbDb, 'live_chat_rooms', roomKey, 'messages', msgId), payload);
        const xpDelta = text.length >= 25 ? 10 : 5;
        const xpRef = doc(ctx.fbDb, 'live_chat_rooms', roomKey, 'xp', uid);
        await runTransaction(ctx.fbDb, async (tx) => {
          const snap = await tx.get(xpRef);
          if (!snap.exists()) {
            const createData = {
              userId: uid,
              displayName: senderName,
              xp: xpDelta,
              messageCount: 1,
              platform: 'telegram-miniapp',
              updatedAt: serverTimestamp(),
            };
            if (photoUrl) createData.photoUrl = photoUrl;
            tx.set(xpRef, createData);
          } else {
            const prevXp = Number(snap.data().xp || 0);
            const prevCount = Number(snap.data().messageCount || 0);
            const updData = {
              userId: uid,
              displayName: senderName,
              xp: Math.min(1000000, prevXp + xpDelta),
              messageCount: Math.min(100000, prevCount + 1),
              platform: 'telegram-miniapp',
              updatedAt: serverTimestamp(),
            };
            if (photoUrl) updData.photoUrl = photoUrl;
            tx.update(xpRef, updData);
          }
        }).catch(() => {});
      } catch (_) {
        onToast('Could not send message. Please try again.');
      }
      pokeChrome();
    }

    async function toggleReaction(messageId, emoji) {
      const ctx = getFirebaseCtx();
      if (!ctx || !ctx.user || !ctx.fbDb || !ctx.fsMod) {
        onToast('Sign in to react to messages.');
        return;
      }
      if (!roomKey || !messageId || !QUICK_REACTIONS.includes(emoji)) return;
      try {
        const { doc, runTransaction } = ctx.fsMod;
        const msgRef = doc(ctx.fbDb, 'live_chat_rooms', roomKey, 'messages', messageId);
        await runTransaction(ctx.fbDb, async (tx) => {
          const snap = await tx.get(msgRef);
          if (!snap.exists()) return;
          const prev = snap.data().reactionUsers && typeof snap.data().reactionUsers === 'object'
            ? { ...snap.data().reactionUsers }
            : {};
          const uid = ctx.user.uid;
          if (prev[uid] === emoji) delete prev[uid];
          else prev[uid] = emoji;
          tx.update(msgRef, { reactionUsers: prev });
        });
      } catch (_) {}
    }

    async function deleteMessage(messageId) {
      const ctx = getFirebaseCtx();
      if (!ctx || !ctx.user || !ctx.fbDb || !ctx.fsMod || !roomKey || !messageId) return;
      try {
        await ctx.fsMod.deleteDoc(ctx.fsMod.doc(ctx.fbDb, 'live_chat_rooms', roomKey, 'messages', messageId));
      } catch (_) {
        onToast('Could not delete message.');
      }
    }

    function setOpen(next) {
      isOpen = Boolean(next);
      overlay.classList.toggle('open', isOpen);
      overlay.setAttribute('aria-hidden', String(!isOpen));
      if (toggleBtn) toggleBtn.classList.toggle('is-active', isOpen);
      if (isOpen) {
        subscribeRoom();
        pokeChrome();
      } else {
        detachListeners();
        clearTimeout(chromeHideTimer);
        overlay.classList.remove('chrome-idle');
      }
    }

    // Event bindings
    closeBtn.addEventListener('click', () => setOpen(false));
    toggleBtn?.addEventListener('click', () => setOpen(!isOpen));
    signInBtn.addEventListener('click', () => onRequestSignIn());
    replyCancel.addEventListener('click', () => {
      replyTo = null;
      replyBar.hidden = true;
      pokeChrome();
    });
    emojiToggle.addEventListener('click', () => {
      emojiOpen = !emojiOpen;
      emojiBar.hidden = !emojiOpen;
      pokeChrome();
    });
    composer.addEventListener('submit', (ev) => {
      ev.preventDefault();
      sendMessage(inputEl.value);
    });
    inputEl.addEventListener('focus', pokeChrome);
    inputEl.addEventListener('blur', pokeChrome);
    overlay.addEventListener('pointerdown', pokeChrome);
    overlay.addEventListener('pointermove', pokeChrome);
    msgList.addEventListener('scroll', pokeChrome, { passive: true });

    // Swipe right-to-left on video stage to open, left-to-right on overlay to close
    let touchStartX = 0;
    let touchStartY = 0;
    const bindSwipe = (target, mode) => {
      if (!target) return;
      target.addEventListener('touchstart', (ev) => {
        if (!ev.touches || ev.touches.length !== 1) return;
        touchStartX = ev.touches[0].clientX;
        touchStartY = ev.touches[0].clientY;
      }, { passive: true });
      target.addEventListener('touchend', (ev) => {
        if (!ev.changedTouches || ev.changedTouches.length !== 1) return;
        const dx = ev.changedTouches[0].clientX - touchStartX;
        const dy = ev.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) < 52 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        if (mode === 'open' && !isOpen && dx < -52) setOpen(true);
        if (mode === 'close' && isOpen && dx > 52) setOpen(false);
      }, { passive: true });
    };
    bindSwipe(stageEl, 'open');
    bindSwipe(overlay, 'close');

    // React to auth changes from TG auto-login / Firebase
    window.addEventListener('admxtv:auth-state', () => {
      syncAuthUi();
      if (isOpen) subscribeRoom();
    });

    return {
      setChannel(ch) {
        const same = currentChannel && ch && currentChannel.url === ch.url;
        currentChannel = ch || null;
        titleEl.textContent = ch && ch.name ? `Live · ${ch.name.slice(0, 18)}` : 'Live Chat';
        if (!same) {
          messages = [];
          replyTo = null;
          replyBar.hidden = true;
          if (isOpen) subscribeRoom();
          else renderMessages();
        }
      },
      setOpen,
      isOpen: () => isOpen,
      refreshAuth() {
        syncAuthUi();
        if (isOpen) subscribeRoom();
      },
    };
  }

  window.ADMxTVTgLiveChat = { create, computeRoomKey, levelForXp };
})();
