import type { Cheerio, CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
import type {
  ApiFailure,
  ApiResult,
  AreaGuideDetail,
  AreaGuideSummary,
} from "@/types/property";
import { AreaGuideDetailSchema, AreaGuideSummarySchema } from "@/types/property";
import {
  fetchUpstream,
  getDataMode,
  isUpstreamCoolingDown,
  REVALIDATE_SECONDS,
  shouldFallBackToCatalog,
} from "@/lib/npc/client";
import {
  getCatalogAreaGuideDetail,
  getCatalogAreaGuidesIndex,
} from "@/lib/npc/catalog";
import { findState, isStateSlug } from "@/lib/npc/locations";
import { resolveMediaUrl } from "@/lib/npc/media";
import {
  asString,
  cleanText,
  findJsonLd,
  isSafeSlug,
  loadSanitizedDocument,
  parseListingCards,
  type QueryScope,
} from "@/lib/npc/parsers/shared";

export const MIN_AREA_GUIDE_SEGMENTS = 2;
export const MAX_AREA_GUIDE_SEGMENTS = 3;
const MAX_RELATED_LISTINGS = 9;
const MAX_SEGMENT_LENGTH = 120;

const AREA_GUIDE_PATH_PATTERN =
  /^\/area-guides\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?$/;

const SECTION_TITLES = [
  "Interesting Facts",
  "Leisure and Shopping",
  "Popular Estates",
  "Day Life",
  "Night Life",
  "Schools",
] as const;

const INDEX_HEADING = /^find your way around nigeria/i;

function invalid(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "INVALID_QUERY", message, retryable: false },
  };
}

function notFound(): ApiFailure {
  return {
    ok: false,
    error: { code: "NOT_FOUND", message: "Area guide not found.", retryable: false },
  };
}

function parseFailure(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "PARSE_ERROR", message, retryable: true },
  };
}

