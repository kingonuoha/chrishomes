import { hasContactValue, siteConfig } from "@/config/site";
import { LOCALITY_TAXONOMY, STATE_TAXONOMY, type StateTaxonomy } from "@/lib/npc/locations";
import { mediaProxyPath } from "@/lib/npc/media";
import type { PropertyDetail } from "@/types/property";
import { SITE_ORIGIN, absoluteUrl, siteAssetUrl } from "./metadata";

/**
 * Typed Schema.org builders for ChrisHomes.
 *
 * Rules enforced here:
 * - Every `url` / `@id` / `item` value is absolute on `siteConfig.url`.
 * - Blank `siteConfig.contact` values are omitted, never emitted as `""` (D-005).
 * - `PostalAddress` never receives a full street address as `addressLocality`.
 * - Images are only emitted when they resolve to the ChrisHomes origin, so no
 *   upstream (NPC) host ever appears in JSON-LD (D-010).
 */

export type JsonLdObject = Record<string, unknown>;

export const SCHEMA_CONTEXT = "https://schema.org";

/** Adds the Schema.org context to a builder payload. */
export function withContext(value: JsonLdObject): JsonLdObject {
  return { "@context": SCHEMA_CONTEXT, ...value };
}

/**
 * Stable node ids shared by every page, so cross-references emitted in separate
 * `<JsonLd>` blocks resolve against the layout's `Organization`/`WebSite`.
 */
export const ORGANIZATION_NODE_ID = `${SITE_ORIGIN}/#organization`;
export const WEBSITE_NODE_ID = `${SITE_ORIGIN}/#website`;

function trimmed(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const text = value.trim();
  return text.length > 0 ? text : null;
}

function isoDate(value: string | null | undefined): string | null {
  const text = trimmed(value);
  if (!text || Number.isNaN(Date.parse(text))) {
    return null;
  }
  return text;
}

interface PostalAddressParts {
  streetAddress?: string;
  addressLocality: string;
  addressRegion?: string;
}

const COUNTRY_TOKENS: ReadonlySet<string> = new Set([
  "nigeria",
  "ng",
  "nga",
  "federal republic of nigeria",
]);

const STREET_HINT =
  /\b(street|st|road|rd|avenue|ave|way|close|crescent|cres|drive|dr|lane|ln|boulevard|blvd|expressway|highway|plaza|square|terrace|court|ct|junction|roundabout)\b/i;
const STREET_PREFIX = /^(?:plot|block|flat|suite|unit|no\.?)\s/i;
const HOUSE_NUMBER = /^\d+[a-z]?(?:\s|$)/i;
const POSTCODE = /\b\d{4,}[a-z]?\b/g;
const STATE_WORD = /\bstate\b/gi;

