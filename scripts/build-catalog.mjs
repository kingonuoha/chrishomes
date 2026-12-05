#!/usr/bin/env node
/**
 * ChrisHomes catalog capture (`D-002` revised).
 *
 * Runs from a residential connection where the upstream marketplace accepts
 * requests, drives our sanitized TypeScript parsers, and writes the committed
 * JSON catalog under `src/data/catalog/`.
 *
 * Guarantees:
 * - Only public, already-allowlisted pages are requested (never bypasses
 *   Cloudflare or anti-bot challenges).
 * - Every record is produced by our own parsers, so ads, trackers, NPC
 *   branding, phone numbers and `wa.me` links are already stripped.
 * - Every image is rewritten to a same-origin `/media/...` proxy path.
 * - Sequential-ish capture (concurrency 2), jittered, with exponential
 *   backoff and a hard abort after 3 consecutive upstream blocks.
 * - Resumable: previously captured records are read, kept, and skipped.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.CHRIS_DATA_MODE = "live";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG_DIR = path.join(ROOT, "src", "data", "catalog");

const { fetchUpstream, REVALIDATE_SECONDS, resetUpstreamCooldown } = await import(
  "../src/lib/npc/client.ts"
);
const { mediaProxyPath } = await import("../src/lib/npc/media.ts");
const { getHomepageData } = await import("../src/lib/npc/parsers/homepage.ts");
const { searchListings } = await import("../src/lib/npc/parsers/listings.ts");
const { getPropertyDetail } = await import("../src/lib/npc/parsers/detail.ts");
const {
  getAgentsDirectory,
  getAgentProfile,
  getDevelopersDirectory,
  getDeveloperProfile,
  stripContactDetails,
} = await import("../src/lib/npc/parsers/agents.ts");
const { getMarketTrends, getMarketReports } = await import(
  "../src/lib/npc/parsers/market-trends.ts"
);
const {
  getAreaGuidesIndex,
  getAreaGuideDetail,
  parseAreaGuideIndex,
} = await import("../src/lib/npc/parsers/area-guides.ts");
const { loadSanitizedDocument } = await import("../src/lib/npc/parsers/shared.ts");
const { subtypeFromLabel } = await import("../src/lib/npc/taxonomy.ts");
const { isStateSlug } = await import("../src/lib/npc/locations.ts");

/* ------------------------------------------------------------------ */
/* Capture tuning                                                      */
/* ------------------------------------------------------------------ */

const START_TIME = Date.now();
const CONCURRENCY = 2;
const JITTER_MIN_MS = 250;
const JITTER_MAX_MS = 400;
const MAX_BACKOFF_ATTEMPTS = 3;
const MAX_CONSECUTIVE_BLOCKS = 3;

/** Soft budgets so a broad capture never pushes through sustained blocks. */
const DETAIL_BUDGET_MS = Number(
  process.env.CATALOG_DETAIL_BUDGET_MS ?? 19 * 60 * 1000,
);
const AGENT_BUDGET_MS = Number(
  process.env.CATALOG_AGENT_BUDGET_MS ?? 23 * 60 * 1000,
);
const MAX_DETAIL_ATTEMPTS = 1400;
/** 0 = all plans; set for a fast pipeline smoke test. */
const PLAN_LIMIT = Number(process.env.CATALOG_PLAN_LIMIT ?? 0);

/** Per `category:type` targets; totals ≈ 1,015 listings. */
const TARGETS = {
  "for-sale:houses": 170,
  "for-sale:flats-apartments": 125,
  "for-sale:land": 95,
  "for-sale:commercial-property": 75,
  "for-rent:houses": 105,
  "for-rent:flats-apartments": 95,
  "for-rent:land": 65,
  "for-rent:commercial-property": 55,
  "for-rent:office-space": 30,
  "short-let:any": 200,
};
const STOP_TARGETS = Object.fromEntries(
  Object.entries(TARGETS).map(([key, value]) => [key, Math.ceil(value * 1.08)]),
);

const MAX_AGENTS = 48;
const MAX_DEVELOPERS = 30;
const MAX_EXTRA_AGENT_PROFILES = 400;
const MAX_AREA_GUIDES = 24;
const MAX_ACTIVE_LISTINGS = 24;

/** Fixed chunk names so the engine can import them statically. */
const CHUNK_COUNTS = { "for-sale": 3, "for-rent": 2, "short-let": 1 };

