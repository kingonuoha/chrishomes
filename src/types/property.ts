import { z } from "zod";

export const CurrencyCodeSchema = z.enum(["NGN", "USD", "GBP", "EUR"]);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const ListingCategorySchema = z.enum(["for-sale", "for-rent", "short-let"]);
export type ListingCategory = z.infer<typeof ListingCategorySchema>;

export const UpstreamMetaSchema = z.object({
  source: z.enum(["live", "catalog"]),
  fetchedAt: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), "Expected ISO-8601 timestamp"),
  revalidateSeconds: z.number().int().nonnegative(),
  upstreamPath: z.string().startsWith("/"),
});
export type UpstreamMeta = z.infer<typeof UpstreamMetaSchema>;

export const ApiErrorCodeSchema = z.enum([
  "UPSTREAM_TIMEOUT",
  "UPSTREAM_UNAVAILABLE",
  "PARSE_ERROR",
  "NOT_FOUND",
  "INVALID_QUERY",
  "PAYMENT_UNAVAILABLE",
  "ACTION_UNAVAILABLE",
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiFailureSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string(),
    retryable: z.boolean(),
  }),
});
export type ApiFailure = z.infer<typeof ApiFailureSchema>;

export const ApiSuccessSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    ok: z.literal(true),
    data: dataSchema,
    meta: UpstreamMetaSchema,
  });

export const ApiResultSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.union([ApiSuccessSchema(dataSchema), ApiFailureSchema]);

export interface ApiSuccess<T> {
  ok: true;
  data: T;
  meta: UpstreamMeta;
}

/** Envelope for local, non-upstream data (e.g. location autocomplete). */
export interface LocalSuccess<T> {
  ok: true;
  data: T;
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

export const BreadcrumbSchema = z.object({
  label: z.string(),
  href: z.string(),
});
export type Breadcrumb = z.infer<typeof BreadcrumbSchema>;

export const PropertySummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  href: z.string(),
  title: z.string(),
  category: ListingCategorySchema,
  propertyType: z.string().optional(),
  locationText: z.string(),
  state: z.string().optional(),
  locality: z.string().optional(),
  priceNgn: z.number().nullable(),
  priceDisplay: z.string(),
  pricePeriod: z.string().optional(),
  bedrooms: z.number().nullable().optional(),
  bathrooms: z.number().nullable().optional(),
  toilets: z.number().nullable().optional(),
  parkingSpaces: z.number().nullable().optional(),
  areaSqm: z.string().nullable().optional(),
  thumbnailUrl: z.string().nullable(),
  photoCount: z.number().int().nonnegative().optional(),
  badges: z.array(z.string()),
  agentName: z.string().optional(),
  agentSlug: z.string().optional(),
  addedDate: z.string().optional(),
  shortDescription: z.string().optional(),
});
export type PropertySummary = z.infer<typeof PropertySummarySchema>;

export const PropertyDetailSchema = PropertySummarySchema.extend({
  refCode: z.string(),
  galleryImages: z.array(z.string()),
  fullDescription: z.array(z.string()),
  amenities: z.array(z.string()),
  specifications: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
    }),
  ),
  breadcrumbs: z.array(BreadcrumbSchema),
  datePosted: z.string().optional(),
  availability: z.string().optional(),
  agent: z
    .object({
      name: z.string(),
      slug: z.string().optional(),
      officeLocation: z.string().optional(),
      verified: z.boolean().optional(),
      readOnly: z.literal(true),
      memberSince: z.string().optional(),
    })
    .nullable(),
  areaGuideSummary: z
    .object({
      areaName: z.string(),
      sections: z.array(
        z.object({
          title: z.string(),
          body: z.string(),
        }),
      ),
    })
    .nullable()
    .optional(),
  similarProperties: z.array(PropertySummarySchema),
});
export type PropertyDetail = z.infer<typeof PropertyDetailSchema>;

export const ListingSearchParamsSchema = z.object({
  category: ListingCategorySchema,
  type: z.string().optional(),
  subtype: z.string().optional(),
  state: z.string().optional(),
  locality: z.string().optional(),
  subLocality: z.string().optional(),
  bedrooms: z.number().int().nonnegative().optional(),
  minprice: z.number().nonnegative().optional(),
  maxprice: z.number().nonnegative().optional(),
  period: z.string().optional(),
  furnished: z.boolean().optional(),
  serviced: z.boolean().optional(),
  shared: z.boolean().optional(),
  keywords: z.string().optional(),
  ref: z.string().optional(),
  sort: z.enum(["newest", "price-asc", "price-desc"]).optional(),
  page: z.number().int().positive().optional(),
});
export type ListingSearchParams = z.infer<typeof ListingSearchParamsSchema>;

