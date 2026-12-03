import type {
  AgentDirectoryResponse,
  AgentDetail,
  AgentSummary,
  ApiResult,
  DirectoryQuery,
} from "@/types/property";
import {
  getAgentProfile,
  getAgentsDirectory,
  getDeveloperProfile,
  getDevelopersDirectory,
} from "@/lib/npc/parsers/agents";
import { isStateSlug } from "@/lib/npc/locations";
import { readString, type SearchQueryRecord } from "@/components/search/search-params";
import { DIRECTORY_COPY, type DirectoryKind } from "./directory-copy";

export type { DirectoryKind } from "./directory-copy";
export type { DirectoryQuery } from "@/types/property";
export { directoryCopy, directoryIntro, profileHref } from "./directory-copy";

export interface DirectoryOverrides {
  q?: string | null;
  state?: string | null;
  page?: number | null;
}

export function getDirectory(
  kind: DirectoryKind,
  query: DirectoryQuery,
): Promise<ApiResult<AgentDirectoryResponse>> {
  return kind === "agents" ? getAgentsDirectory(query) : getDevelopersDirectory(query);
}

export function getDirectoryProfile(
  kind: DirectoryKind,
  slug: string,
): Promise<ApiResult<AgentDetail>> {
  return kind === "agents" ? getAgentProfile(slug) : getDeveloperProfile(slug);
}

const MAX_QUERY_LENGTH = 80;
const MAX_STATE_LENGTH = 60;
const MAX_PAGE = 10_000;

/** Sanitises directory search params before they reach the live loaders. */
export function readDirectoryQuery(query: SearchQueryRecord): DirectoryQuery {
  const q = readString(query.q)?.slice(0, MAX_QUERY_LENGTH);

  const rawState = readString(query.state)?.toLowerCase();
  const state =
    rawState && rawState.length <= MAX_STATE_LENGTH && isStateSlug(rawState)
      ? rawState
      : undefined;

  const rawPage = readString(query.page);
  const parsedPage = rawPage ? Number(rawPage) : Number.NaN;
  const page =
    Number.isInteger(parsedPage) && parsedPage >= 2 && parsedPage <= MAX_PAGE
      ? parsedPage
      : undefined;

  return { q, state, page };
}

/** Builds a clean directory URL; `null` removes a parameter and resets the page. */
export function directoryHref(
  kind: DirectoryKind,
  base: DirectoryQuery,
  overrides: DirectoryOverrides = {},
): string {
  const has = (key: keyof DirectoryOverrides) =>
    Object.prototype.hasOwnProperty.call(overrides, key);

  const next: DirectoryQuery = {
    q: has("q") ? (overrides.q ?? undefined) : base.q,
    state: has("state") ? (overrides.state ?? undefined) : base.state,
    /* Filter changes always restart at page 1 unless the caller set a page explicitly. */
    page: has("page") ? (overrides.page ?? undefined) : undefined,
  };

  const search = new URLSearchParams();
  if (next.q) search.set("q", next.q);
  if (next.state) search.set("state", next.state);
  if (next.page !== undefined && next.page > 1) search.set("page", String(next.page));

  const query = search.toString();
  return query ? `${DIRECTORY_COPY[kind].path}?${query}` : DIRECTORY_COPY[kind].path;
}

export interface AgentExtras {
  activeIn: string[];
  yearsOn: string | null;
  memberSince: string | null;
  coverage: string | null;
}

const MAX_ACTIVE_IN = 8;
const TENURE_PATTERN = /^(\d{1,2})\s*yrs?\s+on\s+.+$/i;
const MEMBER_SINCE_PATTERN = /member since\s+(.+)$/i;
const ACTIVE_IN_PATTERN = /\bactive in:?\s+(.+)$/i;
const COVERAGE_PATTERN = /(\d[\d,]*\s+areas?\s+covered)\b/i;

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, MAX_ACTIVE_IN);
}

function tenureLabel(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return `${Math.trunc(value)} yrs on ChrisHomes`;
  }
  if (typeof value === "string") {
    const match = value.trim().match(TENURE_PATTERN);
    if (match) return `${match[1]} yrs on ChrisHomes`;
  }
  return null;
}

function activeAreas(value: string): string[] {
  const match = ACTIVE_IN_PATTERN.exec(value);
  if (!match) return [];
  return match[1]
    .split(",")
    .map((area) => area.replace(/[·|]+$/, "").trim())
    .filter(Boolean)
    .slice(0, MAX_ACTIVE_IN);
}

/**
 * The live loader packs the reference card metadata ("6 yrs on ChrisHomes ·
 * Active in Lekki, Ikoyi") into `summary`. Optional dedicated fields are also
 * read defensively so the card keeps working if the contract gains them.
 */
export function readAgentExtras(agent: AgentSummary): AgentExtras {
  const extra = agent as AgentSummary & {
    activeIn?: unknown;
    yearsOn?: unknown;
    memberSince?: unknown;
  };

  const summary = agent.summary ?? "";
  const summaryMemberSince = summary.match(MEMBER_SINCE_PATTERN)?.[1]?.trim() ?? null;
  const memberSinceValue =
    typeof extra.memberSince === "string" && extra.memberSince.trim()
      ? extra.memberSince.trim().replace(/^member since\s+/i, "")
      : summaryMemberSince;
  const explicitAreas = stringList(extra.activeIn);

  return {
    activeIn: explicitAreas.length > 0 ? explicitAreas : activeAreas(summary),
    yearsOn: tenureLabel(extra.yearsOn) ?? tenureLabel(summary),
    memberSince: memberSinceValue || null,
    coverage: summary.match(COVERAGE_PATTERN)?.[1]?.trim() ?? null,
  };
}
