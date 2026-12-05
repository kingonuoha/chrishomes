import { NextResponse, type NextRequest } from "next/server";

export const config = {
  matcher: [
    "/property/:path*",
    "/agents/:path*",
    "/developers/:path*",
    "/market-trends/:path*",
    "/area-guides/:path*",
    "/market-reports/:path*",
  ],
};

type DirectoryPrefix = "/agents" | "/developers";
type ProbeOutcome = "ok" | "missing" | "invalid" | "error";

const DIRECTORY_PREFIXES: readonly DirectoryPrefix[] = ["/agents", "/developers"];
const ENCODED_SEPARATOR = /%(?:2e|2f|5c)/i;
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/;

const MARKET_TREND_METRICS: ReadonlySet<string> = new Set([
  "average-prices",
  "demand-trends",
  "diaspora-demand",
  "affordability-gap",
  "time-to-let-and-sell",
]);

const MAX_AREA_GUIDE_SEGMENTS = 3;

interface CleanSegment {
  /** Raw path segment, safe to append to an API path. */
  raw: string;
  /** Percent-decoded segment used for allowlists and slug comparisons. */
  decoded: string;
}

interface MarketReportsPayload {
  ok: true;
  data: Array<{ slug: string }>;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  /* Property detail keeps the existing probe behaviour. */
  if (pathname.startsWith("/property")) {
    return handleProperty(request);
  }

  for (const prefix of DIRECTORY_PREFIXES) {
    if (pathname === prefix || pathname === `${prefix}/`) {
      /* Directory index pages (/agents, /developers) never hit the profile lookup. */
      return NextResponse.next();
    }
    if (pathname.startsWith(`${prefix}/`)) {
      return handleDirectoryProfile(request, prefix);
    }
  }

  /* Market-trends index bypasses the metric allowlist. */
  if (pathname === "/market-trends" || pathname === "/market-trends/") {
    return NextResponse.next();
  }
  if (pathname.startsWith("/market-trends/")) {
    return handleMarketTrend(request);
  }

  /* Area-guides index bypasses the detail probe. */
  if (pathname === "/area-guides" || pathname === "/area-guides/") {
    return NextResponse.next();
  }
  if (pathname.startsWith("/area-guides/")) {
    return handleAreaGuide(request);
  }

  /* Market-reports index bypasses the slug probe. */
  if (pathname === "/market-reports" || pathname === "/market-reports/") {
    return NextResponse.next();
  }
  if (pathname.startsWith("/market-reports/")) {
    return handleMarketReport(request);
  }

  return NextResponse.next();
}

