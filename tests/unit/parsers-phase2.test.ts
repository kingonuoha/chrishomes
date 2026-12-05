import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  AgentDetail,
  AgentDirectoryResponse,
  ApiResult,
} from "@/types/property";
import { GET as getAgentsRoute } from "@/app/api/agents/route";
import { GET as getAgentProfileRoute } from "@/app/api/agents/[slug]/route";
import { GET as getDevelopersRoute } from "@/app/api/developers/route";
import { GET as getDeveloperProfileRoute } from "@/app/api/developers/[slug]/route";
import { UPSTREAM_TIMEOUT_MS } from "@/lib/npc/client";
import { STATE_TAXONOMY } from "@/lib/npc/locations";
import { mediaProxyPath } from "@/lib/npc/media";
import {
  loadSanitizedDocument,
  scrubContactDetails,
} from "@/lib/npc/parsers/shared";
import {
  buildUpstreamDirectoryPath,
  getAgentProfile,
  getAgentsDirectory,
  getDeveloperProfile,
  getDevelopersDirectory,
  resolveProfileSlug,
  stripContactDetails,
  validateProfileResponse,
} from "@/lib/npc/parsers/agents";

/*
 * Phase 2 asserts strict live upstream semantics. Automatic catalog fallback
 * (D-002 revised) is covered by `catalog-fallback.test.ts`, so pin live mode.
 */
process.env.CHRIS_DATA_MODE = "live";

const fixture = (name: string): string =>
  readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8");

const agentsDirectoryFixture = fixture("agents-directory-trimmed.html");
const developersDirectoryFixture = fixture("developers-directory-trimmed.html");
const agentProfileFixture = fixture("agent-profile-trimmed.html");
const developerProfileFixture = fixture("developer-profile-trimmed.html");
const listingMismatchFixture = fixture("agent-profile-listing-mismatch-trimmed.html");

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

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function expectCleanPayload(value: unknown): void {
  // `images.`/`assets.` media URLs are intentionally unmodified upstream URLs
  // (`D-003`); every other upstream reference must be gone.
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
  expect(text).not.toContain("09137785096");
  expect(text).not.toContain("09031586998");
  expect(text).not.toContain("08169222741");
  expect(text).not.toContain("2349137785096");
}

describe("buildUpstreamDirectoryPath", () => {
  it("builds the national agents directory with the shared cache window", () => {
    const result = buildUpstreamDirectoryPath("agent", {});
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/agents");
      expect(result.meta.revalidateSeconds).toBe(600);
      expect(result.meta.upstreamPath).toBe("/agents");
    }
  });

  it("maps state, search, and page onto the verified upstream routes", () => {
    const result = buildUpstreamDirectoryPath("agent", {
      q: "  ikeja  ",
      state: "Lagos",
      page: 2,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/lagos/agents?search=ikeja&page=2");
      expect(result.meta.upstreamPath).toBe("/lagos/agents");
    }
  });

  it("uses the state-scoped developer path", () => {
    const result = buildUpstreamDirectoryPath("developer", { state: "lagos" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/lagos/developers");
      expect(result.meta.revalidateSeconds).toBe(600);
    }
  });

  it("omits page 1 from the query string", () => {
    const result = buildUpstreamDirectoryPath("agent", { page: 1 });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/agents");
    }
  });

  const invalidCases: Array<[string, Parameters<typeof buildUpstreamDirectoryPath>[1]]> = [
    ["unknown state", { state: "atlantis" }],
    ["blank search", { q: "   " }],
    ["out of range page", { page: 0 }],
    ["non integer page", { page: 2.5 }],
  ];

  for (const [label, params] of invalidCases) {
    it(`rejects ${label} with INVALID_QUERY`, () => {
      const result = buildUpstreamDirectoryPath("agent", params);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INVALID_QUERY");
        expect(result.error.retryable).toBe(false);
      }
    });
  }
});

