"use client";

import { isNativePlatform, readSecureApiKey, removeSecureApiKey, writeSecureApiKey } from "./secure-token";

export const API_KEY_SESSION_KEY_V2 = "simtok.apiKey.session.v2";
export const API_KEY_LOCAL_KEY_V2 = "simtok.apiKey.local.v2";
/** Plaintext keys written by SimTok <= 0.3.0; only read to migrate, then removed. */
export const LEGACY_API_KEY_SESSION_KEY = "simtok:ai-key";
export const LEGACY_API_KEY_LOCAL_KEY = "simtok:ai-key:remembered";
export const API_KEY_SECRETS_DB = "simtok-secrets";
const SECRETS_STORE = "keys";
const CRYPTO_KEY_ID = "api-key-aes-gcm-v1";
const AES_GCM = "AES-GCM";
const IV_BYTES = 12;
const VERSION = "v1";

let cryptoKeyPromise: Promise<CryptoKey> | null = null;
let pendingPersist: Promise<void> = Promise.resolve();

function storageAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function safeGet(storage: Storage, key: string): string {
  try {
    return storage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function safeSet(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private mode / when quota is exhausted.
  }
}

function safeRemove(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // ignore
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function openSecretsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(API_KEY_SECRETS_DB, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(SECRETS_STORE)) {
        database.createObjectStore(SECRETS_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("无法打开安全存储。"));
    request.onblocked = () => reject(new Error("安全存储被其他标签页占用。"));
  });
}

