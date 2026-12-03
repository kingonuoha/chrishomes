"use client";

import { MessageSquare, PhoneCall, Send } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import { directoryCopy, type DirectoryKind } from "./directory-copy";

export interface AgentContactActionsProps {
  kind: DirectoryKind;
  companyName: string;
  className?: string;
}

/**
 * Inquiry actions are read-only metadata (`D-006`): every trigger opens the
 * static unavailable dialog and nothing is sent upstream.
 */
export function AgentContactActions({ kind, companyName, className }: AgentContactActionsProps) {
  const copy = directoryCopy(kind);
  const headingId = useId();
  const { openPaymentError } = usePaymentError();

  const openUnavailable = () =>
    openPaymentError({
      title: "Action Unavailable",
      description: "An error occurred. Please try again later.",
    });

  return (
    <section
      aria-labelledby={headingId}
      className={cn("overflow-hidden rounded-xl border border-border bg-card shadow-sm", className)}
    >
      <div className="border-b border-border bg-muted/60 px-4 py-3.5">
        <h2 id={headingId} className="text-sm font-bold tracking-wide text-foreground">
          {copy.contactHeading}
        </h2>
      </div>

      <div className="flex flex-col gap-2.5 p-4">
        <p className="text-[13px] leading-[1.55] text-muted-foreground">
          Tell {companyName} what you are looking for and the team can respond with matching
          listings.
        </p>

        <Button onClick={openUnavailable} className="mt-1 w-full">
          <Send className="size-4" aria-hidden="true" />
          {copy.contactPrimary}
        </Button>
        <button
          type="button"
          onClick={openUnavailable}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PhoneCall className="size-4 text-muted-foreground" aria-hidden="true" />
          {copy.contactSecondary}
        </button>
        <button
          type="button"
          onClick={openUnavailable}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <MessageSquare className="size-4 text-muted-foreground" aria-hidden="true" />
          {copy.contactTertiary}
        </button>
      </div>
    </section>
  );
}
