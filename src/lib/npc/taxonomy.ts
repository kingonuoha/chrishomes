import type { ListingCategory } from "@/types/property";

/**
 * Canonical ChrisHomes property taxonomy shared by the live parsers and the
 * local catalog engine. Keeping it dependency-free avoids import cycles between
 * `parsers/*` and `catalog.ts`.
 */
export type PropertyTypeSlug =
  | "houses"
  | "flats-apartments"
  | "land"
  | "commercial-property"
  | "office-space";

export const PROPERTY_TYPES_BY_CATEGORY: Readonly<
  Record<ListingCategory, readonly PropertyTypeSlug[]>
> = {
  "for-sale": ["houses", "flats-apartments", "land", "commercial-property"],
  "for-rent": [
    "houses",
    "flats-apartments",
    "land",
    "commercial-property",
    "office-space",
  ],
  "short-let": [],
};

const PROPERTY_TYPE_ALIASES: Readonly<Record<string, PropertyTypeSlug>> = {
  commercial: "commercial-property",
};

export const PROPERTY_TYPE_SLUGS: ReadonlySet<string> = new Set([
  "houses",
  "flats-apartments",
  "land",
  "commercial-property",
  "office-space",
]);

/** Public display labels used in headings, breadcrumbs, and navigation. */
export const PROPERTY_TYPE_LABELS: Readonly<Record<PropertyTypeSlug, string>> = {
  houses: "Houses",
  "flats-apartments": "Flats & Apartments",
  land: "Land",
  "commercial-property": "Commercial Property",
  "office-space": "Office Space",
};

/** Normalizes legacy input (`commercial`) to the canonical public slug. */
export function normalizePropertyType(value: string): PropertyTypeSlug | null {
  const canonical = PROPERTY_TYPE_ALIASES[value] ?? value;
  return PROPERTY_TYPE_SLUGS.has(canonical) ? (canonical as PropertyTypeSlug) : null;
}

export const PROPERTY_SUBTYPES: ReadonlySet<string> = new Set([
  "detached-duplexes",
  "semi-detached-duplexes",
  "terraced-duplexes",
  "duplexes",
  "bungalows",
  "maisonettes",
  "penthouses",
  "block-of-flats",
  "mini-flats",
  "self-contain",
  "flats",
  "shops",
  "warehouses",
  "office-spaces",
  "residential-land",
  "commercial-land",
]);

/** Ordered so composite labels (`Semi Detached Duplex`) match their subtype first. */
const SUBTYPE_LABEL_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  ["semi-detached-duplexes", /\bsemi[\s-]?detached\s+duplex/i],
  ["detached-duplexes", /\bdetached\s+duplex/i],
  ["terraced-duplexes", /\bterraced\s+duplex/i],
  ["duplexes", /\bduplex/i],
  ["maisonettes", /\bmaisonette/i],
  ["bungalows", /\bbungalow/i],
  ["penthouses", /\bpenthouse/i],
  ["block-of-flats", /\bblock\s+of\s+flats/i],
  ["mini-flats", /\bmini[\s-]?flat/i],
  ["self-contain", /\bself[\s-]?contain/i],
  ["commercial-land", /\bcommercial\s+land/i],
  ["residential-land", /\bresidential\s+land/i],
  ["office-spaces", /\boffice/i],
  ["warehouses", /\bwarehouse/i],
  ["shops", /\bshop/i],
  ["flats", /\b(?:flat|apartment)\b/i],
];

const TYPE_LABEL_PATTERNS: ReadonlyArray<readonly [PropertyTypeSlug, RegExp]> = [
  ["office-space", /\boffice/i],
  [
    "flats-apartments",
    /\b(?:flat|apartment|penthouse|studio|self[\s-]?contain|mini[\s-]?flat|block\s+of\s+flats|maisonette)\b/i,
  ],
  ["land", /\b(?:land|plot)\b/i],
  ["commercial-property", /\b(?:commercial|shop|warehouse|plaza|filling\s+station)\b/i],
  ["houses", /\b(?:duplex|bungalow|house|mansion|terrace)\b/i],
];

/** Derives the canonical subtype slug from an upstream `propertyType` label. */
export function subtypeFromLabel(label: string | undefined): string | null {
  if (!label) {
    return null;
  }
  const match = SUBTYPE_LABEL_PATTERNS.find(([, pattern]) => pattern.test(label));
  return match ? match[0] : null;
}

/** Derives the canonical property type slug from an upstream label. */
export function typeFromLabel(label: string | undefined): PropertyTypeSlug | null {
  if (!label) {
    return null;
  }
  const match = TYPE_LABEL_PATTERNS.find(([, pattern]) => pattern.test(label));
  return match ? match[0] : null;
}
