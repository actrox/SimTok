"use client";

import type { ReactNode } from "react";
import { useModalLayer } from "@/lib/useModalLayer";
import { IconX } from "./icons";

export interface SheetProps {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  testId?: string;
}

export function Sheet({
  title,
  eyebrow,
  onClose,
  children,
  footer,
  testId,
}: SheetProps) {
  useModalLayer(`sheet:${testId ?? title}`, onClose);
  return (
    <>
      <div
        className="sheet-backdrop"
        data-testid="sheet-backdrop"
        onClick={onClose}
      />
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
      >
        <div className="sheet-handle" aria-hidden="true" />
        <header className="sheet-head">
          <div className="sheet-head-text">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h2>{title}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="关闭"
            data-testid="sheet-close"
          >
            <IconX size={20} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer && <footer className="sheet-footer">{footer}</footer>}
      </section>
    </>
  );
}
