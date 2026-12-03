import type { Metadata } from "next";
import { NotFoundContent } from "@/components/layout/NotFoundContent";

/**
 * No `robots` here: Next injects `noindex` for the 404 not-found boundary, so
 * declaring it again emitted a duplicate tag. The explicit `noindex, nofollow`
 * stays on the ISR `/not-found-page` route the middleware rewrites to.
 */
export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return <NotFoundContent />;
}
