import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  ApiResult,
  AreaGuideDetail,
  AreaGuideSummary,
  MarketReportSummary,
  MarketTrendData,
} from "@/types/property";
import { GET as getAreaGuideDetailRoute } from "@/app/api/area-guides/[...slug]/route";
import { GET as getAreaGuidesRoute } from "@/app/api/area-guides/route";
import { GET as getMarketReportsRoute } from "@/app/api/market-reports/route";
import { GET as getMarketTrendsRoute } from "@/app/api/market-trends/route";
import { UPSTREAM_TIMEOUT_MS } from "@/lib/npc/client";
import { mediaProxyPath } from "@/lib/npc/media";
import { loadSanitizedDocument } from "@/lib/npc/parsers/shared";
import {
  getAreaGuideDetail,
  getAreaGuidesIndex,
  parseAreaGuideIndex,
  parseAreaGuideSections,
  resolveAreaGuidePath,
  validateAreaGuideResponse,
} from "@/lib/npc/parsers/area-guides";
import {
  deriveChartSeries,
  getMarketReports,
  getMarketTrends,
  parseMarketReports,
  parseMarketTrendTables,
  parseMetricValue,
  resolveMarketTrendMetric,
} from "@/lib/npc/parsers/market-trends";

/*
 * Phase 3 asserts strict live upstream semantics. Automatic catalog fallback
 * (D-002 revised) is covered by `catalog-fallback.test.ts`, so pin live mode.
 */
process.env.CHRIS_DATA_MODE = "live";

const fixture = (name: string): string =>
  readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8");

const averageTrendFixture = fixture("market-trends-average-trimmed.html");
const demandTrendFixture = fixture("market-trends-demand-trimmed.html");
const marketReportsFixture = fixture("market-reports-trimmed.html");
const areaGuidesFixture = fixture("area-guides-trimmed.html");
const areaGuideDetailFixture = fixture("area-guide-detail-trimmed.html");

type FetchInput = string | URL | Request;

function inputUrl(input: FetchInput): string {
  if (typeof input === "string") {
    return input;
  }
  return input instanceof URL ? input.toString() : input.url;
}

function stubFetch(handler: (url: string) => Response): ReturnType<typeof vi.fn> {
  const mock = vi.fn(async (input: FetchInput) => handler(inputUrl(input)));
  vi.stubGlobal("fetch", mock);
  return mock;
}

function htmlResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function redirectResponse(location: string, status = 301): Response {
  return new Response(null, { status, headers: { location } });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function expectCleanPayload(value: unknown): void {
  const text = JSON.stringify(value).replace(
    /https:\/\/(?:images|assets)\.nigeriapropertycentre\.com\/[^"]*/g,
    "",
  );
  expect(text).not.toMatch(/nigeriapropertycentre\.com/i);
  expect(text).not.toContain("wa.me");
  expect(text).not.toContain("tel:");
  expect(text).not.toMatch(/utm_|gclid|fbclid/i);
  expect(text).not.toMatch(/Nigeria Property Centre|\bNPC\b/);
  expect(text).not.toMatch(/googletagmanager|adsbygoogle|doubleclick|clarity\.ms|sentry/i);
  expect(text).not.toMatch(/<script|<ins|iframe/i);
}

describe("resolveMarketTrendMetric", () => {
  it("defaults to the average-prices dataset with the 3600s cache window", () => {
    const result = resolveMarketTrendMetric();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/market-trends/average-prices");
      expect(result.meta.revalidateSeconds).toBe(3600);
      expect(result.meta.upstreamPath).toBe("/market-trends/average-prices");
    }
  });

  const metrics: Array<[string, string]> = [
    ["average-prices", "/market-trends/average-prices"],
    ["demand-trends", "/market-trends/demand-trends/all-property"],
    ["diaspora-demand", "/market-trends/diaspora-demand"],
    ["affordability-gap", "/market-trends/affordability-gap"],
    ["time-to-let-and-sell", "/market-trends/time-to-let-and-sell"],
  ];

  for (const [metric, expected] of metrics) {
    it(`maps ${metric} to ${expected}`, () => {
      const result = resolveMarketTrendMetric(metric);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toBe(expected);
      }
    });
  }

  it("normalizes surrounding whitespace and casing but rejects unknown slugs", () => {
    const normalized = resolveMarketTrendMetric("  Demand-Trends  ");
    expect(normalized.ok).toBe(true);
    if (normalized.ok) {
      expect(normalized.data).toBe("/market-trends/demand-trends/all-property");
    }

    const invalid = resolveMarketTrendMetric("house-prices");
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("INVALID_QUERY");
      expect(invalid.error.retryable).toBe(false);
    }

    const prototypeKey = resolveMarketTrendMetric("constructor");
    expect(prototypeKey.ok).toBe(false);
  });
});

