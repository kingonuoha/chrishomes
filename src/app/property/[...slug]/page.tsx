import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  FileText,
  Info,
  Link2,
  MapPin,
  Sparkles,
} from "lucide-react";
import type { Breadcrumb, PropertyDetail, PropertySummary } from "@/types/property";
import { mediaProxyPath, mediaProxyUrl } from "@/lib/npc/media";
import { getPropertyDetail } from "@/lib/npc/parsers/detail";
import { JsonLd } from "@/components/seo/JsonLd";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { AgentCardReadOnly } from "@/components/property/AgentCardReadOnly";
import { MobilePropertyActions, PropertyActions } from "@/components/property/PropertyActions";
import { PriceDisplay } from "@/components/property/PriceDisplay";
import { PropertyBadges } from "@/components/property/PropertyBadges";
import { PropertyGallery } from "@/components/property/PropertyGallery";
import { SimilarProperties } from "@/components/property/SimilarProperties";
import { SpecRow } from "@/components/property/SpecRow";
import { listingCategoryLabel } from "@/components/property/property-label";
import {
  breadcrumbJsonLd,
  realEstateListingJsonLd,
  type BreadcrumbInput,
  type JsonLdObject,
} from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

interface PropertyDetailPageProps {
  params: Promise<{ slug: string[] }>;
}

const MAX_TITLE_LENGTH = 70;
const MAX_DETAIL_TITLE_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 155;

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

