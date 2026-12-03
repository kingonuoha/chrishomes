import type { Metadata } from "next";
import { NotFoundContent } from "@/components/layout/NotFoundContent";

/**
 * Shared 404 target for dead property and company profile slugs. Middleware
 * rewrites here with a real 404 status, so the branded document is
 * server-rendered with an <h1> in the initial response instead of arriving in
 * the RSC flight payload.
 *
 * ISR (60s) keeps the static document cheap without caching the 404 for a year.
 */
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Page not found",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFoundPage() {
  return <NotFoundContent />;
}
