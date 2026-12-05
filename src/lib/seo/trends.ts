import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type {
  ApiResult,
  MarketReportSummary,
  MarketTrendData,
} from "@/types/property";
import { getMarketReports, getMarketTrends } from "@/lib/npc/parsers/market-trends";
import { scrubBrandText } from "@/lib/npc/sanitize";
import {
  isMarketMetricSlug,
  marketMetricLabel,
} from "@/components/trends/metrics";
import {
  articleJsonLd,
  breadcrumbJsonLd,
  collectionPageJsonLd,
  dataCatalogJsonLd,
  datasetJsonLd,
  itemListJsonLd,
  type BreadcrumbInput,
  type JsonLdObject,
} from "./jsonld";
import { buildMetadata } from "./metadata";

/**
 * SEO for `/market-trends`, `/market-trends/[metric]`, `/market-reports` and
 * `/market-reports/[slug]`.
 *
 * Everything here describes content the page renders: the H1, the release
 * period, the summary paragraphs and the semantic tables. No dataset, period or
 * report body is invented, and every URL resolves on `siteConfig.url`.
 *
 * Indexation: the live index and every valid metric are `index, follow`; a
 * failed loader keeps the page's retry state and marks the response `noindex`.
 */

/** Raw title budget: ` | ChrisHomes` adds 12 chars, keeping totals ≤ 60. */
const MAX_RAW_TITLE_LENGTH = 47;

const MAX_REPORT_TITLE_LENGTH = 60;

/** Meta description budget (PRD: 120–160 chars). */
const MAX_DESCRIPTION_LENGTH = 160;

/** Below this, the brand-safe fallback sentence is appended. */
const MIN_DESCRIPTION_LENGTH = 140;

const MAX_BREADCRUMB_LABEL_LENGTH = 70;

const MAX_REPORT_SUMMARY_LENGTH = 220;

const MARKET_TRENDS_PATH = "/market-trends";
const MARKET_REPORTS_PATH = "/market-reports";

/** Fixed hub title: the index must not duplicate the default metric's title. */
const MARKET_TRENDS_TITLE = "Nigeria Property Market Trends";

/** Hub description: names every index and the quarterly reports. */
const MARKET_TRENDS_DESCRIPTION =
  "ChrisHomes property market trends for Nigeria — average prices, demand versus supply, diaspora demand, affordability, time to let and quarterly reports.";

const MARKET_REPORTS_TITLE = "Quarterly Property Market Reports";

const MARKET_REPORTS_DESCRIPTION =
  "Read ChrisHomes quarterly property market reports for Nigeria — median asking prices, rental yields and the areas where demand is moving fastest.";

const TRENDS_DESCRIPTION_TAIL =
  "Built from the listings estate agents and property developers publish on ChrisHomes.";

const REPORT_DESCRIPTION_TAIL =
  "Read the headline figures for this Nigerian property market report on ChrisHomes, with links to the live market trends tables behind the release.";

function clampWords(value: string, max: number): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) {
    return text;
  }
  const sliced = text.slice(0, max);
  const boundary = sliced.lastIndexOf(" ");
  return (boundary > 0 ? sliced.slice(0, boundary) : sliced).replace(/[\s,;:.-]+$/, "");
}

/** Prefers a clean sentence boundary, then falls back to a word boundary. */
function clampDescription(value: string, max: number = MAX_DESCRIPTION_LENGTH): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) {
    return text;
  }
  const window = text.slice(0, max + 1);
  const sentenceEnd = Math.max(
    window.lastIndexOf(". "),
    window.lastIndexOf("! "),
    window.lastIndexOf("? "),
  );
  if (sentenceEnd >= 100 && sentenceEnd < max) {
    return window.slice(0, sentenceEnd + 1).trim();
  }
  return clampWords(text, max);
}

/** Upstream copy ships only after brand scrubbing (D-010). */
function clean(value: string | null | undefined): string {
  if (typeof value !== "string") {
    return "";
  }
  return scrubBrandText(value).replace(/\s+/g, " ").trim();
}

/**
 * Removes an embedded ChrisHomes brand token so the layout template never
 * doubles it (e.g. "Property enquiries from abroad, ChrisHomes").
 */
function withoutBrand(value: string): string {
  return value
    .replace(/\bChrisHomes\b/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:!?–—-]+/, "")
    .replace(/[\s,;:!?–—-]+$/, "")
    .trim();
}

function pickDescription(candidates: readonly string[], fallback: string): string {
  for (const candidate of candidates) {
    const text = clampDescription(candidate);
    if (text.length >= MIN_DESCRIPTION_LENGTH) {
      return text;
    }
  }
  return clampDescription(fallback);
}

function trendsPath(metric?: string): string {
  return metric ? `${MARKET_TRENDS_PATH}/${metric}` : MARKET_TRENDS_PATH;
}

