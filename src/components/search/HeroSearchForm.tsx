"use client";

import {
  CalendarDays,
  ChevronDown,
  House,
  KeyRound,
  LandPlot,
  Search,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ListingCategory, LocationSuggestion } from "@/types/property";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { LocationAutocomplete } from "./LocationAutocomplete";
import { locationSegments, lookupLocation } from "./location-lookup";
import type { PropertyTypeOption } from "./property-types";

export type HeroTabId = "buy" | "rent" | "short-let" | "land";

interface SearchTab {
  id: HeroTabId;
  label: string;
  category: ListingCategory;
  icon: LucideIcon;
}

const TABS: readonly SearchTab[] = [
  { id: "buy", label: "Buy", category: "for-sale", icon: House },
  { id: "rent", label: "Rent", category: "for-rent", icon: KeyRound },
  { id: "short-let", label: "Short Let", category: "short-let", icon: CalendarDays },
  { id: "land", label: "Land", category: "for-sale", icon: LandPlot },
];

interface PriceRange {
  label: string;
  min?: number;
  max?: number;
}

const SALE_PRICE_RANGES: readonly PriceRange[] = [
  { label: "Any price" },
  { label: "Under ₦50M", max: 50_000_000 },
  { label: "₦50M – ₦150M", min: 50_000_000, max: 150_000_000 },
  { label: "₦150M – ₦300M", min: 150_000_000, max: 300_000_000 },
  { label: "₦300M – ₦500M", min: 300_000_000, max: 500_000_000 },
  { label: "₦500M – ₦1B", min: 500_000_000, max: 1_000_000_000 },
  { label: "Above ₦1B", min: 1_000_000_000 },
];

const RENT_PRICE_RANGES: readonly PriceRange[] = [
  { label: "Any price" },
  { label: "Under ₦1M", max: 1_000_000 },
  { label: "₦1M – ₦3M", min: 1_000_000, max: 3_000_000 },
  { label: "₦3M – ₦10M", min: 3_000_000, max: 10_000_000 },
  { label: "₦10M – ₦25M", min: 10_000_000, max: 25_000_000 },
  { label: "Above ₦25M", min: 25_000_000 },
];

const SHORT_LET_PRICE_RANGES: readonly PriceRange[] = [
  { label: "Any price" },
  { label: "Under ₦100k", max: 100_000 },
  { label: "₦100k – ₦250k", min: 100_000, max: 250_000 },
  { label: "₦250k – ₦500k", min: 250_000, max: 500_000 },
  { label: "Above ₦500k", min: 500_000 },
];

function priceRangesFor(category: ListingCategory): readonly PriceRange[] {
  if (category === "for-rent") return RENT_PRICE_RANGES;
  if (category === "short-let") return SHORT_LET_PRICE_RANGES;
  return SALE_PRICE_RANGES;
}

const FIELD_STYLES =
  "h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30";

const FIELD_LABEL =
  "mb-1 block text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground";

export type HeroTypeOptions = Readonly<Record<HeroTabId, readonly PropertyTypeOption[]>>;

export interface HeroSearchFormProps {
  optionsByTab: HeroTypeOptions;
}

