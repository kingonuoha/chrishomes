import { load, type Cheerio, type CheerioAPI } from "cheerio";
import type { Element } from "domhandler";import type {
  Breadcrumb,
  ListingCategory,
  PropertySummary,
} from "@/types/property";
import { resolveMediaUrl } from "@/lib/npc/media";
import { rewriteUpstreamUrl, sanitizeHtml, scrubBrandText } from "@/lib/npc/sanitize";

export const LISTING_CATEGORY_SET: ReadonlySet<string> = new Set([
  "for-sale",
  "for-rent",
  "short-let",
]);

/** Narrows a path segment to the closed listing-category union. */
export function isListingCategory(value: string): value is ListingCategory {
  return LISTING_CATEGORY_SET.has(value);
}

export const DETAIL_SEGMENT_PATTERN = /^(\d{6,})-/;
const SAFE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NAIRA_PATTERN = /₦\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*([KMB])?/i;
const BADGE_LABELS = new Set([
  "premium",
  "premium plus",
  "verified photos",
  "verified agent",
  "verified developer",
  "verified company",
  "featured",
  "new",
]);

const GENERIC_AGENT_TEXT =
  /^(?:call(?: agent)?|whatsapp|chat on whatsapp|save|share|report|view profile|view all properties(?: from this agent)?|contact agent|verified agent|verified developer|verified company)$/i;
const VERIFIED_BADGE_TEST = /\bverified\s+(?:agent|developer|company)\b/i;
const VERIFIED_BADGE_STRIP = /\bverified\s+(?:agent|developer|company)\b/gi;

function readCardFooterAgency($: CheerioAPI, $card: Cheerio<Element>): string | undefined {
  const footer = $card
    .find("div")
    .toArray()
    .map((element) => $(element))
    .find((candidate) => {
      const className = candidate.attr("class") ?? "";
      return (
        className.includes("border-t") &&
        className.includes("border-divider") &&
        className.includes("pt-3")
      );
    });

  if (!footer) {
    return undefined;
  }

  const clone = footer.clone();
  clone.find("svg").remove();

  const paragraph = clone
    .find("p")
    .toArray()
    .map((node) => cleanText($(node).text()))
    .find((text) => text.length > 0 && !VERIFIED_BADGE_TEST.test(text));

  const raw = paragraph ?? clone.text();
  const name = cleanText(raw.replace(VERIFIED_BADGE_STRIP, " ")).trim();

  if (!name || GENERIC_AGENT_TEXT.test(name) || name.length > 80) {
    return undefined;
  }
  return name;
}

export interface QueryScope {
  find(selector: string): Cheerio<Element>;
}

export interface CardLink {
  id: string;
  slug: string;
  href: string;
  category: ListingCategory;
}

export const CONTACT_HIDDEN = "[contact hidden]";

/**
 * Contact-detail scrubber shared by every parser through `cleanText`.
 * Removes Nigerian mobile numbers (`0[789]…` / `+234[789]…`), `tel:` and
 * WhatsApp/Telegram URIs, emails, and external links. Patterns use lookarounds
 * so prices (`₦1,200,000`), dates (`2026-12-04`), ref codes and ids survive.
 */
