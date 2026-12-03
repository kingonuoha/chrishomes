import type { MetadataRoute } from "next";
import { PROPERTY_TYPES_BY_CATEGORY } from "@/lib/npc/parsers/listings";
import { absoluteUrl } from "@/lib/seo/metadata";

type ChangeFrequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;

interface SitemapRoute {
  path: string;
  priority: number;
  changeFrequency: ChangeFrequency;
}

const CATEGORIES = ["for-sale", "for-rent", "short-let"] as const;

/**
 * Type routes are generated from the backend's per-category contract
 * (`PROPERTY_TYPES_BY_CATEGORY`), so the sitemap can never advertise a type the
 * route parser rejects: for-sale 4, for-rent 5, short-let 0 (no type routes).
 */
const TYPE_ROUTES: readonly SitemapRoute[] = CATEGORIES.flatMap((category) =>
  PROPERTY_TYPES_BY_CATEGORY[category].map((type) => ({
    path: `/${category}/${type}`,
    priority: category === "for-sale" ? 0.8 : 0.7,
    changeFrequency: "daily" as const,
  })),
);

/**
 * Indexable ChrisHomes routes only.
 *
 * Every entry is a static, query-less path whose page emits `index, follow`.
 * Utility and noindex routes (`/saved`, `/login`, `/register`, `/pricing`,
 * `/post-property`, `/requests/create`, `/not-found-page`) and live detail
 * routes (`/property/*`, profiles, reports, area guides) are intentionally
 * excluded: details are discovered by crawling, never enumerated here. No
 * upstream calls are made; `lastModified` is the build/request timestamp.
 */
const ROUTES: readonly SitemapRoute[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/for-sale", priority: 0.9, changeFrequency: "daily" },
  { path: "/for-rent", priority: 0.9, changeFrequency: "daily" },
  { path: "/short-let", priority: 0.9, changeFrequency: "daily" },

  ...TYPE_ROUTES,

  // Directory state filters are query-based (`/agents?state=lagos`) — no state
  // directory paths exist, and query-string URLs are never listed.
  { path: "/agents", priority: 0.7, changeFrequency: "weekly" },
  { path: "/developers", priority: 0.7, changeFrequency: "weekly" },
  { path: "/market-trends", priority: 0.7, changeFrequency: "weekly" },
  { path: "/market-reports", priority: 0.6, changeFrequency: "monthly" },
  { path: "/area-guides", priority: 0.7, changeFrequency: "weekly" },
  { path: "/requests", priority: 0.5, changeFrequency: "monthly" },
  { path: "/about-us", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact-us", priority: 0.5, changeFrequency: "monthly" },
  { path: "/frequently-asked-questions", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy-policy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms-of-use", priority: 0.3, changeFrequency: "yearly" },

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
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];

  for (const route of ROUTES) {
    const url = absoluteUrl(route.path);
    if (seen.has(url)) {
      continue;
    }
    seen.add(url);
    entries.push({
      url,
      lastModified,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    });
  }

  return entries;
}