async function readCryptoKeyFromDb(): Promise<CryptoKey | null> {
  const database = await openSecretsDb();
  try {
    return await new Promise<CryptoKey | null>((resolve, reject) => {
      const transaction = database.transaction(SECRETS_STORE, "readonly");
      const request = transaction.objectStore(SECRETS_STORE).get(CRYPTO_KEY_ID);
      request.onsuccess = () => {
        const value = request.result as CryptoKey | undefined;
        resolve(value ?? null);
      };
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

async function writeCryptoKeyToDb(key: CryptoKey): Promise<void> {
  const database = await openSecretsDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(SECRETS_STORE, "readwrite");
      transaction.objectStore(SECRETS_STORE).put(key, CRYPTO_KEY_ID);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

async function withKeyLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (locks?.request) {
    return locks.request("simtok-api-key-store", task);
  }
  return task();
}

async function createOrLoadCryptoKey(): Promise<CryptoKey> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      "当前环境无法加密保存 API Key（crypto.subtle 不可用）；Key 只在本次页面内存中保留。",
    );
  }
  return withKeyLock(async () => {
    const existing = await readCryptoKeyFromDb();
    if (existing) return existing;
    const generated = await subtle.generateKey(
      { name: AES_GCM, length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    await writeCryptoKeyToDb(generated);
    return generated;
  });
}

function getCryptoKey(): Promise<CryptoKey> {
  if (!cryptoKeyPromise) {
    cryptoKeyPromise = createOrLoadCryptoKey().catch((error) => {
      cryptoKeyPromise = null;
      throw error;
    });
  }
  return cryptoKeyPromise;
}

async function encryptValue(plaintext: string): Promise<string> {
  const key = await getCryptoKey();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    { name: AES_GCM, iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  return `${VERSION}.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(ciphertext))}`;
}

async function decryptValue(payload: string): Promise<string> {
  const parts = payload.split(".");
  if (parts.length !== 3 || parts[0] !== VERSION) {
    throw new Error("不支持的 API Key 密文格式。");
  }
  const iv = base64ToBytes(parts[1]);
  const ciphertext = base64ToBytes(parts[2]);
  const key = await getCryptoKey();
  const plaintext = await crypto.subtle.decrypt(
    { name: AES_GCM, iv },
    key,
    ciphertext,
  );
  return new TextDecoder().decode(plaintext);
}

async function readEncrypted(storage: Storage, storageKey: string): Promise<string> {
  const payload = safeGet(storage, storageKey);
  if (!payload) return "";
  try {
    return await decryptValue(payload);
  } catch {
    // A corrupt / undecryptable ciphertext is useless. Remove it rather than
    // leaving a permanent error, and fall back to the caller's next source.
    safeRemove(storage, storageKey);
    return "";
  }
}

async function writeEncrypted(
  storage: Storage,
  storageKey: string,
  value: string,
): Promise<void> {
  if (!value) {
    safeRemove(storage, storageKey);
    return;
  }
  const encrypted = await encryptValue(value);
  safeSet(storage, storageKey, encrypted);
}

function clearLegacyPlaintext(): void {
  if (!storageAvailable()) return;
  safeRemove(window.sessionStorage, LEGACY_API_KEY_SESSION_KEY);
  safeRemove(window.localStorage, LEGACY_API_KEY_LOCAL_KEY);
}

function enqueuePersist(task: () => Promise<void>): Promise<void> {
  pendingPersist = pendingPersist.then(task, task).catch(() => undefined);
  return pendingPersist;
}

/**
 * Load the API key from the safest available store.
 *
 * - Web: AES-GCM ciphertext in sessionStorage (default) / localStorage (opt-in),
 *   with the non-extractable encryption key in IndexedDB.
 * - Android: Android Keystore when "remember" is enabled; encrypted
 *   sessionStorage for the current WebView session.
 * - Legacy plaintext keys (<= 0.1.0) are read once, migrated and deleted.
 */
export async function loadApiKeySecure(remember: boolean): Promise<string> {
  if (!storageAvailable()) return "";
  const native = isNativePlatform();
  const session = window.sessionStorage;
  const local = window.localStorage;

  const legacySession = safeGet(session, LEGACY_API_KEY_SESSION_KEY);
  const legacyLocal = safeGet(local, LEGACY_API_KEY_LOCAL_KEY);
  let value = "";

  if (native) {
    const secure = remember ? await readSecureApiKey() : "";
    if (!remember) await removeSecureApiKey();
    value = secure || (await readEncrypted(session, API_KEY_SESSION_KEY_V2));
    if (!value && remember) value = legacySession || legacyLocal;
    if (!value && !remember) value = legacySession;
  } else {
    value = await readEncrypted(session, API_KEY_SESSION_KEY_V2);
    if (!value && remember) value = await readEncrypted(local, API_KEY_LOCAL_KEY_V2);
    if (!value) value = legacySession || (remember ? legacyLocal : "");
  }

  if (value) {
    if (native && remember) {
      await writeSecureApiKey(value);
      await writeEncrypted(session, API_KEY_SESSION_KEY_V2, value).catch(() => undefined);
      safeRemove(local, API_KEY_LOCAL_KEY_V2);
    } else {
      await writeEncrypted(session, API_KEY_SESSION_KEY_V2, value).catch(() => undefined);
      if (!native && remember) {
        await writeEncrypted(local, API_KEY_LOCAL_KEY_V2, value).catch(() => undefined);
      } else {
        safeRemove(local, API_KEY_LOCAL_KEY_V2);
      }
      if (native) await removeSecureApiKey();
    }
  } else if (!remember) {
    safeRemove(local, API_KEY_LOCAL_KEY_V2);
    if (native) await removeSecureApiKey();
  }

  clearLegacyPlaintext();
  return value;
}

/**
 * Persist the key. The session copy is encrypted; remember=true additionally
 * writes an encrypted localStorage copy on web or Android Keystore on APK.
 */
export async function persistApiKey(key: string, remember: boolean): Promise<void> {
  if (!storageAvailable()) return;
  await enqueuePersist(async () => {
    const native = isNativePlatform();
    const session = window.sessionStorage;
    const local = window.localStorage;
    clearLegacyPlaintext();

    if (!key) {
      safeRemove(session, API_KEY_SESSION_KEY_V2);
      safeRemove(local, API_KEY_LOCAL_KEY_V2);
      if (native) await removeSecureApiKey();
      return;
    }

    await writeEncrypted(session, API_KEY_SESSION_KEY_V2, key).catch(() => undefined);
    if (native) {
      if (remember) await writeSecureApiKey(key);
      else await removeSecureApiKey();
      safeRemove(local, API_KEY_LOCAL_KEY_V2);
    } else if (remember) {
      await writeEncrypted(local, API_KEY_LOCAL_KEY_V2, key).catch(() => undefined);
    } else {
      safeRemove(local, API_KEY_LOCAL_KEY_V2);
    }
  });
}

export async function clearSecureApiKey(): Promise<void> {
  await persistApiKey("", false);
}

/** Test helper: clears module caches so a fresh IDB can be exercised. */
export function __resetApiKeyStoreForTests(): void {
  cryptoKeyPromise = null;
  pendingPersist = Promise.resolve();
}
