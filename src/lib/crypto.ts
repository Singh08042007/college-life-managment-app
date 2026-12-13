const ENC_PREFIX = 'enc:v1:';
const PBKDF2_ITERATIONS = 310_000;
const IV_LENGTH = 12;
const DECRYPT_FALLBACK = '[Encrypted data unavailable]';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/** Cache of per-user CryptoKey derivation promises to avoid redundant PBKDF2 runs. */
const keyCache = new Map<string, Promise<CryptoKey>>();

function getCryptoSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error('Web Crypto API is not available in this environment.');
  }
  return cryptoObj.subtle;
}

function getAppEncryptionSecret(): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
  return metaEnv?.VITE_ENCRYPTION_KEY || 'campus-nexus-e2e-v1';
}

/** Encode bytes into URL-safe base64 without padding using chunked loops. */
export function toBase64Url(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.length));
    let chunkStr = '';
    for (let j = 0; j < chunk.length; j++) {
      chunkStr += String.fromCharCode(chunk[j]);
    }
    binary += chunkStr;
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decode a URL-safe base64 string into a Uint8Array. */
export function fromBase64Url(base64Url: string): Uint8Array {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (base64.length % 4)) % 4;
  const padded = base64 + '='.repeat(padLength);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Clear all cached per-user encryption keys from memory (call on sign-out). */
export function clearEncryptionKeyCache(): void {
  keyCache.clear();
}

/**
 * Derive and cache a non-extractable AES-256-GCM key scoped to a specific user ID.
 */
export function getUserEncryptionKey(userId: string): Promise<CryptoKey> {
  if (!userId) {
    return Promise.reject(new Error('User ID is required to derive an encryption key.'));
  }

  const cached = keyCache.get(userId);
  if (cached) {
    return cached;
  }

  const keyPromise = (async () => {
    const subtle = getCryptoSubtle();
    const secret = getAppEncryptionSecret();
    const keyMaterial = textEncoder.encode(`${userId}:${secret}`);
    const salt = textEncoder.encode(`campus-nexus:field-enc:v1:${userId}`);

    const baseKey = await subtle.importKey(
      'raw',
      keyMaterial,
      'PBKDF2',
      false,
      ['deriveKey']
    );

    return subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  })().catch((err) => {
    keyCache.delete(userId);
    throw err;
  });

  keyCache.set(userId, keyPromise);
  return keyPromise;
}

/** Check whether a stored value carries the Campus Nexus AES-GCM ciphertext prefix. */
export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(ENC_PREFIX);
}

/**
 * Encrypt a plaintext string using AES-256-GCM with a random 96-bit IV and AAD binding.
 */
export async function encryptField(
  plaintext: string | null | undefined,
  userId: string,
  context: string
): Promise<string> {
  if (!plaintext) {
    return '';
  }
  if (isEncrypted(plaintext)) {
    return plaintext;
  }

  const subtle = getCryptoSubtle();
  const key = await getUserEncryptionKey(userId);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const additionalData = textEncoder.encode(`${userId}:${context}`);
  const encoded = textEncoder.encode(plaintext);

  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
    },
    key,
    encoded
  );

  return `${ENC_PREFIX}${toBase64Url(iv)}.${toBase64Url(new Uint8Array(cipherBuffer))}`;
}

/**
 * Decrypt an AES-256-GCM field value, passing legacy plaintext through transparently.
 */
export async function decryptField(
  value: string | null | undefined,
  userId: string,
  context: string
): Promise<string> {
  if (!value) {
    return '';
  }
  if (!isEncrypted(value)) {
    return value;
  }

  try {
    const payload = value.slice(ENC_PREFIX.length);
    const dotIndex = payload.indexOf('.');
    if (dotIndex <= 0 || dotIndex === payload.length - 1) {
      throw new Error('Malformed encrypted payload');
    }

    const iv = fromBase64Url(payload.slice(0, dotIndex));
    const cipherBytes = fromBase64Url(payload.slice(dotIndex + 1));

    if (iv.length !== IV_LENGTH) {
      throw new Error('Invalid IV length');
    }

    const subtle = getCryptoSubtle();
    const key = await getUserEncryptionKey(userId);
    const additionalData = textEncoder.encode(`${userId}:${context}`);

    const plainBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv as BufferSource,
        additionalData,
      },
      key,
      cipherBytes as BufferSource
    );

    return textDecoder.decode(plainBuffer);
  } catch {
    console.warn(`[crypto] Unable to decrypt field for context "${context}".`);
    return DECRYPT_FALLBACK;
  }
}

/** Encrypt an optional string, preserving null/empty values as null. */
export async function encryptNullableField(
  value: string | null | undefined,
  userId: string,
  context: string
): Promise<string | null> {
  if (!value || !value.trim()) {
    return null;
  }
  return encryptField(value, userId, context);
}

/** Decrypt an optional string, returning null when empty/null. */
export async function decryptNullableField(
  value: string | null | undefined,
  userId: string,
  context: string
): Promise<string | null> {
  if (!value) {
    return null;
  }
  return decryptField(value, userId, context);
}
