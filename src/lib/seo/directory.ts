import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type {
  AgentDetail,
  AgentDirectoryResponse,
  ApiResult,
  DirectoryQuery,
} from "@/types/property";
import { findState } from "@/lib/npc/locations";
import { mediaProxyPath, mediaProxyUrl } from "@/lib/npc/media";
import { stripContactDetails } from "@/lib/npc/parsers/agents";
import { scrubBrandText } from "@/lib/npc/sanitize";
import { formatCount, humanizeSlug } from "@/components/search/search-params";
import {
  directoryCopy,
  getDirectory,
  getDirectoryProfile,
  profileHref,
  type DirectoryKind,
} from "@/components/directory/directory";
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  itemListJsonLd,
  profilePageJsonLd,
  type BreadcrumbInput,
  type JsonLdObject,
} from "./jsonld";
import { buildMetadata } from "./metadata";

/**
 * Directory SEO for `/agents`, `/agents/[slug]`, `/developers` and
 * `/developers/[slug]`.
 *
 * Indexation rule (`isDirectoryIndexable`): only the clean, query-less
 * directory is indexable. Every filter permutation (`q`, `state`, `page > 1`),
 * an empty result set or a failed loader is `noindex, follow`, because they all
 * canonicalize to the same query-less path.
 *
 * Canonicals are always built from the route path (`/agents`, `/developers`),
 * never from the request URL, so a query string can never reach a canonical.
 * Every title, description and JSON-LD URL is derived from local copy and
 * `siteConfig.url`; upstream text is brand-scrubbed before it ships.
 */

/** Raw title budget: `%s | ChrisHomes` adds 13 chars, keeping totals ≤ 60. */
const MAX_RAW_TITLE_LENGTH = 47;

/** Meta description budget (PRD: 120–160 chars). */
const MAX_DESCRIPTION_LENGTH = 160;

const MAX_PROFILE_DESCRIPTION_LENGTH = 155;

/** Minimum excerpt length before the brand fallback sentence is appended. */
const MIN_USEFUL_DESCRIPTION = 120;

const MAX_BREADCRUMB_LABEL_LENGTH = 70;

/** Longest state label used in a directory title, e.g. "Abuja (FCT)". */
const MAX_REGION_LABEL_LENGTH = 40;

const DIRECTORY_SUBJECT: Readonly<Record<DirectoryKind, string>> = {
  agents: "Real Estate Agents",
  developers: "Property Developers",
};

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
function clampDescription(value: string, max: number): string {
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
  if (sentenceEnd >= 100) {
    return window.slice(0, sentenceEnd + 1).trim();
  }
  return clampWords(text, max);
}

/**
 * Upstream copy occasionally spells the source brand "Nigerian Property
 * Center" / "Nigeria Property Center", which `scrubBrandText` does not cover.
 * Scrub it here too so no profile title, description or JSON-LD value can carry
 * a third-party brand (D-010).
 */
const UPSTREAM_BRAND_VARIANT =
  /\bnigerian?\s+property\s+cent(?:re|er)(?:\s*\([^)]*\))?/gi;

/** Upstream copy can only ship after brand + contact scrubbing (D-006, D-010). */
function cleanText(value: string | null | undefined): string {
  if (typeof value !== "string") {
    return "";
  }
  return scrubBrandText(stripContactDetails(value))
    .replace(UPSTREAM_BRAND_VARIANT, "ChrisHomes")
    .replace(/\s+/g, " ")
    .trim();
}

function stateLabel(slug: string | undefined): string | null {
  if (!slug) {
    return null;
  }
  const label = findState(slug)?.name ?? humanizeSlug(slug);
  return clampWords(label, MAX_REGION_LABEL_LENGTH) || null;
}

/**
 * The terminal segment of a parsed location ("Lekki, Lagos" → "Lagos"), used as
 * the state qualifier in profile titles. Never a URL, never guessed.
 */
