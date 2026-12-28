"use client";

import { Capacitor, registerPlugin } from "@capacitor/core";

interface SecureTokenPlugin {
  get(): Promise<{ value?: string | null }>;
  set(options: { value: string }): Promise<void>;
  remove(): Promise<void>;
}

const SecureToken = registerPlugin<SecureTokenPlugin>("SecureToken");

// The settings input calls setApiKey on every keystroke. Serialize native writes
// so an older value can never land after a newer one.
let pendingWrite: Promise<void> = Promise.resolve();
function enqueue(task: () => Promise<void>): Promise<void> {
  pendingWrite = pendingWrite.then(task, task).catch(() => undefined);
  return pendingWrite;
}

/**
 * In the Android APK the API key is encrypted with an AES-GCM key held in
 * Android Keystore (SecureTokenPlugin.java). The static web build has no native
 * bridge and uses sessionStorage / localStorage instead.
 */
export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("SecureToken");
}

export async function readSecureApiKey(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const result = await SecureToken.get();
    return result.value ?? null;
  } catch {
    return null;
  }
}

export function writeSecureApiKey(apiKey: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  return enqueue(async () => {
    try {
      if (!apiKey) await SecureToken.remove();
      else await SecureToken.set({ value: apiKey });
    } catch {
      // The caller keeps the key in sessionStorage as a graceful fallback.
    }
  });
}

export function removeSecureApiKey(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  return enqueue(async () => {
    try {
      await SecureToken.remove();
    } catch {
      // ignore
    }
  });
}
