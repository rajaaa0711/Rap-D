// IndexedDB & image compression helpers for Rekapan Hari Ini

const DB_NAME = 'rekapan_hari_ini_db';
const DB_VERSION = 1;
const STORE_ENTRIES = 'entries';
const SETTINGS_KEY = 'rekapan_settings_v1';
const DEMO_DISMISSED_KEY = 'rekapan_demo_dismissed_v1';

const DEFAULT_SETTINGS = {
  boardTitle: 'REKAPAN HARI INI',
  layoutMode: 'two', // 'two' | 'solo'
  leftName: 'KAMU',
  leftEmoji: '👦',
  rightName: 'AKU',
  rightEmoji: '👧',
};

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const store = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        store.createIndex('by_date', 'date', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, mode);
    const store = tx.objectStore(STORE_ENTRIES);
    const result = fn(store);
    tx.oncomplete = () => {
      db.close();
      resolve(result._value !== undefined ? result._value : result.result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function getEntriesByDate(dateStr) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const store = tx.objectStore(STORE_ENTRIES);
    const index = store.index('by_date');
    const req = index.getAll(IDBKeyRange.only(dateStr));
    req.onsuccess = () => {
      const items = (req.result || []).sort((a, b) => {
        if (a.time !== b.time) return a.time.localeCompare(b.time);
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
      db.close();
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

async function countAllEntries() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const req = tx.objectStore(STORE_ENTRIES).count();
    req.onsuccess = () => {
      db.close();
      resolve(req.result || 0);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

async function saveEntry(entry) {
  return withStore('readwrite', (store) => store.put(entry));
}

async function deleteEntry(id) {
  return withStore('readwrite', (store) => store.delete(id));
}

async function clearDemoEntries() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    const store = tx.objectStore(STORE_ENTRIES);
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        if (cursor.value && cursor.value.isDemo) {
          cursor.delete();
        }
        cursor.continue();
      }
    };
    tx.oncomplete = () => {
      db.close();
      localStorage.setItem(DEMO_DISMISSED_KEY, '1');
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function isDemoDismissed() {
  return localStorage.getItem(DEMO_DISMISSED_KEY) === '1';
}

function markDemoDismissed() {
  localStorage.setItem(DEMO_DISMISSED_KEY, '1');
}

/**
 * Compresses an uploaded image File/Blob into a compact JPEG data URL
 * so mobile camera photos (often 5-12MB) store cleanly in IndexedDB.
 */
async function compressImageFile(file, maxDimension = 960, quality = 0.84) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal membaca gambar.'));
      image.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

window.RekapanDB = {
  getEntriesByDate,
  countAllEntries,
  saveEntry,
  deleteEntry,
  clearDemoEntries,
  loadSettings,
  saveSettings,
  isDemoDismissed,
  markDemoDismissed,
  compressImageFile,
};
