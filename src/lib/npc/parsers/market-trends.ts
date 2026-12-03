import type { Cheerio, CheerioAPI } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import type {
  ApiFailure,
  ApiResult,
  MarketReportSummary,
  MarketTrendData,
} from "@/types/property";
import { MarketReportSummarySchema, MarketTrendDataSchema } from "@/types/property";
import { fetchUpstream, REVALIDATE_SECONDS } from "@/lib/npc/client";
import {
  asString,
  cleanText,
  findJsonLd,
  loadSanitizedDocument,
} from "@/lib/npc/parsers/shared";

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

const MAX_SUMMARY_PARAGRAPHS = 8;
const MAX_CHART_POINTS = 60;
const MONTHS: Readonly<Record<string, number>> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const PERCENT_VALUE = /^([+\-\u2212\u2013]?\s*\d[\d,]*(?:\.\d+)?)\s*%$/;
const CURRENCY_VALUE =
  /^(?:₦|NGN\s?)\s*([+\-\u2212\u2013]?\s*\d[\d,]*(?:\.\d+)?)\s*([KMB])?$/i;
const BARE_VALUE = /^([+\-\u2212\u2013]?\s*\d[\d,]*(?:\.\d+)?)$/;

function invalid(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "INVALID_QUERY", message, retryable: false },
  };
}

function parseFailure(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "PARSE_ERROR", message, retryable: true },
  };
}

/** Resolves the documented metric slug to its verified upstream route. */
export function resolveMarketTrendMetric(metric?: string): ApiResult<string> {
  const raw = typeof metric === "string" ? metric.trim().toLowerCase() : "";
  const slug = raw === "" ? DEFAULT_MARKET_TREND_METRIC : raw;

  if (!Object.prototype.hasOwnProperty.call(MARKET_TREND_METRIC_PATHS, slug)) {
    return invalid(
      `Unknown market trend metric. Expected one of: ${MARKET_TREND_METRICS.join(", ")}.`,
    );
  }

  const resolved = slug as MarketTrendMetric;
  return {
    ok: true,
    data: MARKET_TREND_METRIC_PATHS[resolved],
    meta: {
      source: "live",
      fetchedAt: new Date().toISOString(),
      revalidateSeconds: REVALIDATE_SECONDS.marketTrends,
      upstreamPath: MARKET_TREND_METRIC_PATHS[resolved],
    },
  };
}

/**
 * Parses a formatted data value (`₦1,250,000`, `12.5%`, `1,234`, `₦13.1M`)
 * while refusing ranges and prose. Exported for deterministic unit coverage.
 */
export function parseMetricValue(
  input: string,
): { value: number; unit?: string } | null {
  const text = input.replace(/\u00a0/g, " ").trim();
  if (!text) {
    return null;
  }

  const normalize = (raw: string): number => {
    const cleaned = raw
      .replace(/,/g, "")
      .replace(/[\u2212\u2013]/g, "-")
      .replace(/\s+/g, "");
    return Number(cleaned);
  };

  const percent = PERCENT_VALUE.exec(text);
  if (percent) {
    const value = normalize(percent[1]);
    return Number.isFinite(value) ? { value, unit: "%" } : null;
  }

  const currency = CURRENCY_VALUE.exec(text);
  if (currency) {
    const base = normalize(currency[1]);
    if (!Number.isFinite(base)) {
      return null;
    }
    const suffix = currency[2]?.toUpperCase();
    const multiplier =
      suffix === "B" ? 1_000_000_000 : suffix === "M" ? 1_000_000 : suffix === "K" ? 1_000 : 1;
    return { value: Math.round(base * multiplier), unit: "NGN" };
  }

  const bare = BARE_VALUE.exec(text);
  if (bare) {
    const value = normalize(bare[1]);
    return Number.isFinite(value) ? { value } : null;
  }

  return null;
}

