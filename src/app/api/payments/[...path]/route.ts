import type { ApiFailure } from "@/types/property";

const PAYMENT_ERROR: ApiFailure = {
  ok: false,
  error: {
    code: "PAYMENT_UNAVAILABLE",
    message: "An error occurred. Online payments are currently unavailable. Please try again later.",
    retryable: false,
  },
};

interface PaymentsContext {
  params: Promise<{ path: string[] }>;
}

async function respondUnavailable(request: Request, context: PaymentsContext): Promise<Response> {
  void request;
  await context.params;
  return Response.json(PAYMENT_ERROR, { status: 503 });
}

export const GET = respondUnavailable;
export const POST = respondUnavailable;
export const PUT = respondUnavailable;
export const PATCH = respondUnavailable;
export const DELETE = respondUnavailable;
