"use client";

import { ArrowUpDown, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ListingSearchParams } from "@/types/property";
import type { PropertyTypeOption } from "./property-types";
import { cn } from "@/lib/utils";
import { useModal } from "@/components/ui/use-modal";
import { SearchFilters } from "./SearchFilters";
import { searchHref, SORT_OPTIONS } from "./search-params";

export interface MobileSearchControlsProps {
  base: ListingSearchParams;
  typeOptions: readonly PropertyTypeOption[];
}

type Sheet = "filters" | "sort" | null;

export function MobileSearchControls({ base, typeOptions }: MobileSearchControlsProps) {
  const router = useRouter();
  const [sheet, setSheet] = useState<Sheet>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const activeSort = base.sort ?? "newest";

  useModal(sheet !== null, () => setSheet(null), panelRef);

  const chooseSort = (value: (typeof SORT_OPTIONS)[number]["value"]) => {
    router.push(searchHref(base, { sort: value === "newest" ? null : value, page: null }));
    setSheet(null);
  };

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur supports-[backdrop-filter]:bg-card/85 lg:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSheet("filters")}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-semibold text-foreground"
          >
            <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
            Filters
          </button>
          <button
            type="button"
            onClick={() => setSheet("sort")}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-semibold text-foreground"
          >
            <ArrowUpDown className="size-4 text-muted-foreground" aria-hidden="true" />
            Sort
          </button>
        </div>
      </div>

      {sheet
        ? createPortal(
            <div className="fixed inset-0 z-[95] lg:hidden">
              <div
                className="absolute inset-0 bg-forest/70 backdrop-blur-sm"
                onClick={() => setSheet(null)}
                aria-hidden="true"
              />
              <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-label={sheet === "filters" ? "Filter properties" : "Sort properties"}
                tabIndex={-1}
                className={cn(
                  "absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-foreground shadow-popover focus-visible:outline-none",
                )}
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="font-display text-base font-bold text-foreground">
                    {sheet === "filters" ? "Filters" : "Sort listings"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSheet(null)}
                    aria-label="Close"
                    className="grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>

                {sheet === "filters" ? (
                  <SearchFilters
                    base={base}
                    typeOptions={typeOptions}
                    variant="inline"
                    onNavigate={() => setSheet(null)}
                  />
                ) : (
                  <div className="space-y-1.5">
                    {SORT_OPTIONS.map((option) => {
                      const active = activeSort === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => chooseSort(option.value)}
                          aria-pressed={active}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors",
                            active
                              ? "border-primary bg-primary-soft text-primary-soft-foreground"
                              : "border-border bg-card text-foreground",
                          )}
                        >
                          {option.label}
                          {active ? <span aria-hidden="true">✓</span> : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