describe("resolveProfileSlug", () => {
  it("accepts a bare <slug>-<numericId> segment", () => {
    expect(resolveProfileSlug("360-degree-properties-ltd-101848")).toEqual({
      slug: "360-degree-properties-ltd-101848",
    });
  });

  const rejected = [
    "",
    "   ",
    "..",
    "foo/bar-123",
    "../../etc/passwd",
    "Upper-Case-123",
    "no-numeric-id",
    "trailing-123\u0000",
  ];

  for (const slug of rejected) {
    it(`rejects ${JSON.stringify(slug)}`, () => {
      const resolution = resolveProfileSlug(slug);
      expect(resolution.slug).toBeUndefined();
      expect(resolution.failure?.error.code).toBe("INVALID_QUERY");
    });
  }
});

describe("getAgentsDirectory", () => {
  it("parses heading, totals, pagination, and breadcrumbs", async () => {
    stubFetch(() => htmlResponse(agentsDirectoryFixture));
    const result = await getAgentsDirectory({});

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.data.heading).toBe("Real Estate Agents in Nigeria");
    expect(result.data.totalCount).toBe(17_366);
    expect(result.data.currentPage).toBe(1);
    expect(result.data.totalPages).toBe(869);
    expect(result.data.hasNextPage).toBe(true);
    expect(result.data.hasPrevPage).toBe(false);
    expect(result.data.breadcrumbs).toEqual([{ label: "Estate Agents", href: "/agents" }]);
    expect(result.meta.upstreamPath).toBe("/agents");
    expect(result.meta.revalidateSeconds).toBe(600);
  });

  it("parses directory cards, dedupes responsive duplicates, and keeps only the page role", async () => {
    stubFetch(() => htmlResponse(agentsDirectoryFixture));
    const result = await getAgentsDirectory({});

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data.items).toHaveLength(2);

    const first = result.data.items[0];
    expect(first).toEqual({
      id: "101848",
      slug: "360-degree-properties-ltd-101848",
      role: "agent",
      name: "360 Degree Properties LTD",
      logoUrl:
        "https://images.nigeriapropertycentre.com/properties/profiles/101848-1624347859.jpeg",
      location: "Plot 36, Udeco Medical Road, Chevron, Lekki, Lagos, Nigeria",
      verified: true,
      listingCountText: "2,197 listings",
      summary: "6 yrs on ChrisHomes · Active in Lekki, Ikoyi, Victoria Island (VI)",
    });

    expect(mediaProxyPath(first.logoUrl)).toBe(
      "/media/properties/profiles/101848-1624347859.jpeg",
    );

    const second = result.data.items[1];
    expect(second.logoUrl).toBeNull();
    expect(second.verified).toBe(false);
    expect(second.listingCountText).toBe("1 listing");

    expect(result.data.items.some((item) => item.slug.includes("loyalty-homes"))).toBe(false);
  });

  it("parses the featured carousel and rewrites upstream links to ChrisHomes routes", async () => {
    stubFetch(() => htmlResponse(agentsDirectoryFixture));
    const result = await getAgentsDirectory({});

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data.featured).toHaveLength(3);
    expect(result.data.featured.map((item) => item.slug)).toEqual([
      "360-degree-properties-ltd-101848",
      "knight-angels-realties-ltd-101753",
      "torys-realty-131504",
    ]);
    expect(result.data.featured[1].name).toBe("Knight Angels Realties LTD");
    expect(result.data.featured[2].logoUrl).toBeNull();
    expect(result.data.featured.every((item) => item.role === "agent")).toBe(true);
  });

  it("exposes the curated, upstream-verified state facet", async () => {
    stubFetch(() => htmlResponse(agentsDirectoryFixture));
    const result = await getAgentsDirectory({});

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data.states).toEqual(
      STATE_TAXONOMY.map((state) => ({ name: state.name, slug: state.slug })),
    );
    const slugs = result.data.states.map((state) => state.slug);
    expect(slugs).toContain("lagos");
    expect(slugs).toContain("abuja");
  });

  it("reports an honest empty directory for a zero-provider state page", async () => {
    stubFetch(() =>
      htmlResponse(
        `<html><body><main><h1>Real Estate Agents with Property in Zamfara</h1>
        <p>0 estate agents listing across Zamfara.</p>
        <p>Browse 0 estate agents listing properties across Zamfara.</p></main></body></html>`,
      ),
    );

    const result = await getAgentsDirectory({ state: "zamfara" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.items).toEqual([]);
      expect(result.data.totalCount).toBe(0);
      expect(result.data.currentPage).toBe(1);
      expect(result.data.totalPages).toBe(0);
      expect(result.data.hasNextPage).toBe(false);
      expect(result.data.hasPrevPage).toBe(false);
    }
  });

  it("strips ads, trackers, 1x1 pixels, and contact links before parsing", () => {
    const $ = loadSanitizedDocument(agentsDirectoryFixture);
    expect($("ins.adsbygoogle").length).toBe(0);
    expect($(".ad-slot").length).toBe(0);
    expect($("iframe").length).toBe(0);
    expect($('script:not([type="application/ld+json"])').length).toBe(0);
    expect($('img[width="1"][height="1"]').length).toBe(0);
    expect($('a[href*="wa.me"]').length).toBe(0);
    expect($('a[href*="googletagmanager"]').length).toBe(0);
  });

  it("keeps the parsed payload free of upstream brands, phones, and tracking", async () => {
    stubFetch(() => htmlResponse(agentsDirectoryFixture));
    const result = await getAgentsDirectory({ state: "lagos", q: "ikeja", page: 2 });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expectCleanPayload(result.data);
    }
  });

  it("maps upstream 404 to NOT_FOUND and 500 to UPSTREAM_UNAVAILABLE", async () => {
    stubFetch(() => htmlResponse("missing", 404));
    const notFound = await getAgentsDirectory({});
    expect(notFound.ok).toBe(false);
    if (!notFound.ok) {
      expect(notFound.error.code).toBe("NOT_FOUND");
    }

    stubFetch(() => htmlResponse("down", 500));
    const unavailable = await getAgentsDirectory({});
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

    const pending = getAgentsDirectory({});
    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    const result = await pending;
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UPSTREAM_TIMEOUT");
      expect(result.error.retryable).toBe(true);
    }
  });
});

