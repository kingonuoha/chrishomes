"use client";

import { Bell, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SubscribeButtonProps {
  label?: string;
  className?: string;
}

/** Link-row subscribe action: always the clean static payment error (`D-007`). */
export function SubscribeButton({ label = "Subscribe", className }: SubscribeButtonProps) {
  const { openPaymentError } = usePaymentError();

  return (
    <button
      type="button"
      onClick={() => openPaymentError()}
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-semibold text-forest-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-foreground/70",
        className,
      )}
    >
      <Bell className="size-4" aria-hidden="true" />
      {label}
    </button>
  );
}

export interface SubscribeFormProps {
  tone?: "light" | "dark";
  heading?: string;
  className?: string;
}

/**
 * Email capture shell. No request is made and no address is stored — submit
 * always opens the locked static error dialog.
 */
export function SubscribeForm({
  tone = "light",
  heading = "Get each release by email.",
  className,
}: SubscribeFormProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { openPaymentError } = usePaymentError();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    openPaymentError();
    setSubmitting(false);
  };

  return (
    <form onSubmit={handleSubmit} className={cn("w-full max-w-lg", className)}>
      <label
        htmlFor="market-subscribe-email"
        className={cn(
          "block text-[13px] font-semibold",
          tone === "dark" ? "text-forest-foreground" : "text-foreground",
        )}
      >
        {heading}
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="market-subscribe-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className={cn(
            "h-11 min-w-0 flex-1 rounded-lg border px-3 text-sm outline-none transition-colors focus-visible:ring-2",
            tone === "dark"
              ? "border-forest-foreground/25 bg-forest-foreground/10 text-forest-foreground placeholder:text-forest-muted focus-visible:ring-forest-foreground/60"
              : "border-border bg-card text-foreground placeholder:text-muted-foreground focus-visible:ring-ring/40",
          )}
        />
        <Button type="submit" disabled={submitting} className="shrink-0">
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Bell className="size-4" aria-hidden="true" />
          )}
          Subscribe
        </Button>
      </div>
      <p
        className={cn(
          "mt-2 text-xs leading-5",
          tone === "dark" ? "text-forest-muted" : "text-muted-foreground",
        )}
      >
        Email release alerts are not available in this build. Submitting shows a static notice and
        nothing is sent or stored.
      </p>
    </form>
  );
}
