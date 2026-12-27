import type { ErrorRequestHandler, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { ZodError } from "zod";
import type { AppLogger } from "../config/logger.js";
import { AppError, notFound } from "../errors/appError.js";
import { Prisma } from "../generated/prisma/client.js";
import { translateError, type SupportedLang } from "../i18n/index.js";

const APP_ERROR_MESSAGE_KEYS: Record<string, string> = {
  "Authentication required": "authRequired",
  Forbidden: "forbidden",
  "Bad request": "badRequest",
  "Resource not found": "notFound",
  "Resource conflict": "conflict",
  "Internal server error": "internalServerError",
  "Invalid credentials": "invalidCredentials",
  "Invalid mobile number/email or password": "invalidCredentials",
  "Tenant portal access is disabled": "tenantPortalDisabled",
  "Your account has been suspended. Please contact support.":
    "accountSuspended",
  "Too many requests, please try again later": "tooManyRequests",
};

const localizeAppErrorMessage = (
  err: AppError,
  lang: SupportedLang | undefined
): string => {
  if (!lang || lang === "en") return err.message;
  const mappedKey = APP_ERROR_MESSAGE_KEYS[err.message];
  if (mappedKey) {
    return translateError(lang, mappedKey, err.message);
  }
  if (err.code === "ACCESS_REVOKED") {
    return translateError(lang, "tenantPortalDisabled", err.message);
  }
  if (err.code === "ACCOUNT_SUSPENDED") {
    return translateError(lang, "accountSuspended", err.message);
  }
  return err.message;
};

/**
 * Catch-all 404 middleware forwarding unmatched routes to the error handler.
 */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(notFound(`Route ${req.method} ${req.originalUrl} not found`));
};

/**
 * Centralized catch-all error handling middleware factory.
 */
export const createErrorHandler = (
  isProduction = process.env.NODE_ENV === "production",
  logger?: AppLogger
): ErrorRequestHandler => {
  return (err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        success: false,
        message: localizeAppErrorMessage(err, req.lang),
        code: err.code,
        ...(err.details !== undefined ? { details: err.details } : {}),
      });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: translateError(req.lang, "validationFailed", "Validation failed"),
        code: "VALIDATION_ERROR",
        details: err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        message: translateError(req.lang, "tokenExpired", "Token expired"),
        code: "TOKEN_EXPIRED",
      });
      return;
    }

    if (err instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        message: translateError(req.lang, "invalidToken", "Invalid token"),
        code: "INVALID_TOKEN",
      });
      return;
    }

    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (
        err.code === "P2002" ||
        err.code === "P2004" ||
        err.code === "P2034"
      ) {
        res.status(409).json({
          success: false,
          message:
            err.code === "P2034"
              ? translateError(
                  req.lang,
                  "concurrentConflict",
                  "Concurrent request conflict, please retry"
                )
              : err.code === "P2004"
                ? translateError(
                    req.lang,
                    "constraintConflict",
                    "Database constraint conflict"
                  )
                : translateError(
                    req.lang,
                    "recordAlreadyExists",
                    "Record already exists"
                  ),
          code: "CONFLICT",
        });
        return;
      }
      if (err.code === "P2025") {
        res.status(404).json({
          success: false,
          message: translateError(req.lang, "recordNotFound", "Record not found"),
          code: "NOT_FOUND",
        });
        return;
      }
      if (err.code === "P2022" || err.code === "P2010") {
        if (logger) {
          logger.error(
            {
              err,
              prismaCode: err.code,
              method: req.method,
              path: req.originalUrl,
            },
            "Database schema/query error"
          );
        }
        res.status(500).json({
          success: false,
          message: isProduction
            ? translateError(
                req.lang,
                "databaseSchemaError",
                "Database schema error"
              )
            : `Database schema out of sync (${err.code}); run prisma migrate deploy`,
          code: "DATABASE_SCHEMA_ERROR",
        });
        return;
      }
    }

    if (
      err instanceof SyntaxError &&
      "status" in err &&
      (err as { status?: unknown }).status === 400
    ) {
      res.status(400).json({
        success: false,
        message: translateError(
          req.lang,
          "invalidJsonBody",
          "Invalid JSON payload"
        ),
        code: "INVALID_JSON",
      });
      return;
    }

    if (
      err instanceof Error &&
      (err as { type?: unknown }).type === "entity.too.large"
    ) {
      res.status(413).json({
        success: false,
        message: "Request body is too large",
        code: "PAYLOAD_TOO_LARGE",
      });
      return;
    }

    if (logger) {
      logger.error(
        {
          err,
          method: req.method,
          path: req.originalUrl,
        },
        "Unhandled error"
      );
    } else {
      console.error("Unhandled error:", err);
    }

    res.status(500).json({
      success: false,
      message: isProduction
        ? translateError(
            req.lang,
            "internalServerError",
            "Internal server error"
          )
        : err instanceof Error
          ? err.message
          : translateError(
              req.lang,
              "internalServerError",
              "Internal server error"
            ),
      code: "INTERNAL_SERVER_ERROR",
    });
  };
};
