import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiResult, ListingSearchParams, PropertyDetail } from "@/types/property";
import { siteConfig } from "@/config/site";
import { STATE_TAXONOMY } from "@/lib/npc/locations";
import {
  CatalogAreaGuidesSchema,
  CatalogHomepageSchema,
  CatalogMarketReportsSchema,
  CatalogMarketTrendsFileSchema,
  CatalogMetaSchema,
  CatalogPeopleFileSchema,
  CatalogPropertiesManifestSchema,
  CatalogPropertyRecordsSchema,
} from "@/types/catalog";
import {
  fetchUpstream,
  getDataMode,
  isUpstreamCoolingDown,
  markUpstreamFailure,
  resetUpstreamCooldown,
  shouldFallBackToCatalog,
  UPSTREAM_COOLDOWN_MS,
  UPSTREAM_TIMEOUT_MS,
} from "@/lib/npc/client";
import {
  getCatalogAgentProfile,
  getCatalogAgentsDirectory,
  getCatalogAreaGuideDetail,
  getCatalogAreaGuidesIndex,
  getCatalogDeveloperProfile,
  getCatalogDevelopersDirectory,
  getCatalogHomepageData,
  getCatalogMarketReports,
  getCatalogMarketTrends,
  getCatalogPropertyDetail,
  searchCatalogListings,
} from "@/lib/npc/catalog";
import { getAreaGuideDetail, getAreaGuidesIndex } from "@/lib/npc/parsers/area-guides";
import { getAgentsDirectory, getAgentProfile } from "@/lib/npc/parsers/agents";
import { getPropertyDetail } from "@/lib/npc/parsers/detail";
import { getHomepageData } from "@/lib/npc/parsers/homepage";
import { searchListings } from "@/lib/npc/parsers/listings";
import { getMarketReports, getMarketTrends } from "@/lib/npc/parsers/market-trends";
import { mediaProxyPath, mediaProxyUrl } from "@/lib/npc/media";
import { GET as getPropertyDetailRoute } from "@/app/api/listings/[...slug]/route";

/* ------------------------------------------------------------------ */
/* Real committed catalog                                              */
/* ------------------------------------------------------------------ */

function readCatalogFile(name: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`../../src/data/catalog/${name}`, import.meta.url), "utf8"),
  ) as unknown;
}

const propertiesManifest = CatalogPropertiesManifestSchema.parse(
  readCatalogFile("properties.json"),
);
const propertyChunks = propertiesManifest.chunks.map((name) =>
  CatalogPropertyRecordsSchema.parse(readCatalogFile(`properties/${name}.json`)),
);
const properties = propertyChunks.flat();
const homepage = CatalogHomepageSchema.parse(readCatalogFile("homepage.json"));
const agentsFile = CatalogPeopleFileSchema.parse(readCatalogFile("agents.json"));
const developersFile = CatalogPeopleFileSchema.parse(readCatalogFile("developers.json"));
const trendsFile = CatalogMarketTrendsFileSchema.parse(readCatalogFile("market-trends.json"));
const reports = CatalogMarketReportsSchema.parse(readCatalogFile("market-reports.json"));
const guides = CatalogAreaGuidesSchema.parse(readCatalogFile("area-guides.json"));
const catalogMeta = CatalogMetaSchema.parse(readCatalogFile("meta.json"));

const serializedCatalog = JSON.stringify({
  properties,
  homepage,
  agents: agentsFile,
  developers: developersFile,
  trends: trendsFile,
  reports,
  guides,
  meta: catalogMeta,
});

/* Contact-leak scan (display text only; `/media/...` asset names are skipped). */
const CONTACT_PHONE_PATTERN =
  /(?<![\w])(?:\+?234|0)[\s.\-]?[789]\d{2}[\s.\-]?\d{3}[\s.\-]?\d{4}(?!\d)/;
const CONTACT_EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const CONTACT_TEL_PATTERN = /\btel:\S/i;
const CONTACT_WA_PATTERN = /\b(?:wa\.me|api\.whatsapp\.com|t\.me|telegram\.me)\//i;
const CONTACT_SKIP_KEYS: ReadonlySet<string> = new Set([
  "id",
  "slug",
  "href",
  "refCode",
  "capturedAt",
  "datePosted",
  "addedDate",
  "thumbnailUrl",
  "galleryImages",
  "logoUrl",
  "imageUrl",
  "upstreamPath",
  "chunks",
]);

function findContactLeaks(root: unknown): string[] {
  const hits: string[] = [];
  const walk = (value: unknown, key: string): void => {
    if (typeof value === "string") {
      if (
        CONTACT_SKIP_KEYS.has(key) ||
        value.startsWith("/") ||
        value.startsWith("http")
      ) {
        return;
      }
      if (
        CONTACT_PHONE_PATTERN.test(value) ||
        CONTACT_EMAIL_PATTERN.test(value) ||
        CONTACT_TEL_PATTERN.test(value) ||
        CONTACT_WA_PATTERN.test(value)
      ) {
        hits.push(`${key}: ${value.slice(0, 120)}`);
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        walk(entry, key);
      }
      return;
    }
    if (value && typeof value === "object") {
      for (const [childKey, child] of Object.entries(value)) {
        walk(child, childKey);
      }
    }
  };
  walk(root, "catalog");
  return hits;
}

const details: PropertyDetail[] = properties.map((record) => record.detail);

function routeType(slug: string): string | null {
  const segments = slug.split("/");
  const offset = segments[1] === "short-let" ? 1 : 0;
  const candidate = segments[1 + offset] ?? "";
  if (candidate === "commercial") {
    return segments[2 + offset] === "offices" ? "office-space" : "commercial-property";
  }
  return ["houses", "flats-apartments", "land", "commercial-property", "office-space"].includes(
    candidate,
  )
    ? candidate
    : null;
}

function recordById(id: string) {
  const found = properties.find((record) => record.detail.id === id);
  if (!found) {
    throw new Error(`Missing catalog record ${id}`);
  }
  return found;
}

function expectCatalogSuccess<T>(result: ApiResult<T>): T {
  if (!result.ok) {
    throw new Error(
      `Expected catalog success, received ${result.error.code}: ${result.error.message}`,
    );
  }
  expect(result.meta.source).toBe("catalog");
  return result.data;
}

