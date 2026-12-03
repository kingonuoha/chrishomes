import Link from "next/link";
import { ChevronDown, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { directoryCopy, type DirectoryKind } from "./directory-copy";
import { directoryHref, type DirectoryQuery } from "./directory";

export interface DirectoryFiltersProps {
  kind: DirectoryKind;
  query: DirectoryQuery;
  states: Array<{ name: string; slug: string }>;
  className?: string;
}

const FIELD =
  "h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";

/**
 * Sticky directory sidebar with the reference's divider/chevron row rhythm.
 * Only real query parameters are exposed: the frozen loader contract supports
 * keyword, state and page, so verification is an explanatory row and no inert
 * sort control is drawn.
 */
export function DirectoryFilters({ kind, query, states, className }: DirectoryFiltersProps) {
  const copy = directoryCopy(kind);
  const hasFilters = Boolean(query.q || query.state || query.page);

  return (
    <form
      action={copy.path}
      method="get"
      aria-label={`Filter ${copy.countNoun}`}
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card shadow-sm",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
        <p className="flex items-center gap-2 text-sm font-bold text-foreground">
          <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
          Directory filters
        </p>
        {hasFilters ? (
          <Link
            href={copy.path}
            className="text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            Clear all
          </Link>
        ) : null}
      </div>

      <div className="space-y-3 p-4">
        <details open className="group border-t border-border pt-3 first:border-t-0 first:pt-0">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
            Keyword
            <ChevronDown
              className="size-3.5 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="mt-2">
            <label htmlFor="directory-filter-q" className="sr-only">
              Company name or location
            </label>
            <input
              key={`filter-q-${query.q ?? ""}`}
              id="directory-filter-q"
              type="search"
              name="q"
              defaultValue={query.q ?? ""}
              maxLength={80}
              autoComplete="off"
              placeholder="Company or location"
              className={FIELD}
            />
          </div>
        </details>

        <details open className="group border-t border-border pt-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
            State
            <ChevronDown
              className="size-3.5 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="relative mt-2">
            <label htmlFor="directory-filter-state" className="sr-only">
              {copy.searchStateLabel}
            </label>
            <select
              key={`filter-state-${query.state ?? ""}`}
              id="directory-filter-state"
              name="state"
              defaultValue={query.state ?? ""}
              className={cn(FIELD, "cursor-pointer appearance-none pr-9")}
            >
              <option value="">All states</option>
              {states.map((state) => (
                <option key={state.slug} value={state.slug}>
                  {state.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
        </details>

        <details className="group border-t border-border pt-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
            Verification
            <ChevronDown
              className="size-3.5 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <p className="mt-2 text-[13px] leading-[1.55] text-muted-foreground">
            Companies carrying the green Verified badge are flagged as verified in the live company
            directory.
          </p>
        </details>

        {states.length > 0 ? (
          <details className="group border-t border-border pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
              Browse by state
              <ChevronDown
                className="size-3.5 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <ul className="mt-2 max-h-64 space-y-0.5 overflow-y-auto pr-1">
              {states.map((state) => (
                <li key={state.slug}>
                  <Link
                    href={directoryHref(kind, query, { state: state.slug })}
                    aria-current={query.state === state.slug ? "true" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-1.5 py-1.5 text-sm transition-colors hover:bg-muted/60",
                      query.state === state.slug
                        ? "font-semibold text-primary-soft-foreground"
                        : "text-foreground",
                    )}
                  >
                    <MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{state.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        <div className="border-t border-border pt-3">
          <button
            type="submit"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <Search className="size-4" aria-hidden="true" />
            Apply filters
          </button>
        </div>
      </div>
    </form>
  );
}