describe("parseMetricValue", () => {
  it("parses currency, percentages, plain counts, and suffixed currency", () => {
    expect(parseMetricValue("₦1,250,000")).toEqual({ value: 1_250_000, unit: "NGN" });
    expect(parseMetricValue("12.5%")).toEqual({ value: 12.5, unit: "%" });
    expect(parseMetricValue("1,234")).toEqual({ value: 1234 });
    expect(parseMetricValue("₦13.1M")).toEqual({ value: 13_100_000, unit: "NGN" });
    expect(parseMetricValue("₦2.5B")).toEqual({ value: 2_500_000_000, unit: "NGN" });
    expect(parseMetricValue("−0.4%")).toEqual({ value: -0.4, unit: "%" });
  });

  it("refuses ranges, prose, and empty cells", () => {
    expect(parseMetricValue("Typical ₦6.5M–₦27.6M")).toBeNull();
    expect(parseMetricValue("On last month: +0.9%")).toBeNull();
    expect(parseMetricValue("—")).toBeNull();
    expect(parseMetricValue("")).toBeNull();
  });
});

describe("market trend tables", () => {
  it("parses every semantic table with caption fallbacks and aligned rows", () => {
    const $ = loadSanitizedDocument(averageTrendFixture);
    const tables = parseMarketTrendTables($);

    expect(tables).toHaveLength(4);
    expect(tables[0].caption).toBe("Rent by state, October 2026");
    expect(tables[0].headers).toEqual([
      "State",
      "Figure",
      "Typical range",
      "On last month",
      "On a year ago",
      "Listings",
    ]);
    expect(tables[0].rows).toHaveLength(3);
    expect(tables[0].rows[0][0]).toBe("Lagos");
    expect(tables[0].rows[0][1]).toBe("₦13.1M");

    expect(tables[1].caption).toBe("Sale by state, October 2026");
    expect(tables[2].caption).toBe("Rental yield, October 2026 — Flats, all sizes");
    expect(tables[3].caption).toBe("Rental yield, October 2026 — Houses, 3 beds");
    expect(tables[2].headers).toEqual(["Area", "Gross yield", "Typical rent", "Listings"]);
  });

  it("copies upstream 'On a year ago' labels verbatim (no synthesized years)", () => {
    /*
     * Live upstream (and `.rea-tmp/npc-reference/market-trends-average-prices.html`)
     * print "From Sept 2027" in the October 2026 report. That is an upstream data
     * defect; the parser must pass it through untouched rather than rewrite years.
     */
    const $future = loadSanitizedDocument(`
      <table>
        <thead><tr><th>State</th><th>On a year ago</th></tr></thead>
        <tbody>
          <tr><td>Lagos</td><td><span>On a year ago: </span>From Sept 2027</td></tr>
        </tbody>
      </table>`);
    const futureTables = parseMarketTrendTables($future);
    expect(futureTables).toHaveLength(1);
    expect(futureTables[0].rows[0][1]).toBe("On a year ago: From Sept 2027");

    const $past = loadSanitizedDocument(`
      <table>
        <thead><tr><th>State</th><th>On a year ago</th></tr></thead>
        <tbody>
          <tr><td>Lagos</td><td><span>On a year ago: </span>From Sept 2025</td></tr>
        </tbody>
      </table>`);
    const pastTables = parseMarketTrendTables($past);
    expect(pastTables[0].rows[0][1]).toBe("On a year ago: From Sept 2025");
  });

  it("derives chart points from the first meaningful table only", () => {    const $ = loadSanitizedDocument(averageTrendFixture);
    const series = deriveChartSeries(parseMarketTrendTables($));

    expect(series).toHaveLength(3);
    expect(series[0]).toEqual({
      label: "Lagos",
      value: 13_100_000,
      unit: "NGN",
      category: "Rent by state, October 2026",
    });
    expect(series[2].label).toBe("Ogun");
    expect(series[2].value).toBe(3_200_000);
  });

  it("never fabricates a series when no table carries numeric values", () => {
    expect(deriveChartSeries([])).toEqual([]);
    expect(
      deriveChartSeries([
        { caption: "Empty", headers: ["Name", "Value"], rows: [["Lagos", "—"]] },
      ]),
    ).toEqual([]);
  });
});

