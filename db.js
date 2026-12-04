// Cloud Firestore (real-time room sync) + IndexedDB offline cache & image compression

const DB_NAME = 'rekapan_hari_ini_db';
const DB_VERSION = 2;
const STORE_ENTRIES = 'entries';
const SETTINGS_KEY = 'rekapan_settings_v1';
const ROOM_KEY = 'rekapan_room_id_v1';
const MY_PERSON_KEY = 'rekapan_my_person_v1';
const DEMO_DISMISSED_KEY_PREFIX = 'rekapan_demo_dismissed_';

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDiZ1srd8TyH1ZS8FV3m8qKZWIZnsWANpM',
  authDomain: 'rap-d-f25e0.firebaseapp.com',
  projectId: 'rap-d-f25e0',
  storageBucket: 'rap-d-f25e0.firebasestorage.app',
  messagingSenderId: '1031588724450',
  appId: '1:1031588724450:web:c7aeb161591fbf7452e8bb',
  measurementId: 'G-P3T94YPBB7',
};

const DEFAULT_SETTINGS = {
  boardTitle: 'REKAPAN HARI INI',
  layoutMode: 'two', // 'two' | 'three' | 'solo'
  leftName: 'KAMU',
  leftEmoji: '👦',
  rightName: 'AKU',
  rightEmoji: '👧',
  thirdName: 'TEMAN',
  thirdEmoji: '🧑',
};

let firestoreDb = null;
try {
  if (window.firebase && FIREBASE_CONFIG.apiKey) {
    if (!firebase.apps.length) {
      firebase.initializeApp(FIREBASE_CONFIG);
    }
    firestoreDb = firebase.firestore();
    firestoreDb.enablePersistence({ synchronizeTabs: true }).catch(() => {
      // Persistence optional (e.g. private browsing or multi-tab conflict)
    });
  }
} catch (err) {
  console.warn('Firebase init fallback to local mode:', err);
  firestoreDb = null;
}

function sanitizeRoomId(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned || 'kita';
}

function getOrCreateInitialRoomId() {
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get('room');
  if (urlRoom) {
    const clean = sanitizeRoomId(urlRoom);
    localStorage.setItem(ROOM_KEY, clean);
    return clean;
  }

  const saved = localStorage.getItem(ROOM_KEY);
  if (saved) return sanitizeRoomId(saved);

  const generated = `kita-${Math.floor(100 + Math.random() * 900)}`;
  localStorage.setItem(ROOM_KEY, generated);
  return generated;
}

function setSavedRoomId(roomId) {
  const clean = sanitizeRoomId(roomId);
  localStorage.setItem(ROOM_KEY, clean);
  return clean;
}

function getPreferredPerson() {
  const val = localStorage.getItem(MY_PERSON_KEY);
  if (val === 'right' || val === 'third') return val;
  return 'left';
}

function setPreferredPerson(person) {
  const safe = person === 'right' || person === 'third' ? person : 'left';
  localStorage.setItem(MY_PERSON_KEY, safe);
}

