import type {
  ApiFailure,
  ApiResult,
  ListingCategory,
  ListingSearchParams,
  ListingSearchResponse,
} from "@/types/property";
import {
  ListingCategorySchema,
  ListingSearchParamsSchema,
  ListingSearchResponseSchema,
} from "@/types/property";
import { fetchUpstream, REVALIDATE_SECONDS } from "@/lib/npc/client";
import {
  findLocality,
  isLocalitySlug,
  isStateSlug,
} from "@/lib/npc/locations";
import {
  cleanText,
  isSafeSlug,
  loadSanitizedDocument,
  parseBreadcrumbs,
  parseFaqs,
  parseListingCards,
} from "@/lib/npc/parsers/shared";

export type PropertyTypeSlug =
  | "houses"
  | "flats-apartments"
  | "land"
  | "commercial-property"
  | "office-space";

/**
 * Canonical public type slugs per ChrisHomes category. Web/seo consumers build
 * nav and filter links from this map instead of hard-coding brand slugs.
 *
 * Upstream route segments differ per category (and sometimes use a deeper path),
 * so the mapping is kept separate from this public contract.
 */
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

const ALL_PROPERTY_TYPES: ReadonlySet<string> = new Set([
  "houses",
  "flats-apartments",
  "land",
  "commercial-property",
  "office-space",
]);

/**
 * Public type → upstream route segments, verified live on 2026-12-02:
 * - `/for-sale/commercial` and `/for-rent/commercial` → 200
 * - `/for-sale/commercial-property` and `/for-rent/commercial-property` → 404
 * - `/for-rent/commercial/offices` → 200 (office spaces for rent)
 */
const UPSTREAM_TYPE_SEGMENTS_BY_CATEGORY: Readonly<
  Record<
    ListingCategory,
    Readonly<Partial<Record<PropertyTypeSlug, readonly string[]>>>
  >
> = {
  "for-sale": {
    houses: ["houses"],
    "flats-apartments": ["flats-apartments"],
    land: ["land"],
    "commercial-property": ["commercial"],
  },
  "for-rent": {
    houses: ["houses"],
    "flats-apartments": ["flats-apartments"],
    land: ["land"],
    "commercial-property": ["commercial"],
    "office-space": ["commercial", "offices"],
  },
  "short-let": {},
};

/** Normalizes legacy input (`commercial`) to the canonical public slug. */
export function normalizePropertyType(value: string): PropertyTypeSlug | null {
  const canonical = PROPERTY_TYPE_ALIASES[value] ?? value;
  return ALL_PROPERTY_TYPES.has(canonical) ? (canonical as PropertyTypeSlug) : null;
}

const PROPERTY_SUBTYPES: ReadonlySet<string> = new Set([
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

const SORT_QUERY_VALUES: Record<NonNullable<ListingSearchParams["sort"]>, string | null> = {
  newest: null,
  "price-asc": "4",
  "price-desc": "3",
};

function invalid(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "INVALID_QUERY", message, retryable: false },
  };
}

function parseFailure(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "PARSE_ERROR", message, retryable: true },
  };
}

/**
 * Maps ChrisHomes search params onto the upstream positional route plus the
 * allowlisted query keys. Pure and synchronous so route handlers and tests can
 * reuse it without touching the network.
 */
