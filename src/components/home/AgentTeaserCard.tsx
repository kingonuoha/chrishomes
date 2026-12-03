import Link from "next/link";
import { BadgeCheck, MapPin } from "lucide-react";
import type { AgentSummary } from "@/types/property";
import { mediaProxyPath } from "@/lib/npc/media";
import { RemoteImage } from "@/components/ui/remote-image";
import { Badge } from "@/components/ui/badge";

export interface AgentTeaserCardProps {
  agent: AgentSummary;
}

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "CH";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function AgentTeaserCard({ agent }: AgentTeaserCardProps) {
  const href = agent.role === "developer" ? `/developers/${agent.slug}` : `/agents/${agent.slug}`;
  const logoSrc = mediaProxyPath(agent.logoUrl);

  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-lg border border-border bg-card p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted p-1.5">
        <RemoteImage
          src={logoSrc}
          alt=""
          className="h-full w-full rounded-sm object-contain"
          fallback={
            <span className="grid h-full w-full place-items-center rounded-sm bg-primary text-sm font-bold tracking-[-0.02em] text-primary-foreground">
              {initials(agent.name)}
            </span>
          }
        />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-semibold text-foreground">{agent.name}</span>
          {agent.verified ? (
            <BadgeCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
          ) : null}
        </span>

        <span className="mt-1.5 block">
          <Badge variant="primary">
            <BadgeCheck className="size-3" aria-hidden="true" />
            {agent.role === "developer" ? "Verified Developer" : "Verified Agent"}
          </Badge>
        </span>

        {agent.location ? (
          <span className="mt-1 flex items-center gap-1 text-[13px] uppercase tracking-wide text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{agent.location}</span>
          </span>
        ) : null}

        {agent.listingCountText ? (
          <span className="mt-1 block text-xs text-muted-foreground">{agent.listingCountText}</span>
        ) : null}
      </span>
    </Link>
  );
}
