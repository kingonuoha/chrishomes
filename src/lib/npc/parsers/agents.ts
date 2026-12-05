import type { Cheerio, CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
import type {
  AgentDetail,
  AgentDirectoryResponse,
  AgentSummary,
  ApiFailure,
  ApiResult,
  DirectoryQuery,
  PropertySummary,
} from "@/types/property";
import {
  AgentDetailSchema,
  AgentDirectoryResponseSchema,
  DirectoryQuerySchema,
} from "@/types/property";
import {
  fetchUpstream,
  getDataMode,
  isUpstreamCoolingDown,
  REVALIDATE_SECONDS,
  shouldFallBackToCatalog,
} from "@/lib/npc/client";
import {
  getCatalogAgentProfile,
  getCatalogAgentsDirectory,
  getCatalogDeveloperProfile,
  getCatalogDevelopersDirectory,
} from "@/lib/npc/catalog";
import { isStateSlug, STATE_TAXONOMY } from "@/lib/npc/locations";
import { resolveMediaUrl } from "@/lib/npc/media";
import { scrubBrandText } from "@/lib/npc/sanitize";
import {
  asRecord,
  asString,
  cleanText,
  collectJsonLd,
  isSafeSlug,
  loadSanitizedDocument,
  parseBreadcrumbs,
  parseListingCards,
  scrubContactDetails,
  type QueryScope,
} from "@/lib/npc/parsers/shared";

type DirectoryRole = "agent" | "developer";

interface RoleConfig {
  basePath: "/agents" | "/developers";
  revalidate: number;
  tags: readonly string[];
  fallbackHeading: string;
}

const ROLE_CONFIG: Readonly<Record<DirectoryRole, RoleConfig>> = {
  agent: {
    basePath: "/agents",
    revalidate: REVALIDATE_SECONDS.agents,
    tags: ["agents"],
    fallbackHeading: "Estate Agents",
  },
  developer: {
    basePath: "/developers",
    revalidate: REVALIDATE_SECONDS.developers,
    tags: ["developers"],
    fallbackHeading: "Property Developers",
  },
};

const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/;
const PROFILE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*-\d+$/;
const PROFILE_HREF_PATTERN = /^\/(agents|developers)\/([a-z0-9]+(?:-[a-z0-9]+)*-\d+)$/;
const MAX_PROFILE_SLUG_LENGTH = 160;
const MAX_QUERY_LENGTH = 120;
const MAX_ACTIVE_LISTINGS = 24;
const MAX_ABOUT_PARAGRAPHS = 12;
const MAX_ACTIVE_AREAS = 8;
const VERIFIED_BADGE_PATTERN = /^verified(?:\s+(?:agent|developer|company))?$/i;
const TENURE_PATTERN = /^\d+\s+(?:yrs?|years?)\s+on\s+\S/i;
const ACTIVE_IN_LABEL_PATTERN = /^active in:?$/i;
const LISTING_COUNT_PATTERN = /^\d[\d,]*\s+listings?$/i;
const IDENTITY_TYPES = new Set(["RealEstateAgent", "Organization", "LocalBusiness"]);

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

function notFound(): ApiFailure {
  return {
    ok: false,
    error: { code: "NOT_FOUND", message: "Profile not found.", retryable: false },
  };
}

function rolePrefix(role: DirectoryRole): "/agents" | "/developers" {
  return ROLE_CONFIG[role].basePath;
}

/**
 * Drops direct contact channels from extracted copy (`D-006`): phone numbers,
 * emails, WhatsApp/share URLs and any external link text target.
 */
export function stripContactDetails(value: string): string {
  return scrubContactDetails(scrubBrandText(value));
}

function normalizePath(value: string): string {
  const pathOnly = value.split(/[?#]/)[0];
  let decoded = pathOnly;
  try {
    decoded = decodeURIComponent(pathOnly);
  } catch {
    decoded = pathOnly;
  }
  const normalized = decoded.replace(/\/+$/, "");
  return normalized || "/";
}

function hasJsonLdType(record: Record<string, unknown>, types: ReadonlySet<string>): boolean {
  const declared = record["@type"];
  if (typeof declared === "string") {
    return types.has(declared);
  }
  if (Array.isArray(declared)) {
    return declared.some((entry) => typeof entry === "string" && types.has(entry));
  }
  return false;
}

function identityPaths(record: Record<string, unknown>): string[] {
  return [record.url, record["@id"]]
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map(normalizePath);
}

/**
 * Strict profile identity guard: rejects upstream redirects to the other role
 * (`/agents/<slug>` → `/developers/<slug>`), listing-style soft-404s, and any
 * document whose `RealEstateAgent` JSON-LD belongs to a different provider.
 * Exported for deterministic unit coverage.
 */
export function validateProfileResponse(
  requestedPath: string,
  meta: { upstreamPath: string },
  jsonLd: readonly Record<string, unknown>[],
): ApiFailure | null {
  const requested = normalizePath(requestedPath);
  if (requested !== normalizePath(meta.upstreamPath)) {
    return notFound();
  }

  const identityRecords = jsonLd.filter((record) => hasJsonLdType(record, IDENTITY_TYPES));
  if (identityRecords.length === 0) {
    return notFound();
  }

  const paths = identityRecords.flatMap(identityPaths);
  if (paths.length === 0 || !paths.includes(requested)) {
    return notFound();
  }

  return null;
}

function parseProfileHref(
  rawHref: string,
  role: DirectoryRole,
): { slug: string; id: string } | null {
  const match = PROFILE_HREF_PATTERN.exec(rawHref.trim().split(/[?#]/)[0]);
  if (!match || match[1] !== `${role}s`) {
    return null;
  }
  return { slug: match[2], id: match[2].slice(match[2].lastIndexOf("-") + 1) };
}

export interface ProfileSlugResolution {
  slug?: string;
  failure?: ApiFailure;
}

/** Validates a bare profile slug segment (`<slug>-<numericId>`). */
export function resolveProfileSlug(rawSlug: string): ProfileSlugResolution {
  const slug = rawSlug.trim();
  if (!slug) {
    return { failure: invalid("A profile slug is required.") };
  }
  if (slug.length > MAX_PROFILE_SLUG_LENGTH || CONTROL_CHARACTERS.test(slug)) {
    return { failure: invalid("Profile slug is invalid.") };
  }
  if (!isSafeSlug(slug) || !PROFILE_SLUG_PATTERN.test(slug)) {
    return { failure: invalid("Profile slug is invalid.") };
  }
  return { slug };
}

/**
 * Maps directory filters onto verified upstream routes:
 * - `q` → `?search=` (live, case-insensitive company/location match)
 * - `state` → `/<state>/agents` or `/<state>/developers`
 * - `page` → `?page=N` (page 1 is implicit)
 */
export function buildUpstreamDirectoryPath(
  role: DirectoryRole,
  params: DirectoryQuery,
): ApiResult<string> {
  const parsed = DirectoryQuerySchema.safeParse(params);
  if (!parsed.success) {
    return invalid("Directory filters are invalid.");
  }
  const { q, state, page } = parsed.data;

  const search = new URLSearchParams();
  if (q !== undefined) {
    const keywords = q.trim();
    if (!keywords || keywords.length > MAX_QUERY_LENGTH || CONTROL_CHARACTERS.test(keywords)) {
      return invalid("Search text is invalid.");
    }
    search.set("search", keywords);
  }

  let stateSlug: string | null = null;
  if (state !== undefined) {
    const candidate = state.trim().toLowerCase();
    if (!isStateSlug(candidate)) {
      return invalid("Unknown state.");
    }
    stateSlug = candidate;
  }

  if (page !== undefined) {
    if (!Number.isInteger(page) || page < 1) {
      return invalid("Page must be a positive integer.");
    }
    if (page > 1) {
      search.set("page", String(page));
    }
  }

  const basePath = rolePrefix(role);
  const path = stateSlug ? `/${stateSlug}${basePath}` : basePath;
  const query = search.toString();

  return {
    ok: true,
    data: query ? `${path}?${query}` : path,
    meta: {
      source: "live",
      fetchedAt: new Date().toISOString(),
      revalidateSeconds: ROLE_CONFIG[role].revalidate,
      upstreamPath: path,
    },
  };
}

function iconAdjacentText($: CheerioAPI, scope: QueryScope, icon: string): string {
  const $use = scope.find(`use[href="${icon}"]`).first();
  if (!$use.length) {
    return "";
  }
  const $icon = $use.parent();
  const $sibling = $icon.next();
  if ($sibling.length > 0) {
    return cleanText($sibling.text());
  }
  return cleanText($icon.parent().text());
}

function cardTenure($: CheerioAPI, scope: QueryScope): string | undefined {
  return scope
    .find("p, span")
    .toArray()
    .map((element) => cleanText($(element).text()))
    .find((text) => text.length > 0 && text.length <= 60 && TENURE_PATTERN.test(text));
}

function cardActiveAreas($: CheerioAPI, scope: QueryScope): string[] {
  const $label = scope
    .find("span")
    .filter((_, element) => ACTIVE_IN_LABEL_PATTERN.test(cleanText($(element).text())))
    .first();
  if (!$label.length) {
    return [];
  }

  return $label
    .parent()
    .children("span")
    .toArray()
    .map((element) => cleanText($(element).text()))
    .filter((text) => text.length > 0 && !ACTIVE_IN_LABEL_PATTERN.test(text))
    .slice(0, MAX_ACTIVE_AREAS);
}

function cardListingCount($: CheerioAPI, scope: QueryScope): string | undefined {
  return scope
    .find("span")
    .toArray()
    .map((element) => cleanText($(element).text()))
    .find((text) => LISTING_COUNT_PATTERN.test(text));
}

function hasVerifiedBadge($: CheerioAPI, scope: QueryScope): boolean {
  return scope
    .find("span, button")
    .toArray()
    .some((element) => VERIFIED_BADGE_PATTERN.test(cleanText($(element).text())));
}

function cardSummary(tenure: string | undefined, areas: readonly string[]): string | undefined {
  const parts: string[] = [];
  if (tenure) {
    parts.push(stripContactDetails(tenure));
  }
  if (areas.length > 0) {
    parts.push(`Active in ${areas.join(", ")}`);
  }
  const summary = parts.filter(Boolean).join(" · ");
  return summary.length > 0 ? summary : undefined;
}

function parseDirectoryItem(
  $: CheerioAPI,
  element: Element,
  role: DirectoryRole,
): AgentSummary | null {
  const $card = $(element);
  const $link = $card.find("h3 a[href]").first();
  if (!$link.length) {
    return null;
  }

  const identity = parseProfileHref($link.attr("href") ?? "", role);
  if (!identity) {
    return null;
  }

  const name = cleanText($link.text()) || cleanText($card.find("h3").first().text());
  if (!name) {
    return null;
  }

  const $image = $card.find("img[src], img[data-src]").first();
  const logoUrl = resolveMediaUrl($image.attr("src") ?? $image.attr("data-src"));

  const tenure = cardTenure($, $card);
  const areas = cardActiveAreas($, $card);
  const summary = cardSummary(tenure, areas);
  const listingCountText = cardListingCount($, $card);

  return {
    id: identity.id,
    slug: identity.slug,
    role,
    name,
    logoUrl,
    location: stripContactDetails(iconAdjacentText($, $card, "#i-map-pin")),
    verified: hasVerifiedBadge($, $card),
    ...(listingCountText ? { listingCountText } : {}),
    ...(summary ? { summary } : {}),
  };
}

function parseDirectoryItems($: CheerioAPI, role: DirectoryRole): AgentSummary[] {
  const seen = new Set<string>();
  const items: AgentSummary[] = [];

  $("article").each((_, element) => {
    const item = parseDirectoryItem($, element, role);
    if (!item || seen.has(item.slug)) {
      return;
    }
    seen.add(item.slug);
    items.push(item);
  });

  return items;
}

function hasFeaturedAnchors(
  $: CheerioAPI,
  scope: Cheerio<Element>,
  role: DirectoryRole,
): boolean {
  return (
    scope
      .children("a[href]")
      .toArray()
      .filter((element) => parseProfileHref($(element).attr("href") ?? "", role) !== null)
      .length >= 2
  );
}

function featuredStrip($: CheerioAPI, role: DirectoryRole): Cheerio<Element> | null {
  const $heading = $("span, h2, h3")
    .filter((_, element) => {
      const $element = $(element);
      return (
        $element.children().length === 0 &&
        /^featured\s+(?:agents|developers)$/i.test(cleanText($element.text()))
      );
    })
    .first();

  if ($heading.length) {
    let $node = $heading.parent();
    for (let depth = 0; depth < 6 && $node.length > 0; depth += 1) {
      if (hasFeaturedAnchors($, $node, role)) {
        return $node;
      }
      const $strip = $node.find('div[x-ref="strip"]').first();
      if ($strip.length) {
        return $strip;
      }
      $node = $node.parent();
    }
  }

  const $fallback = $('div[x-ref="strip"]').first();
  if ($fallback.length) {
    return $fallback;
  }

  const $direct = $("div")
    .filter((_, element) => hasFeaturedAnchors($, $(element), role))
    .first();
  return $direct.length ? $direct : null;
}

function parseFeatured($: CheerioAPI, role: DirectoryRole): AgentSummary[] {
  const $strip = featuredStrip($, role);
  if (!$strip) {
    return [];
  }

  const seen = new Set<string>();
  const featured: AgentSummary[] = [];

  $strip.children("a[href]").each((_, element) => {
    const $anchor = $(element);
    const identity = parseProfileHref($anchor.attr("href") ?? "", role);
    if (!identity || seen.has(identity.slug)) {
      return;
    }

    const $image = $anchor.find("img").first();
    const name =
      cleanText($anchor.find("span").last().text()) ||
      cleanText($image.attr("alt") ?? "") ||
      cleanText($anchor.text());
    if (!name) {
      return;
    }

    seen.add(identity.slug);
    featured.push({
      id: identity.id,
      slug: identity.slug,
      role,
      name,
      logoUrl: resolveMediaUrl($image.attr("src")),
      location: "",
      verified: false,
    });
  });

  return featured;
}

function directoryTotalCount(bodyText: string): number | null {
  const patterns = [
    /showing\s+[\d,\u2013\u2014-]+\s+of\s+([\d,]+)\s+(?:agents|developers)\b/i,
    /browse\s+([\d,]+)\s+(?:estate agents|property developers)\b/i,
    /([\d,]+)\s+(?:estate agents|property developers)\s+listing\b/i,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(bodyText);
    if (!match) {
      continue;
    }
    const value = Number(match[1].replace(/,/g, ""));
    if (Number.isFinite(value)) {
      return value;
    }
  }
  return null;
}

/** Curated state facet (every slug is a verified upstream `/<state>/<role>` route). */
function directoryStates(): AgentDirectoryResponse["states"] {
  return STATE_TAXONOMY.map(({ name, slug }) => ({ name, slug }));
}

function parseDirectory($: CheerioAPI, role: DirectoryRole): AgentDirectoryResponse {
  const bodyText = cleanText($.root().text());
  const items = parseDirectoryItems($, role);
  const totalCount = directoryTotalCount(bodyText);

  // Upstream omits the "Page X of Y" summary on single-page results and clamps
  // out-of-range pages back to the first page, so an absent summary means page 1.
  const pageMatch = /page\s+(\d+)\s+of\s+([\d,]+)/i.exec(bodyText);
  const currentPage = pageMatch ? Number(pageMatch[1]) : 1;
  const totalPages = pageMatch
    ? Number(pageMatch[2].replace(/,/g, ""))
    : items.length > 0
      ? 1
      : 0;

  return {
    heading: cleanText($("h1").first().text()) || ROLE_CONFIG[role].fallbackHeading,
    totalCount,
    currentPage: Number.isFinite(currentPage) && currentPage > 0 ? currentPage : 1,
    totalPages: Number.isFinite(totalPages) ? totalPages : 0,
    hasNextPage:
      $('link[rel="next"]').length > 0 || (totalPages > 0 && currentPage < totalPages),
    hasPrevPage: $('link[rel="prev"]').length > 0 || currentPage > 1,
    items,
    featured: parseFeatured($, role),
    states: directoryStates(),
    breadcrumbs: parseBreadcrumbs($),
  };
}

function profileTenure($: CheerioAPI): string | undefined {
  const tenure = cardTenure($, $.root());
  if (!tenure) {
    return undefined;
  }
  // Normalize "6 years on …" to the reference card wording ("6 yrs on ChrisHomes").
  return stripContactDetails(tenure.replace(/^(\d+)\s+years?\s+on\b/i, "$1 yrs on"));
}

function areasCoveredSection($: CheerioAPI): QueryScope | null {
  const $heading = $("h2")
    .filter((_, element) => /^areas covered$/i.test(cleanText($(element).text())))
    .first();
  if (!$heading.length) {
    return null;
  }
  const $section = $heading.closest("section");
  return $section.length ? $section : null;
}

function profileAreasSummary($: CheerioAPI): string | undefined {
  const $section = areasCoveredSection($);
  if (!$section) {
    return undefined;
  }

  const summary = $section
    .find("p")
    .toArray()
    .map((element) => cleanText($(element).text()))
    .find((text) => /^\d[\d,]*\s+areas?\b/i.test(text));

  return summary ? stripContactDetails(summary) : undefined;
}

function profileActiveAreas($: CheerioAPI): string[] {
  const $section = areasCoveredSection($);
  if (!$section) {
    return [];
  }

  const areas: string[] = [];
  $section.find("span").each((_, element) => {
    const $chip = $(element);
    const hasCount = $chip
      .children("span")
      .toArray()
      .some((child) => /^\d[\d,]*$/.test(cleanText($(child).text())));
    if (!hasCount) {
      return;
    }
    const clone = $chip.clone();
    clone.children("span").remove();
    const name = cleanText(clone.text());
    if (!name || name.startsWith("+") || /\bmore\b/i.test(name) || areas.includes(name)) {
      return;
    }
    areas.push(name);
  });

  return areas.slice(0, MAX_ACTIVE_AREAS);
}

function profileAbout($: CheerioAPI, name: string): string[] {
  const candidates: string[] = [];
  const $body = $('[x-ref="aboutBody"]').first();

  if ($body.length) {
    const $clone = $body.clone();
    $clone.find("br").replaceWith("\n");
    const paragraphs = $clone.find("p");
    if (paragraphs.length > 0) {
      paragraphs.each((_, element) => {
        candidates.push(cleanText($(element).text()));
      });
    } else {
      candidates.push(...$clone.text().split(/\n+/).map((line) => cleanText(line)));
    }
  } else {
    const target = `about ${name}`.toLowerCase();
    const $heading = $("h2")
      .filter((_, element) => cleanText($(element).text()).toLowerCase() === target)
      .first();
    if ($heading.length) {
      const $section = $heading.closest("section");
      const $content = $section.length ? $section : $heading.parent();
      candidates.push(
        ...$content
          .find("p")
          .toArray()
          .map((element) => cleanText($(element).text())),
      );
    }
  }

  const seen = new Set<string>();
  const about: string[] = [];
  for (const candidate of candidates) {
    const text = stripContactDetails(candidate);
    if (!text || text.length < 2 || seen.has(text)) {
      continue;
    }
    seen.add(text);
    about.push(text);
    if (about.length >= MAX_ABOUT_PARAGRAPHS) {
      break;
    }
  }
  return about;
}

function profileListingCountText($: CheerioAPI): string | undefined {
  const $label = $("span")
    .filter((_, element) => /^active listings?$/i.test(cleanText($(element).text())))
    .first();
  if ($label.length) {
    const value = cleanText($label.parent().children("span").first().text());
    if (/^\d[\d,]*$/.test(value)) {
      return `${value} listings`;
    }
  }

  const match = /of\s+([\d,]+)\s+properties\b/i.exec(cleanText($.root().text()));
  return match ? `${match[1]} listings` : undefined;
}

function profileActiveListings($: CheerioAPI): PropertySummary[] {
  const $heading = $("h2")
    .filter((_, element) => /^listings\b/i.test(cleanText($(element).text())))
    .first();

  if ($heading.length) {
    const $section = $heading.closest("section");
    if ($section.length) {
      const scoped = parseListingCards($, $section, MAX_ACTIVE_LISTINGS);
      if (scoped.length > 0) {
        return scoped;
      }
    }
  }

  return parseListingCards($, $.root(), MAX_ACTIVE_LISTINGS);
}

function recordAddress(record: Record<string, unknown> | null): string {
  if (!record) {
    return "";
  }
  const address = asRecord(record.address);
  if (!address) {
    return "";
  }
  return cleanText(
    [
      asString(address.streetAddress),
      asString(address.addressLocality),
      asString(address.addressRegion),
      asString(address.addressCountry),
    ]
      .filter((part): part is string => part !== null)
      .join(", "),
  );
}

function parseProfile(
  $: CheerioAPI,
  role: DirectoryRole,
  slug: string,
  records: readonly Record<string, unknown>[],
): AgentDetail {
  const identity = records.find((record) => hasJsonLdType(record, IDENTITY_TYPES)) ?? null;
  const $heading = $("h1").first();
  const name = cleanText($heading.text()) || cleanText(asString(identity?.name) ?? "");
  const id = slug.slice(slug.lastIndexOf("-") + 1);

  const $header = $heading.closest("div.rounded-lg");
  const headerScope: QueryScope = $header.length ? $header : $.root();
  const headerImage = headerScope.find("img").first();

  const logoUrl =
    resolveMediaUrl(asString(identity?.logo) ?? asString(identity?.image)) ??
    resolveMediaUrl(headerImage.attr("src") ?? headerImage.attr("data-src"));

  const location =
    stripContactDetails(iconAdjacentText($, headerScope, "#i-map-pin")) ||
    stripContactDetails(recordAddress(identity));

  const activeAreas = profileActiveAreas($);
  const summaryParts = [
    profileTenure($),
    profileAreasSummary($),
    activeAreas.length > 0 ? `Active in ${activeAreas.join(", ")}` : undefined,
  ].filter((part): part is string => typeof part === "string" && part.length > 0);
  const summary = summaryParts.join(" · ");
  const listingCountText = profileListingCountText($);

  return {
    id,
    slug,
    role,
    name,
    logoUrl,
    location,
    verified: hasVerifiedBadge($, $.root()),
    ...(listingCountText ? { listingCountText } : {}),
    ...(summary ? { summary } : {}),
    about: profileAbout($, name),
    activeListings: profileActiveListings($),
    readOnly: true,
  };
}

async function loadDirectory(
  role: DirectoryRole,
  params: DirectoryQuery,
): Promise<ApiResult<AgentDirectoryResponse>> {
  const pathResult = buildUpstreamDirectoryPath(role, params);
  if (!pathResult.ok) {
    return pathResult;
  }

  const catalog = (): ApiResult<AgentDirectoryResponse> =>
    role === "developer"
      ? getCatalogDevelopersDirectory(params)
      : getCatalogAgentsDirectory(params);

  const mode = getDataMode();
  if (mode === "catalog") {
    return catalog();
  }
  if (mode === "auto" && isUpstreamCoolingDown()) {
    return catalog();
  }

  const response = await fetchUpstream(pathResult.data, {
    revalidate: ROLE_CONFIG[role].revalidate,
    tags: ROLE_CONFIG[role].tags,
  });
  if (!response.ok) {
    return mode === "auto" && shouldFallBackToCatalog(response.error.code)
      ? catalog()
      : response;
  }

  let directory: AgentDirectoryResponse;
  try {
    const $ = loadSanitizedDocument(response.data);
    directory = parseDirectory($, role);
  } catch {
    return mode === "auto"
      ? catalog()
      : parseFailure("Directory markup could not be parsed.");
  }

  const parsed = AgentDirectoryResponseSchema.safeParse(directory);
  if (!parsed.success) {
    return mode === "auto"
      ? catalog()
      : parseFailure("Directory data did not match the ChrisHomes contract.");
  }

  return { ok: true, data: parsed.data, meta: response.meta };
}

async function loadProfile(role: DirectoryRole, slug: string): Promise<ApiResult<AgentDetail>> {
  const resolution = resolveProfileSlug(slug);
  if (!resolution.slug) {
    return resolution.failure ?? invalid("Profile slug is invalid.");
  }
  /* Bind once so the closure below keeps the narrowed `string` type. */
  const profileSlug = resolution.slug;

  const catalog = (): ApiResult<AgentDetail> =>
    role === "developer"
      ? getCatalogDeveloperProfile(profileSlug)
      : getCatalogAgentProfile(profileSlug);

  const mode = getDataMode();
  if (mode === "catalog") {
    return catalog();
  }
  if (mode === "auto" && isUpstreamCoolingDown()) {
    return catalog();
  }

  const upstreamPath = `${rolePrefix(role)}/${profileSlug}`;
  const response = await fetchUpstream(upstreamPath, {
    revalidate: ROLE_CONFIG[role].revalidate,
    tags: ROLE_CONFIG[role].tags,
  });
  if (!response.ok) {
    return mode === "auto" && shouldFallBackToCatalog(response.error.code)
      ? catalog()
      : response;
  }

  let detail: AgentDetail;
  try {
    const $ = loadSanitizedDocument(response.data);
    const records = collectJsonLd($);
    const identityFailure = validateProfileResponse(upstreamPath, response.meta, records);
    if (identityFailure) {
      return identityFailure;
    }
    detail = parseProfile($, role, profileSlug, records);
  } catch {
    return mode === "auto"
      ? catalog()
      : parseFailure("Profile markup could not be parsed.");
  }

  const parsed = AgentDetailSchema.safeParse(detail);
  if (!parsed.success) {
    return mode === "auto"
      ? catalog()
      : parseFailure("Profile data did not match the ChrisHomes contract.");
  }

  return { ok: true, data: parsed.data, meta: response.meta };
}

export async function getAgentsDirectory(
  params: DirectoryQuery,
): Promise<ApiResult<AgentDirectoryResponse>> {
  return loadDirectory("agent", params);
}

export async function getAgentProfile(slug: string): Promise<ApiResult<AgentDetail>> {
  return loadProfile("agent", slug);
}

export async function getDevelopersDirectory(
  params: DirectoryQuery,
): Promise<ApiResult<AgentDirectoryResponse>> {
  return loadDirectory("developer", params);
}

export async function getDeveloperProfile(slug: string): Promise<ApiResult<AgentDetail>> {
  return loadProfile("developer", slug);
}
