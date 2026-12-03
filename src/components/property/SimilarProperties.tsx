import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ListingCategory, PropertySummary } from "@/types/property";
import { PropertyCard } from "./PropertyCard";

export interface SimilarPropertiesProps {
  properties: PropertySummary[];
  heading: string;
  subheading?: string;
  seeAllHref?: string | null;
  category: ListingCategory;
}

export function SimilarProperties({
  properties,
  heading,
  subheading,
  seeAllHref,
  category,
}: SimilarPropertiesProps) {
  if (properties.length === 0) return null;

  return (
    <section aria-labelledby="similar-properties-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="similar-properties-heading"
            className="font-display text-xl font-bold text-foreground sm:text-2xl"
          >
            {heading}
          </h2>
          {subheading ? <p className="mt-1 text-sm text-muted-foreground">{subheading}</p> : null}
        </div>
        {seeAllHref ? (
          <Link
            href={seeAllHref}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            See all
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {properties.slice(0, 6).map((property) => (
          <PropertyCard
            key={`${category}:${property.id}`}
            property={property}
            variant="vertical"
          />
        ))}
      </div>
    </section>
  );
}