describe("getMarketTrends", () => {
  it("parses the average-prices index, period, prose, tables, and series", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      return htmlResponse(averageTrendFixture);
    });

    const result = await getMarketTrends();
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(urls[0]).toBe(
      "https://nigeriapropertycentre.com/market-trends/average-prices",
    );
    expect(result.meta.upstreamPath).toBe("/market-trends/average-prices");
    expect(result.meta.revalidateSeconds).toBe(3600);
    expect(result.data.metricSlug).toBe("average-prices");
    expect(result.data.title).toBe("ChrisHomes Rent, House Price and Short-let Index.");
    expect(result.data.periodLabel).toBe("October 2026");
    expect(result.data.summaryParagraphs).toHaveLength(1);
    expect(result.data.summaryParagraphs[0]).toContain("ChrisHomes");
    expect(result.data.tables).toHaveLength(4);
    expect(result.data.chartSeries).toHaveLength(3);
    expectCleanPayload(result.data);
  });

  it("returns empty tables and series for a chart-only metric instead of inventing data", async () => {
    stubFetch(() => htmlResponse(demandTrendFixture));
    const result = await getMarketTrends("demand-trends");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.meta.upstreamPath).toBe("/market-trends/demand-trends/all-property");
    expect(result.data.metricSlug).toBe("demand-trends");
    expect(result.data.title).toBe("Where demand outruns supply in Nigeria.");
    expect(result.data.periodLabel).toBe("3 Nov to 2 Dec 2026");
    expect(result.data.summaryParagraphs[0]).toContain("ChrisHomes");
    expect(result.data.tables).toEqual([]);
    expect(result.data.chartSeries).toEqual([]);
    expectCleanPayload(result.data);
  });

  it("returns INVALID_QUERY without a request for an unknown metric", async () => {
    const fetchMock = stubFetch(() => htmlResponse(averageTrendFixture));
    const result = await getMarketTrends("bogus-metric");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_QUERY");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps upstream 404 and 500 responses to typed failures", async () => {
    stubFetch(() => htmlResponse("missing", 404));
    const notFound = await getMarketTrends();
    expect(notFound.ok).toBe(false);
    if (!notFound.ok) {
      expect(notFound.error.code).toBe("NOT_FOUND");
    }

    stubFetch(() => htmlResponse("down", 500));
    const unavailable = await getMarketTrends();
    expect(unavailable.ok).toBe(false);
    if (!unavailable.ok) {
      expect(unavailable.error.code).toBe("UPSTREAM_UNAVAILABLE");
      expect(unavailable.error.retryable).toBe(true);
    }
  });

  it("maps an aborted upstream request to retryable UPSTREAM_TIMEOUT", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_input: FetchInput, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
              { once: true },
            );
          }),
      ),
    );

    const pending = getMarketTrends();
    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    const result = await pending;

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UPSTREAM_TIMEOUT");
      expect(result.error.retryable).toBe(true);
    }
  });

  it("strips ads, trackers, and verification tags before parsing", () => {
    const $ = loadSanitizedDocument(averageTrendFixture);
    expect($("ins.adsbygoogle").length).toBe(0);
    expect($(".ad-slot").length).toBe(0);
    expect($("iframe").length).toBe(0);
    expect($('script:not([type="application/ld+json"])').length).toBe(0);
    expect($('img[width="1"][height="1"]').length).toBe(0);
    expect($('meta[name="google-site-verification"]').length).toBe(0);
    expect($('a[href*="wa.me"]').length).toBe(0);
  });
});

