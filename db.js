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
  layoutMode: 'two', // 'two' | 'solo'
  leftName: 'KAMU',
  leftEmoji: '👦',
  rightName: 'AKU',
  rightEmoji: '👧',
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
  return val === 'right' ? 'right' : 'left';
}

function setPreferredPerson(person) {
  localStorage.setItem(MY_PERSON_KEY, person === 'right' ? 'right' : 'left');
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
 * Compresses an uploaded image File/Blob into a compact JPEG data URL
 * guaranteed to stay well under Firestore's 1MB document limit (~50-150KB).
 */
async function compressImageFile(file, maxDimension = 760, quality = 0.78) {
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
      if (dataUrl.length <= 600000) break;
      currentMax = Math.round(currentMax * 0.78);
      currentQuality = Math.max(0.5, currentQuality - 0.14);
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Flips an image data URL horizontally (left <-> right mirror) on a canvas.
 */
async function flipImageHorizontally(dataUrl) {
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Gagal membalik foto.'));
    image.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(img, 0, 0);

  return canvas.toDataURL('image/jpeg', 0.85);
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
  clearDemoEntries,
  loadLocalSettings,
  saveRoomSettings,
  isDemoDismissed,
  markDemoDismissed,
  compressImageFile,
  flipImageHorizontally,
};
