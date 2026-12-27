"use client";

import type { ToastState } from "@/lib/useToast";

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastState | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  return (
    <div
      className={`toast toast-${toast.kind}`}
      role="status"
      aria-live="polite"
      data-testid="toast"
      key={toast.id}
    >
      <span>{toast.message}</span>
      <button type="button" onClick={onDismiss} aria-label="关闭提示">
        ×
      </button>
    </div>
  );
}
