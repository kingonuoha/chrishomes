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

const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
const WEBSITE_ID = `${SITE_ORIGIN}/#website`;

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
    "@id": ORGANIZATION_ID,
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
    "@id": WEBSITE_ID,
    url: `${SITE_ORIGIN}/`,
    name: siteConfig.name,
    description: siteConfig.description,
    inLanguage: "en-NG",
    publisher: { "@id": ORGANIZATION_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_ORIGIN}/for-sale?keywords={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  });
}

export interface BreadcrumbInput {
  label: string;
  href: string;
}

/** `BreadcrumbList` starting at position 1. */
export function breadcrumbJsonLd(items: readonly BreadcrumbInput[]): JsonLdObject {
  return withContext({
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      item: absoluteUrl(item.href),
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
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORGANIZATION_ID },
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
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORGANIZATION_ID },
    mainEntity: {
      "@type": type,
      name,
      url,
      ...(image ? { image } : {}),
      ...(address ? { address } : {}),
      memberOf: { "@id": WEBSITE_ID },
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

export interface DatasetRow {
  label: string;
  value: string | number;
  unit?: string;
}

export interface DatasetInput {
  name: string;
  description: string;
  metricSlug: string;
  periodLabel: string;
  rows: readonly DatasetRow[];
}

/** `Dataset` for a market-trends metric (GEO citation surface). */
export function datasetJsonLd({
  name,
  description,
  metricSlug,
  periodLabel,
  rows,
}: DatasetInput): JsonLdObject {
  return withContext({
    "@type": "Dataset",
    name,
    description,
    url: absoluteUrl(`/market-trends/${metricSlug}`),
    temporalCoverage: periodLabel,
    inLanguage: "en-NG",
    isAccessibleForFree: true,
    creator: { "@id": ORGANIZATION_ID },
    variableMeasured: rows.map((row) => ({
      "@type": "PropertyValue",
      name: row.label,
      value: row.value,
      ...(trimmed(row.unit) ? { unitText: row.unit } : {}),
    })),
  });
}

export interface DataCatalogDatasetInput {
  name: string;
  description: string;
  metricSlug: string;
}

export interface DataCatalogInput {
  name: string;
  description: string;
  datasets: readonly DataCatalogDatasetInput[];
}

/** `DataCatalog` wrapping the ChrisHomes market datasets. */
export function dataCatalogJsonLd({
  name,
  description,
  datasets,
}: DataCatalogInput): JsonLdObject {
  return withContext({
    "@type": "DataCatalog",
    name,
    description,
    url: absoluteUrl("/market-trends"),
    inLanguage: "en-NG",
    creator: { "@id": ORGANIZATION_ID },
    dataset: datasets.map((dataset) => ({
      "@type": "Dataset",
      name: dataset.name,
      description: dataset.description,
      url: absoluteUrl(`/market-trends/${dataset.metricSlug}`),
    })),
  });
}
