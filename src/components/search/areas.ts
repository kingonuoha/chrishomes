import type { ListingSearchParams, PropertySummary } from "@/types/property";
import { findLocality, findState, slugifyLocation } from "@/lib/npc/locations";
import { humanizeSlug, searchHref } from "./search-params";

export interface AreaChip {
  label: string;
  href: string;
}

const STREET_WORDS =
  /\b(street|road|avenue|close|crescent|expressway|drive|lane|boulevard|way|estate)\b/i;

/**
 * Derives "browse by area" chips from the sub-locality segment of live result
 * addresses. Nothing is invented: no listings, no chips.
 */
export function deriveAreaChips(
  items: PropertySummary[],
  base: ListingSearchParams,
  limit = 19,
): AreaChip[] {
  if (!base.state || !base.locality) return [];

  const stateName = findState(base.state)?.name ?? humanizeSlug(base.state);
  const localityName =
    findLocality(base.state, base.locality)?.name ?? humanizeSlug(base.locality);

  const seen = new Map<string, string>();

  for (const item of items) {
    const parts = item.locationText
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length < 3) continue;

    const last = parts[parts.length - 1];
    const parent = parts[parts.length - 2];
    if (last.toLowerCase() !== stateName.toLowerCase()) continue;
    if (parent.toLowerCase() !== localityName.toLowerCase()) continue;

    const area = parts.slice(0, -2).join(", ").trim();
    if (!area || area.length > 28) continue;
    if (area.includes(",")) continue;
    if (area.toLowerCase() === localityName.toLowerCase()) continue;
    if (STREET_WORDS.test(area)) continue;

    const slug = slugifyLocation(area);
    if (!slug || seen.has(slug)) continue;
    seen.set(slug, area);
  }

  return [...seen.entries()].slice(0, limit).map(([slug, label]) => ({
    label,
    href: searchHref(base, { subLocality: slug, page: null }),
  }));
}
