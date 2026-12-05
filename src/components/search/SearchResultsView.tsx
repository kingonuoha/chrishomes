import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChevronDown,
  MapPin,
  Search as SearchIcon,
} from "lucide-react";
import type { ListingCategory, ListingSearchParams, ListingSearchResponse } from "@/types/property";
import { LOCALITY_TAXONOMY, findLocality, findState } from "@/lib/npc/locations";
import { cn } from "@/lib/utils";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyCard } from "@/components/property/PropertyCard";
import { AlertsBanner } from "./AlertsBanner";
import { ActiveFilterChips } from "./ActiveFilterChips";
import { AreaChipRow } from "./AreaChipRow";
import { MobileSearchControls } from "./MobileSearchControls";
import { MoreFiltersDisclosure } from "./MoreFiltersDisclosure";
import { Pagination } from "./Pagination";
import { ShareSearchLink } from "./ShareSearchLink";
import { SortSelect } from "./SortSelect";
import { SearchFilters } from "./SearchFilters";
import { deriveAreaChips } from "./areas";
import { propertyTypeLabel, propertyTypeOptions, quickFilterTypes } from "./property-types";
import {
  categorySuffix,
  formatCount,
  humanizeSlug,
  searchHref,
} from "./search-params";

export interface SearchResultsViewProps {
  category: ListingCategory;
  params: ListingSearchParams;
  result: ListingSearchResponse;
  /** Upstream envelope source; catalog mode must not claim "live" data. */
  source?: "live" | "catalog";
}

const CHIP =
  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium leading-none transition-colors";