describe("market reports", () => {
  it("parses report cards with period, summary, and published date", async () => {
    stubFetch(() => htmlResponse(marketReportsFixture));
    const result = await getMarketReports();

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.meta.upstreamPath).toBe("/market-reports");
    expect(result.meta.revalidateSeconds).toBe(3600);
    expect(result.data).toHaveLength(2);

    const [q4, q3] = result.data;
    expect(q4).toMatchObject({
      slug: "q4-2026",
      href: "/market-reports/q4-2026",
      title: "Nigeria Property Market Report — Q4 2026",
      periodLabel: "Q4 2026",
      summary: "135,368 listings · 17 states · 49 areas",
      publishedAt: "2026-10-03",
    });
    expect(q3.slug).toBe("q3-2026");
    expect(q3.publishedAt).toBe("2026-08-07");
    expect(result.data.some((report) => report.href.includes("methodology"))).toBe(false);
    expectCleanPayload(result.data);
  });

  it("dedupes repeated cards and ignores non-report anchors", () => {
    const $ = loadSanitizedDocument(marketReportsFixture);
    const direct = parseMarketReports($);
    const duplicated = parseMarketReports(
      loadSanitizedDocument(marketReportsFixture + marketReportsFixture),
    );
    expect(direct).toHaveLength(2);
    expect(duplicated).toHaveLength(2);
  });
});

describe("resolveAreaGuidePath", () => {
  it("accepts two and three lower-case segments under a known state", () => {
    const two = resolveAreaGuidePath(["lagos", "lekki"]);
    expect(two.ok).toBe(true);
    if (two.ok) {
      expect(two.data).toBe("/area-guides/lagos/lekki");
      expect(two.meta.revalidateSeconds).toBe(3600);
    }

    const three = resolveAreaGuidePath(["lagos", "lekki", "lekki-phase-1"]);
    expect(three.ok).toBe(true);
    if (three.ok) {
      expect(three.data).toBe("/area-guides/lagos/lekki/lekki-phase-1");
    }
  });

  const rejected: Array<[string, string[]]> = [
    ["empty", []],
    ["state only", ["lagos"]],
    ["too many segments", ["lagos", "lekki", "lekki-phase-1", "extra"]],
    ["traversal", ["lagos", "../etc"]],
    ["nested path", ["lagos", "lekki/phase-1"]],
    ["upper case", ["lagos", "Lekki"]],
    ["unknown state", ["atlantis", "somewhere"]],
    ["blank segment", ["lagos", ""]],
    ["control characters", ["lagos", "lekki\u0000"]],
  ];

  for (const [label, segments] of rejected) {
    it(`rejects ${label} without a request`, async () => {
      const fetchMock = stubFetch(() => htmlResponse(areaGuideDetailFixture));
      const result = await getAreaGuideDetail(segments);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INVALID_QUERY");
      }
      expect(fetchMock).not.toHaveBeenCalled();
    });
  }
});

describe("parseAreaGuideSections", () => {
  it("accepts H3 headings and ampersand variants", () => {
    const $ = loadSanitizedDocument(`<main><div class="flex flex-col">
      <div class="flex flex-col"><p>LEISURE</p><h3>Leisure &amp; Shopping</h3></div>
      <div class="space-y-5"><p>Malls, restaurants, and the Palms.</p></div>
    </div></main>`);

    expect(parseAreaGuideSections($)).toEqual([
      { title: "Leisure and Shopping", body: "Malls, restaurants, and the Palms." },
    ]);
  });

  it("ignores unrelated headings and empty section bodies", () => {
    const $ = loadSanitizedDocument(`<main>
      <div><h2>Real estate</h2><p>Prices and yields.</p></div>
      <div><h2>Schools</h2></div>
    </main>`);

    expect(parseAreaGuideSections($)).toEqual([]);
  });
});

