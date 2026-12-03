import { NextResponse, type NextRequest } from "next/server";

export const config = { matcher: ["/property/:path*"] };

export async function middleware(request: NextRequest) {
  const slug = request.nextUrl.pathname.replace(/^\/property\//, "");
  if (!slug || slug.includes("..")) return notFoundRewrite(request);

  try {
    const response = await fetch(new URL(`/api/listings/${slug}`, request.nextUrl.origin), {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (response.status === 404) return notFoundRewrite(request);
  } catch {
    // Upstream failure: let the page render its retry state (200 is correct here).
  }
  return NextResponse.next();
}

function notFoundRewrite(request: NextRequest) {
  return NextResponse.rewrite(new URL("/property-not-found", request.nextUrl.origin), { status: 404 });
}
