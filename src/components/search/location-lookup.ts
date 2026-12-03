import type { LocationSuggestion } from "@/types/property";

function isSuggestion(value: unknown): value is LocationSuggestion {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.name === "string" &&
    typeof record.slug === "string" &&
    typeof record.stateName === "string" &&
    typeof record.stateSlug === "string" &&
    (record.type === "state" || record.type === "locality") &&
    typeof record.href === "string" &&
    record.href.startsWith("/for-sale/")
  );
}

/** Resolves free-typed location text through the local autocomplete API. */
export async function lookupLocation(query: string): Promise<LocationSuggestion | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  try {
    const response = await fetch(`/api/locations/autocomplete?q=${encodeURIComponent(trimmed)}`);
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    if (typeof payload !== "object" || payload === null) return null;
    const data = (payload as Record<string, unknown>).data;
    if (typeof data !== "object" || data === null) return null;
    const suggestions = (data as Record<string, unknown>).suggestions;
    if (!Array.isArray(suggestions)) return null;
    const first = suggestions.find(isSuggestion);
    return first ?? null;
  } catch {
    return null;
  }
}

export async function fetchLocationSuggestions(
  query: string,
  signal: AbortSignal,
): Promise<LocationSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const response = await fetch(`/api/locations/autocomplete?q=${encodeURIComponent(trimmed)}`, {
    signal,
  });
  if (!response.ok) return [];

  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null) return [];
  const data = (payload as Record<string, unknown>).data;
  if (typeof data !== "object" || data === null) return [];
  const suggestions = (data as Record<string, unknown>).suggestions;
  if (!Array.isArray(suggestions)) return [];
  return suggestions.filter(isSuggestion);
}

/** `["lagos", "lekki"]` for a locality, `["lagos"]` for a state. */
export function locationSegments(suggestion: LocationSuggestion): string[] {
  return suggestion.type === "locality"
    ? [suggestion.stateSlug, suggestion.slug]
    : [suggestion.stateSlug];
}

export function locationDisplayName(suggestion: LocationSuggestion): string {
  return suggestion.type === "locality"
    ? `${suggestion.name}, ${suggestion.stateName}`
    : suggestion.stateName;
}
