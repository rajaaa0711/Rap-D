// Main UI & real-time room controller for Rekapan Hari Ini

(function () {
  const FRAMES = [
    { id: 'polaroid', label: 'Polaroid', icon: '📷' },
    { id: 'browser', label: 'Retro OS', icon: '💻' },
    { id: 'ticket', label: 'Love Ticket', icon: '🎟️' },
    { id: 'notebook', label: 'Notebook', icon: '📓' },
    { id: 'gingham', label: 'Gingham', icon: '🦋' },
    { id: 'tv', label: 'TV Retro', icon: '📺' },
    { id: 'digicam', label: 'Digicam', icon: '📸' },
    { id: 'bear', label: 'Bear Card', icon: '🧸' },
    { id: 'film', label: 'Film Strip', icon: '🎞️' },
    { id: 'stamp', label: 'Perangko', icon: '📮' },
    { id: 'comic', label: 'Komik', icon: '💬' },
    { id: 'pastel', label: 'Pastel', icon: '🎨' },
    { id: 'doodle', label: 'Doodle', icon: '✏️' },
  ];

  const PASTELS = ['sky', 'pink', 'yellow', 'mint', 'lavender'];
  const STICKERS = ['', '😴', '⭐', '🪫', '😋', '☕', '🚗', '💻', '🍜', '💖', '🔥', '✨', '📸'];
  const FILTERS = [
    { id: 'natural', label: 'Asli' },
    { id: 'glow', label: '✨ Glow' },
    { id: 'pastel', label: '🌸 Pastel' },
    { id: 'film', label: '🎞️ Film' },
    { id: 'vivid', label: '🌈 Vivid' },
    { id: 'bw', label: '🖤 Mono' },
  ];

  // State
  let currentRoomId = RekapanDB.getOrCreateInitialRoomId();
  let settings = RekapanDB.loadLocalSettings(currentRoomId);
  let currentDateStr = getTodayDateStr();
  let currentEntries = [];
  let activeDetailEntryId = null;

  let unsubEntries = null;
  let unsubSettings = null;
  let isSaving = false;

  // Draft state inside Add/Edit modal
  let draft = {
    id: null,
    basePhotoDataUrl: '',
    photoDataUrl: '',
    filter: 'glow',
    isMirrored: false,
    frame: 'comic',
    pastelColor: 'sky',
    sticker: '✨',
    person: RekapanDB.getPreferredPerson(),
    time: getCurrentTimeStr(),
    caption: '',
    reactions: { heart: false, star: false },
    isDemo: false,
    createdAt: null,
  };

  // Pending camera capture state
  let pendingPersonForCamera = null;
  let isRetakingInModal = false;

  // DOM refs
  const dateLabelEl = document.getElementById('dateLabel');
  const fullDateSubtitleEl = document.getElementById('fullDateSubtitle');
  const datePickerInput = document.getElementById('datePickerInput');
  const prevDayBtn = document.getElementById('prevDayBtn');
  const nextDayBtn = document.getElementById('nextDayBtn');
  const boardTitleTextEl = document.getElementById('boardTitleText');

  const roomCodeBtn = document.getElementById('roomCodeBtn');
  const roomCodeTextEl = document.getElementById('roomCodeText');
  const syncDotEl = document.getElementById('syncDot');
  const shareRoomBtn = document.getElementById('shareRoomBtn');

  const appShellEl = document.querySelector('.app-shell');
  const twoColumnBoardEl = document.getElementById('twoColumnBoard');
  const soloBoardEl = document.getElementById('soloBoard');
  const leftCardsStackEl = document.getElementById('leftCardsStack');
  const rightCardsStackEl = document.getElementById('rightCardsStack');
  const thirdColumnDivider = document.getElementById('thirdColumnDivider');
  const thirdColumnSection = document.getElementById('thirdColumnSection');
  const thirdCardsStackEl = document.getElementById('thirdCardsStack');
  const soloCardsGridEl = document.getElementById('soloCardsGrid');
  const emptyStateEl = document.getElementById('emptyState');

  const leftPersonNameEl = document.getElementById('leftPersonName');
  const leftPersonEmojiEl = document.getElementById('leftPersonEmoji');
  const rightPersonNameEl = document.getElementById('rightPersonName');
  const rightPersonEmojiEl = document.getElementById('rightPersonEmoji');
  const thirdPersonNameEl = document.getElementById('thirdPersonName');
  const thirdPersonEmojiEl = document.getElementById('thirdPersonEmoji');

  // File input (direct non-mirrored camera)
  const cameraInput = document.getElementById('cameraInput');

  // Entry Modal refs
  const entryModal = document.getElementById('entryModal');
  const entryModalTitle = document.getElementById('entryModalTitle');
  const entryForm = document.getElementById('entryForm');
  const liveCardPreview = document.getElementById('liveCardPreview');
  const filterPickerEl = document.getElementById('filterPicker');
  const retakePhotoBtn = document.getElementById('retakePhotoBtn');
  const mirrorPhotoBtn = document.getElementById('mirrorPhotoBtn');
  const captionInput = document.getElementById('captionInput');
  const framePickerEl = document.getElementById('framePicker');
  const randomFrameBtn = document.getElementById('randomFrameBtn');
  const stickerPickerEl = document.getElementById('stickerPicker');
  const personSelectField = document.getElementById('personSelectField');
  const personSegmentedEl = document.getElementById('personSegmented');
  const segLeftBtn = document.getElementById('segLeftBtn');
  const segRightBtn = document.getElementById('segRightBtn');
  const segThirdBtn = document.getElementById('segThirdBtn');
  const timeInput = document.getElementById('timeInput');
  const deleteEntryBtn = document.getElementById('deleteEntryBtn');
  const saveEntryBtn = document.getElementById('saveEntryBtn');

  // Detail modal refs
  const detailModal = document.getElementById('detailModal');
  const detailMeta = document.getElementById('detailMeta');
  const detailCardWrap = document.getElementById('detailCardWrap');
  const detailCaption = document.getElementById('detailCaption');
  const detailHeartBtn = document.getElementById('detailHeartBtn');
  const detailHeartIcon = document.getElementById('detailHeartIcon');
  const detailHeartText = document.getElementById('detailHeartText');
  const detailRepliesCount = document.getElementById('detailRepliesCount');
  const detailRepliesList = document.getElementById('detailRepliesList');
  const replySenderBar = document.getElementById('replySenderBar');
  const replySenderLeftBtn = document.getElementById('replySenderLeftBtn');
  const replySenderRightBtn = document.getElementById('replySenderRightBtn');
  const replySenderThirdBtn = document.getElementById('replySenderThirdBtn');
  const replyForm = document.getElementById('replyForm');
  const replyInput = document.getElementById('replyInput');
  const replySendBtn = document.getElementById('replySendBtn');

  let currentReplySender = RekapanDB.getPreferredPerson();
  let isSendingReply = false;

  // Room modal refs
  const roomModal = document.getElementById('roomModal');
  const roomForm = document.getElementById('roomForm');
  const roomCodeInput = document.getElementById('roomCodeInput');

  // Settings modal refs
  const settingsModal = document.getElementById('settingsModal');
  const settingsForm = document.getElementById('settingsForm');
  const boardTitleInput = document.getElementById('boardTitleInput');
  const layoutModeSegmented = document.getElementById('layoutModeSegmented');
  const twoColSettingsFields = document.getElementById('twoColSettingsFields');
  const thirdPersonSettingsField = document.getElementById('thirdPersonSettingsField');
  const leftNameInput = document.getElementById('leftNameInput');
  const leftEmojiInput = document.getElementById('leftEmojiInput');
  const rightNameInput = document.getElementById('rightNameInput');
  const rightEmojiInput = document.getElementById('rightEmojiInput');
  const thirdNameInput = document.getElementById('thirdNameInput');
  const thirdEmojiInput = document.getElementById('thirdEmojiInput');

  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  // Helpers
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getTodayDateStr() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function shiftDateStr(dateStr, deltaDays) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaDays);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function getCurrentTimeStr() {
    const d = new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatDateLabels(dateStr) {
    const today = getTodayDateStr();
    const yesterday = shiftDateStr(today, -1);
    const tomorrow = shiftDateStr(today, 1);

    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);

    let shortLabel = dt.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    if (dateStr === today) shortLabel = 'Hari Ini';
    else if (dateStr === yesterday) shortLabel = 'Kemarin';
    else if (dateStr === tomorrow) shortLabel = 'Besok';

    const fullLabel = dt.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    return { shortLabel, fullLabel };
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2600);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pickVariedFrame(avoidFrame) {
    const pool = FRAMES.filter((f) => f.id !== avoidFrame);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || FRAMES[0];
    const pastel = PASTELS[Math.floor(Math.random() * PASTELS.length)];
    return { frame: chosen.id, pastelColor: pastel };
  }

  function syncUrlWithRoom() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', currentRoomId);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore if file:// URL
    }
  }

  function getRoomInviteUrl() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', currentRoomId);
      return url.toString();
    } catch {
      return window.location.href;
    }
  }

  function updateSyncIndicator(status) {
    syncDotEl.classList.remove('online', 'error');
    if (status === 'online') {
      syncDotEl.classList.add('online');
      syncDotEl.title = 'Tersinkron ke Cloud Firestore';
    } else if (status === 'error') {
      syncDotEl.classList.add('error');
      syncDotEl.title = 'Gagal sinkron ke cloud (cek koneksi / rules Firestore)';
    } else {
      syncDotEl.title = 'Menyambungkan...';
    }
  }

  // Card HTML builder
  function createCardElement(entry, index, interactive = true) {
    const card = document.createElement('article');
    const tiltClass = index % 2 === 0 ? 'tilt-left' : 'tilt-right';
    const frameClass = `frame-${entry.frame || 'comic'}`;
    const pastelClass = entry.frame === 'pastel' ? `pastel-${entry.pastelColor || 'sky'}` : '';

    card.className = `activity-card ${tiltClass} ${frameClass} ${pastelClass}`.trim();
    card.dataset.id = entry.id;
    card.dataset.person = entry.person || 'left';
    if (interactive) {
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `${entry.time} ${entry.caption}`);
    }

    const reactions = entry.reactions || { heart: false, star: false };
    const replies = Array.isArray(entry.replies) ? entry.replies : [];
    const latestReply = replies.length ? replies[replies.length - 1] : null;
    const latestSender = latestReply ? getPersonDisplay(latestReply.person) : null;
    const frameId = entry.frame || 'comic';

    const browserHeader =
      frameId === 'browser'
        ? `<div class="browser-bar" aria-hidden="true">
            <span class="browser-dots"><i></i><i></i><i></i></span>
            <span class="browser-title">OUR DAY.exe</span>
          </div>`
        : '';

    const ticketTop =
      frameId === 'ticket'
        ? `<div class="ticket-stub-row" aria-hidden="true"><span>♥ ADMIT ONE</span><span>LOVE ♥</span></div>`
        : '';

    const polaroidDoodles =
      frameId === 'polaroid'
        ? `<div class="polaroid-doodles" aria-hidden="true"><span>💗✨</span><span>⭐💖</span></div>`
        : '';

    const ginghamTop =
      frameId === 'gingham'
        ? `<span class="gingham-top-butterfly" aria-hidden="true">🦋</span>`
        : '';
    const ginghamBottom =
      frameId === 'gingham'
        ? `<div class="gingham-bottom-deco" aria-hidden="true"><span>🦋</span><span>🌷</span></div>`
        : '';

    const bearDecorTop =
      frameId === 'bear'
        ? `<span class="bear-corner-star" aria-hidden="true">⭐</span><span class="bear-corner-heart" aria-hidden="true">❤️</span>`
        : '';
    const bearDecorBottom =
      frameId === 'bear'
        ? `<div class="bear-bottom-deco" aria-hidden="true"><span>🐻</span><span>❤️⭐</span></div>`
        : '';

    const photoWrapHtml = `
      <div class="card-photo-wrap">
        <img src="${entry.photoDataUrl}" alt="${escapeHtml(entry.caption)}" loading="lazy" />
        ${entry.sticker ? `<span class="card-sticker" aria-hidden="true">${escapeHtml(entry.sticker)}</span>` : ''}
      </div>
    `;

    let middleBlockHtml = photoWrapHtml;
    if (frameId === 'tv') {
      middleBlockHtml = `
        <div class="tv-body-row">
          ${photoWrapHtml}
          <div class="tv-controls" aria-hidden="true">
            <span class="tv-knob"></span>
            <span class="tv-knob"></span>
            <span class="tv-grille"></span>
          </div>
        </div>
      `;
    } else if (frameId === 'digicam') {
      middleBlockHtml = `
        <div class="digicam-top-bar" aria-hidden="true">
          <span>REC ●</span>
          <span class="digicam-lens-dot"></span>
        </div>
        <div class="digicam-row">
          ${photoWrapHtml}
          <div class="digicam-pad" aria-hidden="true">
            <span class="digicam-wheel"></span>
            <span class="digicam-mini-dots"><i></i><i></i></span>
          </div>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="card-inner">
        ${browserHeader}
        ${ticketTop}
        ${ginghamTop}
        ${bearDecorTop}
        <span class="card-time-pill">${escapeHtml(entry.time || '00:00')}</span>
        ${middleBlockHtml}
        <p class="card-caption">${escapeHtml(entry.caption || 'Tanpa judul')}</p>
        ${polaroidDoodles}
        ${ginghamBottom}
        ${bearDecorBottom}
        ${
          interactive
            ? `<div class="card-footer-row">
                <button type="button" class="reaction-pill ${reactions.heart ? 'active' : ''}" data-react="heart" aria-pressed="${Boolean(reactions.heart)}" aria-label="${reactions.heart ? 'Sudah direspon' : 'Tandai direspon'}">
                  <span>${reactions.heart ? '❤️' : '🤍'}</span>
                  <span>${reactions.heart ? 'Direspon' : 'Suka'}</span>
                </button>
                <button type="button" class="reply-pill ${replies.length ? 'has-replies' : ''}" data-open-reply="1" aria-label="Balas foto">
                  <span aria-hidden="true">💬</span>
                  ${replies.length ? `<span>${replies.length}</span>` : ''}
                </button>
              </div>
              ${
                latestReply
                  ? `<div class="card-reply-preview" data-open-reply="1">
                      <span class="card-reply-preview__sender">${escapeHtml(latestSender.emoji)} ${escapeHtml(latestSender.name)}:</span>
                      <span class="card-reply-preview__text">${escapeHtml(latestReply.text)}</span>
                    </div>`
                  : ''
              }`
            : ''
        }
      </div>
    `;

    if (interactive) {
      card.addEventListener('click', (e) => {
        const reactBtn = e.target.closest('[data-react]');
        if (reactBtn) {
          e.stopPropagation();
          toggleReaction(entry.id, reactBtn.dataset.react);
          return;
        }
        const replyTrigger = e.target.closest('[data-open-reply]');
        openDetailModal(entry.id, Boolean(replyTrigger));
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openDetailModal(entry.id);
        }
      });
    }

    return card;
  }

  async function toggleReaction(entryId, key) {
    const entry = currentEntries.find((item) => item.id === entryId);
    if (!entry) return;
    const nextVal = !(entry.reactions && entry.reactions[key]);
    const updated = {
      ...entry,
      reactions: {
        ...(entry.reactions || { heart: false, star: false }),
        [key]: nextVal,
      },
    };
    try {
      await RekapanDB.saveEntry(currentRoomId, updated);
      if (key === 'heart' && nextVal) {
        showToast('❤️ Foto ditandai sudah direspon!');
      }
    } catch {
      showToast('Gagal menyimpan reaksi');
    }
  }

  // Render entire board
  function renderHeader() {
    const { shortLabel, fullLabel } = formatDateLabels(currentDateStr);
    dateLabelEl.textContent = shortLabel;
    fullDateSubtitleEl.textContent = fullLabel;
    datePickerInput.value = currentDateStr;

    const isThree = settings.layoutMode === 'three';
    appShellEl.classList.toggle('mode-three', isThree);
    twoColumnBoardEl.classList.toggle('mode-three', isThree);
    thirdColumnDivider.classList.toggle('hidden', !isThree);
    thirdColumnSection.classList.toggle('hidden', !isThree);

    roomCodeTextEl.textContent = currentRoomId;
    boardTitleTextEl.textContent = settings.boardTitle || 'REKAPAN HARI INI';
    leftPersonNameEl.textContent = settings.leftName || 'KAMU';
    leftPersonEmojiEl.textContent = settings.leftEmoji || '👦';
    rightPersonNameEl.textContent = settings.rightName || 'AKU';
    rightPersonEmojiEl.textContent = settings.rightEmoji || '👧';
    thirdPersonNameEl.textContent = settings.thirdName || 'TEMAN';
    thirdPersonEmojiEl.textContent = settings.thirdEmoji || '🧑';

    segLeftBtn.textContent = `${settings.leftName || 'KAMU'} ${settings.leftEmoji || '👦'}`;
    segRightBtn.textContent = `${settings.rightName || 'AKU'} ${settings.rightEmoji || '👧'}`;
    segThirdBtn.textContent = `${settings.thirdName || 'TEMAN'} ${settings.thirdEmoji || '🧑'}`;

    replySenderLeftBtn.textContent = `${settings.leftName || 'KAMU'} ${settings.leftEmoji || '👦'}`;
    replySenderRightBtn.textContent = `${settings.rightName || 'AKU'} ${settings.rightEmoji || '👧'}`;
    replySenderThirdBtn.textContent = `${settings.thirdName || 'TEMAN'} ${settings.thirdEmoji || '🧑'}`;
  }

  function getPersonDisplay(personKey) {
    if (personKey === 'third') {
      return {
        name: settings.thirdName || 'TEMAN',
        emoji: settings.thirdEmoji || '🧑',
        roleClass: 'third',
      };
    }
    if (personKey === 'right') {
      return {
        name: settings.rightName || 'AKU',
        emoji: settings.rightEmoji || '👧',
        roleClass: 'right',
      };
    }
    return {
      name: settings.leftName || 'KAMU',
      emoji: settings.leftEmoji || '👦',
      roleClass: 'left',
    };
  }

  function renderBoard() {
    renderHeader();

    if (currentEntries.length === 0) {
      twoColumnBoardEl.classList.add('hidden');
      soloBoardEl.classList.add('hidden');
      emptyStateEl.classList.remove('hidden');
      return;
    }

    emptyStateEl.classList.add('hidden');

    if (settings.layoutMode === 'solo') {
      twoColumnBoardEl.classList.add('hidden');
      soloBoardEl.classList.remove('hidden');
      soloCardsGridEl.innerHTML = '';
      currentEntries.forEach((entry, idx) => {
        soloCardsGridEl.appendChild(createCardElement(entry, idx, true));
      });
      return;
    }

    soloBoardEl.classList.add('hidden');
    twoColumnBoardEl.classList.remove('hidden');

    leftCardsStackEl.innerHTML = '';
    rightCardsStackEl.innerHTML = '';
    thirdCardsStackEl.innerHTML = '';

    const isThree = settings.layoutMode === 'three';
    const leftEntries = currentEntries.filter((e) => e.person === 'left');
    const rightEntries = isThree
      ? currentEntries.filter((e) => e.person === 'right')
      : currentEntries.filter((e) => e.person !== 'left');
    const thirdEntries = isThree ? currentEntries.filter((e) => e.person === 'third') : [];

    leftEntries.forEach((entry, idx) => {
      leftCardsStackEl.appendChild(createCardElement(entry, idx, true));
    });

    rightEntries.forEach((entry, idx) => {
      rightCardsStackEl.appendChild(createCardElement(entry, idx, true));
    });

    thirdEntries.forEach((entry, idx) => {
      thirdCardsStackEl.appendChild(createCardElement(entry, idx, true));
    });
  }

  function subscribeCurrentDate() {
    if (unsubEntries) unsubEntries();
    unsubEntries = RekapanDB.subscribeEntriesByDate(
      currentRoomId,
      currentDateStr,
      (entries) => {
        const hasLegacyDemo = entries.some((e) => e.isDemo);
        if (hasLegacyDemo) {
          RekapanDB.clearDemoEntries(currentRoomId).catch(() => {});
        }
        currentEntries = entries.filter((e) => !e.isDemo);
        renderBoard();
        if (activeDetailEntryId) {
          const updatedDetail = currentEntries.find((item) => item.id === activeDetailEntryId);
          if (updatedDetail) {
            detailCardWrap.innerHTML = '';
            detailCardWrap.appendChild(createCardElement(updatedDetail, 0, false));
            syncDetailReactionUI(updatedDetail);
            renderDetailReplies(updatedDetail);
          }
        }
      },
      (status, err) => {
        updateSyncIndicator(status);
        if (status === 'error' && err && err.code === 'permission-denied') {
          showToast('Aturan Firestore belum mengizinkan akses. Cek Rules di Firebase!');
        }
      }
    );
  }

  async function subscribeRoom(roomId) {
    currentRoomId = RekapanDB.setSavedRoomId(roomId);
    syncUrlWithRoom();
    settings = RekapanDB.loadLocalSettings(currentRoomId);
    renderHeader();

    if (unsubSettings) unsubSettings();
    unsubSettings = RekapanDB.subscribeRoomSettings(currentRoomId, (newSettings) => {
      settings = newSettings;
      renderBoard();
    });

    subscribeCurrentDate();
  }

  // Frame & Sticker Pickers
  function renderFramePicker() {
    framePickerEl.innerHTML = '';
    FRAMES.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `frame-option ${draft.frame === f.id ? 'active' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(draft.frame === f.id));
      btn.innerHTML = `
        <span class="frame-option__swatch" aria-hidden="true">${f.icon}</span>
        <span>${f.label}</span>
      `;
      btn.addEventListener('click', () => {
        draft.frame = f.id;
        if (f.id === 'pastel') {
          const nextIdx = (PASTELS.indexOf(draft.pastelColor) + 1) % PASTELS.length;
          draft.pastelColor = PASTELS[nextIdx];
        }
        renderFramePicker();
        renderLivePreview();
      });
      framePickerEl.appendChild(btn);
    });
  }

  function renderStickerPicker() {
    stickerPickerEl.innerHTML = '';
    STICKERS.forEach((st) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sticker-opt ${draft.sticker === st ? 'active' : ''}`;
      btn.textContent = st || '🚫';
      btn.title = st ? `Stiker ${st}` : 'Tanpa stiker';
      btn.addEventListener('click', () => {
        draft.sticker = st;
        renderStickerPicker();
        renderLivePreview();
      });
      stickerPickerEl.appendChild(btn);
    });
  }

  function renderFilterPicker() {
    filterPickerEl.innerHTML = '';
    FILTERS.forEach((fl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-chip ${draft.filter === fl.id ? 'active' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(draft.filter === fl.id));
      btn.textContent = fl.label;
      btn.addEventListener('click', async () => {
        draft.filter = fl.id;
        renderFilterPicker();
        await applyDraftPhotoEffects();
      });
      filterPickerEl.appendChild(btn);
    });
  }

  async function applyDraftPhotoEffects() {
    if (!draft.basePhotoDataUrl) return;
    try {
      draft.photoDataUrl = await RekapanDB.processPhoto(
        draft.basePhotoDataUrl,
        draft.filter,
        draft.isMirrored
      );
      renderLivePreview();
    } catch (err) {
      showToast(err.message || 'Gagal menerapkan filter');
    }
  }

  function renderLivePreview() {
    liveCardPreview.innerHTML = '';
    if (!draft.photoDataUrl) return;

    const previewEntry = {
      ...draft,
      caption: captionInput.value.trim() || 'Judul aktivitas kamu...',
      time: timeInput.value || getCurrentTimeStr(),
    };
    liveCardPreview.appendChild(createCardElement(previewEntry, 0, false));
  }

  function updatePersonSegmentedUI() {
    const isSolo = settings.layoutMode === 'solo';
    const isThree = settings.layoutMode === 'three';
    if (!isThree && draft.person === 'third') {
      draft.person = 'left';
    }
    personSelectField.classList.toggle('hidden', isSolo);
    personSegmentedEl.classList.toggle('segmented-control--3', isThree);
    segThirdBtn.classList.toggle('hidden', !isThree);

    segLeftBtn.classList.toggle('active', draft.person === 'left');
    segRightBtn.classList.toggle('active', draft.person === 'right');
    segThirdBtn.classList.toggle('active', draft.person === 'third');
  }

  // Trigger camera directly (no photo-source menu, non-mirrored rear camera)
  function startDirectCameraCapture(defaultPerson) {
    pendingPersonForCamera = defaultPerson || RekapanDB.getPreferredPerson();
    isRetakingInModal = false;
    cameraInput.value = '';
    cameraInput.click();
  }

  // Open Add Modal right after camera photo is captured
  async function openAddModalWithPhoto(basePhotoDataUrl, defaultPerson) {
    const chosenPerson = defaultPerson || RekapanDB.getPreferredPerson();
    const lastFrame = currentEntries[currentEntries.length - 1]?.frame || '';
    const varied = pickVariedFrame(lastFrame);

    draft = {
      id: null,
      basePhotoDataUrl,
      photoDataUrl: basePhotoDataUrl,
      filter: 'glow',
      isMirrored: false,
      frame: varied.frame,
      pastelColor: varied.pastelColor,
      sticker: STICKERS[1 + Math.floor(Math.random() * (STICKERS.length - 1))],
      person: chosenPerson,
      time: getCurrentTimeStr(),
      caption: '',
      reactions: { heart: false, star: false },
      isDemo: false,
      createdAt: null,
    };

    entryModalTitle.textContent = 'Rekam Momen Baru ✨';
    captionInput.value = '';
    timeInput.value = draft.time;
    deleteEntryBtn.classList.add('hidden');
    mirrorPhotoBtn.classList.remove('active');
    saveEntryBtn.disabled = false;
    saveEntryBtn.textContent = 'Simpan Rekapan ✨';

    updatePersonSegmentedUI();
    renderFilterPicker();
    renderFramePicker();
    renderStickerPicker();
    await applyDraftPhotoEffects();
    entryModal.classList.remove('hidden');
    captionInput.focus();
  }

  function openEditModal(entry) {
    draft = {
      ...entry,
      basePhotoDataUrl: entry.photoDataUrl,
      filter: 'natural',
      isMirrored: false,
      reactions: { ...(entry.reactions || { heart: false, star: false }) },
    };

    entryModalTitle.textContent = 'Edit Momen ✏️';
    captionInput.value = draft.caption || '';
    timeInput.value = draft.time || getCurrentTimeStr();
    deleteEntryBtn.classList.remove('hidden');
    mirrorPhotoBtn.classList.remove('active');
    saveEntryBtn.disabled = false;
    saveEntryBtn.textContent = 'Simpan Rekapan ✨';

    updatePersonSegmentedUI();
    renderFilterPicker();
    renderFramePicker();
    renderStickerPicker();
    renderLivePreview();
    entryModal.classList.remove('hidden');
  }

  function closeEntryModal() {
    entryModal.classList.add('hidden');
  }

  // Handle photo file captured from direct camera
  async function handleFilePicked(file) {
    if (!file) return;
    try {
      showToast('Memproses foto...');
      const compressedDataUrl = await RekapanDB.compressImageFile(file, 1080, 0.88);
      if (isRetakingInModal && !entryModal.classList.contains('hidden')) {
        draft.basePhotoDataUrl = compressedDataUrl;
        draft.isMirrored = false;
        mirrorPhotoBtn.classList.remove('active');
        await applyDraftPhotoEffects();
        showToast('Foto diperbarui ✨');
      } else {
        await openAddModalWithPhoto(compressedDataUrl, pendingPersonForCamera);
        showToast('Filter ✨ Glow aktif! Tinggal isi judul');
      }
    } catch (err) {
      showToast(err.message || 'Gagal memproses foto');
    } finally {
      isRetakingInModal = false;
    }
  }

  // Detail Lightbox Modal
  function syncDetailReactionUI(entry) {
    const reactions = entry.reactions || { heart: false };
    detailHeartBtn.classList.toggle('active-heart', Boolean(reactions.heart));
    detailHeartBtn.setAttribute('aria-pressed', String(Boolean(reactions.heart)));
    detailHeartIcon.textContent = reactions.heart ? '❤️' : '🤍';
    detailHeartText.textContent = reactions.heart ? 'Sudah Direspon!' : 'Tandai Direspon';
  }

  function syncReplySenderUI() {
    const isSolo = settings.layoutMode === 'solo';
    const isThree = settings.layoutMode === 'three';
    if (!isThree && currentReplySender === 'third') {
      currentReplySender = 'left';
    }
    replySenderBar.classList.toggle('hidden', isSolo);
    replySenderThirdBtn.classList.toggle('hidden', !isThree);

    replySenderLeftBtn.classList.toggle('active', currentReplySender === 'left');
    replySenderRightBtn.classList.toggle('active', currentReplySender === 'right');
    replySenderThirdBtn.classList.toggle('active', currentReplySender === 'third');
  }

  function renderDetailReplies(entry) {
    const replies = Array.isArray(entry.replies) ? entry.replies : [];
    detailRepliesCount.textContent = String(replies.length);
    detailRepliesList.innerHTML = '';

    if (replies.length === 0) {
      const emptyP = document.createElement('p');
      emptyP.className = 'replies-empty';
      emptyP.textContent = 'Belum ada balasan. Tulis komentar pertamamu di bawah 👇';
      detailRepliesList.appendChild(emptyP);
      return;
    }

    replies.forEach((rep) => {
      const sender = getPersonDisplay(rep.person);
      const item = document.createElement('div');
      item.className = `reply-bubble reply-bubble--${sender.roleClass}`;
      item.innerHTML = `
        <div class="reply-bubble__top">
          <span class="reply-bubble__sender">${escapeHtml(sender.emoji)} ${escapeHtml(sender.name)}</span>
          <span class="reply-bubble__meta">
            <span class="reply-bubble__time">${escapeHtml(rep.time || '')}</span>
            <button type="button" class="reply-delete-btn" data-delete-reply="${escapeHtml(rep.id)}" aria-label="Hapus balasan" title="Hapus balasan">✕</button>
          </span>
        </div>
        <p class="reply-bubble__text">${escapeHtml(rep.text)}</p>
      `;

      item.querySelector('[data-delete-reply]').addEventListener('click', async () => {
        try {
          await RekapanDB.deleteReply(currentRoomId, entry, rep.id);
          showToast('Balasan dihapus');
        } catch {
          showToast('Gagal menghapus balasan');
        }
      });

      detailRepliesList.appendChild(item);
    });

    detailRepliesList.scrollTop = detailRepliesList.scrollHeight;
  }

  function openDetailModal(entryId, focusReply = false) {
    const entry = currentEntries.find((item) => item.id === entryId);
    if (!entry) return;
    activeDetailEntryId = entryId;

    let who = '';
    if (settings.layoutMode !== 'solo') {
      const p = getPersonDisplay(entry.person);
      who = `${p.name} ${p.emoji}`;
    }

    currentReplySender = RekapanDB.getPreferredPerson();
    detailMeta.textContent = who ? `${who} • ${entry.time}` : entry.time;
    detailCaption.textContent = entry.caption;
    detailCardWrap.innerHTML = '';
    detailCardWrap.appendChild(createCardElement(entry, 0, false));
    syncDetailReactionUI(entry);
    syncReplySenderUI();
    renderDetailReplies(entry);
    replyInput.value = '';
    detailModal.classList.remove('hidden');
    if (focusReply) {
      setTimeout(() => replyInput.focus(), 60);
    }
  }

  function closeDetailModal() {
    detailModal.classList.add('hidden');
    activeDetailEntryId = null;
  }

  // Room Modal & Share
  function openRoomModal() {
    roomCodeInput.value = currentRoomId;
    roomModal.classList.remove('hidden');
    roomCodeInput.focus();
  }

  function closeRoomModal() {
    roomModal.classList.add('hidden');
  }

  async function shareRoomInvite() {
    const url = getRoomInviteUrl();
    if (navigator.share) {
      try {
        await navigator.share({
          title: settings.boardTitle || 'Rekapan Hari Ini',
          text: `Gabung ke papan Rekapan Hari Ini (Room: ${currentRoomId}) yuk!`,
          url,
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      showToast('Link room disalin! Kirim ke HP pasangan 📋');
    } catch {
      window.prompt('Salin link room ini dan kirim ke HP dia:', url);
    }
  }

  // Settings Modal
  function openSettingsModal() {
    boardTitleInput.value = settings.boardTitle || 'REKAPAN HARI INI';
    leftNameInput.value = settings.leftName || 'KAMU';
    leftEmojiInput.value = settings.leftEmoji || '👦';
    rightNameInput.value = settings.rightName || 'AKU';
    rightEmojiInput.value = settings.rightEmoji || '👧';
    thirdNameInput.value = settings.thirdName || 'TEMAN';
    thirdEmojiInput.value = settings.thirdEmoji || '🧑';

    syncLayoutButtons(settings.layoutMode || 'two');
    settingsModal.classList.remove('hidden');
  }

  function syncLayoutButtons(mode) {
    layoutModeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    twoColSettingsFields.classList.toggle('hidden', mode === 'solo');
    thirdPersonSettingsField.classList.toggle('hidden', mode !== 'three');
  }

  function closeSettingsModal() {
    settingsModal.classList.add('hidden');
  }

  // Event Bindings
  function bindEvents() {
    prevDayBtn.addEventListener('click', () => {
      currentDateStr = shiftDateStr(currentDateStr, -1);
      subscribeCurrentDate();
    });

    nextDayBtn.addEventListener('click', () => {
      currentDateStr = shiftDateStr(currentDateStr, 1);
      subscribeCurrentDate();
    });

    datePickerInput.addEventListener('change', () => {
      if (datePickerInput.value) {
        currentDateStr = datePickerInput.value;
        subscribeCurrentDate();
      }
    });

    roomCodeBtn.addEventListener('click', openRoomModal);
    document.getElementById('closeRoomBtn').addEventListener('click', closeRoomModal);
    roomModal.addEventListener('click', (e) => {
      if (e.target === roomModal) closeRoomModal();
    });

    shareRoomBtn.addEventListener('click', shareRoomInvite);
    document.getElementById('copyRoomLinkInModalBtn').addEventListener('click', shareRoomInvite);

    roomForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nextRoom = RekapanDB.sanitizeRoomId(roomCodeInput.value);
      closeRoomModal();
      await subscribeRoom(nextRoom);
      showToast(`Masuk ke Room: ${nextRoom} 🔗`);
    });

    document.getElementById('openAddModalBtn').addEventListener('click', () => startDirectCameraCapture());
    document.getElementById('emptyAddBtn').addEventListener('click', () => startDirectCameraCapture());

    document.querySelectorAll('[data-quick-person]').forEach((btn) => {
      btn.addEventListener('click', () => startDirectCameraCapture(btn.dataset.quickPerson));
    });

    document.getElementById('closeEntryModalBtn').addEventListener('click', closeEntryModal);
    entryModal.addEventListener('click', (e) => {
      if (e.target === entryModal) closeEntryModal();
    });

    // Direct camera, retake & mirror trigger
    retakePhotoBtn.addEventListener('click', () => {
      isRetakingInModal = true;
      cameraInput.value = '';
      cameraInput.click();
    });

    mirrorPhotoBtn.addEventListener('click', async () => {
      if (!draft.basePhotoDataUrl) return;
      draft.isMirrored = !draft.isMirrored;
      mirrorPhotoBtn.classList.toggle('active', draft.isMirrored);
      await applyDraftPhotoEffects();
      showToast(draft.isMirrored ? 'Foto dibalik kiri-kanan ↔️' : 'Posisi foto normal ↔️');
    });

    cameraInput.addEventListener('change', (e) => handleFilePicked(e.target.files[0]));

    // Live preview updates
    captionInput.addEventListener('input', renderLivePreview);
    timeInput.addEventListener('input', renderLivePreview);

    document.querySelectorAll('.chip-btn').forEach((chip) => {
      chip.addEventListener('click', () => {
        captionInput.value = chip.dataset.caption;
        renderLivePreview();
      });
    });

    randomFrameBtn.addEventListener('click', () => {
      const varied = pickVariedFrame(draft.frame);
      draft.frame = varied.frame;
      draft.pastelColor = varied.pastelColor;
      renderFramePicker();
      renderLivePreview();
    });

    segLeftBtn.addEventListener('click', () => {
      draft.person = 'left';
      updatePersonSegmentedUI();
      renderLivePreview();
    });

    segRightBtn.addEventListener('click', () => {
      draft.person = 'right';
      updatePersonSegmentedUI();
      renderLivePreview();
    });

    segThirdBtn.addEventListener('click', () => {
      draft.person = 'third';
      updatePersonSegmentedUI();
      renderLivePreview();
    });

    // Save entry
    entryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSaving) return;
      if (!draft.photoDataUrl) {
        showToast('Ambil atau pilih foto dulu ya! 📸');
        return;
      }
      const caption = captionInput.value.trim();
      if (!caption) {
        showToast('Isi judul singkatnya dulu ✏️');
        captionInput.focus();
        return;
      }

      isSaving = true;
      saveEntryBtn.disabled = true;
      saveEntryBtn.textContent = 'Menyimpan...';

      const record = {
        id: draft.id || `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date: currentDateStr,
        person: draft.person || 'left',
        time: timeInput.value || getCurrentTimeStr(),
        caption,
        frame: draft.frame || 'comic',
        pastelColor: draft.pastelColor || 'sky',
        sticker: draft.sticker || '',
        photoDataUrl: draft.photoDataUrl,
        reactions: draft.reactions || { heart: false, star: false },
        replies: Array.isArray(draft.replies) ? draft.replies : [],
        isDemo: false,
        createdAt: draft.createdAt || Date.now(),
      };

      try {
        await RekapanDB.saveEntry(currentRoomId, record);
        RekapanDB.setPreferredPerson(record.person);
        RekapanDB.markDemoDismissed(currentRoomId);
        closeEntryModal();
        showToast('Tersimpan & tersinkron! ✨');
      } catch (err) {
        console.error(err);
        showToast('Gagal menyimpan ke cloud. Cek koneksi / ukuran foto.');
      } finally {
        isSaving = false;
        saveEntryBtn.disabled = false;
        saveEntryBtn.textContent = 'Simpan Rekapan ✨';
      }
    });

    deleteEntryBtn.addEventListener('click', async () => {
      if (!draft.id) return;
      try {
        await RekapanDB.deleteEntry(currentRoomId, draft.id);
        closeEntryModal();
        showToast('Momen dihapus');
      } catch {
        showToast('Gagal menghapus momen');
      }
    });

    // Detail modal
    document.getElementById('closeDetailBtn').addEventListener('click', closeDetailModal);
    detailModal.addEventListener('click', (e) => {
      if (e.target === detailModal) closeDetailModal();
    });
    detailHeartBtn.addEventListener('click', () => {
      if (activeDetailEntryId) toggleReaction(activeDetailEntryId, 'heart');
    });

    // Reply sender selection, quick chips, and submit
    [replySenderLeftBtn, replySenderRightBtn, replySenderThirdBtn].forEach((btn) => {
      btn.addEventListener('click', () => {
        currentReplySender = btn.dataset.sender;
        RekapanDB.setPreferredPerson(currentReplySender);
        syncReplySenderUI();
      });
    });

    document.querySelectorAll('.reply-chip-btn').forEach((chip) => {
      chip.addEventListener('click', () => {
        replyInput.value = chip.dataset.reply;
        replyInput.focus();
      });
    });

    replyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSendingReply || !activeDetailEntryId) return;
      const text = replyInput.value.trim();
      if (!text) {
        replyInput.focus();
        return;
      }
      const entry = currentEntries.find((item) => item.id === activeDetailEntryId);
      if (!entry) return;

      isSendingReply = true;
      replySendBtn.disabled = true;
      replySendBtn.textContent = '...';

      const replyObj = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        person: settings.layoutMode === 'solo' ? 'left' : currentReplySender,
        text,
        time: getCurrentTimeStr(),
        createdAt: Date.now(),
      };

      try {
        await RekapanDB.addReply(currentRoomId, entry, replyObj);
        RekapanDB.setPreferredPerson(replyObj.person);
        replyInput.value = '';
        showToast('💬 Balasan terkirim!');
      } catch {
        showToast('Gagal mengirim balasan');
      } finally {
        isSendingReply = false;
        replySendBtn.disabled = false;
        replySendBtn.textContent = 'Kirim';
      }
    });
    document.getElementById('detailEditBtn').addEventListener('click', () => {
      const entry = currentEntries.find((item) => item.id === activeDetailEntryId);
      closeDetailModal();
      if (entry) openEditModal(entry);
    });
    document.getElementById('detailDownloadBtn').addEventListener('click', async () => {
      const entry = currentEntries.find((item) => item.id === activeDetailEntryId);
      if (!entry) return;
      try {
        await RekapanPoster.exportSingleCard(entry);
        showToast('Kartu berhasil diunduh! 🖼️');
      } catch (err) {
        showToast(err.message || 'Gagal mengunduh kartu');
      }
    });
    document.getElementById('detailDeleteBtn').addEventListener('click', async () => {
      const targetId = activeDetailEntryId;
      if (!targetId) return;
      if (!window.confirm('Yakin mau hapus foto ini?')) return;
      try {
        await RekapanDB.deleteEntry(currentRoomId, targetId);
        closeDetailModal();
        showToast('Foto dihapus 🗑️');
      } catch {
        showToast('Gagal menghapus foto');
      }
    });

    // Export full daily poster
    document.getElementById('exportPosterBtn').addEventListener('click', async () => {
      try {
        const { fullLabel } = formatDateLabels(currentDateStr);
        await RekapanPoster.exportDailyPoster(currentEntries, settings, fullLabel);
        showToast('Poster rekapan disimpan! 🎉');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan poster');
      }
    });

    // Settings
    document.getElementById('settingsBtn').addEventListener('click', openSettingsModal);
    document.querySelectorAll('[data-open-settings]').forEach((el) => {
      el.addEventListener('click', openSettingsModal);
    });
    document.getElementById('closeSettingsBtn').addEventListener('click', closeSettingsModal);
    settingsModal.addEventListener('click', (e) => {
      if (e.target === settingsModal) closeSettingsModal();
    });

    layoutModeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncLayoutButtons(btn.dataset.mode);
      });
    });

    settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const activeModeBtn = layoutModeSegmented.querySelector('.seg-btn.active');
      const nextSettings = {
        boardTitle: boardTitleInput.value.trim() || 'REKAPAN HARI INI',
        layoutMode: activeModeBtn ? activeModeBtn.dataset.mode : 'two',
        leftName: leftNameInput.value.trim() || 'KAMU',
        leftEmoji: leftEmojiInput.value.trim() || '👦',
        rightName: rightNameInput.value.trim() || 'AKU',
        rightEmoji: rightEmojiInput.value.trim() || '👧',
        thirdName: thirdNameInput.value.trim() || 'TEMAN',
        thirdEmoji: thirdEmojiInput.value.trim() || '🧑',
      };
      try {
        await RekapanDB.saveRoomSettings(currentRoomId, nextSettings);
        settings = nextSettings;
        closeSettingsModal();
        renderBoard();
        showToast('Pengaturan papan disinkronkan ✅');
      } catch {
        showToast('Gagal menyimpan pengaturan ke cloud');
      }
    });

    // Escape closes active modal
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!detailModal.classList.contains('hidden')) closeDetailModal();
      else if (!roomModal.classList.contains('hidden')) closeRoomModal();
      else if (!settingsModal.classList.contains('hidden')) closeSettingsModal();
      else if (!entryModal.classList.contains('hidden')) closeEntryModal();
    });
  }

  // Init
  async function init() {
    bindEvents();
    await subscribeRoom(currentRoomId);
  }

  init();
})();
