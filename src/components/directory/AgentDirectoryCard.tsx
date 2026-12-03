import Link from "next/link";
import { ArrowRight, BadgeCheck, Building2, MapPin, Star } from "lucide-react";
import type { AgentSummary } from "@/types/property";
import { mediaProxyPath } from "@/lib/npc/media";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { RemoteImage } from "@/components/ui/remote-image";
import { initialsOf } from "@/components/property/AgentInline";
import { directoryCopy, profileHref, type DirectoryKind } from "./directory-copy";
import { readAgentExtras } from "./directory";

export interface AgentDirectoryCardProps {
  agent: AgentSummary;
  kind: DirectoryKind;
  featured?: boolean;
  className?: string;
}

/**
 * Horizontal directory card from the reference: logo tile, company name,
 * read-only verification, tenure, office address, service areas and a listings
 * count. Phone numbers never reach the UI (`D-006`).
 */
export function AgentDirectoryCard({ agent, kind, featured = false, className }: AgentDirectoryCardProps) {
  const copy = directoryCopy(kind);
  const extras = readAgentExtras(agent);
  const logoSrc = mediaProxyPath(agent.logoUrl);

  return (
    <article
      className={cn(
        "group relative flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:gap-5 sm:p-5",
        className,
      )}
    >
      <span className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-card p-2">
        <RemoteImage
          src={logoSrc}
          alt=""
          className="max-h-full max-w-full object-contain"
          fallback={
            <span className="grid size-full place-items-center rounded-md bg-primary-soft text-xl font-bold tracking-[-0.02em] text-primary-soft-foreground">
              {initialsOf(agent.name)}
            </span>
          }
        />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <h3 className="text-[17px] font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-lg">
              {agent.name}
            </h3>

            {agent.verified || featured ? (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {agent.verified ? (
                  <Badge variant="primary">
                    <BadgeCheck className="size-3" aria-hidden="true" />
                    {copy.verifiedLabel}
                  </Badge>
                ) : null}
                {featured ? (
                  <Badge variant="featured">
                    <Star className="size-3" aria-hidden="true" />
                    Featured
                  </Badge>
                ) : null}
              </div>
            ) : null}

            {extras.yearsOn ? (
              <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {extras.yearsOn}
              </p>
            ) : null}
          </div>

          {agent.listingCountText ? (
            <Badge variant="primary" className="shrink-0">
              <Building2 className="size-3" aria-hidden="true" />
              {agent.listingCountText}
            </Badge>
          ) : null}
        </div>

        {agent.location ? (
          <p className="mt-2.5 flex items-start gap-2 text-sm leading-[1.55] text-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>{agent.location}</span>
          </p>
        ) : null}

        {extras.activeIn.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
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

      <div className="flex items-center justify-end border-t border-border pt-3 sm:border-t-0 sm:pt-0">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary" aria-hidden="true">
          View profile
          <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </div>

      <Link
        href={profileHref(kind, agent.slug)}
        className="absolute inset-0 z-10 rounded-xl"
        aria-label={`View ${copy.entity} profile: ${agent.name}`}
      />
    </article>
  );
}