/** Optional comma-separated listing ids to re-fetch live before writing. */
const REFRESH_IDS = (process.env.CATALOG_REFRESH_IDS ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

const LISTING_CATEGORIES = ["for-sale", "for-rent", "short-let"];

/** targetKey -> queued candidates (diversified by state). */
let queuesRef = new Map();

/* ------------------------------------------------------------------ */
/* Search plans (verified upstream routes)                             */
/* ------------------------------------------------------------------ */

const GEO_STATES = [
  "lagos",
  "abuja",
  "rivers",
  "ogun",
  "oyo",
  "enugu",
  "delta",
  "anambra",
  "kano",
  "kaduna",
  "edo",
  "akwa-ibom",
  "cross-river",
  "abia",
  "imo",
  "plateau",
  "kwara",
  "osun",
  "ondo",
  "nasarawa",
];

const TYPE_STATES = [
  "lagos",
  "abuja",
  "rivers",
  "ogun",
  "oyo",
  "enugu",
  "delta",
  "anambra",
  "kano",
  "kaduna",
  "edo",
  "akwa-ibom",
];

function buildSearchPlans() {
  const plans = [];
  const add = (category, options = {}) => plans.push({ category, pages: 1, ...options });

  /* Geography sweep: every state contributes mixed-type listings. */
  for (const state of GEO_STATES) {
    add("for-sale", { state });
    add("for-rent", { state });
    add("short-let", {
      state,
      pages: state === "lagos" ? 5 : state === "abuja" ? 3 : 1,
    });
  }

  /* Type fill: guarantees each category × type bucket has candidates. */
  for (const state of TYPE_STATES) {
    const salePages = state === "lagos" ? 3 : state === "abuja" ? 2 : 1;
    const rentPages = state === "lagos" ? 2 : 1;
    for (const type of ["houses", "flats-apartments", "land", "commercial-property"]) {
      add("for-sale", { type, state, pages: salePages });
    }
    for (const type of [
      "houses",
      "flats-apartments",
      "land",
      "commercial-property",
      "office-space",
    ]) {
      add("for-rent", { type, state, pages: rentPages });
    }
  }

  /* Subtype emphasis (some routes 404 upstream; those are skipped politely). */
  add("for-sale", { type: "houses", subtype: "detached-duplexes", state: "lagos", pages: 2 });
  add("for-sale", { type: "houses", subtype: "terraced-duplexes", state: "lagos", pages: 2 });
  add("for-sale", {
    type: "houses",
    subtype: "semi-detached-duplexes",
    state: "lagos",
    pages: 1,
  });
  add("for-sale", { type: "houses", subtype: "bungalows", state: "ogun", pages: 1 });
  add("for-sale", {
    type: "flats-apartments",
    subtype: "block-of-flats",
    state: "lagos",
    pages: 1,
  });
  add("for-sale", {
    type: "flats-apartments",
    subtype: "penthouses",
    state: "lagos",
    pages: 1,
  });
  add("for-sale", {
    type: "land",
    subtype: "residential-land",
    state: "lagos",
    pages: 2,
  });
  add("for-sale", {
    type: "land",
    subtype: "commercial-land",
    state: "lagos",
    pages: 1,
  });
  add("for-rent", {
    type: "flats-apartments",
    subtype: "mini-flats",
    state: "lagos",
    pages: 2,
  });
  add("for-rent", {
    type: "flats-apartments",
    subtype: "self-contain",
    state: "lagos",
    pages: 2,
  });
  add("for-rent", {
    type: "flats-apartments",
    subtype: "flats",
    state: "lagos",
    pages: 1,
  });
  add("for-rent", {
    type: "houses",
    subtype: "terraced-duplexes",
    state: "lagos",
    pages: 1,
  });
  add("for-rent", {
    type: "houses",
    subtype: "detached-duplexes",
    state: "lagos",
    pages: 1,
  });

  return plans;
}

const SEARCH_PLANS = buildSearchPlans();

/* ------------------------------------------------------------------ */
/* Utilities                                                           */
/* ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function log(...args) {
  process.stdout.write(`${args.join(" ")}\n`);
}

function warn(...args) {
  process.stderr.write(`${args.join(" ")}\n`);
}

function jitter() {
  return JITTER_MIN_MS + Math.floor(Math.random() * (JITTER_MAX_MS - JITTER_MIN_MS));
}

let consecutiveBlocks = 0;
let requestCount = 0;

async function polite(request, label) {
  let attempt = 0;
  for (;;) {
    requestCount += 1;
    const result = await request();
    if (result.ok) {
      consecutiveBlocks = 0;
      return result;
    }

    const code = result.error?.code ?? "UNKNOWN";
    if (code === "NOT_FOUND" || code === "INVALID_QUERY") {
      return result;
    }

    if (attempt >= MAX_BACKOFF_ATTEMPTS) {
      /*
       * Only a request that still fails after its retries counts as a block.
       * Retrying one slow page must never look like three separate blocks.
       */
      consecutiveBlocks += 1;
      warn(`  ! ${label} -> ${code} (consecutive blocks: ${consecutiveBlocks})`);
      if (consecutiveBlocks >= MAX_CONSECUTIVE_BLOCKS) {
        throw new Error(
          `Upstream blocked ${MAX_CONSECUTIVE_BLOCKS} consecutive requests; aborting capture politely.`,
        );
      }
      return result;
    }

    attempt += 1;
    warn(`  ! ${label} -> ${code} (retry ${attempt}/${MAX_BACKOFF_ATTEMPTS})`);
    await sleep(1500 * 2 ** attempt + jitter());
  }
}

async function runPool(items, worker) {
  let index = 0;
  const results = new Array(items.length);
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    for (;;) {
      const current = index;
      index += 1;
      if (current >= items.length) {
        return;
      }
      results[current] = await worker(items[current], current);
      await sleep(jitter());
    }
  });
  await Promise.all(workers);
  return results;
}