export function SearchResultsView({ category, params, result, source = "live" }: SearchResultsViewProps) {
  const isCatalog = source === "catalog";
  const suffix = categorySuffix(category);
  const stateName = params.state ? (findState(params.state)?.name ?? humanizeSlug(params.state)) : null;
  const localityName = params.state && params.locality
    ? (findLocality(params.state, params.locality)?.name ?? humanizeSlug(params.locality))
    : null;
  const scopeLabel = [localityName, stateName].filter(Boolean).join(", ");

  const heading =
    result.heading ||
    `${params.bedrooms ? `${params.bedrooms} bedroom ` : ""}properties ${suffix}${
      scopeLabel ? ` in ${scopeLabel}` : ""
    }`;

  const areaChips = deriveAreaChips(result.items, params);
  const typeChips = quickFilterTypes(category);
  const typeOptions = propertyTypeOptions(category);
  const total = result.totalCount;
  const searchMeta = result as typeof result & { averagePriceDisplay?: string };
  const averagePriceDisplay = searchMeta.averagePriceDisplay?.trim();
  const start = result.items.length === 0 ? 0 : (result.currentPage - 1) * result.items.length + 1;
  const end =
    total !== null
      ? Math.min(start + result.items.length - 1, total)
      : start + result.items.length - 1;

  const nearbyLocalities = params.state
    ? LOCALITY_TAXONOMY.filter(
        (locality) => locality.stateSlug === params.state && locality.slug !== params.locality,
      ).slice(0, 12)
    : [];

  const breadcrumbLabels = result.breadcrumbs
    .map((crumb) => crumb.label)
    .filter((label) => !/^home$/i.test(label))
    .slice(0, 4);

  const clearHref = searchHref(params, {
    bedrooms: null,
    minprice: null,
    maxprice: null,
    furnished: null,
    serviced: null,
    shared: null,
    keywords: null,
    ref: null,
    sort: null,
    page: null,
  });

  return (
    <>
      <section className="border-t border-border bg-card">
        <div className="container-page flex flex-col gap-6 pb-7 pt-8 lg:pt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-[1.75rem] font-bold leading-[1.15] tracking-[-0.02em] text-foreground lg:text-[2.25rem]">
                {heading}
              </h1>
              <p className="mt-1.5 max-w-3xl text-sm leading-[1.55] text-muted-foreground lg:text-base">
                {total !== null ? (
                  <>
                    <span className="tnum">{formatCount(total)}</span>{" "}
                    {`${isCatalog ? "" : "live "}${total === 1 ? "listing matches" : "listings match"} this search`}
                    {averagePriceDisplay ? (
                      <>
                        {", with an average price of "}
                        <span className="tnum font-semibold text-foreground">
                          {averagePriceDisplay}
                        </span>
                        {"."}
                      </>
                    ) : (
                      "."
                    )}
                  </>
                ) : averagePriceDisplay ? (
                  <>
                    {`${isCatalog ? "Listings" : "Live listings"} matching this search, with an average price of `}
                    <span className="tnum font-semibold text-foreground">
                      {averagePriceDisplay}
                    </span>
                    {"."}
                  </>
                ) : (
                  `${isCatalog ? "Listings" : "Live listings"} matching this search.`
                )}{" "}
                Every listing is posted by an estate agent or developer you can contact directly —
                adjust the filters to narrow by price, property type and area.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-[18px]">
            {typeChips.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-muted-foreground">Property type</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {typeChips.map((chip) => {
                    const active = params.type === chip.value;
                    return (
                      <Link
                        key={chip.value}
                        href={searchHref(params, { type: chip.value, subtype: null, page: null })}
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          CHIP,
                          active
                            ? "border-primary bg-primary-soft text-primary-soft-foreground"
                            : "border-border bg-card text-foreground hover:bg-muted",
                        )}
                      >
                        {chip.label}
                      </Link>
                    );
                  })}
                  {params.type ? (
                    <Link
                      href={searchHref(params, { type: null, subtype: null, page: null })}
                      className={cn(CHIP, "border-border bg-card text-muted-foreground hover:bg-muted")}
                    >
                      All types
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}

            {areaChips.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Browse by area in {localityName ?? "this location"}
                </span>
                <AreaChipRow chips={areaChips} />
              </div>
            ) : null}

            <MoreFiltersDisclosure base={params} typeOptions={typeOptions} />

            <ActiveFilterChips base={params} />
          </div>
        </div>
      </section>

      <section className="bg-background">
        <div className="container-page py-8 pb-24 lg:pb-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8">
            <div className="flex min-w-0 flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm">
                  {result.items.length > 0 ? (
                    <>
                      <span className="tnum font-semibold text-foreground">
                        {formatCount(start)}–{formatCount(end)}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        of {total !== null ? `${formatCount(total)} ` : ""}properties {suffix}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">No properties found</span>
                  )}
                </p>
                <div className="hidden sm:block">
                  <SortSelect base={params} />
                </div>
              </div>

              <AlertsBanner
                contextLabel={`properties ${suffix}${scopeLabel ? ` in ${scopeLabel}` : ""}`}
              />

              {result.items.length > 0 ? (
                <div className="flex flex-col gap-4">
                  {result.items.map((property, index) => (
                    <PropertyCard
                      key={`${property.id}-${index}`}
                      property={property}
                      variant="horizontal"
                      priority={index === 0}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={SearchIcon}
                  title="No properties match these filters"
                  description="Try widening the price range, removing a filter, or browsing a nearby area."
                  action={
                    <Link href={clearHref} className={buttonStyles({ variant: "primary" })}>
                      Reset filters
                    </Link>
                  }
                />
              )}

              <div className="border-t border-border pt-5">
                <Pagination
                  base={params}
                  currentPage={result.currentPage}
                  totalPages={result.totalPages}
                />
              </div>
            </div>

            <aside className="flex flex-col gap-5 lg:sticky lg:top-20">
              <SearchFilters base={params} typeOptions={typeOptions} variant="sidebar" />
              <ShareSearchLink />
            </aside>
          </div>

          {localityName && breadcrumbLabels.length > 0 ? (
            <section aria-labelledby="about-locality-heading" className="mt-12 max-w-3xl">
              <h2
                id="about-locality-heading"
                className="font-display text-xl font-bold text-foreground sm:text-2xl"
              >
                About {localityName}
                {stateName ? `, ${stateName}` : ""}
              </h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {localityName}
                {stateName ? ` is listed under ${stateName}` : ""} in the ChrisHomes property
                directory alongside {breadcrumbLabels.join(", ")}. Listings on this page are
                refreshed from {isCatalog ? "the ChrisHomes catalog" : "live agent inventory"}, so
                prices, photos and availability change as new homes are published. Use the property
                type and area chips above to move between categories, or{" "}
                <Link href="/area-guides" className="font-semibold text-primary hover:underline">
                  browse the area guides
                </Link>{" "}
                for neighbourhood context.
              </p>
            </section>
          ) : null}

          {result.faqs.length > 0 ? (
            <section aria-labelledby="search-faq-heading" className="mt-12">
              <h2
                id="search-faq-heading"
                className="font-display text-xl font-bold text-foreground sm:text-2xl"
              >
                Frequently asked questions
              </h2>
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {result.faqs.map((faq) => (
                  <details
                    key={faq.question}
                    className="group rounded-lg border border-border bg-card p-4 open:shadow-sm"
                  >
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                      <span>{faq.question}</span>
                      <ChevronDown
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}

          {nearbyLocalities.length > 0 && localityName ? (
            <section aria-labelledby="nearby-areas-heading" className="mt-12">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2
                  id="nearby-areas-heading"
                  className="font-display text-xl font-bold text-foreground sm:text-2xl"
                >
                  More property {suffix} around {localityName}
                </h2>
                <Link
                  href={searchHref(params, { locality: null, subLocality: null, page: null })}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                >
                  View the whole state
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
              <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                {nearbyLocalities.map((locality) => (
                  <li key={locality.slug}>
                    <Link
                      href={searchHref(params, {
                        locality: locality.slug,
                        subLocality: null,
                        page: null,
                      })}
                      className="group flex items-center justify-between gap-3 border-b border-border py-2.5 text-sm text-foreground transition-colors hover:text-primary"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="truncate">
                          Property {suffix} in {locality.name}
                        </span>
                      </span>
                      <ArrowUpRight
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {result.items.length === 0 ? (
            <div className="mt-10 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-5">
              <Building2 className="size-5 text-primary" aria-hidden="true" />
              <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                Browse every {propertyTypeLabel(params.type ?? "") || "property"} listing{" "}
                {scopeLabel ? `in ${scopeLabel}` : "across Nigeria"} without filters.
              </p>
              <Link href={`/${category}`} className={buttonStyles({ variant: "outline", size: "sm" })}>
                Browse all
              </Link>
            </div>
          ) : null}

          <MobileSearchControls base={params} typeOptions={typeOptions} />
        </div>
      </section>
    </>
  );
}
