// Main UI & real-time room controller for Rekapan Hari Ini

(function () {
  const FRAMES = [
    { id: 'comic', label: 'Komik', icon: '💬' },
    { id: 'washi', label: 'Washi Tape', icon: '🩹' },
    { id: 'pastel', label: 'Instax Pastel', icon: '🎨' },
    { id: 'film', label: 'Retro Film', icon: '🎞️' },
    { id: 'doodle', label: 'Doodle', icon: '✏️' },
    { id: 'stamp', label: 'Perangko', icon: '📮' },
  ];

  const PASTELS = ['sky', 'pink', 'yellow', 'mint', 'lavender'];
  const STICKERS = ['', '😴', '⭐', '🪫', '😋', '☕', '🚗', '💻', '🍜', '💖', '🔥', '✨', '📸'];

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
    photoDataUrl: '',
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
  const demoBannerEl = document.getElementById('demoBanner');
  const clearDemoBtn = document.getElementById('clearDemoBtn');

  const roomCodeBtn = document.getElementById('roomCodeBtn');
  const roomCodeTextEl = document.getElementById('roomCodeText');
  const syncDotEl = document.getElementById('syncDot');
  const shareRoomBtn = document.getElementById('shareRoomBtn');

  const twoColumnBoardEl = document.getElementById('twoColumnBoard');
  const soloBoardEl = document.getElementById('soloBoard');
  const leftCardsStackEl = document.getElementById('leftCardsStack');
  const rightCardsStackEl = document.getElementById('rightCardsStack');
  const soloCardsGridEl = document.getElementById('soloCardsGrid');
  const emptyStateEl = document.getElementById('emptyState');

  const leftPersonNameEl = document.getElementById('leftPersonName');
  const leftPersonEmojiEl = document.getElementById('leftPersonEmoji');
  const rightPersonNameEl = document.getElementById('rightPersonName');
  const rightPersonEmojiEl = document.getElementById('rightPersonEmoji');

  // File input (direct non-mirrored camera)
  const cameraInput = document.getElementById('cameraInput');

  // Entry Modal refs
  const entryModal = document.getElementById('entryModal');
  const entryModalTitle = document.getElementById('entryModalTitle');
  const entryForm = document.getElementById('entryForm');
  const liveCardPreview = document.getElementById('liveCardPreview');
  const retakePhotoBtn = document.getElementById('retakePhotoBtn');
  const captionInput = document.getElementById('captionInput');
  const framePickerEl = document.getElementById('framePicker');
  const randomFrameBtn = document.getElementById('randomFrameBtn');
  const stickerPickerEl = document.getElementById('stickerPicker');
  const personSelectField = document.getElementById('personSelectField');
  const segLeftBtn = document.getElementById('segLeftBtn');
  const segRightBtn = document.getElementById('segRightBtn');
  const timeInput = document.getElementById('timeInput');
  const deleteEntryBtn = document.getElementById('deleteEntryBtn');
  const saveEntryBtn = document.getElementById('saveEntryBtn');

  // Detail modal refs
  const detailModal = document.getElementById('detailModal');
  const detailMeta = document.getElementById('detailMeta');
  const detailCardWrap = document.getElementById('detailCardWrap');
  const detailCaption = document.getElementById('detailCaption');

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
  const leftNameInput = document.getElementById('leftNameInput');
  const leftEmojiInput = document.getElementById('leftEmojiInput');
  const rightNameInput = document.getElementById('rightNameInput');
  const rightEmojiInput = document.getElementById('rightEmojiInput');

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

  // Offline cute SVG illustrations for first-visit sample cards
  function makeSampleIllustration(bgTop, bgBottom, emoji, sceneLabel) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgTop}"/>
          <stop offset="100%" stop-color="${bgBottom}"/>
        </linearGradient>
      </defs>
      <rect width="480" height="360" fill="url(#g)"/>
      <circle cx="90" cy="80" r="46" fill="rgba(255,255,255,0.45)"/>
      <circle cx="390" cy="285" r="64" fill="rgba(255,255,255,0.35)"/>
      <rect x="135" y="72" width="210" height="175" rx="28" fill="rgba(255,255,255,0.75)" stroke="#231F20" stroke-width="5"/>
      <text x="240" y="176" text-anchor="middle" dominant-baseline="middle" font-size="94">${emoji}</text>
      <rect x="120" y="270" width="240" height="40" rx="20" fill="#FFFFFF" stroke="#231F20" stroke-width="4"/>
      <text x="240" y="295" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="18" fill="#231F20">${sceneLabel}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  async function seedDemoIfFirstTime(roomId) {
    if (RekapanDB.isDemoDismissed(roomId)) return;
    const total = await RekapanDB.countRoomEntries(roomId);
    if (total > 0) return;

    const today = getTodayDateStr();
    const samples = [
      {
        id: `demo-${roomId}-1`,
        date: today,
        person: 'left',
        time: '08:15',
        caption: 'Nyawa belum kumpul ☕',
        frame: 'comic',
        pastelColor: 'sky',
        sticker: '😴',
        photoDataUrl: makeSampleIllustration('#BAE6FD', '#FEF08A', '☕', 'Pagi masih ngantuk'),
        reactions: { heart: true, star: false },
        isDemo: true,
        createdAt: 1,
      },
      {
        id: `demo-${roomId}-2`,
        date: today,
        person: 'right',
        time: '08:00',
        caption: 'Otw kampus! 🚗',
        frame: 'pastel',
        pastelColor: 'pink',
        sticker: '⭐',
        photoDataUrl: makeSampleIllustration('#FBCFE8', '#FFF9E8', '🚗', 'Berangkat pagi'),
        reactions: { heart: true, star: true },
        isDemo: true,
        createdAt: 2,
      },
      {
        id: `demo-${roomId}-3`,
        date: today,
        person: 'left',
        time: '13:00',
        caption: 'Ngerjain tugas, pusingg 💻',
        frame: 'washi',
        pastelColor: 'yellow',
        sticker: '🪫',
        photoDataUrl: makeSampleIllustration('#DDD6FE', '#BAE6FD', '💻', 'Fokus nugas'),
        reactions: { heart: true, star: false },
        isDemo: true,
        createdAt: 3,
      },
      {
        id: `demo-${roomId}-4`,
        date: today,
        person: 'right',
        time: '13:45',
        caption: 'Makan siang dluu! 🍜',
        frame: 'doodle',
        pastelColor: 'mint',
        sticker: '😋',
        photoDataUrl: makeSampleIllustration('#BBF7D0', '#FED7AA', '🍜', 'Jam makan siang'),
        reactions: { heart: true, star: true },
        isDemo: true,
        createdAt: 4,
      },
    ];

    for (const item of samples) {
      await RekapanDB.saveEntry(roomId, item);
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

    card.innerHTML = `
      <div class="card-inner">
        <span class="card-time-pill">${escapeHtml(entry.time || '00:00')}</span>
        <div class="card-photo-wrap">
          <img src="${entry.photoDataUrl}" alt="${escapeHtml(entry.caption)}" loading="lazy" />
          ${entry.sticker ? `<span class="card-sticker" aria-hidden="true">${escapeHtml(entry.sticker)}</span>` : ''}
        </div>
        <p class="card-caption">${escapeHtml(entry.caption || 'Tanpa judul')}</p>
        ${
          interactive
            ? `<div class="card-footer-row">
                <button type="button" class="reaction-pill ${reactions.heart ? 'active' : ''}" data-react="heart" aria-label="Suka">
                  <span>❤️</span>
                </button>
                <button type="button" class="reaction-pill ${reactions.star ? 'active' : ''}" data-react="star" aria-label="Bintang">
                  <span>⭐</span>
                </button>
              </div>`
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
        openDetailModal(entry.id);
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
    const updated = {
      ...entry,
      reactions: {
        ...(entry.reactions || { heart: false, star: false }),
        [key]: !(entry.reactions && entry.reactions[key]),
      },
    };
    try {
      await RekapanDB.saveEntry(currentRoomId, updated);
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

    roomCodeTextEl.textContent = currentRoomId;
    boardTitleTextEl.textContent = settings.boardTitle || 'REKAPAN HARI INI';
    leftPersonNameEl.textContent = settings.leftName || 'KAMU';
    leftPersonEmojiEl.textContent = settings.leftEmoji || '👦';
    rightPersonNameEl.textContent = settings.rightName || 'AKU';
    rightPersonEmojiEl.textContent = settings.rightEmoji || '👧';

    segLeftBtn.textContent = `${settings.leftName || 'KAMU'} ${settings.leftEmoji || '👦'}`;
    segRightBtn.textContent = `${settings.rightName || 'AKU'} ${settings.rightEmoji || '👧'}`;
  }

  function renderBoard() {
    renderHeader();

    const hasDemo = currentEntries.some((e) => e.isDemo);
    demoBannerEl.classList.toggle('hidden', !hasDemo);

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

    const leftEntries = currentEntries.filter((e) => e.person === 'left');
    const rightEntries = currentEntries.filter((e) => e.person !== 'left');

    if (leftEntries.length === 0) {
      leftCardsStackEl.appendChild(createEmptyColumnHint('left'));
    } else {
      leftEntries.forEach((entry, idx) => {
        leftCardsStackEl.appendChild(createCardElement(entry, idx, true));
      });
    }

    if (rightEntries.length === 0) {
      rightCardsStackEl.appendChild(createEmptyColumnHint('right'));
    } else {
      rightEntries.forEach((entry, idx) => {
        rightCardsStackEl.appendChild(createCardElement(entry, idx, true));
      });
    }
  }

  function createEmptyColumnHint(personSide) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'column-empty-hint';
    btn.textContent = '+ Foto di sini';
    btn.addEventListener('click', () => startDirectCameraCapture(personSide));
    return btn;
  }

  function subscribeCurrentDate() {
    if (unsubEntries) unsubEntries();
    unsubEntries = RekapanDB.subscribeEntriesByDate(
      currentRoomId,
      currentDateStr,
      (entries) => {
        currentEntries = entries;
        renderBoard();
        if (activeDetailEntryId) {
          const updatedDetail = currentEntries.find((item) => item.id === activeDetailEntryId);
          if (updatedDetail) {
            detailCardWrap.innerHTML = '';
            detailCardWrap.appendChild(createCardElement(updatedDetail, 0, false));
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
    await seedDemoIfFirstTime(currentRoomId);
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
    personSelectField.classList.toggle('hidden', settings.layoutMode === 'solo');
    segLeftBtn.classList.toggle('active', draft.person === 'left');
    segRightBtn.classList.toggle('active', draft.person === 'right');
  }

  // Trigger camera directly (no photo-source menu, non-mirrored rear camera)
  function startDirectCameraCapture(defaultPerson) {
    pendingPersonForCamera = defaultPerson || RekapanDB.getPreferredPerson();
    isRetakingInModal = false;
    cameraInput.value = '';
    cameraInput.click();
  }

  // Open Add Modal right after camera photo is captured
  function openAddModalWithPhoto(photoDataUrl, defaultPerson) {
    const chosenPerson = defaultPerson || RekapanDB.getPreferredPerson();
    const lastFrame = currentEntries[currentEntries.length - 1]?.frame || '';
    const varied = pickVariedFrame(lastFrame);

    draft = {
      id: null,
      photoDataUrl,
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
    saveEntryBtn.disabled = false;
    saveEntryBtn.textContent = 'Simpan Rekapan ✨';

    updatePersonSegmentedUI();
    renderFramePicker();
    renderStickerPicker();
    renderLivePreview();
    entryModal.classList.remove('hidden');
    captionInput.focus();
  }

  function openEditModal(entry) {
    draft = {
      ...entry,
      reactions: { ...(entry.reactions || { heart: false, star: false }) },
    };

    entryModalTitle.textContent = 'Edit Momen ✏️';
    captionInput.value = draft.caption || '';
    timeInput.value = draft.time || getCurrentTimeStr();
    deleteEntryBtn.classList.remove('hidden');
    saveEntryBtn.disabled = false;
    saveEntryBtn.textContent = 'Simpan Rekapan ✨';

    updatePersonSegmentedUI();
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
      const compressedDataUrl = await RekapanDB.compressImageFile(file, 760, 0.78);
      if (isRetakingInModal && !entryModal.classList.contains('hidden')) {
        draft.photoDataUrl = compressedDataUrl;
        renderLivePreview();
        showToast('Foto diperbarui ✨');
      } else {
        openAddModalWithPhoto(compressedDataUrl, pendingPersonForCamera);
        showToast('Tinggal isi judul & simpan ✨');
      }
    } catch (err) {
      showToast(err.message || 'Gagal memproses foto');
    } finally {
      isRetakingInModal = false;
    }
  }

  // Detail Lightbox Modal
  function openDetailModal(entryId) {
    const entry = currentEntries.find((item) => item.id === entryId);
    if (!entry) return;
    activeDetailEntryId = entryId;

    const who =
      settings.layoutMode === 'two'
        ? entry.person === 'right'
          ? `${settings.rightName} ${settings.rightEmoji}`
          : `${settings.leftName} ${settings.leftEmoji}`
        : '';

    detailMeta.textContent = who ? `${who} • ${entry.time}` : entry.time;
    detailCaption.textContent = entry.caption;
    detailCardWrap.innerHTML = '';
    detailCardWrap.appendChild(createCardElement(entry, 0, false));
    detailModal.classList.remove('hidden');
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

    syncLayoutButtons(settings.layoutMode || 'two');
    settingsModal.classList.remove('hidden');
  }

  function syncLayoutButtons(mode) {
    layoutModeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    twoColSettingsFields.classList.toggle('hidden', mode === 'solo');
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

    // Direct camera & retake trigger
    retakePhotoBtn.addEventListener('click', () => {
      isRetakingInModal = true;
      cameraInput.value = '';
      cameraInput.click();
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

    // Clear demo entries
    clearDemoBtn.addEventListener('click', async () => {
      await RekapanDB.clearDemoEntries(currentRoomId);
      showToast('Contoh dibersihkan. Yuk rekam harimu!');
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
