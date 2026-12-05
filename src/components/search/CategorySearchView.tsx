import Link from "next/link";
import { SearchX } from "lucide-react";
import type { ListingCategory } from "@/types/property";
import { parseCategoryRoute, searchListings } from "@/lib/npc/parsers/listings";
import { JsonLd } from "@/components/seo/JsonLd";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { searchPageJsonLd } from "@/lib/seo/search";
import { SearchResultsView } from "./SearchResultsView";
import { applySearchFilters, categoryPageLabel, type SearchQueryRecord } from "./search-params";

export interface CategorySearchViewProps {
  category: ListingCategory;
  slug: string[];
  searchParams: SearchQueryRecord;
}

export async function CategorySearchView({ category, slug, searchParams }: CategorySearchViewProps) {
  const resolved = parseCategoryRoute(category, slug);

  if (resolved.invalid) {
    return (
      <section className="container-page py-14">
        <div className="mx-auto max-w-2xl">
          <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
            Search not recognised
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            That location or property type is not part of the ChrisHomes search directory. Start
            again from a valid category.
          </p>
          <EmptyState
            icon={SearchX}
            title="This search path is not valid"
            description="Check the address for typos, or browse the full category instead."
            action={
              <Link href={`/${category}`} className={buttonStyles({ variant: "primary" })}>
                Browse {categoryPageLabel(category).toLowerCase()}
              </Link>
            }
            className="mt-6"
          />
        </div>
      </section>
    );
  }

  const params = applySearchFilters(resolved.params, searchParams);
  const result = await searchListings(params);

  if (!result.ok) {
    return (
      <section className="container-page py-14">
        <div className="mx-auto max-w-2xl space-y-6">
          <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
            {categoryPageLabel(category)}
          </h1>
          <UpstreamErrorState failure={result} />
        </div>
      </section>
    );
  }

  return (
    <>
      <JsonLd data={searchPageJsonLd({ params, result: result.data })} />
      <SearchResultsView
        category={category}
        params={params}
        result={result.data}
        source={result.meta.source}
      />
    </>
  );
}
