import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/**
 * Crawl directives — ChrisHomes only.
 *
 * Blocks the internal API and auth/saved utility routes, advertises the
 * ChrisHomes sitemap. Zero verification or tracker directives.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/saved", "/login", "/register"],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