/** Nearest preceding heading in document order (caption fallback). */
function previousHeadingText($: CheerioAPI, $start: Cheerio<Element>): string {
  let $node = $start;

  for (let depth = 0; depth < 8; depth += 1) {
    let $sibling = $node.prev();
    while ($sibling.length > 0) {
      const $heading = $sibling.is("h2,h3,h4")
        ? $sibling
        : $sibling.find("h2,h3,h4").last();
      const text = $heading.length > 0 ? cleanText($heading.text()) : "";
      if (text) {
        return text;
      }
      $sibling = $sibling.prev();
    }

    const $parent = $node.parent();
    if ($parent.length === 0 || $parent.is("main, body, html")) {
      break;
    }
    $node = $parent;
  }

  return "";
}

function yieldDescriptor($: CheerioAPI, $table: Cheerio<Element>): string {
  const $list = $table.closest("[data-yield-list]");
  if (!$list.length) {
    return "";
  }

  const token = ($list.attr("data-yield-list") ?? "").trim().toLowerCase();
  const match = /^(flats|houses)-(all|\d+)$/.exec(token);
  if (!match) {
    return "";
  }

  const propertyType = match[1] === "flats" ? "Flats" : "Houses";
  const size =
    match[2] === "all"
      ? "all sizes"
      : `${match[2]} bed${match[2] === "1" ? "" : "s"}`;
  return `${propertyType}, ${size}`;
}

function tableCaption($: CheerioAPI, $table: Cheerio<Element>): string {
  const caption = cleanText($table.find("caption").first().text());
  if (caption) {
    return caption;
  }

  const heading = previousHeadingText($, $table);
  const descriptor = yieldDescriptor($, $table);
  if (heading && descriptor) {
    return `${heading} — ${descriptor}`;
  }
  return heading || descriptor;
}

function rowCells($: CheerioAPI, $row: Cheerio<Element>): string[] {
  return $row
    .children("th,td")
    .toArray()
    .map((cell) => cleanText($(cell).text()));
}

function collectHeaders($: CheerioAPI, $table: Cheerio<Element>): string[] {
  const $headRow = $table.find("thead tr").first();
  if ($headRow.length > 0) {
    return rowCells($, $headRow);
  }

  const $firstRow = $table.find("tr").first();
  if ($firstRow.length > 0 && $firstRow.children("th").length > 0) {
    return rowCells($, $firstRow);
  }
  return [];
}

function collectRows($: CheerioAPI, $table: Cheerio<Element>, headerCount: number): string[][] {
  const $bodyRows = $table.find("tbody tr");
  const rowElements: Element[] =
    $bodyRows.length > 0
      ? $bodyRows.toArray()
      : $table
          .find("tr")
          .toArray()
          .filter((row) => $(row).children("td").length > 0);

  return rowElements
    .map((row) => rowCells($, $(row)))
    .filter((cells) => cells.some((cell) => cell.length > 0))
    .map((cells) => {
      if (headerCount === 0) {
        return cells;
      }
      const bounded = cells.slice(0, headerCount);
      while (bounded.length < headerCount) {
        bounded.push("");
      }
      return bounded;
    });
}

function trimEmptyLabelColumns(
  headers: string[],
  rows: string[][],
): { headers: string[]; rows: string[][] } {
  const keep = headers.map((header, index) => {
    const disposable = header === "" || /^labels?$/i.test(header);
    const empty = rows.every((row) => (row[index] ?? "").trim() === "");
    return !(disposable && empty);
  });

  if (keep.every(Boolean)) {
    return { headers, rows };
  }

  return {
    headers: headers.filter((_, index) => keep[index]),
    rows: rows.map((row) => row.filter((_, index) => keep[index])),
  };
}

/** Parses every semantic `<table>` into caption/headers/rows. */
export function parseMarketTrendTables($: CheerioAPI): MarketTrendData["tables"] {
  const tables: MarketTrendData["tables"] = [];

  $("table").each((_, element) => {
    const $table = $(element);
    const caption = tableCaption($, $table);
    const rawHeaders = collectHeaders($, $table);
    const rawRows = collectRows($, $table, rawHeaders.length);
    if (rawHeaders.length === 0 && rawRows.length === 0) {
      return;
    }

    const { headers, rows } = trimEmptyLabelColumns(rawHeaders, rawRows);
    tables.push({ caption, headers, rows });
  });

  return tables;
}

