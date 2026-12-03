"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  MapPin,
  MessageSquare,
  PhoneCall,
} from "lucide-react";
import type { PropertyDetail } from "@/types/property";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import { initialsOf } from "./AgentInline";

export interface AgentCardReadOnlyProps {
  agent: PropertyDetail["agent"];
  className?: string;
}

const ACTION_BUTTON =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted";

/**
 * Read-only upstream agent metadata (`D-006`). No phone number, no WhatsApp,
 * no message form — only the agency identity, static action notices and a
 * profile link.
 */
export function AgentCardReadOnly({ agent, className }: AgentCardReadOnlyProps) {
  const { openPaymentError } = usePaymentError();

  if (!agent) return null;

  const memberSince = (agent as typeof agent & { memberSince?: string }).memberSince;

  const openActionUnavailable = () =>
    openPaymentError({
      title: "Action Unavailable",
      description: "An error occurred. Please try again later.",
    });

  return (
    <section
      aria-labelledby="marketed-by-heading"
      className={cn("overflow-hidden rounded-xl border border-border bg-card shadow-sm", className)}
    >
      <div className="border-b border-border bg-muted/60 px-4 py-3.5 sm:px-5">
        <h2 id="marketed-by-heading" className="text-sm font-bold tracking-wide text-foreground">
          Marketed by
        </h2>
      </div>

      <div className="flex flex-col gap-3.5 p-4 sm:p-5">
        <span
          className="grid size-16 place-items-center rounded-lg border border-border bg-muted text-lg font-bold text-primary-soft-foreground"
          aria-hidden="true"
        >
          {initialsOf(agent.name)}
        </span>

        {agent.slug ? (
          <Link
            href={`/agents/${agent.slug}`}
            className="text-base font-bold leading-tight text-foreground hover:text-primary"
          >
            {agent.name}
          </Link>
        ) : (
          <p className="text-base font-bold leading-tight text-foreground">{agent.name}</p>
        )}

        {agent.verified ? (
          <div>
            <Badge variant="primary">
              <BadgeCheck className="size-3" aria-hidden="true" />
              Verified Agent
            </Badge>
          </div>
        ) : null}

        {agent.officeLocation ? (
          <p className="flex items-start gap-2.5 text-[13px] leading-[1.55] text-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>{agent.officeLocation}</span>
          </p>
        ) : null}

        {memberSince ? (
          <p className="flex items-center gap-2.5 text-[13px] font-medium text-foreground">
            <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>Member since {memberSince}</span>
          </p>
        ) : null}

        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <button type="button" onClick={openActionUnavailable} className={ACTION_BUTTON}>
            <MessageSquare className="size-4 text-muted-foreground" aria-hidden="true" />
            Contact Agent
          </button>
          <button type="button" onClick={openActionUnavailable} className={ACTION_BUTTON}>
            <PhoneCall className="size-4 text-muted-foreground" aria-hidden="true" />
            Request Callback
          </button>
        </div>

        {agent.slug ? (
          <Link
            href={`/agents/${agent.slug}`}
            className="flex items-center gap-2.5 border-t border-border pt-2.5 text-[13px] font-semibold text-primary-soft-foreground"
          >
            <ArrowUpRight className="size-4 text-primary" aria-hidden="true" />
            View all properties from this agent
          </Link>
        ) : null}
      </div>
    </section>
  );
}
