import type { ListingCategory } from "@/types/property";

export function listingCategorySuffix(category: ListingCategory): string {
  if (category === "for-rent") return "for rent";
  if (category === "short-let") return "short let";
  return "for sale";
}

export function listingCategoryLabel(property: {
  category: ListingCategory;
  propertyType?: string | null;
}): string {
  const type = property.propertyType?.trim();
  const suffix = listingCategorySuffix(property.category);
  return type ? `${type} ${suffix}` : `Property ${suffix}`;
}