describe("getDevelopersDirectory", () => {
  it("parses the developers directory with the developer role", async () => {
    stubFetch(() => htmlResponse(developersDirectoryFixture));
    const result = await getDevelopersDirectory({});

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data.heading).toBe("Property Developers in Nigeria");
    expect(result.data.totalCount).toBe(1_940);
    expect(result.data.totalPages).toBe(97);
    expect(result.data.hasNextPage).toBe(true);
    expect(result.data.items).toHaveLength(1);
    expect(result.data.items[0].role).toBe("developer");
    expect(result.data.items[0].slug).toBe("loyalty-homes-limited-77389");
    expect(result.data.items[0].verified).toBe(true);
    expect(result.data.items[0].listingCountText).toBe("3,389 listings");
    expect(result.data.items[0].location).toBe(
      "Plot 413 Omofade Crescent Omole Phase 1, Ikeja, Lagos, Nigeria",
    );
    expect(result.data.featured).toHaveLength(2);
    expect(result.data.featured[1].name).toBe("Kinchozi Enterprise");
    expect(result.data.breadcrumbs).toEqual([
      { label: "Property Developers", href: "/developers" },
    ]);
    expectCleanPayload(result.data);
  });
});

describe("getAgentProfile", () => {
  it("parses the read-only profile header with the active-listing count", async () => {
    stubFetch(() => htmlResponse(agentProfileFixture));
    const result = await getAgentProfile("360-degree-properties-ltd-101848");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data).toMatchObject({
      id: "101848",
      slug: "360-degree-properties-ltd-101848",
      role: "agent",
      name: "360 Degree Properties LTD",
      logoUrl:
        "https://images.nigeriapropertycentre.com/properties/profiles/101848-1624347859.jpeg",
      location: "Plot 36, Udeco Medical Road, Chevron, Lekki, Lagos, Nigeria",
      verified: true,
      listingCountText: "2,195 listings",
      summary: "6 yrs on ChrisHomes · 105 areas across Lagos, Ogun & Oyo · Active in Lekki, Ikoyi, Victoria Island (VI)",
      readOnly: true,
    });
    expect(result.meta.upstreamPath).toBe("/agents/360-degree-properties-ltd-101848");
  });

  it("extracts about paragraphs while removing phones, emails, and WhatsApp links", async () => {
    stubFetch(() => htmlResponse(agentProfileFixture));
    const result = await getAgentProfile("360-degree-properties-ltd-101848");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data.about).toHaveLength(2);
    expect(result.data.about[0]).toContain("Property Administration");
    expect(result.data.about[1]).toContain("Speak to our team on");
    expect(result.data.about[1]).toContain("Email [contact hidden] for a brochure");

    const aboutText = result.data.about.join(" ");
    expect(aboutText).not.toContain("09137785096");
    expect(aboutText).not.toContain("wa.me");
    expect(aboutText).not.toContain("hello@example.com");
    expect(aboutText).not.toContain("@");
    expect(aboutText).not.toMatch(/Nigeria Property Centre/);
  });

  it("parses active listings through the shared listing-card parser", async () => {
    stubFetch(() => htmlResponse(agentProfileFixture));
    const result = await getAgentProfile("360-degree-properties-ltd-101848");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data.activeListings).toHaveLength(2);
    const [rental, sale] = result.data.activeListings;
    expect(rental.id).toBe("3803925");
    expect(rental.href).toBe(
      "/property/for-rent/flats-apartments/lagos/lekki/lekki-phase-1/3803925-3-bedroom-apartment",
    );
    expect(rental.priceDisplay).toBe("₦15,000,000");
    expect(sale.id).toBe("3244219");
    expect(sale.category).toBe("for-sale");
    expect(sale.title).toBe("Beautiful 3 Bedroom Terraced Duplex with BQ");
  });

  it("keeps the whole profile payload free of upstream brands, phones, and tracking", async () => {
    stubFetch(() => htmlResponse(agentProfileFixture));
    const result = await getAgentProfile("360-degree-properties-ltd-101848");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expectCleanPayload(result.data);
    expect(result.data.activeListings.every((listing) => listing.href.startsWith("/property/"))).toBe(
      true,
    );
  });

  const invalidSlugs = ["", "..", "foo/bar-123", "Upper-Case-123", "no-numeric-id"];

  for (const slug of invalidSlugs) {
    it(`rejects the invalid slug ${JSON.stringify(slug)} without a request`, async () => {
      const fetchMock = stubFetch(() => htmlResponse(agentProfileFixture));
      const result = await getAgentProfile(slug);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INVALID_QUERY");
      }
      expect(fetchMock).not.toHaveBeenCalled();
    });
  }

  it("maps an upstream 404 to NOT_FOUND", async () => {
    stubFetch(() => htmlResponse("missing", 404));
    const result = await getAgentProfile("nonexistent-foo-999999999");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_FOUND");
      expect(result.error.retryable).toBe(false);
    }
  });

  it("rejects a listing-style document with no provider identity", async () => {
    stubFetch(() => htmlResponse(listingMismatchFixture));
    const result = await getAgentProfile("another-agency-999999");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_FOUND");
    }
  });

  it("rejects a role redirect (`/agents/...` → `/developers/...`) as NOT_FOUND", async () => {
    stubFetch((url) => {
      if (url.includes("/developers/")) {
        return htmlResponse(developerProfileFixture);
      }
      return new Response(null, {
        status: 301,
        headers: {
          location:
            "https://nigeriapropertycentre.com/developers/loyalty-homes-limited-77389",
        },
      });
    });

    const result = await getAgentProfile("loyalty-homes-limited-77389");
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

    const pending = getAgentProfile("360-degree-properties-ltd-101848");
    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    const result = await pending;
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UPSTREAM_TIMEOUT");
      expect(result.error.retryable).toBe(true);
    }
  });
});