function normalizeAddressKey(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(POSTCODE, " ")
    .replace(STATE_WORD, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLikeStreet(value: string): boolean {
  const text = value.trim();
  return HOUSE_NUMBER.test(text) || STREET_PREFIX.test(text) || STREET_HINT.test(text);
}

/** State name / slug / capital / alias → canonical state. */
const STATE_BY_KEY: ReadonlyMap<string, StateTaxonomy> = new Map(
  STATE_TAXONOMY.flatMap((state) =>
    [state.name, state.slug, state.capital, ...(state.aliases ?? [])]
      .map(normalizeAddressKey)
      .filter((key) => key.length > 0)
      .map((key) => [key, state] as const),
  ),
);

function stateDisplayName(state: StateTaxonomy): string {
  return state.name.replace(/\s*\([^)]*\)\s*$/, "").trim() || state.name;
}

function findTokenSequence(haystack: readonly string[], needle: readonly string[]): number {
  for (let start = 0; start + needle.length <= haystack.length; start += 1) {
    let offset = 0;
    while (offset < needle.length && haystack[start + offset] === needle[offset]) {
      offset += 1;
    }
    if (offset === needle.length) {
      return start;
    }
  }
  return -1;
}

/** Longest whole-word locality match inside `key`, scoped to `state` when known. */
function matchLocalityName(key: string, state: StateTaxonomy | null): string | null {
  const tokens = key.split(" ");
  let best: { name: string; length: number; start: number } | null = null;

  for (const locality of LOCALITY_TAXONOMY) {
    if (state && locality.stateName !== state.name) {
      continue;
    }
    const candidateTokens = normalizeAddressKey(locality.name).split(" ");
    if (!candidateTokens[0]) {
      continue;
    }
    const start = findTokenSequence(tokens, candidateTokens);
    if (start < 0) {
      continue;
    }
    if (
      !best ||
      candidateTokens.length > best.length ||
      (candidateTokens.length === best.length && start > best.start)
    ) {
      best = { name: locality.name, length: candidateTokens.length, start };
    }
  }

  return best?.name ?? null;
}

/**
 * Splits an upstream free-text location into `PostalAddress` parts (QA D-6).
 *
 * Trailing country/postcode segments are dropped and a recognised state is
 * lifted into `addressRegion`, so `addressLocality` holds a city such as
 * "Ikeja" rather than "40B Oduduwa Way, GRA Ikeja, Lagos, Nigeria". When only
 * street segments survive, no address is emitted: wrong data is worse than none.
 */
function parseLocationAddress(location: string | null | undefined): PostalAddressParts | null {
  const raw = trimmed(location);
  if (!raw) {
    return null;
  }

  const segments = raw
    .split(",")
    .map((segment) => segment.trim())
    .filter((segment) => {
      const key = normalizeAddressKey(segment);
      return key.length > 0 && !COUNTRY_TOKENS.has(key);
    });

  if (segments.length === 0) {
    return null;
  }

  let regionIndex = -1;
  let state: StateTaxonomy | null = null;
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    const match = STATE_BY_KEY.get(normalizeAddressKey(segments[index]));
    if (match) {
      regionIndex = index;
      state = match;
      break;
    }
  }

  const rest = segments.filter((_, index) => index !== regionIndex);
  let localityIndex = -1;
  for (let index = rest.length - 1; index >= 0; index -= 1) {
    if (!looksLikeStreet(rest[index])) {
      localityIndex = index;
      break;
    }
  }

  if (localityIndex >= 0) {
    const segment = rest[localityIndex];
    const locality = matchLocalityName(normalizeAddressKey(segment), state) ?? segment;
    const street = rest.filter((_, index) => index !== localityIndex).join(", ");
    return {
      addressLocality: locality,
      ...(street ? { streetAddress: street } : {}),
      ...(state ? { addressRegion: stateDisplayName(state) } : {}),
    };
  }

  if (state) {
    const region = stateDisplayName(state);
    const locality = matchLocalityName(normalizeAddressKey(segments[regionIndex]), state) ?? region;
    const street = rest.join(", ");
    return {
      addressLocality: locality,
      ...(street ? { streetAddress: street } : {}),
      addressRegion: region,
    };
  }

  return null;
}

function locationPostalAddress(location: string | null | undefined): JsonLdObject | null {
  const parts = parseLocationAddress(location);
  if (!parts) {
    return null;
  }
  const { streetAddress, addressLocality, addressRegion } = parts;
  return {
    "@type": "PostalAddress",
    ...(streetAddress ? { streetAddress } : {}),
    addressLocality,
    ...(addressRegion && addressRegion !== addressLocality ? { addressRegion } : {}),
    addressCountry: "NG",
  };
}

function socialProfiles(): string[] {
  const profiles: readonly string[] = [
    siteConfig.social.facebook,
    siteConfig.social.instagram,
    siteConfig.social.x,
    siteConfig.social.linkedin,
  ];
  return profiles
    .filter((profile) => hasContactValue(profile))
    .map((profile) => profile.trim());
}

