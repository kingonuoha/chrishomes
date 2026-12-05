import type { ApiFailure, ApiResult } from "@/types/property";
import { REVALIDATE_SECONDS } from "@/lib/npc/client";

/**
 * Verified market-trend metric routes. Kept dependency-free so both the live
 * parser and the catalog engine can import it without a cycle.
 */
export const MARKET_TREND_METRIC_PATHS = {
  "average-prices": "/market-trends/average-prices",
  "demand-trends": "/market-trends/demand-trends/all-property",
  "diaspora-demand": "/market-trends/diaspora-demand",
  "affordability-gap": "/market-trends/affordability-gap",
  "time-to-let-and-sell": "/market-trends/time-to-let-and-sell",
} as const;

export type MarketTrendMetric = keyof typeof MARKET_TREND_METRIC_PATHS;

export const MARKET_TREND_METRICS = Object.keys(
  MARKET_TREND_METRIC_PATHS,
) as MarketTrendMetric[];

export const DEFAULT_MARKET_TREND_METRIC: MarketTrendMetric = "average-prices";

function invalid(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "INVALID_QUERY", message, retryable: false },
  };
}

/** Normalizes a metric query into one of the five supported slugs. */
export function normalizeMarketTrendMetric(metric?: string): MarketTrendMetric | null {
  const raw = typeof metric === "string" ? metric.trim().toLowerCase() : "";
  const slug = raw === "" ? DEFAULT_MARKET_TREND_METRIC : raw;
  return Object.prototype.hasOwnProperty.call(MARKET_TREND_METRIC_PATHS, slug)
    ? (slug as MarketTrendMetric)
    : null;
}

/** Resolves the documented metric slug to its verified upstream route. */
export function resolveMarketTrendMetric(metric?: string): ApiResult<string> {
  const slug = normalizeMarketTrendMetric(metric);
  if (!slug) {
    const raw = typeof metric === "string" ? metric.trim().toLowerCase() : "";
    return invalid(
      `Unknown market trend metric. Expected one of: ${MARKET_TREND_METRICS.join(", ")}.${
        raw ? ` Received "${raw}".` : ""
      }`,
    );
  }

  return {
    ok: true,
    data: MARKET_TREND_METRIC_PATHS[slug],
    meta: {
      source: "live",
      fetchedAt: new Date().toISOString(),
      revalidateSeconds: REVALIDATE_SECONDS.marketTrends,
      upstreamPath: MARKET_TREND_METRIC_PATHS[slug],
    },
  };
}
