"use client";

import { useCallback, useRef, useState } from "react";

export type ToastKind = "info" | "success" | "error";

export interface ToastState {
  id: number;
  message: string;
  kind: ToastKind;
  duration: number;
}

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const idRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, kind: ToastKind = "info", duration = 3200) => {
      idRef.current += 1;
      setToast({ id: idRef.current, message, kind, duration });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setToast(null), duration);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  return { toast, showToast, dismissToast };
}
