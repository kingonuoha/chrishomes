import type {
  AgentDetail,
  AgentDirectoryResponse,
  AgentSummary,
  ApiFailure,
  ApiResult,
  AreaGuideDetail,
  AreaGuideSummary,
  Breadcrumb,
  DirectoryQuery,
  HomepageData,
  ListingCategory,
  ListingSearchParams,
  ListingSearchResponse,
  MarketReportSummary,
  MarketTrendData,
  PropertyDetail,
  PropertySummary,
  UpstreamMeta,
} from "@/types/property";
import {
  AgentDirectoryResponseSchema,
  DirectoryQuerySchema,
  ListingSearchParamsSchema,
  ListingSearchResponseSchema,
  PropertyDetailSchema,
} from "@/types/property";
import type {
  CatalogMeta,
  CatalogPeopleFile,
  CatalogPropertyRecord,
} from "@/types/catalog";
import {
  CatalogAreaGuidesSchema,
  CatalogHomepageSchema,
  CatalogMarketReportsSchema,
  CatalogMarketTrendsFileSchema,
  CatalogMetaSchema,
  CatalogPeopleFileSchema,
  CatalogPropertiesManifestSchema,
  CatalogPropertyRecordsSchema,
} from "@/types/catalog";
import { findState, isStateSlug } from "@/lib/npc/locations";
import { normalizeMarketTrendMetric } from "@/lib/npc/market-metrics";
import {
  normalizePropertyType,
  PROPERTY_SUBTYPES,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES_BY_CATEGORY,
  subtypeFromLabel,
  typeFromLabel,
  type PropertyTypeSlug,
} from "@/lib/npc/taxonomy";
import agentsData from "@/data/catalog/agents.json";
import areaGuidesData from "@/data/catalog/area-guides.json";
import developersData from "@/data/catalog/developers.json";
import homepageData from "@/data/catalog/homepage.json";
import marketReportsData from "@/data/catalog/market-reports.json";
import marketTrendsData from "@/data/catalog/market-trends.json";
import metaData from "@/data/catalog/meta.json";
import propertiesManifest from "@/data/catalog/properties.json";
import forSaleChunk1 from "@/data/catalog/properties/for-sale-1.json";
import forSaleChunk2 from "@/data/catalog/properties/for-sale-2.json";
import forSaleChunk3 from "@/data/catalog/properties/for-sale-3.json";
import forRentChunk1 from "@/data/catalog/properties/for-rent-1.json";
import forRentChunk2 from "@/data/catalog/properties/for-rent-2.json";
import shortLetChunk from "@/data/catalog/properties/short-let.json";

export const CATALOG_LISTING_PAGE_SIZE = 20;
export const CATALOG_DIRECTORY_PAGE_SIZE = 18;
const MAX_SIMILAR_PROPERTIES = 6;
const MAX_GUIDE_LISTINGS = 9;
const MAX_DETAIL_SEGMENTS = 8;
const SAFE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DETAIL_ID_PATTERN = /^(\d{6,})/;
const LISTING_CATEGORIES: ReadonlySet<string> = new Set([
  "for-sale",
  "for-rent",
  "short-let",
]);

const CATEGORY_PHRASE: Readonly<Record<ListingCategory, string>> = {
  "for-sale": "for Sale",
  "for-rent": "for Rent",
  "short-let": "for Short Let",
};

const CATEGORY_LABEL: Readonly<Record<ListingCategory, string>> = {
  "for-sale": "For Sale",
  "for-rent": "For Rent",
  "short-let": "Short Let",
};

const LOCATION_ACRONYMS: Readonly<Record<string, string>> = {
  vi: "VI",
  gra: "GRA",
  ph: "PH",
  fct: "FCT",
  "wuse-2": "Wuse 2",
  "wuse-ii": "Wuse II",
};

interface CatalogRouteInfo {
  category: ListingCategory;
  type: PropertyTypeSlug | null;
  subtype: string | null;
  state: string | null;
  locality: string | null;
  subLocality: string | null;
  id: string;
}

interface CatalogEntry {
  record: CatalogPropertyRecord;
  info: CatalogRouteInfo;
  /** Pre-lowercased haystack for keyword search. */
  searchText: string;
}

interface CatalogDataset {
  meta: CatalogMeta;
  entries: CatalogEntry[];
  homepage: HomepageData;
  agents: CatalogPeopleFile;
  developers: CatalogPeopleFile;
  trends: MarketTrendData[];
  reports: MarketReportSummary[];
  guides: AreaGuideDetail[];
}

function failure(code: ApiFailure["error"]["code"], message: string): ApiFailure {
  return { ok: false, error: { code, message, retryable: false } };
}

