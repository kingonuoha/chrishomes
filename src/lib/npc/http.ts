import type { ApiErrorCode, ApiFailure, ApiResult } from "@/types/property";

const FAILURE_STATUS: Record<ApiErrorCode, number> = {
  INVALID_QUERY: 400,
  NOT_FOUND: 404,
  UPSTREAM_TIMEOUT: 504,
  UPSTREAM_UNAVAILABLE: 502,
  PARSE_ERROR: 502,
  PAYMENT_UNAVAILABLE: 503,
  ACTION_UNAVAILABLE: 503,
};

export function failureStatus(code: ApiErrorCode): number {
  return FAILURE_STATUS[code];
}

export function apiResponse<T>(result: ApiResult<T>): Response {
  return Response.json(result, {
    status: result.ok ? 200 : failureStatus(result.error.code),
  });
}

export function invalidQuery(message: string): ApiFailure {
  return {
    ok: false,
    error: { code: "INVALID_QUERY", message, retryable: false },
  };
}
