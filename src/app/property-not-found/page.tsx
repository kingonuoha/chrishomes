import type { Metadata } from "next";
import { NotFoundContent } from "@/components/layout/NotFoundContent";

/**
 * Static 404 target. Middleware rewrites dead property slugs here with a real
 * 404 status, so the branded document is server-rendered with an <h1> in the
 * initial response instead of arriving in the RSC flight payload.
 */
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Page not found",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PropertyNotFoundPage() {
  return <NotFoundContent />;
}
