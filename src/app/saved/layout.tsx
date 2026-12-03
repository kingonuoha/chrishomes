import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildMetadata } from "@/lib/seo/metadata";

/**
 * `/saved` is a client component (localStorage shortlist), so its metadata
 * lives here. The route is private utility UI: never indexed, never followed.
 */
export const metadata: Metadata = buildMetadata({
  title: "Saved properties",
  description:
    "Your shortlisted ChrisHomes properties. Saved homes are stored privately in this browser only.",
  path: "/saved",
  noindex: true,
  follow: false,
});

export default function SavedLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
