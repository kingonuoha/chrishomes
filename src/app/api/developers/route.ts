import type { DirectoryQuery } from "@/types/property";
import { apiResponse, invalidQuery } from "@/lib/npc/http";
import { getDevelopersDirectory } from "@/lib/npc/parsers/agents";

function readPage(searchParams: URLSearchParams): number | undefined | null {
  const raw = searchParams.get("page");
  if (raw === null || raw.trim() === "") {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 1) {
    return null;
  }
  return value;
}

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const params: DirectoryQuery = {};

  const q = searchParams.get("q")?.trim();
  if (q) {
    params.q = q;
  }

  const state = searchParams.get("state")?.trim();
  if (state) {
    params.state = state;
  }

  const page = readPage(searchParams);
  if (page === null) {
    return apiResponse(invalidQuery('Invalid numeric value for "page".'));
  }
  if (page !== undefined) {
    params.page = page;
  }

  return apiResponse(await getDevelopersDirectory(params));
}
