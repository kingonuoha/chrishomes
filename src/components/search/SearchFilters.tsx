"use client";

import Link from "next/link";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import type { ListingSearchParams, LocationSuggestion } from "@/types/property";
import { cn } from "@/lib/utils";
import { LocationAutocomplete } from "./LocationAutocomplete";
import { locationSegments, lookupLocation } from "./location-lookup";
import type { PropertyTypeOption } from "./property-types";
import {
  categoryRootHref,
  humanizeSlug,
  searchHref,
  type SearchOverrides,
} from "./search-params";

export interface SearchFiltersProps {
  base: ListingSearchParams;
  typeOptions: readonly PropertyTypeOption[];
  variant?: "sidebar" | "inline";
  onNavigate?: () => void;
  className?: string;
}

const FIELD =
  "h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30";

function parseMoneyInput(value: string): number | null {
  const digits = value.replace(/[^\d]/g, "");
  if (!digits) return null;
  const numeric = Number(digits);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

interface FilterSectionProps {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * Collapsible filter group. The first four groups start open; deeper groups
 * start collapsed. Controls stay mounted so closed groups still submit.
 */
function FilterSection({ title, defaultOpen = false, children }: FilterSectionProps) {
  return (
    <details
      open={defaultOpen}
      className="group border-t border-border pt-3 first:border-t-0 first:pt-0"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <ChevronDown
          className="size-3.5 shrink-0 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

/**
 * Every control maps to a real upstream query key. Bathrooms / added-within are
 * intentionally absent: the Phase 1 data contract has no parameter for them.
 */
export function SearchFilters({
  base,
  typeOptions,
  variant = "sidebar",
  onNavigate,
  className,
}: SearchFiltersProps) {
  const router = useRouter();
  const prefix = useId();
  const initialLocation = base.locality
    ? `${humanizeSlug(base.locality)}, ${base.state ? humanizeSlug(base.state) : ""}`.replace(/, $/, "")
    : base.state
      ? humanizeSlug(base.state)
      : "";

  const [locationText, setLocationText] = useState(initialLocation);
  const [location, setLocation] = useState<LocationSuggestion | null>(null);
  const [bedrooms, setBedrooms] = useState(base.bedrooms ? String(base.bedrooms) : "");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    let nextState = base.state;
    let nextLocality = base.locality;
    let nextSubLocality = base.subLocality;

    const typed = locationText.trim();
    if (location) {
      const segments = locationSegments(location);
      nextState = segments[0];
      nextLocality = segments[1];
      nextSubLocality = undefined;
    } else if (!typed) {
      nextState = undefined;
      nextLocality = undefined;
      nextSubLocality = undefined;
    } else if (typed !== initialLocation) {
      const resolved = await lookupLocation(typed);
      if (resolved) {
        const segments = locationSegments(resolved);
        nextState = segments[0];
        nextLocality = segments[1];
        nextSubLocality = undefined;
      }
    }

    const type = String(data.get("type") ?? "");
    const overrides: SearchOverrides = {
      state: nextState ?? null,
      locality: nextLocality ?? null,
      subLocality: nextSubLocality ?? null,
      type: type || null,
      subtype: null,
      bedrooms: bedrooms ? Number(bedrooms) : null,
      minprice: parseMoneyInput(String(data.get("minprice") ?? "")),
      maxprice: parseMoneyInput(String(data.get("maxprice") ?? "")),
      furnished: data.get("furnished") ? true : null,
      serviced: data.get("serviced") ? true : null,
      shared: data.get("shared") ? true : null,
      keywords: String(data.get("keywords") ?? "").trim() || null,
      ref: String(data.get("ref") ?? "").trim() || null,
      page: null,
    };

    router.push(searchHref(base, overrides));
    onNavigate?.();
  };

  const clearHref = searchHref(base, {
    type: null,
    subtype: null,
    state: null,
    locality: null,
    subLocality: null,
    bedrooms: null,
    minprice: null,
    maxprice: null,
    furnished: null,
    serviced: null,
    shared: null,
    keywords: null,
    ref: null,
    page: null,
  });

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Filter properties"
      className={cn(
        variant === "sidebar"
          ? "overflow-hidden rounded-xl border border-border bg-card shadow-sm"
          : "rounded-xl border border-border bg-card p-4 shadow-sm",
        className,
      )}
    >
      {variant === "sidebar" ? (
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
          <p className="flex items-center gap-2 text-sm font-bold text-foreground">
            <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
            Advanced Filters
          </p>
          <Link
            href={clearHref || categoryRootHref(base.category)}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            Clear all
          </Link>
        </div>
      ) : null}

      <div className={cn("space-y-4", variant === "sidebar" ? "p-4" : "mt-1")}>
        <FilterSection title="Location" defaultOpen>
          <LocationAutocomplete
            label="Location"
            value={locationText}
            onChange={setLocationText}
            onSelect={setLocation}
            inputClassName="h-10"
          />
        </FilterSection>

        <FilterSection title="Price range" defaultOpen>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${prefix}-minprice`} className="sr-only">
                Minimum price
              </label>
              <input
                id={`${prefix}-minprice`}
                name="minprice"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Min ₦"
                defaultValue={base.minprice ?? ""}
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor={`${prefix}-maxprice`} className="sr-only">
                Maximum price
              </label>
              <input
                id={`${prefix}-maxprice`}
                name="maxprice"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Max ₦"
                defaultValue={base.maxprice ?? ""}
                className={FIELD}
              />
            </div>
          </div>
        </FilterSection>

        <FilterSection title="Bedrooms" defaultOpen>
          <input type="hidden" name="bedrooms" value={bedrooms} />
          <div className="grid grid-cols-6 gap-1" role="group" aria-label="Bedrooms">
            <button
              type="button"
              aria-pressed={bedrooms === ""}
              onClick={() => setBedrooms("")}
              className={cn(
                "h-9 rounded-md border text-xs font-semibold transition-colors",
                bedrooms === ""
                  ? "border-primary bg-primary-soft text-primary-soft-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              Any
            </button>
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={bedrooms === String(value)}
                aria-label={`${value} bedrooms`}
                onClick={() => setBedrooms(bedrooms === String(value) ? "" : String(value))}
                className={cn(
                  "h-9 rounded-md border text-xs font-semibold transition-colors",
                  bedrooms === String(value)
                    ? "border-primary bg-primary-soft text-primary-soft-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {value}
              </button>
            ))}
          </div>
        </FilterSection>

        {typeOptions.length > 0 ? (
          <FilterSection title="Property type" defaultOpen>
            <div className="space-y-1">
              {[{ value: "", label: "Any type" }, ...typeOptions].map((option) => (
                <label
                  key={option.value || "any"}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1.5 text-sm text-foreground hover:bg-muted/60"
                >
                  <input
                    type="radio"
                    name="type"
                    value={option.value}
                    defaultChecked={option.value === (base.type ?? "")}
                    className="size-4 accent-primary"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </FilterSection>
        ) : null}

        <FilterSection title="Keywords">
          <label htmlFor={`${prefix}-keywords`} className="sr-only">
            Keywords
          </label>
          <input
            id={`${prefix}-keywords`}
            name="keywords"
            type="text"
            placeholder="e.g. sea view, corner piece"
            defaultValue={base.keywords ?? ""}
            className={FIELD}
          />
        </FilterSection>

        <FilterSection title="Property reference">
          <label htmlFor={`${prefix}-ref`} className="sr-only">
            Property reference
          </label>
          <input
            id={`${prefix}-ref`}
            name="ref"
            type="text"
            inputMode="numeric"
            placeholder="e.g. 123456"
            defaultValue={base.ref ?? ""}
            className={FIELD}
          />
        </FilterSection>

        <FilterSection title="Options">
          <div className="space-y-1" role="group" aria-label="Options">
            {[
              { name: "furnished", label: "Furnished", checked: Boolean(base.furnished) },
              { name: "serviced", label: "Serviced", checked: Boolean(base.serviced) },
              { name: "shared", label: "Shared", checked: Boolean(base.shared) },
            ].map((option) => (
              <label
                key={option.name}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1.5 text-sm text-foreground hover:bg-muted/60"
              >
                <input
                  type="checkbox"
                  name={option.name}
                  value="1"
                  defaultChecked={option.checked}
                  className="size-4 accent-primary"
                />
                {option.label}
              </label>
            ))}
          </div>
        </FilterSection>

        <div className="flex items-center gap-2 border-t border-border pt-3">
          <button
            type="submit"
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <Search className="size-4" aria-hidden="true" />
            Search
          </button>
          {variant === "inline" ? (
            <Link
              href={clearHref || categoryRootHref(base.category)}
              className="inline-flex h-10 items-center justify-center rounded-md border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Clear
            </Link>
          ) : null}
        </div>
      </div>
    </form>
  );
}
