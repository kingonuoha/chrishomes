import { load, type CheerioAPI } from "cheerio";

const UPSTREAM_ORIGIN = "https://nigeriapropertycentre.com";
const LISTING_CATEGORIES = new Set(["for-sale", "for-rent", "short-let"]);
const DETAIL_SEGMENT = /^\d+(?:-|$)/;
const SHOWTYPE_SEGMENT = "showtype";
const TRACKING_PARAM = /^(utm_|gclid$|fbclid$|_ga$|_gl$)/i;
const ABSOLUTE_URL = /^https?:\/\//i;
const UNSAFE_LINK = /^(javascript|data):/i;

const BANNED_HOST_FRAGMENTS = [
  "doubleclick.net",
  "googlesyndication.com",
  "googletagmanager.com",
  "analytics.google.com",
  "clarity.ms",
  "c.bing.com",
  "onesignal.com",
  "sentry-cdn.com",
  "st.nigeriapropertycentre.com",
  "www.google.com/pagead",
  "www.google.com/rmkt",
  "www.google.com/ccm",
  "www.google.com.ng/pagead",
  "www.google.com.ng/rmkt",
  "www.google.com.ng/ccm",
  "wa.me",
  "api.whatsapp.com",
  "facebook.com/sharer",
  "twitter.com/intent",
  "x.com/intent",
  "linkedin.com/share",
  "pinterest.com/pin",
  "telegram.me/share",
  "t.me/share",
];

const BANNED_SELECTORS = [
  'script:not([type="application/ld+json"])',
  "noscript",
  "iframe",
  "ins.adsbygoogle",
  "ins[data-ad-client]",
  ".adsbygoogle",
  ".ad-slot",
  ".banner-ad",
  '[id*="google_ads"]',
  "[data-ad-box]",
  "[data-ad-placeholder]",
  "[data-ad-client]",
  "[data-ad-slot]",
  "[data-ad-format]",
  "[data-deferred-teleport]",
  "amp-ad",
  '[class*="advert"]',
  'meta[name="google-site-verification"]',
  'meta[name="msvalidate.01"]',
  'meta[name="facebook-domain-verification"]',
  'meta[name="yandex-verification"]',
  'img[width="1"][height="1"]',
];

function hasBannedTarget(value: string): boolean {
  const normalized = value.toLowerCase();
  return BANNED_HOST_FRAGMENTS.some((fragment) => normalized.includes(fragment));
}

function removeBannedNodes($: CheerioAPI): void {
  for (const selector of BANNED_SELECTORS) {
    $(selector).remove();
  }

  $("[src], [href]").each((_, element) => {
    const node = $(element);
    const target = node.attr("src") ?? node.attr("href");
    if (target && hasBannedTarget(target)) {
      node.remove();
    }
  });
}

function isTrackingParam(key: string): boolean {
  return TRACKING_PARAM.test(key.toLowerCase());
}

