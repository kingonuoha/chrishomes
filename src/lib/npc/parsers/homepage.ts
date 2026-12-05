import type { CheerioAPI } from "cheerio";
import type {
  AgentSummary,
  ApiFailure,
  ApiResult,
  HomepageData,
  HomepageStat,
} from "@/types/property";
import { HomepageDataSchema } from "@/types/property";
import {
  fetchUpstream,
  getDataMode,
  isUpstreamCoolingDown,
  REVALIDATE_SECONDS,
  shouldFallBackToCatalog,
} from "@/lib/npc/client";
import { getCatalogHomepageData } from "@/lib/npc/catalog";
import { resolveMediaUrl } from "@/lib/npc/media";
import { rewriteUpstreamUrl } from "@/lib/npc/sanitize";
import {
  cleanText,
  loadSanitizedDocument,
  parseListingCards,
  type QueryScope,
} from "@/lib/npc/parsers/shared";

const HOMEPAGE_TAGS = ["homepage"] as const;
const LATEST_TAGS = ["homepage", "listings"] as const;

function sectionForHeading($: CheerioAPI, pattern: RegExp): QueryScope | null {
  const heading = $("h2")
    .toArray()
    .map((element) => $(element))
    .find((candidate) => pattern.test(cleanText(candidate.text())));
  return heading ? heading.closest("section") : null;
}

