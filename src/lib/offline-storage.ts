/**
 * Persistent storage for Zustand backed by IndexedDB.
 *
 * Existing localStorage records are copied into IndexedDB on first read and are
 * deliberately retained until the user has independently verified a backup.
 * If IndexedDB is unavailable (private mode / browser restrictions), the
 * adapter falls back to localStorage instead of blocking the application.
 */
import type { StateStorage } from "zustand/middleware";

const DB_NAME = "finance-pwa-local";
const DB_VERSION = 1;
const STORE_NAME = "zustand";

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available"));
  }

  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error("Unable to open IndexedDB"));
      request.onblocked = () => reject(new Error("IndexedDB upgrade is blocked"));
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }

  return databasePromise;
}

function readLegacyValue(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLegacyValue(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // IndexedDB remains the primary store; a fallback write is best-effort.
  }
}

async function getFromIndexedDB(key: string): Promise<string | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => {
      const value: unknown = request.result;
      resolve(typeof value === "string" ? value : null);
    };
    request.onerror = () => reject(request.error ?? new Error("IndexedDB read failed"));
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB read aborted"));
  });
}

async function setInIndexedDB(key: string, value: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB write failed"));
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB write aborted"));
  });
}

async function removeFromIndexedDB(key: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB delete failed"));
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB delete aborted"));
  });
}

export const indexedDBStorage: StateStorage = {
  getItem: async (name) => {
    try {
      const stored = await getFromIndexedDB(name);
      if (stored !== null) return stored;

      // One-time, non-destructive migration from the existing Zustand key.
      const legacy = readLegacyValue(name);
      if (legacy !== null) {
        try {
          await setInIndexedDB(name, legacy);
          return legacy;
        } catch {
          return legacy;
        }
      }
      return null;
    } catch {
      return readLegacyValue(name);
    }
  },
  setItem: async (name, value) => {
    try {
      await setInIndexedDB(name, value);
    } catch {
      // Do not lose edits if IndexedDB is unavailable or quota is exceeded.
      writeLegacyValue(name, value);
    }
  },
  removeItem: async (name) => {
    try {
      await removeFromIndexedDB(name);
    } catch {
      // Best-effort fallback; preserve app availability in restricted browsers.
    }
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Ignore unavailable localStorage.
    }
  },
};

export async function checkLocalStorageReady(): Promise<boolean> {
  try {
    const db = await openDatabase();
    db.close();
    databasePromise = null;
    return true;
  } catch {
    return false;
  }
}