async function readJson(file, fallback) {
  try {
    const raw = await readFile(file, "utf8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function normalizeToken(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ------------------------------------------------------------------ */
/* Route / media / record shaping                                      */
/* ------------------------------------------------------------------ */

const TYPE_SLUGS = new Set([
  "houses",
  "flats-apartments",
  "land",
  "commercial-property",
  "office-space",
]);

const SUBTYPE_SLUGS = new Set([
  "detached-duplexes",
  "semi-detached-duplexes",
  "terraced-duplexes",
  "duplexes",
  "bungalows",
  "maisonettes",
  "penthouses",
  "block-of-flats",
  "mini-flats",
  "self-contain",
  "flats",
  "shops",
  "warehouses",
  "office-spaces",
  "residential-land",
  "commercial-land",
]);

function routeSegments(detail) {
  const segments = detail.slug.split("/").filter(Boolean);
  let category = LISTING_CATEGORIES.includes(segments[0]) ? segments[0] : detail.category;
  let index = 1;

  if (category === "for-rent" && segments[1] === "short-let") {
    category = "short-let";
    index = 2;
  }

  let type = null;
  let subtype = null;

  if (segments[index] === "commercial" && segments[index + 1] === "offices") {
    type = "office-space";
    index += 2;
  } else if (segments[index] === "commercial") {
    type = "commercial-property";
    index += 1;
  } else if (TYPE_SLUGS.has(segments[index] ?? "")) {
    type = segments[index];
    index += 1;
  }

  if (type && SUBTYPE_SLUGS.has(segments[index] ?? "")) {
    subtype = segments[index];
    index += 1;
  }

  const rest = segments.slice(index);
  rest.pop();

  const stateIndex = rest.findIndex((segment) => isStateSlug(segment));
  let state = null;
  let locality = null;
  let subLocality = null;
  if (stateIndex >= 0) {
    state = rest[stateIndex];
    const tail = rest.slice(stateIndex + 1);
    locality = tail[0] ?? null;
    subLocality = tail.length > 1 ? tail[tail.length - 1] : null;
  }
  if (!subtype && stateIndex > 0) {
    subtype = rest[0] ?? null;
  }

  return { category, type, subtype, state, locality, subLocality };
}

function uniqueMedia(values) {
  const seen = new Set();
  const result = [];
  for (const value of values) {
    const mapped = mediaProxyPath(value);
    if (!mapped || seen.has(mapped)) {
      continue;
    }
    seen.add(mapped);
    result.push(mapped);
  }
  return result;
}

function withProxyMedia(detail) {
  const gallery = uniqueMedia(detail.galleryImages);
  const thumbnail = uniqueMedia([detail.thumbnailUrl])[0] ?? gallery[0] ?? null;
  const images = (
    gallery.length > 0 ? gallery : thumbnail ? [thumbnail] : []
  ).slice(0, 12);

  return {
    ...detail,
    thumbnailUrl: thumbnail,
    galleryImages: images,
    photoCount: images.length,
    similarProperties: [],
    amenities: (detail.amenities ?? []).slice(0, 20),
    fullDescription: (detail.fullDescription ?? []).slice(0, 3),
    specifications: (detail.specifications ?? []).slice(0, 12),
    breadcrumbs: (detail.breadcrumbs ?? []).slice(0, 8),
  };
}

function tagFlags(detail) {
  const haystack = [
    detail.title,
    detail.propertyType ?? "",
    detail.slug,
    detail.shortDescription ?? "",
    detail.fullDescription.join(" "),
    detail.amenities.join(" "),
  ]
    .join(" ")
    .toLowerCase();

  return {
    furnished: /\bfurnished\b/.test(haystack),
    serviced: /\bserviced\b/.test(haystack),
    shared: /\bshared\b/.test(haystack),
  };
}

function isComplete(detail) {
  const description = detail.fullDescription.join(" ").trim();
  return (
    typeof detail.thumbnailUrl === "string" &&
    detail.thumbnailUrl.startsWith("/media/") &&
    detail.galleryImages.length >= 1 &&
    description.length >= 20 &&
    detail.specifications.length >= 3 &&
    detail.breadcrumbs.length >= 2 &&
    detail.priceDisplay.length > 0 &&
    detail.locationText.length > 0 &&
    Boolean(detail.state) &&
    Boolean(detail.locality) &&
    Boolean(detail.agent?.slug) &&
    Boolean(detail.datePosted) &&
    !Number.isNaN(Date.parse(detail.datePosted ?? ""))
  );
}

function toSummary(detail) {
  return {
    id: detail.id,
    slug: detail.slug,
    href: detail.href,
    title: detail.title,
    category: detail.category,
    propertyType: detail.propertyType,
    locationText: detail.locationText,
    state: detail.state,
    locality: detail.locality,
    priceNgn: detail.priceNgn,
    priceDisplay: detail.priceDisplay,
    pricePeriod: detail.pricePeriod,
    bedrooms: detail.bedrooms,
    bathrooms: detail.bathrooms,
    toilets: detail.toilets,
    parkingSpaces: detail.parkingSpaces,
    areaSqm: detail.areaSqm,
    thumbnailUrl: detail.thumbnailUrl,
    photoCount: detail.photoCount,
    badges: detail.badges,
    agentName: detail.agentName,
    agentSlug: detail.agentSlug,
    addedDate: detail.addedDate,
    shortDescription: detail.shortDescription,
  };
}

function toCatalogRecord(detail) {
  const route = routeSegments(detail);
  const taggedSubtype = SUBTYPE_SLUGS.has(route.subtype ?? "") ? route.subtype : null;
  return {
    detail,
    ...tagFlags(detail),
    subtype: taggedSubtype ?? subtypeFromLabel(detail.propertyType),
    subLocality: route.subLocality,
  };
}

/* ------------------------------------------------------------------ */
/* Capture: agents & developers                                        */
/* ------------------------------------------------------------------ */

function scrubPerson(record) {
  return {
    ...record,
    name: stripContactDetails(record.name),
    location: stripContactDetails(record.location),
    ...(record.summary ? { summary: stripContactDetails(record.summary) } : {}),
    about: record.about.map((paragraph) => stripContactDetails(paragraph)).filter(Boolean),
    activeListings: [],
    readOnly: true,
  };
}

async function capturePeople({ role, directoryLoader, profileLoader, maxRecords, existing }) {
  const directory = await polite(
    () => directoryLoader({ page: 1 }),
    `${role} directory page 1`,
  );
  const secondPage = await polite(
    () => directoryLoader({ page: 2 }),
    `${role} directory page 2`,
  );

  const discovered = new Map();
  for (const result of [directory, secondPage]) {
    if (!result.ok) {
      warn(`  ! ${role} directory: ${result.error.code} ${result.error.message}`);
      continue;
    }
    for (const item of [...result.data.items, ...result.data.featured]) {
      if (!discovered.has(item.slug)) {
        discovered.set(item.slug, item);
      }
    }
  }

  const records = [];
  const kept = new Set();
  for (const record of existing.records) {
    records.push(record);
    kept.add(record.slug);
  }

  const pending = [...discovered.keys()].filter((slug) => !kept.has(slug)).slice(0, maxRecords);
  log(`  ${role}: ${discovered.size} discovered, ${kept.size} already captured, fetching ${pending.length}`);

  await runPool(pending, async (slug) => {
    const result = await polite(() => profileLoader(slug), `${role} profile ${slug}`);
    if (!result.ok) {
      warn(`  ! ${role} profile ${slug}: ${result.error.code}`);
      return;
    }
    records.push(scrubPerson(result.data));
  });

  const directoryFacet = directory.ok
    ? {
        heading: directory.data.heading,
        totalCount: directory.data.totalCount ?? records.length,
        states: directory.data.states,
        featured: directory.data.featured.map((item) => ({
          id: item.id,
          slug: item.slug,
          role,
          name: stripContactDetails(item.name),
          logoUrl: mediaProxyPath(item.logoUrl),
          location: stripContactDetails(item.location),
          verified: item.verified,
          ...(item.listingCountText ? { listingCountText: item.listingCountText } : {}),
          ...(item.summary ? { summary: stripContactDetails(item.summary) } : {}),
        })),
      }
    : {
        heading: role === "developer" ? "Property Developers" : "Estate Agents",
        totalCount: records.length,
        states: [],
        featured: [],
      };

  return { records, directory: directoryFacet };
}

/* ------------------------------------------------------------------ */
/* Capture: properties                                                 */
/* ------------------------------------------------------------------ */

function categoryForSlug(slug, fallback) {
  const segments = slug.split("/");
  if (segments[0] === "for-rent" && segments[1] === "short-let") {
    return "short-let";
  }
  return LISTING_CATEGORIES.includes(segments[0]) ? segments[0] : fallback;
}

function typeForSlug(slug) {
  const segments = slug.split("/");
  let index = 1;
  if (segments[1] === "short-let") {
    index = 2;
  }
  if (segments[index] === "commercial" && segments[index + 1] === "offices") {
    return "office-space";
  }
  if (segments[index] === "commercial") {
    return "commercial-property";
  }
  return TYPE_SLUGS.has(segments[index] ?? "") ? segments[index] : null;
}

function stateForSlug(slug) {
  return slug.split("/").find((segment) => isStateSlug(segment)) ?? null;
}

function targetKeyFor(slug, fallbackCategory) {
  const category = categoryForSlug(slug, fallbackCategory);
  if (category === "short-let") {
    return "short-let:any";
  }
  const type = typeForSlug(slug);
  return type ? `${category}:${type}` : null;
}

/** Interleaves candidates by state so one state never dominates a bucket. */
function interleaveByState(candidates) {
  const groups = new Map();
  for (const candidate of candidates) {
    const state = stateForSlug(candidate.slug) ?? "~unknown";
    if (!groups.has(state)) {
      groups.set(state, []);
    }
    groups.get(state).push(candidate);
  }

  const keys = [...groups.keys()];
  const cursors = new Map(keys.map((key) => [key, 0]));
  const result = [];
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const key of keys) {
      const group = groups.get(key);
      const cursor = cursors.get(key);
      if (cursor >= group.length) {
        continue;
      }
      result.push(group[cursor]);
      cursors.set(key, cursor + 1);
      remaining = true;
    }
  }
  return result;
}

async function harvestCandidates() {
  const buckets = new Map();
  const seen = new Set();
  const plans = PLAN_LIMIT > 0 ? SEARCH_PLANS.slice(0, PLAN_LIMIT) : SEARCH_PLANS;

  for (const plan of plans) {
    for (let page = 1; page <= plan.pages; page += 1) {
      const params = { category: plan.category, ...(page > 1 ? { page } : {}) };
      if (plan.type) params.type = plan.type;
      if (plan.subtype) params.subtype = plan.subtype;
      if (plan.state) params.state = plan.state;
      if (plan.locality) params.locality = plan.locality;

      const label = `search ${plan.category}/${plan.type ?? "-"}/${plan.subtype ?? "-"}/${plan.state ?? "-"} p${page}`;
      const result = await polite(() => searchListings(params), label);
      if (!result.ok) {
        warn(`  ! ${label}: ${result.error.code} ${result.error.message}`);
        break;
      }

      let added = 0;
      for (const item of result.data.items) {
        if (seen.has(item.id)) {
          continue;
        }
        const key = targetKeyFor(item.slug, plan.category);
        if (!key || !TARGETS[key]) {
          continue;
        }
        seen.add(item.id);
        if (!buckets.has(key)) {
          buckets.set(key, []);
        }
        buckets.get(key).push({ id: item.id, slug: item.slug, targetKey: key });
        added += 1;
      }
      log(`  ${label}: ${result.data.items.length} items (${added} new)`);
      if (result.data.items.length === 0 || added === 0) {
        break;
      }
    }
  }

  queuesRef = new Map();
  for (const [key, candidates] of buckets) {
    queuesRef.set(key, interleaveByState(candidates));
  }
  return queuesRef;
}

function acceptedCount(accepted, key) {
  return accepted.get(key)?.length ?? 0;
}

/** Picks the `category:type` bucket furthest from its target. */
function pickTarget(accepted) {
  let best = null;
  let bestRatio = Number.POSITIVE_INFINITY;

  for (const [key, queue] of queuesRef) {
    if (!TARGETS[key] || queue.length === 0) {
      continue;
    }
    const count = acceptedCount(accepted, key);
    if (count >= STOP_TARGETS[key]) {
      continue;
    }
    const ratio = count / TARGETS[key];
    if (ratio < bestRatio) {
      bestRatio = ratio;
      best = key;
    }
  }

  return best;
}

/** Writes the fixed chunk files plus the `properties.json` manifest. */
async function writePropertyChunks(records) {
  const byCategory = { "for-sale": [], "for-rent": [], "short-let": [] };
  for (const record of records) {
    byCategory[record.detail.category]?.push(record);
  }

  const names = [];
  for (const category of LISTING_CATEGORIES) {
    const list = byCategory[category];
    const count = CHUNK_COUNTS[category];
    const size = Math.max(1, Math.ceil(list.length / count));
    for (let index = 0; index < count; index += 1) {
      const name =
        category === "short-let" ? "short-let" : `${category}-${index + 1}`;
      names.push(name);
      await writeJson(
        path.join(CATALOG_DIR, "properties", `${name}.json`),
        list.slice(index * size, (index + 1) * size),
      );
    }
  }

  await writeJson(path.join(CATALOG_DIR, "properties.json"), {
    chunks: names,
    count: records.length,
  });
}

async function captureProperties(existingRecords) {
  const accepted = new Map();
  const seenIds = new Set();

  const accept = (record) => {
    const key = targetKeyFor(record.detail.slug, record.detail.category);
    if (!key || !TARGETS[key]) {
      return false;
    }
    if (!accepted.has(key)) {
      accepted.set(key, []);
    }
    accepted.get(key).push(record);
    return true;
  };

  for (const record of existingRecords) {
    seenIds.add(record.detail.id);
    accept(record);
  }
  if (existingRecords.length > 0) {
    log(`  resuming with ${existingRecords.length} captured properties`);
  }

  if (REFRESH_IDS.length > 0) {
    const byId = new Map();
    for (const bucket of accepted.values()) {
      for (const record of bucket) {
        byId.set(record.detail.id, record);
      }
    }

    log(`  refreshing ${REFRESH_IDS.length} listing(s) from live upstream`);
    for (const id of REFRESH_IDS) {
      const record = byId.get(id);
      if (!record) {
        warn(`  ! refresh ${id}: not in the captured catalog`);
        continue;
      }

      const result = await polite(
        () => getPropertyDetail(record.detail.slug.split("/")),
        `refresh ${id}`,
      );
      if (!result.ok) {
        warn(`  ! refresh ${id}: ${result.error.code}`);
        continue;
      }

      const prepared = withProxyMedia(result.data);
      if (!isComplete(prepared)) {
        warn(`  ! refresh ${id}: incomplete after refresh`);
        continue;
      }

      byId.set(id, toCatalogRecord(prepared));
      log(`  refreshed ${id} (${prepared.priceDisplay || "no price"})`);
    }

    for (const [key, bucket] of accepted) {
      accepted.set(
        key,
        bucket.map((record) => byId.get(record.detail.id) ?? record),
      );
    }
  }

  queuesRef = await harvestCandidates();
  for (const [key, queue] of queuesRef) {
    queuesRef.set(
      key,
      queue.filter((candidate) => !seenIds.has(candidate.id)),
    );
  }
  for (const key of Object.keys(TARGETS)) {
    log(
      `  queue ${key}: ${queuesRef.get(key)?.length ?? 0} candidates (target ${TARGETS[key]})`,
    );
  }

  let attempts = 0;
  let consecutiveFailures = 0;

  const persist = async () => {
    const all = [...accepted.values()].flatMap((bucket) =>
      bucket.map((record) => scrubPropertyRecord(toCatalogRecord(record.detail))),
    );
    await writePropertyChunks(all);
    return all.length;
  };

  while (attempts < MAX_DETAIL_ATTEMPTS) {
    if (Date.now() - START_TIME > DETAIL_BUDGET_MS) {
      log("  detail budget reached; stopping new detail fetches");
      break;
    }

    const key = pickTarget(accepted);
    if (!key) {
      break;
    }
    const candidate = queuesRef.get(key)?.shift();
    if (!candidate) {
      break;
    }
    attempts += 1;

    const result = await polite(
      () => getPropertyDetail(candidate.slug.split("/")),
      `detail ${candidate.id}`,
    );

    if (!result.ok) {
      consecutiveFailures += 1;
      if (consecutiveFailures % 25 === 0) {
        const total = [...accepted.values()].reduce(
          (sum, bucket) => sum + bucket.length,
          0,
        );
        log(`  ... ${attempts} attempts, ${total} accepted`);
      }
      continue;
    }

    const prepared = withProxyMedia(result.data);
    const detailKey = targetKeyFor(prepared.slug, prepared.category);
    if (!detailKey || !TARGETS[detailKey]) {
      continue;
    }
    if (!isComplete(prepared)) {
      continue;
    }
    if (acceptedCount(accepted, detailKey) >= STOP_TARGETS[detailKey]) {
      continue;
    }

    consecutiveFailures = 0;
    if (!accepted.has(detailKey)) {
      accepted.set(detailKey, []);
    }
    accepted.get(detailKey).push(toCatalogRecord(prepared));

    const total = [...accepted.values()].reduce(
      (sum, bucket) => sum + bucket.length,
      0,
    );
    if (total % 25 === 0) {
      await persist();
      log(`  captured ${total}`);
    }
  }

  const total = [...accepted.values()].reduce(
    (sum, bucket) => sum + bucket.length,
    0,
  );
  log(`  detail attempts: ${attempts}/${MAX_DETAIL_ATTEMPTS}, captured ${total}`);
  for (const key of Object.keys(TARGETS)) {
    log(
      `  ${key}: ${acceptedCount(accepted, key)}/${TARGETS[key]} (remaining candidates: ${queuesRef.get(key)?.length ?? 0})`,
    );
  }

  return [...accepted.values()].flat();
}

/* ------------------------------------------------------------------ */
/* Capture: market trends, reports, area guides                         */
/* ------------------------------------------------------------------ */

function formatNaira(amount) {
  if (amount === null || amount === undefined) {
    return "—";
  }
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right);
  if (sorted.length === 0) {
    return null;
  }
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle];
}

