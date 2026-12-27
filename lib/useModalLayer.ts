"use client";

import { useEffect, useRef } from "react";

/**
 * A tiny global stack so Escape closes only the topmost sheet/overlay, not the
 * dialog underneath it. Components push on mount and pop on unmount.
 */
const stack: string[] = [];

export function useModalLayer(id: string, onEscape?: () => void): void {
  const callbackRef = useRef(onEscape);
  callbackRef.current = onEscape;

  useEffect(() => {
    stack.push(id);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (stack[stack.length - 1] !== id) return;
      event.preventDefault();
      callbackRef.current?.();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      const index = stack.lastIndexOf(id);
      if (index >= 0) stack.splice(index, 1);
    };
  }, [id]);
}

export function hasOpenModalLayer(): boolean {
  return stack.length > 0;
}
