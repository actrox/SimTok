"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useModalLayer } from "@/lib/useModalLayer";

export interface ConfirmDialogProps {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  testId?: string;
  children?: ReactNode;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "确定",
  cancelLabel = "取消",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
  testId = "confirm-dialog",
  children,
}: ConfirmDialogProps) {
  useModalLayer(`confirm:${testId}`, busy ? undefined : onCancel);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const target = danger ? cancelRef.current : confirmRef.current;
    target?.focus();
  }, [danger]);

  return (
    <div className="confirm-backdrop">
      <div
        className="confirm-card"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
      >
        <h2>{title}</h2>
        {message && <div className="confirm-message">{message}</div>}
        {children}
        <div className="confirm-actions">
          <button
            ref={cancelRef}
            type="button"
            className="btn-secondary"
            onClick={onCancel}
            disabled={busy}
            data-testid="confirm-cancel"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={danger ? "btn-danger" : "btn-primary"}
            onClick={() => void onConfirm()}
            disabled={busy}
            data-testid="confirm-ok"
          >
            {busy ? "处理中…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
