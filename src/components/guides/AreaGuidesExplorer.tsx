"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search, SearchX } from "lucide-react";
import type { AreaGuideSummary } from "@/types/property";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { GuideCard } from "./GuideCard";

export interface AreaGuidesExplorerProps {
  guides: AreaGuideSummary[];
}

function normalise(value: string): string {
  return value.trim().toLowerCase();
}

/** Client-side filter over the loaded guide list — no network request is made. */
export function AreaGuidesExplorer({ guides }: AreaGuidesExplorerProps) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("all");
  const deferredQuery = useDeferredValue(query);

  const states = useMemo(
    () => [...new Set(guides.map((guide) => guide.state).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [guides],
  );

  const filtered = useMemo(() => {
    const needle = normalise(deferredQuery);

    return guides.filter((guide) => {
      if (state !== "all" && guide.state !== state) return false;
      if (!needle) return true;

      return [guide.name, guide.state, guide.excerpt]
        .map(normalise)
        .some((value) => value.includes(needle));
    });
  }, [deferredQuery, guides, state]);

  const hasFilters = query.trim().length > 0 || state !== "all";

  return (
    <div>
      <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor="area-guide-search" className="sr-only">
            Search area guides by area, city, or state
          </label>
          <input
            id="area-guide-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by area, city or state — e.g. Lekki, Maitama, Enugu"
            className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>

        <div className="sm:w-52">
          <label htmlFor="area-guide-state" className="sr-only">
            Filter area guides by state
          </label>
          <select
            id="area-guide-state"
            value={state}
            onChange={(event) => setState(event.target.value)}
            className="h-11 w-full cursor-pointer rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <option value="all">All states</option>
            {states.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        {hasFilters ? (
          <Button
            variant="outline"
            onClick={() => {
              setQuery("");
              setState("all");
            }}
            className="shrink-0"
          >
            Clear
          </Button>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing <span className="font-semibold tabular-nums text-foreground">{filtered.length}</span> of{" "}
          <span className="tabular-nums">{guides.length}</span> area guides
        </p>
      </div>

      {filtered.length > 0 ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((guide, index) => (
            <GuideCard key={`${guide.slug}-${guide.name}`} guide={guide} priority={index < 3} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={SearchX}
          title="No area guides match that search"
          description="Try a different area, city, or state — or clear the filters to browse every guide."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setState("all");
              }}
            >
              Clear filters
            </Button>
          }
          className="mt-4"
        />
      )}
    </div>
  );
}