describe("getAreaGuidesIndex", () => {
  it("parses guide cards with canonical hrefs, states, excerpts, and proxied images", async () => {
    stubFetch(() => htmlResponse(areaGuidesFixture));
    const result = await getAreaGuidesIndex();

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.meta.upstreamPath).toBe("/area-guides");
    expect(result.data).toHaveLength(3);

    const [magodo, lekki, akure] = result.data;
    expect(magodo).toMatchObject({
      slug: "lagos/magodo",
      href: "/area-guides/lagos/magodo",
      name: "Magodo",
      state: "Lagos",
    });
    expect(magodo.excerpt).toContain("most treasured possessions");
    expect(magodo.imageUrl).toBe(
      "https://images.nigeriapropertycentre.com/area-guides/magodo.jpg",
    );
    expect(mediaProxyPath(magodo.imageUrl)).toBe("/media/area-guides/magodo.jpg");

    expect(lekki.slug).toBe("lagos/lekki");
    expect(lekki.href).toBe("/area-guides/lagos/lekki");
    expect(lekki.name).toBe("Lekki Conservation Centre");
    expect(lekki.state).toBe("Lagos");

    expect(akure.slug).toBe("ondo/akure");
    expect(akure.state).toBe("Ondo");

    expect(
      result.data.every(
        (guide) =>
          guide.href.startsWith("/area-guides/") &&
          !guide.href.includes("?") &&
          !guide.href.includes("nigeriapropertycentre"),
      ),
    ).toBe(true);
    expectCleanPayload(result.data);
  });

  it("strips ads and tracker markup before parsing guide cards", () => {
    const $ = loadSanitizedDocument(areaGuidesFixture);
    expect($("ins.adsbygoogle").length).toBe(0);
    expect($(".ad-slot").length).toBe(0);
    expect($("iframe").length).toBe(0);
    expect(parseAreaGuideIndex($)).toHaveLength(3);
  });
});

describe("getAreaGuideDetail", () => {
  it("parses the guide identity, sections, and deduped related listings", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      return htmlResponse(areaGuideDetailFixture);
    });

    const result = await getAreaGuideDetail(["lagos", "lekki", "lekki-phase-1"]);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(urls[0]).toBe(
      "https://nigeriapropertycentre.com/area-guides/lagos/lekki/lekki-phase-1",
    );
    expect(result.meta.upstreamPath).toBe(
      "/area-guides/lagos/lekki/lekki-phase-1",
    );
    expect(result.data.slug).toBe("lagos/lekki/lekki-phase-1");
    expect(result.data.href).toBe("/area-guides/lagos/lekki/lekki-phase-1");
    expect(result.data.name).toBe("Lekki Phase 1");
    expect(result.data.state).toBe("Lagos");
    expect(result.data.imageUrl).toBe(
      "https://images.nigeriapropertycentre.com/area-guides/lekki-hero.jpg",
    );
    expect(result.data.excerpt).toContain("ChrisHomes");
    expect(result.data.excerpt).not.toContain("Nigeria Property Centre");

    expect(result.data.sections.map((section) => section.title)).toEqual([
      "Interesting Facts",
      "Schools",
    ]);
    expect(result.data.sections[0].body).toContain("Tollgate");
    expect(result.data.sections[0].body).toContain("\n\n");
    expect(result.data.sections[0].body).not.toContain("INTERESTING FACTS");
    expect(result.data.sections[1].body).toContain("Chrisland School");

    expect(result.data.relatedListings).toHaveLength(2);
    expect(result.data.relatedListings[0].id).toBe("3244219");
    expect(result.data.relatedListings[0].category).toBe("for-sale");
    expect(result.data.relatedListings[1].id).toBe("3803925");
    expect(result.data.relatedListings[1].category).toBe("for-rent");
    expect(
      result.data.relatedListings.every((listing) => listing.href.startsWith("/property/")),
    ).toBe(true);

    expectCleanPayload(result.data);
  });

  it("returns NOT_FOUND when upstream redirects to the index", async () => {
    stubFetch((url) => {
      if (url.endsWith("/area-guides/lagos/lekki/lekki-phase-1")) {
        return redirectResponse("https://nigeriapropertycentre.com/area-guides");
      }
      return htmlResponse(areaGuidesFixture);
    });

    const result = await getAreaGuideDetail(["lagos", "lekki", "lekki-phase-1"]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_FOUND");
      expect(result.error.retryable).toBe(false);
    }
  });

  it("rejects a 200 response whose heading is the guide index", async () => {
    stubFetch(() => htmlResponse(areaGuidesFixture));
    const result = await getAreaGuideDetail(["lagos", "lekki", "lekki-phase-1"]);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_FOUND");
    }
  });

  it("maps an aborted upstream request to retryable UPSTREAM_TIMEOUT", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_input: FetchInput, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
              { once: true },
            );
          }),
      ),
    );

    const pending = getAreaGuideDetail(["lagos", "lekki"]);
    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    const result = await pending;
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UPSTREAM_TIMEOUT");
      expect(result.error.retryable).toBe(true);
    }
  });
});

