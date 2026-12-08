import { ClinicSettings, DEFAULT_SETTINGS, VisitRecord } from './types';

const DB_NAME = 'visit-sign-ipad-db';
const DB_VERSION = 1;
const STORE_VISITS = 'visits';
const STORE_SETTINGS = 'settings';
const SETTINGS_KEY = 'clinic-settings';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_VISITS)) {
        const visitsStore = db.createObjectStore(STORE_VISITS, { keyPath: 'id' });
        visitsStore.createIndex('signedAtIso', 'signedAtIso', { unique: false });
        visitsStore.createIndex('visitDate', 'visitDate', { unique: false });
        visitsStore.createIndex('clientName', 'clientName', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function getAllVisits(): Promise<VisitRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_VISITS, 'readonly');
    const store = tx.objectStore(STORE_VISITS);
    const req = store.getAll();
    req.onsuccess = () => {
      const records = (req.result as VisitRecord[]).sort((a, b) =>
        b.signedAtIso.localeCompare(a.signedAtIso)
      );
      resolve(records);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to load visits'));
  });
}

export async function saveVisit(record: VisitRecord): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_VISITS, 'readwrite');
    tx.objectStore(STORE_VISITS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save visit'));
  });
}

export async function markVisitExported(id: string): Promise<string> {
  const db = await openDb();
  const exportedAtIso = new Date().toISOString();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_VISITS, 'readwrite');
    const store = tx.objectStore(STORE_VISITS);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as VisitRecord | undefined;
      if (existing) {
        existing.exportedAtIso = exportedAtIso;
        store.put(existing);
      }
    };
    tx.oncomplete = () => resolve(exportedAtIso);
    tx.onerror = () => reject(tx.error ?? new Error('Failed to update export timestamp'));
  });
}

export async function deleteVisit(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_VISITS, 'readwrite');
    tx.objectStore(STORE_VISITS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete visit'));
  });
}

export async function clearAllVisits(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_VISITS, 'readwrite');
    tx.objectStore(STORE_VISITS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to clear visits'));
  });
}

export async function loadSettings(): Promise<ClinicSettings> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readonly');
    const req = tx.objectStore(STORE_SETTINGS).get(SETTINGS_KEY);
    req.onsuccess = () => {
      const saved = req.result as Partial<ClinicSettings> | undefined;
      resolve({ ...DEFAULT_SETTINGS, ...(saved ?? {}) });
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to load settings'));
  });
}

export async function saveSettings(settings: ClinicSettings): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    tx.objectStore(STORE_SETTINGS).put(settings, SETTINGS_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save settings'));
  });
}

export async function importBackupJson(jsonText: string): Promise<{ importedCount: number }> {
  const parsed = JSON.parse(jsonText) as {
    visits?: VisitRecord[];
    settings?: Partial<ClinicSettings>;
  };

  let importedCount = 0;
  if (Array.isArray(parsed.visits)) {
    for (const v of parsed.visits) {
      if (v && typeof v.id === 'string' && typeof v.clientName === 'string' && typeof v.signatureDataUrl === 'string') {
        await saveVisit(v);
        importedCount += 1;
      }
    }
  }
  if (parsed.settings && typeof parsed.settings === 'object') {
    const current = await loadSettings();
    await saveSettings({ ...current, ...parsed.settings });
  }
  return { importedCount };
}