export function HeroSearchForm({ optionsByTab }: HeroSearchFormProps) {
  const router = useRouter();
  const [tabId, setTabId] = useState<HeroTabId>("buy");
  const [locationText, setLocationText] = useState("");
  const [location, setLocation] = useState<LocationSuggestion | null>(null);
  const [propertyType, setPropertyType] = useState("");
  const [priceIndex, setPriceIndex] = useState(0);
  const [bedrooms, setBedrooms] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [furnished, setFurnished] = useState(false);
  const [serviced, setServiced] = useState(false);
  const [shared, setShared] = useState(false);
  const [keywords, setKeywords] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeTab = TABS.find((tab) => tab.id === tabId) ?? TABS[0];
  const ranges = priceRangesFor(activeTab.category);
  const range = ranges[priceIndex] ?? ranges[0];
  const typeOptions = optionsByTab[activeTab.id];
  const typeLocked = activeTab.id === "land";

  const handleTab = (tab: SearchTab) => {
    setTabId(tab.id);
    setPriceIndex(0);
    if (tab.id === "land") {
      setPropertyType("land");
      return;
    }
    const supported = optionsByTab[tab.id].some((option) => option.value === propertyType);
    if (activeTab.id === "land" || !supported) setPropertyType("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    let resolved = location;
    if (!resolved && locationText.trim()) {
      setSubmitting(true);
      resolved = await lookupLocation(locationText);
      setSubmitting(false);
    }

    const supportedType = optionsByTab[activeTab.id].some(
      (option) => option.value === propertyType,
    );
    const type = activeTab.id === "land" ? "land" : supportedType ? propertyType : "";
    const segments: string[] = [activeTab.category];
    if (type) segments.push(type);
    if (resolved) segments.push(...locationSegments(resolved));

    const search = new URLSearchParams();
    if (bedrooms) search.set("bedrooms", bedrooms);
    if (range.min !== undefined) search.set("minprice", String(range.min));
    if (range.max !== undefined) search.set("maxprice", String(range.max));
    if (furnished) search.set("furnished", "1");
    if (serviced) search.set("serviced", "1");
    if (shared) search.set("shared", "1");
    if (keywords.trim()) search.set("keywords", keywords.trim());

    const query = search.toString();
    router.push(`/${segments.join("/")}${query ? `?${query}` : ""}`);
  };

  return (
    <form
      role="search"
      aria-label="Property search"
      onSubmit={handleSubmit}
      className="w-full rounded-2xl border border-border bg-card p-4 text-foreground shadow-popover sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-1 border-b border-border" role="group" aria-label="Search category">
        {TABS.map((tab) => {
          const active = tab.id === activeTab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleTab(tab)}
              className={cn(
                "-mb-px inline-flex h-10 items-center gap-1 rounded-t-md border-b-2 px-2.5 text-[13px] font-semibold transition-colors sm:gap-1.5 sm:px-4 sm:text-sm",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto]">
        <LocationAutocomplete
          label="Location"
          value={locationText}
          onChange={setLocationText}
          onSelect={setLocation}
          showLabel
        />

        <div>
          <label className={FIELD_LABEL} htmlFor="hero-property-type">
            Property type
          </label>
          <select
            id="hero-property-type"
            value={propertyType}
            onChange={(event) => setPropertyType(event.target.value)}
            disabled={typeOptions.length === 0 || typeLocked}
            className={cn(
              FIELD_STYLES,
              (typeOptions.length === 0 || typeLocked) && "cursor-not-allowed opacity-70",
            )}
          >
            <option value="">Any type</option>
            {typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={FIELD_LABEL} htmlFor="hero-price-range">
            Price range
          </label>
          <select
            id="hero-price-range"
            value={priceIndex}
            onChange={(event) => setPriceIndex(Number(event.target.value))}
            className={FIELD_STYLES}
          >
            {ranges.map((option, index) => (
              <option key={option.label} value={index}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={FIELD_LABEL} htmlFor="hero-bedrooms">
            Bedrooms
          </label>
          <select
            id="hero-bedrooms"
            value={bedrooms}
            onChange={(event) => setBedrooms(event.target.value)}
            className={FIELD_STYLES}
          >
            <option value="">Any beds</option>
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value} {value === 1 ? "bed" : "beds"}
              </option>
            ))}
          </select>
        </div>

        <Button type="submit" size="lg" className="h-11 w-full self-end lg:w-auto lg:px-6" disabled={submitting}>
          <Search className="size-4" aria-hidden="true" />
          {submitting ? "Searching…" : "Search"}
        </Button>
      </div>

      <div className="mt-3 border-t border-border pt-3">
        <button
          type="button"
          onClick={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-foreground transition-colors hover:text-primary"
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          More search options
          <ChevronDown
            className={cn("size-4 transition-transform", moreOpen && "rotate-180")}
            aria-hidden="true"
          />
        </button>

        {moreOpen ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-2">
              {[
                { label: "Furnished", checked: furnished, set: setFurnished },
                { label: "Serviced", checked: serviced, set: setServiced },
                { label: "Shared", checked: shared, set: setShared },
              ].map((toggle) => (
                <label
                  key={toggle.label}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground"
                >
                  <input
                    type="checkbox"
                    checked={toggle.checked}
                    onChange={(event) => toggle.set(event.target.checked)}
                    className="size-4 accent-primary"
                  />
                  {toggle.label}
                </label>
              ))}
            </div>

            <div className="sm:col-span-2">
              <label className="sr-only" htmlFor="hero-keywords">
                Keywords
              </label>
              <input
                id="hero-keywords"
                type="text"
                value={keywords}
                onChange={(event) => setKeywords(event.target.value)}
                placeholder="Keyword, e.g. sea view"
                className={FIELD_STYLES}
              />
            </div>
          </div>
        ) : null}
      </div>
    </form>
  );
}
