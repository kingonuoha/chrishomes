import type { Metadata } from "next";
import type {
  ListingCategory,
  ListingSearchParams,
  ListingSearchResponse,
} from "@/types/property";
import { findLocality, findState } from "@/lib/npc/locations";
import { mediaProxyPath } from "@/lib/npc/media";
import {
  normalizePropertyType,
  parseCategoryRoute,
  searchListings,
} from "@/lib/npc/parsers/listings";
import {
  applySearchFilters,
  categoryPath,
  categoryPageLabel,
  formatCount,
  humanizeSlug,
  readString,
  type SearchQueryRecord,
} from "@/components/search/search-params";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  itemListJsonLd,
  type BreadcrumbInput,
  type JsonLdObject,
} from "./jsonld";
import { buildMetadata } from "./metadata";

/**
 * Category / location search SEO (`/for-sale`, `/for-rent`, `/short-let`).
 *
 * Indexation rule (implemented by `isSearchIndexable`): only the clean,
 * query-less canonical hierarchy is indexable. Every query permutation — price
 * bounds, keywords, ref, sort, page > 1, bedrooms and the boolean amenity
 * facets — is `noindex, follow`, because it canonicalizes to the same path.
 * Empty result sets and invalid routes are `noindex, follow` too.
 *
 * All titles, descriptions, canonical URLs and JSON-LD URLs are composed from
 * the local taxonomy and `siteConfig.url`; no upstream text or host is used.
 *
 * Canonical contract: every URL is derived from the NORMALIZED
 * `parseCategoryRoute()` output via `categoryPath()`, never from the raw route
 * segments. Public aliases (`/for-sale/commercial`, `/for-rent/commercial`)
 * therefore canonicalize to their normalized public slug
 * (`…/commercial-property`), and breadcrumb items reuse the same builder.
 */

const TYPE_NOUNS: Readonly<Record<string, { plural: string; singular: string }>> = {
  houses: { plural: "Houses", singular: "House" },
  "flats-apartments": { plural: "Flats & Apartments", singular: "Flat" },
  land: { plural: "Land", singular: "Land" },
  "commercial-property": { plural: "Commercial Property", singular: "Commercial Property" },
  "office-space": { plural: "Office Space", singular: "Office Space" },
};

const CATEGORY_SUFFIX_TITLE: Readonly<Record<ListingCategory, string>> = {
  "for-sale": "for Sale",
  "for-rent": "for Rent",
  "short-let": "for Short Let",
};

const CATEGORY_SUFFIX_SENTENCE: Readonly<Record<ListingCategory, string>> = {
  "for-sale": "for sale",
  "for-rent": "for rent",
  "short-let": "for short let",
};

const CATEGORY_CRUMB_LABEL: Readonly<Record<ListingCategory, string>> = {
  "for-sale": "For Sale",
  "for-rent": "For Rent",
  "short-let": "Short Let",
};

const MAX_TITLE_LENGTH = 70;
const MAX_DESCRIPTION_LENGTH = 160;

function humanizeType(value: string): string {
  return value
    .split("-")
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(" ");
}

const UNCOUNTABLE_NOUNS: ReadonlySet<string> = new Set([
  "land",
  "commercial property",
  "office space",
]);

function descriptionSubject(params: ListingSearchParams): string {
  const noun = typeNoun(params);
  const plural = noun.plural.toLowerCase();
  const base = UNCOUNTABLE_NOUNS.has(plural) ? `${plural} listings` : plural;
  return `${params.bedrooms ? `${params.bedrooms} bedroom ` : ""}${base}`;
}

function typeNoun(params: ListingSearchParams): { plural: string; singular: string } {
  /* Defensive: aliases (`commercial`) always render as the canonical noun. */
  const normalized = params.type ? normalizePropertyType(params.type) : null;
  const key = normalized ?? params.type ?? params.subtype;
  if (!key) {
    return { plural: "Properties", singular: "Property" };
  }
  const known = TYPE_NOUNS[key];
  if (known) {
    return known;
  }
  const label = humanizeType(key);
  return { plural: label, singular: label };
}

function stateLabel(params: ListingSearchParams): string | null {
  if (!params.state) {
    return null;
  }
  return findState(params.state)?.name ?? humanizeSlug(params.state);
}

function localityLabel(params: ListingSearchParams): string | null {
  if (!params.state || !params.locality) {
    return null;
  }
  return findLocality(params.state, params.locality)?.name ?? humanizeSlug(params.locality);
}

/** "Lekki, Lagos" / "Lagos" / null — titles only, never used in URLs. */
function scopeLabel(params: ListingSearchParams): string | null {
  const state = stateLabel(params);
  if (!state) {
    return null;
  }
  const locality = localityLabel(params);
  return locality ? `${locality}, ${state}` : state;
}

/**
 * Canonical `BreadcrumbList` trail for a search route.
 *
 * Every `item` is produced by `categoryPath()` from the normalized params, so
 * alias routes (`/for-sale/commercial`) and upstream type paths never leak into
 * JSON-LD. Labels come from the local taxonomy.
 */
export function searchBreadcrumbs(params: ListingSearchParams): BreadcrumbInput[] {
  const partial: ListingSearchParams = { category: params.category };
  const trail: BreadcrumbInput[] = [
    { label: "Home", href: "/" },
    { label: CATEGORY_CRUMB_LABEL[params.category], href: categoryPath(partial) },
  ];

  if (params.type) {
    partial.type = normalizePropertyType(params.type) ?? params.type;
    trail.push({ label: typeNoun(partial).plural, href: categoryPath(partial) });
  }
  if (params.subtype) {
    partial.subtype = params.subtype;
    trail.push({ label: humanizeType(params.subtype), href: categoryPath(partial) });
  }
  if (params.state) {
    partial.state = params.state;
    trail.push({ label: stateLabel(partial) ?? humanizeSlug(params.state), href: categoryPath(partial) });
  }
  if (params.locality) {
    partial.locality = params.locality;
    trail.push({
      label: localityLabel(partial) ?? humanizeSlug(params.locality),
      href: categoryPath(partial),
    });
  }
  if (params.subLocality) {
    partial.subLocality = params.subLocality;
    trail.push({ label: humanizeSlug(params.subLocality), href: categoryPath(partial) });
  }

  return trail;
}