export function stripTrackingParams(url: string): string {
  const value = url.trim();
  if (!value.startsWith("/") && !ABSOLUTE_URL.test(value)) {
    return url;
  }

  try {
    const parsed = value.startsWith("/") ? new URL(value, UPSTREAM_ORIGIN) : new URL(value);
    for (const key of [...parsed.searchParams.keys()]) {
      if (isTrackingParam(key)) {
        parsed.searchParams.delete(key);
      }
    }

    if (value.startsWith("/")) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

function parseUrl(value: string): URL | null {
  try {
    if (value.startsWith("//")) {
      return new URL(`https:${value}`);
    }
    if (value.startsWith("/")) {
      return new URL(value, UPSTREAM_ORIGIN);
    }
    if (ABSOLUTE_URL.test(value)) {
      return new URL(value);
    }
    return null;
  } catch {
    return null;
  }
}

function isUpstreamHost(parsed: URL): boolean {
  const host = parsed.hostname.toLowerCase();
  return (
    host === "nigeriapropertycentre.com" ||
    host === "www.nigeriapropertycentre.com" ||
    host === "nigeriapropertycenter.com" ||
    host === "www.nigeriapropertycenter.com"
  );
}

function toChrisHomesPath(parsed: URL): string {
  const segments = parsed.pathname
    .split("/")
    .filter(Boolean)
    .filter((segment) => segment.toLowerCase() !== SHOWTYPE_SEGMENT);
  const suffix = `${parsed.search}${parsed.hash}`;
  if (segments.length === 0) {
    return `/${suffix}`;
  }

  const lastSegment = segments[segments.length - 1];
  if (LISTING_CATEGORIES.has(segments[0]) && DETAIL_SEGMENT.test(lastSegment)) {
    return `/property/${segments.join("/")}${suffix}`;
  }
  return `/${segments.join("/")}${suffix}`;
}

export function rewriteUpstreamUrl(url: string): string {
  const cleaned = stripTrackingParams(url);
  const parsed = parseUrl(cleaned);
  if (!parsed || !isUpstreamHost(parsed)) {
    return cleaned;
  }
  return toChrisHomesPath(parsed);
}

/**
 * Brand scrubber. Upstream uses both `-re` and `-er` spellings (`Nigeria
 * Property Centre` / `Nigerian Property Center`), sometimes with an `(NPC)` or
 * already-partially-scrubbed `(ChrisHomes)` suffix, and occasionally repeats
 * itself. Every variant collapses to a single `ChrisHomes`.
 */
const BRAND_NAME_PATTERN =
  /\b(?:Nigerian|Nigeria)\s+Property\s+Cent(?:er|re)\b(?:\s*\((?:NPC|ChrisHomes)\))?/gi;
const BRAND_DOMAIN_PATTERN =
  /(?:https?:\/\/)?(?:www\.)?nigeriapropertycent(?:er|re)\.com/gi;
const NPC_PATTERN = /\bNPC\b/gi;
const NPC_PAREN_PATTERN = /\(\s*NPC\s*\)/gi;
const BRAND_PAREN_ARTIFACT = /\bChrisHomes\s*\(\s*(?:NPC|ChrisHomes)\s*\)/gi;
const BRAND_REPEAT_ARTIFACT = /\bChrisHomes(?:\s+ChrisHomes\b)+/gi;

export function scrubBrandText(text: string): string {
  return text
    .replace(BRAND_NAME_PATTERN, "ChrisHomes")
    .replace(BRAND_DOMAIN_PATTERN, "ChrisHomes")
    .replace(NPC_PAREN_PATTERN, "ChrisHomes")
    .replace(NPC_PATTERN, "ChrisHomes")
    .replace(BRAND_PAREN_ARTIFACT, "ChrisHomes")
    .replace(BRAND_REPEAT_ARTIFACT, "ChrisHomes");
}

export function sanitizeText(value: string): string {
  const $ = load(value, null, false);
  return scrubBrandText($.root().text()).replace(/\s+/g, " ").trim();
}

function sanitizeLinks($: CheerioAPI): void {
  $("a[href], area[href], link[href]").each((_, element) => {
    const node = $(element);
    const href = node.attr("href");
    if (!href) {
      return;
    }
    if (UNSAFE_LINK.test(href) || hasBannedTarget(href)) {
      node.remove();
      return;
    }
    node.attr("href", rewriteUpstreamUrl(href));
  });
}

function sanitizeTextNodes($: CheerioAPI): void {
  $("*")
    .contents()
    .each((_, node) => {
      if (node.type !== "text" || $(node).parent().is("script, style")) {
        return;
      }
      const textNode = node as { data?: string };
      if (textNode.data === undefined) {
        return;
      }
      const cleaned = scrubBrandText(textNode.data);
      if (cleaned !== textNode.data) {
        textNode.data = cleaned;
      }
    });
}

function sanitizeJsonLdNodes($: CheerioAPI): void {
  $('script[type="application/ld+json"]').each((_, element) => {
    const node = $(element);
    const raw = node.html();
    if (!raw) {
      return;
    }
    try {
      node.text(JSON.stringify(sanitizeJsonLdValue(JSON.parse(raw) as unknown)));
    } catch {
      node.text(scrubBrandText(raw));
    }
  });
}

export function sanitizeHtml(html: string): string {
  const $ = load(html, null, false);
  removeBannedNodes($);
  sanitizeLinks($);
  sanitizeTextNodes($);
  sanitizeJsonLdNodes($);
  return $.html();
}

export function sanitizeJsonLdValue(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^(https?:\/\/|\/\/|\/)/.test(trimmed)) {
      return rewriteUpstreamUrl(stripTrackingParams(trimmed));
    }
    return scrubBrandText(value);
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeJsonLdValue);
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, sanitizeJsonLdValue(entry)]),
    );
  }
  return value;
}

export function extractJsonLd(html: string): unknown[] {
  const $ = load(sanitizeHtml(html), null, false);
  const results: unknown[] = [];

  $('script[type="application/ld+json"]').each((_, element) => {
    const raw = $(element).html();
    if (!raw) {
      return;
    }
    try {
      results.push(sanitizeJsonLdValue(JSON.parse(raw) as unknown));
    } catch {
      return;
    }
  });

  return results;
}