/**
 * Derives chart points from the first table whose second column carries a
 * parsable numeric figure. Never invents values for series-less pages.
 */
export function deriveChartSeries(
  tables: MarketTrendData["tables"],
): MarketTrendData["chartSeries"] {
  const table = tables.find(
    (candidate) =>
      candidate.rows.length > 0 &&
      candidate.headers.length >= 2 &&
      candidate.rows.some((row) => parseMetricValue(row[1] ?? "") !== null),
  );
  if (!table) {
    return [];
  }

  const points: MarketTrendData["chartSeries"] = [];
  for (const row of table.rows) {
    const label = (row[0] ?? "").trim();
    const parsed = parseMetricValue(row[1] ?? "");
    if (!label || !parsed) {
      continue;
    }
    points.push({
      label,
      value: parsed.value,
      ...(parsed.unit ? { unit: parsed.unit } : {}),
      ...(table.caption ? { category: table.caption } : {}),
    });
    if (points.length >= MAX_CHART_POINTS) {
      break;
    }
  }

  return points;
}

function heroScope($: CheerioAPI): Cheerio<AnyNode> {
  const $heading = $("h1").first();
  const $section = $heading.closest("section");
  return $section.length > 0 ? $section : $heading.parent();
}

function heroParagraphs($: CheerioAPI): string[] {
  const $hero = heroScope($);
  const paragraphs: string[] = [];

  $hero.find("p").each((_, element) => {
    const $paragraph = $(element);
    if (
      $paragraph.closest("figure, figcaption, form, label, [wire\\:id]").length > 0
    ) {
      return;
    }
    const text = cleanText($paragraph.text());
    if (text.length < 30 || paragraphs.includes(text)) {
      return;
    }
    paragraphs.push(text);
  });

  return paragraphs.slice(0, MAX_SUMMARY_PARAGRAPHS);
}

function jsonLdSummary($: CheerioAPI): string | null {
  const dataset = findJsonLd($, "Dataset");
  const description = dataset ? asString(dataset.description) : null;
  return description ? cleanText(description) : null;
}

function releasePeriod($: CheerioAPI): string {
  const $hero = heroScope($);
  const entries = $hero
    .find("dl dt")
    .toArray()
    .map((dt) => ({
      label: cleanText($(dt).text()),
      value: cleanText($(dt).next("dd").text()),
    }))
    .filter((entry) => entry.value.length > 0);

  const preferred =
    entries.find((entry) => /latest release/i.test(entry.label)) ??
    entries.find((entry) => /quarter|period|release/i.test(entry.label));
  if (preferred) {
    return preferred.value;
  }

  const heroText = cleanText($hero.text());
  const range =
    /\b\d{1,2}\s+[A-Za-z]{3,9}\s+to\s+\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\b/i.exec(
      heroText,
    );
  if (range) {
    return range[0];
  }

  const quarter = /\bQ[1-4]\s+\d{4}\b/.exec(heroText);
  if (quarter) {
    return quarter[0];
  }

  const monthYear =
    /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/.exec(
      heroText,
    );
  return monthYear ? monthYear[0] : "";
}

function trendTitle($: CheerioAPI): string {
  const heading = cleanText($("h1").first().text());
  if (heading) {
    return heading;
  }
  return cleanText($("title").first().text());
}

function parseMarketTrend($: CheerioAPI, metricSlug: MarketTrendMetric): MarketTrendData {
  const tables = parseMarketTrendTables($);
  const summaryParagraphs = heroParagraphs($);
  const fallbackSummary = jsonLdSummary($);
  if (summaryParagraphs.length === 0 && fallbackSummary) {
    summaryParagraphs.push(fallbackSummary);
  }

  return {
    metricSlug,
    title: trendTitle($),
    periodLabel: releasePeriod($),
    summaryParagraphs,
    tables,
    chartSeries: deriveChartSeries(tables),
  };
}

