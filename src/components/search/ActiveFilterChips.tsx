import Link from "next/link";
import { X } from "lucide-react";
import type { ListingSearchParams } from "@/types/property";
import { findState } from "@/lib/npc/locations";
import { formatMoney } from "@/lib/currency";
import { propertyTypeLabel } from "./property-types";
import { searchHref } from "./search-params";

export interface ActiveFilterChipsProps {
  base: ListingSearchParams;
  className?: string;
}

const CHIP_STYLES =
  "inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-soft px-3 py-1 text-[13px] font-medium text-primary-soft-foreground transition-colors hover:border-primary/50";

export function ActiveFilterChips({ base, className }: ActiveFilterChipsProps) {
  const chips: Array<{ key: string; label: string; href: string }> = [];

  if (base.type) {
    chips.push({
      key: "type",
      label: propertyTypeLabel(base.type),
      href: searchHref(base, { type: null, subtype: null, page: null }),
    });
  }
  if (base.subtype) {
    chips.push({
      key: "subtype",
      label: propertyTypeLabel(base.subtype),
      href: searchHref(base, { subtype: null, page: null }),
    });
  }
  if (base.bedrooms !== undefined) {
    chips.push({
      key: "bedrooms",
      label: `${base.bedrooms} ${base.bedrooms === 1 ? "bedroom" : "bedrooms"}`,
      href: searchHref(base, { bedrooms: null, page: null }),
    });
  }
  if (base.minprice !== undefined) {
    chips.push({
      key: "minprice",
      label: `From ${formatMoney(base.minprice, "NGN")}`,
      href: searchHref(base, { minprice: null, page: null }),
    });
  }
  if (base.maxprice !== undefined) {
    chips.push({
      key: "maxprice",
      label: `Up to ${formatMoney(base.maxprice, "NGN")}`,
      href: searchHref(base, { maxprice: null, page: null }),
    });
  }
  if (base.furnished) {
    chips.push({
      key: "furnished",
      label: "Furnished",
      href: searchHref(base, { furnished: null, page: null }),
    });
  }
  if (base.serviced) {
    chips.push({
      key: "serviced",
      label: "Serviced",
      href: searchHref(base, { serviced: null, page: null }),
    });
  }
  if (base.shared) {
    chips.push({
      key: "shared",
      label: "Shared",
      href: searchHref(base, { shared: null, page: null }),
    });
  }
  if (base.keywords) {
    chips.push({
      key: "keywords",
      label: `“${base.keywords}”`,
      href: searchHref(base, { keywords: null, page: null }),
    });
  }
  if (base.ref) {
    chips.push({
      key: "ref",
      label: `Ref ${base.ref}`,
      href: searchHref(base, { ref: null, page: null }),
    });
  }
  if (base.subLocality) {
    chips.push({
      key: "subLocality",
      label: propertyTypeLabel(base.subLocality),
      href: searchHref(base, { subLocality: null, page: null }),
    });
  }
  if (base.locality) {
    const stateName = base.state ? findState(base.state)?.name : undefined;
    chips.push({
      key: "locality",
      label: stateName ? `All localities in ${stateName}` : "All localities",
      href: searchHref(base, { locality: null, subLocality: null, page: null }),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className={className}>
      <p className="sr-only">Active filters</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((chip) => (
          <Link key={chip.key} href={chip.href} className={CHIP_STYLES}>
            {chip.label}
            <X className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Remove filter</span>
          </Link>
        ))}
        {chips.length > 1 ? (
          <Link
            href={searchHref(base, {
              type: null,
              subtype: null,
              bedrooms: null,
              minprice: null,
              maxprice: null,
              furnished: null,
              serviced: null,
              shared: null,
              keywords: null,
              ref: null,
              subLocality: null,
              locality: null,
              page: null,
            })}
            className="inline-flex items-center gap-1 px-2 py-1 text-[13px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Clear all
          </Link>
        ) : null}
      </div>
    </div>
  );
}