function clampWords(text: string, max: number): string {
  if (text.length <= max) {
    return text;
  }
  const sliced = text.slice(0, max);
  const boundary = sliced.lastIndexOf(" ");
  const trimmed = (boundary > 0 ? sliced.slice(0, boundary) : sliced).replace(/[\s,;:.-]+$/, "");
  return trimmed;
}

/**
 * Ensures the public type slug is the normalized one, so an alias route can
 * never leak into a title, description or canonical path.
 */
function withCanonicalType(params: ListingSearchParams): ListingSearchParams {
  if (!params.type) {
    return params;
  }
  const canonical = normalizePropertyType(params.type);
  return canonical && canonical !== params.type ? { ...params, type: canonical } : params;
}

function searchTitle(params: ListingSearchParams): string {
  const noun = typeNoun(params);
  const subject = params.bedrooms
    ? `${params.bedrooms} Bedroom ${noun.singular}`
    : noun.plural;
  const scope = scopeLabel(params);
  const suffix = CATEGORY_SUFFIX_TITLE[params.category];
  const title = `${subject} ${suffix}${scope ? ` in ${scope}` : ""}`;
  return clampWords(title, MAX_TITLE_LENGTH);
}

function searchDescription(
  params: ListingSearchParams,
  result: ListingSearchResponse,
): string {
  const subject = descriptionSubject(params);
  const scope = scopeLabel(params);
  const count = typeof result.totalCount === "number" ? `${formatCount(result.totalCount)} ` : "";
  const base = `Browse ${count}live ${subject} ${CATEGORY_SUFFIX_SENTENCE[params.category]}${
    scope ? ` in ${scope}` : ""
  } on ChrisHomes.`;

  const tails = [
    " Filter by price, bedrooms, property type and location, then contact the listing agent directly.",
    " Filter by price, type and location, then contact the listing agent directly.",
    " Contact the listing agent directly.",
  ];

  const description =
    tails.map((tail) => `${base}${tail}`).find((text) => text.length <= MAX_DESCRIPTION_LENGTH) ??
    base;

  return clampWords(description, MAX_DESCRIPTION_LENGTH);
}

/** True only when the request carries no search/filter query at all. */
function hasSearchQuery(query: SearchQueryRecord): boolean {
  return Object.keys(query).some((key) => readString(query[key]) !== undefined);
}

/**
 * Indexable = valid route + clean URL (zero query params) + at least one
 * rendered listing.
 */
export function isSearchIndexable(
  query: SearchQueryRecord,
  result: ListingSearchResponse,
): boolean {
  return !hasSearchQuery(query) && result.items.length > 0;
}

export interface SearchMetadataInput {
  category: ListingCategory;
  slug: string[];
  query: SearchQueryRecord;
}

function fallbackSearchMetadata(category: ListingCategory, path: string): Metadata {
  return buildMetadata({
    title: `${categoryPageLabel(category)} across Nigeria`,
    description:
      "Browse live property listings across Nigeria on ChrisHomes. Search by location, property type and budget, then contact the listing agent directly.",
    path,
    noindex: true,
  });
}

/**
 * Metadata for a catch-all category route.
 *
 * Never throws: an invalid route or a loader failure returns brand-safe
 * `noindex` metadata so the page can render its own error state.
 */
export async function buildSearchMetadata({
  category,
  slug,
  query,
}: SearchMetadataInput): Promise<Metadata> {
  const resolved = parseCategoryRoute(category, slug);

  if (resolved.invalid) {
    return fallbackSearchMetadata(category, `/${category}`);
  }

  const params = withCanonicalType(applySearchFilters(resolved.params, query));
  const canonicalPath = categoryPath(params);
  const result = await searchListings(params);

  if (!result.ok) {
    return fallbackSearchMetadata(category, canonicalPath);
  }

  const indexable = isSearchIndexable(query, result.data);
  const firstImage = result.data.items.find((item) => item.thumbnailUrl)?.thumbnailUrl ?? null;

  return buildMetadata({
    title: searchTitle(params),
    description: searchDescription(params, result.data),
    path: canonicalPath,
    noindex: !indexable,
    ogImage: mediaProxyPath(firstImage),
  });
}

export interface SearchSchemaInput {
  params: ListingSearchParams;
  result: ListingSearchResponse;
}

/**
 * `ItemList` + `BreadcrumbList` (+ `FAQPage` when the live page renders FAQs)
 * for a search route. Every URL resolves on `siteConfig.url`.
 */
export function searchPageJsonLd({
  params,
  result,
}: SearchSchemaInput): JsonLdObject[] {
  const schema: JsonLdObject[] = [];

  if (result.items.length > 0) {
    schema.push(
      itemListJsonLd({
        name: searchTitle(params),
        items: result.items.slice(0, 20).map((item) => ({
          title: item.title,
          href: item.href,
          imageUrl: mediaProxyPath(item.thumbnailUrl),
        })),
      }),
    );
  }

  schema.push(breadcrumbJsonLd(searchBreadcrumbs(params)));

  const faq = faqJsonLd(result.faqs);
  if (faq) {
    schema.push(faq);
  }

  return schema;
}
