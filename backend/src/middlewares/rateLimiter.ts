import type { Request, RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";

export interface RateLimiterOptions {
  windowMs?: number | undefined;
  max?: number | undefined;
  message?: string | undefined;
  skip?: ((req: Request) => boolean) | undefined;
}

/**
 * Factory function creating an Express rate-limiting middleware with consistent JSON errors.
 */
export const createRateLimiter = (
  options: RateLimiterOptions = {}
): RequestHandler => {
  const message =
    options.message ?? "Too many requests, please try again later";

  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1000,
    limit: options.max ?? 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...(options.skip ? { skip: options.skip } : {}),
    handler(_req, res) {
      res.status(429).json({
        success: false,
        message,
        code: "TOO_MANY_REQUESTS",
      });
    },
  });
};

export const REFRESH_PATH = "/api/v1/auth/refresh";

/**
 * Separate, higher limit for silent token refresh. Many mobile users share one
 * carrier IP, so refresh must not consume the login or global API budget.
 */
export const createRefreshRateLimiter = (): RequestHandler =>
  createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: "Too many token refresh requests, please try again later",
  });

/**
 * Stricter rate limiter preset for authentication endpoints (login/register).
 */
export const createAuthRateLimiter = (): RequestHandler =>
  createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: "Too many authentication attempts, please try again later",
  });