function derivedTrendTables(records) {
  const byState = new Map();
  for (const record of records) {
    const detail = record.detail;
    const state = detail.state;
    if (!state) {
      continue;
    }
    if (!byState.has(state)) {
      byState.set(state, { "for-sale": [], "for-rent": [], "short-let": [] });
    }
    const bucket = byState.get(state)[detail.category];
    if (detail.priceNgn !== null) {
      bucket.push(detail.priceNgn);
    }
  }

  const stateRows = [...byState.entries()]
    .map(([state, buckets]) => ({
      state,
      sale: median(buckets["for-sale"]),
      rent: median(buckets["for-rent"]),
      shortLet: median(buckets["short-let"]),
      count: Object.values(buckets).reduce((total, values) => total + values.length, 0),
    }))
    .filter((row) => row.sale !== null || row.rent !== null || row.shortLet !== null)
    .sort((left, right) => right.count - left.count);

  const priceTable = {
    caption: "Observed ChrisHomes catalog median asking prices by state & category",
    headers: ["State", "For Sale (median)", "For Rent (median)", "Short Let (median)"],
    rows: stateRows
      .slice(0, 14)
      .map((row) => [row.state, formatNaira(row.sale), formatNaira(row.rent), formatNaira(row.shortLet)]),
  };

  const typeBuckets = new Map();
  for (const record of records) {
    if (record.detail.category !== "for-sale" || record.detail.priceNgn === null) {
      continue;
    }
    const label = record.detail.propertyType ?? "Other";
    const bucket = typeBuckets.get(label) ?? [];
    bucket.push(record.detail.priceNgn);
    typeBuckets.set(label, bucket);
  }

  const typeRows = [...typeBuckets.entries()]
    .map(([label, values]) => ({ label, count: values.length, median: median(values) }))
    .filter((row) => row.median !== null)
    .sort((left, right) => right.count - left.count);

  const typeTable = {
    caption: "Observed ChrisHomes catalog sale asking prices by property type",
    headers: ["Property type", "Listings", "Median asking price"],
    rows: typeRows.slice(0, 10).map((row) => [row.label, String(row.count), formatNaira(row.median)]),
  };

  const chartSeries = stateRows
    .filter((row) => row.sale !== null)
    .slice(0, 10)
    .map((row) => ({
      label: row.state,
      value: row.sale,
      unit: "NGN",
      category: priceTable.caption,
    }));

  return { tables: [priceTable, typeTable], chartSeries };
}

