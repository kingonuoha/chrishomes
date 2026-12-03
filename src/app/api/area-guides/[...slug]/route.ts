import { apiResponse } from "@/lib/npc/http";
import { getAreaGuideDetail } from "@/lib/npc/parsers/area-guides";

interface AreaGuideContext {
  params: Promise<{ slug: string[] }>;
}

export async function GET(
  _request: Request,
  context: AreaGuideContext,
): Promise<Response> {
  const { slug } = await context.params;
  return apiResponse(await getAreaGuideDetail(slug));
}
