import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { MarketTrendsPage } from "@/components/trends/MarketTrendsView";
import { getMarketTrends } from "@/lib/npc/parsers/market-trends";
import { buildMarketTrendsMetadata, marketTrendsJsonLd } from "@/lib/seo/trends";

export const dynamic = "force-dynamic";

interface MarketTrendMetricPageProps {
  params: Promise<{ metric: string }>;
}

export async function generateMetadata({
  params,
}: MarketTrendMetricPageProps): Promise<Metadata> {
  const { metric } = await params;
  return buildMarketTrendsMetadata(metric);
}

export default async function MarketTrendMetricPage({ params }: MarketTrendMetricPageProps) {
  const { metric } = await params;
  const result = await getMarketTrends(metric);

  return (
    <>
      <JsonLd data={marketTrendsJsonLd(result, metric)} />
      <MarketTrendsPage metric={metric} />
    </>
  );
}