describe("getDeveloperProfile", () => {
  it("parses a read-only developer profile with about copy and listings", async () => {
    stubFetch(() => htmlResponse(developerProfileFixture));
    const result = await getDeveloperProfile("loyalty-homes-limited-77389");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.data).toMatchObject({
      id: "77389",
      slug: "loyalty-homes-limited-77389",
      role: "developer",
      name: "Loyalty Homes Limited",
      verified: true,
      listingCountText: "3,389 listings",
      summary: "7 yrs on ChrisHomes · 79 areas across Lagos, Ogun & Abuja · Active in Ikeja, Lekki",
      readOnly: true,
    });
    expect(result.data.about).toHaveLength(2);
    expect(result.data.about[0]).toContain("existing for a decade");
    expect(result.data.about.join(" ")).not.toContain("08169222741");
    expect(result.data.activeListings).toHaveLength(2);
    expect(result.data.location).toBe(
      "Plot 413 Omofade Crescent Omole Phase 1, Ikeja, Lagos, Nigeria",
    );
    expectCleanPayload(result.data);
  });
});

describe("validateProfileResponse", () => {
  const requestedPath = "/agents/360-degree-properties-ltd-101848";

  it("accepts a matching final path and identity", () => {
    const failure = validateProfileResponse(
      requestedPath,
      { upstreamPath: requestedPath },
      [{ "@type": "RealEstateAgent", url: requestedPath }],
    );
    expect(failure).toBeNull();
  });

  it("rejects a final path that differs from the requested profile", () => {
    const failure = validateProfileResponse(
      requestedPath,
      { upstreamPath: "/developers/360-degree-properties-ltd-101848" },
      [{ "@type": "RealEstateAgent", url: "/developers/360-degree-properties-ltd-101848" }],
    );
    expect(failure?.error.code).toBe("NOT_FOUND");
  });

  it("rejects documents without a provider identity", () => {
    const failure = validateProfileResponse(
      requestedPath,
      { upstreamPath: requestedPath },
      [],
    );
    expect(failure?.error.code).toBe("NOT_FOUND");
  });

  it("rejects an identity that points at another profile", () => {
    const failure = validateProfileResponse(
      requestedPath,
      { upstreamPath: requestedPath },
      [{ "@type": "RealEstateAgent", url: "/agents/another-agency-999999" }],
    );
    expect(failure?.error.code).toBe("NOT_FOUND");
  });
});

