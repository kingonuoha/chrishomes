import { NextResponse, type NextRequest } from "next/server";

export const config = {
  matcher: ["/property/:path*", "/agents/:path*", "/developers/:path*"],
};

type DirectoryPrefix = "/agents" | "/developers";

const DIRECTORY_PREFIXES: readonly DirectoryPrefix[] = ["/agents", "/developers"];
const ENCODED_SEPARATOR = /%(?:2e|2f|5c)/i;
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/;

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

  return NextResponse.next();
}

async function handleProperty(request: NextRequest): Promise<NextResponse> {
  const slug = request.nextUrl.pathname.replace(/^\/property\//, "");
  if (!slug || slug.includes("..")) return notFoundRewrite(request);

  return probe(request, `/api/listings/${slug}`);
}

async function handleDirectoryProfile(
  request: NextRequest,
  prefix: DirectoryPrefix,
): Promise<NextResponse> {
  const slug = directorySlug(request.nextUrl.pathname, prefix);
  if (!slug) return notFoundRewrite(request);

  return probe(request, `/api${prefix}/${slug}`);
}

/** Returns 404 for dead profiles; every other outcome is left to the page. */
async function probe(request: NextRequest, path: string): Promise<NextResponse> {
  try {
    const response = await fetch(new URL(path, request.nextUrl.origin), {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (response.status === 404) return notFoundRewrite(request);
  } catch {
    // Upstream failure: let the page render its own retry/404 state (200 is correct here).
  }
  return NextResponse.next();
}

/**
 * Accepts exactly one bare profile segment after `/agents` or `/developers`.
 * Returns `null` for empty segments, extra slashes, traversal, encoded
 * separators, control characters, or malformed percent escapes.
 */
function directorySlug(pathname: string, prefix: DirectoryPrefix): string | null {
  const rest = pathname.slice(prefix.length);
  if (!rest.startsWith("/")) return null;

  const raw = rest.slice(1);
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

  return raw;
}

function notFoundRewrite(request: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL("/not-found-page", request.nextUrl.origin), { status: 404 });
}
