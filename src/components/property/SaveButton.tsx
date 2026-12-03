"use client";

import { Heart } from "lucide-react";
import type { MouseEvent } from "react";
import type { PropertySummary } from "@/types/property";
import { cn } from "@/lib/utils";
import { useSaved } from "@/components/layout/SavedProvider";

export interface SaveButtonProps {
  property: PropertySummary;
  variant?: "overlay" | "inline";
  /** Square icon-only control for compact action bars. */
  iconOnly?: boolean;
  className?: string;
}

export function SaveButton({
  property,
  variant = "overlay",
  iconOnly = false,
  className,
}: SaveButtonProps) {
  const { isSaved, toggle } = useSaved();
  const saved = isSaved(property.id);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    toggle(property);
  };

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        aria-label={iconOnly ? (saved ? "Remove from saved properties" : "Save property") : undefined}
        title={iconOnly ? (saved ? "Remove from saved properties" : "Save property") : undefined}
        className={cn(
          "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted",
          iconOnly ? "w-11 shrink-0 px-0" : "px-4",
          className,
        )}
      >
        <Heart
          className={cn("size-4", saved ? "fill-current text-primary" : "text-muted-foreground")}
          aria-hidden="true"
        />
        {iconOnly ? null : saved ? "Saved" : "Save"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved properties" : "Save property"}
      className={cn(
        "grid size-9 place-items-center rounded-full bg-forest/85 text-forest-foreground transition-colors hover:bg-forest",
        className,
      )}
    >
      <Heart
        className={cn("size-4", saved ? "fill-current text-accent" : "fill-none")}
        aria-hidden="true"
      />
    </button>
  );
}
