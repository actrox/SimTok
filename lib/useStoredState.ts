"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Small JSON-backed localStorage state. Initial render uses the provided value
 * (so SSR is deterministic), then hydrates from localStorage.
 */
export function useStoredState<T>(
  key: string,
  initial: T,
): [T, React.Dispatch<React.SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        const parsed = JSON.parse(raw) as T;
        if (
          parsed !== null &&
          typeof parsed === "object" &&
          !Array.isArray(parsed) &&
          typeof value === "object" &&
          value !== null &&
          !Array.isArray(value)
        ) {
          setValue({ ...(value as object), ...(parsed as object) } as T);
        } else {
          setValue(parsed);
        }
      }
    } catch {
      // Corrupt or unavailable storage: keep the provided initial value.
    }
    setLoaded(true);
    // Only hydrate on key change; `value` is intentionally not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback<React.Dispatch<React.SetStateAction<T>>>(
    (action) => {
      setValue((current) => {
        const next =
          typeof action === "function"
            ? (action as (prev: T) => T)(current)
            : action;
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // Storage full or disabled: in-memory state still works for this session.
        }
        return next;
      });
    },
    [key],
  );

  return [value, update, loaded];
}

export function removeStoredKeys(keys: string[]): void {
  try {
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
