import { z } from "zod";
import {
  AgentDetailSchema,
  AgentSummarySchema,
  AreaGuideDetailSchema,
  HomepageDataSchema,
  MarketReportSummarySchema,
  MarketTrendDataSchema,
  PropertyDetailSchema,
} from "@/types/property";

/**
 * Internal catalog wrapper (`D-002` revised).
 *
 * `detail` is the exact public `PropertyDetail` contract. The sibling tags exist
 * only so the in-memory filter engine can answer `furnished`, `serviced`,
 * `shared`, `subtype`, and `subLocality` queries accurately; they are stripped
 * before any value reaches a component.
 */
export const CatalogPropertyRecordSchema = z.object({
  detail: PropertyDetailSchema,
  furnished: z.boolean(),
  serviced: z.boolean(),
  shared: z.boolean(),
  subtype: z.string().nullable(),
  subLocality: z.string().nullable(),
});
export type CatalogPropertyRecord = z.infer<typeof CatalogPropertyRecordSchema>;

export const CatalogPropertyRecordsSchema = z.array(CatalogPropertyRecordSchema);

/** `properties.json` manifest pointing at the chunk files the engine merges. */
export const CatalogPropertiesManifestSchema = z.object({
  chunks: z.array(z.string()),
  count: z.number().int().nonnegative(),
});
export type CatalogPropertiesManifest = z.infer<typeof CatalogPropertiesManifestSchema>;

/** Directory facet stored alongside the captured agent/developer profiles. */
export const CatalogDirectoryFacetSchema = z.object({
  heading: z.string(),
  totalCount: z.number().int().nonnegative(),
  states: z.array(z.object({ name: z.string(), slug: z.string() })),
  featured: z.array(AgentSummarySchema),
});
export type CatalogDirectoryFacet = z.infer<typeof CatalogDirectoryFacetSchema>;

export const CatalogPeopleFileSchema = z.object({
  records: z.array(AgentDetailSchema),
  directory: CatalogDirectoryFacetSchema,
});
export type CatalogPeopleFile = z.infer<typeof CatalogPeopleFileSchema>;

export const CatalogMarketTrendsFileSchema = z.object({
  trends: z.array(MarketTrendDataSchema),
});
export type CatalogMarketTrendsFile = z.infer<typeof CatalogMarketTrendsFileSchema>;

export const CatalogMarketReportsSchema = z.array(MarketReportSummarySchema);

export const CatalogAreaGuidesSchema = z.array(AreaGuideDetailSchema);

export const CatalogHomepageSchema = HomepageDataSchema;

export const CatalogMetaSchema = z.object({
  capturedAt: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), "Expected ISO-8601 timestamp"),
  counts: z.object({
    properties: z.number().int().nonnegative(),
    agents: z.number().int().nonnegative(),
    developers: z.number().int().nonnegative(),
    marketTrends: z.number().int().nonnegative(),
    marketReports: z.number().int().nonnegative(),
    areaGuides: z.number().int().nonnegative(),
  }),
});
export type CatalogMeta = z.infer<typeof CatalogMetaSchema>;
