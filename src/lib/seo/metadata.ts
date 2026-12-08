import type { Metadata } from "next";
import { siteConfig } from "@/config/site";

/**
 * ChrisHomes metadata factory.
 *
 * Every canonical, OpenGraph and Twitter URL is derived from `siteConfig.url`.
 * Absolute or protocol-relative input can never move a canonical off-domain:
 * external origins are rejected and replaced with `/` (zero upstream leakage).
 */

/** Canonical site origin, e.g. `https://chrishomes.org`. */
export const SITE_ORIGIN = new URL(siteConfig.url).origin;

/** Default OpenGraph / Twitter social preview route generated at the root segment. */
export const DEFAULT_OG_IMAGE_PATH = "/opengraph-image";

const PROTOCOL_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Normalizes a route into a clean site-relative path.
 *
 * - ensures a single leading `/`
 * - collapses duplicate slashes
 * - strips query strings and fragments (canonicals stay clean)
 * - rejects protocol-relative (`//host/...`) and external absolute URLs → `/`
 * - accepts an absolute URL on the ChrisHomes origin and keeps its pathname
 */
export function normalizePath(path: string): string {
  const raw = typeof path === "string" ? path.trim() : "";
  if (!raw) {
    return "/";
  }

  if (raw.startsWith("//")) {
    return "/";
  }

  let value = raw;

  if (PROTOCOL_PATTERN.test(value)) {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      return "/";
    }
    if (parsed.origin !== SITE_ORIGIN || parsed.username || parsed.password) {
      return "/";
    }
    value = parsed.pathname;
  }

  const pathOnly = value.split(/[?#]/)[0] ?? "/";
  const withLeadingSlash = pathOnly.startsWith("/") ? pathOnly : `/${pathOnly}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, "/");

  if (collapsed === "/") {
    return "/";
  }

  return collapsed.replace(/\/+$/, "") || "/";
}

/** Absolute URL on the ChrisHomes origin. Never returns a foreign host. */
export function absoluteUrl(path: string = "/"): string {
  const normalized = normalizePath(path);
  return normalized === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${normalized}`;
}

/** Absolute canonical URL for a route. */
export function canonicalFor(path: string): string {
  return absoluteUrl(path);
}

/**
 * Resolves an image to a ChrisHomes-origin absolute URL.
 * Site-relative paths and site-origin absolute URLs pass; everything else
 * (including upstream media hosts) is dropped so public metadata/JSON-LD can
 * never leak a third-party domain.
 */
export function siteAssetUrl(candidate: string | null | undefined): string | null {
  if (!candidate) {
    return null;
  }

  const value = candidate.trim();
  if (!value || value.startsWith("//")) {
    return null;
  }

  if (value.startsWith("/")) {
    return absoluteUrl(value);
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      return null;
    }
    return parsed.origin === SITE_ORIGIN ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export interface BuildMetadataInput {
  title: string;
  description: string;
  path?: string;
  noindex?: boolean;
  /** Crawl-follow signal for `noindex` pages. Defaults to `true`. */
  follow?: boolean;
  ogImage?: string | null;
}

/**
 * Builds complete ChrisHomes page metadata.
 *
 * `title` is intentionally raw — the root layout supplies the
 * `%s | ChrisHomes` template. Never emits `verification`, analytics keys,
 * `keywords`, or `other` tracking metadata (D-010).
 */
export function buildMetadata({
  title,
  description,
  path = "/",
  noindex = false,
  follow = true,
  ogImage,
}: BuildMetadataInput): Metadata {
  const canonical = canonicalFor(path);
  const customImage = siteAssetUrl(ogImage);
  const ogImages = customImage
    ? [{ url: customImage, alt: title }]
    : [{ url: absoluteUrl(DEFAULT_OG_IMAGE_PATH), width: 1200, height: 630, alt: title }];
  const twitterImages = customImage ? [customImage] : [absoluteUrl(DEFAULT_OG_IMAGE_PATH)];
  const sendIndex = noindex ? { index: false, follow } : { index: true, follow: true };

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      locale: "en_NG",
      title,
      description,
      url: canonical,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: twitterImages,
    },
    robots: {
      ...sendIndex,
      googleBot: { ...sendIndex },
    },
  };
}
