import { apiResponse } from "@/lib/npc/http";
import { getMarketTrends } from "@/lib/npc/parsers/market-trends";

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const metric = searchParams.get("metric")?.trim();
  return apiResponse(await getMarketTrends(metric || undefined));
}
