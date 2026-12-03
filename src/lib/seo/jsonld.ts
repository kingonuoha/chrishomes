import { hasContactValue, siteConfig } from "@/config/site";
import { mediaProxyPath } from "@/lib/npc/media";
import type { PropertyDetail } from "@/types/property";
import { SITE_ORIGIN, absoluteUrl, siteAssetUrl } from "./metadata";

/**
 * Typed Schema.org builders for ChrisHomes.
 *
 * Rules enforced here:
 * - Every `url` / `@id` / `item` value is absolute on `siteConfig.url`.
 * - Blank `siteConfig.contact` values are omitted, never emitted as `""` (D-005).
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
  const streetAddress = trimmed(siteConfig.contact.address);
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
    ...(streetAddress
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress,
            addressCountry: "NG",
          },
        }
      : {}),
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
