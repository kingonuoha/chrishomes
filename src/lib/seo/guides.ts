import type { Metadata } from "next";
import type { ApiResult, AreaGuideDetail, AreaGuideSummary } from "@/types/property";
import { getAreaGuideDetail, getAreaGuidesIndex } from "@/lib/npc/parsers/area-guides";
import { mediaProxyPath, mediaProxyUrl } from "@/lib/npc/media";
import { scrubBrandText } from "@/lib/npc/sanitize";
import { humanizeSlug } from "@/components/search/search-params";
import {
  articleJsonLd,
  breadcrumbJsonLd,
  collectionPageJsonLd,
  itemListJsonLd,
  type BreadcrumbInput,
  type JsonLdObject,
} from "./jsonld";
import { buildMetadata } from "./metadata";

/**
 * SEO for `/area-guides` and `/area-guides/[...slug]`.
 *
 * Titles, descriptions and schema are composed from the rendered H1, the state
 * pill and the visible excerpt. The state level has no index route of its own,
 * so its breadcrumb is label-only rather than pointing at a dead URL.
 *
 * Indexation: the index and every resolved guide are `index, follow`. Unknown
 * or malformed paths are `noindex` and 404 (middleware rewrites them before the
 * page renders), so they can never canonicalize to a live guide.
 */

/** Raw title budget: ` | ChrisHomes` adds 12 chars, keeping totals ≤ 60. */
const MAX_RAW_TITLE_LENGTH = 47;

const MAX_DESCRIPTION_LENGTH = 160;
const MIN_DESCRIPTION_LENGTH = 140;
const MAX_REGION_LABEL_LENGTH = 30;
const MAX_BREADCRUMB_LABEL_LENGTH = 70;

const AREA_GUIDES_PATH = "/area-guides";

const AREA_GUIDES_TITLE = "Area Guides — Neighbourhoods Across Nigeria";

const AREA_GUIDES_DESCRIPTION =
  "Browse ChrisHomes area guides to neighbourhoods across Nigeria — schools, estates, leisure, day and night life, plus the live properties listed in each area.";

const MAX_ROUTE_SEGMENTS = 4;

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

const SAFE_SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

/** Site-relative guide path built only from clean slugs (no traversal). */
function guidePath(slug: readonly string[]): string {
  const safe = slug
    .filter((segment) => typeof segment === "string" && SAFE_SEGMENT.test(segment))
    .slice(0, MAX_ROUTE_SEGMENTS);

  return safe.length > 0 ? `${AREA_GUIDES_PATH}/${safe.join("/")}` : AREA_GUIDES_PATH;
}

function guideTitle(detail: AreaGuideDetail): string {
  const name = clampWords(
    clean(detail.name).replace(/[\s.,;:!?]+$/, ""),
    MAX_RAW_TITLE_LENGTH,
  );
  if (!name) {
    return "Area Guide";
  }

  const state = clampWords(clean(detail.state), MAX_REGION_LABEL_LENGTH);
  const stateAlreadyInName =
    state.length > 0 && name.toLowerCase().includes(state.toLowerCase());
  const withState =
    state && !stateAlreadyInName ? `${name} — ${state} Area Guide` : `${name} Area Guide`;

  if (withState.length <= MAX_RAW_TITLE_LENGTH) {
    return withState;
  }

  return clampWords(`${name} Area Guide`, MAX_RAW_TITLE_LENGTH);
}

function guideFallbackDescription(detail: AreaGuideDetail): string {
  const name = clampWords(clean(detail.name), 60) || "this area";
  const state = clampWords(clean(detail.state), MAX_REGION_LABEL_LENGTH);
  const place = state ? `${name}, ${state}` : name;

  return `Neighbourhood notes for ${place} — schools, estates, shopping, leisure, day and night life, plus the live properties listed on ChrisHomes.`;
}

function guideDescription(detail: AreaGuideDetail): string {
  const excerpt = clampDescription(clean(detail.excerpt));
  if (excerpt.length >= MIN_DESCRIPTION_LENGTH) {
    return excerpt;
  }

  const fallback = guideFallbackDescription(detail);
  const combined = clampDescription([excerpt, fallback].filter(Boolean).join(" "));
  return combined.length >= MIN_DESCRIPTION_LENGTH ? combined : clampDescription(fallback);
}

function fallbackGuideMetadata(slug: readonly string[]): Metadata {
  return buildMetadata({
    title: "Area Guide",
    description:
      "Browse neighbourhood guides across Nigeria on ChrisHomes — schools, estates, leisure and the live properties listed in each area.",
    path: guidePath(slug),
    noindex: true,
  });
}