function slugify(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const STATE_SLUG_BY_NAME = new Map(
  STATE_TAXONOMY.map((state) => [state.name.toLowerCase(), state.slug]),
);

function stateSlugOf(detail: { state?: string }): string | null {
  return STATE_SLUG_BY_NAME.get((detail.state ?? "").toLowerCase()) ?? null;
}

/**
 * States an agent can be filtered by: the same fields the directory engine uses
 * (`location` text and each active listing's `state`).
 */
function personStateSlugs(record: {
  location: string;
  activeListings: Array<{ state?: string }>;
}): Set<string> {
  const slugs = new Set<string>();
  for (const part of record.location.split(",")) {
    const slug = STATE_SLUG_BY_NAME.get(part.trim().toLowerCase());
    if (slug) {
      slugs.add(slug);
    }
  }
  for (const listing of record.activeListings) {
    const slug = STATE_SLUG_BY_NAME.get((listing.state ?? "").toLowerCase());
    if (slug) {
      slugs.add(slug);
    }
  }
  return slugs;
}

beforeEach(() => {
  resetUpstreamCooldown();
  delete process.env.CHRIS_DATA_MODE;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetUpstreamCooldown();
  delete process.env.CHRIS_DATA_MODE;
});

/* ------------------------------------------------------------------ */
/* Catalog integrity audit                                             */
/* ------------------------------------------------------------------ */

describe("committed catalog breadth", () => {
  it("meets the minimum record counts", () => {
    expect(properties.length).toBeGreaterThanOrEqual(900);
    expect(agentsFile.records.length).toBeGreaterThanOrEqual(150);
    expect(developersFile.records.length).toBeGreaterThanOrEqual(40);
    expect(trendsFile.trends).toHaveLength(5);
    expect(reports.length).toBeGreaterThanOrEqual(1);
    expect(guides.length).toBeGreaterThanOrEqual(15);
  });

  it("merges property chunks without duplicates and matches the manifest", () => {
    expect(propertyChunks).toHaveLength(propertiesManifest.chunks.length);
    expect(propertiesManifest.count).toBe(properties.length);

    const ids = properties.map((record) => record.detail.id);
    expect(new Set(ids).size).toBe(ids.length);

    const slugs = properties.map((record) => record.detail.slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    for (const chunk of propertyChunks) {
      expect(chunk.length).toBeLessThanOrEqual(200);
    }
  });

  it("reports catalog counts that match the files", () => {
    expect(catalogMeta.counts.properties).toBe(properties.length);
    expect(catalogMeta.counts.agents).toBe(agentsFile.records.length);
    expect(catalogMeta.counts.developers).toBe(developersFile.records.length);
    expect(catalogMeta.counts.marketTrends).toBe(trendsFile.trends.length);
    expect(catalogMeta.counts.marketReports).toBe(reports.length);
    expect(catalogMeta.counts.areaGuides).toBe(guides.length);
    expect(Number.isNaN(Date.parse(catalogMeta.capturedAt))).toBe(false);
  });

  it("covers every category, type, subtype, and at least fifteen states", () => {
    const categories = new Set(details.map((detail) => detail.category));
    expect(categories).toEqual(new Set(["for-sale", "for-rent", "short-let"]));

    const types = new Set(details.map((detail) => routeType(detail.slug)).filter(Boolean));
    expect(types).toEqual(
      new Set([
        "houses",
        "flats-apartments",
        "land",
        "commercial-property",
        "office-space",
      ]),
    );

    const states = new Set(details.map((detail) => detail.state).filter(Boolean));
    expect(states.size).toBeGreaterThanOrEqual(15);

    const localities = new Set(
      details
        .filter((detail) => detail.locality)
        .map((detail) => `${detail.state ?? ""}/${detail.locality}`),
    );
    expect(localities.size).toBeGreaterThanOrEqual(100);

    const subtypes = new Set(
      properties
        .map((record) => record.subtype)
        .filter((subtype): subtype is string => subtype !== null),
    );
    expect(subtypes.size).toBeGreaterThanOrEqual(8);

    /* office-space is a rent-only type and must have real records. */
    const rentOffices = details.filter(
      (detail) =>
        detail.category === "for-rent" && routeType(detail.slug) === "office-space",
    );
    expect(rentOffices.length).toBeGreaterThanOrEqual(1);

    const counts = {
      "for-sale": details.filter((detail) => detail.category === "for-sale").length,
      "for-rent": details.filter((detail) => detail.category === "for-rent").length,
      "short-let": details.filter((detail) => detail.category === "short-let").length,
    };
    expect(counts["for-sale"]).toBeGreaterThanOrEqual(400);
    expect(counts["for-rent"]).toBeGreaterThanOrEqual(300);
    expect(counts["short-let"]).toBeGreaterThanOrEqual(150);
  });

  it("deduplicates listing ids and keeps unique slugs", () => {
    expect(new Set(details.map((detail) => detail.id)).size).toBe(details.length);
    expect(new Set(details.map((detail) => detail.slug)).size).toBe(details.length);
  });

  it("has no missing critical fields on any listing", () => {
    for (const record of properties) {
      const detail = record.detail;
      expect(detail.thumbnailUrl, detail.id).toMatch(/^\/media\//);
      expect(detail.galleryImages.length, detail.id).toBeGreaterThanOrEqual(1);
      expect(detail.photoCount, detail.id).toBe(detail.galleryImages.length);
      expect(detail.fullDescription.join(" ").length, detail.id).toBeGreaterThan(0);
      expect(detail.specifications.length, detail.id).toBeGreaterThanOrEqual(3);
      expect(detail.breadcrumbs.length, detail.id).toBeGreaterThanOrEqual(2);
      expect(detail.priceDisplay.length, detail.id).toBeGreaterThan(0);
      expect(detail.locationText.length, detail.id).toBeGreaterThan(0);
      expect(detail.state, detail.id).toBeTruthy();
      expect(detail.locality, detail.id).toBeTruthy();
      expect(detail.href, detail.id).toBe(`/property/${detail.slug}`);
      expect(detail.badges.length, detail.id).toBeGreaterThanOrEqual(0);
      expect(Number.isNaN(Date.parse(detail.datePosted ?? "")), detail.id).toBe(false);
      expect(detail.agent, detail.id).not.toBeNull();
      expect(detail.agent?.readOnly, detail.id).toBe(true);
      expect(detail.agent?.slug, detail.id).toBeTruthy();
      expect(detail.similarProperties, detail.id).toEqual([]);
    }
  });

  it("links every listing agent to a captured agent or developer profile", () => {
    const known = new Set([
      ...agentsFile.records.map((record) => record.slug),
      ...developersFile.records.map((record) => record.slug),
    ]);
    for (const detail of details) {
      expect(known.has(detail.agent?.slug ?? ""), detail.id).toBe(true);
    }
  });

  it("keeps every image on the same-origin media proxy", () => {
    for (const detail of details) {
      for (const image of detail.galleryImages) {
        expect(image).toMatch(/^\/media\//);
      }
    }
    for (const record of [...agentsFile.records, ...developersFile.records]) {
      if (record.logoUrl !== null) {
        expect(record.logoUrl).toMatch(/^\/media\//);
      }
      for (const listing of record.activeListings) {
        if (listing.thumbnailUrl !== null) {
          expect(listing.thumbnailUrl).toMatch(/^\/media\//);
        }
      }
    }
    for (const guide of guides) {
      if (guide.imageUrl !== null) {
        expect(guide.imageUrl).toMatch(/^\/media\//);
      }
      for (const listing of guide.relatedListings) {
        if (listing.thumbnailUrl !== null) {
          expect(listing.thumbnailUrl).toMatch(/^\/media\//);
        }
      }
    }
    for (const listing of [...homepage.featuredListings, ...homepage.latestListings]) {
      if (listing.thumbnailUrl !== null) {
        expect(listing.thumbnailUrl).toMatch(/^\/media\//);
      }
    }
    for (const agent of homepage.featuredAgents) {
      if (agent.logoUrl !== null) {
        expect(agent.logoUrl).toMatch(/^\/media\//);
      }
    }
  });

  it("has no NPC branding, ads, trackers, or tracking params anywhere", () => {
    const lower = serializedCatalog.toLowerCase();
    for (const token of [
      "nigeriapropertycentre",
      "nigeria property centre",
      "(npc)",
      "adsbygoogle",
      "doubleclick",
      "googletagmanager",
      "clarity.ms",
      "onesignal",
      "sentry",
      "utm_",
      "gclid",
      "fbclid",
      "wa.me",
    ]) {
      expect(lower, `banned token: ${token}`).not.toContain(token);
    }
    expect(/\btel:/i.test(serializedCatalog)).toBe(false);
    expect(/\bmailto:/i.test(serializedCatalog)).toBe(false);
  });

  it("has no phone numbers, emails, tel/wa links in display text", () => {
    const leaks = findContactLeaks({
      properties,
      homepage,
      agents: agentsFile,
      developers: developersFile,
      trends: trendsFile,
      reports,
      guides,
      meta: catalogMeta,
    });

    expect(leaks.slice(0, 5), leaks.slice(0, 5).join("\n")).toEqual([]);
    expect(leaks).toHaveLength(0);
  });

  it("leaks no phone numbers or emails in agent/developer fields", () => {
    const phone =
      /(?:\+?234|0)[\s.-]?\d{2,4}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/;
    const email = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
    const external = /(?:https?:\/\/|www\.)\S+/i;

    for (const record of [...agentsFile.records, ...developersFile.records]) {
      const fields = [record.name, record.location, record.summary ?? "", ...record.about];
      for (const field of fields) {
        expect(phone.test(field), `${record.slug}: ${field}`).toBe(false);
        expect(email.test(field), `${record.slug}: ${field}`).toBe(false);
        expect(external.test(field), `${record.slug}: ${field}`).toBe(false);
      }
      expect(record.readOnly).toBe(true);
      expect(record.about.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("keeps five market trends with rendered tables and series", () => {
    const slugs = trendsFile.trends.map((trend) => trend.metricSlug).sort();
    expect(slugs).toEqual([
      "affordability-gap",
      "average-prices",
      "demand-trends",
      "diaspora-demand",
      "time-to-let-and-sell",
    ]);
    for (const trend of trendsFile.trends) {
      expect(trend.summaryParagraphs.length).toBeGreaterThanOrEqual(1);
      expect(trend.tables.length).toBeGreaterThanOrEqual(1);
      expect(trend.chartSeries.length).toBeGreaterThanOrEqual(1);
      expect(trend.title.length).toBeGreaterThan(0);
    }
  });

  it("keeps homepage carousels and directories complete", () => {
    expect(homepage.featuredListings).toHaveLength(9);
    expect(homepage.latestListings).toHaveLength(9);
    expect(homepage.categoryCounts.length).toBeGreaterThanOrEqual(3);
    expect(homepage.popularStates.length).toBeGreaterThanOrEqual(4);
    expect(homepage.featuredAgents.length).toBeGreaterThanOrEqual(6);
    expect(homepage.stats?.length ?? 0).toBeGreaterThanOrEqual(1);

    const featuredIds = new Set(homepage.featuredListings.map((listing) => listing.id));
    for (const listing of homepage.latestListings) {
      expect(featuredIds.has(listing.id)).toBe(false);
    }

    for (const state of homepage.popularStates) {
      expect(state.localities.length).toBeGreaterThanOrEqual(1);
    }

    expect(agentsFile.directory.states.length).toBeGreaterThanOrEqual(6);
    expect(agentsFile.records.length).toBeGreaterThanOrEqual(150);
    expect(developersFile.records.length).toBeGreaterThanOrEqual(40);
  });

  it("keeps area guides complete enough to render every section", () => {
    for (const guide of guides) {
      expect(guide.href).toBe(`/area-guides/${guide.slug}`);
      expect(guide.sections.length).toBeGreaterThanOrEqual(1);
      expect(guide.excerpt.length).toBeGreaterThan(0);
      expect(guide.state.length).toBeGreaterThan(0);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Search / filter / sort / pagination engine                          */
/* ------------------------------------------------------------------ */

describe("catalog search engine", () => {
  it("returns a paginated category search with catalog provenance", () => {
    const data = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale" }),
    );
    expect(data.items.length).toBeLessThanOrEqual(20);
    expect(data.totalCount).toBeGreaterThanOrEqual(80);
    expect(data.heading).toContain("for Sale");
  });

  it("filters by every available property type, including the commercial alias", () => {
    const pairs = new Set<string>();
    for (const detail of details) {
      const type = routeType(detail.slug);
      if (type) {
        pairs.add(`${detail.category}|${type}`);
      }
    }
    for (const pair of pairs) {
      const [category, type] = pair.split("|") as [ListingSearchParams["category"], string];
      /* Short-let has no type routes upstream, so it is asserted separately. */
      if (category === "short-let") {
        continue;
      }
      /* `office-space` is rent-only (Phase 1 contract); asserted below. */
      if (type === "office-space") {
        continue;
      }
      const data = expectCatalogSuccess(
        searchCatalogListings({ category, type }),
      );
      expect(data.items.length, pair).toBeGreaterThan(0);
      for (const item of data.items) {
        expect(routeType(item.slug)).toBe(type);
      }
    }

    const shortLet = expectCatalogSuccess(
      searchCatalogListings({ category: "short-let" }),
    );
    expect(shortLet.items.length).toBeGreaterThan(0);
    for (const item of shortLet.items) {
      expect(item.category).toBe("short-let");
      expect(item.slug.startsWith("for-rent/short-let/")).toBe(true);
    }

    /* `office-space` is a rent-only type: allowed for for-rent, refused for for-sale. */
    const rentOffices = expectCatalogSuccess(
      searchCatalogListings({ category: "for-rent", type: "office-space" }),
    );
    expect(rentOffices.items.length).toBeGreaterThan(0);
    for (const item of rentOffices.items) {
      expect(routeType(item.slug)).toBe("office-space");
    }

    const saleOffices = searchCatalogListings({
      category: "for-sale",
      type: "office-space",
    });
    expect(saleOffices.ok).toBe(false);
    if (!saleOffices.ok) {
      expect(saleOffices.error.code).toBe("INVALID_QUERY");
    }

    const alias = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", type: "commercial" }),
    );
    expect(alias.items.length).toBeGreaterThan(0);
    for (const item of alias.items) {
      expect(routeType(item.slug)).toBe("commercial-property");
    }

    const rentAlias = expectCatalogSuccess(
      searchCatalogListings({ category: "for-rent", type: "commercial" }),
    );
    expect(rentAlias.items.length).toBeGreaterThan(0);
    for (const item of rentAlias.items) {
      expect(routeType(item.slug)).toBe("commercial-property");
    }
  });

  it("rejects unsupported type/category combinations", () => {
    const result = searchCatalogListings({ category: "short-let", type: "houses" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_QUERY");
    }
  });

  it("filters by subtype and sub-locality tags", () => {
    const withSubtype = properties.find(
      (record) => record.subtype !== null && record.detail.category !== "short-let",
    );
    expect(withSubtype).toBeDefined();
    if (!withSubtype) {
      return;
    }
    const type = routeType(withSubtype.detail.slug);
    const result = searchCatalogListings({
      category: withSubtype.detail.category,
      ...(type ? { type } : {}),
      subtype: withSubtype.subtype ?? undefined,
    });
    const data = expectCatalogSuccess(result);
    expect(data.items.length).toBeGreaterThan(0);
    for (const item of data.items) {
      expect(recordById(item.id).subtype).toBe(withSubtype.subtype);
    }

    const withSubLocality = properties.find((record) => record.subLocality !== null);
    if (withSubLocality) {
      const stateSlug = stateSlugOf(withSubLocality.detail);
      const localitySlug = slugify(withSubLocality.detail.locality);
      expect(stateSlug).toBeTruthy();
      const data = expectCatalogSuccess(
        searchCatalogListings({
          category: withSubLocality.detail.category,
          state: stateSlug ?? undefined,
          locality: localitySlug,
          subLocality: withSubLocality.subLocality ?? undefined,
        }),
      );
      expect(data.items.length).toBeGreaterThan(0);
      for (const item of data.items) {
        expect(recordById(item.id).subLocality).toBe(withSubLocality.subLocality);
      }
    }
  });

  it("filters by state and locality", () => {
    const stateCounts = new Map<string, number>();
    for (const detail of details) {
      const stateSlug = stateSlugOf(detail);
      if (stateSlug) {
        stateCounts.set(stateSlug, (stateCounts.get(stateSlug) ?? 0) + 1);
      }
    }
    const [stateSlug] = [...stateCounts.entries()].sort((left, right) => right[1] - left[1])[0];
    const data = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", state: stateSlug }),
    );
    expect(data.items.length).toBeGreaterThan(0);
    for (const item of data.items) {
      expect(stateSlugOf(recordById(item.id).detail)).toBe(stateSlug);
    }

    const withLocality = details.find((detail) => detail.locality && stateSlugOf(detail));
    expect(withLocality).toBeDefined();
    if (withLocality) {
      const result = expectCatalogSuccess(
        searchCatalogListings({
          category: withLocality.category,
          state: stateSlugOf(withLocality) ?? undefined,
          locality: slugify(withLocality.locality),
        }),
      );
      expect(result.items.length).toBeGreaterThan(0);
    }
  });

  it("supports the 6+ bedroom band and exact bedroom counts", () => {
    const sixPlus = details.find((detail) => (detail.bedrooms ?? 0) >= 6);
    expect(sixPlus).toBeDefined();
    if (sixPlus) {
      const data = expectCatalogSuccess(
        searchCatalogListings({ category: sixPlus.category, bedrooms: 6 }),
      );
      expect(data.items.length).toBeGreaterThan(0);
      for (const item of data.items) {
        expect(item.bedrooms ?? 0).toBeGreaterThanOrEqual(6);
      }
    }

    const exact = details.find((detail) => detail.bedrooms === 3);
    expect(exact).toBeDefined();
    if (exact) {
      const data = expectCatalogSuccess(
        searchCatalogListings({ category: exact.category, bedrooms: 3 }),
      );
      expect(data.items.length).toBeGreaterThan(0);
      for (const item of data.items) {
        expect(item.bedrooms).toBe(3);
      }
    }
  });

  it("filters on minprice and maxprice", () => {
    const salePrices = details
      .filter((detail) => detail.category === "for-sale" && detail.priceNgn !== null)
      .map((detail) => detail.priceNgn as number)
      .sort((left, right) => left - right);
    const median = salePrices[Math.floor(salePrices.length / 2)];
    expect(median).toBeDefined();

    const maxData = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", maxprice: median }),
    );
    expect(maxData.items.length).toBeGreaterThan(0);
    for (const item of maxData.items) {
      expect(item.priceNgn ?? 0).toBeLessThanOrEqual(median);
    }

    const minData = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", minprice: median }),
    );
    for (const item of minData.items) {
      expect(item.priceNgn ?? 0).toBeGreaterThanOrEqual(median);
    }

    const invalid = searchCatalogListings({ category: "for-sale", minprice: 10, maxprice: 1 });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("INVALID_QUERY");
    }
  });

  it("filters on furnished, serviced and shared tags", () => {
    for (const flag of ["furnished", "serviced", "shared"] as const) {
      const sample = properties.find((record) => record[flag]);
      expect(sample, flag).toBeDefined();
      if (!sample) {
        continue;
      }
      const result = searchCatalogListings({
        category: sample.detail.category,
        [flag]: true,
      });
      const data = expectCatalogSuccess(result);
      expect(data.items.length, flag).toBeGreaterThan(0);
      for (const item of data.items) {
        expect(recordById(item.id)[flag], `${flag} ${item.id}`).toBe(true);
      }
    }
  });

  it("matches multi-term keywords across titles, descriptions and amenities", () => {
    const sample = details.find((detail) => /^[A-Za-z]{5,}\b/.test(detail.title));
    expect(sample).toBeDefined();
    if (!sample) {
      return;
    }
    const term = /^[A-Za-z]{5,}/.exec(sample.title)?.[0] ?? "";
    const data = expectCatalogSuccess(
      searchCatalogListings({ category: sample.category, keywords: term }),
    );
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items.some((item) => item.id === sample.id)).toBe(true);

    const none = expectCatalogSuccess(
      searchCatalogListings({ category: sample.category, keywords: "zzzznonexistentterm" }),
    );
    expect(none.items).toHaveLength(0);
    expect(none.totalCount).toBe(0);
  });

  it("finds listings by reference/id prefix", () => {
    const sample = details[0];
    const data = expectCatalogSuccess(
      searchCatalogListings({ category: sample.category, ref: sample.id.slice(0, 5) }),
    );
    expect(data.items.some((item) => item.id === sample.id)).toBe(true);
  });

  it("sorts by newest, price ascending, and price descending", () => {
    const newest = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", sort: "newest" }),
    );
    const newestTimes = newest.items.map((item) =>
      Date.parse(recordById(item.id).detail.datePosted ?? "") || 0,
    );
    for (let index = 1; index < newestTimes.length; index += 1) {
      expect(newestTimes[index]).toBeLessThanOrEqual(newestTimes[index - 1]);
    }

    const ascending = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", sort: "price-asc" }),
    );
    const ascendingPrices = ascending.items.map(
      (item) => recordById(item.id).detail.priceNgn ?? Number.POSITIVE_INFINITY,
    );
    for (let index = 1; index < ascendingPrices.length; index += 1) {
      expect(ascendingPrices[index]).toBeGreaterThanOrEqual(ascendingPrices[index - 1]);
    }

    const descending = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", sort: "price-desc" }),
    );
    const descendingPrices = descending.items.map(
      (item) => recordById(item.id).detail.priceNgn ?? Number.NEGATIVE_INFINITY,
    );
    for (let index = 1; index < descendingPrices.length; index += 1) {
      expect(descendingPrices[index]).toBeLessThanOrEqual(descendingPrices[index - 1]);
    }
  });

  it("paginates without repeating items and clamps out-of-range pages", () => {
    const first = expectCatalogSuccess(searchCatalogListings({ category: "for-sale", sort: "price-asc" }));
    expect(first.totalPages).toBeGreaterThanOrEqual(2);
    expect(first.currentPage).toBe(1);
    expect(first.hasNextPage).toBe(true);
    expect(first.hasPrevPage).toBe(false);

    const second = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", sort: "price-asc", page: 2 }),
    );
    expect(second.currentPage).toBe(2);

    const firstIds = new Set(first.items.map((item) => item.id));
    for (const item of second.items) {
      expect(firstIds.has(item.id)).toBe(false);
    }

    const clamped = expectCatalogSuccess(
      searchCatalogListings({ category: "for-sale", sort: "price-asc", page: 999 }),
    );
    expect(clamped.currentPage).toBe(clamped.totalPages);
  });

  it("returns a clean empty result for impossible filters", () => {
    const data = expectCatalogSuccess(searchCatalogListings({ category: "for-sale", minprice: 1_000_000_000_000_000 }));
    expect(data.items).toHaveLength(0);
    expect(data.totalCount).toBe(0);
    expect(data.totalPages).toBe(0);
    expect(data.faqs).toHaveLength(0);
    expect(data.averagePriceDisplay).toBeUndefined();
  });
});

/* ------------------------------------------------------------------ */
/* Detail, directories, trends, guides                                 */
/* ------------------------------------------------------------------ */

describe("catalog detail and directory lookups", () => {
  it("resolves a detail by exact slug and by trailing id", () => {
    const sample = details[0];
    const bySlug = expectCatalogSuccess(
      getCatalogPropertyDetail(sample.slug.split("/")),
    );
    expect(bySlug.id).toBe(sample.id);
    expect(bySlug.similarProperties.length).toBeLessThanOrEqual(6);
    expect(bySlug.similarProperties.some((item) => item.id === sample.id)).toBe(false);

    const byId = expectCatalogSuccess(getCatalogPropertyDetail([sample.id]));
    expect(byId.id).toBe(sample.id);
  });

  it("returns NOT_FOUND for unknown slugs and INVALID_QUERY for bad segments", () => {
    const missing = getCatalogPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "9999999-missing-listing",
    ]);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("NOT_FOUND");
    }

    const invalid = getCatalogPropertyDetail(["for-sale", "houses", "../etc"]);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("INVALID_QUERY");
    }
  });

  it("paginates the agents directory and filters by q and state", () => {
    const first = expectCatalogSuccess(getCatalogAgentsDirectory({}));

    expect(first.items.length).toBe(18);
    expect(first.totalPages).toBeGreaterThanOrEqual(2);
    expect(first.hasNextPage).toBe(true);
    expect(first.states.length).toBeGreaterThanOrEqual(6);
    expect(first.breadcrumbs.length).toBeGreaterThanOrEqual(2);

    const second = expectCatalogSuccess(
      getCatalogAgentsDirectory({ page: 2 }),
    );
    expect(second.currentPage).toBe(2);
    const firstSlugs = new Set(first.items.map((item) => item.slug));
    for (const item of second.items) {
      expect(firstSlugs.has(item.slug)).toBe(false);
    }

    const target = first.items[0];
    const query = target.name.split(/\s+/)[0].slice(0, 5);
    const searched = expectCatalogSuccess(
      getCatalogAgentsDirectory({ q: query }),
    );
    expect(searched.items.length).toBeGreaterThan(0);
    expect(searched.items.some((item) => item.slug === target.slug)).toBe(true);

    const invalidState = getCatalogAgentsDirectory({ state: "atlantis" });
    expect(invalidState.ok).toBe(false);
    if (!invalidState.ok) {
      expect(invalidState.error.code).toBe("INVALID_QUERY");
    }
  });

  it("filters the agents directory by a captured state", () => {
    const withState = agentsFile.records.find(
      (record) => personStateSlugs(record).size > 0,
    );
    expect(withState).toBeDefined();

    const stateSlug = withState
      ? [...personStateSlugs(withState)][0]
      : agentsFile.directory.states[0]?.slug;
    expect(stateSlug).toBeTruthy();
    if (!stateSlug) {
      return;
    }

    /* The directory facet must advertise every state we filter by. */
    expect(
      agentsFile.directory.states.some((state) => state.slug === stateSlug),
    ).toBe(true);

    const data = expectCatalogSuccess(
      getCatalogAgentsDirectory({ state: stateSlug }),
    );
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.heading.length).toBeGreaterThan(0);

    for (const item of data.items) {
      const record = agentsFile.records.find((entry) => entry.slug === item.slug);
      expect(record).toBeDefined();
      if (record) {
        expect(personStateSlugs(record).has(stateSlug), item.slug).toBe(true);
      }
    }
  });

  it("resolves agent and developer profiles with role isolation", () => {
    const agent = agentsFile.records[0];
    const profile = expectCatalogSuccess(
      getCatalogAgentProfile(agent.slug),
    );
    expect(profile.slug).toBe(agent.slug);
    expect(profile.readOnly).toBe(true);

    const byId = expectCatalogSuccess(getCatalogAgentProfile(agent.id));
    expect(byId.id).toBe(agent.id);

    const missing = getCatalogAgentProfile("nobody-here-999999");
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("NOT_FOUND");
    }

    const developer = developersFile.records[0];
    const developerProfile = expectCatalogSuccess(
      getCatalogDeveloperProfile(developer.slug),
    );
    expect(developerProfile.slug).toBe(developer.slug);

    const crossRole = getCatalogAgentProfile(developer.slug);
    expect(crossRole.ok).toBe(false);
    if (!crossRole.ok) {
      expect(crossRole.error.code).toBe("NOT_FOUND");
    }

    const developerDirectory = expectCatalogSuccess(getCatalogDevelopersDirectory({}));
    expect(developerDirectory.items.length).toBeGreaterThan(0);
    for (const item of developerDirectory.items) {
      expect(item.role).toBe("developer");
    }
  });

  it("resolves bare property ids from the catalog and 404s unknown ids", async () => {
    process.env.CHRIS_DATA_MODE = "catalog";
    const sample = details[0];

    const detail = await getPropertyDetail([sample.id]);
    expect(detail.ok).toBe(true);
    if (detail.ok) {
      expect(detail.data.id).toBe(sample.id);
      expect(detail.meta.source).toBe("catalog");
    }

    const missing = await getPropertyDetail(["9999999"]);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("NOT_FOUND");
    }

    const response = await getPropertyDetailRoute(
      new Request(`https://chrisomes.test/api/listings/${sample.id}`),
      { params: Promise.resolve({ slug: [sample.id] }) },
    );
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      ok: boolean;
      data?: { id: string };
    };
    expect(payload.ok).toBe(true);
    expect(payload.data?.id).toBe(sample.id);

    const missingResponse = await getPropertyDetailRoute(
      new Request("https://chrisomes.test/api/listings/9999999"),
      { params: Promise.resolve({ slug: ["9999999"] }) },
    );
    expect(missingResponse.status).toBe(404);

    process.env.CHRIS_DATA_MODE = "auto";
    const auto = await getPropertyDetail([sample.id]);
    expect(auto.ok).toBe(true);

    process.env.CHRIS_DATA_MODE = "live";
    const live = await getPropertyDetail([sample.id]);
    expect(live.ok).toBe(false);
    if (!live.ok) {
      expect(live.error.code).toBe("NOT_FOUND");
    }
  });

  it("serves the homepage payload from the catalog", () => {
    const data = expectCatalogSuccess(
      getCatalogHomepageData(),
    );
    expect(data.featuredListings).toHaveLength(9);
    expect(data.stats?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  it("serves all five market trends and rejects unknown metrics", () => {
    for (const metric of [
      "average-prices",
      "demand-trends",
      "diaspora-demand",
      "affordability-gap",
      "time-to-let-and-sell",
    ]) {
      const data = expectCatalogSuccess(getCatalogMarketTrends(metric));
      expect(data.metricSlug).toBe(metric);
      expect(data.tables.length).toBeGreaterThan(0);
      expect(data.chartSeries.length).toBeGreaterThan(0);
    }

    const defaultMetric = expectCatalogSuccess(
      getCatalogMarketTrends(),
    );
    expect(defaultMetric.metricSlug).toBe("average-prices");

    const invalid = getCatalogMarketTrends("not-a-metric");
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("INVALID_QUERY");
    }
  });

  it("serves market reports with matching hrefs", () => {
    const data = expectCatalogSuccess(
      getCatalogMarketReports(),
    );
    expect(data.length).toBeGreaterThanOrEqual(1);
    for (const report of data) {
      expect(report.href).toBe(`/market-reports/${report.slug}`);
    }
  });

  it("serves area guides with hydrated listings and honest 404s", () => {
    const index = expectCatalogSuccess(
      getCatalogAreaGuidesIndex(),
    );
    expect(index.length).toBeGreaterThanOrEqual(15);

    const guide = index[0];
    const detail = expectCatalogSuccess(getCatalogAreaGuideDetail(guide.slug.split("/")));
    expect(detail.slug).toBe(guide.slug);
    expect(detail.sections.length).toBeGreaterThanOrEqual(1);
    expect(detail.relatedListings.length).toBeLessThanOrEqual(9);

    const missing = getCatalogAreaGuideDetail(["lagos", "nowhere-at-all"]);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("NOT_FOUND");
    }

    const invalidSegments = getCatalogAreaGuideDetail(["lagos"]);
    expect(invalidSegments.ok).toBe(false);
    if (!invalidSegments.ok) {
      expect(invalidSegments.error.code).toBe("INVALID_QUERY");
    }

    const invalidState = getCatalogAreaGuideDetail(["atlantis", "lekki"]);
    expect(invalidState.ok).toBe(false);
    if (!invalidState.ok) {
      expect(invalidState.error.code).toBe("INVALID_QUERY");
    }
  });
});

/* ------------------------------------------------------------------ */
/* Data mode, cooldown, and loader fallback routing                    */
/* ------------------------------------------------------------------ */

function htmlResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

describe("data mode and upstream cooldown", () => {
  it("defaults to auto and ignores unknown values", () => {
    expect(getDataMode()).toBe("auto");
    process.env.CHRIS_DATA_MODE = "CATALOG";
    expect(getDataMode()).toBe("catalog");
    process.env.CHRIS_DATA_MODE = "live";
    expect(getDataMode()).toBe("live");
    process.env.CHRIS_DATA_MODE = "banana";
    expect(getDataMode()).toBe("auto");
  });

  it("never falls back for NOT_FOUND or INVALID_QUERY", () => {
    expect(shouldFallBackToCatalog("NOT_FOUND")).toBe(false);
    expect(shouldFallBackToCatalog("INVALID_QUERY")).toBe(false);
    expect(shouldFallBackToCatalog("UPSTREAM_TIMEOUT")).toBe(true);
    expect(shouldFallBackToCatalog("UPSTREAM_UNAVAILABLE")).toBe(true);
    expect(shouldFallBackToCatalog("PARSE_ERROR")).toBe(true);
  });

  it("records a cooldown only in auto mode", () => {
    markUpstreamFailure();
    expect(isUpstreamCoolingDown()).toBe(true);

    resetUpstreamCooldown();
    process.env.CHRIS_DATA_MODE = "live";
    markUpstreamFailure();
    expect(isUpstreamCoolingDown()).toBe(false);

    process.env.CHRIS_DATA_MODE = "catalog";
    markUpstreamFailure();
    expect(isUpstreamCoolingDown()).toBe(false);
  });

  it("expires the cooldown after 60 seconds", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-04T10:00:00.000Z"));
    markUpstreamFailure();
    expect(isUpstreamCoolingDown()).toBe(true);

    vi.advanceTimersByTime(UPSTREAM_COOLDOWN_MS + 1000);
    expect(isUpstreamCoolingDown()).toBe(false);
  });

  it("marks the cooldown on 403, 503, and non-ok responses", async () => {
    for (const status of [403, 503, 500]) {
      resetUpstreamCooldown();
      vi.stubGlobal("fetch", vi.fn(async () => new Response("blocked", { status })));
      const result = await fetchUpstream("/for-sale", { revalidate: 300 });
      expect(result.ok).toBe(false);
      expect(isUpstreamCoolingDown()).toBe(true);
      vi.unstubAllGlobals();
    }
  });

  it("does not mark the cooldown on a 404", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("missing", { status: 404 })));
    const result = await fetchUpstream("/for-sale", { revalidate: 300 });
    expect(result.ok).toBe(false);
    expect(isUpstreamCoolingDown()).toBe(false);
  });
});

