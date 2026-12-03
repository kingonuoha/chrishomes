"use client";

import { Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import { STATIC_ACTION_ERROR } from "./action-copy";

export interface CallAgentButtonProps {
  variant?: "pill" | "primary" | "outline";
  className?: string;
  fullWidth?: boolean;
  label?: string;
}

/**
 * Upstream phone numbers never leave the server (`D-006`), so every call action
 * shows the static unbacked-action notice instead of a `tel:` link.
 */
export function CallAgentButton({
  variant = "pill",
  className,
  fullWidth,
  label = "Call",
}: CallAgentButtonProps) {
  const { openPaymentError } = usePaymentError();

  return (
    <button
      type="button"
      onClick={() => openPaymentError(STATIC_ACTION_ERROR)}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors",
        variant === "primary" && "h-11 bg-primary px-6 text-primary-foreground hover:bg-primary-hover",
        variant === "outline" && "h-10 border border-border bg-card px-5 text-foreground hover:bg-muted",
        variant === "pill" &&
          "h-10 bg-primary-soft px-5 text-primary-soft-foreground hover:bg-primary-soft/80",
        fullWidth && "w-full",
        className,
      )}
    >
      <Phone className="size-4" aria-hidden="true" />
      {label}
    </button>
  );
}