describe("validateAreaGuideResponse", () => {
  const requested = "/area-guides/lagos/lekki/lekki-phase-1";

  it("accepts a matching final path", () => {
    expect(
      validateAreaGuideResponse(requested, { upstreamPath: requested }),
    ).toBeNull();
    expect(
      validateAreaGuideResponse(requested, { upstreamPath: `${requested}?page=1` }),
    ).toBeNull();
  });

  it("rejects a different final path", () => {
    const failure = validateAreaGuideResponse(requested, {
      upstreamPath: "/area-guides",
    });
    expect(failure?.error.code).toBe("NOT_FOUND");
  });

  it("rejects a non-guide path", () => {
    const failure = validateAreaGuideResponse("/market-trends", {
      upstreamPath: "/market-trends",
    });
    expect(failure?.error.code).toBe("NOT_FOUND");
  });
});

describe("market trends, reports & area guide API routes", () => {
  it("GET /api/market-trends defaults to average-prices", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      return htmlResponse(averageTrendFixture);
    });

    const response = await getMarketTrendsRoute(
      new Request("http://localhost/api/market-trends"),
    );
    const body: ApiResult<MarketTrendData> = await response.json();

    expect(response.status).toBe(200);
    expect(urls[0]).toBe(
      "https://nigeriapropertycentre.com/market-trends/average-prices",
    );
    expect(body.ok).toBe(true);
  });

  it("GET /api/market-trends forwards a valid metric", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      return htmlResponse(demandTrendFixture);
    });

    const response = await getMarketTrendsRoute(
      new Request("http://localhost/api/market-trends?metric=demand-trends"),
    );
    expect(response.status).toBe(200);
    expect(urls[0]).toBe(
      "https://nigeriapropertycentre.com/market-trends/demand-trends/all-property",
    );
  });

  it("GET /api/market-trends returns 400 for an unknown metric", async () => {
    const fetchMock = stubFetch(() => htmlResponse(averageTrendFixture));
    const response = await getMarketTrendsRoute(
      new Request("http://localhost/api/market-trends?metric=unknown"),
    );
    const body: ApiResult<MarketTrendData> = await response.json();

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    if (!body.ok) {
      expect(body.error.code).toBe("INVALID_QUERY");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("GET /api/market-reports returns the report envelope", async () => {
    stubFetch(() => htmlResponse(marketReportsFixture));
    const response = await getMarketReportsRoute();
    const body: ApiResult<MarketReportSummary[]> = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    if (body.ok) {
      expect(body.data).toHaveLength(2);
    }
  });

  it("GET /api/area-guides returns the index envelope", async () => {
    stubFetch(() => htmlResponse(areaGuidesFixture));
    const response = await getAreaGuidesRoute();
    const body: ApiResult<AreaGuideSummary[]> = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    if (body.ok) {
      expect(body.data[0].slug).toBe("lagos/magodo");
    }
  });

  it("GET /api/area-guides/[...slug] awaits params and returns the guide", async () => {
    stubFetch(() => htmlResponse(areaGuideDetailFixture));
    const response = await getAreaGuideDetailRoute(
      new Request("http://localhost/api/area-guides/lagos/lekki/lekki-phase-1"),
      { params: Promise.resolve({ slug: ["lagos", "lekki", "lekki-phase-1"] }) },
    );
    const body: ApiResult<AreaGuideDetail> = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    if (body.ok) {
      expect(body.data.name).toBe("Lekki Phase 1");
    }
  });

  it("GET /api/area-guides/[...slug] returns 400 for an invalid shape", async () => {
    const fetchMock = stubFetch(() => htmlResponse(areaGuideDetailFixture));
    const response = await getAreaGuideDetailRoute(
      new Request("http://localhost/api/area-guides/lagos"),
      { params: Promise.resolve({ slug: ["lagos"] }) },
    );
    const body: ApiResult<AreaGuideDetail> = await response.json();

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
