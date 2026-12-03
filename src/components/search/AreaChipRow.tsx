"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import type { AreaChip } from "./areas";

export interface AreaChipRowProps {
  chips: AreaChip[];
  initialCount?: number;
}

const CHIP =
  "inline-flex h-8 max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-3.5 text-[13px] font-medium leading-none text-foreground transition-colors hover:bg-muted";

export function AreaChipRow({ chips, initialCount = 8 }: AreaChipRowProps) {
  const listId = useId();
  const [expanded, setExpanded] = useState(false);

  if (chips.length === 0) return null;

  const visible = expanded ? chips : chips.slice(0, initialCount);

  return (
    <div id={listId} className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
      {visible.map((chip) => (
        <Link key={chip.href} href={chip.href} className={CHIP}>
          {chip.label}
        </Link>
      ))}
      {chips.length > initialCount ? (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          aria-controls={listId}
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[13px] font-semibold text-primary-soft-foreground hover:underline",
          )}
        >
          {expanded ? "Show fewer" : `Show all ${chips.length}`}
          <ChevronDown
            className={cn("size-3.5 transition-transform", expanded && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      ) : null}
    </div>
  );
}
