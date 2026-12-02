import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/metadata";

type ChangeFrequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;

interface SitemapRoute {
  path: string;
  priority: number;
  changeFrequency: ChangeFrequency;
}

/**
 * Indexable ChrisHomes routes only.
 *
 * Utility and noindex routes (`/saved`, `/login`, `/register`, `/pricing`,
 * `/post-property`) are intentionally excluded. No upstream calls are made;
 * `lastModified` is the build/request timestamp.
 */
const ROUTES: readonly SitemapRoute[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/for-sale", priority: 0.9, changeFrequency: "daily" },
  { path: "/for-rent", priority: 0.9, changeFrequency: "daily" },
  { path: "/short-let", priority: 0.9, changeFrequency: "daily" },
  { path: "/agents", priority: 0.7, changeFrequency: "weekly" },
  { path: "/developers", priority: 0.7, changeFrequency: "weekly" },
  { path: "/market-trends", priority: 0.7, changeFrequency: "weekly" },
  { path: "/market-reports", priority: 0.6, changeFrequency: "monthly" },
  { path: "/area-guides", priority: 0.7, changeFrequency: "weekly" },
  { path: "/requests", priority: 0.5, changeFrequency: "monthly" },
  { path: "/about-us", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact-us", priority: 0.5, changeFrequency: "monthly" },
  { path: "/frequently-asked-questions", priority: 0.5, changeFrequency: "monthly" },

  // Curated top Nigerian locations (state + locality landing routes).
  { path: "/for-sale/lagos", priority: 0.8, changeFrequency: "weekly" },
  { path: "/for-rent/lagos", priority: 0.8, changeFrequency: "weekly" },
  { path: "/short-let/lagos", priority: 0.8, changeFrequency: "weekly" },
  { path: "/for-sale/abuja", priority: 0.8, changeFrequency: "weekly" },
  { path: "/for-rent/abuja", priority: 0.8, changeFrequency: "weekly" },
  { path: "/for-sale/lagos/lekki", priority: 0.7, changeFrequency: "weekly" },
  { path: "/for-rent/lagos/lekki", priority: 0.7, changeFrequency: "weekly" },
  { path: "/for-sale/lagos/ikeja", priority: 0.7, changeFrequency: "weekly" },
  { path: "/for-rent/lagos/ikeja", priority: 0.7, changeFrequency: "weekly" },
  { path: "/for-sale/rivers", priority: 0.7, changeFrequency: "weekly" },
  { path: "/for-rent/rivers", priority: 0.7, changeFrequency: "weekly" },
  { path: "/for-sale/ogun", priority: 0.7, changeFrequency: "weekly" },
  { path: "/for-sale/oyo", priority: 0.7, changeFrequency: "weekly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
