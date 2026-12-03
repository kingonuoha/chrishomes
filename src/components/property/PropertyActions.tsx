"use client";

import { Flag, MessageSquare, PhoneCall, Share2, Sparkles } from "lucide-react";
import type { PropertySummary } from "@/types/property";
import { cn } from "@/lib/utils";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import {
  PAYMENT_ERROR_MESSAGE,
  PAYMENT_ERROR_TITLE,
} from "@/components/payment/payment-error-copy";
import { CallAgentButton } from "./CallAgentButton";
import { SaveButton } from "./SaveButton";
import { useShareProperty } from "./use-share";

export interface PropertyActionsProps {
  property: PropertySummary;
  className?: string;
}

const OUTLINE_BUTTON =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted";

const ICON_ONLY_BUTTON =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:border-primary/40 hover:bg-muted";

export function PropertyActions({ property, className }: PropertyActionsProps) {
  const share = useShareProperty();
  const { openPaymentError } = usePaymentError();

  const openActionUnavailable = () =>
    openPaymentError({
      title: "Action Unavailable",
      description: "An error occurred. Please try again later.",
    });

  return (
    <div className={cn("flex flex-col gap-2.5 border-t border-border pt-4", className)}>
      <div className="flex flex-wrap items-center gap-2.5">
        <CallAgentButton variant="primary" label="Call agent" />
        <button type="button" onClick={openActionUnavailable} className={OUTLINE_BUTTON}>
          <MessageSquare className="size-4 text-muted-foreground" aria-hidden="true" />
          Contact Agent
        </button>
        <button type="button" onClick={openActionUnavailable} className={OUTLINE_BUTTON}>
          <PhoneCall className="size-4 text-muted-foreground" aria-hidden="true" />
          Request Callback
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <SaveButton property={property} variant="inline" className="rounded-full" />
        <button type="button" onClick={() => void share()} className={OUTLINE_BUTTON}>
          <Share2 className="size-4 text-muted-foreground" aria-hidden="true" />
          Share
        </button>
        <button
          type="button"
          onClick={() =>
            openPaymentError({
              title: "Report unavailable",
              description: "An error occurred. Please try again later.",
            })
          }
          className={OUTLINE_BUTTON}
        >
          <Flag className="size-4 text-muted-foreground" aria-hidden="true" />
          Report
        </button>
        <button
          type="button"
          onClick={() =>
            openPaymentError({
              title: PAYMENT_ERROR_TITLE,
              description: PAYMENT_ERROR_MESSAGE,
            })
          }
          className={cn(
            OUTLINE_BUTTON,
            "border-featured/45 text-foreground hover:border-featured/70 hover:bg-featured/10",
          )}
        >
          <Sparkles className="size-4 text-featured" aria-hidden="true" />
          Boost This Listing
        </button>
      </div>
    </div>
  );
}

export function MobilePropertyActions({ property }: { property: PropertySummary }) {
  const share = useShareProperty();
  const { openPaymentError } = usePaymentError();

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur supports-[backdrop-filter]:bg-card/85 lg:hidden">
      <div className="flex items-center gap-2">
        <CallAgentButton variant="primary" label="Call agent" className="min-w-0 flex-1" />
        <button
          type="button"
          onClick={() =>
            openPaymentError({
              title: "Action Unavailable",
              description: "An error occurred. Please try again later.",
            })
          }
          aria-label="Contact agent"
          title="Contact agent"
          className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <MessageSquare className="size-4 text-muted-foreground" aria-hidden="true" />
          <span className="hidden min-[380px]:inline">Contact</span>
        </button>
        <SaveButton property={property} variant="inline" iconOnly />
        <button
          type="button"
          onClick={() => void share()}
          aria-label="Share property"
          title="Share property"
          className={ICON_ONLY_BUTTON}
        >
          <Share2 className="size-4 text-muted-foreground" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
