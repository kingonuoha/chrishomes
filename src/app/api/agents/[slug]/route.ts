import { apiResponse } from "@/lib/npc/http";
import { getAgentProfile } from "@/lib/npc/parsers/agents";

interface AgentProfileContext {
  params: Promise<{ slug: string }>;
}

export async function GET(
  _request: Request,
  context: AgentProfileContext,
): Promise<Response> {
  const { slug } = await context.params;
  return apiResponse(await getAgentProfile(slug));
}