/** `/area-guides` metadata. A failed feed keeps the retry state and `noindex`. */
export async function buildAreaGuidesMetadata(): Promise<Metadata> {
  const result = await getAreaGuidesIndex();

  return buildMetadata({
    title: AREA_GUIDES_TITLE,
    description: AREA_GUIDES_DESCRIPTION,
    path: AREA_GUIDES_PATH,
    noindex: !result.ok,
  });
}

/**
 * `/area-guides/[...slug]` metadata from the resolved guide. Missing or
 * malformed guides return `noindex` metadata; middleware and the page itself
 * both turn them into a real 404.
 */
export async function buildAreaGuideMetadata(slug: readonly string[]): Promise<Metadata> {
  if (
    !Array.isArray(slug) ||
    slug.length === 0 ||
    slug.length > MAX_ROUTE_SEGMENTS
  ) {
    return fallbackGuideMetadata(slug);
  }

  const result = await getAreaGuideDetail([...slug]);
  if (!result.ok) {
    return fallbackGuideMetadata(slug);
  }

  const detail = result.data;

  return buildMetadata({
    title: guideTitle(detail),
    description: guideDescription(detail),
    path: detail.href,
    ogImage: mediaProxyUrl(detail.imageUrl),
  });
}

/** `CollectionPage` + `ItemList` (≤ 20) + `BreadcrumbList`. */
export function areaGuidesJsonLd(
  result: ApiResult<AreaGuideSummary[]>,
): JsonLdObject[] {
  const schema: JsonLdObject[] = [
    collectionPageJsonLd({
      name: AREA_GUIDES_TITLE,
      description: AREA_GUIDES_DESCRIPTION,
      path: AREA_GUIDES_PATH,
    }),
  ];

  if (result.ok && result.data.length > 0) {
    schema.push(
      itemListJsonLd({
        name: "Area guides across Nigeria",
        items: result.data.slice(0, 20).map((guide) => ({
          title: clampWords(clean(guide.name), MAX_BREADCRUMB_LABEL_LENGTH) || "Area guide",
          href: guide.href,
          imageUrl: mediaProxyPath(guide.imageUrl),
          description: clampWords(clean(guide.excerpt), 200) || null,
        })),
      }),
    );
  }

  schema.push(
    breadcrumbJsonLd([
      { label: "Home", href: "/" },
      { label: "Area Guides", href: AREA_GUIDES_PATH },
    ]),
  );

  return schema;
}

/** Home → Area Guides → State → [parent area] → area. */
function guideCrumbs(slug: readonly string[], detail: AreaGuideDetail): BreadcrumbInput[] {
  const trail: BreadcrumbInput[] = [
    { label: "Home", href: "/" },
    { label: "Area Guides", href: AREA_GUIDES_PATH },
  ];

  const state = clampWords(clean(detail.state), MAX_REGION_LABEL_LENGTH);
  if (state) {
    trail.push({ label: state });
  }

  if (slug.length > 2) {
    /*
     * The intermediate area is label-only: most parents (for example
     * `/area-guides/lagos/ojodu`) have no guide route of their own, and a dead
     * breadcrumb `item` is worse than none.
     */
    trail.push({
      label: clampWords(humanizeSlug(slug[1]), MAX_BREADCRUMB_LABEL_LENGTH),
    });
  }

  trail.push({
    label: clampWords(clean(detail.name), MAX_BREADCRUMB_LABEL_LENGTH) || "Area guide",
    href: detail.href,
  });

  return trail;
}

/**
 * `Article` (headline, excerpt, image, `about` Place) + `BreadcrumbList`.
 * `addressRegion` is the state the page displays; no street address is invented.
 */
export function areaGuideJsonLd(
  result: ApiResult<AreaGuideDetail>,
  slug: readonly string[],
): JsonLdObject[] {
  if (!result.ok) {
    return [];
  }

  const detail = result.data;
  const name = clampWords(clean(detail.name), MAX_BREADCRUMB_LABEL_LENGTH) || "Area guide";
  const state = clampWords(clean(detail.state), MAX_REGION_LABEL_LENGTH);
  const image = mediaProxyUrl(detail.imageUrl);

  return [
    articleJsonLd({
      headline: name,
      description: guideDescription(detail),
      path: detail.href,
      imageUrl: image,
      about: {
        "@type": "Place",
        name,
        address: {
          "@type": "PostalAddress",
          ...(state ? { addressRegion: state } : {}),
          addressCountry: "NG",
        },
      },
    }),
    breadcrumbJsonLd(guideCrumbs(slug, detail)),
  ];
}
