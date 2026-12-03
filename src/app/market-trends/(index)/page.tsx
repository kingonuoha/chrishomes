import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { MarketTrendsPage } from "@/components/trends/MarketTrendsView";
import { getMarketTrends } from "@/lib/npc/parsers/market-trends";
import { buildMarketTrendsMetadata, marketTrendsJsonLd } from "@/lib/seo/trends";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return buildMarketTrendsMetadata();
}

export default async function MarketTrendsIndexPage() {
  const result = await getMarketTrends();

  return (
    <>
      <JsonLd data={marketTrendsJsonLd(result)} />
      <MarketTrendsPage />
    </>
  );
}
