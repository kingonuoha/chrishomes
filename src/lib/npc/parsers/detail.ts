import type { Cheerio, CheerioAPI } from "cheerio";
import type { AnyNode } from "domhandler";
import type {
  ApiFailure,
  ApiResult,
  PropertyDetail,
  PropertySummary,
} from "@/types/property";
import { PropertyDetailSchema } from "@/types/property";
import {
  fetchUpstream,
  getDataMode,
  isUpstreamCoolingDown,
  REVALIDATE_SECONDS,
  shouldFallBackToCatalog,
} from "@/lib/npc/client";
import { getCatalogPropertyDetail } from "@/lib/npc/catalog";
import { resolveMediaUrl } from "@/lib/npc/media";
import {
  asNumber,
  asRecord,
  asString,
  cleanText,
  collectJsonLd,
  DETAIL_SEGMENT_PATTERN,
  isSafeSlug,
  LISTING_CATEGORY_SET,
  loadSanitizedDocument,
  parseBreadcrumbs,
  parseListingCards,
  parseNairaPrice,
} from "@/lib/npc/parsers/shared";

const GALLERY_PATTERN = /propertyGallery\(JSON\.parse\('((?:[^'\\]|\\.)*)'/;

/** `/property/<id>` / `/api/listings/<id>` — a bare numeric listing id. */
const BARE_LISTING_ID_PATTERN = /^\d{6,}$/;

/** Primary price spans on a detail page: `$4,200,000`, `£1.2M`, `1,500,000 USD`. */
const FOREIGN_PRICE_PATTERN =
  /^(?:[$£€]\s?\d|\d[\d,.]*\s?(?:USD|GBP|EUR|CAD)\b)/i;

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
    error: { code: "NOT_FOUND", message: "Listing not found.", retryable: false },
  };
}

