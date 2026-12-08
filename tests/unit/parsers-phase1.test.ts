import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ListingSearchParams } from "@/types/property";
import { siteConfig } from "@/config/site";
import { GET as getListingsRoute } from "@/app/api/listings/route";
import { GET as getDetailRoute } from "@/app/api/listings/[...slug]/route";
import { GET as getAutocompleteRoute } from "@/app/api/locations/autocomplete/route";
import { GET as getMedia } from "@/app/media/[...path]/route";
import {
  findLocality,
  isLocalitySlug,
  isStateSlug,
  searchLocations,
  STATE_TAXONOMY,
} from "@/lib/npc/locations";
import {
  mediaProxyPath,
  mediaProxyUrl,
  resolveMediaUrl,
} from "@/lib/npc/media";
import {
  buildUpstreamSearchPath,
  parseCategoryRoute,
  PROPERTY_TYPES_BY_CATEGORY,
  searchListings,
} from "@/lib/npc/parsers/listings";
import {
  loadSanitizedDocument,
  parseListingCards,
} from "@/lib/npc/parsers/shared";
import { UPSTREAM_TIMEOUT_MS } from "@/lib/npc/client";
import { getHomepageData } from "@/lib/npc/parsers/homepage";
import { getPropertyDetail, validateDetailResponse } from "@/lib/npc/parsers/detail";

/*
 * Phase 1 asserts strict live upstream semantics. Automatic catalog fallback
 * (D-002 revised) is covered by `catalog-fallback.test.ts`, so pin live mode.
 */
process.env.CHRIS_DATA_MODE = "live";

const fixture = (name: string): string =>
  readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8");

const homeFixture = fixture("home-trimmed.html");
const searchFixture = fixture("search-trimmed.html");
const detailFixture = fixture("detail-trimmed.html");
const agentCardsFixture = fixture("agent-cards-trimmed.html");
const amenitiesFixture = fixture("detail-amenities-trimmed.html");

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

