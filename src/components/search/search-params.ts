import type {
  ListingCategory,
  ListingSearchParams,
} from "@/types/property";

export type SearchQueryRecord = Record<string, string | string[] | undefined>;

export type SortOption = "newest" | "price-asc" | "price-desc";

export const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: "newest", label: "Default" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

export function readString(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

function readInteger(
  value: string | string[] | undefined,
  min: number,
  max: number,
): number | undefined {
  const raw = readString(value);
  if (!raw) return undefined;
  const numeric = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(numeric)) return undefined;
  const integer = Math.trunc(numeric);
  if (integer < min || integer > max) return undefined;
  return integer;
}

function readFlag(value: string | string[] | undefined): boolean | undefined {
  const raw = readString(value)?.toLowerCase();
  if (!raw) return undefined;
  return raw === "1" || raw === "true" || raw === "on" || raw === "yes" ? true : undefined;
}

function readText(value: string | string[] | undefined, maxLength: number): string | undefined {
  const raw = readString(value);
  if (!raw) return undefined;
  return raw.length > maxLength ? raw.slice(0, maxLength) : raw;
}

function readSort(value: string | string[] | undefined): SortOption | undefined {
  const raw = readString(value);
  return SORT_OPTIONS.find((option) => option.value === raw)?.value;
}

function readPage(value: string | string[] | undefined): number | undefined {
  return readInteger(value, 2, 200);
}

/**
 * Applies the allowlisted URL filters on top of the parsed category route.
 * `period` is deliberately never read or written: the upstream route 404s on it.
 */
export function applySearchFilters(
  base: ListingSearchParams,
  query: SearchQueryRecord,
): ListingSearchParams {
  const next: ListingSearchParams = { ...base };

  const bedrooms = readInteger(query.bedrooms, 1, 6);
  if (bedrooms !== undefined) next.bedrooms = bedrooms;

  const minprice = readInteger(query.minprice, 1, 1_000_000_000_000);
  const maxprice = readInteger(query.maxprice, 1, 1_000_000_000_000);
  if (maxprice !== undefined) next.maxprice = maxprice;
  if (minprice !== undefined && (maxprice === undefined || minprice <= maxprice)) {
    next.minprice = minprice;
  }

  const furnished = readFlag(query.furnished);
  if (furnished) next.furnished = true;
  const serviced = readFlag(query.serviced);
  if (serviced) next.serviced = true;
  const shared = readFlag(query.shared);
  if (shared) next.shared = true;

  const keywords = readText(query.keywords, 80);
  if (keywords) next.keywords = keywords;
  const ref = readText(query.ref, 40);
  if (ref) next.ref = ref;

  const sort = readSort(query.sort);
  if (sort) next.sort = sort;

  const page = readPage(query.page);
  if (page !== undefined) next.page = page;

  return next;
}

export interface SearchOverrides {
  type?: string | null;
  subtype?: string | null;
  state?: string | null;
  locality?: string | null;
  subLocality?: string | null;
  bedrooms?: number | null;
  minprice?: number | null;
  maxprice?: number | null;
  furnished?: boolean | null;
  serviced?: boolean | null;
  shared?: boolean | null;
  keywords?: string | null;
  ref?: string | null;
  sort?: SortOption | null;
  page?: number | null;
}

type DraftParams = { -readonly [K in keyof ListingSearchParams]?: ListingSearchParams[K] };

function assign<K extends keyof DraftParams>(draft: DraftParams, key: K, value: DraftParams[K] | null | undefined) {
  if (value === null || value === undefined) {
    delete draft[key];
    return;
  }
  draft[key] = value;
}

export function mergeSearchParams(
  base: ListingSearchParams,
  overrides: SearchOverrides,
): ListingSearchParams {
  const draft: DraftParams = { ...base };
  const has = (key: keyof SearchOverrides) => Object.prototype.hasOwnProperty.call(overrides, key);

  if (has("type")) assign(draft, "type", overrides.type);
  if (has("subtype")) assign(draft, "subtype", overrides.subtype);
  if (has("state")) assign(draft, "state", overrides.state);
  if (has("locality")) assign(draft, "locality", overrides.locality);
  if (has("subLocality")) assign(draft, "subLocality", overrides.subLocality);
  if (has("bedrooms")) assign(draft, "bedrooms", overrides.bedrooms);
  if (has("minprice")) assign(draft, "minprice", overrides.minprice);
  if (has("maxprice")) assign(draft, "maxprice", overrides.maxprice);
  if (has("furnished")) assign(draft, "furnished", overrides.furnished);
  if (has("serviced")) assign(draft, "serviced", overrides.serviced);
  if (has("shared")) assign(draft, "shared", overrides.shared);
  if (has("keywords")) assign(draft, "keywords", overrides.keywords);
  if (has("ref")) assign(draft, "ref", overrides.ref);
  if (has("sort")) assign(draft, "sort", overrides.sort);
  if (has("page")) assign(draft, "page", overrides.page);

  if (!draft.type) delete draft.subtype;
  if (!draft.state) {
    delete draft.locality;
    delete draft.subLocality;
  }
  if (!draft.locality) delete draft.subLocality;
  if (draft.minprice !== undefined && draft.maxprice !== undefined && draft.minprice > draft.maxprice) {
    delete draft.minprice;
  }
  delete draft.period;

  return draft as ListingSearchParams;
}

export function categoryPath(params: ListingSearchParams): string {
  const segments: string[] = [params.category];
  if (params.type) segments.push(params.type);
  if (params.type && params.subtype) segments.push(params.subtype);
  if (params.state) segments.push(params.state);
  if (params.state && params.locality) segments.push(params.locality);
  if (params.state && params.locality && params.subLocality) segments.push(params.subLocality);
  return `/${segments.join("/")}`;
}

/** Builds a clean, shareable search URL; omit or null an override to remove it. */
export function searchHref(
  base: ListingSearchParams,
  overrides: SearchOverrides = {},
): string {
  const params = mergeSearchParams(base, overrides);
  const search = new URLSearchParams();

  if (params.bedrooms !== undefined) search.set("bedrooms", String(params.bedrooms));
  if (params.minprice !== undefined) search.set("minprice", String(params.minprice));
  if (params.maxprice !== undefined) search.set("maxprice", String(params.maxprice));
  if (params.furnished) search.set("furnished", "1");
  if (params.serviced) search.set("serviced", "1");
  if (params.shared) search.set("shared", "1");
  if (params.keywords) search.set("keywords", params.keywords);
  if (params.ref) search.set("ref", params.ref);
  if (params.sort && params.sort !== "newest") search.set("sort", params.sort);
  if (params.page !== undefined && params.page > 1) search.set("page", String(params.page));

  const query = search.toString();
  return query ? `${categoryPath(params)}?${query}` : categoryPath(params);
}

export function categoryRootHref(category: ListingCategory): string {
  return `/${category}`;
}

export function categorySuffix(category: ListingCategory): string {
  if (category === "for-rent") return "for rent";
  if (category === "short-let") return "short let";
  return "for sale";
}

export function categoryPageLabel(category: ListingCategory): string {
  if (category === "for-rent") return "Properties for rent";
  if (category === "short-let") return "Short let properties";
  return "Properties for sale";
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-NG").format(value);
}

/** "victoria-island" → "Victoria Island" (labels only; never used in URLs). */
export function humanizeSlug(value: string): string {
  return value
    .split("-")
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(" ");
}
