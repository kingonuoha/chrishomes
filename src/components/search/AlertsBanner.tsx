"use client";

import { Bell, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import { usePaymentError } from "@/components/payment/payment-error-provider";

export interface AlertsBannerProps {
  contextLabel: string;
  className?: string;
}

/**
 * Search alerts preview. There is no alerts backend in Phase 1, so submitting
 * shows the static unbacked-action notice and never POSTs anywhere.
 */
export function AlertsBanner({ contextLabel, className }: AlertsBannerProps) {
  const [frequency, setFrequency] = useState<"daily" | "weekly">("weekly");
  const { openPaymentError } = usePaymentError();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    openPaymentError({
      title: "Property alerts unavailable",
      description: "An error occurred. Please try again later.",
    });
  };

  return (
    <section
      aria-label="Get alerts for this search"
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border bg-card p-4 md:flex-row md:items-center md:gap-4 md:px-[18px]",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 md:items-center">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground md:size-10">
          <Bell className="size-4" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-bold text-foreground md:text-[15px]">
            Get alerts for this search
          </p>
          <p className="text-xs leading-[1.45] text-muted-foreground md:text-[13px]">
            We&apos;ll email you when a new listing matches {contextLabel}.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2 md:flex-row md:items-center md:gap-2.5">
        <div className="flex items-center gap-1.5" role="group" aria-label="Alert frequency">
          {(["daily", "weekly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={frequency === option}
              onClick={() => setFrequency(option)}
              className={cn(
                "h-9 rounded-full px-4 text-[13px] font-semibold capitalize transition-colors",
                frequency === option
                  ? "bg-primary-soft text-primary-soft-foreground"
                  : "bg-muted text-foreground hover:bg-muted/70",
              )}
            >
              {option}
            </button>
          ))}
        </div>

        <label className="flex h-11 items-center gap-2.5 rounded-md border border-border bg-card px-3 md:h-10 md:w-[260px]">
          <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Your email address</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder="Your email address"
            className="w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </label>

        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover md:h-10"
        >
          Get alerts
        </button>
      </form>
    </section>
  );
}
