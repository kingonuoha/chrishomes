import type { ApiErrorCode, ApiFailure, ApiResult, UpstreamMeta } from "@/types/property";

export const UPSTREAM_ORIGIN = "https://nigeriapropertycentre.com";
export const UPSTREAM_TIMEOUT_MS = 6000;

/** Data-source switch (`D-002` revised). Unknown values safely resolve to `auto`. */
export type DataMode = "auto" | "live" | "catalog";

const DATA_MODES: ReadonlySet<string> = new Set(["auto", "live", "catalog"]);

/**
 * Reads `CHRIS_DATA_MODE` at call time so deployments can flip source selection
 * without a rebuild. Defaults to `auto` (live first, catalog fallback).
 */
export function getDataMode(): DataMode {
  const raw = process.env.CHRIS_DATA_MODE?.trim().toLowerCase() ?? "";
  return DATA_MODES.has(raw) ? (raw as DataMode) : "auto";
}

/**
 * Cloud/Vercel deployments are rejected by the upstream edge (403/503), so a
 * short cooldown after the first failure keeps parallel loaders from each paying
 * the full 6s timeout. Only `auto` mode records and honours the cooldown.
 */
export const UPSTREAM_COOLDOWN_MS = 60_000;

let upstreamCooldownUntil = 0;

/** Records an upstream failure. A no-op outside `auto` mode. */
export function markUpstreamFailure(): void {
  if (getDataMode() !== "auto") {
    return;
  }
  upstreamCooldownUntil = Date.now() + UPSTREAM_COOLDOWN_MS;
}

export function isUpstreamCoolingDown(): boolean {
  return getDataMode() === "auto" && Date.now() < upstreamCooldownUntil;
}

/** Clears the cooldown (capture scripts and unit tests). */
export function resetUpstreamCooldown(): void {
  upstreamCooldownUntil = 0;
}

/**
 * Only transient upstream failures may be answered from the local catalog.
 * A live `404` and a malformed query must surface exactly as returned.
 */
export function shouldFallBackToCatalog(code: ApiErrorCode): boolean {
  return code !== "NOT_FOUND" && code !== "INVALID_QUERY";
}

export const REVALIDATE_SECONDS = {
  homepage: 300,
  listings: 300,
  detail: 600,
  agents: 600,
  developers: 600,
  marketTrends: 3600,
  areaGuides: 3600,
} as const;

const UPSTREAM_HEADERS = {
  Accept: "text/html,application/xhtml+xml",
  "User-Agent": "Mozilla/5.0 (compatible; ChrisHomes/1.0)",
} as const;

const MAX_REDIRECTS = 3;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/;
const UNSAFE_SEGMENTS = ["://", "//", "..", "\\"];

type NextFetchInit = RequestInit & {
  next: { revalidate: number; tags?: string[] };
};

export interface FetchUpstreamOptions {
  revalidate: number;
  tags?: readonly string[];
}

function hasUnsafeSegments(value: string): boolean {
  return UNSAFE_SEGMENTS.some((segment) => value.includes(segment)) || CONTROL_CHARACTERS.test(value);
}

function decodedPath(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    throw new Error("Unsafe upstream path.");
  }
}

function hasUnsafeUrl(url: URL): boolean {
  const relative = `${url.pathname}${url.search}${url.hash}`;
  return hasUnsafeSegments(relative) || hasUnsafeSegments(decodedPath(relative));
}

function assertAllowlistedUrl(url: URL): void {
  if (
    url.protocol !== "https:" ||
    url.origin !== UPSTREAM_ORIGIN ||
    url.username ||
    url.password ||
    hasUnsafeUrl(url)
  ) {
    throw new Error("Unsafe upstream path.");
  }
}

export function resolveUpstreamPath(path: string): string {
  if (!path.startsWith("/") || hasUnsafeSegments(path)) {
    throw new Error("Unsafe upstream path.");
  }

  const url = new URL(path, UPSTREAM_ORIGIN);
  assertAllowlistedUrl(url);
  return url.toString();
}

function resolveRedirectUrl(location: string): string | null {
  try {
    const url = new URL(location, UPSTREAM_ORIGIN);
    assertAllowlistedUrl(url);
    return url.toString();
  } catch {
    return null;
  }
}

function relativeUpstreamPath(resolvedUrl: string): string {
  const url = new URL(resolvedUrl);
  return `${url.pathname}${url.search}${url.hash}`;
}

function failure(code: ApiErrorCode, message: string, retryable: boolean): ApiFailure {
  return { ok: false, error: { code, message, retryable } };
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

export async function fetchUpstream(
  path: string,
  options: FetchUpstreamOptions,
): Promise<ApiResult<string>> {
  let currentUrl: string;
  try {
    currentUrl = resolveUpstreamPath(path);
  } catch {
    return failure("INVALID_QUERY", "Invalid upstream path.", false);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, UPSTREAM_TIMEOUT_MS);

  const init: NextFetchInit = {
    method: "GET",
    headers: UPSTREAM_HEADERS,
    signal: controller.signal,
    redirect: "manual",
    next: {
      revalidate: options.revalidate,
      ...(options.tags ? { tags: [...options.tags] } : {}),
    },
  };

  try {
    for (let hop = 0; ; hop += 1) {
      const response = await fetch(currentUrl, init);

      if (REDIRECT_STATUSES.has(response.status)) {
        if (hop >= MAX_REDIRECTS) {
          markUpstreamFailure();
          return failure("UPSTREAM_UNAVAILABLE", "Upstream redirect limit exceeded.", false);
        }

        const location = response.headers.get("location");
        if (!location) {
          markUpstreamFailure();
          return failure("UPSTREAM_UNAVAILABLE", "Upstream redirect is missing a target.", false);
        }

        const nextUrl = resolveRedirectUrl(location);
        if (!nextUrl) {
          markUpstreamFailure();
          return failure(
            "UPSTREAM_UNAVAILABLE",
            "Upstream redirect left the allowlisted origin.",
            false,
          );
        }

        currentUrl = nextUrl;
        continue;
      }

      if (response.status === 404) {
        return failure("NOT_FOUND", "Requested content was not found.", false);
      }
      if (!response.ok) {
        markUpstreamFailure();
        return failure("UPSTREAM_UNAVAILABLE", "Upstream data is currently unavailable.", true);
      }

      const html = await response.text();
      const meta: UpstreamMeta = {
        source: "live",
        fetchedAt: new Date().toISOString(),
        revalidateSeconds: options.revalidate,
        upstreamPath: relativeUpstreamPath(currentUrl),
      };
      return { ok: true, data: html, meta };
    }
  } catch (error) {
    markUpstreamFailure();
    if (timedOut || isAbortError(error)) {
      return failure("UPSTREAM_TIMEOUT", "Upstream request timed out.", true);
    }
    return failure("UPSTREAM_UNAVAILABLE", "Upstream data is currently unavailable.", true);
  } finally {
    clearTimeout(timeout);
  }
}
