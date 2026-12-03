import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { MarketReportsPage } from "@/components/trends/MarketReportsView";
import { getMarketReports } from "@/lib/npc/parsers/market-trends";
import { buildMarketReportsMetadata, marketReportsJsonLd } from "@/lib/seo/trends";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return buildMarketReportsMetadata();
}

export default async function MarketReportsIndexPage() {
  const result = await getMarketReports();

  return (
    <>
      <JsonLd data={marketReportsJsonLd(result)} />
      <MarketReportsPage />
    </>
  );
}