describe("agent & developer API routes", () => {
  it("GET /api/agents forwards q, state, and page to the loader", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      return htmlResponse(agentsDirectoryFixture);
    });

    const response = await getAgentsRoute(
      new Request("http://localhost/api/agents?q=ikeja&state=lagos&page=2"),
    );
    const body: ApiResult<AgentDirectoryResponse> = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(urls[0]).toBe(
      "https://nigeriapropertycentre.com/lagos/agents?search=ikeja&page=2",
    );
  });

  it("GET /api/agents returns 400 for an invalid page", async () => {
    const fetchMock = stubFetch(() => htmlResponse(agentsDirectoryFixture));
    const response = await getAgentsRoute(
      new Request("http://localhost/api/agents?page=abc"),
    );
    const body: ApiResult<AgentDirectoryResponse> = await response.json();

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    if (!body.ok) {
      expect(body.error.code).toBe("INVALID_QUERY");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("GET /api/agents/[slug] returns the profile envelope", async () => {
    stubFetch(() => htmlResponse(agentProfileFixture));
    const response = await getAgentProfileRoute(
      new Request("http://localhost/api/agents/360-degree-properties-ltd-101848"),
      { params: Promise.resolve({ slug: "360-degree-properties-ltd-101848" }) },
    );
    const body: ApiResult<AgentDetail> = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    if (body.ok) {
      expect(body.data.readOnly).toBe(true);
      expect(body.data.slug).toBe("360-degree-properties-ltd-101848");
    }
  });

  it("GET /api/agents/[slug] maps NOT_FOUND to a 404 envelope", async () => {
    stubFetch(() => htmlResponse("missing", 404));
    const response = await getAgentProfileRoute(
      new Request("http://localhost/api/agents/nonexistent-foo-999999999"),
      { params: Promise.resolve({ slug: "nonexistent-foo-999999999" }) },
    );
    const body: ApiResult<AgentDetail> = await response.json();

    expect(response.status).toBe(404);
    expect(body.ok).toBe(false);
    if (!body.ok) {
      expect(body.error.code).toBe("NOT_FOUND");
    }
  });

  it("GET /api/developers returns the developer directory", async () => {
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      return htmlResponse(developersDirectoryFixture);
    });

    const response = await getDevelopersRoute(
      new Request("http://localhost/api/developers?state=lagos"),
    );
    const body: ApiResult<AgentDirectoryResponse> = await response.json();

    expect(response.status).toBe(200);
    expect(urls[0]).toBe("https://nigeriapropertycentre.com/lagos/developers");
    expect(body.ok).toBe(true);
    if (body.ok) {
      expect(body.data.items[0].role).toBe("developer");
    }
  });

  it("GET /api/developers/[slug] returns the developer profile envelope", async () => {
    stubFetch(() => htmlResponse(developerProfileFixture));
    const response = await getDeveloperProfileRoute(
      new Request("http://localhost/api/developers/loyalty-homes-limited-77389"),
      { params: Promise.resolve({ slug: "loyalty-homes-limited-77389" }) },
    );
    const body: ApiResult<AgentDetail> = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    if (body.ok) {
      expect(body.data.role).toBe("developer");
      expect(body.data.readOnly).toBe(true);
    }
  });
});

