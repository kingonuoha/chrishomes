"use client";

import { TriangleAlert, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { useModal } from "@/components/ui/use-modal";
import { cn } from "@/lib/utils";
import { PAYMENT_ERROR_MESSAGE, PAYMENT_ERROR_TITLE } from "./payment-error-copy";

export interface PaymentErrorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  className?: string;
}

export function PaymentErrorDialog({
  open,
  onOpenChange,
  title = PAYMENT_ERROR_TITLE,
  description = PAYMENT_ERROR_MESSAGE,
  className,
}: PaymentErrorDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  /*
   * Capture the trigger before useModal focuses the panel, so Escape, backdrop,
   * and Close-button dismissal all return focus to the element that opened it.
   */
  useEffect(() => {
    if (!open) return;

    const active = document.activeElement;
    returnFocusRef.current =
      active instanceof HTMLElement &&
      active !== document.body &&
      active !== document.documentElement &&
      active.tagName !== "SCRIPT"
        ? active
        : null;
  }, [open]);

  useModal(open, () => onOpenChange(false), panelRef, returnFocusRef);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] overflow-y-auto">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          tabIndex={-1}
          className={cn(
            "relative w-full max-w-md rounded-2xl border border-border bg-card p-6 text-foreground shadow-popover focus-visible:outline-none",
            className,
          )}
        >
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute right-4 top-4 grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">Close dialog</span>
          </button>

          <span className="grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
            <TriangleAlert className="size-6" aria-hidden="true" />
          </span>

          <h2 id={titleId} className="mt-4 font-display text-xl font-bold text-foreground">
            {title}
          </h2>
          <p id={descriptionId} className="mt-2 text-sm leading-6 text-muted-foreground">
            {description}
          </p>

          <div className="mt-6 flex justify-end">
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
