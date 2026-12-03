import type { ListingCategory } from "@/types/property";
import { LOCALITY_TAXONOMY, STATE_TAXONOMY } from "@/lib/npc/locations";
import { propertyTypeOptions } from "@/components/search/property-types";

/**
 * Native request form options (`D-008`). Built on the server from the curated
 * Nigerian location taxonomy and the frozen property-type contract; nothing is
 * fetched from the auth-gated upstream `/requests` flow.
 */

export type RequestCategory = "buy" | "rent" | "short-let";

export interface RequestSelectOption {
  value: string;
  label: string;
}

export interface RequestCategoryOption {
  value: RequestCategory;
  label: string;
  hint: string;
}

export interface RequestLocalityOption extends RequestSelectOption {
  state: string;
}

export interface RequestFormOptions {
  categories: RequestCategoryOption[];
  propertyTypes: Record<RequestCategory, RequestSelectOption[]>;
  states: RequestSelectOption[];
  localities: RequestLocalityOption[];
}

const CATEGORY_LISTING: Readonly<Record<RequestCategory, ListingCategory>> = {
  buy: "for-sale",
  rent: "for-rent",
  "short-let": "short-let",
};

const CATEGORY_META: ReadonlyArray<Omit<RequestCategoryOption, "value">> = [
  { label: "Buy", hint: "Purchase a home or land" },
  { label: "Rent", hint: "Find a rental home" },
  { label: "Short Let", hint: "A furnished stay" },
];

const REQUEST_CATEGORIES: readonly RequestCategory[] = ["buy", "rent", "short-let"];

function typesForCategory(category: RequestCategory): RequestSelectOption[] {
  const listingCategory = CATEGORY_LISTING[category];
  const options = propertyTypeOptions(listingCategory);
  /* Short-let has no typed upstream routes, so the request brief reuses the sale taxonomy. */
  const resolved = options.length > 0 ? options : propertyTypeOptions("for-sale");
  return resolved.map((option) => ({ value: option.value, label: option.label }));
}

export function buildRequestFormOptions(): RequestFormOptions {
  return {
    categories: REQUEST_CATEGORIES.map((value, index) => ({
      value,
      ...CATEGORY_META[index],
    })),
    propertyTypes: {
      buy: typesForCategory("buy"),
      rent: typesForCategory("rent"),
      "short-let": typesForCategory("short-let"),
    },
    states: STATE_TAXONOMY.map((state) => ({ value: state.slug, label: state.name })),
    localities: LOCALITY_TAXONOMY.map((locality) => ({
      value: locality.slug,
      label: locality.name,
      state: locality.stateSlug,
    })),
  };
}
