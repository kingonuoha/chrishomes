"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/**
 * Accessible modal behaviour: scroll lock, focus trap, Escape to close,
 * focus restoration to the previously focused element.
 *
 * Pass the panel element (with `tabIndex={-1}`) as `containerRef`.
 */
export function useModal(
  open: boolean,
  onClose: () => void,
  containerRef: RefObject<HTMLElement | null>,
  returnFocusRef?: RefObject<HTMLElement | null>,
): void {
  const onCloseRef = useRef(onClose);
  const restoreFrameRef = useRef<number | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const container = containerRef.current;
    if (!container) return;

    if (restoreFrameRef.current !== null) {
      window.cancelAnimationFrame(restoreFrameRef.current);
      restoreFrameRef.current = null;
    }

    const activeElement = document.activeElement;
    const preferred = returnFocusRef?.current ?? null;
    const previouslyFocused = isRestorable(preferred)
      ? preferred
      : isRestorable(activeElement)
        ? activeElement
        : null;

    const bodyOverflow = document.body.style.overflow;
    const bodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const getFocusable = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.tabIndex !== -1 && !element.hasAttribute("disabled"),
      );

    // Focus the panel itself first: screen readers announce the labelled dialog,
    // and pointer users do not get a stray ring on the first link.
    container.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        container.focus({ preventScroll: true });
        return;
      }

      const firstElement = focusable[0];
      const lastElement = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === firstElement || active === container)) {
        event.preventDefault();
        lastElement?.focus();
      } else if (!event.shiftKey && active === lastElement) {
        event.preventDefault();
        firstElement?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = bodyOverflow;
      document.body.style.paddingRight = bodyPaddingRight;

      if (previouslyFocused?.isConnected) {
        const target = previouslyFocused;
        const restore = () => {
          restoreFrameRef.current = null;
          if (target.isConnected) {
            target.focus({ preventScroll: true });
          }
        };

        /*
         * Restore immediately, then once more on the next frame. Some browsers
         * move focus to <body>/a script after the portal unmounts; the frame
         * pass wins back the trigger for Escape, backdrop, and Close paths.
         */
        restore();
        restoreFrameRef.current = window.requestAnimationFrame(restore);
      }
    };
  }, [open, containerRef, returnFocusRef]);
}

function isRestorable(element: Element | null): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element !== document.body &&
    element !== document.documentElement &&
    element.tagName !== "SCRIPT"
  );
}