async function handleProperty(request: NextRequest): Promise<NextResponse> {
  const slug = request.nextUrl.pathname.replace(/^\/property\//, "");
  if (!slug || slug.includes("..")) return notFoundRewrite(request);

  const outcome = await probeOutcome(request, `/api/listings/${slug}`);
  return outcome === "missing" || outcome === "invalid"
    ? notFoundRewrite(request)
    : NextResponse.next();
}

async function handleDirectoryProfile(
  request: NextRequest,
  prefix: DirectoryPrefix,
): Promise<NextResponse> {
  const segment = singleSegment(request.nextUrl.pathname, prefix);
  if (!segment) return notFoundRewrite(request);

  const primary = await probeOutcome(request, `/api${prefix}/${segment.raw}`);

  /* A live primary profile wins; transient/parse failures keep the page. */
  if (primary === "ok" || primary === "error") return NextResponse.next();

  const alternate: DirectoryPrefix = prefix === "/agents" ? "/developers" : "/agents";
  const alternateOutcome = await probeOutcome(request, `/api${alternate}/${segment.raw}`);

  /*
   * Upstream redirects some agent profiles to developer profiles (and the
   * reverse). Send the browser to the surviving role instead of a dead 404.
   */
  if (alternateOutcome === "ok") {
    const target = new URL(`${alternate}/${segment.raw}`, request.nextUrl.origin);
    target.search = request.nextUrl.search;
    return NextResponse.redirect(target, 308);
  }

  return alternateOutcome === "missing" || alternateOutcome === "invalid"
    ? notFoundRewrite(request)
    : NextResponse.next();
}

/**
 * Static metric allowlist. No upstream request is needed: exactly one clean
 * segment must match a known market-trend metric.
 */
function handleMarketTrend(request: NextRequest): NextResponse {
  const segment = singleSegment(request.nextUrl.pathname, "/market-trends");
  if (!segment || !MARKET_TREND_METRICS.has(segment.decoded)) {
    return notFoundRewrite(request);
  }

  return NextResponse.next();
}

/**
 * Area-guide paths are 1–3 clean slug segments. The API probe is authoritative:
 * a 404 (or a deterministic INVALID_QUERY response) becomes the 404 rewrite;
 * upstream failures fall through so the page can render its retry state.
 */
async function handleAreaGuide(request: NextRequest): Promise<NextResponse> {
  const segments = pathSegments(
    request.nextUrl.pathname,
    "/area-guides",
    MAX_AREA_GUIDE_SEGMENTS,
  );
  if (!segments) return notFoundRewrite(request);

  const apiPath = `/api/area-guides/${segments
    .map((segment) => encodeURIComponent(segment.decoded))
    .join("/")}`;

  const outcome = await probeOutcome(request, apiPath);
  return outcome === "missing" || outcome === "invalid"
    ? notFoundRewrite(request)
    : NextResponse.next();
}

/**
 * Report detail paths are exactly one clean slug. The reports API is a static
 * list, so a slug that is absent from `data[]` is a hard 404.
 */
async function handleMarketReport(request: NextRequest): Promise<NextResponse> {
  const segment = singleSegment(request.nextUrl.pathname, "/market-reports");
  if (!segment) return notFoundRewrite(request);

  return probeMarketReport(request, segment.decoded);
}

/**
 * Resolves an API probe into four outcomes: live, missing, deterministic
 * INVALID_QUERY, or transient/unknown. Callers decide which outcomes become
 * the 404 rewrite.
 */
async function probeOutcome(request: NextRequest, path: string): Promise<ProbeOutcome> {
  try {
    const response = await fetch(new URL(path, request.nextUrl.origin), {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    if (response.status === 404) return "missing";

    if (response.status === 400) {
      const payload: unknown = await response.json().catch(() => null);
      if (isInvalidQueryFailure(payload)) return "invalid";
    }

    return response.ok ? "ok" : "error";
  } catch {
    // Timeout/network failure: let the page render its own retry state.
    return "error";
  }
}

async function probeMarketReport(request: NextRequest, slug: string): Promise<NextResponse> {
  try {
    const response = await fetch(new URL("/api/market-reports", request.nextUrl.origin), {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    /* Any non-OK status is an upstream issue, not proof the slug is dead. */
    if (!response.ok) return NextResponse.next();

    const payload: unknown = await response.json();
    if (!isMarketReportsPayload(payload)) return NextResponse.next();
    if (!payload.data.some((report) => report.slug === slug)) {
      return notFoundRewrite(request);
    }
  } catch {
    // Parse/network failure: leave the request to the page.
  }
  return NextResponse.next();
}

/**
 * Accepts exactly one bare segment after `prefix`. Returns `null` for empty
 * segments, extra slashes, traversal, encoded separators, control characters,
 * or malformed percent escapes.
 */
function singleSegment(pathname: string, prefix: string): CleanSegment | null {
  const segments = pathSegments(pathname, prefix, 1);
  return segments ? (segments[0] ?? null) : null;
}

/**
 * Splits `pathname` after `prefix` into 1..maxSegments clean segments.
 * Rejects empty/extra segments, trailing slashes, traversal, encoded
 * separators, control characters, and malformed percent escapes.
 */
function pathSegments(
  pathname: string,
  prefix: string,
  maxSegments: number,
): CleanSegment[] | null {
  const rest = pathname.slice(prefix.length);
  if (!rest.startsWith("/")) return null;

  const raw = rest.slice(1);
  if (!raw || raw.endsWith("/") || raw.includes("\\")) return null;

  const parts = raw.split("/");
  if (parts.length === 0 || parts.length > maxSegments) return null;

  const segments: CleanSegment[] = [];
  for (const part of parts) {
    const segment = cleanSegment(part);
    if (!segment) return null;
    segments.push(segment);
  }

  return segments;
}

function cleanSegment(raw: string): CleanSegment | null {
  if (!raw || raw.includes("/") || raw.includes("\\") || raw.includes("..")) return null;
  if (CONTROL_CHARACTERS.test(raw) || ENCODED_SEPARATOR.test(raw)) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }

  if (!decoded || decoded === "." || decoded === "..") return null;
  if (decoded.includes("/") || decoded.includes("\\") || decoded.includes("..")) return null;
  if (CONTROL_CHARACTERS.test(decoded) || ENCODED_SEPARATOR.test(decoded)) return null;
  /* Lone surrogates would make encodeURIComponent throw when building the probe path. */
  if (/[\uD800-\uDFFF]/.test(decoded)) return null;

  return { raw, decoded };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isInvalidQueryFailure(value: unknown): boolean {
  return (
    isRecord(value) &&
    value.ok === false &&
    isRecord(value.error) &&
    value.error.code === "INVALID_QUERY"
  );
}

function isMarketReportsPayload(value: unknown): value is MarketReportsPayload {
  if (!isRecord(value) || value.ok !== true) {
    return false;
  }

  const data = value.data;
  if (!Array.isArray(data)) {
    return false;
  }

  const entries: unknown[] = data;
  return entries.every((entry) => isRecord(entry) && typeof entry.slug === "string");
}

function notFoundRewrite(request: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL("/not-found-page", request.nextUrl.origin), { status: 404 });
}