function relativePath(rawHref: string): string | null {
  const rewritten = rewriteUpstreamUrl(rawHref.trim());
  if (!rewritten.startsWith("/")) {
    return null;
  }
  return rewritten.split(/[?#]/)[0] || null;
}

function parseCategoryCounts($: CheerioAPI): HomepageData["categoryCounts"] {
  const section = sectionForHeading($, /what kind of property/i);
  if (!section) {
    return [];
  }

  const seen = new Set<string>();
  const categories: HomepageData["categoryCounts"] = [];

  section.find("a[href]").each((_, element) => {
    const $anchor = $(element);
    const href = relativePath($anchor.attr("href") ?? "");
    if (!href || seen.has(href)) {
      return;
    }

    const texts = $anchor
      .find("span")
      .toArray()
      .filter((node) => $(node).children().length === 0)
      .map((node) => cleanText($(node).text()))
      .filter(Boolean);

    const countLabel = texts.find((text) => /\d[\d,]*\+?\s+listings?/i.test(text));
    const label = texts.find((text) => text !== countLabel && !/^listings?$/i.test(text));
    if (!label || !countLabel) {
      return;
    }

    const iconHref = $anchor.find("use").first().attr("href") ?? "";
    const iconKey = iconHref.replace(/^.*#i-/, "").trim() || "property";

    seen.add(href);
    categories.push({ label, href, countLabel, iconKey });
  });

  return categories.slice(0, 6);
}

function parsePopularStates($: CheerioAPI): HomepageData["popularStates"] {
  const section = sectionForHeading($, /explore property by city/i);
  if (!section) {
    return [];
  }

  const seen = new Set<string>();
  const states: HomepageData["popularStates"] = [];

  section.find("a[href]").each((_, element) => {
    const $anchor = $(element);
    const path = relativePath($anchor.attr("href") ?? "");
    if (!path) {
      return;
    }
    const segments = path.split("/").filter(Boolean);
    if (segments.length !== 1) {
      return;
    }
    const slug = segments[0];
    if (seen.has(slug)) {
      return;
    }

    const name = $anchor
      .find("span")
      .toArray()
      .filter((node) => $(node).children().length === 0)
      .map((node) => cleanText($(node).text()))
      .find(
        (text) =>
          text.length > 0 &&
          !/^explore$/i.test(text) &&
          !/^available now$/i.test(text) &&
          !/^\d[\d,]*$/.test(text) &&
          !/properties for/i.test(text),
      );

    if (!name) {
      return;
    }

    const countLabel = $anchor
      .find("span")
      .toArray()
      .filter((node) => $(node).children().length === 0)
      .map((node) => cleanText($(node).text()))
      .find((text) => /^\d[\d,]+$/.test(text));

    seen.add(slug);
    const state: HomepageData["popularStates"][number] = {
      name,
      slug,
      href: `/for-sale/${slug}`,
      localities: [],
    };
    if (countLabel) {
      state.countLabel = countLabel;
    }
    states.push(state);
  });

  return states;
}

function parseFeaturedAgents($: CheerioAPI): AgentSummary[] {
  const section = sectionForHeading($, /featured agents/i);
  if (!section) {
    return [];
  }

  const seen = new Set<string>();
  const agents: AgentSummary[] = [];

  section.find('a[href^="/agents/"], a[href^="/developers/"]').each((_, element) => {
    const $anchor = $(element);
    const href = relativePath($anchor.attr("href") ?? "");
    if (!href) {
      return;
    }
    const role = href.startsWith("/developers/") ? "developer" : "agent";
    const prefix = role === "developer" ? "/developers/" : "/agents/";
    const slug = href.slice(prefix.length);
    const idMatch = /-(\d+)$/.exec(slug);
    const name = cleanText($anchor.text());
    if (!idMatch || !name || seen.has(slug)) {
      return;
    }

    const $card = $anchor.closest("div.rounded-md").length
      ? $anchor.closest("div.rounded-md")
      : $anchor.parent().parent();

    const paragraphs = $card
      .find("p")
      .toArray()
      .map((node) => cleanText($(node).text()))
      .filter(Boolean);

    const listingCountText = paragraphs.find((text) => /\d[\d,]*\s+active listings?/i.test(text));
    const location = paragraphs.find((text) => text !== listingCountText) ?? "";
    const cardText = cleanText($card.text());

    const logo = $card.find("img").first();
    const logoUrl = resolveMediaUrl(logo.attr("src") ?? logo.attr("data-src"));

    seen.add(slug);
    agents.push({
      id: idMatch[1],
      slug,
      role,
      name,
      logoUrl,
      location,
      verified: /verified\s+(agent|developer|company)/i.test(cardText),
      listingCountText,
    });
  });

  return agents;
}

function parseStats($: CheerioAPI): HomepageStat[] {
  const hero = $("h1").first().closest("section");
  if (!hero.length) {
    return [];
  }

  const stats: HomepageStat[] = [];
  const seen = new Set<string>();

  hero.find("div").each((_, element) => {
    const $row = $(element);
    const spans = $row.children("span");
    if (spans.length !== 2) {
      return;
    }
    const value = cleanText(spans.eq(0).text());
    const label = cleanText(spans.eq(1).text());
    if (!/^\d[\d,]*\+?$/.test(value) || !label || seen.has(label)) {
      return;
    }
    seen.add(label);
    stats.push({ label, value });
  });

  return stats;
}

function parseHomepage(html: string): HomepageData {
  const $ = loadSanitizedDocument(html);
  const stats = parseStats($);
  const data: HomepageData = {
    categoryCounts: parseCategoryCounts($),
    featuredListings: parseListingCards($, sectionForHeading($, /featured properties/i) ?? $.root(), 9),
    latestListings: [],
    popularStates: parsePopularStates($),
    featuredAgents: parseFeaturedAgents($),
  };
  if (stats.length > 0) {
    data.stats = stats;
  }
  return data;
}

function failure(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "PARSE_ERROR", message, retryable: true },
  };
}

export async function getHomepageData(): Promise<ApiResult<HomepageData>> {
  const mode = getDataMode();
  if (mode === "catalog") {
    return getCatalogHomepageData();
  }
  if (mode === "auto" && isUpstreamCoolingDown()) {
    return getCatalogHomepageData();
  }

  const homepage = await fetchUpstream("/", {
    revalidate: REVALIDATE_SECONDS.homepage,
    tags: HOMEPAGE_TAGS,
  });
  if (!homepage.ok) {
    return mode === "auto" && shouldFallBackToCatalog(homepage.error.code)
      ? getCatalogHomepageData()
      : homepage;
  }

  let data: HomepageData;
  try {
    data = parseHomepage(homepage.data);
  } catch {
    return mode === "auto"
      ? getCatalogHomepageData()
      : failure("Homepage markup could not be parsed.");
  }

  const latest = await fetchUpstream("/all-property", {
    revalidate: REVALIDATE_SECONDS.listings,
    tags: LATEST_TAGS,
  });
  if (latest.ok) {
    try {
      const $latest = loadSanitizedDocument(latest.data);
      data.latestListings = parseListingCards($latest, $latest.root(), 9);
    } catch {
      data.latestListings = [];
    }
  }

  const parsed = HomepageDataSchema.safeParse(data);
  if (!parsed.success) {
    return mode === "auto"
      ? getCatalogHomepageData()
      : failure("Homepage data did not match the ChrisHomes contract.");
  }

  return { ok: true, data: parsed.data, meta: homepage.meta };
}
