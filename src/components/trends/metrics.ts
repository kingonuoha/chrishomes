/**
 * Market-trend metric navigation. Slugs match the frozen backend contract
 * (`market-trends.ts`); unknown slugs are rejected by the route before a fetch.
 */
export interface MarketMetricTab {
  slug: string;
  label: string;
  href: string;
}

export const MARKET_METRIC_TABS: readonly MarketMetricTab[] = [
  { slug: "average-prices", label: "Average Prices", href: "/market-trends/average-prices" },
  { slug: "demand-trends", label: "Demand vs Supply", href: "/market-trends/demand-trends" },
  { slug: "diaspora-demand", label: "Diaspora Demand", href: "/market-trends/diaspora-demand" },
  {
    slug: "affordability-gap",
    label: "Affordability Gap",
    href: "/market-trends/affordability-gap",
  },
  {
    slug: "time-to-let-and-sell",
    label: "Time to Let & Sell",
    href: "/market-trends/time-to-let-and-sell",
  },
  { slug: "market-reports", label: "Quarterly Reports", href: "/market-reports" },
] as const;

export const DEFAULT_MARKET_METRIC = "average-prices";

const METRIC_SLUGS = new Set(
  MARKET_METRIC_TABS.filter((tab) => tab.slug !== "market-reports").map((tab) => tab.slug),
);

export function isMarketMetricSlug(value: string): boolean {
  return METRIC_SLUGS.has(value);
}

export function marketMetricLabel(slug: string): string {
  return MARKET_METRIC_TABS.find((tab) => tab.slug === slug)?.label ?? "Market trends";
}
