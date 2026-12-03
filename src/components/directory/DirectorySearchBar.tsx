import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { directoryCopy, type DirectoryKind } from "./directory-copy";
import { directoryHref, type DirectoryQuery } from "./directory";

export interface DirectorySearchBarProps {
  kind: DirectoryKind;
  query: DirectoryQuery;
  states: Array<{ name: string; slug: string }>;
  className?: string;
}

/**
 * URL-driven directory search. A plain GET form keeps the whole directory
 * navigable without JavaScript and always resets pagination on submit.
 */
export function DirectorySearchBar({ kind, query, states, className }: DirectorySearchBarProps) {
  const copy = directoryCopy(kind);

  return (
    <form
      action={copy.path}
      method="get"
      role="search"
      aria-label={`Search ${copy.countNoun}`}
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm sm:h-14 sm:flex-row sm:items-stretch sm:rounded-full",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5 px-4 sm:px-5">
        <Search className="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="directory-search" className="sr-only">
          {copy.searchPlaceholder}
        </label>
        <input
          key={`directory-search-${query.q ?? ""}`}
          id="directory-search"
          type="search"
          name="q"
          defaultValue={query.q ?? ""}
          maxLength={80}
          placeholder={copy.searchPlaceholder}
          autoComplete="off"
          className="h-12 w-full min-w-0 border-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:h-full"
        />
      </div>

      <div className="relative flex items-center border-t border-border sm:border-l sm:border-t-0">
        <label htmlFor="directory-state" className="sr-only">
          {copy.searchStateLabel}
        </label>
        <select
          key={`directory-state-${query.state ?? ""}`}
          id="directory-state"
          name="state"
          defaultValue={query.state ?? ""}
          className="h-12 w-full cursor-pointer appearance-none border-0 bg-transparent pl-4 pr-9 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:h-full sm:w-[190px]"
        >
          <option value="">All states</option>
          {states.map((state) => (
            <option key={state.slug} value={state.slug}>
              {state.name}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
      </div>

      <div className="border-t border-border p-2 sm:flex sm:items-center sm:border-l sm:border-t-0">
        <button
          type="submit"
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover sm:w-auto"
        >
          <Search className="size-4 sm:hidden" aria-hidden="true" />
          Search
        </button>
      </div>
    </form>
  );
}

export interface DirectoryStateChipsProps {
  kind: DirectoryKind;
  query: DirectoryQuery;
  states: Array<{ name: string; slug: string }>;
}

/** Popular first for the reference chip strip; unknown ordering fills the rest. */
const POPULAR_STATE_SLUGS = [
  "lagos",
  "abuja",
  "rivers",
  "ogun",
  "oyo",
  "enugu",
  "kano",
  "kaduna",
  "delta",
  "anambra",
] as const;

const MAX_STATE_CHIPS = 8;

function chipStates(
  states: Array<{ name: string; slug: string }>,
  activeSlug: string | undefined,
): Array<{ name: string; slug: string }> {
  const bySlug = new Map<string, { name: string; slug: string }>();
  for (const state of states) {
    bySlug.set(state.slug, state);
  }
  const picked: Array<{ name: string; slug: string }> = [];

  for (const slug of POPULAR_STATE_SLUGS) {
    const state = bySlug.get(slug);
    if (state) picked.push(state);
  }
  for (const state of states) {
    if (picked.length >= MAX_STATE_CHIPS) break;
    if (!picked.some((item) => item.slug === state.slug)) picked.push(state);
  }

  const trimmed = picked.slice(0, MAX_STATE_CHIPS);
  const active = activeSlug ? bySlug.get(activeSlug) : undefined;
  if (active && !trimmed.some((item) => item.slug === active.slug)) {
    return [...trimmed.slice(0, MAX_STATE_CHIPS - 1), active];
  }
  return trimmed;
}

/** Quick state shortcuts that mirror the reference's chip strip under search. */
export function DirectoryStateChips({ kind, query, states }: DirectoryStateChipsProps) {
  if (states.length === 0) return null;

  const chip =
    "inline-flex h-8 items-center rounded-full border px-3.5 text-[13px] font-medium leading-none transition-colors";
  const active = "border-primary bg-primary-soft text-primary-soft-foreground";
  const inactive = "border-border bg-card text-foreground hover:bg-muted";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link
        href={directoryHref(kind, query, { state: null })}
        aria-current={query.state ? undefined : "true"}
        className={cn(chip, query.state ? inactive : active)}
      >
        All states
      </Link>
      {chipStates(states, query.state).map((state) => (
        <Link
          key={state.slug}
          href={directoryHref(kind, query, { state: state.slug })}
          aria-current={query.state === state.slug ? "true" : undefined}
          className={cn(chip, query.state === state.slug ? active : inactive)}
        >
          {state.name}
        </Link>
      ))}
    </div>
  );
}