function invalid(message: string): ApiFailure {
  return failure("INVALID_QUERY", message);
}

function notFound(message: string): ApiFailure {
  return failure("NOT_FOUND", message);
}

function parseFailure(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "PARSE_ERROR", message, retryable: false },
  };
}

/** Every catalog response advertises its provenance (`D-002` revised). */
function catalogMeta(fetchedAt: string): UpstreamMeta {
  return {
    source: "catalog",
    fetchedAt,
    revalidateSeconds: 0,
    upstreamPath: "/catalog",
  };
}

function normalizeToken(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function humanizeSlug(slug: string | null | undefined): string {
  const parts = (slug ?? "").split("-").filter(Boolean);
  return parts
    .map((part) => LOCATION_ACRONYMS[part] ?? part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function stateDisplay(slug: string): string {
  return findState(slug)?.name ?? humanizeSlug(slug);
}

function compactNaira(amount: number): string {
  const trim = (value: number): string => {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  };
  if (amount >= 1_000_000_000) {
    return `₦${trim(amount / 1_000_000_000)}B`;
  }
  if (amount >= 1_000_000) {
    return `₦${trim(amount / 1_000_000)}M`;
  }
  if (amount >= 1_000) {
    return `₦${trim(amount / 1_000)}K`;
  }
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

function parseRouteInfo(slug: string, fallbackId: string): CatalogRouteInfo {
  const segments = slug.split("/").filter(Boolean);
  let index = 1;
  let category = (LISTING_CATEGORIES.has(segments[0] ?? "")
    ? segments[0]
    : "for-sale") as ListingCategory;

  /* Short-let listings live under `/for-rent/short-let/...` upstream. */
  if (category === "for-rent" && segments[1] === "short-let") {
    category = "short-let";
    index = 2;
  }

  let type: PropertyTypeSlug | null = null;
  let subtype: string | null = null;

  if (segments[index] === "commercial" && segments[index + 1] === "offices") {
    type = "office-space";
    index += 2;
  } else if (segments[index]) {
    const candidate = normalizePropertyType(segments[index]);
    if (candidate) {
      type = candidate;
      index += 1;
    }
  }

  if (type && segments[index] && PROPERTY_SUBTYPES.has(segments[index])) {
    subtype = segments[index];
    index += 1;
  }

  const rest = segments.slice(index);
  const idSegment = rest.pop() ?? "";
  const id = DETAIL_ID_PATTERN.exec(idSegment)?.[1] ?? fallbackId;

  /* Locate the state by slug rather than position: upstream sometimes inserts
     unlisted subtypes (`detached-bungalows`, `mixed-use-land`) before it. */
  const stateIndex = rest.findIndex((segment) => isStateSlug(segment));
  let state: string | null = null;
  let locality: string | null = null;
  let subLocality: string | null = null;

  if (stateIndex >= 0) {
    state = rest[stateIndex];
    const tail = rest.slice(stateIndex + 1);
    locality = tail[0] ?? null;
    subLocality = tail.length > 1 ? tail[tail.length - 1] : null;
  }

  if (!subtype && stateIndex > 0) {
    subtype = rest[0] ?? null;
  }

  return { category, type, subtype, state, locality, subLocality, id };
}

function searchHaystack(detail: PropertyDetail): string {
  return [
    detail.title,
    detail.locationText,
    detail.propertyType ?? "",
    detail.state ?? "",
    detail.locality ?? "",
    detail.shortDescription ?? "",
    detail.fullDescription.join(" "),
    detail.amenities.join(" "),
    detail.specifications.map((entry) => `${entry.label} ${entry.value}`).join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

let datasetCache: ApiResult<CatalogDataset> | null = null;

/**
 * Property records are committed in per-category chunks (keeps each JSON module
 * small for tsc/bundling). Merge them in order and dedupe by listing id.
 */
function parsePropertyChunks(): CatalogPropertyRecord[] | null {
  const chunks: readonly unknown[] = [
    forSaleChunk1,
    forSaleChunk2,
    forSaleChunk3,
    forRentChunk1,
    forRentChunk2,
    shortLetChunk,
  ];

  const records: CatalogPropertyRecord[] = [];
  const seen = new Set<string>();
  for (const chunk of chunks) {
    const parsed = CatalogPropertyRecordsSchema.safeParse(chunk);
    if (!parsed.success) {
      return null;
    }
    for (const record of parsed.data) {
      if (seen.has(record.detail.id)) {
        continue;
      }
      seen.add(record.detail.id);
      records.push(record);
    }
  }
  return records;
}

function loadDataset(): ApiResult<CatalogDataset> {
  const meta = CatalogMetaSchema.safeParse(metaData);
  const manifest = CatalogPropertiesManifestSchema.safeParse(propertiesManifest);
  const propertyRecords = parsePropertyChunks();
  const homepage = CatalogHomepageSchema.safeParse(homepageData);
  const agents = CatalogPeopleFileSchema.safeParse(agentsData);
  const developers = CatalogPeopleFileSchema.safeParse(developersData);
  const trends = CatalogMarketTrendsFileSchema.safeParse(marketTrendsData);
  const reports = CatalogMarketReportsSchema.safeParse(marketReportsData);
  const guides = CatalogAreaGuidesSchema.safeParse(areaGuidesData);

  if (
    !meta.success ||
    !manifest.success ||
    !propertyRecords ||
    !homepage.success ||
    !agents.success ||
    !developers.success ||
    !trends.success ||
    !reports.success ||
    !guides.success
  ) {
    return parseFailure("Catalog data did not match the ChrisHomes contract.");
  }

  if (manifest.data.count !== propertyRecords.length) {
    return parseFailure("Catalog property manifest count does not match its chunks.");
  }

  const entries: CatalogEntry[] = propertyRecords.map((record) => ({
    record,
    info: parseRouteInfo(record.detail.slug, record.detail.id),
    searchText: searchHaystack(record.detail),
  }));

  return {
    ok: true,
    data: {
      meta: meta.data,
      entries,
      homepage: homepage.data,
      agents: agents.data,
      developers: developers.data,
      trends: trends.data.trends,
      reports: reports.data,
      guides: guides.data,
    },
    meta: catalogMeta(meta.data.capturedAt),
  };
}

/** Parses the committed JSON once per process and memoizes the result. */
function dataset(): ApiResult<CatalogDataset> {
  if (!datasetCache) {
    datasetCache = loadDataset();
  }
  return datasetCache;
}

/** Test hook: clears the memoized dataset (unit tests only). */
export function resetCatalogCache(): void {
  datasetCache = null;
}

function summarize(detail: PropertySummary): PropertySummary {
  return {
    id: detail.id,
    slug: detail.slug,
    href: detail.href,
    title: detail.title,
    category: detail.category,
    propertyType: detail.propertyType,
    locationText: detail.locationText,
    state: detail.state,
    locality: detail.locality,
    priceNgn: detail.priceNgn,
    priceDisplay: detail.priceDisplay,
    pricePeriod: detail.pricePeriod,
    bedrooms: detail.bedrooms,
    bathrooms: detail.bathrooms,
    toilets: detail.toilets,
    parkingSpaces: detail.parkingSpaces,
    areaSqm: detail.areaSqm,
    thumbnailUrl: detail.thumbnailUrl,
    photoCount: detail.photoCount,
    badges: detail.badges,
    agentName: detail.agentName,
    agentSlug: detail.agentSlug,
    addedDate: detail.addedDate,
    shortDescription: detail.shortDescription,
  };
}

function recordType(entry: CatalogEntry): PropertyTypeSlug | null {
  return entry.info.type ?? typeFromLabel(entry.record.detail.propertyType);
}

function recordSubtype(entry: CatalogEntry): string | null {
  const candidate =
    entry.record.subtype ??
    entry.info.subtype ??
    subtypeFromLabel(entry.record.detail.propertyType);
  if (candidate && PROPERTY_SUBTYPES.has(candidate)) {
    return candidate;
  }
  return subtypeFromLabel(entry.record.detail.propertyType);
}

function recordStateSlugs(entry: CatalogEntry): string[] {
  return [
    normalizeToken(entry.info.state),
    normalizeToken(entry.record.detail.state),
  ].filter(Boolean);
}

function matchesState(entry: CatalogEntry, stateSlug: string): boolean {
  const target = normalizeToken(stateSlug);
  return recordStateSlugs(entry).some((value) => value === target);
}

function matchesLocality(entry: CatalogEntry, localitySlug: string): boolean {
  const target = normalizeToken(localitySlug);
  return [
    normalizeToken(entry.info.locality),
    normalizeToken(entry.info.subLocality),
    normalizeToken(entry.record.detail.locality),
    normalizeToken(entry.record.subLocality),
  ].some((value) => value === target);
}

function matchesSubLocality(entry: CatalogEntry, subLocalitySlug: string): boolean {
  const target = normalizeToken(subLocalitySlug);
  return [
    normalizeToken(entry.record.subLocality),
    normalizeToken(entry.info.subLocality),
  ].some((value) => value === target);
}

function normalizePeriod(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const text = value.toLowerCase();
  if (/annum|annual|year/.test(text)) {
    return "per annum";
  }
  if (/month/.test(text)) {
    return "per month";
  }
  if (/day|night/.test(text)) {
    return "per day";
  }
  if (/week/.test(text)) {
    return "per week";
  }
  return text.trim() || null;
}

function matchesKeywords(entry: CatalogEntry, keywords: string | undefined): boolean {
  if (!keywords) {
    return true;
  }
  const terms = keywords
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean);
  return terms.every((term) => entry.searchText.includes(term));
}

function matchesRef(entry: CatalogEntry, ref: string | undefined): boolean {
  if (!ref) {
    return true;
  }
  const target = ref.trim().toLowerCase();
  if (!target) {
    return true;
  }
  return (
    entry.record.detail.refCode.toLowerCase().startsWith(target) ||
    entry.record.detail.id.toLowerCase().startsWith(target)
  );
}

function numericId(entry: CatalogEntry): number {
  const value = Number(entry.record.detail.id);
  return Number.isFinite(value) ? value : 0;
}

function postedTime(entry: CatalogEntry): number {
  const raw = entry.record.detail.datePosted ?? entry.record.detail.addedDate;
  if (!raw) {
    return 0;
  }
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function compareEntries(
  left: CatalogEntry,
  right: CatalogEntry,
  sort: NonNullable<ListingSearchParams["sort"]>,
): number {
  if (sort === "price-asc" || sort === "price-desc") {
    const leftPrice = left.record.detail.priceNgn;
    const rightPrice = right.record.detail.priceNgn;
    if (leftPrice === null && rightPrice === null) {
      return numericId(right) - numericId(left);
    }
    if (leftPrice === null) {
      return 1;
    }
    if (rightPrice === null) {
      return -1;
    }
    const delta = sort === "price-asc" ? leftPrice - rightPrice : rightPrice - leftPrice;
    return delta === 0 ? numericId(right) - numericId(left) : delta;
  }

  const delta = postedTime(right) - postedTime(left);
  return delta === 0 ? numericId(right) - numericId(left) : delta;
}

interface ResolvedSearch {
  type: PropertyTypeSlug | null;
}

function resolveSearchFilters(
  params: ListingSearchParams,
): ApiResult<ResolvedSearch> {
  const parsed = ListingSearchParamsSchema.safeParse(params);
  if (!parsed.success) {
    return invalid("Search parameters are invalid.");
  }
  const value = parsed.data;

  let type: PropertyTypeSlug | null = null;
  if (value.type !== undefined) {
    type = normalizePropertyType(value.type);
    if (!type) {
      return invalid(`Unknown property type "${value.type}".`);
    }
    if (!PROPERTY_TYPES_BY_CATEGORY[value.category].includes(type)) {
      return invalid(
        `Property type "${type}" is not available for ${value.category}.`,
      );
    }
  }
  if (value.subtype !== undefined) {
    if (!type) {
      return invalid("A subtype requires a property type.");
    }
    if (!PROPERTY_SUBTYPES.has(value.subtype)) {
      return invalid("Unknown property subtype.");
    }
  }
  if (value.state !== undefined && !isStateSlug(value.state)) {
    return invalid("Unknown state.");
  }
  if (value.locality !== undefined && !value.state) {
    return invalid("A locality requires a state.");
  }
  if (value.subLocality !== undefined && !value.locality) {
    return invalid("A sub-locality requires a locality.");
  }
  if (
    value.minprice !== undefined &&
    value.maxprice !== undefined &&
    value.minprice > value.maxprice
  ) {
    return invalid("Minimum price cannot exceed maximum price.");
  }

  return { ok: true, data: { type }, meta: catalogMeta(new Date().toISOString()) };
}

function locationPhrase(params: ListingSearchParams): string {
  const parts: string[] = [];
  if (params.subLocality) {
    parts.push(humanizeSlug(params.subLocality));
  }
  if (params.locality) {
    parts.push(humanizeSlug(params.locality));
  }
  const state = params.state ? stateDisplay(params.state) : "";
  if (state && !parts.includes(state)) {
    parts.push(state);
  }
  return parts.length > 0 ? ` in ${parts.join(", ")}` : "";
}

function searchHeading(params: ListingSearchParams, type: PropertyTypeSlug | null): string {
  const bedroomPrefix =
    params.bedrooms === undefined
      ? ""
      : params.bedrooms >= 6
        ? "6+ Bedroom "
        : `${params.bedrooms} Bedroom `;
  const typeLabel = type ? PROPERTY_TYPE_LABELS[type] : "Properties";
  return `${bedroomPrefix}${typeLabel} ${CATEGORY_PHRASE[params.category]}${locationPhrase(params)}`;
}

function searchBreadcrumbs(
  params: ListingSearchParams,
  type: PropertyTypeSlug | null,
): Breadcrumb[] {
  const breadcrumbs: Breadcrumb[] = [{ label: "Home", href: "/" }];
  let path = `/${params.category}`;
  breadcrumbs.push({ label: CATEGORY_LABEL[params.category], href: path });

  if (type) {
    path = `${path}/${type}`;
    breadcrumbs.push({ label: PROPERTY_TYPE_LABELS[type], href: path });
  }
  if (params.state) {
    path = `${path}/${params.state}`;
    breadcrumbs.push({ label: stateDisplay(params.state), href: path });
  }
  if (params.locality) {
    path = `${path}/${params.locality}`;
    breadcrumbs.push({ label: humanizeSlug(params.locality), href: path });
  }
  if (params.subLocality) {
    path = `${path}/${params.subLocality}`;
    breadcrumbs.push({ label: humanizeSlug(params.subLocality), href: path });
  }

  return breadcrumbs;
}

function searchFaqs(
  params: ListingSearchParams,
  type: PropertyTypeSlug | null,
  total: number,
  averagePrice: number | null,
): Array<{ question: string; answer: string }> {
  if (total === 0) {
    return [];
  }

  const typeLabel = type ? PROPERTY_TYPE_LABELS[type].toLowerCase() : "properties";
  const faqs = [
    {
      question: `How many ${typeLabel} are ${CATEGORY_PHRASE[params.category].toLowerCase()}${locationPhrase(params)}?`,
      answer: `${total} matching ${typeLabel} are available in the ChrisHomes catalog for this search.`,
    },
  ];

  if (averagePrice !== null) {
    faqs.push({
      question: `What is the average asking price${locationPhrase(params)}?`,
      answer: `Across the ${total} matching listings with a recorded price, the average asking price is ${compactNaira(averagePrice)}.`,
    });
  }

  return faqs;
}

function matchEntries(
  entries: CatalogEntry[],
  params: ListingSearchParams,
  type: PropertyTypeSlug | null,
): CatalogEntry[] {
  const wantedSubtype = params.subtype ?? null;
  const wantedPeriod = normalizePeriod(params.period);

  return entries.filter((entry) => {
    const detail = entry.record.detail;
    if (detail.category !== params.category) {
      return false;
    }
    if (type && recordType(entry) !== type) {
      return false;
    }
    if (wantedSubtype && recordSubtype(entry) !== wantedSubtype) {
      return false;
    }
    if (params.state && !matchesState(entry, params.state)) {
      return false;
    }
    if (params.locality && !matchesLocality(entry, params.locality)) {
      return false;
    }
    if (params.subLocality && !matchesSubLocality(entry, params.subLocality)) {
      return false;
    }
    if (params.bedrooms !== undefined) {
      const bedrooms = detail.bedrooms ?? 0;
      if (params.bedrooms >= 6 ? bedrooms < 6 : bedrooms !== params.bedrooms) {
        return false;
      }
    }
    if (params.minprice !== undefined && (detail.priceNgn ?? 0) < params.minprice) {
      return false;
    }
    if (params.maxprice !== undefined && (detail.priceNgn ?? 0) > params.maxprice) {
      return false;
    }
    if (wantedPeriod && normalizePeriod(detail.pricePeriod) !== wantedPeriod) {
      return false;
    }
    if (params.furnished === true && !entry.record.furnished) {
      return false;
    }
    if (params.serviced === true && !entry.record.serviced) {
      return false;
    }
    if (params.shared === true && !entry.record.shared) {
      return false;
    }
    if (!matchesKeywords(entry, params.keywords)) {
      return false;
    }
    if (!matchesRef(entry, params.ref)) {
      return false;
    }
    return true;
  });
}

export function searchCatalogListings(
  params: ListingSearchParams,
): ApiResult<ListingSearchResponse> {
  const resolved = resolveSearchFilters(params);
  if (!resolved.ok) {
    return resolved;
  }
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }

  const parsed = ListingSearchParamsSchema.safeParse(params);
  if (!parsed.success) {
    return invalid("Search parameters are invalid.");
  }
  const filters = parsed.data;
  const type = resolved.data.type;

  const matches = matchEntries(ds.data.entries, filters, type);
  matches.sort((left, right) => compareEntries(left, right, filters.sort ?? "newest"));

  const totalCount = matches.length;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / CATALOG_LISTING_PAGE_SIZE);
  const requestedPage = filters.page ?? 1;
  const currentPage = totalPages === 0 ? requestedPage : Math.min(requestedPage, totalPages);
  const start = (currentPage - 1) * CATALOG_LISTING_PAGE_SIZE;
  const items = matches
    .slice(start, start + CATALOG_LISTING_PAGE_SIZE)
    .map((entry) => summarize(entry.record.detail));

  const priced = matches
    .map((entry) => entry.record.detail.priceNgn)
    .filter((price): price is number => price !== null);
  const averagePrice =
    priced.length > 0
      ? Math.round(priced.reduce((sum, price) => sum + price, 0) / priced.length)
      : null;

  const response: ListingSearchResponse = {
    heading: searchHeading(filters, type),
    totalCount,
    currentPage,
    totalPages,
    hasNextPage: totalPages > 0 && currentPage < totalPages,
    hasPrevPage: currentPage > 1,
    breadcrumbs: searchBreadcrumbs(filters, type),
    items,
    faqs: searchFaqs(filters, type, totalCount, averagePrice),
    ...(averagePrice !== null ? { averagePriceDisplay: compactNaira(averagePrice) } : {}),
  };

  const validated = ListingSearchResponseSchema.safeParse(response);
  if (!validated.success) {
    return parseFailure("Catalog search response did not match the ChrisHomes contract.");
  }

  return { ok: true, data: validated.data, meta: ds.meta };
}

function similarProperties(
  ds: CatalogDataset,
  detail: PropertyDetail,
  limit = MAX_SIMILAR_PROPERTIES,
): PropertySummary[] {
  const info = parseRouteInfo(detail.slug, detail.id);
  const sameCategory = ds.entries.filter(
    (entry) =>
      entry.record.detail.id !== detail.id &&
      entry.record.detail.category === detail.category,
  );

  const tiers: CatalogEntry[][] = [
    sameCategory.filter(
      (entry) =>
        entry.info.state === info.state &&
        (entry.info.locality === info.locality ||
          entry.info.subLocality === info.subLocality),
    ),
    sameCategory.filter((entry) => entry.info.state === info.state),
    sameCategory,
  ];

  const seen = new Set<string>([detail.id]);
  const result: PropertySummary[] = [];
  for (const tier of tiers) {
    for (const entry of tier) {
      if (result.length >= limit) {
        break;
      }
      if (seen.has(entry.record.detail.id)) {
        continue;
      }
      seen.add(entry.record.detail.id);
      result.push(summarize(entry.record.detail));
    }
  }

  return result;
}

function findPropertyBySegments(
  ds: CatalogDataset,
  slugSegments: string[],
): CatalogEntry | null {
  const normalized = slugSegments.filter(Boolean);
  const segments = normalized[0] === "property" ? normalized.slice(1) : normalized;
  if (segments.length === 0) {
    return null;
  }

  const slug = segments.join("/");
  const exact = ds.entries.find((entry) => entry.record.detail.slug === slug);
  if (exact) {
    return exact;
  }

  const last = segments[segments.length - 1];
  const idMatch = DETAIL_ID_PATTERN.exec(last);
  const id = idMatch ? idMatch[1] : segments.length === 1 && /^\d+$/.test(last) ? last : null;
  if (!id) {
    return null;
  }

  return ds.entries.find((entry) => entry.record.detail.id === id) ?? null;
}

export function getCatalogPropertyDetail(
  slugSegments: string[],
): ApiResult<PropertyDetail> {
  if (
    !Array.isArray(slugSegments) ||
    slugSegments.length === 0 ||
    slugSegments.length > MAX_DETAIL_SEGMENTS
  ) {
    return invalid("A property slug is required.");
  }
  const segments = slugSegments
    .filter(Boolean)
    .map((segment) => (typeof segment === "string" ? segment.trim() : ""));
  const candidate = segments[0] === "property" ? segments.slice(1) : segments;
  if (
    candidate.length === 0 ||
    !candidate.every(
      (segment) => SAFE_SLUG_PATTERN.test(segment) || /^\d+$/.test(segment),
    )
  ) {
    return invalid("Property slug segments are invalid.");
  }
  if (candidate.length > 1 && !LISTING_CATEGORIES.has(candidate[0])) {
    return invalid("Unknown listing category.");
  }
  if (candidate.length === 1 && !/^\d+$/.test(candidate[0])) {
    return invalid("Unknown listing category.");
  }

  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }

  const entry = findPropertyBySegments(ds.data, candidate);
  if (!entry) {
    return notFound("Listing not found.");
  }

  const detail: PropertyDetail = {
    ...entry.record.detail,
    similarProperties: similarProperties(ds.data, entry.record.detail),
  };

  const validated = PropertyDetailSchema.safeParse(detail);
  if (!validated.success) {
    return parseFailure("Catalog listing did not match the ChrisHomes contract.");
  }

  return { ok: true, data: validated.data, meta: ds.meta };
}

export function getCatalogHomepageData(): ApiResult<HomepageData> {
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }
  return { ok: true, data: ds.data.homepage, meta: ds.meta };
}

function personStates(record: AgentDetail): string[] {
  const states = new Set<string>();

  const addLocation = (value: string | undefined): void => {
    for (const part of (value ?? "").split(",")) {
      const token = normalizeToken(part);
      if (token && isStateSlug(token)) {
        states.add(token);
      }
    }
  };

  addLocation(record.location);
  for (const listing of record.activeListings) {
    const token = normalizeToken(listing.state);
    if (token && isStateSlug(token)) {
      states.add(token);
    }
  }

  return [...states];
}

function personHaystack(record: AgentDetail): string {
  return [
    record.name,
    record.location,
    record.summary ?? "",
    record.listingCountText ?? "",
    record.about.join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

function toAgentSummary(record: AgentDetail): AgentSummary {
  return {
    id: record.id,
    slug: record.slug,
    role: record.role,
    name: record.name,
    logoUrl: record.logoUrl,
    location: record.location,
    verified: record.verified,
    listingCountText: record.listingCountText,
    summary: record.summary,
  };
}

function directoryResponse(
  file: CatalogPeopleFile,
  role: "agent" | "developer",
  query: DirectoryQuery,
  fetchedAt: string,
): ApiResult<AgentDirectoryResponse> {
  const parsed = DirectoryQuerySchema.safeParse(query);
  if (!parsed.success) {
    return invalid("Directory filters are invalid.");
  }
  const { q, state, page } = parsed.data;

  if (state !== undefined && !isStateSlug(state.trim().toLowerCase())) {
    return invalid("Unknown state.");
  }
  const stateSlug = state ? state.trim().toLowerCase() : null;
  const keywords = q?.trim().toLowerCase() ?? "";

  const matches = file.records.filter((record) => {
    if (stateSlug && !personStates(record).includes(stateSlug)) {
      return false;
    }
    if (keywords && !personHaystack(record).includes(keywords)) {
      return false;
    }
    return true;
  });

  const totalCount = matches.length;
  const totalPages =
    totalCount === 0 ? 0 : Math.ceil(totalCount / CATALOG_DIRECTORY_PAGE_SIZE);
  const requestedPage = page ?? 1;
  const currentPage = totalPages === 0 ? requestedPage : Math.min(requestedPage, totalPages);
  const start = (currentPage - 1) * CATALOG_DIRECTORY_PAGE_SIZE;

  const basePath = role === "developer" ? "/developers" : "/agents";
  const breadcrumbs: Breadcrumb[] = [{ label: "Home", href: "/" }];
  breadcrumbs.push({
    label: role === "developer" ? "Property Developers" : "Estate Agents",
    href: basePath,
  });
  if (stateSlug) {
    const href = `/${stateSlug}${basePath}`;
    breadcrumbs.push({ label: stateDisplay(stateSlug), href });
  }

  const heading = stateSlug
    ? `${file.directory.heading} in ${stateDisplay(stateSlug)}`
    : file.directory.heading;

  const response: AgentDirectoryResponse = {
    heading,
    totalCount,
    currentPage,
    totalPages,
    hasNextPage: totalPages > 0 && currentPage < totalPages,
    hasPrevPage: currentPage > 1,
    items: matches
      .slice(start, start + CATALOG_DIRECTORY_PAGE_SIZE)
      .map((record) => toAgentSummary(record)),
    featured: file.directory.featured.filter((summary) => summary.role === role),
    states: file.directory.states,
    breadcrumbs,
  };

  const validated = AgentDirectoryResponseSchema.safeParse(response);
  if (!validated.success) {
    return parseFailure("Catalog directory response did not match the ChrisHomes contract.");
  }

  return { ok: true, data: validated.data, meta: catalogMeta(fetchedAt) };
}

function findPerson(
  file: CatalogPeopleFile,
  slug: string,
): AgentDetail | null {
  const trimmed = typeof slug === "string" ? slug.trim() : "";
  if (!trimmed) {
    return null;
  }
  const exact = file.records.find((record) => record.slug === trimmed);
  if (exact) {
    return exact;
  }
  const idMatch = /-(\d+)$/.exec(trimmed) ?? /^(\d+)$/.exec(trimmed);
  if (!idMatch) {
    return null;
  }
  return file.records.find((record) => record.id === idMatch[1]) ?? null;
}

export function getCatalogAgentsDirectory(
  query: DirectoryQuery,
): ApiResult<AgentDirectoryResponse> {
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }
  return directoryResponse(ds.data.agents, "agent", query, ds.data.meta.capturedAt);
}

export function getCatalogDevelopersDirectory(
  query: DirectoryQuery,
): ApiResult<AgentDirectoryResponse> {
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }
  return directoryResponse(ds.data.developers, "developer", query, ds.data.meta.capturedAt);
}

export function getCatalogAgentProfile(slug: string): ApiResult<AgentDetail> {
  if (typeof slug !== "string" || !slug.trim()) {
    return invalid("A profile slug is required.");
  }
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }
  const record = findPerson(ds.data.agents, slug);
  if (!record) {
    return notFound("Profile not found.");
  }
  return { ok: true, data: record, meta: ds.meta };
}

export function getCatalogDeveloperProfile(slug: string): ApiResult<AgentDetail> {
  if (typeof slug !== "string" || !slug.trim()) {
    return invalid("A profile slug is required.");
  }
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }
  const record = findPerson(ds.data.developers, slug);
  if (!record) {
    return notFound("Profile not found.");
  }
  return { ok: true, data: record, meta: ds.meta };
}

