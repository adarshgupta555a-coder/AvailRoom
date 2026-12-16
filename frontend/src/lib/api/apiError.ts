import axios from "axios";
import type { ApiErrorResponse } from "@/types/api";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    code = "REQUEST_FAILED",
    details?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function parseApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    const message =
      body?.message ||
      body?.error?.message ||
      (status === 0
        ? "Unable to reach the server. Please check your connection."
        : error.message || "An unexpected error occurred");
    const code =
      body?.code ||
      body?.error?.code ||
      (status === 401 ? "UNAUTHORIZED" : "API_ERROR");
    const details = body?.details ?? body?.error?.details;
    return new ApiClientError(message, status, code, details);
  }

  if (error instanceof Error) {
    return new ApiClientError(error.message, 500, "UNEXPECTED_ERROR");
  }

  return new ApiClientError("An unexpected error occurred", 500, "UNKNOWN_ERROR");
}