const DERIVED_NOTE =
  "The tables below are computed from the ChrisHomes catalog of captured listings. They are observed asking figures, not upstream market averages, and are clearly labelled as such.";

async function captureTrends(records) {
  const derived = derivedTrendTables(records);
  const trends = [];

  for (const metric of [
    "average-prices",
    "demand-trends",
    "diaspora-demand",
    "affordability-gap",
    "time-to-let-and-sell",
  ]) {
    const result = await polite(() => getMarketTrends(metric), `market trend ${metric}`);
    if (!result.ok) {
      warn(`  ! market trend ${metric}: ${result.error.code}`);
      continue;
    }

    const data = result.data;
    if (data.tables.length > 0) {
      trends.push({
        ...data,
        chartSeries:
          data.chartSeries.length > 0 ? data.chartSeries : derived.chartSeries.slice(0, 10),
      });
      continue;
    }

    trends.push({
      ...data,
      summaryParagraphs: [...data.summaryParagraphs, DERIVED_NOTE],
      tables: derived.tables,
      chartSeries: derived.chartSeries,
    });
  }

  return trends;
}

async function captureReports() {
  const result = await polite(() => getMarketReports(), "market reports");
  if (!result.ok) {
    warn(`  ! market reports: ${result.error.code}`);
    return [];
  }
  return result.data.map((report) => ({
    ...report,
    title: report.title,
    summary: report.summary,
  }));
}

async function captureAreaGuides() {
  const discovered = new Map();

  const index = await polite(() => getAreaGuidesIndex(), "area guides index");
  if (index.ok) {
    for (const guide of index.data) {
      discovered.set(guide.slug, guide);
    }
  } else {
    warn(`  ! area guides index: ${index.error.code}`);
  }

  const secondPage = await polite(
    () => fetchUpstream("/area-guides?page=2", { revalidate: REVALIDATE_SECONDS.areaGuides }),
    "area guides index page 2",
  );
  if (secondPage.ok) {
    try {
      const $ = loadSanitizedDocument(secondPage.data);
      for (const guide of parseAreaGuideIndex($)) {
        discovered.set(guide.slug, guide);
      }
    } catch {
      warn("  ! area guides page 2 could not be parsed");
    }
  }

  const slugs = [...discovered.keys()].slice(0, MAX_AREA_GUIDES);
  log(`  area guides discovered: ${discovered.size}, fetching ${slugs.length}`);

  const guides = [];
  await runPool(slugs, async (slug) => {
    const result = await polite(
      () => getAreaGuideDetail(slug.split("/")),
      `area guide ${slug}`,
    );
    if (!result.ok) {
      warn(`  ! area guide ${slug}: ${result.error.code}`);
      return;
    }
    const detail = result.data;
    if (detail.sections.length === 0) {
      return;
    }
    guides.push({
      ...detail,
      imageUrl: mediaProxyPath(detail.imageUrl),
      relatedListings: [],
    });
  });

  return guides;
}

/* ------------------------------------------------------------------ */
/* Homepage assembly                                                   */
/* ------------------------------------------------------------------ */

function categoryCountsFrom(records, captured) {
  if (captured.length > 0) {
    return captured;
  }
  return [
    { label: "For Sale", href: "/for-sale", countLabel: "Listings", iconKey: "home" },
    { label: "For Rent", href: "/for-rent", countLabel: "Listings", iconKey: "key" },
    { label: "Short Let", href: "/short-let", countLabel: "Listings", iconKey: "calendar" },
  ];
}