describe("stripContactDetails", () => {
  it("removes phone numbers, WhatsApp URLs, emails, and external links", () => {
    const cleaned = stripContactDetails(
      "Call 09137785096 or 08169222741, WhatsApp https://wa.me/2349137785096, email sales@example.com",
    );
    expect(cleaned).toBe(
      "Call [contact hidden] or [contact hidden], WhatsApp [contact hidden] email [contact hidden]",
    );
    expect(cleaned).not.toMatch(/\d{7,}/);
  });
});

describe("scrubContactDetails", () => {
  it.each([
    "08031234567",
    "0803 123 4567",
    "0803.123.4567",
    "0803-123-4567",
    "+2348031234567",
    "+234 803 123 4567",
    "2348031234567",
    "07065266133",
    "09137785096",
  ])("hides the Nigerian mobile number %s", (phone) => {
    expect(scrubContactDetails(`Call ${phone} now`)).toBe(
      "Call [contact hidden] now",
    );
  });

  it("hides tel, WhatsApp, Telegram, and email contact channels", () => {
    expect(scrubContactDetails("tel:+2348031234567")).toBe("[contact hidden]");
    expect(scrubContactDetails("https://wa.me/2348031234567")).toBe(
      "[contact hidden]",
    );
    expect(scrubContactDetails("api.whatsapp.com/send?phone=2348031234567")).toBe(
      "[contact hidden]",
    );
    expect(scrubContactDetails("t.me/someagent")).toBe("[contact hidden]");
    expect(scrubContactDetails("sales@example.com")).toBe("[contact hidden]");
    expect(scrubContactDetails("www.someagent.com")).toBe("[contact hidden]");
    expect(scrubContactDetails("hotel: 08031234567")).toBe(
      "hotel: [contact hidden]",
    );
  });

  it("collapses repeated hidden tokens", () => {
    expect(scrubContactDetails("08031234567 08031234567")).toBe(
      "[contact hidden]",
    );
    expect(scrubContactDetails("tel:08031234567, wa.me/2348031234567")).toBe(
      "[contact hidden]",
    );
    expect(scrubContactDetails("[contact hidden][contact hidden]")).toBe(
      "[contact hidden]",
    );
  });

  it.each(["₦1,200,000", "2026-12-04", "Ref #380-112-6", "Listing 3795758"])(
    "never mangles %s",
    (value) => {
      expect(scrubContactDetails(value)).toBe(value);
    },
  );
});