export function getCatalogMarketTrends(metric?: string): ApiResult<MarketTrendData> {
  const slug = normalizeMarketTrendMetric(metric);
  if (!slug) {
    return invalid(
      "Unknown market trend metric. Expected one of: average-prices, demand-trends, diaspora-demand, affordability-gap, time-to-let-and-sell.",
    );
  }
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }
  const trend = ds.data.trends.find(
    (candidate) => candidate.metricSlug === slug,
  );
  if (!trend) {
    return notFound("Market trend data is not available in the catalog.");
  }
  return { ok: true, data: trend, meta: ds.meta };
}

export function getCatalogMarketReports(): ApiResult<MarketReportSummary[]> {
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }
  return { ok: true, data: ds.data.reports, meta: ds.meta };
}

function toGuideSummary(guide: AreaGuideDetail): AreaGuideSummary {
  return {
    slug: guide.slug,
    href: guide.href,
    name: guide.name,
    state: guide.state,
    excerpt: guide.excerpt,
    imageUrl: guide.imageUrl,
  };
}

export function getCatalogAreaGuidesIndex(): ApiResult<AreaGuideSummary[]> {
  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }
  return { ok: true, data: ds.data.guides.map(toGuideSummary), meta: ds.meta };
}

function guideListings(
  ds: CatalogDataset,
  segments: string[],
  limit = MAX_GUIDE_LISTINGS,
): PropertySummary[] {
  const stateSlug = normalizeToken(segments[0]);
  const areaSlug = normalizeToken(segments[1]);

  const inState = ds.entries.filter(
    (entry) => entry.info.state === stateSlug || normalizeToken(entry.record.detail.state) === stateSlug,
  );
  const inArea = inState.filter(
    (entry) =>
      entry.info.locality === areaSlug ||
      entry.info.subLocality === areaSlug ||
      normalizeToken(entry.record.detail.locality) === areaSlug,
  );

  const seen = new Set<string>();
  const listings: PropertySummary[] = [];
  for (const entry of [...inArea, ...inState]) {
    if (listings.length >= limit) {
      break;
    }
    if (seen.has(entry.record.detail.id)) {
      continue;
    }
    seen.add(entry.record.detail.id);
    listings.push(summarize(entry.record.detail));
  }
  return listings;
}

export function getCatalogAreaGuideDetail(
  slugParts: string[],
): ApiResult<AreaGuideDetail> {
  if (
    !Array.isArray(slugParts) ||
    slugParts.length < 2 ||
    slugParts.length > 3 ||
    !slugParts.every(
      (part) => typeof part === "string" && SAFE_SLUG_PATTERN.test(part.trim()),
    )
  ) {
    return invalid("An area guide requires 2–3 clean path segments.");
  }
  const segments = slugParts.map((part) => part.trim());
  if (!isStateSlug(segments[0])) {
    return invalid("Unknown state.");
  }

  const ds = dataset();
  if (!ds.ok) {
    return ds;
  }

  const slug = segments.join("/");
  const guide = ds.data.guides.find((candidate) => candidate.slug === slug);
  if (!guide) {
    return notFound("Area guide not found.");
  }

  return {
    ok: true,
    data: { ...guide, relatedListings: guideListings(ds.data, segments) },
    meta: ds.meta,
  };
}