/** `Organization` — blank contact keys are omitted entirely (D-005). */
export function organizationJsonLd(): JsonLdObject {
  const telephone = trimmed(siteConfig.contact.phone);
  const email = trimmed(siteConfig.contact.email);
  const address = locationPostalAddress(siteConfig.contact.address);
  const sameAs = socialProfiles();

  return withContext({
    "@type": "Organization",
    "@id": ORGANIZATION_NODE_ID,
    name: siteConfig.name,
    url: `${SITE_ORIGIN}/`,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/icon"),
      width: 64,
      height: 64,
    },
    description: siteConfig.description,
    ...(telephone ? { telephone } : {}),
    ...(email ? { email } : {}),
    ...(address ? { address } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  });
}

/** `WebSite` with a `SearchAction` pointing at the ChrisHomes search route. */
export function websiteJsonLd(): JsonLdObject {
  return withContext({
    "@type": "WebSite",
    "@id": WEBSITE_NODE_ID,
    url: `${SITE_ORIGIN}/`,
    name: siteConfig.name,
    description: siteConfig.description,
    inLanguage: "en-NG",
    publisher: { "@id": ORGANIZATION_NODE_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_ORIGIN}/for-sale?keywords={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  });
}

export interface BreadcrumbInput {
  label: string;
  /**
   * The level's own page. Omitted only when the hierarchy has no route for
   * that level (for example a state inside the area-guides tree); a wrong or
   * dead URL is worse than no `item`.
   */
  href?: string;
}

/** `BreadcrumbList` starting at position 1. */
export function breadcrumbJsonLd(items: readonly BreadcrumbInput[]): JsonLdObject {
  return withContext({
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: absoluteUrl(item.href) } : {}),
    })),
  });
}

export interface ItemListInputItem {
  title: string;
  href: string;
  imageUrl?: string | null;
  description?: string | null;
}

export interface ItemListInput {
  name: string;
  items: readonly ItemListInputItem[];
}

/** `ItemList` for search, location and directory result sets. */
export function itemListJsonLd({ name, items }: ItemListInput): JsonLdObject {
  return withContext({
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => {
      const image = siteAssetUrl(item.imageUrl);
      const description = trimmed(item.description);
      return {
        "@type": "ListItem",
        position: index + 1,
        name: item.title,
        url: absoluteUrl(item.href),
        ...(image ? { image } : {}),
        ...(description ? { description } : {}),
      };
    }),
  });
}

export interface CollectionPageInput {
  name: string;
  description: string;
  path: string;
}

/**
 * `CollectionPage` for a directory index. `isPartOf` points at the layout's
 * `WebSite` node, so the directory is attributed to `${siteConfig.url}/#website`.
 */
export function collectionPageJsonLd({
  name,
  description,
  path,
}: CollectionPageInput): JsonLdObject {
  const url = absoluteUrl(path);
  return withContext({
    "@type": "CollectionPage",
    "@id": `${url}#collectionpage`,
    url,
    name,
    description,
    inLanguage: "en-NG",
    isPartOf: { "@id": WEBSITE_NODE_ID },
    publisher: { "@id": ORGANIZATION_NODE_ID },
  });
}

export type ProfileEntityType = "RealEstateAgent" | "Organization";

export interface ProfilePageInput {
  type: ProfileEntityType;
  name: string;
  description: string;
  path: string;
  imageUrl?: string | null;
  location?: string | null;
}

/**
 * `ProfilePage` for an estate agent or developer.
 *
 * The company is nested as `mainEntity`; `image` only survives when it resolves
 * to the ChrisHomes origin (callers pass a `mediaProxyUrl`). `address` is emitted
 * only when a locality could be derived from the upstream location, and no
 * phone/email is ever added while `siteConfig.contact` is blank (D-005).
 */
