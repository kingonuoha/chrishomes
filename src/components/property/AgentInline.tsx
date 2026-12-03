import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function initialsOf(name: string): string {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean);
  if (words.length === 0) return "CH";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export interface AgentInlineProps {
  name?: string;
  verified?: boolean;
  className?: string;
  compact?: boolean;
}

/** Read-only listing agent label (`D-006`): monogram, name, verification only. */
export function AgentInline({ name, verified = false, className, compact = false }: AgentInlineProps) {
  if (!name) return null;

  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground font-semibold",
          compact ? "size-7 text-[11px]" : "size-9 text-[13px]",
        )}
        aria-hidden="true"
      >
        {initialsOf(name)}
      </span>
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-foreground">
          <span className="truncate">{name}</span>
          {verified ? (
            <BadgeCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
          ) : null}
        </p>
        <p className="text-[11px] font-bold text-muted-foreground">
          {verified ? "Verified Agent" : "Listing agent"}
        </p>
      </div>
    </div>
  );
}