function regionLabel(location: string | null | undefined): string | null {
  const cleaned = cleanText(location);
  if (!cleaned) {
    return null;
  }
  const segments = cleaned
    .split(",")
    .map((segment) => segment.trim())
    .filter(Boolean);
  const region = segments[segments.length - 1];
  return region ? clampWords(region, MAX_REGION_LABEL_LENGTH) || null : null;
}

function directoryTitle(kind: DirectoryKind, query: DirectoryQuery): string {
  const state = stateLabel(query.state);
  if (!state) {
    return `${DIRECTORY_SUBJECT[kind]} in Nigeria`;
  }
  return clampWords(`${DIRECTORY_SUBJECT[kind]} in ${state}`, MAX_RAW_TITLE_LENGTH);
}

function directoryDescription(
  kind: DirectoryKind,
  totalCount: number | null,
): string {
  const counted =
    typeof totalCount === "number" && Number.isFinite(totalCount) && totalCount > 0
      ? formatCount(totalCount)
      : null;

  const text =
    kind === "agents"
      ? `Browse ${counted ?? "live"} estate agents listing property for sale and rent across Nigeria on ChrisHomes. Filter by state and contact the right agency directly.`
      : `Browse ${counted ?? "live"} property developers listing estates, new builds and off-plan projects across Nigeria on ChrisHomes. Filter by state to find the right developer.`;

  return clampDescription(text, MAX_DESCRIPTION_LENGTH);
}

function profileTitle(
  kind: DirectoryKind,
  name: string | null | undefined,
  location: string | null | undefined,
): string {
  const cleanName = clampWords(cleanText(name), MAX_RAW_TITLE_LENGTH);
  if (!cleanName) {
    return `${DIRECTORY_SUBJECT[kind]} in Nigeria`;
  }

  const subject = kind === "agents" ? "Estate Agents" : "Property Developers";
  const region = regionLabel(location);
  const withRegion = `${cleanName} — ${subject} in ${region ?? "Nigeria"}`;

  if (withRegion.length <= MAX_RAW_TITLE_LENGTH) {
    return withRegion;
  }

  /* Long company name: keep the brand, drop the state before truncating it. */
  const withSubject = `${cleanName} — ${subject}`;
  if (withSubject.length <= MAX_RAW_TITLE_LENGTH) {
    return withSubject;
  }

  return cleanName;
}

function profileDescription(kind: DirectoryKind, detail: AgentDetail): string {
  const name = clampWords(cleanText(detail.name), 60) || "this company";
  const entity = kind === "agents" ? "agent" : "developer";
  const excerpt = [detail.about[0], detail.summary]
    .map((value) => cleanText(value))
    .find((value) => value.length > 0);

  const fallback = `View the live company profile for ${name} on ChrisHomes — active listings, office location and the properties this ${entity} has for sale and rent.`;

  if (excerpt && excerpt.length >= MIN_USEFUL_DESCRIPTION) {
    return clampDescription(excerpt, MAX_PROFILE_DESCRIPTION_LENGTH);
  }

  const composed = excerpt ? `${excerpt} ${fallback}` : fallback;
  return clampDescription(composed, MAX_PROFILE_DESCRIPTION_LENGTH);
}

/** Indexable = loader ok + zero filters + at least one rendered company. */
export function isDirectoryIndexable(
  query: DirectoryQuery,
  result: ApiResult<AgentDirectoryResponse>,
): boolean {
  if (!result.ok || result.data.items.length === 0) {
    return false;
  }
  if (query.q || query.state) {
    return false;
  }
  return query.page === undefined || query.page <= 1;
}

function fallbackProfileMetadata(kind: DirectoryKind, path: string): Metadata {
  const copy = directoryCopy(kind);
  return buildMetadata({
    title: copy.profileFallbackTitle,
    description: `View the live ${copy.entity} profile on ChrisHomes — active listings, office location and the properties this company has for sale and rent.`,
    path,
    noindex: true,
  });
}

/** Home → Agents/Developers. */
function directoryCrumbs(kind: DirectoryKind): BreadcrumbInput[] {
  const copy = directoryCopy(kind);
  return [
    { label: "Home", href: "/" },
    { label: copy.eyebrow, href: copy.path },
  ];
}

