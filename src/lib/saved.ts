import type { ListingCategory, PropertySummary } from "@/types/property";

export const SAVED_STORAGE_KEY = "chrishomes-saved";
export const SAVED_MAX_ITEMS = 200;
const SAVED_PAYLOAD_VERSION = 1;

export type SavedProperty = Pick<
  PropertySummary,
  | "id"
  | "slug"
  | "href"
  | "title"
  | "priceDisplay"
  | "locationText"
  | "thumbnailUrl"
  | "category"
> & {
  savedAt: string;
};

interface SavedPayload {
  v: number;
  items: SavedProperty[];
}

const LISTING_CATEGORIES: readonly ListingCategory[] = ["for-sale", "for-rent", "short-let"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isListingCategory(value: unknown): value is ListingCategory {
  return typeof value === "string" && (LISTING_CATEGORIES as readonly string[]).includes(value);
}

function toSavedProperty(value: unknown): SavedProperty | null {
  if (!isRecord(value)) return null;

  const { id, slug, href, title, priceDisplay, locationText, thumbnailUrl, category, savedAt } =
    value;

  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(slug) ||
    !isNonEmptyString(href) ||
    !isNonEmptyString(title) ||
    typeof priceDisplay !== "string" ||
    typeof locationText !== "string" ||
    (thumbnailUrl !== null && typeof thumbnailUrl !== "string") ||
    !isListingCategory(category) ||
    !isNonEmptyString(savedAt)
  ) {
    return null;
  }

  if (Number.isNaN(Date.parse(savedAt))) return null;

  return {
    id,
    slug,
    href,
    title,
    priceDisplay,
    locationText,
    thumbnailUrl,
    category,
    savedAt,
  };
}

function dedupeById(items: SavedProperty[]): SavedProperty[] {
  const seen = new Set<string>();
  const result: SavedProperty[] = [];

  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
    if (result.length >= SAVED_MAX_ITEMS) break;
  }

  return result;
}

/** Parse a raw localStorage value; malformed entries are discarded, never thrown. */
export function parseSavedPayload(raw: string | null): SavedProperty[] {
  if (!raw) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  // Versioned payload: { v: 1, items: [...] }
  if (isRecord(parsed) && Array.isArray(parsed.items)) {
    const items = parsed.items
      .map(toSavedProperty)
      .filter((item): item is SavedProperty => item !== null);
    return dedupeById(items);
  }

  // Backward-compatible read for a bare array payload.
  if (Array.isArray(parsed)) {
    const items = parsed
      .map(toSavedProperty)
      .filter((item): item is SavedProperty => item !== null);
    return dedupeById(items);
  }

  return [];
}

export function serializeSavedPayload(items: SavedProperty[]): string {
  const payload: SavedPayload = {
    v: SAVED_PAYLOAD_VERSION,
    items: dedupeById(items),
  };
  return JSON.stringify(payload);
}

export function createSavedProperty(property: PropertySummary): SavedProperty {
  return {
    id: property.id,
    slug: property.slug,
    href: property.href,
    title: property.title,
    priceDisplay: property.priceDisplay,
    locationText: property.locationText,
    thumbnailUrl: property.thumbnailUrl,
    category: property.category,
    savedAt: new Date().toISOString(),
  };
}