export function buildUpstreamSearchPath(params: ListingSearchParams): ApiResult<string> {
  const parsed = ListingSearchParamsSchema.safeParse(params);
  if (!parsed.success) {
    return invalid("Search parameters are invalid.");
  }
  const value = parsed.data;

  if (!ListingCategorySchema.safeParse(value.category).success) {
    return invalid("Unknown listing category.");
  }

  let canonicalType: PropertyTypeSlug | null = null;
  if (value.type !== undefined) {
    canonicalType = normalizePropertyType(value.type);
    if (!canonicalType) {
      return invalid(`Unknown property type "${value.type}".`);
    }
    const supported = PROPERTY_TYPES_BY_CATEGORY[value.category];
    if (!supported.includes(canonicalType)) {
      return invalid(
        `Property type "${canonicalType}" is not available for ${value.category}.`,
      );
    }
  }
  if (value.subtype !== undefined) {
    if (!value.type) {
      return invalid("A subtype requires a property type.");
    }
    if (!PROPERTY_SUBTYPES.has(value.subtype)) {
      return invalid("Unknown property subtype.");
    }
  }
  if (value.state !== undefined && !isStateSlug(value.state)) {
    return invalid("Unknown state.");
  }
  if (value.locality !== undefined) {
    if (!value.state) {
      return invalid("A locality requires a state.");
    }
    if (!findLocality(value.state, value.locality) && !isLocalitySlug(value.locality)) {
      return invalid("Unknown locality.");
    }
  }
  if (value.subLocality !== undefined) {
    if (!value.locality) {
      return invalid("A sub-locality requires a locality.");
    }
    if (!isSafeSlug(value.subLocality)) {
      return invalid("Invalid sub-locality.");
    }
  }

  if (
    value.minprice !== undefined &&
    value.maxprice !== undefined &&
    value.minprice > value.maxprice
  ) {
    return invalid("Minimum price cannot exceed maximum price.");
  }

  const segments: string[] = [value.category];
  if (canonicalType) {
    const upstreamSegments =
      UPSTREAM_TYPE_SEGMENTS_BY_CATEGORY[value.category][canonicalType];
    if (!upstreamSegments) {
      return invalid(
        `Property type "${canonicalType}" is not available for ${value.category}.`,
      );
    }
    segments.push(...upstreamSegments);
  }
  if (value.subtype) {
    segments.push(value.subtype);
  }
  if (value.state) {
    segments.push(value.state);
  }
  if (value.locality) {
    segments.push(value.locality);
  }
  if (value.subLocality) {
    segments.push(value.subLocality);
  }

  const search = new URLSearchParams();
  if (value.bedrooms !== undefined) {
    search.set("bedrooms", String(value.bedrooms));
  }
  if (value.minprice !== undefined) {
    search.set("minprice", String(Math.trunc(value.minprice)));
  }
  if (value.maxprice !== undefined) {
    search.set("maxprice", String(Math.trunc(value.maxprice)));
  }
  if (value.period) {
    search.set("period", value.period.trim());
  }
  if (value.furnished === true) {
    search.set("furnished", "1");
  }
  if (value.serviced === true) {
    search.set("serviced", "1");
  }
  if (value.shared === true) {
    search.set("shared", "1");
  }
  if (value.keywords) {
    search.set("keywords", value.keywords.trim());
  }
  if (value.ref) {
    search.set("ref", value.ref.trim());
  }
  if (value.sort) {
    const sortValue = SORT_QUERY_VALUES[value.sort];
    if (sortValue) {
      search.set("sort", sortValue);
    }
  }
  if (value.page !== undefined && value.page > 1) {
    search.set("page", String(value.page));
  }

  const path = `/${segments.join("/")}`;
  const query = search.toString();
  const upstreamPath = query ? `${path}?${query}` : path;

  return {
    ok: true,
    data: upstreamPath,
    meta: {
      source: "live",
      fetchedAt: new Date().toISOString(),
      revalidateSeconds: REVALIDATE_SECONDS.listings,
      upstreamPath,
    },
  };
}

export interface CategoryRouteResolution {
  params: ListingSearchParams;
  invalid?: ApiFailure;
}

/**
 * Resolves a catch-all category route (`/for-sale/<...>`) into typed search
 * params using the known type/subtype/state/locality slug sets. Ambiguous
 * segments are never guessed positionally.
 */
