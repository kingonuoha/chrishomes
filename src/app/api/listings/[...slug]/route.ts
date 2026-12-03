import { apiResponse } from "@/lib/npc/http";
import { getPropertyDetail } from "@/lib/npc/parsers/detail";

interface ListingsContext {
  params: Promise<{ slug: string[] }>;
}

export async function GET(
  _request: Request,
  context: ListingsContext,
): Promise<Response> {
  const { slug } = await context.params;
  const result = await getPropertyDetail(slug);
  return apiResponse(result);
}