export function profilePageJsonLd({
  type,
  name,
  description,
  path,
  imageUrl,
  location,
}: ProfilePageInput): JsonLdObject {
  const url = absoluteUrl(path);
  const image = siteAssetUrl(imageUrl);
  const address = locationPostalAddress(location);

  return withContext({
    "@type": "ProfilePage",
    "@id": `${url}#profilepage`,
    url,
    name,
    description,
    inLanguage: "en-NG",
    isPartOf: { "@id": WEBSITE_NODE_ID },
    publisher: { "@id": ORGANIZATION_NODE_ID },
    mainEntity: {
      "@type": type,
      name,
      url,
      ...(image ? { image } : {}),
      ...(address ? { address } : {}),
      memberOf: { "@id": WEBSITE_NODE_ID },
    },
  });
}

function postalAddress(detail: PropertyDetail): JsonLdObject | null {
  const locality = trimmed(detail.locality);
  const region = trimmed(detail.state);
  if (!locality && !region) {
    return null;
  }
  return {
    "@type": "PostalAddress",
    ...(locality ? { addressLocality: locality } : {}),
    ...(region ? { addressRegion: region } : {}),
    addressCountry: "NG",
  };
}

function listingImages(detail: PropertyDetail): string[] {
  const collected: string[] = [];
  for (const candidate of [...detail.galleryImages, detail.thumbnailUrl]) {
    /* Upstream media URLs are converted to same-origin `/media/...` first (D-010). */
    const proxied = mediaProxyPath(candidate) ?? candidate;
    const resolved = siteAssetUrl(proxied);
    if (resolved && !collected.includes(resolved)) {
      collected.push(resolved);
    }
    if (collected.length >= 8) {
      break;
    }
  }
  return collected;
}

function listingDescription(detail: PropertyDetail): string {
  const paragraphs = detail.fullDescription
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
    .slice(0, 2)
    .join(" ");
  return paragraphs || trimmed(detail.shortDescription) || detail.title;
}

/** `RealEstateListing` for a ChrisHomes property detail page. */
export function realEstateListingJsonLd(detail: PropertyDetail): JsonLdObject {
  const url = absoluteUrl(detail.href);
  const images = listingImages(detail);
  const address = postalAddress(detail);
  const datePosted = isoDate(detail.datePosted);
  const description = listingDescription(detail);
  const hasPrice = typeof detail.priceNgn === "number" && Number.isFinite(detail.priceNgn);
  const hasBedrooms = typeof detail.bedrooms === "number" && Number.isFinite(detail.bedrooms);

  return withContext({
    "@type": "RealEstateListing",
    name: detail.title,
    url,
    description,
    ...(images.length === 1 ? { image: images[0] } : {}),
    ...(images.length > 1 ? { image: images } : {}),
    ...(datePosted ? { datePosted } : {}),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "NGN",
      availability: "https://schema.org/InStock",
      ...(hasPrice ? { price: detail.priceNgn } : {}),
    },
    ...(address ? { address } : {}),
    ...(hasBedrooms ? { numberOfRooms: detail.bedrooms } : {}),
  });
}

export interface FaqInput {
  question: string;
  answer: string;
}

/** `FAQPage`, or `null` when there is nothing valid to mark up. */
export function faqJsonLd(faqs: readonly FaqInput[]): JsonLdObject | null {
  const mainEntity = faqs
    .map((faq) => ({
      question: trimmed(faq.question),
      answer: trimmed(faq.answer),
    }))
    .filter(
      (faq): faq is { question: string; answer: string } =>
        faq.question !== null && faq.answer !== null,
    )
    .map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    }));

  if (mainEntity.length === 0) {
    return null;
  }

  return withContext({
    "@type": "FAQPage",
    mainEntity,
  });
}

export interface DatasetInput {
  name: string;
  description: string;
  /** Site-relative page that publishes the table. */
  path: string;
  /** 1-based table position; builds a page-unique `@id` fragment. */
  index: number;
  periodLabel: string;
  headers: readonly string[];
}

/**
 * `Dataset` for one visible market-trends table (GEO citation surface).
 * `variableMeasured` mirrors the table's own column headers, so no invented
 * metric can appear; `temporalCoverage` is the release period the page shows.
 */
