"use client";

import { Check, Sparkles } from "lucide-react";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PricingPlan {
  name: string;
  priceLabel: string;
  tagline: string;
  features: readonly string[];
  highlighted?: boolean;
  badge?: string;
}

export interface PlanCardProps {
  plan: PricingPlan;
  className?: string;
}

/** Plan card; every selection opens the locked static payment error (`D-007`). */
export function PlanCard({ plan, className }: PlanCardProps) {
  const { openPaymentError } = usePaymentError();

  return (
    <article
      className={cn(
        "relative flex h-full flex-col rounded-xl border bg-card p-5 shadow-sm",
        plan.highlighted ? "border-primary/50 ring-1 ring-primary/20" : "border-border",
        className,
      )}
    >
      {plan.badge ? (
        <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-primary-soft-foreground">
          <Sparkles className="size-3" aria-hidden="true" />
          {plan.badge}
        </span>
      ) : null}

      <h2 className="font-display text-lg font-bold text-foreground">{plan.name}</h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{plan.tagline}</p>

      <p className="mt-4 font-display text-2xl font-bold tabular-nums text-foreground">
        {plan.priceLabel}
      </p>

      <ul className="mt-4 space-y-2.5 border-t border-border pt-4">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-[13px] leading-5 text-muted-foreground">
            <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
            {feature}
          </li>
        ))}
      </ul>

      <Button
        onClick={() => openPaymentError()}
        variant={plan.highlighted ? "primary" : "outline"}
        className="mt-5 w-full"
      >
        {plan.name === "Free" ? "Choose free plan" : "Choose plan"}
      </Button>
    </article>
  );
}