/** Minimal detail page with a controllable JSON-LD offer currency and price spans. */
function pricedDetailHtml(options: {
  path: string;
  offersPrice: string;
  priceCurrency: string;
  headerSpans: string;
}): string {
  const listing = JSON.stringify({
    "@type": "RealEstateListing",
    url: `https://nigeriapropertycentre.com/${options.path}`,
    name: "Currency Test Listing",
    offers: {
      "@type": "Offer",
      price: options.offersPrice,
      priceCurrency: options.priceCurrency,
      availability: "https://schema.org/InStock",
    },
  });

  return `<!doctype html><html><head><script type="application/ld+json">${listing}</script></head><body>
<section>
<h1>Currency Test Listing</h1>
${options.headerSpans}
<div><svg><use href="#i-map-pin"/></svg><span>Banana Island, Ikoyi, Lagos</span></div>
</section>
</body></html>`;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function assertRelativeHrefs(data: unknown): void {
  const seen = new Set<unknown>();
  const walk = (value: unknown, key?: string): void => {
    if (typeof value === "string") {
      if (key === "href" || key === "slug") {
        expect(value).not.toMatch(/nigeriapropertycentre\.com/i);
        expect(value).not.toContain("wa.me");
        expect(value).not.toContain("showtype");
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((entry) => walk(entry));
      return;
    }
    if (typeof value === "object" && value !== null && !seen.has(value)) {
      seen.add(value);
      for (const [entryKey, entry] of Object.entries(value)) {
        walk(entry, entryKey);
      }
    }
  };
  walk(data);
}

describe("buildUpstreamSearchPath", () => {
  it("builds a category-only path", () => {
    const result = buildUpstreamSearchPath({ category: "for-sale" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/for-sale");
      expect(result.meta.upstreamPath).toBe("/for-sale");
    }
  });

  it("keeps every positional segment in canonical order", () => {
    const result = buildUpstreamSearchPath({
      category: "for-sale",
      type: "houses",
      subtype: "terraced-duplexes",
      state: "lagos",
      locality: "lekki",
      subLocality: "lekki-phase-1",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe(
        "/for-sale/houses/terraced-duplexes/lagos/lekki/lekki-phase-1",
      );
    }
  });

  it("allows a state directly after the category", () => {
    const result = buildUpstreamSearchPath({ category: "for-rent", state: "lagos" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/for-rent/lagos");
    }
  });

  it("normalizes numbers, booleans, keywords, sort, and page", () => {
    const result = buildUpstreamSearchPath({
      category: "for-rent",
      state: "lagos",
      locality: "lekki",
      bedrooms: 3,
      minprice: 1_000_000,
      maxprice: 5_000_000,
      furnished: true,
      serviced: true,
      shared: false,
      keywords: "  sea view  ",
      ref: " 83256 ",
      sort: "price-asc",
      page: 2,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      const [path, query] = result.data.split("?");
      expect(path).toBe("/for-rent/lagos/lekki");
      const params = new URLSearchParams(query);
      expect(params.get("bedrooms")).toBe("3");
      expect(params.get("minprice")).toBe("1000000");
      expect(params.get("maxprice")).toBe("5000000");
      expect(params.get("furnished")).toBe("1");
      expect(params.get("serviced")).toBe("1");
      expect(params.get("shared")).toBeNull();
      expect(params.get("keywords")).toBe("sea view");
      expect(params.get("ref")).toBe("83256");
      expect(params.get("sort")).toBe("4");
      expect(params.get("page")).toBe("2");
      expect([...params.keys()]).toEqual([
        "bedrooms",
        "minprice",
        "maxprice",
        "furnished",
        "serviced",
        "keywords",
        "ref",
        "sort",
        "page",
      ]);
    }
  });

  it("omits the newest sort and first page", () => {
    const result = buildUpstreamSearchPath({
      category: "for-sale",
      sort: "newest",
      page: 1,
      furnished: false,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/for-sale");
    }
  });

  it("maps price-desc to the verified upstream sort value", () => {
    const result = buildUpstreamSearchPath({ category: "for-sale", sort: "price-desc" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/for-sale?sort=3");
    }
  });

  const invalidCases: Array<[string, ListingSearchParams]> = [
    ["unknown category", { category: "for-sale-gold" as ListingSearchParams["category"] }],
    ["negative price", { category: "for-sale", minprice: -1 }],
    ["non-finite price", { category: "for-sale", maxprice: Number.POSITIVE_INFINITY }],
    ["unknown type", { category: "for-sale", type: "castles" }],
    ["subtype without type", { category: "for-sale", subtype: "terraced-duplexes" }],
    ["unknown state", { category: "for-sale", state: "atlantis" }],
    ["locality without state", { category: "for-sale", locality: "lekki" }],
    ["unknown locality", { category: "for-sale", state: "lagos", locality: "atlantis" }],
    [
      "min above max",
      { category: "for-sale", minprice: 9_000_000, maxprice: 1_000_000 },
    ],
  ];

  it.each(invalidCases)("rejects %s with INVALID_QUERY", (_label, params) => {
    const result = buildUpstreamSearchPath(params);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_QUERY");
    }
  });
});

describe("category-aware property type mapping", () => {
  it("exposes canonical public type slugs per category", () => {
    expect(PROPERTY_TYPES_BY_CATEGORY).toEqual({
      "for-sale": ["houses", "flats-apartments", "land", "commercial-property"],
      "for-rent": [
        "houses",
        "flats-apartments",
        "land",
        "commercial-property",
        "office-space",
      ],
      "short-let": [],
    });
  });

  it.each(["commercial-property", "commercial"])(
    "maps for-sale %s to the live upstream /for-sale/commercial",
    (type) => {
      const result = buildUpstreamSearchPath({ category: "for-sale", type });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toBe("/for-sale/commercial");
      }
    },
  );

  it.each(["commercial-property", "commercial"])(
    "maps for-rent %s to the live upstream /for-rent/commercial",
    (type) => {
      const result = buildUpstreamSearchPath({ category: "for-rent", type });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toBe("/for-rent/commercial");
      }
    },
  );

  it("maps for-rent office-space to the live upstream offices path", () => {
    const result = buildUpstreamSearchPath({
      category: "for-rent",
      type: "office-space",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/for-rent/commercial/offices");
    }
  });

  it("rejects for-sale office-space with INVALID_QUERY", () => {
    const result = buildUpstreamSearchPath({
      category: "for-sale",
      type: "office-space",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_QUERY");
      expect(result.error.message).toMatch(/not available for for-sale/i);
    }
  });

  it("rejects any type for short-let", () => {
    for (const type of ["houses", "commercial-property", "office-space"]) {
      const result = buildUpstreamSearchPath({ category: "short-let", type });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INVALID_QUERY");
      }
    }
  });

  it("keeps houses/flats/land upstream paths unchanged", () => {
    for (const [category, type, expected] of [
      ["for-sale", "houses", "/for-sale/houses"],
      ["for-sale", "flats-apartments", "/for-sale/flats-apartments"],
      ["for-sale", "land", "/for-sale/land"],
      ["for-rent", "houses", "/for-rent/houses"],
      ["for-rent", "flats-apartments", "/for-rent/flats-apartments"],
      ["for-rent", "land", "/for-rent/land"],
    ] as const) {
      const result = buildUpstreamSearchPath({ category, type });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toBe(expected);
      }
    }
  });

  it("normalizes the legacy commercial alias for route parsing", () => {
    for (const category of ["for-sale", "for-rent"] as const) {
      const alias = parseCategoryRoute(category, ["commercial"]);
      const canonical = parseCategoryRoute(category, ["commercial-property"]);
      expect(alias.invalid).toBeUndefined();
      expect(canonical.invalid).toBeUndefined();
      expect(alias.params.type).toBe("commercial-property");
      expect(canonical.params.type).toBe("commercial-property");
      expect(alias.params).toEqual(canonical.params);
    }
  });

  it("rejects for-sale office-space and short-let types in route parsing", () => {
    const saleOffice = parseCategoryRoute("for-sale", ["office-space"]);
    expect(saleOffice.invalid?.error.code).toBe("INVALID_QUERY");
    expect(saleOffice.params.type).toBe("office-space");

    for (const type of ["houses", "commercial", "office-space"]) {
      const shortLet = parseCategoryRoute("short-let", [type]);
      expect(shortLet.invalid?.error.code).toBe("INVALID_QUERY");
    }
  });
});

describe("parseCategoryRoute", () => {
  it("resolves the category alone", () => {
    const { params, invalid } = parseCategoryRoute("for-sale", []);
    expect(invalid).toBeUndefined();
    expect(params).toEqual({ category: "for-sale" });
  });

  it("resolves state only", () => {
    const { params, invalid } = parseCategoryRoute("for-rent", ["lagos"]);
    expect(invalid).toBeUndefined();
    expect(params).toEqual({ category: "for-rent", state: "lagos" });
  });

  it("resolves state + locality", () => {
    const { params, invalid } = parseCategoryRoute("for-sale", ["lagos", "lekki"]);
    expect(invalid).toBeUndefined();
    expect(params.state).toBe("lagos");
    expect(params.locality).toBe("lekki");
  });

  it("resolves state + locality + sub-locality", () => {
    const { params, invalid } = parseCategoryRoute("for-sale", [
      "lagos",
      "lekki",
      "lekki-phase-1",
    ]);
    expect(invalid).toBeUndefined();
    expect(params).toMatchObject({
      category: "for-sale",
      state: "lagos",
      locality: "lekki",
      subLocality: "lekki-phase-1",
    });
  });

  it("resolves type only", () => {
    const { params, invalid } = parseCategoryRoute("for-sale", ["houses"]);
    expect(invalid).toBeUndefined();
    expect(params).toEqual({ category: "for-sale", type: "houses" });
  });

  it("resolves type + state", () => {
    const { params, invalid } = parseCategoryRoute("for-sale", ["houses", "lagos"]);
    expect(invalid).toBeUndefined();
    expect(params).toMatchObject({ type: "houses", state: "lagos" });
  });

  it("resolves type + subtype + state + locality", () => {
    const { params, invalid } = parseCategoryRoute("for-sale", [
      "houses",
      "terraced-duplexes",
      "lagos",
      "lekki",
    ]);
    expect(invalid).toBeUndefined();
    expect(params).toMatchObject({
      type: "houses",
      subtype: "terraced-duplexes",
      state: "lagos",
      locality: "lekki",
    });
  });

  it("resolves a type + subtype without state", () => {
    const { params, invalid } = parseCategoryRoute("for-sale", [
      "houses",
      "terraced-duplexes",
    ]);
    expect(invalid).toBeUndefined();
    expect(params).toMatchObject({
      type: "houses",
      subtype: "terraced-duplexes",
    });
  });

  it("resolves flats-apartments with a sub-locality", () => {
    const { params, invalid } = parseCategoryRoute("for-sale", [
      "flats-apartments",
      "lagos",
      "lekki",
      "lekki-phase-1",
    ]);
    expect(invalid).toBeUndefined();
    expect(params).toMatchObject({
      type: "flats-apartments",
      state: "lagos",
      locality: "lekki",
      subLocality: "lekki-phase-1",
    });
  });

  it.each([
    [["houses", "nonsense"]],
    [["lagos", "nonsense"]],
    [["houses", "lagos", "nonsense"]],
    [["lagos", "lekki", "lekki-phase-1", "extra"]],
  ])("rejects ambiguous or unknown segments %j", (parts) => {
    const { invalid } = parseCategoryRoute("for-sale", parts);
    expect(invalid?.error.code).toBe("INVALID_QUERY");
  });

  it("rejects an unknown category", () => {
    const { invalid } = parseCategoryRoute("for-sale-gold", []);
    expect(invalid?.error.code).toBe("INVALID_QUERY");
  });
});

describe("Nigerian location taxonomy", () => {
  it("contains all 36 states plus the FCT", () => {
    expect(STATE_TAXONOMY).toHaveLength(37);
    expect(isStateSlug("lagos")).toBe(true);
    expect(isStateSlug("abuja")).toBe(true);
    expect(isStateSlug("fct")).toBe(false);
  });

  it("includes the required Lagos and Abuja localities", () => {
    for (const slug of [
      "lekki",
      "ikoyi",
      "victoria-island",
      "ikeja",
      "ajah",
      "yaba",
      "surulere",
      "ikate",
      "ikota",
      "igbo-efon",
      "lekki-phase-1",
      "magodo",
      "gbagada",
      "ogba",
      "agege",
      "alimosho",
      "festac",
      "amuwo-odofin",
      "ibeju-lekki",
      "sangotedo",
      "chevron",
      "orchid",
    ]) {
      expect(findLocality("lagos", slug)?.slug).toBe(slug);
    }
    for (const slug of [
      "maitama",
      "wuse",
      "garki",
      "gwarinpa",
      "guzape",
      "jahi",
      "katampe",
      "asokoro",
      "lugbe",
      "kubwa",
      "jabi",
      "life-camp",
      "wuse-ii",
      "utako",
    ]) {
      expect(findLocality("abuja", slug)?.slug).toBe(slug);
    }
  });

  it("ranks exact slug matches first", () => {
    const results = searchLocations("lekki");
    expect(results[0]).toMatchObject({
      name: "Lekki",
      slug: "lekki",
      stateSlug: "lagos",
      type: "locality",
      href: "/for-sale/lagos/lekki",
    });
    expect(results.some((entry) => entry.slug === "lekki-phase-1")).toBe(true);
  });

  it("normalizes case and spacing for localities", () => {
    const results = searchLocations("LEKKI PHASE 1");
    expect(results[0]?.slug).toBe("lekki-phase-1");
  });

  it("matches states and builds state hrefs", () => {
    const results = searchLocations("abuja");
    expect(results[0]).toMatchObject({
      slug: "abuja",
      type: "state",
      href: "/for-sale/abuja",
    });
  });

  it("is diacritic-insensitive and bounded by the limit", () => {
    expect(searchLocations("ile ife")[0]).toMatchObject({
      name: "Ile-Ife",
      stateSlug: "osun",
    });
    const results = searchLocations("a", 3);
    expect(results).toHaveLength(3);
  });

  it("returns no suggestions for empty input", () => {
    expect(searchLocations("   ")).toEqual([]);
  });

  it("recognises localities for every required state", () => {
    expect(isLocalitySlug("port-harcourt")).toBe(true);
    expect(findLocality("rivers", "port-harcourt")?.name).toBe("Port Harcourt");
    expect(findLocality("ogun", "abeokuta")).toBeDefined();
    expect(findLocality("oyo", "bodija")).toBeDefined();
    expect(findLocality("enugu", "independence-layout")).toBeDefined();
    expect(findLocality("anambra", "onitsha")).toBeDefined();
    expect(findLocality("delta", "warri")).toBeDefined();
    expect(findLocality("kano", "nasarawa-gra")).toBeDefined();
    expect(findLocality("kaduna", "barnawa")).toBeDefined();
    expect(findLocality("edo", "ugbowo")).toBeDefined();
    expect(findLocality("akwa-ibom", "uyo")).toBeDefined();
  });
});

describe("search card agent footer", () => {
  it("reads unlinked agency text and keeps slugs only for real profile links", () => {
    const $ = loadSanitizedDocument(agentCardsFixture);
    const cards = parseListingCards($, $.root());

    expect(cards).toHaveLength(2);

    expect(cards[0].agentName).toBe("Buy&live");
    expect(cards[0].agentSlug).toBeUndefined();

    expect(cards[1].agentName).toBe("Idealplace_properties");
    expect(cards[1].agentSlug).toBe("idealplace-properties-12345");

    const serialized = JSON.stringify(cards);
    expect(serialized).not.toContain("wa.me");
    expect(serialized).not.toContain("tel:");
    expect(serialized).not.toContain("Verified Agent");
  });
});

describe("homepage parser", () => {
  it("parses the homepage fixture and latest listings", async () => {
    stubFetch((url) => htmlResponse(url.includes("/all-property") ? searchFixture : homeFixture));

    const result = await getHomepageData();
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data.categoryCounts).toHaveLength(6);
    expect(result.data.categoryCounts[0]).toMatchObject({
      label: "Houses",
      href: "/for-sale/houses",
      countLabel: "61,900+ listings",
      iconKey: "house",
    });
    expect(result.data.stats).toEqual([
      { label: "Active listings", value: "170,000+" },
      { label: "Active agents", value: "19,000+" },
    ]);
    expect(result.data.featuredListings).toHaveLength(2);
    expect(result.data.latestListings).toHaveLength(2);
    expect(result.data.popularStates).toHaveLength(6);
    expect(result.data.popularStates[0]).toEqual({
      name: "Lagos",
      slug: "lagos",
      href: "/for-sale/lagos",
      localities: [],
      countLabel: "134,088",
    });
    expect(
      result.data.popularStates.filter((state) => state.countLabel).length,
    ).toBeGreaterThanOrEqual(3);
    for (const state of result.data.popularStates) {
      if (state.countLabel) {
        expect(state.countLabel).toMatch(/^[\d,]+$/);
      }
    }
    expect(result.data.featuredAgents).toHaveLength(2);
    expect(result.data.featuredAgents[0]).toMatchObject({
      role: "agent",
      verified: true,
    });
    expect(result.data.featuredAgents[0].slug).toMatch(/-\d+$/);
    expect(result.data.featuredAgents[0].logoUrl).toBeNull();
    expect(
      result.data.featuredAgents.some((agent) =>
        agent.logoUrl?.startsWith("https://images.nigeriapropertycentre.com/"),
      ),
    ).toBe(true);

    for (const listing of [
      ...result.data.featuredListings,
      ...result.data.latestListings,
    ]) {
      expect(listing.href).toBe(`/property/${listing.slug}`);
      expect(listing.thumbnailUrl).toMatch(
        /^https:\/\/images\.nigeriapropertycentre\.com\//,
      );
      expect(listing.title).not.toMatch(/Nigeria Property Centre/i);
    }
    assertRelativeHrefs(result.data);
  });

  it("keeps the displayed grouping separators in state count labels", async () => {
    stubFetch((url) => htmlResponse(url.includes("/all-property") ? searchFixture : homeFixture));

    const result = await getHomepageData();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(
        result.data.popularStates.map((state) => state.countLabel),
      ).toEqual(["134,088", "23,532", "3,666", "2,242", "2,017", "706"]);
    }
  });

  it("keeps the homepage usable when latest listings fail", async () => {
    stubFetch((url) =>
      url.includes("/all-property")
        ? htmlResponse("upstream down", 500)
        : htmlResponse(homeFixture),
    );

    const result = await getHomepageData();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.latestListings).toEqual([]);
      expect(result.data.featuredListings.length).toBeGreaterThan(0);
    }
  });

  it("maps an upstream 404 to a typed NOT_FOUND failure", async () => {
    stubFetch(() => htmlResponse("missing", 404));
    const result = await getHomepageData();
    expect(result).toEqual({
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "Requested content was not found.",
        retryable: false,
      },
    });
  });
});