export async function getMarketTrends(
  metric?: string,
): Promise<ApiResult<MarketTrendData>> {
  const resolved = resolveMarketTrendMetric(metric);
  if (!resolved.ok) {
    return resolved;
  }

  const metricSlug = (
    metric?.trim().toLowerCase() || DEFAULT_MARKET_TREND_METRIC
  ) as MarketTrendMetric;
  const response = await fetchUpstream(resolved.data, {
    revalidate: REVALIDATE_SECONDS.marketTrends,
    tags: ["market-trends", metricSlug],
  });
  if (!response.ok) {
    return response;
  }

  let data: MarketTrendData;
  try {
    const $ = loadSanitizedDocument(response.data);
    data = parseMarketTrend($, metricSlug);
  } catch {
    return parseFailure("Market trends markup could not be parsed.");
  }

  const parsed = MarketTrendDataSchema.safeParse(data);
  if (!parsed.success) {
    return parseFailure("Market trend data did not match the ChrisHomes contract.");
  }

  return { ok: true, data: parsed.data, meta: response.meta };
}

function isoDate(text: string): string | undefined {
  const match = /\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})\b/.exec(text);
  if (!match) {
    return undefined;
  }

  const month = MONTHS[match[2].slice(0, 3).toLowerCase()];
  const day = Number(match[1]);
  const year = Number(match[3]);
  if (!month || !Number.isInteger(day) || day < 1 || day > 31) {
    return undefined;
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function reportTitle($: CheerioAPI, $card: Cheerio<Element>): string {
  const heading = cleanText($card.find("h2,h3,h4").first().text());
  if (heading) {
    return heading;
  }

  const boldSpan = $card
    .find("span")
    .toArray()
    .map((span) => $(span))
    .find(
      (span) =>
        (span.attr("class") ?? "").includes("font-bold") &&
        cleanText(span.text()).length > 0,
    );
  return boldSpan ? cleanText(boldSpan.text()) : "";
}

/** Parses `/market-reports` cards into quarterly report summaries. */
export function parseMarketReports($: CheerioAPI): MarketReportSummary[] {
  const reports: MarketReportSummary[] = [];
  const seen = new Set<string>();

  $("a[href]").each((_, element) => {
    const $card = $(element);
    const href = ($card.attr("href") ?? "").split(/[?#]/)[0].replace(/\/+$/, "");
    const match = /^\/market-reports\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(href);
    if (!match) {
      return;
    }

    const slug = match[1];
    if (seen.has(slug)) {
      return;
    }

    const title = reportTitle($, $card);
    if (!title) {
      return;
    }

    const spanTexts = $card
      .find("span")
      .toArray()
      .map((span) => cleanText($(span).text()))
      .filter(Boolean);
    const metaLine = spanTexts.find((text) => /^published\b/i.test(text)) ?? "";
    const statsLine =
      spanTexts.find((text) => /\d[\d,]*\s+listings?\b/i.test(text)) ?? "";
    const covering = /covering\s+([^·]+)/i.exec(metaLine)?.[1]?.trim();
    const periodLabel = /\bQ[1-4]\s+\d{4}\b/i.exec(title)?.[0] ?? covering ?? "";
    const publishedAt = isoDate(metaLine);

    seen.add(slug);
    reports.push({
      slug,
      href: `/market-reports/${slug}`,
      title,
      periodLabel,
      summary: statsLine || metaLine,
      ...(publishedAt ? { publishedAt } : {}),
    });
  });

  return reports;
}

export async function getMarketReports(): Promise<ApiResult<MarketReportSummary[]>> {
  const upstreamPath = "/market-reports";
  const response = await fetchUpstream(upstreamPath, {
    revalidate: REVALIDATE_SECONDS.marketTrends,
    tags: ["market-reports"],
  });
  if (!response.ok) {
    return response;
  }

  let reports: MarketReportSummary[];
  try {
    const $ = loadSanitizedDocument(response.data);
    reports = parseMarketReports($);
  } catch {
    return parseFailure("Market reports markup could not be parsed.");
  }

  const parsed = MarketReportSummarySchema.array().safeParse(reports);
  if (!parsed.success) {
    return parseFailure("Market report data did not match the ChrisHomes contract.");
  }

  return { ok: true, data: parsed.data, meta: response.meta };
}