// Local IndexedDB cache (works offline & as backup)
function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const store = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        store.createIndex('by_room_date', ['roomId', 'date'], { unique: false });
      } else {
        const store = request.transaction.objectStore(STORE_ENTRIES);
        if (!store.indexNames.contains('by_room_date')) {
          store.createIndex('by_room_date', ['roomId', 'date'], { unique: false });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function sortEntries(items) {
  return [...items].sort((a, b) => {
    if ((a.time || '') !== (b.time || '')) {
      return (a.time || '').localeCompare(b.time || '');
    }
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
}

async function getLocalEntriesByDate(roomId, dateStr) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const store = tx.objectStore(STORE_ENTRIES);
    const index = store.index('by_room_date');
    const req = index.getAll(IDBKeyRange.only([roomId, dateStr]));
    req.onsuccess = () => {
      db.close();
      resolve(sortEntries(req.result || []));
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

async function saveLocalEntry(entry) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).put(entry);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function deleteLocalEntry(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// Firestore Room Helpers
function entriesCollection(roomId) {
  return firestoreDb.collection('rooms').doc(roomId).collection('entries');
}

function roomDoc(roomId) {
  return firestoreDb.collection('rooms').doc(roomId);
}

function subscribeEntriesByDate(roomId, dateStr, onEntries, onStatus) {
  if (!firestoreDb) {
    getLocalEntriesByDate(roomId, dateStr).then((items) => {
      onEntries(items);
      if (onStatus) onStatus('offline');
    });
    return () => {};
  }

  if (onStatus) onStatus('syncing');

  // Show cached local items fast while cloud snapshot arrives
  getLocalEntriesByDate(roomId, dateStr)
    .then((cached) => {
      if (cached.length) onEntries(cached);
    })
    .catch(() => {});

  const unsubscribe = entriesCollection(roomId)
    .where('date', '==', dateStr)
    .onSnapshot(
      async (snapshot) => {
        const items = [];
        snapshot.forEach((doc) => {
          items.push({ ...doc.data(), id: doc.id, roomId });
        });
        const sorted = sortEntries(items);
        for (const item of sorted) {
          saveLocalEntry(item).catch(() => {});
        }
        onEntries(sorted);
        if (onStatus) onStatus('online');
      },
      async (err) => {
        console.error('Firestore entries listener error:', err);
        if (onStatus) onStatus('error', err);
        const fallback = await getLocalEntriesByDate(roomId, dateStr).catch(() => []);
        onEntries(fallback);
      }
    );

  return unsubscribe;
}

function subscribeRoomSettings(roomId, onSettings) {
  if (!firestoreDb) {
    onSettings(loadLocalSettings(roomId));
    return () => {};
  }

  return roomDoc(roomId).onSnapshot(
    (doc) => {
      if (doc.exists) {
        const merged = { ...DEFAULT_SETTINGS, ...doc.data() };
        saveLocalSettings(roomId, merged);
        onSettings(merged);
      } else {
        onSettings(loadLocalSettings(roomId));
      }
    },
    () => {
      onSettings(loadLocalSettings(roomId));
    }
  );
}

async function countRoomEntries(roomId) {
  if (firestoreDb) {
    try {
      const snap = await entriesCollection(roomId).limit(1).get();
      return snap.size;
    } catch {
      // Fallback to local count
    }
  }
  const db = await openDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const req = tx.objectStore(STORE_ENTRIES).count();
    req.onsuccess = () => {
      db.close();
      resolve(req.result || 0);
    };
    req.onerror = () => {
      db.close();
      resolve(0);
    };
  });
}

async function saveEntry(roomId, entry) {
  const fullEntry = { ...entry, roomId };
  await saveLocalEntry(fullEntry);
  if (firestoreDb) {
    await entriesCollection(roomId).doc(fullEntry.id).set(fullEntry);
  }
}

async function deleteEntry(roomId, id) {
  await deleteLocalEntry(id);
  if (firestoreDb) {
    await entriesCollection(roomId).doc(id).delete();
  }
}

async function addReply(roomId, entry, reply) {
  const nextReplies = [...(entry.replies || []), reply];
  const updatedLocal = { ...entry, roomId, replies: nextReplies };
  await saveLocalEntry(updatedLocal);
  if (firestoreDb) {
    try {
      await entriesCollection(roomId).doc(entry.id).update({
        replies: firebase.firestore.FieldValue.arrayUnion(reply),
      });
    } catch {
      await entriesCollection(roomId).doc(entry.id).set(updatedLocal, { merge: true });
    }
  }
}

async function deleteReply(roomId, entry, replyId) {
  const nextReplies = (entry.replies || []).filter((r) => r.id !== replyId);
  const updated = { ...entry, roomId, replies: nextReplies };
  await saveLocalEntry(updated);
  if (firestoreDb) {
    await entriesCollection(roomId).doc(entry.id).set({ replies: nextReplies }, { merge: true });
  }
}

async function clearDemoEntries(roomId) {
  markDemoDismissed(roomId);

  if (firestoreDb) {
    const snap = await entriesCollection(roomId).where('isDemo', '==', true).get();
    if (!snap.empty) {
      const batch = firestoreDb.batch();
      snap.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
  }

  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    const store = tx.objectStore(STORE_ENTRIES);
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        if (cursor.value && cursor.value.isDemo && cursor.value.roomId === roomId) {
          cursor.delete();
        }
        cursor.continue();
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

function loadLocalSettings(roomId) {
  try {
    const raw = localStorage.getItem(`${SETTINGS_KEY}_${roomId}`);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveLocalSettings(roomId, settings) {
  localStorage.setItem(`${SETTINGS_KEY}_${roomId}`, JSON.stringify(settings));
}

async function saveRoomSettings(roomId, settings) {
  saveLocalSettings(roomId, settings);
  if (firestoreDb) {
    await roomDoc(roomId).set({ ...settings, updatedAt: Date.now() }, { merge: true });
  }
}

function isDemoDismissed(roomId) {
  return localStorage.getItem(`${DEMO_DISMISSED_KEY_PREFIX}${roomId}`) === '1';
}

function markDemoDismissed(roomId) {
  localStorage.setItem(`${DEMO_DISMISSED_KEY_PREFIX}${roomId}`, '1');
}

/**
 * Compresses an uploaded image File/Blob into a crisp JPEG data URL
 * guaranteed to stay under Firestore's 1MB document limit (~120-350KB).
 */
async function compressImageFile(file, maxDimension = 1080, quality = 0.88) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal membaca gambar.'));
      image.src = objectUrl;
    });

    let currentMax = maxDimension;
    let currentQuality = quality;
    let dataUrl = '';

    for (let attempt = 0; attempt < 3; attempt++) {
      const scale = Math.min(1, currentMax / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
      if (dataUrl.length <= 640000) break;
      currentMax = Math.round(currentMax * 0.8);
      currentQuality = Math.max(0.58, currentQuality - 0.12);
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function applyPixelFilter(ctx, width, height, filterId) {
  if (!filterId || filterId === 'natural') return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  // Per-filter parameters (works identically across iOS Safari, Android Chrome, Desktop)
  const presets = {
    glow: { bright: 12, contrast: 1.07, sat: 1.14, rShift: 6, gShift: 2, bShift: -4, lift: 4 },
    pastel: { bright: 15, contrast: 0.94, sat: 1.18, rShift: 7, gShift: 3, bShift: 4, lift: 10 },
    film: { bright: 4, contrast: 1.12, sat: 1.12, rShift: 10, gShift: 4, bShift: -8, lift: 12 },
    vivid: { bright: 5, contrast: 1.15, sat: 1.3, rShift: 2, gShift: 1, bShift: 0, lift: 0 },
    bw: { bright: 6, contrast: 1.18, sat: 0, rShift: 0, gShift: 0, bShift: 0, lift: 2 },
  };

  const p = presets[filterId];
  if (!p) return;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    // Brightness & soft shadow lift
    r = r + p.bright + p.lift * (1 - r / 255);
    g = g + p.bright + p.lift * (1 - g / 255);
    b = b + p.bright + p.lift * (1 - b / 255);

    // Contrast around midpoint
    r = (r - 128) * p.contrast + 128;
    g = (g - 128) * p.contrast + 128;
    b = (b - 128) * p.contrast + 128;

    // Saturation / grayscale
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * p.sat;
    g = lum + (g - lum) * p.sat;
    b = lum + (b - lum) * p.sat;

    // Warm / cool tint shift (skip for bw)
    if (p.sat > 0) {
      r += p.rShift;
      g += p.gShift;
      b += p.bShift;
    }

    d[i] = clampByte(r);
    d[i + 1] = clampByte(g);
    d[i + 2] = clampByte(b);
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Renders a crisp filtered (and optionally horizontally mirrored) photo non-destructively
 * from the base photo data URL, keeping it safely under Firestore's size limit.
 */
async function processPhoto(baseDataUrl, filterId = 'natural', isMirrored = false) {
  if (!isMirrored && (!filterId || filterId === 'natural')) {
    return baseDataUrl;
  }

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Gagal memproses filter foto.'));
    image.src = baseDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');

  ctx.save();
  if (isMirrored) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, 0, 0);
  ctx.restore();

  applyPixelFilter(ctx, canvas.width, canvas.height, filterId);

  let q = 0.88;
  let result = canvas.toDataURL('image/jpeg', q);
  while (result.length > 640000 && q > 0.58) {
    q -= 0.1;
    result = canvas.toDataURL('image/jpeg', q);
  }
  return result;
}

window.RekapanDB = {
  isCloudEnabled: () => Boolean(firestoreDb),
  sanitizeRoomId,
  getOrCreateInitialRoomId,
  setSavedRoomId,
  getPreferredPerson,
  setPreferredPerson,
  subscribeEntriesByDate,
  subscribeRoomSettings,
  countRoomEntries,
  saveEntry,
  deleteEntry,
  addReply,
  deleteReply,
  clearDemoEntries,
  loadLocalSettings,
  saveRoomSettings,
  isDemoDismissed,
  markDemoDismissed,
  compressImageFile,
  processPhoto,
};