function buildHomepage(capturedHomepage, properties, agents) {
  const details = properties.map((record) => record.detail);
  const byNewest = [...details].sort((left, right) => {
    const leftTime = Date.parse(left.datePosted ?? "") || 0;
    const rightTime = Date.parse(right.datePosted ?? "") || 0;
    if (leftTime !== rightTime) {
      return rightTime - leftTime;
    }
    return Number(right.id) - Number(left.id);
  });

  const featured = details
    .filter(
      (detail) =>
        detail.category === "for-sale" &&
        detail.badges.some((badge) => /premium|featured|verified photos/i.test(badge)),
    )
    .slice(0, 9);
  const featuredIds = new Set(featured.map((detail) => detail.id));
  const featuredListings = [...featured];
  for (const detail of details) {
    if (featuredListings.length >= 9) {
      break;
    }
    if (!featuredIds.has(detail.id)) {
      featuredIds.add(detail.id);
      featuredListings.push(detail);
    }
  }

  const latestListings = [];
  for (const detail of byNewest) {
    if (latestListings.length >= 9) {
      break;
    }
    if (!featuredIds.has(detail.id)) {
      latestListings.push(detail);
    }
  }

  const localitiesByState = new Map();
  const countsByState = new Map();
  for (const detail of details) {
    if (!detail.state) {
      continue;
    }
    countsByState.set(detail.state, (countsByState.get(detail.state) ?? 0) + 1);
    if (detail.locality) {
      const key = detail.state;
      if (!localitiesByState.has(key)) {
        localitiesByState.set(key, new Map());
      }
      const bucket = localitiesByState.get(key);
      bucket.set(detail.locality, (bucket.get(detail.locality) ?? 0) + 1);
    }
  }

  const stateSlugByName = new Map(
    capturedHomepage.popularStates.map((state) => [state.name, state.slug]),
  );

  const popularStates = [];
  const seenStates = new Set();
  for (const detail of details) {
    const state = detail.state;
    if (!state || seenStates.has(state)) {
      continue;
    }
    seenStates.add(state);
    const slug =
      stateSlugByName.get(state) ??
      normalizeToken(state);
    const localityMap = localitiesByState.get(state) ?? new Map();
    const localities = [...localityMap.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 6)
      .map(([name]) => ({
        name,
        href: `/for-sale/${slug}/${normalizeToken(name)}`,
      }));
    popularStates.push({
      name: state,
      slug,
      href: `/for-sale/${slug}`,
      countLabel: `${countsByState.get(state) ?? 0} properties`,
      localities,
    });
  }
  popularStates.sort(
    (left, right) => (countsByState.get(right.name) ?? 0) - (countsByState.get(left.name) ?? 0),
  );

  const featuredAgents = agents
    .filter((agent) => agent.logoUrl && agent.location)
    .slice(0, 10)
    .map((agent) => ({
      id: agent.id,
      slug: agent.slug,
      role: agent.role,
      name: agent.name,
      logoUrl: agent.logoUrl,
      location: agent.location,
      verified: agent.verified,
      ...(agent.listingCountText ? { listingCountText: agent.listingCountText } : {}),
      ...(agent.summary ? { summary: agent.summary } : {}),
    }));

  return {
    categoryCounts: categoryCountsFrom(details, capturedHomepage.categoryCounts),
    featuredListings: featuredListings.map(toSummary),
    latestListings: latestListings.map(toSummary),
    popularStates: popularStates.slice(0, 8),
    featuredAgents,
    ...(capturedHomepage.stats ? { stats: capturedHomepage.stats } : {}),
  };
}

