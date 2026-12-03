import type { Metadata } from "next";
import { CategorySearchView } from "@/components/search/CategorySearchView";
import type { SearchQueryRecord } from "@/components/search/search-params";
import { buildSearchMetadata } from "@/lib/seo/search";

export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<SearchQueryRecord>;
}

export async function generateMetadata({
  params,
  searchParams,
}: CategoryPageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return buildSearchMetadata({ category: "short-let", slug: slug ?? [], query });
}

export default async function ShortLetPage({ params, searchParams }: CategoryPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return <CategorySearchView category="short-let" slug={slug ?? []} searchParams={query} />;
}