function normalizeDetailPath(value: string): string {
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

function listingIdentityId(value: string): string | null {
  let pathname = value;
  try {
    if (/^https?:\/\//i.test(value)) {
      pathname = new URL(value).pathname;
    } else if (value.startsWith("//")) {
      pathname = new URL(`https:${value}`).pathname;
    } else {
      pathname = value.split(/[?#]/)[0];
    }
  } catch {
    return null;
  }

  const match = /(?:^|\/)(\d{6,})(?:-|$)/.exec(pathname);
  return match ? match[1] : null;
}

function isRealEstateListingRecord(record: Record<string, unknown>): boolean {
  const type = record["@type"];
  return (
    type === "RealEstateListing" ||
    (Array.isArray(type) && type.includes("RealEstateListing"))
  );
}

function recordIdentityIds(record: Record<string, unknown>): string[] {
  const values = [record.url, record["@id"]].flatMap((value) =>
    Array.isArray(value) ? value : [value],
  );

  return values
    .map((value) => (typeof value === "string" ? listingIdentityId(value) : null))
    .filter((id): id is string => id !== null);
}

/**
 * Strict detail identity guard: rejects redirect-to-category soft-404s and any
 * document whose `RealEstateListing` JSON-LD belongs to a different listing.
 * Exported for deterministic unit coverage of the final-path branch.
 */
export function validateDetailResponse(
  requestedPath: string,
  meta: { upstreamPath: string },
  jsonLd: readonly Record<string, unknown>[],
  listingId: string,
): ApiFailure | null {
  if (normalizeDetailPath(requestedPath) !== normalizeDetailPath(meta.upstreamPath)) {
    return notFound();
  }

  const listingRecords = jsonLd.filter(isRealEstateListingRecord);
  if (listingRecords.length === 0) {
    return notFound();
  }

  const identityIds = listingRecords.flatMap(recordIdentityIds);
  if (
    identityIds.length === 0 ||
    identityIds.some((id) => id !== listingId) ||
    !identityIds.includes(listingId)
  ) {
    return notFound();
  }

  return null;
}

function decodeEscapedPayload(payload: string): string {
  const escaped = payload
    .replace(/\\'/g, "'")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t");
  return JSON.parse(`"${escaped}"`) as string;
}

function galleryFromDom($: CheerioAPI): string[] {
  const attr = $('[x-data*="propertyGallery"]').first().attr("x-data") ?? "";
  const match = GALLERY_PATTERN.exec(attr);
  if (!match) {
    return [];
  }

  try {
    const decoded = decodeEscapedPayload(match[1]);
    const entries = JSON.parse(decoded) as unknown;
    if (!Array.isArray(entries)) {
      return [];
    }
    return entries
      .map((entry) => {
        const record = asRecord(entry);
        if (!record) {
          return null;
        }
        return resolveMediaUrl(asString(record.full) ?? asString(record.thumb));
      })
      .filter((url): url is string => url !== null);
  } catch {
    return [];
  }
}

function uniqueMedia(urls: Array<string | null>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const url of urls) {
    if (!url || seen.has(url)) {
      continue;
    }
    seen.add(url);
    result.push(url);
  }
  return result;
}

function headingSection($: CheerioAPI, pattern: RegExp) {
  const heading = $("h2")
    .toArray()
    .map((element) => $(element))
    .find((candidate) => pattern.test(cleanText(candidate.text())));
  return heading ?? null;
}

function extractParagraphs($: CheerioAPI, pattern: RegExp): string[] {
  const heading = headingSection($, pattern);
  if (!heading) {
    return [];
  }
  const section = heading.closest("section");
  if (!section.length) {
    return [];
  }
  return section
    .find("p")
    .toArray()
    .map((node) => cleanText($(node).text()))
    .filter((text) => text.length > 0 && !/^show (full|less)/i.test(text));
}

function extractSpecifications(
  $: CheerioAPI,
): Array<{ label: string; value: string }> {
  const heading = headingSection($, /^property details$/i);
  if (!heading) {
    return [];
  }
  const section = heading.closest("section");
  if (!section.length) {
    return [];
  }

  const seen = new Set<string>();
  const specifications: Array<{ label: string; value: string }> = [];

  section.find("div").each((_, element) => {
    const $row = $(element);
    const spans = $row.children("span");
    if (spans.length !== 2) {
      return;
    }
    const label = cleanText(spans.eq(0).text());
    const value = cleanText(spans.eq(1).text());
    if (!label || !value || seen.has(label)) {
      return;
    }
    seen.add(label);
    specifications.push({ label, value });
  });

  return specifications;
}

const AMENITIES_HEADING_PATTERN = /features?\s*(?:and|&|&amp;)?\s*amenities?|amenities?/i;
const AMENITIES_IGNORED_TEXT =
  /^(?:amenities?|features?|features?\s*(?:and|&)\s*amenities?|most listed|any|show (?:more|less)|done|clear all)$/i;

function extractAmenities($: CheerioAPI): string[] {
  const heading = $("h2, h3")
    .toArray()
    .map((element) => $(element))
    .find((candidate) => AMENITIES_HEADING_PATTERN.test(cleanText(candidate.text())));
  if (!heading) {
    return [];
  }

  const section = heading.closest("section");
  const scope = section.length ? section : heading.parent().parent();
  if (!scope.length) {
    return [];
  }

  const values: string[] = [];
  const push = (raw: string): void => {
    const value = cleanText(raw);
    if (
      !value ||
      value.length > 80 ||
      AMENITIES_IGNORED_TEXT.test(value) ||
      values.some((existing) => existing.toLowerCase() === value.toLowerCase())
    ) {
      return;
    }
    values.push(value);
  };

  scope.find("li").each((_, element) => {
    const clone = $(element).clone();
    clone.find("svg").remove();
    push(clone.text());
  });

  scope.find("span, div").each((_, element) => {
    const $element = $(element);
    const className = $element.attr("class") ?? "";
    if (/\b(?:font-bold|uppercase|tracking-)/.test(className)) {
      return;
    }
    const clone = $element.clone();
    clone.find("svg").remove();
    if (clone.find("div, ul, li, p, span").length > 0) {
      return;
    }
    push(clone.text());
  });

  return values.slice(0, 60);
}

function extractAreaGuide(
  $: CheerioAPI,
): { areaName: string; sections: Array<{ title: string; body: string }> } | null {
  const heading = headingSection($, /^area guide\s*[—–-]\s*/i);
  if (!heading) {
    return null;
  }

  const areaName = cleanText(heading.text()).replace(/^area guide\s*[—–-]\s*/i, "").trim();
  if (!areaName) {
    return null;
  }

  const section = heading.closest("section");
  const sections = section
    .find("h3")
    .toArray()
    .map((element) => {
      const $title = $(element);
      const title = cleanText($title.text());
      const body = cleanText($title.parent().parent().find("p").first().text());
      if (!title || !body) {
        return null;
      }
      return { title, body };
    })
    .filter((entry): entry is { title: string; body: string } => entry !== null)
    .slice(0, 8);

  return { areaName, sections };
}

function extractAgent($: CheerioAPI): PropertyDetail["agent"] {
  const heading = headingSection($, /^marketed by$/i);
  if (!heading) {
    return null;
  }
  const section = heading.closest("section");
  const agentAnchor = section
    .find('a[href^="/agents/"], a[href^="/developers/"]')
    .toArray()
    .map((element) => $(element))
    .find((candidate) => cleanText(candidate.text()).length > 0);

  if (!agentAnchor) {
    return null;
  }

  const href = agentAnchor.attr("href") ?? "";
  const slug = href.replace(/^\/(?:agents|developers)\//, "").split(/[?#]/)[0] || undefined;
  const officeLocation =
    cleanText(
      section
        .find('use[href="#i-map-pin"]')
        .first()
        .parent()
        .next()
        .text(),
    ) || undefined;

  const pageText = cleanText($.root().text());
  const memberSinceText = section
    .find("div, span, p")
    .toArray()
    .map((element) => cleanText($(element).text()))
    .find((text) => /^member since\s+\S+/i.test(text));
  const memberSince = memberSinceText
    ? memberSinceText.replace(/^member since\s+/i, "").trim() || undefined
    : undefined;

  return {
    name: cleanText(agentAnchor.text()),
    slug,
    officeLocation,
    ...(memberSince ? { memberSince } : {}),
    verified: /verified\s+(agent|developer|company)/i.test(pageText),
    readOnly: true,
  };
}

function extractBadges($: CheerioAPI, headerSection: Cheerio<AnyNode>): string[] {
  const scope = headerSection.length ? headerSection : $.root();
  return Array.from(
    new Set(
      scope
        .find("span")
        .toArray()
        .map((node) => cleanText($(node).text()))
        .filter((text) =>
          /^(premium|premium plus|verified agent|verified photos|featured|new)$/i.test(text),
        ),
    ),
  );
}

function locationFields(locationText: string): { state?: string; locality?: string } {
  const parts = locationText
    .split(",")
    .map((part) => cleanText(part))
    .filter(Boolean);
  if (parts.length >= 2) {
    return {
      state: parts[parts.length - 1],
      locality: parts[parts.length - 2],
    };
  }
  return { state: parts[0] };
}

function parseDetail(
  $: CheerioAPI,
  records: readonly Record<string, unknown>[],
  slugParts: string[],
): PropertyDetail {
  const listing = records.find((record) => {
    const type = record["@type"];
    return type === "RealEstateListing" || (Array.isArray(type) && type.includes("RealEstateListing"));
  });
  const offers = listing ? asRecord(listing.offers) : null;
  /* Some listings are priced in a foreign currency in JSON-LD; the page still
     renders the NGN equivalent, so never copy a foreign number as NGN. */
  const offerCurrency = offers ? asString(offers.priceCurrency)?.toUpperCase() ?? null : null;
  const offerAmount = offers ? asNumber(offers.price) : null;
  const offerIsNgn = offerCurrency === null || offerCurrency === "NGN";

  const h1 = $("h1").first();
  const headerSection = h1.closest("section");
  const title = cleanText(asString(listing?.name) ?? h1.text());

  const headerSpans = headerSection
    .find("span")
    .toArray()
    .map((node) => $(node))
    .filter((node) => node.children().length === 0);

  const ngnSpan = headerSpans.find((node) => node.text().includes("₦"));
  const ngnDisplay = ngnSpan ? cleanText(ngnSpan.text()) : "";
  const parsedNgn = ngnDisplay ? parseNairaPrice(ngnDisplay) : null;

  const foreignSpan = headerSpans.find((node) =>
    FOREIGN_PRICE_PATTERN.test(cleanText(node.text())),
  );
  const foreignDisplay = foreignSpan ? cleanText(foreignSpan.text()) : "";

  /* Keep `priceDisplay` consistent with `priceNgn`: an NGN offer always renders
     with ₦, and a foreign offer never does. */
  const ngnOfferDisplay =
    offerIsNgn && !ngnDisplay && offerAmount !== null
      ? `₦${offerAmount.toLocaleString("en-NG")}`
      : "";
  const priceDisplay = ngnDisplay || ngnOfferDisplay || (offerIsNgn ? "" : foreignDisplay);

  const pricePeriod = headerSection
    .find("span")
    .toArray()
    .map((node) => cleanText($(node).text()))
    .find((text) => /^per\s+(annum|month|week|day|night)$/i.test(text));

  const locationText = cleanText(
    headerSection
      .find('use[href="#i-map-pin"]')
      .first()
      .parent()
      .next()
      .text(),
  );
  const { state, locality } = locationFields(locationText);

  const galleryImages = galleryFromDom($);
  const fallbackImage = resolveMediaUrl(asString(listing?.image));
  const images =
    galleryImages.length > 0
      ? uniqueMedia(galleryImages)
      : uniqueMedia([
          fallbackImage,
          ...$('img[src*="/properties/images/"]')
            .toArray()
            .map((node) => resolveMediaUrl($(node).attr("src"))),
        ]);

  const descriptionFromDom = extractParagraphs($, /^about this property$/i);
  const descriptionFallback = asString(listing?.description);
  const fullDescription =
    descriptionFromDom.length > 0
      ? descriptionFromDom
      : descriptionFallback
        ? [cleanText(descriptionFallback)]
        : [];

  const specifications = extractSpecifications($);
  const refFromSpec = specifications.find((entry) => /reference id/i.test(entry.label))?.value;
  const refCode =
    (refFromSpec ?? "").replace(/^#/, "").replace(/\s+/g, "") ||
    slugParts[slugParts.length - 1].replace(/^(\d+)-.*$/, "$1");

  const categoryLabel = headerSection
    .find("p")
    .toArray()
    .map((node) => cleanText($(node).text()))
    .find((text) => /\bfor\s+(sale|rent)\b|short\s*let/i.test(text));

  const propertyType =
    specifications.find((entry) => /property type/i.test(entry.label))?.value ??
    (categoryLabel
      ? categoryLabel.replace(/\s+(?:for\s+(?:sale|rent)|short\s*let).*$/i, "").trim()
      : undefined);

  const similarHeading = headingSection($, /^similar properties/i);
  const similarScope = similarHeading ? similarHeading.closest("section") : null;
  const similarProperties: PropertySummary[] =
    similarScope && similarScope.length
      ? parseListingCards($, similarScope, 6)
      : [];

  const galleryCount = images.length;
  const photoCountText = /(\d[\d,]*)\s+photos?\b/i.exec(cleanText($.root().text()));
  const parsedPhotoCount = photoCountText ? Number(photoCountText[1].replace(/,/g, "")) : null;
  const photoCount =
    galleryCount > 0
      ? galleryCount
      : parsedPhotoCount !== null && Number.isFinite(parsedPhotoCount)
        ? parsedPhotoCount
        : undefined;

  const agent = extractAgent($);
  const breadcrumbs = parseBreadcrumbs($);
  const datePosted = asString(listing?.datePosted) ?? undefined;
  const availabilityRaw = offers ? asString(offers.availability) : null;
  const availability = availabilityRaw ? availabilityRaw.split("/").pop() ?? undefined : undefined;

  const category: PropertyDetail["category"] =
    slugParts[0] === "for-rent" && slugParts[1] === "short-let"
      ? "short-let"
      : (slugParts[0] as PropertyDetail["category"]);

  return {
    id: slugParts[slugParts.length - 1].replace(/^(\d+)-.*$/, "$1"),
    slug: slugParts.join("/"),
    href: `/property/${slugParts.join("/")}`,
    title,
    category,
    propertyType,
    locationText,
    state,
    locality,
    priceNgn: offerIsNgn
      ? (offerAmount ?? parsedNgn?.amount ?? null)
      : (parsedNgn?.amount ?? null),
    priceDisplay,
    pricePeriod,
    bedrooms:
      Number.parseInt(
        specifications.find((entry) => /^bedrooms$/i.test(entry.label))?.value ?? "",
        10,
      ) || null,
    bathrooms:
      Number.parseInt(
        specifications.find((entry) => /^bathrooms$/i.test(entry.label))?.value ?? "",
        10,
      ) || null,
    toilets:
      Number.parseInt(
        specifications.find((entry) => /^toilets$/i.test(entry.label))?.value ?? "",
        10,
      ) || null,
    parkingSpaces:
      Number.parseInt(
        specifications.find((entry) => /^parking spaces?$/i.test(entry.label))?.value ?? "",
        10,
      ) || null,
    areaSqm: specifications.find((entry) => /land area/i.test(entry.label))?.value ?? null,
    thumbnailUrl: images[0] ?? null,
    photoCount,
    badges: extractBadges($, headerSection),
    agentName: agent?.name,
    agentSlug: agent?.slug,
    addedDate: undefined,
    shortDescription: fullDescription[0],
    refCode,
    galleryImages: images,
    fullDescription,
    amenities: extractAmenities($),
    specifications,
    breadcrumbs,
    datePosted,
    availability,
    agent,
    areaGuideSummary: extractAreaGuide($),
    similarProperties,
  };
}

export async function getPropertyDetail(
  slugParts: string[],
): Promise<ApiResult<PropertyDetail>> {
  const normalized = slugParts[0] === "property" ? slugParts.slice(1) : slugParts;

  /*
   * Bare listing ids (`/property/3795758`) have no upstream HTML route, so they
   * resolve from the local catalog. `live` mode never reads the catalog, and an
   * unknown id is a genuine NOT_FOUND (never masked).
   */
  if (normalized.length === 1 && BARE_LISTING_ID_PATTERN.test(normalized[0])) {
    if (getDataMode() === "live") {
      return notFound();
    }
    return getCatalogPropertyDetail([normalized[0]]);
  }

  if (normalized.length < 2) {
    return invalid("A property slug is required.");
  }
  if (!normalized.every((part) => isSafeSlug(part))) {
    return invalid("Property slug segments are invalid.");
  }
  if (!LISTING_CATEGORY_SET.has(normalized[0])) {
    return invalid("Unknown listing category.");
  }

  const last = normalized[normalized.length - 1];
  if (!DETAIL_SEGMENT_PATTERN.test(last)) {
    return invalid("Property slug is missing its listing id.");
  }
  const listingId = last.replace(/^(\d+)-.*$/, "$1");

  const mode = getDataMode();
  if (mode === "catalog") {
    return getCatalogPropertyDetail(normalized);
  }
  if (mode === "auto" && isUpstreamCoolingDown()) {
    return getCatalogPropertyDetail(normalized);
  }

  const upstreamPath = `/${normalized.join("/")}`;
  const response = await fetchUpstream(upstreamPath, {
    revalidate: REVALIDATE_SECONDS.detail,
    tags: ["property", `property:${listingId}`],
  });
  if (!response.ok) {
    return mode === "auto" && shouldFallBackToCatalog(response.error.code)
      ? getCatalogPropertyDetail(normalized)
      : response;
  }

  let detail: PropertyDetail;
  try {
    const $ = loadSanitizedDocument(response.data);
    const records = collectJsonLd($);
    const identityFailure = validateDetailResponse(
      upstreamPath,
      response.meta,
      records,
      listingId,
    );
    if (identityFailure) {
      return identityFailure;
    }
    detail = parseDetail($, records, normalized);
  } catch {
    return mode === "auto"
      ? getCatalogPropertyDetail(normalized)
      : parseFailure("Property markup could not be parsed.");
  }

  const parsed = PropertyDetailSchema.safeParse(detail);
  if (!parsed.success) {
    return mode === "auto"
      ? getCatalogPropertyDetail(normalized)
      : parseFailure("Property data did not match the ChrisHomes contract.");
  }

  return { ok: true, data: parsed.data, meta: response.meta };
}