describe("listings parser", () => {
  it("parses cards, dedupes mobile copies, and reads pagination + FAQ", async () => {
    stubFetch(() => htmlResponse(searchFixture));

    const result = await searchListings({
      category: "for-sale",
      state: "lagos",
      locality: "lekki",
      bedrooms: 3,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data.heading).toBe("3 Bedroom Property for Sale in Lekki, Lagos");
    expect(result.data.totalCount).toBe(3944);
    expect(result.data.currentPage).toBe(1);
    expect(result.data.totalPages).toBe(50);
    expect(result.data.hasNextPage).toBe(true);
    expect(result.data.hasPrevPage).toBe(false);
    expect(result.data.averagePriceDisplay).toBeUndefined();
    expect(result.data.items).toHaveLength(2);

    const card = result.data.items[0];
    expect(card.id).toBe("3802537");
    expect(card.href).toBe(`/property/${card.slug}`);
    expect(card.slug).toMatch(/^for-sale\/houses\/terraced-duplexes\/lagos\/lekki\//);
    expect(card.priceNgn).toBe(130_000_000);
    expect(card.priceDisplay).toBe("₦130,000,000");
    expect(card.bedrooms).toBe(3);
    expect(card.bathrooms).toBe(3);
    expect(card.toilets).toBe(4);
    expect(card.photoCount).toBe(19);
    expect(card.thumbnailUrl).toBe(
      "https://images.nigeriapropertycentre.com/properties/images/thumbs/3802537/06b10013a71bb9-affordable-3-bedroom-terrace-duplex-with-a-bq-terraced-duplexes-for-sale-ikota-lekki-lagos.webp",
    );
    expect(card.badges).toEqual(["Premium", "Verified Photos"]);

    expect(result.data.faqs).toHaveLength(2);
    expect(result.data.faqs[0].question).not.toMatch(/Nigeria Property Centre/i);
    expect(result.data.breadcrumbs.length).toBeGreaterThanOrEqual(4);
    assertRelativeHrefs(result.data);
  });

  it("captures averagePriceDisplay only when the page states it", async () => {
    stubFetch(() =>
      htmlResponse(
        `<html><body><h1>3 Bedroom Property for Sale in Lekki, Lagos</h1>
        <p>There are 3,944 3 bedroom properties for sale in Lekki with an average price of ₦260M.</p>
        </body></html>`,
      ),
    );

    const result = await searchListings({ category: "for-sale" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.averagePriceDisplay).toBe("₦260M");
    }
  });

  it("omits averagePriceDisplay when the page does not state it", async () => {
    stubFetch(() => htmlResponse(searchFixture));

    const result = await searchListings({ category: "for-sale" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).not.toHaveProperty("averagePriceDisplay");
    }
  });

  it("returns an empty ok result for a genuine zero-results page", async () => {
    stubFetch(() =>
      htmlResponse(
        `<html><body><h1>No property for sale in Atlantis</h1><p>0 of 0 properties for sale</p></body></html>`,
      ),
    );

    const result = await searchListings({ category: "for-sale" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.items).toEqual([]);
      expect(result.data.totalCount).toBe(0);
    }
  });

  it("maps upstream 404 to NOT_FOUND and 500 to UPSTREAM_UNAVAILABLE", async () => {
    stubFetch(() => htmlResponse("missing", 404));
    const notFound = await searchListings({ category: "for-sale" });
    expect(notFound.ok).toBe(false);
    if (!notFound.ok) {
      expect(notFound.error.code).toBe("NOT_FOUND");
    }

    stubFetch(() => htmlResponse("down", 500));
    const unavailable = await searchListings({ category: "for-sale" });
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

    const pending = searchListings({ category: "for-sale" });
    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    const result = await pending;
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UPSTREAM_TIMEOUT");
      expect(result.error.retryable).toBe(true);
    }
  });
});

describe("detail identity guard", () => {
  const requested =
    "/for-sale/houses/lagos/lekki/ikate-elegushi/9999999-fake-listing";

  it("rejects a final path that differs from the requested detail path", () => {
    const failure = validateDetailResponse(
      requested,
      { upstreamPath: "/for-sale/houses/lagos/lekki/ikate-elegushi/showtype" },
      [],
      "9999999",
    );

    expect(failure).toEqual({
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "Listing not found.",
        retryable: false,
      },
    });
  });

  it("rejects documents with no RealEstateListing identity", () => {
    const failure = validateDetailResponse(requested, { upstreamPath: requested }, [], "9999999");
    expect(failure?.error.code).toBe("NOT_FOUND");
  });

  it("rejects a RealEstateListing whose id belongs to another listing", () => {
    const failure = validateDetailResponse(
      requested,
      { upstreamPath: requested },
      [
        {
          "@type": "RealEstateListing",
          url: "/property/for-sale/houses/lagos/lekki/3801126-real-listing",
        },
      ],
      "9999999",
    );
    expect(failure?.error.code).toBe("NOT_FOUND");
  });

  it("accepts the same id with query/trailing-slash differences", () => {
    const realPath =
      "/for-sale/houses/lagos/lekki/ikate-elegushi/3801126-real-listing";
    const records = [
      {
        "@type": "RealEstateListing",
        url: "/property/for-sale/houses/lagos/lekki/ikate-elegushi/3801126-real-listing",
      },
    ];

    expect(
      validateDetailResponse(realPath, { upstreamPath: `${realPath}?from=card` }, records, "3801126"),
    ).toBeNull();
    expect(
      validateDetailResponse(realPath, { upstreamPath: `${realPath}/` }, records, "3801126"),
    ).toBeNull();
  });
});

