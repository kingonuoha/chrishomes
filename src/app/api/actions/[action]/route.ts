import type { ApiFailure } from "@/types/property";

const ACTION_ERROR: ApiFailure = {
  ok: false,
  error: {
    code: "ACTION_UNAVAILABLE",
    message: "An error occurred. Please try again later.",
    retryable: false,
  },
};

interface ActionsContext {
  params: Promise<{ action: string }>;
}

async function respondUnavailable(request: Request, context: ActionsContext): Promise<Response> {
  void request;
  await context.params;
  return Response.json(ACTION_ERROR, { status: 503 });
}

export const GET = respondUnavailable;
export const POST = respondUnavailable;
export const PUT = respondUnavailable;
export const PATCH = respondUnavailable;
export const DELETE = respondUnavailable;
