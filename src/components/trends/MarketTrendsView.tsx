import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  Database,
  FileText,
  Table2,
} from "lucide-react";
import type { ApiFailure, MarketTrendData } from "@/types/property";
import { getMarketTrends } from "@/lib/npc/parsers/market-trends";
import { FaqAccordion } from "@/components/info/FaqAccordion";
import { EmptyState } from "@/components/ui/empty-state";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { IndexCards } from "./IndexCards";
import { MetricTabs } from "./MetricTabs";
import { SubscribeButton } from "./Subscribe";
import { TrendChart } from "./TrendChart";
import { TrendTable } from "./TrendTable";
import {
  DEFAULT_MARKET_METRIC,
  isMarketMetricSlug,
  marketMetricLabel,
} from "./metrics";

export interface MarketTrendsPageProps {
  metric?: string;
}

function isFaqTable(table: MarketTrendData["tables"][number]): boolean {
  const headers = table.headers.map((header) => header.trim().toLowerCase());
  return (
    headers.length === 2 &&
    headers[0].includes("question") &&
    headers[1].includes("answer")
  );
}

function TrendsHero({ data }: { data: MarketTrendData }) {
  return (
    <section className="relative overflow-hidden bg-forest text-forest-foreground">
      <div
        className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 left-1/4 size-80 rounded-full bg-accent/10 blur-3xl"
        aria-hidden="true"
      />
      <div className="container-page relative py-10 lg:py-16">
        <p className="inline-flex items-center rounded-full border border-forest-foreground/20 bg-forest-foreground/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-forest-muted">
          Market Trends · Monthly index
        </p>
        <h1 className="mt-4 max-w-4xl font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-forest-foreground sm:text-[2.5rem] lg:text-[3.25rem]">
          {data.title || "ChrisHomes market trends"}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-[1.7] text-forest-muted lg:text-base">
          Monthly asking prices, search demand, and affordability across Nigeria — built from live
          listings published by estate agents and property developers on ChrisHomes.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-forest-muted">
          {data.periodLabel ? (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              Latest release: <span className="text-forest-foreground">{data.periodLabel}</span>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            <Database className="size-3.5" aria-hidden="true" />
            Live listing data
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
          <a href="#methodology" className="text-forest-foreground underline-offset-4 hover:underline">
            Methodology
          </a>
          <Link
            href="/market-reports"
            className="text-forest-foreground underline-offset-4 hover:underline"
          >
            Quarterly reports
          </Link>
          <SubscribeButton />
        </div>
      </div>
    </section>
  );
}

function TrendsErrorView({ title, failure }: { title: string; failure: ApiFailure }) {
  return (
    <div className="bg-background">
      <section className="bg-forest text-forest-foreground">
        <div className="container-page py-10 lg:py-14">
          <p className="inline-flex items-center rounded-full border border-forest-foreground/20 bg-forest-foreground/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-forest-muted">
            Market Trends · Monthly index
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-[2rem] font-bold leading-[1.1] tracking-[-0.025em] text-forest-foreground lg:text-[2.75rem]">
            {title}
          </h1>
        </div>
      </section>
      <div className="container-page py-10">
        <UpstreamErrorState
          failure={failure}
          title="We couldn’t load live market data"
          description="The live market-trends feed did not respond. Retry to load the latest release."
        />
      </div>
    </div>
  );
}

async function loadTrends(metric: string) {
  const result = await getMarketTrends(metric);
  if (!result.ok && result.error.code === "NOT_FOUND") {
    notFound();
  }
  return result;
}

/**
 * Shared live page for `/market-trends` and `/market-trends/[metric]`.
 * Invalid metric slugs are rejected before any upstream request.
 */
export async function MarketTrendsPage({ metric = DEFAULT_MARKET_METRIC }: MarketTrendsPageProps) {
  if (!isMarketMetricSlug(metric)) {
    notFound();
  }

  const result = await loadTrends(metric);

  if (!result.ok) {
    return <TrendsErrorView title={marketMetricLabel(metric)} failure={result} />;
  }

  const data = result.data;
  const returnedMetric = data.metricSlug.split("/")[0];
  const activeMetric = isMarketMetricSlug(returnedMetric) ? returnedMetric : metric;
  const faqTable = data.tables.find(isFaqTable);
  const tables = data.tables.filter((table) => !isFaqTable(table));
  const faqItems =
    faqTable?.rows
      .filter((row) => row[0]?.trim() && row[1]?.trim())
      .map((row) => ({ question: row[0].trim(), answer: row[1].trim() })) ?? [];
  const chartPoints = data.chartSeries.filter((point) => Number.isFinite(point.value));
  // A chart needs at least two real points and a published table behind it.
  const hasChart = tables.length > 0 && chartPoints.length >= 2;

  return (
    <div className="bg-background">
      <TrendsHero data={data} />
      <MetricTabs activeSlug={activeMetric} />

      <div className="container-page py-7 lg:py-10">
        <IndexCards data={data} className="mb-7" />

        {data.summaryParagraphs.length > 0 ? (
          <section className="mb-7 max-w-3xl">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-foreground sm:text-2xl">
              <FileText className="size-5 text-primary" aria-hidden="true" />
              This month’s release
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-[1.75] text-muted-foreground lg:text-[15px]">
              {data.summaryParagraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </section>
        ) : null}

        {hasChart ? (
          <section className="mb-7 rounded-xl border border-border bg-card p-4 shadow-sm lg:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
                <BarChart3 className="size-5 text-primary" aria-hidden="true" />
                Chart
              </h2>
              {data.periodLabel ? (
                <p className="text-xs font-medium text-muted-foreground">{data.periodLabel}</p>
              ) : null}
            </div>
            <TrendChart data={data} className="mt-4" />
          </section>
        ) : null}

        {tables.length > 0 ? (
          <div className="space-y-7">
            {tables.map((table, index) => {
              const caption = table.caption.trim() || `Market data ${index + 1}`;

              return (
                <section key={`${caption}-${index}`}>
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground lg:text-xl">
                    <Table2 className="size-5 text-primary" aria-hidden="true" />
                    {caption}
                  </h2>
                  <TrendTable table={table} className="mt-3" />
                </section>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={Table2}
            title="No tabular data published for this period"
            description="This release currently publishes a summary only. Tables appear here when the source publishes them for the next period."
          />
        )}

        {faqItems.length > 0 ? (
          <section className="mt-10">
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Questions this report answers
            </h2>
            <FaqAccordion items={faqItems} className="mt-4" />
          </section>
        ) : null}

        <section id="methodology" className="mt-10 scroll-mt-28 rounded-xl border border-border bg-card p-5 shadow-sm lg:p-6">
          <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
            How we measure this data.
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-[1.75] text-muted-foreground">
            <p>
              ChrisHomes market trends summarise the asking prices and listing activity of
              properties published by estate agents and property developers on ChrisHomes. Figures
              describe asking prices, not completed sale or lease prices.
            </p>
            <p>
              Coverage varies by state, property type, and the number of live listings in each
              period. A small sample can move a median sharply, so compare the table alongside the
              chart and confirm any specific property with its listing company.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