const CONTACT_PATTERNS: readonly RegExp[] = [
  /\btel:[^\s"'<>]+/gi,
  /* Full URLs first so `https://wa.me/…` is replaced as one token. */
  /(?:https?:\/\/|www\.)\S+/gi,
  /\b(?:wa\.me|api\.whatsapp\.com|t\.me|telegram\.me)\/\S*/gi,
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  /(?<![\w])(?:\+?234|0)[\s.\-]?[789]\d{2}[\s.\-]?\d{3}[\s.\-]?\d{4}(?!\d)/g,
];
const CONTACT_REPEAT_PATTERN = /(?:\[contact hidden\][\s,;:/.-]*){2,}/gi;

export function scrubContactDetails(value: string): string {
  let cleaned = value;
  for (const pattern of CONTACT_PATTERNS) {
    cleaned = cleaned.replace(pattern, CONTACT_HIDDEN);
  }
  return cleaned
    .replace(CONTACT_REPEAT_PATTERN, CONTACT_HIDDEN)
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanText(value: string): string {
  return scrubContactDetails(scrubBrandText(value));
}

export function loadSanitizedDocument(html: string): CheerioAPI {
  return load(sanitizeHtml(html), null, false);
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

export function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function jsonLdHasType(value: unknown, type: string): boolean {
  if (typeof value === "string") {
    return value === type;
  }
  if (Array.isArray(value)) {
    return value.some((entry) => jsonLdHasType(entry, type));
  }
  return false;
}

export function collectJsonLd($: CheerioAPI): Record<string, unknown>[] {
  const records: Record<string, unknown>[] = [];

  const pushValue = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(pushValue);
      return;
    }
    const record = asRecord(value);
    if (!record) {
      return;
    }
    const graph = record["@graph"];
    if (Array.isArray(graph)) {
      graph.forEach(pushValue);
      return;
    }
    records.push(record);
  };

  $('script[type="application/ld+json"]').each((_, element) => {
    const raw = $(element).html();
    if (!raw) {
      return;
    }
    try {
      pushValue(JSON.parse(raw) as unknown);
    } catch {
      return;
    }
  });

  return records;
}

export function findJsonLd(
  $: CheerioAPI,
  type: string,
): Record<string, unknown> | null {
  const records = collectJsonLd($);
  return records.find((record) => jsonLdHasType(record["@type"], type)) ?? null;
}

export function parseCardLink(rawHref: string): CardLink | null {
  const rewritten = rewriteUpstreamUrl(rawHref.trim());
  if (!rewritten.startsWith("/")) {
    return null;
  }

  const path = rewritten.split(/[?#]/)[0];
  const segments = path
    .split("/")
    .filter(Boolean)
    .filter((segment) => segment.toLowerCase() !== "showtype");

  if (segments[0] === "property") {
    segments.shift();
  }
  if (segments.length < 2) {
    return null;
  }

  const category = segments[0];
  if (!isListingCategory(category)) {
    return null;
  }

  /* Short-let listings live under `/for-rent/short-let/...` upstream. The slug
     must stay intact for fetching, but the public category is `short-let`. */
  const resolvedCategory: ListingCategory =
    category === "for-rent" && segments[1] === "short-let" ? "short-let" : category;

  const last = segments[segments.length - 1];
  const idMatch = DETAIL_SEGMENT_PATTERN.exec(last);
  if (!idMatch) {
    return null;
  }

  const slug = segments.join("/");
  return {
    id: idMatch[1],
    slug,
    href: `/property/${slug}`,
    category: resolvedCategory,
  };
}

export function parseNairaPrice(text: string): { display: string; amount: number | null } | null {
  const match = NAIRA_PATTERN.exec(text);
  if (!match) {
    return null;
  }

  const numeric = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(numeric)) {
    return null;
  }

  const suffix = match[2]?.toUpperCase();
  const multiplier = suffix === "B" ? 1_000_000_000 : suffix === "M" ? 1_000_000 : suffix === "K" ? 1_000 : 1;

  return {
    display: cleanText(match[0]),
    amount: Math.round(numeric * multiplier),
  };
}

function countFromText(text: string, pattern: RegExp): number | null {
  const match = pattern.exec(text);
  if (!match) {
    return null;
  }
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

function locationParts(locationText: string): { state?: string; locality?: string } {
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

export function parseListingCard($: CheerioAPI, element: Element): PropertySummary | null {
  const $card = $(element);
  const links = $card
    .find("a[href]")
    .toArray()
    .map((anchor) => {
      const $anchor = $(anchor);
      const link = parseCardLink($anchor.attr("href") ?? "");
      return link ? { link, ariaLabel: $anchor.attr("aria-label") ?? "" } : null;
    })
    .filter((entry): entry is { link: CardLink; ariaLabel: string } => entry !== null);

  if (links.length === 0) {
    return null;
  }

  const { link, ariaLabel } = links[links.length - 1];
  const cardText = cleanText($card.text());

  const title = cleanText($card.find("h3").first().text()) || cleanText(ariaLabel);
  if (!title) {
    return null;
  }

  const priceNode = $card
    .find("span")
    .toArray()
    .map((node) => $(node))
    .find((node) => NAIRA_PATTERN.test(node.text()) && node.children().length === 0);
  const price = parseNairaPrice(priceNode?.text() ?? cardText);

  const categoryLabel = $card
    .find("p")
    .toArray()
    .map((node) => cleanText($(node).text()))
    .find((text) => /\bfor\s+(sale|rent)\b|short\s*let/i.test(text));

  const propertyType = categoryLabel
    ?.replace(/\s+(?:for\s+(?:sale|rent)|short\s*let).*$/i, "")
    .trim();

  const periodMatch = /\bper\s+(annum|month|week|day|night)\b/i.exec(categoryLabel ?? cardText);

  const locationText =
    cleanText($card.find("span.truncate").first().text()) ||
    cleanText(
      $card
        .find('use[href="#i-map-pin"]')
        .first()
        .parent()
        .next()
        .text(),
    );

  const { state, locality } = locationParts(locationText);

  const imageNode = $card.find("img").first();
  const rawImage =
    imageNode.attr("src") ?? imageNode.attr("data-src") ?? imageNode.attr("data-lazy-src");

  const photoCount =
    Number.parseInt($card.find("[data-photo-count]").first().attr("data-photo-count") ?? "", 10) ||
    countFromText(cardText, /(\d[\d,]*)\s+photos?\b/i) ||
    undefined;

  const badges = Array.from(
    new Set(
      $card
        .find("span")
        .toArray()
        .map((node) => cleanText($(node).text()))
        .filter((text) => BADGE_LABELS.has(text.toLowerCase())),
    ),
  );

  const agentLinks = $card
    .find('a[href^="/agents/"], a[href^="/developers/"]')
    .toArray()
    .map((anchor) => $(anchor))
    .filter((anchor) => cleanText(anchor.text()).length > 0);

  const agentLink = agentLinks.find((anchor) => !GENERIC_AGENT_TEXT.test(cleanText(anchor.text())));
  const agentHref = agentLink?.attr("href");
  const linkedAgentName = agentLink ? cleanText(agentLink.text()) : null;
  const agentSlug = agentHref?.startsWith("/agents/")
    ? agentHref.slice("/agents/".length).split(/[?#]/)[0]
    : agentHref?.startsWith("/developers/")
      ? agentHref.slice("/developers/".length).split(/[?#]/)[0]
      : undefined;

  // Many search cards print the agency name as unlinked footer text next to a
  // building icon. Prefer the real profile link when present, otherwise read the
  // bold paragraph / leaf text from that footer without leaking phone or badges.
  const footerName = readCardFooterAgency($, $card);
  const agentName = linkedAgentName ?? footerName;

  const addedDate = $card
    .find("span")
    .toArray()
    .map((node) => cleanText($(node).text()))
    .find((text) => /^added\b/i.test(text));

  const description = $card
    .find("p")
    .toArray()
    .map((node) => ({
      text: cleanText($(node).text()),
      className: $(node).attr("class") ?? "",
    }))
    .find(
      (entry) =>
        entry.className.includes("line-clamp-2") &&
        entry.text.length > 0 &&
        entry.text !== locationText &&
        entry.text !== categoryLabel,
    )?.text;

  return {
    id: link.id,
    slug: link.slug,
    href: link.href,
    title,
    category: link.category,
    propertyType: propertyType || undefined,
    locationText,
    state,
    locality,
    priceNgn: price?.amount ?? null,
    priceDisplay: price?.display ?? "",
    pricePeriod: periodMatch ? `per ${periodMatch[1].toLowerCase()}` : undefined,
    bedrooms: countFromText(cardText, /(\d+)\s+beds?\b/i),
    bathrooms: countFromText(cardText, /(\d+)\s+baths?\b/i),
    toilets: countFromText(cardText, /(\d+)\s+toilets?\b/i),
    parkingSpaces: countFromText(cardText, /(\d+)\s+parking\b/i),
    areaSqm: null,
    thumbnailUrl: resolveMediaUrl(rawImage),
    photoCount,
    badges,
    agentName,
    agentSlug,
    addedDate,
    shortDescription: description,
  };
}

interface ItemListEntry {
  position: number;
  summary: PropertySummary;
}

const FOREIGN_PRICE_SYMBOLS: Readonly<Record<string, string>> = {
  USD: "$",
  GBP: "£",
  EUR: "€",
  CAD: "CA$",
};

/** Formats a foreign offer without ever prefixing it with `₦`. */
function foreignPriceDisplay(amount: number, currency: string | null): string {
  const formatted = amount.toLocaleString("en-NG");
  const symbol = currency ? FOREIGN_PRICE_SYMBOLS[currency] : undefined;
  return symbol ? `${symbol}${formatted}` : `${currency ?? ""} ${formatted}`.trim();
}

function itemListEntries($: CheerioAPI): ItemListEntry[] {
  const list = findJsonLd($, "ItemList");
  if (!list) {
    return [];
  }

  const elements = Array.isArray(list.itemListElement) ? list.itemListElement : [];
  const entries: ItemListEntry[] = [];

  elements.forEach((value, index) => {
    const item = asRecord(value);
    if (!item) {
      return;
    }
    const link = parseCardLink(asString(item.url) ?? "");
    const title = asString(item.name);
    if (!link || !title) {
      return;
    }
    const offers = asRecord(item.offers);
    const amount = offers ? asNumber(offers.price) : null;
    const currency = offers ? asString(offers.priceCurrency)?.toUpperCase() ?? null : null;
    const offerIsNgn = currency === null || currency === "NGN";

    entries.push({
      position: asNumber(item.position) ?? index,
      summary: {
        id: link.id,
        slug: link.slug,
        href: link.href,
        title: cleanText(title),
        category: link.category,
        locationText: "",
        priceNgn: offerIsNgn ? amount : null,
        priceDisplay:
          amount === null
            ? ""
            : offerIsNgn
              ? `₦${amount.toLocaleString("en-NG")}`
              : foreignPriceDisplay(amount, currency),
        thumbnailUrl: resolveMediaUrl(asString(item.image)),
        badges: [],
      },
    });
  });

  return entries;
}

/**
 * Parses every listing card under a scope, deduplicating desktop/mobile copies by
 * listing id and topping up missing items from the `ItemList` JSON-LD.
 */
export function parseListingCards(
  $: CheerioAPI,
  scope: QueryScope,
  limit?: number,
): PropertySummary[] {
  const seen = new Set<string>();
  const items: PropertySummary[] = [];

  scope.find("article").each((_, element) => {
    const card = parseListingCard($, element);
    if (!card || seen.has(card.id)) {
      return;
    }
    seen.add(card.id);
    items.push(card);
  });

  for (const entry of itemListEntries($)) {
    if (seen.has(entry.summary.id)) {
      continue;
    }
    seen.add(entry.summary.id);
    items.push(entry.summary);
  }

  const bounded = typeof limit === "number" ? items.slice(0, Math.max(limit, 0)) : items;
  return bounded;
}

export function parseBreadcrumbs($: CheerioAPI): Breadcrumb[] {
  const breadcrumbList = findJsonLd($, "BreadcrumbList");
  if (!breadcrumbList) {
    return [];
  }

  const entries = Array.isArray(breadcrumbList.itemListElement)
    ? breadcrumbList.itemListElement
    : [];

  return entries
    .map((value) => {
      const item = asRecord(value);
      if (!item) {
        return null;
      }
      const label = asString(item.name);
      const rawHref = asString(item.item);
      if (!label || !rawHref) {
        return null;
      }
      const href = rewriteUpstreamUrl(rawHref);
      if (!href.startsWith("/")) {
        return null;
      }
      return { label: cleanText(label), href };
    })
    .filter((entry): entry is Breadcrumb => entry !== null);
}

export function parseFaqs($: CheerioAPI): Array<{ question: string; answer: string }> {
  const faqPage = findJsonLd($, "FAQPage");
  if (!faqPage || !Array.isArray(faqPage.mainEntity)) {
    return [];
  }

  return faqPage.mainEntity
    .map((value) => {
      const question = asRecord(value);
      if (!question) {
        return null;
      }
      const name = asString(question.name);
      const answer = asRecord(question.acceptedAnswer);
      const text = answer ? asString(answer.text) : null;
      if (!name || !text) {
        return null;
      }
      return { question: cleanText(name), answer: cleanText(text) };
    })
    .filter((entry): entry is { question: string; answer: string } => entry !== null);
}

export function isSafeSlug(value: string): boolean {
  return SAFE_SLUG_PATTERN.test(value);
}