describe("property detail parser", () => {
  async function parseFixture() {
    stubFetch(() => htmlResponse(detailFixture));
    return getPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "ikate-elegushi",
      "3801126-vacant-well-built-3-bedroom-terraced-townhouse-with-staff-quarters",
    ]);
  }

  it("parses JSON-LD, escaped gallery payload, specs, agent, and similar listings", async () => {
    const result = await parseFixture();
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const detail = result.data;

    expect(detail.id).toBe("3801126");
    expect(detail.refCode).toBe("380-112-6");
    expect(detail.title).toBe(
      "Vacant Well-Built 3 Bedroom Terraced Townhouse with Staff Quarters",
    );
    expect(detail.priceNgn).toBe(300_000_000);
    expect(detail.priceDisplay).toBe("₦300,000,000");
    expect(detail.category).toBe("for-sale");
    expect(detail.propertyType).toBe("House");
    expect(detail.locationText).toBe(
      "Odiyan Street Near Freedom Way, Ikate Elegushi, Lekki, Lagos",
    );
    expect(detail.state).toBe("Lagos");
    expect(detail.locality).toBe("Lekki");

    expect(detail.galleryImages).toHaveLength(2);
    for (const image of detail.galleryImages) {
      expect(image).toMatch(/^https:\/\/images\.nigeriapropertycentre\.com\//);
      expect(image).not.toContain("\\");
      expect(resolveMediaUrl(image)).toBe(image);
    }
    expect(detail.photoCount).toBe(2);
    expect(detail.thumbnailUrl).toBe(detail.galleryImages[0]);

    expect(detail.fullDescription).toHaveLength(2);
    expect(detail.fullDescription.join(" ")).toContain("staff quarters");
    expect(detail.fullDescription.join(" ")).not.toContain("<");

    expect(detail.specifications).toContainEqual({ label: "Bedrooms", value: "3" });
    expect(detail.specifications).toContainEqual({ label: "Parking spaces", value: "2" });
    expect(detail.amenities).toEqual([]);
    expect(detail.bedrooms).toBe(3);
    expect(detail.bathrooms).toBe(3);
    expect(detail.toilets).toBe(4);
    expect(detail.parkingSpaces).toBe(2);
    expect(detail.areaSqm).toBe("250 sqm");

    expect(detail.agent).toEqual({
      name: "Greenhaven Properties & Development Company Limited",
      slug: "greenhaven-properties-development-company-limited-114183",
      officeLocation: "40B Oduduwa Way, GRA Ikeja, Lagos, Nigeria",
      verified: true,
      readOnly: true,
      memberSince: "January 2021",
    });
    expect(detail.agentName).toBe("Greenhaven Properties & Development Company Limited");
    expect(detail.agentSlug).toBe("greenhaven-properties-development-company-limited-114183");

    expect(detail.areaGuideSummary?.areaName).toBe("Lekki");
    expect(detail.areaGuideSummary?.sections).toHaveLength(2);
    expect(detail.areaGuideSummary?.sections[0].title).toBe("Interesting Facts");

    expect(detail.similarProperties).toHaveLength(1);
    expect(detail.similarProperties[0].href).toBe(
      `/property/${detail.similarProperties[0].slug}`,
    );
    expect(detail.breadcrumbs.length).toBeGreaterThanOrEqual(5);
    expect(detail.datePosted).toBe("2026-12-01T14:26:12+01:00");
    expect(detail.availability).toBe("InStock");

    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain("wa.me");
    expect(serialized).not.toContain("tel:");
    expect(serialized).not.toContain("api.whatsapp.com");
    assertRelativeHrefs(detail);
  });

  it("uses the visible NGN amount when JSON-LD offers are priced in USD", async () => {
    const path = "for-sale/houses/lagos/ikoyi/banana-island/3795758-currency-test";
    stubFetch(() =>
      htmlResponse(
        pricedDetailHtml({
          path,
          offersPrice: "4200000.00",
          priceCurrency: "USD",
          headerSpans:
            '<span class="lg:text-3xl">$4,200,000</span><span>₦5,709,562,887</span>',
        }),
      ),
    );

    const result = await getPropertyDetail(path.split("/"));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.priceDisplay).toBe("₦5,709,562,887");
      expect(result.data.priceNgn).toBe(5_709_562_887);
    }
  });

  it("scrubs contact details from descriptions and specification values", async () => {
    const path = "for-sale/land/lagos/lekki/3806288-contact-test";
    const listing = JSON.stringify({
      "@type": "RealEstateListing",
      url: `https://nigeriapropertycentre.com/${path}`,
      name: "Contact Test Listing",
      offers: {
        "@type": "Offer",
        price: "50000000",
        priceCurrency: "NGN",
        availability: "https://schema.org/InStock",
      },
    });

    stubFetch(() =>
      htmlResponse(`<!doctype html><html><head><script type="application/ld+json">${listing}</script></head><body>
<section>
<h1>Contact Test Listing</h1>
<span>₦50,000,000</span>
<div><svg><use href="#i-map-pin"/></svg><span>Lekki, Lagos</span></div>
</section>
<section>
<h2>About this property</h2>
<p>Inspection: call 08177766119 or WhatsApp wa.me/2348177766119 before Friday.</p>
</section>
<section>
<h2>Property details</h2>
<div><span>Reference ID</span><span>#380-112-6</span></div>
<div><span>Contact</span><span>08076995756</span></div>
<div><span>Email</span><span>sales@example.com</span></div>
</section>
</body></html>`),
    );

    const result = await getPropertyDetail(path.split("/"));

    expect(result.ok).toBe(true);
    if (result.ok) {
      const serialized = JSON.stringify(result.data);
      expect(serialized).not.toMatch(
        /(?<![\w])(?:\+?234|0)[\s.\-]?[789]\d{2}[\s.\-]?\d{3}[\s.\-]?\d{4}(?!\d)/,
      );
      expect(serialized).not.toContain("sales@example.com");
      expect(serialized).not.toContain("wa.me");
      expect(result.data.fullDescription.join(" ")).toContain("[contact hidden]");
      expect(result.data.specifications).toContainEqual({
        label: "Reference ID",
        value: "#380-112-6",
      });
      expect(result.data.specifications).toContainEqual({
        label: "Contact",
        value: "[contact hidden]",
      });
    }
  });

  it("never stores a foreign-currency offer as NGN when no NGN price is shown", async () => {    const path = "for-sale/houses/lagos/ikoyi/banana-island/3795758-currency-test";
    stubFetch(() =>
      htmlResponse(
        pricedDetailHtml({
          path,
          offersPrice: "4200000.00",
          priceCurrency: "USD",
          headerSpans: "<span>$4,200,000</span>",
        }),
      ),
    );

    const result = await getPropertyDetail(path.split("/"));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.priceDisplay).toBe("$4,200,000");
      expect(result.data.priceNgn).toBeNull();
    }
  });

  it("keeps JSON-LD NGN offers authoritative over the DOM price", async () => {
    const path = "for-sale/houses/lagos/ikoyi/banana-island/3795758-currency-test";
    stubFetch(() =>
      htmlResponse(
        pricedDetailHtml({
          path,
          offersPrice: "300000000.00",
          priceCurrency: "NGN",
          headerSpans: "<span>₦300,000,000</span>",
        }),
      ),
    );

    const result = await getPropertyDetail(path.split("/"));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.priceNgn).toBe(300_000_000);
      expect(result.data.priceDisplay).toBe("₦300,000,000");
    }
  });

  it("omits memberSince when the marketed-by block has no member date", async () => {    stubFetch(() => htmlResponse(detailFixture.replace(/Member since[^<]*/i, "")));

    const result = await getPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "ikate-elegushi",
      "3801126-vacant-well-built-3-bedroom-terraced-townhouse-with-staff-quarters",
    ]);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.agent?.name).toBe(
        "Greenhaven Properties & Development Company Limited",
      );
      expect(result.data.agent?.memberSince).toBeUndefined();
    }
  });

  it("returns NOT_FOUND when upstream serves a category page for a dead detail slug", async () => {
    stubFetch(() => htmlResponse(searchFixture));

    const result = await getPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "ikate-elegushi",
      "9999999-fake-listing",
    ]);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "Listing not found.",
        retryable: false,
      },
    });
  });

  it("returns NOT_FOUND when the JSON-LD identity belongs to another listing", async () => {
    stubFetch(() => htmlResponse(detailFixture));

    const result = await getPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "ikate-elegushi",
      "9999999-fake-listing",
    ]);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_FOUND");
      expect(result.error.message).toBe("Listing not found.");
      expect(result.error.retryable).toBe(false);
    }
  });

  it("parses the real 'Features and amenities' checklist into clean values", async () => {
    stubFetch(() => htmlResponse(amenitiesFixture));
    const result = await getPropertyDetail([
      "for-sale",
      "flats-apartments",
      "lagos",
      "lekki",
      "lekki-phase-1",
      "3759220-off-plan-3-bedroom-flat-with-bq",
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const amenities = result.data.amenities;
    expect(amenities.length).toBeGreaterThan(10);
    expect(amenities.slice(0, 3)).toEqual([
      "Fitted kitchen",
      "Air conditioning",
      "POP ceiling",
    ]);
    expect(amenities).toContain("Smart home");
    expect(amenities).toContain("Boys' quarters (BQ)");
    expect(amenities.every((value) => value.length > 0 && !value.includes("<"))).toBe(true);
    expect(new Set(amenities.map((value) => value.toLowerCase())).size).toBe(amenities.length);
  });

  it("supports plain 'Amenities' headings with ul/li lists", async () => {
    stubFetch(() =>
      htmlResponse(
        `<html><body>
          <script type="application/ld+json">{"@type":"RealEstateListing","url":"/for-sale/houses/lagos/lekki/123456-test-home","name":"Test Home"}</script>
          <section><h1>Test Home</h1><span>₦1,000,000</span></section>
          <section><h2>Amenities</h2><ul>
            <li><svg><use href="#i-check"/></svg>Swimming pool</li>
            <li><svg><use href="#i-check"/></svg>24/7 Power</li>
            <li>Swimming pool</li>
            <li> </li>
          </ul></section>
        </body></html>`,
      ),
    );

    const result = await getPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "123456-test-home",
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.amenities).toEqual(["Swimming pool", "24/7 Power"]);
    }
  });

  it.each([
    [[]],
    [["lagos", "lekki"]],
    [["for-sale"]],
    [["for-sale", "houses", "3801126-slug", ".."]],
    [["for-sale", "houses", "lagos", "not-a-detail"]],
  ])("rejects invalid detail slug %j", async (parts) => {
    const result = await getPropertyDetail(parts);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_QUERY");
    }
  });

  it("maps upstream 404 to NOT_FOUND without throwing", async () => {
    stubFetch(() => htmlResponse("missing", 404));
    const result = await getPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "3801126-slug",
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_FOUND");
    }
  });
});