/**
 * Metadata for `/agents` and `/developers`. Never throws: a failed loader or a
 * filtered request returns brand-safe `noindex, follow` metadata while the page
 * renders its own error/empty state.
 */
export async function buildDirectoryMetadata(
  kind: DirectoryKind,
  query: DirectoryQuery,
): Promise<Metadata> {
  const copy = directoryCopy(kind);
  const result = await getDirectory(kind, query);
  const totalCount = result.ok ? result.data.totalCount : null;

  return buildMetadata({
    title: directoryTitle(kind, query),
    description: directoryDescription(kind, totalCount),
    path: copy.path,
    noindex: !isDirectoryIndexable(query, result),
  });
}

/**
 * `CollectionPage` + `ItemList` (≤ 20 companies) + `BreadcrumbList`.
 * `ItemList` is omitted when the directory renders no companies.
 */
export function directoryJsonLd(
  kind: DirectoryKind,
  result: ApiResult<AgentDirectoryResponse>,
): JsonLdObject[] {
  if (!result.ok) {
    return [];
  }

  const copy = directoryCopy(kind);
  const name = directoryTitle(kind, {});
  const schema: JsonLdObject[] = [
    collectionPageJsonLd({
      name,
      description: directoryDescription(kind, result.data.totalCount),
      path: copy.path,
    }),
  ];

  if (result.data.items.length > 0) {
    schema.push(
      itemListJsonLd({
        name,
        items: result.data.items.slice(0, 20).map((company) => ({
          title: company.name,
          href: profileHref(kind, company.slug),
          imageUrl: mediaProxyPath(company.logoUrl),
        })),
      }),
    );
  }

  schema.push(breadcrumbJsonLd(directoryCrumbs(kind)));
  return schema;
}

/**
 * Metadata for `/agents/[slug]` and `/developers/[slug]`.
 *
 * Follows the property-detail pattern: `NOT_FOUND` / `INVALID_QUERY` call
 * `notFound()` from `generateMetadata`, which Next resolves to the not-found
 * boundary + 404 status. The page keeps its own `notFound()` call, so the 404
 * still holds if metadata resolution is bypassed. Other loader failures return
 * `noindex` metadata and the page renders its retry state.
 */
export async function buildProfileMetadata(
  kind: DirectoryKind,
  slug: string,
): Promise<Metadata> {
  const path = profileHref(kind, slug);
  const result = await getDirectoryProfile(kind, slug);

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND" || result.error.code === "INVALID_QUERY") {
      notFound();
    }
    return fallbackProfileMetadata(kind, path);
  }

  const detail = result.data;

  return buildMetadata({
    title: profileTitle(kind, detail.name, detail.location),
    description: profileDescription(kind, detail),
    path: profileHref(kind, detail.slug),
    ogImage: mediaProxyUrl(detail.logoUrl),
  });
}

/** Home → Agents/Developers → company name. */
function profileCrumbs(kind: DirectoryKind, name: string, path: string): BreadcrumbInput[] {
  return [...directoryCrumbs(kind), { label: name, href: path }];
}

/**
 * `ProfilePage` (+ `RealEstateAgent` / `Organization` main entity) and
 * `BreadcrumbList`. Returns nothing while the profile is unavailable.
 */
export function profileJsonLd(
  kind: DirectoryKind,
  result: ApiResult<AgentDetail>,
): JsonLdObject[] {
  if (!result.ok) {
    return [];
  }

  const detail = result.data;
  const path = profileHref(kind, detail.slug);
  const name = cleanText(detail.name) || "Profile";
  const breadcrumbName = clampWords(name, MAX_BREADCRUMB_LABEL_LENGTH) || "Profile";

  return [
    profilePageJsonLd({
      type: kind === "agents" ? "RealEstateAgent" : "Organization",
      name,
      description: profileDescription(kind, detail),
      path,
      imageUrl: mediaProxyUrl(detail.logoUrl),
      location: detail.location,
    }),
    breadcrumbJsonLd(profileCrumbs(kind, breadcrumbName, path)),
  ];
}