export function datasetJsonLd({
  name,
  description,
  path,
  index,
  periodLabel,
  headers,
}: DatasetInput): JsonLdObject {
  const url = absoluteUrl(path);
  const measured = headers.map((header) => header.trim()).filter((header) => header.length > 0);

  return withContext({
    "@type": "Dataset",
    "@id": `${url}#dataset-${index}`,
    name,
    description,
    url,
    ...(trimmed(periodLabel) ? { temporalCoverage: periodLabel } : {}),
    ...(measured.length > 0
      ? {
          variableMeasured: measured.map((label) => ({
            "@type": "PropertyValue",
            name: label,
          })),
        }
      : {}),
    inLanguage: "en-NG",
    isAccessibleForFree: true,
    creator: { "@id": ORGANIZATION_NODE_ID },
    publisher: { "@id": ORGANIZATION_NODE_ID },
    isPartOf: { "@id": WEBSITE_NODE_ID },
  });
}

export interface DataCatalogDatasetInput {
  name: string;
  path: string;
  index: number;
}

export interface DataCatalogInput {
  name: string;
  description: string;
  path: string;
  datasets: readonly DataCatalogDatasetInput[];
}

/** `DataCatalog` wrapping the ChrisHomes market datasets on one page. */
export function dataCatalogJsonLd({
  name,
  description,
  path,
  datasets,
}: DataCatalogInput): JsonLdObject {
  const url = absoluteUrl(path);

  return withContext({
    "@type": "DataCatalog",
    "@id": `${url}#datacatalog`,
    name,
    description,
    url,
    inLanguage: "en-NG",
    creator: { "@id": ORGANIZATION_NODE_ID },
    publisher: { "@id": ORGANIZATION_NODE_ID },
    isPartOf: { "@id": WEBSITE_NODE_ID },
    dataset: datasets.map((dataset) => ({
      "@type": "Dataset",
      "@id": `${absoluteUrl(dataset.path)}#dataset-${dataset.index}`,
      name: dataset.name,
      url: absoluteUrl(dataset.path),
    })),
  });
}

export interface ArticleInput {
  headline: string;
  description: string;
  path: string;
  /** Same-origin image URL (`mediaProxyUrl(...)`), already absolute. */
  imageUrl?: string | null;
  /** Emitted only when the page shows a real publication date. */
  datePublished?: string | null;
  /** Extra entity the article is about, e.g. a guide's `Place`. */
  about?: JsonLdObject;
}

/** `Article` for market reports and area guides. */
export function articleJsonLd({
  headline,
  description,
  path,
  imageUrl,
  datePublished,
  about,
}: ArticleInput): JsonLdObject {
  const url = absoluteUrl(path);
  const image = siteAssetUrl(imageUrl);
  const published = isoDate(datePublished);

  return withContext({
    "@type": "Article",
    "@id": `${url}#article`,
    headline,
    description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: "en-NG",
    ...(image ? { image } : {}),
    ...(published ? { datePublished: published } : {}),
    ...(about ? { about } : {}),
    publisher: { "@id": ORGANIZATION_NODE_ID },
    isPartOf: { "@id": WEBSITE_NODE_ID },
  });
}

export type WebPageSchemaType = "WebPage" | "AboutPage" | "ContactPage";

export interface WebPageInput {
  type?: WebPageSchemaType;
  name: string;
  description: string;
  path: string;
}

/** `WebPage` / `AboutPage` / `ContactPage` for information and legal routes. */
export function webPageJsonLd({
  type = "WebPage",
  name,
  description,
  path,
}: WebPageInput): JsonLdObject {
  const url = absoluteUrl(path);

  return withContext({
    "@type": type,
    "@id": `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: "en-NG",
    isPartOf: { "@id": WEBSITE_NODE_ID },
    publisher: { "@id": ORGANIZATION_NODE_ID },
  });
}
