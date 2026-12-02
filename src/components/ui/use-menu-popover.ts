"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

/**
 * Shared dropdown behaviour for header menus: toggle state, outside-click close,
 * Escape close with focus returned to the trigger.
 */
export function useMenuPopover() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const closeAndRestoreFocus = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return { open, setOpen, close, closeAndRestoreFocus, triggerRef, panelRef };
}

/** Roving arrow-key navigation inside a `role="menu"` panel. */
export function handleMenuKeyDown(event: KeyboardEvent<HTMLElement>): void {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]'),
  );
  if (items.length === 0) return;

  event.preventDefault();

  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const currentIndex = active ? items.indexOf(active) : -1;

  let nextIndex = 0;
  if (event.key === "ArrowDown") nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
  else if (event.key === "ArrowUp") nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
  else if (event.key === "End") nextIndex = items.length - 1;

  items[nextIndex]?.focus();
}

export function focusFirstMenuItem(panel: HTMLElement | null): void {
  panel?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
}