/** Drops any `₦…` price fragment so titles never carry price spam. */
function baseTitle(value: string): string {
  return value
    .replace(/₦\s*[\d,.]+\s*(?:[KMB])?/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detailTitle(property: PropertyDetail): string {
  const base = baseTitle(property.title);
  if (!base) {
    return "Property details";
  }
  const locality = property.locality?.trim();
  const state = property.state?.trim();

  /* Upstream titles frequently repeat the locality; never duplicate it. */
  if (locality && base.toLowerCase().includes(locality.toLowerCase())) {
    return clampWords(base, MAX_DETAIL_TITLE_LENGTH);
  }

  const places = [
    [locality, state].filter(Boolean).join(", "),
    state ?? "",
  ].filter((place) => place.length > 0);

  for (const place of places) {
    const candidate = `${base} — ${place}`;
    if (candidate.length <= MAX_DETAIL_TITLE_LENGTH) {
      return candidate;
    }
  }

  return clampWords(base, MAX_TITLE_LENGTH);
}

function detailDescription(property: PropertyDetail): string {
  const source = property.shortDescription ?? property.fullDescription[0] ?? "";
  const cleaned = clampDescription(source, MAX_DESCRIPTION_LENGTH);
  if (cleaned.length >= 120) {
    return cleaned;
  }
  const fallback =
    "View photos, specifications and location details, then contact the listing agent directly on ChrisHomes.";
  return clampDescription(
    cleaned ? `${cleaned} ${fallback}` : `${baseTitle(property.title)}. ${fallback}`,
    MAX_DESCRIPTION_LENGTH,
  );
}

function breadcrumbTrail(property: PropertyDetail): BreadcrumbInput[] {
  const seen = new Set<string>();
  const trail: BreadcrumbInput[] = [];

  const push = (label: string, href: string) => {
    const cleanHref = href.split(/[?#]/)[0] || "/";
    const cleanLabel = label.replace(/\s+/g, " ").trim();
    if (!cleanLabel || seen.has(cleanHref)) {
      return;
    }
    seen.add(cleanHref);
    trail.push({ label: cleanLabel, href: cleanHref });
  };

  push("Home", "/");
  for (const crumb of property.breadcrumbs) {
    if (/^home$/i.test(crumb.label)) {
      continue;
    }
    push(clampWords(crumb.label, MAX_TITLE_LENGTH), crumb.href);
  }
  push(clampWords(property.title, MAX_TITLE_LENGTH), property.href);

  return trail.slice(0, 6);
}

function detailPath(slug: string[]): string {
  return slug[0] === "property" ? `/${slug.join("/")}` : `/property/${slug.join("/")}`;
}

/**
 * Detail metadata. Misses call `notFound()` here as well, before the response
 * is committed, so dead listings return a real 404. Other upstream failures
 * return `noindex` metadata and the page renders its retry state.
 */
export async function generateMetadata({
  params,
}: PropertyDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPropertyDetail(slug);

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") {
      notFound();
    }

    return buildMetadata({
      title: "Property details",
      description:
        "View live property details on ChrisHomes — photos, specifications, location and the listing agent to contact.",
      path: detailPath(slug),
      noindex: true,
    });
  }

  const property = result.data;

  return buildMetadata({
    title: detailTitle(property),
    description: detailDescription(property),
    path: property.href,
    ogImage: mediaProxyUrl(property.thumbnailUrl ?? property.galleryImages[0] ?? null),
  });
}

function formatDate(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function detailBreadcrumbs(propertyHref: string, breadcrumbs: Breadcrumb[]): Breadcrumb[] {
  return breadcrumbs.filter(
    (crumb) => crumb.href !== propertyHref && !/^home$/i.test(crumb.label),
  );
}

/**
 * Composes human chip labels from the parsed trail. Locality-level chips read
 * like "Houses for sale in Lekki, Lagos"; anything we cannot describe keeps the
 * short upstream label instead of inventing copy.
 */
function relatedSearchLabel(
  crumb: Breadcrumb,
  index: number,
  links: Breadcrumb[],
  property: PropertyDetail,
): string {
  const label = crumb.label.trim();
  const type = property.propertyType?.trim();
  const suffix =
    property.category === "for-rent"
      ? "for rent"
      : property.category === "short-let"
        ? "short let"
        : "for sale";
  const typePhrase = type ? `${type} ${suffix}` : `Property ${suffix}`;
  const state = property.state?.trim();
  const locality = property.locality?.trim();
  const lower = label.toLowerCase();
  const localityIndex =
    locality === undefined
      ? -1
      : links.findIndex((item) => item.label.trim().toLowerCase() === locality.toLowerCase());

  if (state && lower === state.toLowerCase()) {
    return `${typePhrase} in ${state}`;
  }

  if (locality && lower === locality.toLowerCase()) {
    return state ? `${typePhrase} in ${locality}, ${state}` : `${typePhrase} in ${locality}`;
  }

  if (
    state &&
    locality &&
    localityIndex >= 0 &&
    index > localityIndex &&
    index === links.length - 1
  ) {
    return `${typePhrase} in ${label}, ${locality}, ${state}`;
  }

  return label;
}

export default async function PropertyDetailPage({ params }: PropertyDetailPageProps) {
  const { slug } = await params;
  const result = await getPropertyDetail(slug);

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") {
      notFound();
    }

    return (
      <section className="container-page py-14">
        <div className="mx-auto max-w-2xl space-y-6">
          <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
            Property details
          </h1>
          <UpstreamErrorState
            failure={result}
            title="We couldn’t load this property"
            description="The live listing feed did not respond. Retry to load the property again."
          />
        </div>
      </section>
    );
  }

  const property = result.data;
  /* Only proxy paths cross the server→client boundary; upstream hosts never ship. */
  const saveTarget: PropertySummary = {
    id: property.id,
    slug: property.slug,
    href: property.href,
    title: property.title,
    category: property.category,
    locationText: property.locationText,
    priceNgn: property.priceNgn,
    priceDisplay: property.priceDisplay,
    thumbnailUrl: mediaProxyPath(property.thumbnailUrl),
    badges: property.badges,
  };
  const galleryImages = property.galleryImages
    .map((image) => mediaProxyPath(image))
    .filter((image): image is string => image !== null);
  const links = detailBreadcrumbs(property.href, property.breadcrumbs).slice(0, 5);
  const locality = property.locality;
  const propertyType = property.propertyType ?? "Property";
  const categoryLabel = listingCategoryLabel(property);
  const posted = formatDate(property.datePosted);
  const badges = [
    ...property.badges,
    ...(property.agent?.verified && !property.badges.some((badge) => /verified agent/i.test(badge))
      ? ["Verified Agent"]
      : []),
  ];
  const seeAllHref =
    links.find((crumb) => crumb.href.startsWith(`/${property.category}`))?.href ?? null;
  const schema: JsonLdObject[] = [
    realEstateListingJsonLd(property),
    breadcrumbJsonLd(breadcrumbTrail(property)),
  ];

  return (
    <div className="bg-background">
      <JsonLd data={schema} />
      {links.length > 0 ? (
        <div className="border-b border-border bg-card">
          <div className="container-page py-3.5">
            <nav aria-label="Related property searches" className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-4">
              <p className="flex shrink-0 items-center gap-1.5 text-[13px] font-bold text-foreground">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                View similar properties
              </p>
              <div className="relative min-w-0 lg:contents">
                <div className="flex snap-x gap-2 overflow-x-auto pb-1 pr-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-wrap lg:overflow-visible lg:pb-0 lg:pr-0">
                  {links.map((crumb, index) => (
                    <Link
                      key={`${crumb.href}-${crumb.label}`}
                      href={crumb.href}
                      className="flex shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted/70 lg:py-[7px] lg:text-[13px]"
                    >
                      <span>{relatedSearchLabel(crumb, index, links, property)}</span>
                      <ArrowUpRight className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
                <div
                  className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-card to-transparent lg:hidden"
                  aria-hidden="true"
                />
              </div>
            </nav>
          </div>
        </div>
      ) : null}

      <div className="container-page py-5 pb-28 lg:pb-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            <section className="rounded-xl border border-border bg-card p-4 shadow-sm lg:p-7">
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
                <div className="flex min-w-0 flex-col gap-2.5">
                  <div className="flex flex-wrap gap-2">
                    <PropertyBadges badges={badges} max={3} />
                  </div>
                  <p className="text-[13px] font-semibold text-primary lg:text-sm">{categoryLabel}</p>
                  <h1 className="font-display text-[1.375rem] font-bold leading-[1.25] tracking-[-0.02em] text-foreground lg:text-[2rem] lg:leading-tight">
                    {property.title}
                  </h1>
                  {property.locationText ? (
                    <div className="flex items-start gap-2 text-sm font-medium text-foreground">
                      <MapPin
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span>{property.locationText}</span>
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-col items-start gap-1.5 border-t border-border pt-3 lg:w-60 lg:items-end lg:border-t-0 lg:pt-0">
                  <PriceDisplay
                    priceNgn={property.priceNgn}
                    fallbackDisplay={property.priceDisplay}
                    pricePeriod={property.pricePeriod}
                    className="text-[1.625rem] lg:text-3xl"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[13px] font-medium text-muted-foreground lg:mt-0 lg:gap-x-[18px] lg:pt-1">
                <span className="inline-flex shrink-0 items-center gap-1.5">
                  <span className="hidden lg:inline">Ref ID:&nbsp;</span>#{property.refCode}
                </span>
                {posted ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    <span className="hidden lg:inline">Posted {posted}</span>
                    <span className="lg:hidden">{posted}</span>
                  </span>
                ) : null}
                {property.addedDate ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                    {property.addedDate}
                  </span>
                ) : null}
              </div>

              <PropertyActions property={saveTarget} className="mt-4" />
            </section>

            <PropertyGallery images={galleryImages} title={property.title} />

            <section className="rounded-xl border border-border bg-card p-3 shadow-sm lg:p-6">
              <SpecRow
                bedrooms={property.bedrooms}
                bathrooms={property.bathrooms}
                toilets={property.toilets}
                parkingSpaces={property.parkingSpaces}
                propertyType={property.propertyType}
                variant="tiles"
              />
            </section>

            {property.fullDescription.length > 0 ? (
              <section className="rounded-xl border border-border bg-card p-4 shadow-sm lg:p-7">
                <h2 className="mb-4 flex items-center gap-2.5 font-display text-lg font-bold text-foreground">
                  <FileText className="size-[18px] text-primary" aria-hidden="true" />
                  About this property
                </h2>
                <div className="space-y-3 text-sm leading-[1.7] text-foreground lg:text-[15px]">
                  {property.fullDescription.map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ) : null}

            {property.amenities.length > 0 ? (
              <section className="rounded-xl border border-border bg-card p-4 shadow-sm lg:p-7">
                <h2 className="mb-4 flex items-center gap-2.5 font-display text-lg font-bold text-foreground">
                  <Check className="size-[18px] text-primary" aria-hidden="true" />
                  Features and amenities
                </h2>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {property.amenities.map((amenity) => (
                    <li
                      key={amenity}
                      className="flex items-start gap-2 rounded-md bg-muted/60 px-3 py-2 text-[13px] text-foreground"
                    >
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{amenity}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {property.specifications.length > 0 ? (
              <section className="rounded-xl border border-border bg-card p-4 shadow-sm lg:p-7">
                <h2 className="mb-4 flex items-center gap-2.5 font-display text-lg font-bold text-foreground">
                  <Info className="size-[18px] text-primary" aria-hidden="true" />
                  Property details
                </h2>
                <dl className="grid sm:grid-cols-2 sm:gap-x-12">
                  {property.specifications.map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-baseline justify-between gap-4 border-b border-border py-3"
                    >
                      <dt className="text-sm font-medium text-muted-foreground">{spec.label}</dt>
                      <dd className="text-right text-sm font-semibold text-foreground">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}

            {property.areaGuideSummary && property.areaGuideSummary.sections.length > 0 ? (
              <section className="rounded-xl border border-border bg-card p-4 shadow-sm lg:p-7">
                <h2 className="mb-4 font-display text-lg font-bold text-foreground">
                  Area guide — {property.areaGuideSummary.areaName}
                </h2>
                <div className="space-y-2">
                  {property.areaGuideSummary.sections.map((section, index) => (
                    <details
                      key={section.title}
                      open={index === 0}
                      className="group rounded-lg border border-border bg-background/60 p-4"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                        {section.title}
                        <ChevronDown
                          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{section.body}</p>
                    </details>
                  ))}
                </div>
              </section>
            ) : null}

            <SimilarProperties
              properties={property.similarProperties}
              category={property.category}
              heading={locality ? `Similar properties in ${locality}` : "Similar properties"}
              subheading={locality ? `More ${propertyType.toLowerCase()} listings in ${locality}` : undefined}
              seeAllHref={seeAllHref}
            />
          </div>

          <aside className="flex flex-col gap-6 lg:sticky lg:top-20">
            <AgentCardReadOnly agent={property.agent} />

            {links.length > 0 ? (
              <section
                aria-labelledby="useful-links-heading"
                className="rounded-xl border border-border bg-card p-5 shadow-sm"
              >
                <h2
                  id="useful-links-heading"
                  className="flex items-center gap-2 text-base font-bold text-foreground"
                >
                  <Link2 className="size-4 text-primary" aria-hidden="true" />
                  Useful links
                </h2>
                <div className="mt-2">
                  {links.map((link, index) => (
                    <Link
                      key={`${link.href}-${link.label}`}
                      href={link.href}
                      className="group flex items-start gap-2.5 border-b border-border py-[11px] text-sm leading-snug text-foreground transition-colors last:border-b-0 hover:text-primary"
                    >
                      <ArrowUpRight
                        className="mt-0.5 size-3.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>{relatedSearchLabel(link, index, links, property)}</span>
                    </Link>
                  ))}
                </div>
                {seeAllHref ? (
                  <Link
                    href={seeAllHref}
                    className="mt-3 inline-flex text-[13px] font-semibold text-primary hover:underline"
                  >
                    See every matching listing
                  </Link>
                ) : null}
              </section>
            ) : null}
          </aside>
        </div>
      </div>

      <MobilePropertyActions property={saveTarget} />
    </div>
  );
}
