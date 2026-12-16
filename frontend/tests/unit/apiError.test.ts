import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { parseApiError } from "@/lib/api/apiError";

describe("parseApiError", () => {
  it("extracts flat backend error fields returned by Express errorHandler", () => {
    const axiosError = new AxiosError(
      "Request failed with status code 401",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 401,
        statusText: "Unauthorized",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          success: false,
          message: "Invalid credentials",
          code: "UNAUTHORIZED",
        },
      }
    );

    const parsed = parseApiError(axiosError);
    expect(parsed.status).toBe(401);
    expect(parsed.code).toBe("UNAUTHORIZED");
    expect(parsed.message).toBe("Invalid credentials");
  });

  it("also supports nested error envelope if returned", () => {
    const axiosError = new AxiosError(
      "Request failed with status code 400",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 400,
        statusText: "Bad Request",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          success: false,
          error: {
            message: "Validation failed",
            code: "VALIDATION_ERROR",
          },
        },
      }
    );

    const parsed = parseApiError(axiosError);
    expect(parsed.status).toBe(400);
    expect(parsed.code).toBe("VALIDATION_ERROR");
    expect(parsed.message).toBe("Validation failed");
  });
});