function trendsFallbackDescription(metric?: string): string {
  const subject = metric ? `${marketMetricLabel(metric)} data` : "property market trends";

  return `Live ${subject} for Nigeria, built from the live listings estate agents and property developers publish on ChrisHomes. Updated monthly.`;
}

function trendsTitle(data: MarketTrendData, metric?: string): string {
  if (!metric) {
    return MARKET_TRENDS_TITLE;
  }

  const raw = clampWords(
    withoutBrand(clean(data.title)).replace(/[\s.,;:!?]+$/, ""),
    MAX_RAW_TITLE_LENGTH,
  );
  return raw || fallbackTrendsTitle(metric);
}

/** `DataCatalog` name: the page's data-derived H1, independent of `<title>`. */
function catalogName(data: MarketTrendData): string {
  return (
    clampWords(withoutBrand(clean(data.title)), MAX_RAW_TITLE_LENGTH) ||
    MARKET_TRENDS_TITLE
  );
}

function fallbackTrendsTitle(metric?: string): string {
  if (!metric) {
    return MARKET_TRENDS_TITLE;
  }
  return clampWords(`${marketMetricLabel(metric)} — Market Trends`, MAX_RAW_TITLE_LENGTH);
}

function trendsDescription(data: MarketTrendData, metric?: string): string {
  const period = clean(data.periodLabel);
  const summary = clean(data.summaryParagraphs[0]);
  const periodLead = period ? `Latest release: ${period}.` : "";
  const fallback = trendsFallbackDescription(metric);

  return pickDescription(
    [
      summary,
      [periodLead, summary].filter(Boolean).join(" "),
      [periodLead, summary, TRENDS_DESCRIPTION_TAIL].filter(Boolean).join(" "),
      fallback,
    ],
    fallback,
  );
}

function fallbackTrendsMetadata(metric?: string): Metadata {
  return buildMetadata({
    title: fallbackTrendsTitle(metric),
    description: trendsFallbackDescription(metric),
    path: trendsPath(metric),
    noindex: true,
  });
}

/**
 * Metadata for `/market-trends` (no metric) and `/market-trends/[metric]`.
 * Unknown metric slugs 404 before any upstream request; a failed feed returns
 * `noindex` metadata while the page renders its own retry state.
 */
export async function buildMarketTrendsMetadata(metric?: string): Promise<Metadata> {
  if (metric !== undefined && !isMarketMetricSlug(metric)) {
    notFound();
  }

  const result = await getMarketTrends(metric);

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") {
      notFound();
    }
    return fallbackTrendsMetadata(metric);
  }

  return buildMetadata({
    title: trendsTitle(result.data, metric),
    description: metric
      ? trendsDescription(result.data, metric)
      : MARKET_TRENDS_DESCRIPTION,
    path: trendsPath(metric),
  });
}

/** Mirrors `MarketTrendsView`: the Q&A table renders as an accordion, not data. */
function isFaqTable(table: MarketTrendData["tables"][number]): boolean {
  const headers = table.headers.map((header) => header.trim().toLowerCase());
  return headers.length === 2 && headers[0].includes("question") && headers[1].includes("answer");
}

/** Home → Market Trends (→ metric). */
function trendsCrumbs(metric?: string): BreadcrumbInput[] {
  const trail: BreadcrumbInput[] = [
    { label: "Home", href: "/" },
    { label: "Market Trends", href: MARKET_TRENDS_PATH },
  ];
  if (metric) {
    trail.push({ label: marketMetricLabel(metric), href: trendsPath(metric) });
  }
  return trail;
}

/**
 * `DataCatalog` + one `Dataset` per visible table + `BreadcrumbList`.
 * FAQ tables are excluded (they render as Q&A), and no `Dataset` is emitted
 * when the release publishes a summary only.
 */
export function marketTrendsJsonLd(
  result: ApiResult<MarketTrendData>,
  metric?: string,
): JsonLdObject[] {
  if (!result.ok) {
    return [];
  }

  const data = result.data;
  const path = trendsPath(metric);
  const periodLabel = clean(data.periodLabel);
  const tables = data.tables.filter((table) => !isFaqTable(table));

  const datasets = tables.map((table, index) => {
    const caption = clean(table.caption) || `Market data ${index + 1}`;
    return {
      caption,
      index: index + 1,
      headers: table.headers,
    };
  });

  const schema: JsonLdObject[] = [
    dataCatalogJsonLd({
      name: catalogName(data),
      description: trendsDescription(data, metric),
      path,
      datasets: datasets.map((dataset) => ({
        name: dataset.caption,
        path,
        index: dataset.index,
      })),
    }),
  ];

  for (const dataset of datasets) {
    const captionAlreadyNamesPeriod =
      periodLabel.length > 0 &&
      dataset.caption.toLowerCase().includes(periodLabel.toLowerCase());
    const periodSuffix = periodLabel && !captionAlreadyNamesPeriod ? ` — ${periodLabel}` : "";

    schema.push(
      datasetJsonLd({
        name: dataset.caption,
        description: `${dataset.caption}${periodSuffix}. Published by ChrisHomes from live listing data.`,
        path,
        index: dataset.index,
        periodLabel,
        headers: dataset.headers,
      }),
    );
  }

  schema.push(breadcrumbJsonLd(trendsCrumbs(metric)));
  return schema;
}

