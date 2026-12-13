import { fromBase64Url, toBase64Url } from './crypto';

const IDB_NAME = 'campus-nexus-keystore';
const IDB_STORE = 'keys';
const MASTER_KEY_ID = 'storage-master-key';
const LS_ENC_PREFIX = 'enc:ls:v1:';
const IV_LENGTH = 12;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

let masterKeyPromise: Promise<CryptoKey | null> | null = null;
const memoryFallback = new Map<string, string>();

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function openKeyDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function readKeyFromIdb(db: IDBDatabase): Promise<CryptoKey | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(MASTER_KEY_ID);
    req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to read master key'));
  });
}

function writeKeyToIdb(db: IDBDatabase, key: CryptoKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(key, MASTER_KEY_ID);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to store master key'));
  });
}

async function getStorageMasterKey(): Promise<CryptoKey | null> {
  if (masterKeyPromise) {
    return masterKeyPromise;
  }

  masterKeyPromise = (async () => {
    const cryptoObj = globalThis.crypto;
    if (!cryptoObj?.subtle) {
      return null;
    }

    if (typeof indexedDB !== 'undefined') {
      try {
        const db = await openKeyDatabase();
        const existing = await readKeyFromIdb(db);
        if (existing) {
          return existing;
        }
        const generated = await cryptoObj.subtle.generateKey(
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
        await writeKeyToIdb(db, generated);
        return generated;
      } catch {
        // Fall through to ephemeral in-memory key when IndexedDB is restricted.
      }
    }

    try {
      return await cryptoObj.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    } catch {
      return null;
    }
  })();

  return masterKeyPromise;
}

async function encryptStorageValue(keyName: string, plaintext: string): Promise<string | null> {
  const key = await getStorageMasterKey();
  if (!key) {
    return null;
  }
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const additionalData = textEncoder.encode(`storage:${keyName}`);
  const encoded = textEncoder.encode(plaintext);

  const cipherBuffer = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData },
    key,
    encoded
  );

  return `${LS_ENC_PREFIX}${toBase64Url(iv)}.${toBase64Url(new Uint8Array(cipherBuffer))}`;
}

async function decryptStorageValue(keyName: string, stored: string): Promise<string | null> {
  const key = await getStorageMasterKey();
  if (!key) {
    return null;
  }
  const payload = stored.slice(LS_ENC_PREFIX.length);
  const dotIndex = payload.indexOf('.');
  if (dotIndex <= 0 || dotIndex === payload.length - 1) {
    return null;
  }

  const iv = fromBase64Url(payload.slice(0, dotIndex));
  const cipherBytes = fromBase64Url(payload.slice(dotIndex + 1));
  if (iv.length !== IV_LENGTH) {
    return null;
  }

  const additionalData = textEncoder.encode(`storage:${keyName}`);
  const plainBuffer = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData },
    key,
    cipherBytes as BufferSource
  );
  return textDecoder.decode(plainBuffer);
}

/**
 * Encrypted browser storage adapter compatible with Supabase's SupportedStorage interface.
 * Encrypts values at rest in localStorage using a non-extractable AES-256-GCM key in IndexedDB.
 */
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (!hasLocalStorage()) {
      return memoryFallback.get(key) ?? null;
    }

    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      return memoryFallback.get(key) ?? null;
    }

    if (!raw.startsWith(LS_ENC_PREFIX)) {
      // Transparently migrate legacy plaintext entry to encrypted storage.
      void secureStorage.setItem(key, raw);
      return raw;
    }

    try {
      const decrypted = await decryptStorageValue(key, raw);
      if (decrypted === null) {
        window.localStorage.removeItem(key);
        return null;
      }
      return decrypted;
    } catch {
      window.localStorage.removeItem(key);
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    if (!hasLocalStorage()) {
      memoryFallback.set(key, value);
      return;
    }

    try {
      const encrypted = await encryptStorageValue(key, value);
      if (encrypted) {
        window.localStorage.setItem(key, encrypted);
        return;
      }
    } catch {
      // Fallback to in-memory storage if encryption fails in restricted context.
    }

    memoryFallback.set(key, value);
  },

  async removeItem(key: string): Promise<void> {
    memoryFallback.delete(key);
    if (hasLocalStorage()) {
      window.localStorage.removeItem(key);
    }
  },

  async clearSensitiveStorage(): Promise<void> {
    memoryFallback.delete('supabase_last_ping');
    if (!hasLocalStorage()) {
      return;
    }

    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      if (k === 'supabase_last_ping' || k.startsWith('sb-')) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  },
};
