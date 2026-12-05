import { siteConfig } from "@/config/site";

export const MEDIA_HOST_ALLOWLIST: readonly string[] = [
  "images.nigeriapropertycentre.com",
  "assets.nigeriapropertycentre.com",
];

export const MEDIA_PROXY_HOST = "images.nigeriapropertycentre.com";
export const MEDIA_PROXY_PREFIX = "/media";
const MEDIA_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;
const MEDIA_EXTENSION_PATTERN = /\.(?:webp|jpe?g|png|gif)$/i;

export function isAllowedMediaUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      return false;
    }
    return MEDIA_HOST_ALLOWLIST.includes(parsed.hostname);
  } catch {
    return false;
  }
}

export function resolveMediaUrl(candidate: string | null | undefined): string | null {
  if (!candidate) {
    return null;
  }
  return isAllowedMediaUrl(candidate) ? candidate : null;
}

/**
 * Validates an already-proxied same-origin media path (`/media/...`) and returns
 * it unchanged. Catalog JSON stores these paths so no upstream host ever leaks.
 */
export function isMediaProxyPath(candidate: string): boolean {
  if (!candidate.startsWith(`${MEDIA_PROXY_PREFIX}/`) || candidate.includes("..")) {
    return false;
  }
  if (/[?#\\\s]/.test(candidate)) {
    return false;
  }

  const segments = candidate.slice(MEDIA_PROXY_PREFIX.length + 1).split("/");
  if (segments.length === 0 || segments.some((segment) => segment === "")) {
    return false;
  }
  if (!segments.every((segment) => MEDIA_SEGMENT_PATTERN.test(segment))) {
    return false;
  }

  return MEDIA_EXTENSION_PATTERN.test(segments[segments.length - 1]);
}

/**
 * Validates an upstream image URL and converts it to the same-origin proxy path.
 * Listing photos only (`images.` host); editorial `assets.` images are not proxied.
 * Already-proxied `/media/...` paths pass through unchanged so catalog records and
 * live records resolve through one helper.
 */
export function mediaProxyPath(candidate: string | null | undefined): string | null {
  if (!candidate) {
    return null;
  }
  if (candidate.startsWith(`${MEDIA_PROXY_PREFIX}/`)) {
    return isMediaProxyPath(candidate) ? candidate : null;
  }
  if (candidate.includes("..")) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== MEDIA_PROXY_HOST ||
    parsed.username ||
    parsed.password
  ) {
    return null;
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return null;
  }
  if (
    !segments.every(
      (segment) =>
        MEDIA_SEGMENT_PATTERN.test(segment) && !segment.includes(".."),
    )
  ) {
    return null;
  }

  const last = segments[segments.length - 1];
  if (!MEDIA_EXTENSION_PATTERN.test(last)) {
    return null;
  }

  return `${MEDIA_PROXY_PREFIX}/${segments.join("/")}`;
}

/** Absolute same-origin proxy URL for `og:image` and JSON-LD `image` values. */
export function mediaProxyUrl(candidate: string | null | undefined): string | null {
  const path = mediaProxyPath(candidate);
  if (!path) {
    return null;
  }
  return `${siteConfig.url.replace(/\/+$/, "")}${path}`;
}
