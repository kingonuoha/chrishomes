import { CircleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAYMENT_ERROR_MESSAGE, PAYMENT_ERROR_TITLE } from "./payment-error-copy";

export interface PaymentErrorBannerProps {
  title?: string;
  description?: string;
  onDismiss?: () => void;
  /** Accessible name for the dismiss control; should describe the notice it closes. */
  dismissLabel?: string;
  className?: string;
}

export function PaymentErrorBanner({
  title = PAYMENT_ERROR_TITLE,
  description = PAYMENT_ERROR_MESSAGE,
  onDismiss,
  dismissLabel = "Dismiss notice",
  className,
}: PaymentErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4",
        className,
      )}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
        <CircleAlert className="size-5" aria-hidden="true" />
      </span>
      <div className="flex-1 space-y-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-4" aria-hidden="true" />
          <span className="sr-only">{dismissLabel}</span>
        </button>
      ) : null}
    </div>
  );
}
