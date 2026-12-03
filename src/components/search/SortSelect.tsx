"use client";

import { ArrowUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ListingSearchParams } from "@/types/property";
import { cn } from "@/lib/utils";
import { searchHref, SORT_OPTIONS, type SortOption } from "./search-params";

export interface SortSelectProps {
  base: ListingSearchParams;
  className?: string;
  onNavigate?: () => void;
}

export function SortSelect({ base, className, onNavigate }: SortSelectProps) {
  const router = useRouter();
  const value: SortOption = base.sort ?? "newest";

  return (
    <div
      className={cn(
        "inline-flex h-[38px] items-center gap-2 rounded-full border border-border bg-card pl-3 pr-1 text-sm",
        className,
      )}
    >
      <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <label htmlFor="search-sort" className="shrink-0 font-medium text-muted-foreground">
        Sort:
      </label>
      <select
        id="search-sort"
        value={value}
        onChange={(event) => {
          const next = event.target.value as SortOption;
          router.push(searchHref(base, { sort: next === "newest" ? null : next, page: null }));
          onNavigate?.();
        }}
        className="h-[34px] cursor-pointer rounded-full bg-card pr-6 text-sm font-semibold text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