export function parseCategoryRoute(
  category: string,
  slugParts: string[],
): CategoryRouteResolution {
  const categoryResult = ListingCategorySchema.safeParse(category);
  if (!categoryResult.success) {
    return {
      params: { category: "for-sale" },
      invalid: invalid("Unknown listing category."),
    };
  }

  const params: ListingSearchParams = { category: categoryResult.data };
  if (slugParts.length === 0) {
    return { params };
  }
  if (!slugParts.every((part) => isSafeSlug(part))) {
    return { params, invalid: invalid("Route segments are invalid.") };
  }

  let index = 0;

  const candidateType = normalizePropertyType(slugParts[index]);
  if (candidateType) {
    const supported = PROPERTY_TYPES_BY_CATEGORY[categoryResult.data];
    if (!supported.includes(candidateType)) {
      return {
        params: { ...params, type: candidateType },
        invalid: invalid(
          `Property type "${candidateType}" is not available for ${categoryResult.data}.`,
        ),
      };
    }
    params.type = candidateType;
    index += 1;
  }

  if (params.type && index < slugParts.length && PROPERTY_SUBTYPES.has(slugParts[index])) {
    params.subtype = slugParts[index];
    index += 1;
  }

  if (index < slugParts.length && isStateSlug(slugParts[index])) {
    params.state = slugParts[index];
    index += 1;
  }

  if (
    params.state &&
    index < slugParts.length &&
    (findLocality(params.state, slugParts[index]) || isLocalitySlug(slugParts[index]))
  ) {
    params.locality = slugParts[index];
    index += 1;
  }

  if (params.locality && index < slugParts.length) {
    params.subLocality = slugParts[index];
    index += 1;
  }

  if (index !== slugParts.length) {
    return { params, invalid: invalid("Unrecognised route segment.") };
  }

  return { params };
}

function parseTotalCount(text: string): number | null {
  const match = /of\s+([\d,]+)\s+propert(?:y|ies)\b/i.exec(text);
  if (!match) {
    return null;
  }
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

export async function searchListings(
  params: ListingSearchParams,
): Promise<ApiResult<ListingSearchResponse>> {
  const pathResult = buildUpstreamSearchPath(params);
  if (!pathResult.ok) {
    return pathResult;
  }

  const upstreamPath = pathResult.data;
  const tags = [
    "listings",
    `listings:${params.category}`,
    params.state ? `listings:state:${params.state}` : null,
    params.locality ? `listings:locality:${params.locality}` : null,
  ].filter((tag): tag is string => tag !== null);

  const response = await fetchUpstream(upstreamPath, {
    revalidate: REVALIDATE_SECONDS.listings,
    tags,
  });
  if (!response.ok) {
    return response;
  }

  try {
    const $ = loadSanitizedDocument(response.data);
    const bodyText = cleanText($.root().text());
    const items = parseListingCards($, $.root());
    const totalCount = parseTotalCount(bodyText);
    const pageMatch = /Page\s+(\d+)\s+of\s+(\d+)/i.exec(bodyText);
    const averagePriceMatch = /average price of\s+(₦[\d.,]+\s?[KkMmBb]?)/i.exec(bodyText);
    const averagePriceDisplay = averagePriceMatch?.[1].trim();

    const currentPage =
      pageMatch !== null ? Number(pageMatch[1]) : (params.page ?? 1);
    const totalPages =
      pageMatch !== null
        ? Number(pageMatch[2])
        : totalCount !== null && items.length > 0
          ? Math.max(1, Math.ceil(totalCount / items.length))
          : items.length > 0
            ? currentPage
            : 0;

    const data: ListingSearchResponse = {
      heading: cleanText($("h1").first().text()) || "Property search",
      totalCount,
      currentPage,
      totalPages,
      hasNextPage:
        $('link[rel="next"]').length > 0 ||
        (totalPages > 0 && currentPage < totalPages),
      hasPrevPage: $('link[rel="prev"]').length > 0 || currentPage > 1,
      breadcrumbs: parseBreadcrumbs($),
      items,
      faqs: parseFaqs($),
      ...(averagePriceDisplay ? { averagePriceDisplay } : {}),
    };

    const parsed = ListingSearchResponseSchema.safeParse(data);
    if (!parsed.success) {
      return parseFailure("Listing data did not match the ChrisHomes contract.");
    }

    return { ok: true, data: parsed.data, meta: response.meta };
  } catch {
    return parseFailure("Listing markup could not be parsed.");
  }
}