describe("loader fallback routing", () => {
  it("skips the network entirely in catalog mode", async () => {
    process.env.CHRIS_DATA_MODE = "catalog";
    const fetchMock = vi.fn(async () => htmlResponse("should not be used"));
    vi.stubGlobal("fetch", fetchMock);

    const listings = expectCatalogSuccess(
      await searchListings({ category: "for-sale" }),
    );
    expect(listings.items.length).toBeGreaterThan(0);

    const homepageData = expectCatalogSuccess(
      await getHomepageData(),
    );
    expect(homepageData.featuredListings).toHaveLength(9);

    const agents = expectCatalogSuccess(await getAgentsDirectory({}));
    expect(agents.items.length).toBeGreaterThan(0);

    const detail = expectCatalogSuccess(
      await getPropertyDetail(details[0].slug.split("/")),
    );
    expect(detail.id).toBe(details[0].id);

    const trends = expectCatalogSuccess(await getMarketTrends());
    expect(trends.metricSlug).toBe("average-prices");

    const reports = expectCatalogSuccess(await getMarketReports());
    expect(reports.length).toBeGreaterThanOrEqual(1);

    const guideIndex = expectCatalogSuccess(await getAreaGuidesIndex());
    expect(guideIndex.length).toBeGreaterThanOrEqual(15);

    const guide = expectCatalogSuccess(
      await getAreaGuideDetail(guides[0].slug.split("/")),
    );
    expect(guide.slug).toBe(guides[0].slug);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to catalog on 502/503 in auto mode", async () => {
    const fetchMock = vi.fn(async () => new Response("blocked", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const listings = expectCatalogSuccess(
      await searchListings({ category: "for-rent" }),
    );
    expect(listings.items.length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resetUpstreamCooldown();

    const homepageData = expectCatalogSuccess(
      await getHomepageData(),
    );
    expect(homepageData.featuredListings).toHaveLength(9);

    resetUpstreamCooldown();

    const agents = expectCatalogSuccess(await getAgentsDirectory({}));
    expect(agents.items.length).toBeGreaterThan(0);

    resetUpstreamCooldown();

    const detail = expectCatalogSuccess(
      await getPropertyDetail(details[0].slug.split("/")),
    );
    expect(detail.id).toBe(details[0].id);
  });

  it("falls back to catalog on an upstream timeout in auto mode", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
      void input;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
          { once: true },
        );
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const pending = searchListings({ category: "short-let" });
    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    const result = await pending;

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.meta.source).toBe("catalog");
      expect(result.data.items.length).toBeGreaterThan(0);
    }
    expect(isUpstreamCoolingDown()).toBe(true);
  });

  it("never hides a live 404 behind catalog data", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("missing", { status: 404 })));
    const result = await getPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "9999999-missing-listing",
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_FOUND");
    }
  });

  it("never falls back for an invalid query and never touches the network", async () => {
    const fetchMock = vi.fn(async () => htmlResponse("<html></html>"));
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchListings({ category: "for-sale", type: "spaceship" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_QUERY");
    }
    expect(fetchMock).not.toHaveBeenCalled();

    const detail = await getPropertyDetail(["for-sale", "houses"]);
    expect(detail.ok).toBe(false);
    if (!detail.ok) {
      expect(detail.error.code).toBe("INVALID_QUERY");
    }

    const trend = await getMarketTrends("bogus-metric");
    expect(trend.ok).toBe(false);
    if (!trend.ok) {
      expect(trend.error.code).toBe("INVALID_QUERY");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("short-circuits to catalog during the cooldown without fetching", async () => {
    markUpstreamFailure();
    expect(isUpstreamCoolingDown()).toBe(true);

    const fetchMock = vi.fn(async () => htmlResponse("<html></html>"));
    vi.stubGlobal("fetch", fetchMock);

    const result = expectCatalogSuccess(
      await searchListings({ category: "for-sale" }),
    );
    expect(result.items.length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();

    const profile = expectCatalogSuccess(
      await getAgentProfile(agentsFile.records[0].slug),
    );
    expect(profile.slug).toBe(agentsFile.records[0].slug);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns upstream failures untouched in live mode", async () => {
    process.env.CHRIS_DATA_MODE = "live";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("blocked", { status: 503 })));

    const listings = await searchListings({ category: "for-sale" });
    expect(listings.ok).toBe(false);
    if (!listings.ok) {
      expect(listings.error.code).toBe("UPSTREAM_UNAVAILABLE");
    }

    const detail = await getPropertyDetail(details[0].slug.split("/"));
    expect(detail.ok).toBe(false);
    if (!detail.ok) {
      expect(detail.error.code).toBe("UPSTREAM_UNAVAILABLE");
    }

    const trend = await getMarketTrends();
    expect(trend.ok).toBe(false);
    if (!trend.ok) {
      expect(trend.error.code).toBe("UPSTREAM_UNAVAILABLE");
    }

    expect(isUpstreamCoolingDown()).toBe(false);
  });

  it("still 404s unknown catalog slugs in catalog mode", async () => {
    process.env.CHRIS_DATA_MODE = "catalog";

    const detail = await getPropertyDetail([
      "for-sale",
      "houses",
      "lagos",
      "lekki",
      "9999999-missing-listing",
    ]);
    expect(detail.ok).toBe(false);
    if (!detail.ok) {
      expect(detail.error.code).toBe("NOT_FOUND");
    }

    const profile = await getAgentProfile("nobody-here-999999");
    expect(profile.ok).toBe(false);
    if (!profile.ok) {
      expect(profile.error.code).toBe("NOT_FOUND");
    }

    const guide = await getAreaGuideDetail(["lagos", "nowhere-at-all"]);
    expect(guide.ok).toBe(false);
    if (!guide.ok) {
      expect(guide.error.code).toBe("NOT_FOUND");
    }
  });

  it("falls back to catalog when upstream markup cannot be parsed", async () => {
    // Force a parse failure inside the live path, then prove `auto` still serves
    // the catalog while `live` surfaces the parse error.
    vi.resetModules();
    vi.doMock("@/lib/npc/sanitize", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/npc/sanitize")>();
      return {
        ...actual,
        sanitizeHtml: () => {
          throw new Error("forced parse failure");
        },
      };
    });

    try {
      const { getHomepageData: isolatedHomepage } = await import(
        "@/lib/npc/parsers/homepage"
      );
      vi.stubGlobal("fetch", vi.fn(async () => htmlResponse("<html><body></body></html>")));

      process.env.CHRIS_DATA_MODE = "auto";
      const auto = await isolatedHomepage();
      expect(auto.ok).toBe(true);
      if (auto.ok) {
        expect(auto.meta.source).toBe("catalog");
      }

      resetUpstreamCooldown();
      process.env.CHRIS_DATA_MODE = "live";
      const live = await isolatedHomepage();
      expect(live.ok).toBe(false);
      if (!live.ok) {
        expect(live.error.code).toBe("PARSE_ERROR");
      }
    } finally {
      vi.doUnmock("@/lib/npc/sanitize");
      vi.resetModules();
    }
  });
});

/* ------------------------------------------------------------------ */
/* Media helper extension                                              */
/* ------------------------------------------------------------------ */

describe("media proxy accepts catalog paths", () => {
  it("passes validated /media paths through unchanged", () => {
    const path = "/media/properties/images/3783806/photo-1.webp";
    expect(mediaProxyPath(path)).toBe(path);
    expect(mediaProxyUrl(path)).toBe(
      `${siteConfig.url.replace(/\/+$/, "")}${path}`,
    );
  });

  it("rejects malformed /media paths and unknown hosts", () => {
    expect(mediaProxyPath("/media/../etc/passwd.webp")).toBeNull();
    expect(mediaProxyPath("/media/properties/images/foo.html")).toBeNull();
    expect(mediaProxyPath("/media//double.webp")).toBeNull();
    expect(mediaProxyPath("https://evil.example/photo.webp")).toBeNull();
  });
});
