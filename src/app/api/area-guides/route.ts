import { apiResponse } from "@/lib/npc/http";
import { getAreaGuidesIndex } from "@/lib/npc/parsers/area-guides";

export async function GET(): Promise<Response> {
  return apiResponse(await getAreaGuidesIndex());
}
