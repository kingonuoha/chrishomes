import type { ListingCategory } from "@/types/property";
import {
  normalizePropertyType,
  PROPERTY_TYPES_BY_CATEGORY,
  type PropertyTypeSlug,
} from "@/lib/npc/parsers/listings";

export interface PropertyTypeOption {
  value: PropertyTypeSlug;
  label: string;
}

const PROPERTY_TYPE_LABELS: Readonly<Record<PropertyTypeSlug, string>> = {
  houses: "Houses",
  "flats-apartments": "Flats & apartments",
  land: "Land",
  "commercial-property": "Commercial property",
  "office-space": "Office space",
};

const SUBTYPE_LABELS: Readonly<Record<string, string>> = {
  "detached-duplexes": "Detached duplexes",
  "semi-detached-duplexes": "Semi-detached duplexes",
  "terraced-duplexes": "Terraced duplexes",
  duplexes: "Duplexes",
  bungalows: "Bungalows",
  maisonettes: "Maisonettes",
  penthouses: "Penthouses",
  "block-of-flats": "Blocks of flats",
  "mini-flats": "Mini flats",
  "self-contain": "Self contain",
  flats: "Flats",
  shops: "Shops",
  warehouses: "Warehouses",
  "office-spaces": "Office spaces",
  "residential-land": "Residential land",
  "commercial-land": "Commercial land",
};

/** Reference chip order, filtered down to the category's supported types. */
const QUICK_FILTER_ORDER: readonly PropertyTypeSlug[] = [
  "flats-apartments",
  "houses",
  "commercial-property",
  "land",
  "office-space",
];

/** Type choices for a category — membership comes from the backend contract. */
export function propertyTypeOptions(category: ListingCategory): readonly PropertyTypeOption[] {
  return PROPERTY_TYPES_BY_CATEGORY[category].map((value) => ({
    value,
    label: PROPERTY_TYPE_LABELS[value],
  }));
}

export function quickFilterTypes(category: ListingCategory): readonly PropertyTypeOption[] {
  const supported = new Set<PropertyTypeSlug>(PROPERTY_TYPES_BY_CATEGORY[category]);
  return QUICK_FILTER_ORDER.filter((value) => supported.has(value)).map((value) => ({
    value,
    label: PROPERTY_TYPE_LABELS[value],
  }));
}

/**
 * Display label for any public/legacy slug. `commercial` normalizes to
 * `commercial-property`; subtypes keep their own labels.
 */
export function propertyTypeLabel(value: string): string {
  const normalized = normalizePropertyType(value);
  if (normalized) return PROPERTY_TYPE_LABELS[normalized];
  return SUBTYPE_LABELS[value] ?? value.replace(/-/g, " ");
}
