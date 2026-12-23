export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    message: string,
    code = "APP_ERROR",
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export const badRequest = (message = "Bad request", details?: unknown) =>
  new AppError(400, message, "BAD_REQUEST", details);

export const unauthorized = (message = "Authentication required") =>
  new AppError(401, message, "UNAUTHORIZED");

export const forbidden = (message = "Forbidden", code = "FORBIDDEN") =>
  new AppError(403, message, code);

export const notFound = (message = "Resource not found") =>
  new AppError(404, message, "NOT_FOUND");

export const conflict = (message = "Resource conflict") =>
  new AppError(409, message, "CONFLICT");

export const internalError = (
  message = "Internal server error",
  code = "INTERNAL_SERVER_ERROR"
) => new AppError(500, message, code);