describe("media proxy helpers", () => {
  it("rewrites allowlisted image URLs to same-origin paths", () => {
    const upstream =
      "https://images.nigeriapropertycentre.com/properties/images/thumbs/3802791/photo.webp?width=640";
    expect(mediaProxyPath(upstream)).toBe(
      "/media/properties/images/thumbs/3802791/photo.webp",
    );
    expect(mediaProxyUrl(upstream)).toBe(
      `${siteConfig.url.replace(/\/+$/, "")}/media/properties/images/thumbs/3802791/photo.webp`,
    );
  });

  it("rejects non-listing hosts, bad extensions, and traversal", () => {
    expect(
      mediaProxyPath("https://assets.nigeriapropertycentre.com/guides/lagos.webp"),
    ).toBeNull();
    expect(
      mediaProxyPath("https://images.nigeriapropertycentre.com/properties/image.svg"),
    ).toBeNull();
    expect(
      mediaProxyPath("https://images.nigeriapropertycentre.com/properties/../secret.jpg"),
    ).toBeNull();
    expect(mediaProxyPath("https://evil.com/photo.webp")).toBeNull();
    expect(mediaProxyPath(null)).toBeNull();
  });
});

describe("media proxy route", () => {
  const validPath = [
    "properties",
    "images",
    "thumbs",
    "3802791",
    "photo.webp",
  ];

  it("streams valid images with the required cache and security headers", async () => {
    const bytes = new Uint8Array([0, 1, 2, 3, 4]);
    const mock = stubFetch(
      () =>
        new Response(bytes, {
          status: 200,
          headers: { "content-type": "image/webp", "content-length": "5" },
        }),
    );

    const response = await getMedia(
      new Request("https://chrishomes.test/media/properties/images/thumbs/3802791/photo.webp"),
      { params: Promise.resolve({ path: validPath }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(String(mock.mock.calls[0][0])).toBe(
      "https://images.nigeriapropertycentre.com/properties/images/thumbs/3802791/photo.webp",
    );
  });

  it.each([
    [["properties", "..", "secret.jpg"]],
    [["properties", "image.svg"]],
    [["properties", "image.html"]],
    [["properties", "image.webp.exe"]],
  ])("rejects traversal and non-image paths %j", async (path) => {
    const mock = stubFetch(() => new Response("nope", { status: 200 }));
    const response = await getMedia(
      new Request("https://chrishomes.test/media/x"),
      { params: Promise.resolve({ path }) },
    );
    expect(response.status).toBe(404);
    expect(mock).not.toHaveBeenCalled();
  });

  it("returns 404 when upstream misses", async () => {
    stubFetch(() => new Response("missing", { status: 404 }));
    const response = await getMedia(
      new Request("https://chrishomes.test/media/properties/images/thumbs/1/photo.webp"),
      { params: Promise.resolve({ path: ["properties", "images", "thumbs", "1", "photo.webp"] }) },
    );
    expect(response.status).toBe(404);
  });

  it("refuses cross-origin redirects", async () => {
    const mock = stubFetch(
      () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/photo.webp" },
        }),
    );
    const response = await getMedia(
      new Request("https://chrishomes.test/media/properties/images/thumbs/1/photo.webp"),
      { params: Promise.resolve({ path: ["properties", "images", "thumbs", "1", "photo.webp"] }) },
    );
    expect(response.status).toBe(404);
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("refuses non-image content types", async () => {
    stubFetch(
      () =>
        new Response("<script>alert(1)</script>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    );
    const response = await getMedia(
      new Request("https://chrishomes.test/media/properties/images/thumbs/1/photo.webp"),
      { params: Promise.resolve({ path: ["properties", "images", "thumbs", "1", "photo.webp"] }) },
    );
    expect(response.status).toBe(404);
  });
});

describe("API route handlers", () => {
  it("returns 400 for a missing listing category", async () => {
    const response = await getListingsRoute(
      new Request("https://chrishomes.test/api/listings?state=lagos"),
    );
    expect(response.status).toBe(400);
    const payload = (await response.json()) as { ok: boolean; error: { code: string } };
    expect(payload.ok).toBe(false);
    expect(payload.error.code).toBe("INVALID_QUERY");
  });

  it("returns 400 for invalid numeric and sort values", async () => {
    for (const query of [
      "category=for-sale&bedrooms=-2",
      "category=for-sale&bedrooms=2.5",
      "category=for-sale&page=0",
      "category=for-sale&sort=cheapest",
      "category=nope",
    ]) {
      const response = await getListingsRoute(
        new Request(`https://chrishomes.test/api/listings?${query}`),
      );
      expect(response.status).toBe(400);
    }
  });

  it("returns live listing results as an API envelope", async () => {
    stubFetch(() => htmlResponse(searchFixture));
    const response = await getListingsRoute(
      new Request(
        "https://chrishomes.test/api/listings?category=for-sale&state=lagos&locality=lekki&bedrooms=3",
      ),
    );
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      ok: boolean;
      data?: { items: unknown[]; totalCount: number | null };
    };
    expect(payload.ok).toBe(true);
    expect(payload.data?.items).toHaveLength(2);
    expect(payload.data?.totalCount).toBe(3944);
  });

  it("serves property detail through the catch-all route", async () => {
    stubFetch(() => htmlResponse(detailFixture));
    const response = await getDetailRoute(
      new Request("https://chrishomes.test/api/listings/for-sale/houses/lagos/lekki/3801126-slug"),
      {
        params: Promise.resolve({
          slug: ["for-sale", "houses", "lagos", "lekki", "3801126-slug"],
        }),
      },
    );
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { ok: boolean; data?: { refCode: string } };
    expect(payload.ok).toBe(true);
    expect(payload.data?.refCode).toBe("380-112-6");
  });

  it("returns location suggestions in the LocalSuccess envelope", async () => {
    const response = await getAutocompleteRoute(
      new Request("https://chrishomes.test/api/locations/autocomplete?q=lek"),
    );
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      ok: boolean;
      data: { query: string; suggestions: Array<{ slug: string; href: string }> };
      meta?: unknown;
    };
    expect(payload.ok).toBe(true);
    expect(payload.meta).toBeUndefined();
    expect(payload.data.query).toBe("lek");
    expect(payload.data.suggestions.length).toBeGreaterThan(0);
    expect(payload.data.suggestions.some((entry) => entry.slug === "lekki")).toBe(true);
    for (const suggestion of payload.data.suggestions) {
      expect(suggestion.href).toMatch(/^\/for-sale\//);
    }
  });

  it("returns 400 for an empty autocomplete query", async () => {
    const response = await getAutocompleteRoute(
      new Request("https://chrishomes.test/api/locations/autocomplete?q="),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      ok: false,
      error: { code: "INVALID_QUERY" },
    });
  });
});
