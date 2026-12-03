import { apiResponse } from "@/lib/npc/http";
import { getDeveloperProfile } from "@/lib/npc/parsers/agents";

interface DeveloperProfileContext {
  params: Promise<{ slug: string }>;
}

export async function GET(
  _request: Request,
  context: DeveloperProfileContext,
): Promise<Response> {
  const { slug } = await context.params;
  return apiResponse(await getDeveloperProfile(slug));
}