function pathOnly(value: string): string {
  return value.trim().split(/[?#]/)[0].replace(/\/+$/, "");
}

function normalizePath(value: string): string {
  const raw = value.split(/[?#]/)[0];
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return decoded.replace(/\/+$/, "") || "/";
}

function humanizeSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function stateName(stateSlug: string): string {
  return findState(stateSlug)?.name ?? humanizeSlug(stateSlug);
}

/**
 * Validates area-guide path segments (`<state>/<area>[/<sub-area>]`) before any
 * upstream request: traversal, control characters, and unknown shapes are refused.
 */
export function resolveAreaGuidePath(slugParts: string[]): ApiResult<string> {
  if (
    !Array.isArray(slugParts) ||
    slugParts.length < MIN_AREA_GUIDE_SEGMENTS ||
    slugParts.length > MAX_AREA_GUIDE_SEGMENTS
  ) {
    return invalid(
      `An area guide requires ${MIN_AREA_GUIDE_SEGMENTS}–${MAX_AREA_GUIDE_SEGMENTS} path segments.`,
    );
  }

  const segments: string[] = [];
  for (const part of slugParts) {
    const segment = typeof part === "string" ? part.trim() : "";
    if (
      !segment ||
      segment.length > MAX_SEGMENT_LENGTH ||
      !isSafeSlug(segment)
    ) {
      return invalid("Area guide path is invalid.");
    }
    segments.push(segment);
  }

  if (!isStateSlug(segments[0])) {
    return invalid("Unknown state.");
  }

  const path = `/area-guides/${segments.join("/")}`;
  return {
    ok: true,
    data: path,
    meta: {
      source: "live",
      fetchedAt: new Date().toISOString(),
      revalidateSeconds: REVALIDATE_SECONDS.areaGuides,
      upstreamPath: path,
    },
  };
}

/**
 * Rejects soft-404s and redirects that land on a different path (for example a
 * stale guide 301-ing to the index) even when upstream answers `200`.
 */
export function validateAreaGuideResponse(
  requestedPath: string,
  meta: { upstreamPath: string },
): ApiFailure | null {
  const requested = normalizePath(requestedPath);
  if (!requested.startsWith("/area-guides/")) {
    return notFound();
  }
  if (requested !== normalizePath(meta.upstreamPath)) {
    return notFound();
  }
  return null;
}

/** Parses `/area-guides` cards; dedupes responsive copies by canonical slug. */
export function parseAreaGuideIndex($: CheerioAPI): AreaGuideSummary[] {
  const guides: AreaGuideSummary[] = [];
  const seen = new Set<string>();

  $("a[href]").each((_, element) => {
    const $card = $(element);
    const match = AREA_GUIDE_PATH_PATTERN.exec(pathOnly($card.attr("href") ?? ""));
    if (!match) {
      return;
    }

    const name = cleanText($card.find("h3").first().text());
    if (!name) {
      return;
    }

    const segments = [match[1], match[2], match[3]].filter(
      (segment): segment is string => typeof segment === "string",
    );
    const slug = segments.join("/");
    if (seen.has(slug)) {
      return;
    }

    const $image = $card.find("img").first();
    const rawImage =
      $image.attr("src") ?? $image.attr("data-src") ?? $image.attr("data-lazy-src");
    const pillState = cleanText($card.find("span").first().text());

    seen.add(slug);
    guides.push({
      slug,
      href: `/area-guides/${slug}`,
      name,
      state: findState(segments[0])?.name ?? (pillState || humanizeSlug(segments[0])),
      excerpt: cleanText($card.find("p").first().text()),
      imageUrl: resolveMediaUrl(rawImage),
    });
  });

  return guides;
}

function collectParagraphs(
  $: CheerioAPI,
  scope: QueryScope,
  headerNodes: ReadonlySet<Element>,
): string[] {
  const paragraphs: string[] = [];

  scope.find("p, li").each((_, element) => {
    if (headerNodes.has(element)) {
      return;
    }

    const $paragraph = $(element);
    if (
      $paragraph.closest("figure, figcaption, form, label, nav, header, footer").length >
      0
    ) {
      return;
    }
    if ($paragraph.parents("p").length > 0) {
      return;
    }

    const text = cleanText($paragraph.text());
    if (text.length < 2 || paragraphs.includes(text)) {
      return;
    }
    paragraphs.push(text);
  });

  return paragraphs;
}

function sectionBody($: CheerioAPI, $heading: Cheerio<Element>): string {
  const $header = $heading.parent();
  const headerNodes = new Set($header.find("p, li").toArray());
  const read = (scope: Cheerio<Element>): string[] =>
    scope.is("main, body, html") ? [] : collectParagraphs($, scope, headerNodes);

  const $container = $header.parent();
  let paragraphs = read($container);

  if (paragraphs.length === 0 && !$container.is("section")) {
    const $outer = $container.parent();
    if ($outer.length > 0 && !$outer.is("main, body, html, section")) {
      paragraphs = read($outer);
    }
  }

  return paragraphs.join("\n\n");
}

function normalizeSectionTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Parses the six canonical guide prose blocks (H2/H3 + paragraphs). */
export function parseAreaGuideSections($: CheerioAPI): AreaGuideDetail["sections"] {
  const sections: AreaGuideDetail["sections"] = [];
  const seen = new Set<string>();

  $("h2, h3").each((_, element) => {
    const $heading = $(element);
    const normalized = normalizeSectionTitle(cleanText($heading.text()));
    const canonical = SECTION_TITLES.find(
      (candidate) => normalizeSectionTitle(candidate) === normalized,
    );
    if (!canonical || seen.has(normalized)) {
      return;
    }

    const body = sectionBody($, $heading);
    if (!body) {
      return;
    }

    seen.add(normalized);
    sections.push({ title: canonical, body });
  });

  return sections;
}

function relatedListings($: CheerioAPI): AreaGuideDetail["relatedListings"] {
  const $realEstate = $("#real-estate");
  if ($realEstate.length > 0) {
    const scoped = parseListingCards($, $realEstate, MAX_RELATED_LISTINGS);
    if (scoped.length > 0) {
      return scoped;
    }
  }
  return parseListingCards($, $.root(), MAX_RELATED_LISTINGS);
}

function parseAreaGuideDetail($: CheerioAPI, segments: string[]): AreaGuideDetail {
  const name = cleanText($("h1").first().text());
  const place = findJsonLd($, "Place");
  const description = place ? asString(place.description) : null;
  const jsonLdImage = place ? asString(place.image) : null;

  const sections = parseAreaGuideSections($);
  const fallbackExcerpt = sections[0]?.body ?? "";

  return {
    slug: segments.join("/"),
    href: `/area-guides/${segments.join("/")}`,
    name,
    state: stateName(segments[0]),
    excerpt: description ? cleanText(description) : fallbackExcerpt.slice(0, 280),
    imageUrl:
      resolveMediaUrl(jsonLdImage) ??
      resolveMediaUrl(
        $('section img[src*="images.nigeriapropertycentre.com"]').first().attr("src"),
      ),
    sections,
    relatedListings: relatedListings($),
  };
}

export async function getAreaGuidesIndex(): Promise<ApiResult<AreaGuideSummary[]>> {
  const mode = getDataMode();
  if (mode === "catalog") {
    return getCatalogAreaGuidesIndex();
  }
  if (mode === "auto" && isUpstreamCoolingDown()) {
    return getCatalogAreaGuidesIndex();
  }

  const upstreamPath = "/area-guides";
  const response = await fetchUpstream(upstreamPath, {
    revalidate: REVALIDATE_SECONDS.areaGuides,
    tags: ["area-guides"],
  });
  if (!response.ok) {
    return mode === "auto" && shouldFallBackToCatalog(response.error.code)
      ? getCatalogAreaGuidesIndex()
      : response;
  }

  let guides: AreaGuideSummary[];
  try {
    const $ = loadSanitizedDocument(response.data);
    guides = parseAreaGuideIndex($);
  } catch {
    return mode === "auto"
      ? getCatalogAreaGuidesIndex()
      : parseFailure("Area guide index markup could not be parsed.");
  }

  const parsed = AreaGuideSummarySchema.array().safeParse(guides);
  if (!parsed.success) {
    return mode === "auto"
      ? getCatalogAreaGuidesIndex()
      : parseFailure("Area guide data did not match the ChrisHomes contract.");
  }

  return { ok: true, data: parsed.data, meta: response.meta };
}

export async function getAreaGuideDetail(
  slugParts: string[],
): Promise<ApiResult<AreaGuideDetail>> {
  const resolved = resolveAreaGuidePath(slugParts);
  if (!resolved.ok) {
    return resolved;
  }

  const segments = slugParts.map((part) => part.trim());

  const mode = getDataMode();
  if (mode === "catalog") {
    return getCatalogAreaGuideDetail(segments);
  }
  if (mode === "auto" && isUpstreamCoolingDown()) {
    return getCatalogAreaGuideDetail(segments);
  }

  const response = await fetchUpstream(resolved.data, {
    revalidate: REVALIDATE_SECONDS.areaGuides,
    tags: ["area-guides", segments[0]],
  });
  if (!response.ok) {
    return mode === "auto" && shouldFallBackToCatalog(response.error.code)
      ? getCatalogAreaGuideDetail(segments)
      : response;
  }

  const identityFailure = validateAreaGuideResponse(resolved.data, response.meta);
  if (identityFailure) {
    return identityFailure;
  }

  let detail: AreaGuideDetail;
  try {
    const $ = loadSanitizedDocument(response.data);
    const heading = cleanText($("h1").first().text());
    if (!heading || INDEX_HEADING.test(heading)) {
      return notFound();
    }
    detail = parseAreaGuideDetail($, segments);
  } catch {
    return mode === "auto"
      ? getCatalogAreaGuideDetail(segments)
      : parseFailure("Area guide markup could not be parsed.");
  }

  const parsed = AreaGuideDetailSchema.safeParse(detail);
  if (!parsed.success) {
    return mode === "auto"
      ? getCatalogAreaGuideDetail(segments)
      : parseFailure("Area guide data did not match the ChrisHomes contract.");
  }

  return { ok: true, data: parsed.data, meta: response.meta };
}
