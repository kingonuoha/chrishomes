import { apiResponse } from "@/lib/npc/http";
import { getMarketReports } from "@/lib/npc/parsers/market-trends";

export async function GET(): Promise<Response> {
  return apiResponse(await getMarketReports());
}