function scrubText(value) {
  return stripContactDetails(String(value ?? ""))
    .replace(/\[email\s*protected\]/gi, " ")
    .replace(/\b(?:mailto|tel):\S*/gi, " ")
    .replace(
      /\b(?:tel|telephone|phone|mobile|whatsapp|email|e-mail)\s*[:：]/gi,
      " ",
    )
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Final text pass over every committed string that ships to the browser.
 * Removes phone numbers, emails, share links and raw URLs (`D-006` + `D-010`)
 * from records captured before this guard existed, and from live captures.
 */
function scrubPropertyRecord(record) {
  const detail = record.detail;
  const agent = detail.agent
    ? {
        ...detail.agent,
        name: scrubText(detail.agent.name),
        ...(detail.agent.officeLocation
          ? { officeLocation: scrubText(detail.agent.officeLocation) }
          : {}),
      }
    : null;
  const cleanedDescription = detail.fullDescription.map(scrubText).filter(Boolean);
  const images = detail.galleryImages.slice(0, 12);
  const thumbnail = detail.thumbnailUrl ?? images[0] ?? null;
  return {
    ...record,
    detail: {
      ...detail,
      title: scrubText(detail.title),
      locationText: scrubText(detail.locationText),
      thumbnailUrl: thumbnail,
      galleryImages: images,
      photoCount: images.length,
      ...(detail.shortDescription
        ? { shortDescription: scrubText(detail.shortDescription) }
        : {}),
      ...(detail.agentName ? { agentName: scrubText(detail.agentName) } : {}),
      fullDescription:
        cleanedDescription.length > 0
          ? cleanedDescription.slice(0, 3)
          : [scrubText(detail.title)],
      amenities: detail.amenities.map(scrubText).filter(Boolean).slice(0, 20),
      specifications: detail.specifications
        .slice(0, 12)
        .map((entry) => ({
          label: entry.label,
          value: scrubText(entry.value),
        })),
      agent,
      areaGuideSummary: detail.areaGuideSummary
        ? {
            areaName: scrubText(detail.areaGuideSummary.areaName),
            sections: detail.areaGuideSummary.sections.map((section) => ({
              title: scrubText(section.title),
              body: scrubText(section.body),
            })),
          }
        : detail.areaGuideSummary,
    },
  };
}

function scrubPeople(people) {
  return {
    ...people,
    records: people.records.map((record) => {
      const about = record.about.map(scrubText).filter(Boolean);
      if (about.length === 0) {
        /* Profiles upstream publishes without an "about" block still need one
           honest paragraph, built only from captured metadata. */
        const roleLabel =
          record.role === "developer" ? "property developer" : "real estate agent";
        const parts = [
          `${scrubText(record.name)} is listed in the ChrisHomes ${roleLabel} directory.`,
        ];
        if (record.location) {
          parts.push(`Office location: ${scrubText(record.location)}.`);
        }
        if (record.summary) {
          parts.push(`${scrubText(record.summary)}.`);
        }
        about.push(parts.join(" "));
      }
      return {
        ...record,
        name: scrubText(record.name),
        location: scrubText(record.location),
        logoUrl: mediaProxyPath(record.logoUrl),
        ...(record.summary ? { summary: scrubText(record.summary) } : {}),
        about,
        activeListings: record.activeListings.map(scrubListing),
      };
    }),
    directory: {
      ...people.directory,
      featured: people.directory.featured.map((summary) => ({
        ...summary,
        name: scrubText(summary.name),
        location: scrubText(summary.location),
        logoUrl: mediaProxyPath(summary.logoUrl),
        ...(summary.summary ? { summary: scrubText(summary.summary) } : {}),
      })),
    },
  };
}

function scrubListing(listing) {
  return {
    ...listing,
    title: scrubText(listing.title),
    locationText: scrubText(listing.locationText),
    thumbnailUrl: mediaProxyPath(listing.thumbnailUrl),
    ...(listing.shortDescription
      ? { shortDescription: scrubText(listing.shortDescription) }
      : {}),
    ...(listing.agentName ? { agentName: scrubText(listing.agentName) } : {}),
  };
}

function scrubGuide(guide) {
  return {
    ...guide,
    name: scrubText(guide.name),
    excerpt: scrubText(guide.excerpt),
    sections: guide.sections.map((section) => ({
      title: scrubText(section.title),
      body: scrubText(section.body),
    })),
    relatedListings: guide.relatedListings.map(scrubListing),
  };
}

function scrubTrend(trend) {
  return {
    ...trend,
    summaryParagraphs: trend.summaryParagraphs.map(scrubText).filter(Boolean),
    tables: trend.tables.map((table) => ({
      ...table,
      caption: scrubText(table.caption),
      rows: table.rows.map((row) => row.map(scrubText)),
    })),
    chartSeries: trend.chartSeries.map((point) => ({
      ...point,
      label: scrubText(point.label),
      ...(point.category ? { category: scrubText(point.category) } : {}),
    })),
  };
}

function scrubHomepage(homepageData) {
  return {
    ...homepageData,
    featuredListings: homepageData.featuredListings.map(scrubListing),
    latestListings: homepageData.latestListings.map(scrubListing),
    popularStates: homepageData.popularStates.map((state) => ({
      ...state,
      name: scrubText(state.name),
      localities: state.localities.map((locality) => ({
        ...locality,
        name: scrubText(locality.name),
      })),
      ...(state.countLabel ? { countLabel: scrubText(state.countLabel) } : {}),
    })),
    featuredAgents: homepageData.featuredAgents.map((agent) => ({
      ...agent,
      name: scrubText(agent.name),
      location: scrubText(agent.location),
      logoUrl: mediaProxyPath(agent.logoUrl),
      ...(agent.summary ? { summary: scrubText(agent.summary) } : {}),
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Main                                                               */
/* ------------------------------------------------------------------ */

/** Reads previously captured chunks (resume), tolerating a missing manifest. */
async function readExistingProperties() {
  const manifest = await readJson(path.join(CATALOG_DIR, "properties.json"), null);
  if (!manifest || !Array.isArray(manifest.chunks)) {
    return [];
  }

  const records = [];
  const seen = new Set();
  for (const name of manifest.chunks) {
    const chunk = await readJson(
      path.join(CATALOG_DIR, "properties", `${name}.json`),
      [],
    );
    if (!Array.isArray(chunk)) {
      continue;
    }
    for (const record of chunk) {
      const id = record?.detail?.id;
      if (!id || seen.has(id)) {
        continue;
      }
      seen.add(id);
      records.push(record);
    }
  }
  return records;
}

async function main() {
  resetUpstreamCooldown();
  log("ChrisHomes catalog capture — live parsers, /media paths, zero NPC hosts");

  const existingProperties = await readExistingProperties();
  const existingAgents = await readJson(path.join(CATALOG_DIR, "agents.json"), {
    records: [],
    directory: { heading: "Estate Agents", totalCount: 0, states: [], featured: [] },
  });
  const existingDevelopers = await readJson(path.join(CATALOG_DIR, "developers.json"), {
    records: [],
    directory: { heading: "Property Developers", totalCount: 0, states: [], featured: [] },
  });

  log("\n== Homepage ==");
  const homepageResult = await polite(() => getHomepageData(), "homepage");
  const capturedHomepage = homepageResult.ok
    ? homepageResult.data
    : { categoryCounts: [], featuredListings: [], latestListings: [], popularStates: [], featuredAgents: [] };
  if (!homepageResult.ok) {
    warn(`  ! homepage: ${homepageResult.error.code}`);
  } else {
    log(`  stats ${capturedHomepage.stats?.length ?? 0}, categories ${capturedHomepage.categoryCounts.length}, states ${capturedHomepage.popularStates.length}`);
  }

  log("\n== Agents ==");
  const agents = await capturePeople({
    role: "agent",
    directoryLoader: getAgentsDirectory,
    profileLoader: getAgentProfile,
    maxRecords: MAX_AGENTS,
    existing: existingAgents,
  });

  log("\n== Developers ==");
  const developers = await capturePeople({
    role: "developer",
    directoryLoader: getDevelopersDirectory,
    profileLoader: getDeveloperProfile,
    maxRecords: MAX_DEVELOPERS,
    existing: existingDevelopers,
  });

  log("\n== Properties ==");
  const accepted = await captureProperties(existingProperties);

  const referencedAgents = new Map();
  for (const record of accepted) {
    const slug = record.detail.agent?.slug;
    if (slug) {
      referencedAgents.set(slug, (referencedAgents.get(slug) ?? 0) + 1);
    }
  }

  log(`\n== Link ${referencedAgents.size} property agents ==`);
  const knownAgents = new Set(agents.records.map((record) => record.slug));
  const knownDevelopers = new Set(developers.records.map((record) => record.slug));
  const missing = [...referencedAgents.entries()]
    .filter(([slug]) => !knownAgents.has(slug) && !knownDevelopers.has(slug))
    .sort((left, right) => right[1] - left[1])
    .map(([slug]) => slug);
  log(`  referenced: ${referencedAgents.size}, known: ${knownAgents.size + knownDevelopers.size}, missing: ${missing.length}`);

  let extraCaptured = 0;
  for (const slug of missing) {
    if (extraCaptured >= MAX_EXTRA_AGENT_PROFILES) {
      warn(`  ! extra agent profile cap reached (${MAX_EXTRA_AGENT_PROFILES})`);
      break;
    }
    if (Date.now() - START_TIME > AGENT_BUDGET_MS) {
      warn("  ! agent budget reached; remaining listings will be dropped as unlinked");
      break;
    }

    const asAgent = await polite(() => getAgentProfile(slug), `extra agent ${slug}`);
    if (asAgent.ok) {
      agents.records.push(scrubPerson(asAgent.data));
      knownAgents.add(slug);
      extraCaptured += 1;
      continue;
    }

    const asDeveloper = await polite(() => getDeveloperProfile(slug), `extra developer ${slug}`);
    if (asDeveloper.ok) {
      developers.records.push(scrubPerson(asDeveloper.data));
      knownDevelopers.add(slug);
      extraCaptured += 1;
      continue;
    }

    warn(`  ! could not capture profile ${slug}`);
  }

  const linked = [];
  let droppedUnlinked = 0;
  for (const record of accepted) {
    const slug = record.detail.agent?.slug;
    if (slug && (knownAgents.has(slug) || knownDevelopers.has(slug))) {
      linked.push(record);
    } else {
      droppedUnlinked += 1;
    }
  }

  /* Trim each category:type bucket to its target (round-robin order preserved). */
  const byTarget = new Map();
  for (const record of linked) {
    const key = targetKeyFor(record.detail.slug, record.detail.category);
    if (!key || !TARGETS[key]) {
      continue;
    }
    if (!byTarget.has(key)) {
      byTarget.set(key, []);
    }
    const bucket = byTarget.get(key);
    if (bucket.length < TARGETS[key]) {
      bucket.push(record);
    }
  }

  const properties = [...byTarget.values()]
    .flat()
    .filter((record) => isComplete(record.detail));
  log(
    `  linked ${linked.length} properties (dropped unlinked: ${droppedUnlinked})`,
  );
  for (const key of Object.keys(TARGETS)) {
    log(`  final ${key}: ${byTarget.get(key)?.length ?? 0}/${TARGETS[key]}`);
  }

  const propertyByAgent = new Map();
  for (const record of properties) {
    const slug = record.detail.agent?.slug;
    if (!slug) {
      continue;
    }
    const bucket = propertyByAgent.get(slug) ?? [];
    bucket.push(record.detail);
    propertyByAgent.set(slug, bucket);
  }

  const finalizePeople = (people) => {
    const records = people.records
      .map((record) => {
        const listings = (propertyByAgent.get(record.slug) ?? [])
          .slice(0, MAX_ACTIVE_LISTINGS)
          .map(toSummary);
        const next = { ...record, activeListings: listings, readOnly: true };
        if (listings.length > 0) {
          next.listingCountText = `${listings.length} listings`;
        } else {
          delete next.listingCountText;
        }
        return next;
      })
      .sort((left, right) => right.activeListings.length - left.activeListings.length);
    return { records, directory: people.directory };
  };

  const finalAgents = finalizePeople(agents);
  const finalDevelopers = finalizePeople(developers);

  log("\n== Market trends ==");
  const trends = await captureTrends(properties);
  log(`  captured ${trends.length} metrics`);

  log("\n== Market reports ==");
  const reports = await captureReports();
  log(`  captured ${reports.length} reports`);

  log("\n== Area guides ==");
  const guides = await captureAreaGuides();
  log(`  captured ${guides.length} guides`);

  log("\n== Homepage assembly ==");
  const homepage = buildHomepage(capturedHomepage, properties, [
    ...finalAgents.records,
    ...finalDevelopers.records,
  ]);

  const reserveTags = (record) => toCatalogRecord(record.detail);
  const safeProperties = properties.map((record) => scrubPropertyRecord(reserveTags(record)));
  const safeAgents = scrubPeople(finalAgents);
  const safeDevelopers = scrubPeople(finalDevelopers);
  const safeHomepage = scrubHomepage(homepage);
  const safeTrends = trends.map(scrubTrend);
  const safeReports = reports.map((report) => ({
    ...report,
    title: scrubText(report.title),
    summary: scrubText(report.summary),
    ...(report.periodLabel ? { periodLabel: scrubText(report.periodLabel) } : {}),
  }));
  const safeGuides = guides.map(scrubGuide);

  await writePropertyChunks(safeProperties);
  await writeJson(path.join(CATALOG_DIR, "homepage.json"), safeHomepage);
  await writeJson(path.join(CATALOG_DIR, "agents.json"), safeAgents);
  await writeJson(path.join(CATALOG_DIR, "developers.json"), safeDevelopers);
  await writeJson(path.join(CATALOG_DIR, "market-trends.json"), { trends: safeTrends });
  await writeJson(path.join(CATALOG_DIR, "market-reports.json"), safeReports);
  await writeJson(path.join(CATALOG_DIR, "area-guides.json"), safeGuides);

  const capturedAt = new Date().toISOString();
  await writeJson(path.join(CATALOG_DIR, "meta.json"), {
    capturedAt,
    counts: {
      properties: safeProperties.length,
      agents: safeAgents.records.length,
      developers: safeDevelopers.records.length,
      marketTrends: safeTrends.length,
      marketReports: safeReports.length,
      areaGuides: safeGuides.length,
    },
  });

  const categories = new Set(properties.map((record) => record.detail.category));
  const types = new Set(
    properties.map((record) => routeSegments(record.detail).type ?? "untyped"),
  );
  const states = new Set(properties.map((record) => record.detail.state).filter(Boolean));

  log("\n== Summary ==");
  log(`  requests: ${requestCount}`);
  log(`  elapsed: ${Math.round((Date.now() - START_TIME) / 1000)}s`);
  const saleCount = properties.filter((record) => record.detail.category === "for-sale").length;
  const rentCount = properties.filter((record) => record.detail.category === "for-rent").length;
  const shortCount = properties.filter((record) => record.detail.category === "short-let").length;
  log(`  properties: ${properties.length} (sale ${saleCount}, rent ${rentCount}, short ${shortCount})`);

  const typeCounts = {};
  const subtypeCounts = {};
  const stateCounts = {};
  const localitySet = new Set();
  for (const record of properties) {
    const route = routeSegments(record.detail);
    const typeKey = `${record.detail.category}:${route.type ?? "untyped"}`;
    typeCounts[typeKey] = (typeCounts[typeKey] ?? 0) + 1;
    if (record.subtype) {
      subtypeCounts[record.subtype] = (subtypeCounts[record.subtype] ?? 0) + 1;
    }
    if (record.detail.state) {
      stateCounts[record.detail.state] = (stateCounts[record.detail.state] ?? 0) + 1;
    }
    if (record.detail.locality) {
      localitySet.add(`${record.detail.state ?? ""}/${record.detail.locality}`);
    }
  }

  log(`  categories: ${[...categories].join(", ")}`);
  log(`  types: ${[...types].sort().join(", ")}`);
  log(`  type counts: ${Object.entries(typeCounts).sort().map(([key, value]) => `${key}=${value}`).join(", ")}`);
  log(`  subtypes: ${Object.entries(subtypeCounts).sort((left, right) => right[1] - left[1]).map(([key, value]) => `${key}=${value}`).join(", ")}`);
  log(`  states: ${states.size} — ${Object.entries(stateCounts).sort((left, right) => right[1] - left[1]).map(([key, value]) => `${key}=${value}`).join(", ")}`);
  log(`  localities: ${localitySet.size}`);
  log(`  agents: ${finalAgents.records.length}, developers: ${finalDevelopers.records.length}`);
  log(`  trends: ${trends.length}, reports: ${reports.length}, guides: ${guides.length}`);

  const chunkFiles = [];
  for (const category of LISTING_CATEGORIES) {
    const count = CHUNK_COUNTS[category];
    for (let index = 0; index < count; index += 1) {
      const name = category === "short-let" ? "short-let" : `${category}-${index + 1}`;
      const file = path.join(CATALOG_DIR, "properties", `${name}.json`);
      const { statSync } = await import("node:fs");
      chunkFiles.push(`${name}.json=${(statSync(file).size / 1024).toFixed(1)}KB`);
    }
  }
  log(`  chunks: ${chunkFiles.join(", ")}`);

  const misses = [];
  if (properties.length < 900) misses.push(`properties ${properties.length} < 900`);
  if (saleCount < 400) misses.push(`for-sale ${saleCount} < 400`);
  if (rentCount < 300) misses.push(`for-rent ${rentCount} < 300`);
  if (shortCount < 150) misses.push(`short-let ${shortCount} < 150`);
  if (finalAgents.records.length < 150) misses.push(`agents ${finalAgents.records.length} < 150`);
  if (finalDevelopers.records.length < 40) misses.push(`developers ${finalDevelopers.records.length} < 40`);
  if (trends.length < 5) misses.push(`trends ${trends.length} < 5`);
  if (guides.length < 15) misses.push(`guides ${guides.length} < 15`);
  if (states.size < 15) misses.push(`states ${states.size} < 15`);
  if (localitySet.size < 100) misses.push(`localities ${localitySet.size} < 100`);

  if (misses.length > 0) {
    warn(`\n!! targets missed: ${misses.join("; ")}`);
  } else {
    log("\nAll coverage targets met.");
  }
}

main().catch((error) => {
  warn(`\nCapture aborted: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
