import type { ListingSearchParams } from "@/types/property";
import { apiResponse, invalidQuery } from "@/lib/npc/http";
import { searchListings } from "@/lib/npc/parsers/listings";

const STRING_KEYS = ["type", "subtype", "state", "locality", "subLocality", "period", "keywords", "ref"] as const;
const SORT_VALUES = new Set(["newest", "price-asc", "price-desc"]);

type NumberKey = "bedrooms" | "minprice" | "maxprice" | "page";

function numberParam(
  searchParams: URLSearchParams,
  key: NumberKey,
  integer: boolean,
): number | undefined | null {
  const raw = searchParams.get(key);
  if (raw === null || raw.trim() === "") {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  if (integer && !Number.isInteger(value)) {
    return null;
  }
  return value;
}

function booleanParam(
  searchParams: URLSearchParams,
  key: "furnished" | "serviced" | "shared",
): boolean | undefined | null {
  const raw = searchParams.get(key);
  if (raw === null || raw.trim() === "") {
    return undefined;
  }
  const value = raw.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(value)) {
    return true;
  }
  if (["0", "false", "no", "off"].includes(value)) {
    return false;
  }
  return null;
}

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category")?.trim();
  if (!category) {
    return apiResponse(invalidQuery("A listing category is required."));
  }
  if (!["for-sale", "for-rent", "short-let"].includes(category)) {
    return apiResponse(invalidQuery("Unknown listing category."));
  }

  const params: ListingSearchParams = {
    category: category as ListingSearchParams["category"],
  };

  for (const key of STRING_KEYS) {
    const value = searchParams.get(key)?.trim();
    if (value) {
      params[key] = value;
    }
  }

  const numbers: Array<[NumberKey, boolean]> = [
    ["bedrooms", true],
    ["minprice", false],
    ["maxprice", false],
    ["page", true],
  ];
  for (const [key, integer] of numbers) {
    const value = numberParam(searchParams, key, integer);
    if (value === null) {
      return apiResponse(invalidQuery(`Invalid numeric value for "${key}".`));
    }
    if (value !== undefined) {
      params[key] = value;
    }
  }

  for (const key of ["furnished", "serviced", "shared"] as const) {
    const value = booleanParam(searchParams, key);
    if (value === null) {
      return apiResponse(invalidQuery(`Invalid boolean value for "${key}".`));
    }
    if (value !== undefined) {
      params[key] = value;
    }
  }

  const sort = searchParams.get("sort")?.trim();
  if (sort) {
    if (!SORT_VALUES.has(sort)) {
      return apiResponse(invalidQuery("Unknown sort order."));
    }
    params.sort = sort as NonNullable<ListingSearchParams["sort"]>;
  }

  if (params.page !== undefined && params.page < 1) {
    return apiResponse(invalidQuery("Page must be a positive integer."));
  }

  const result = await searchListings(params);
  return apiResponse(result);
}