function reportPath(slug: string): string {
  return `${MARKET_REPORTS_PATH}/${slug}`;
}

function findReport(
  reports: readonly MarketReportSummary[],
  slug: string,
): MarketReportSummary | null {
  if (!slug) {
    return null;
  }
  return (
    reports.find(
      (report) => report.slug === slug || report.href.endsWith(`/${slug}`),
    ) ?? null
  );
}

function reportTitle(report: MarketReportSummary): string {
  const title = clampWords(
    withoutBrand(clean(report.title)).replace(/[\s.,;:!?]+$/, ""),
    MAX_REPORT_TITLE_LENGTH,
  );
  return title || "Market Report";
}

function reportDescription(report: MarketReportSummary): string {
  const period = clean(report.periodLabel);
  const summary = clampWords(clean(report.summary), MAX_REPORT_SUMMARY_LENGTH);
  const headline = [period, summary].filter(Boolean).join(" — ");

  return pickDescription([headline, REPORT_DESCRIPTION_TAIL], REPORT_DESCRIPTION_TAIL);
}

function fallbackReportMetadata(slug: string): Metadata {
  const safeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug) ? slug : "";

  return buildMetadata({
    title: "Market Report",
    description: REPORT_DESCRIPTION_TAIL,
    path: safeSlug ? reportPath(safeSlug) : MARKET_REPORTS_PATH,
    noindex: true,
  });
}

/**
 * `/market-reports` metadata. The page keeps its hero and methodology copy on a
 * failed feed, so only the index signal degrades to `noindex`.
 */
export async function buildMarketReportsMetadata(): Promise<Metadata> {
  const result = await getMarketReports();

  return buildMetadata({
    title: MARKET_REPORTS_TITLE,
    description: MARKET_REPORTS_DESCRIPTION,
    path: MARKET_REPORTS_PATH,
    noindex: !result.ok,
  });
}

/**
 * `/market-reports/[slug]` metadata from the matching report card. A slug that
 * is absent from the live list is `noindex`; the page itself calls `notFound()`,
 * and middleware already rewrites unknown report slugs to a real 404.
 */
export async function buildMarketReportMetadata(slug: string): Promise<Metadata> {
  if (!slug || slug.length > 160) {
    return fallbackReportMetadata(slug);
  }

  const result = await getMarketReports();
  const report = result.ok ? findReport(result.data, slug) : null;

  if (!report) {
    return fallbackReportMetadata(slug);
  }

  return buildMetadata({
    title: reportTitle(report),
    description: reportDescription(report),
    path: reportPath(report.slug),
  });
}

/** Home → Market Reports. */
const REPORT_CRUMBS: readonly BreadcrumbInput[] = [
  { label: "Home", href: "/" },
  { label: "Market Reports", href: MARKET_REPORTS_PATH },
];

/** `CollectionPage` + `ItemList` (≤ 20) + `BreadcrumbList`. */
export function marketReportsJsonLd(
  result: ApiResult<MarketReportSummary[]>,
): JsonLdObject[] {
  const schema: JsonLdObject[] = [
    collectionPageJsonLd({
      name: MARKET_REPORTS_TITLE,
      description: MARKET_REPORTS_DESCRIPTION,
      path: MARKET_REPORTS_PATH,
    }),
  ];

  if (result.ok && result.data.length > 0) {
    schema.push(
      itemListJsonLd({
        name: "Quarterly property market reports for Nigeria",
        items: result.data.slice(0, 20).map((report) => ({
          title: reportTitle(report),
          href: reportPath(report.slug),
          description: clampWords(clean(report.summary), MAX_REPORT_SUMMARY_LENGTH) || null,
        })),
      }),
    );
  }

  schema.push(breadcrumbJsonLd(REPORT_CRUMBS));
  return schema;
}

/**
 * `Article` + `BreadcrumbList` for one report. `datePublished` appears only
 * when the card carries a real publication date.
 */
export function marketReportJsonLd(
  result: ApiResult<MarketReportSummary[]>,
  slug: string,
): JsonLdObject[] {
  if (!result.ok) {
    return [];
  }

  const report = findReport(result.data, slug);
  if (!report) {
    return [];
  }

  return [
    articleJsonLd({
      headline: reportTitle(report),
      description: reportDescription(report),
      path: reportPath(report.slug),
      datePublished: report.publishedAt ?? null,
    }),
    breadcrumbJsonLd([
      ...REPORT_CRUMBS,
      {
        label: clampWords(reportTitle(report), MAX_BREADCRUMB_LABEL_LENGTH),
        href: reportPath(report.slug),
      },
    ]),
  ];
}
