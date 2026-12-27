"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { assetPath } from "@/lib/paths";

/**
 * Register the generated service worker for the static web/PWA build. The
 * Capacitor APK already serves its assets locally, so it skips registration.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (Capacitor.isNativePlatform()) return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      void navigator.serviceWorker
        .register(assetPath("/sw.js"), { scope: assetPath("/") })
        .catch(() => {
          // Blocked contexts, private mode and restricted browsers are fine:
          // the app still works without offline shell caching.
        });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