export const ListingSearchResponseSchema = z.object({
  heading: z.string(),
  totalCount: z.number().int().nonnegative().nullable(),
  currentPage: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  hasNextPage: z.boolean(),
  hasPrevPage: z.boolean(),
  breadcrumbs: z.array(BreadcrumbSchema),
  items: z.array(PropertySummarySchema),
  faqs: z.array(
    z.object({
      question: z.string(),
      answer: z.string(),
    }),
  ),
  averagePriceDisplay: z.string().optional(),
});
export type ListingSearchResponse = z.infer<typeof ListingSearchResponseSchema>;

export const HomepageStatSchema = z.object({
  label: z.string(),
  value: z.string(),
});
export type HomepageStat = z.infer<typeof HomepageStatSchema>;

export const HomepageDataSchema = z.object({
  categoryCounts: z.array(
    z.object({
      label: z.string(),
      href: z.string(),
      countLabel: z.string(),
      iconKey: z.string(),
    }),
  ),
  featuredListings: z.array(PropertySummarySchema),
  latestListings: z.array(PropertySummarySchema),
  popularStates: z.array(
    z.object({
      name: z.string(),
      slug: z.string(),
      href: z.string(),
      localities: z.array(
        z.object({
          name: z.string(),
          href: z.string(),
        }),
      ),
      countLabel: z.string().optional(),
    }),
  ),
  featuredAgents: z.array(z.lazy(() => AgentSummarySchema)),
  stats: z.array(HomepageStatSchema).optional(),
});
export type HomepageData = z.infer<typeof HomepageDataSchema>;

export const AgentSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  role: z.enum(["agent", "developer"]),
  name: z.string(),
  logoUrl: z.string().nullable(),
  location: z.string(),
  verified: z.boolean(),
  listingCountText: z.string().optional(),
  summary: z.string().optional(),
});
export type AgentSummary = z.infer<typeof AgentSummarySchema>;

export const AgentDetailSchema = AgentSummarySchema.extend({
  about: z.array(z.string()),
  activeListings: z.array(PropertySummarySchema),
  readOnly: z.literal(true),
});
export type AgentDetail = z.infer<typeof AgentDetailSchema>;

/** Directory listing response for `/agents` and `/developers` (Phase 2). */
export const AgentDirectoryResponseSchema = z.object({
  heading: z.string(),
  totalCount: z.number().int().nonnegative().nullable(),
  currentPage: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  hasNextPage: z.boolean(),
  hasPrevPage: z.boolean(),
  items: z.array(AgentSummarySchema),
  featured: z.array(AgentSummarySchema),
  states: z.array(
    z.object({
      name: z.string(),
      slug: z.string(),
    }),
  ),
  breadcrumbs: z.array(BreadcrumbSchema),
});
export type AgentDirectoryResponse = z.infer<typeof AgentDirectoryResponseSchema>;

/** Canonical directory query for the agents/developers loaders and API routes. */
export const DirectoryQuerySchema = z.object({
  q: z.string().optional(),
  state: z.string().optional(),
  page: z.number().int().positive().optional(),
});
export type DirectoryQuery = z.infer<typeof DirectoryQuerySchema>;

export const MarketTrendDataSchema = z.object({
  metricSlug: z.string(),
  title: z.string(),
  periodLabel: z.string(),
  summaryParagraphs: z.array(z.string()),
  tables: z.array(
    z.object({
      caption: z.string(),
      headers: z.array(z.string()),
      rows: z.array(z.array(z.string())),
    }),
  ),
  chartSeries: z.array(
    z.object({
      label: z.string(),
      value: z.number(),
      unit: z.string().optional(),
      category: z.string().optional(),
    }),
  ),
});
export type MarketTrendData = z.infer<typeof MarketTrendDataSchema>;

export const AreaGuideSummarySchema = z.object({
  slug: z.string(),
  href: z.string(),
  name: z.string(),
  state: z.string(),
  excerpt: z.string(),
  imageUrl: z.string().nullable(),
});
export type AreaGuideSummary = z.infer<typeof AreaGuideSummarySchema>;

export const AreaGuideDetailSchema = AreaGuideSummarySchema.extend({
  sections: z.array(
    z.object({
      title: z.string(),
      body: z.string(),
    }),
  ),
  relatedListings: z.array(PropertySummarySchema),
});
export type AreaGuideDetail = z.infer<typeof AreaGuideDetailSchema>;

/** Quarterly market report card (Phase 3, additive). */
export const MarketReportSummarySchema = z.object({
  slug: z.string(),
  href: z.string(),
  title: z.string(),
  periodLabel: z.string(),
  summary: z.string(),
  publishedAt: z.string().optional(),
});
export type MarketReportSummary = z.infer<typeof MarketReportSummarySchema>;

export const LocationSuggestionSchema = z.object({
  name: z.string(),
  slug: z.string(),
  stateName: z.string(),
  stateSlug: z.string(),
  type: z.enum(["state", "locality"]),
  href: z.string().startsWith("/for-sale/"),
});
export type LocationSuggestion = z.infer<typeof LocationSuggestionSchema>;
