import { BadgeCheck, Building2, CalendarDays, MapPin, MapPinned } from "lucide-react";
import type { AgentDetail } from "@/types/property";
import { mediaProxyPath } from "@/lib/npc/media";
import { Badge } from "@/components/ui/badge";
import { RemoteImage } from "@/components/ui/remote-image";
import { initialsOf } from "@/components/property/AgentInline";
import { directoryCopy, type DirectoryKind } from "./directory-copy";
import { readAgentExtras } from "./directory";

export interface AgentProfileHeaderProps {
  agent: AgentDetail;
  kind: DirectoryKind;
  className?: string;
}

/**
 * Read-only company header (`D-006`): identity, verification, office address,
 * tenure metadata and active areas. Contact details are never rendered here.
 */
export function AgentProfileHeader({ agent, kind, className }: AgentProfileHeaderProps) {
  const copy = directoryCopy(kind);
  const extras = readAgentExtras(agent);

  return (
    <section
      aria-labelledby="agent-profile-name"
      className={className}
    >
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:gap-5 lg:p-6">
        <span className="grid size-24 shrink-0 place-items-center self-start overflow-hidden rounded-xl border border-border bg-card p-3 sm:size-28">
          <RemoteImage
            src={mediaProxyPath(agent.logoUrl)}
            alt=""
            className="max-h-full max-w-full object-contain"
            fallback={
              <span className="grid size-full place-items-center rounded-lg bg-primary-soft text-2xl font-bold tracking-[-0.02em] text-primary-soft-foreground">
                {initialsOf(agent.name)}
              </span>
            }
          />
        </span>

        <div className="min-w-0 flex-1">
          {agent.verified ? (
            <Badge variant="primary">
              <BadgeCheck className="size-3" aria-hidden="true" />
              {copy.verifiedLabel}
            </Badge>
          ) : null}

          <h1
            id="agent-profile-name"
            className="mt-2 font-display text-[1.625rem] font-bold leading-[1.15] tracking-[-0.02em] text-foreground sm:text-[2rem]"
          >
            {agent.name}
          </h1>

          {agent.location ? (
            <p className="mt-2 flex items-start gap-2 text-sm leading-[1.55] text-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{agent.location}</span>
            </p>
          ) : null}

          {extras.memberSince || extras.yearsOn || extras.coverage || agent.listingCountText ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] font-medium text-muted-foreground">
              {extras.memberSince ? (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                  Member since {extras.memberSince}
                </span>
              ) : extras.yearsOn ? (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                  {extras.yearsOn}
                </span>
              ) : null}
              {extras.coverage ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPinned className="size-4 shrink-0" aria-hidden="true" />
                  {extras.coverage}
                </span>
              ) : null}
              {agent.listingCountText ? (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="size-4 shrink-0" aria-hidden="true" />
                  {agent.listingCountText}
                </span>
              ) : null}
            </div>
          ) : null}

          {extras.activeIn.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Active in:</span>
              {extras.activeIn.map((area) => (
                <span
                  key={area}
                  className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs text-foreground"
                >
                  {area}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
