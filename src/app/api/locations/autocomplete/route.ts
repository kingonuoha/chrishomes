import type { LocalSuccess } from "@/types/property";
import { searchLocations } from "@/lib/npc/locations";
import { invalidQuery } from "@/lib/npc/http";

interface AutocompleteData {
  suggestions: ReturnType<typeof searchLocations>;
  query: string;
}

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query) {
    return Response.json(invalidQuery("A search query is required."), { status: 400 });
  }

  const payload: LocalSuccess<AutocompleteData> = {
    ok: true,
    data: {
      suggestions: searchLocations(query),
      query,
    },
  };

  return Response.json(payload, {
    headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" },
  });
}
