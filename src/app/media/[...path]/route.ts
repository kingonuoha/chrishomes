import { MEDIA_PROXY_HOST } from "@/lib/npc/media";

const UPSTREAM_ORIGIN = `https://${MEDIA_PROXY_HOST}`;
const TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 3;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;
const EXTENSION_PATTERN = /\.(?:webp|jpe?g|png|gif)$/i;
const ALLOWED_CONTENT_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
]);
const CACHE_CONTROL = "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800";

interface MediaContext {
  params: Promise<{ path: string[] }>;
}

function notFound(): Response {
  return new Response(null, { status: 404 });
}

function validSegments(segments: readonly string[]): boolean {
  if (segments.length === 0) {
    return false;
  }
  if (
    !segments.every(
      (segment) => SEGMENT_PATTERN.test(segment) && !segment.includes(".."),
    )
  ) {
    return false;
  }
  return EXTENSION_PATTERN.test(segments[segments.length - 1]);
}

function resolveUrl(path: readonly string[]): URL | null {
  if (!validSegments(path)) {
    return null;
  }
  try {
    const url = new URL(`${UPSTREAM_ORIGIN}/${path.join("/")}`);
    if (url.hostname !== MEDIA_PROXY_HOST) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function resolveRedirect(location: string, current: URL): URL | null {
  try {
    const url = new URL(location, current);
    if (url.protocol !== "https:" || url.hostname !== MEDIA_PROXY_HOST) {
      return null;
    }
    if (!validSegments(url.pathname.split("/").filter(Boolean))) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function contentType(headers: Headers): string | null {
  const raw = headers.get("content-type");
  if (!raw) {
    return null;
  }
  const base = raw.split(";")[0].trim().toLowerCase();
  return ALLOWED_CONTENT_TYPES.has(base) ? base : null;
}

export async function GET(
  _request: Request,
  context: MediaContext,
): Promise<Response> {
  const { path } = await context.params;
  let target = resolveUrl(path);
  if (!target) {
    return notFound();
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    for (let hop = 0; ; hop += 1) {
      const upstream = await fetch(target.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { Accept: "image/webp,image/jpeg,image/png,image/gif,image/*" },
      });

      if (REDIRECT_STATUSES.has(upstream.status)) {
        if (hop >= MAX_REDIRECTS) {
          return notFound();
        }
        const location = upstream.headers.get("location");
        if (!location) {
          return notFound();
        }
        const next = resolveRedirect(location, target);
        if (!next) {
          return notFound();
        }
        target = next;
        continue;
      }

      if (!upstream.ok || !upstream.body) {
        return notFound();
      }

      const type = contentType(upstream.headers);
      if (!type) {
        return notFound();
      }

      const headers = new Headers({
        "Content-Type": type,
        "Cache-Control": CACHE_CONTROL,
        "X-Content-Type-Options": "nosniff",
      });
      const length = upstream.headers.get("content-length");
      if (length) {
        headers.set("Content-Length", length);
      }

      return new Response(upstream.body, { status: 200, headers });
    }
  } catch {
    return notFound();
  } finally {
    clearTimeout(timeout);
  }
}
