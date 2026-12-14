import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";

export interface RateLimiterOptions {
  windowMs?: number | undefined;
  max?: number | undefined;
  message?: string | undefined;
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
    handler(_req, res) {
      res.status(429).json({
        success: false,
        message,
        code: "TOO_MANY_REQUESTS",
      });
    },
  });
};

/**
 * Stricter rate limiter preset for authentication endpoints (login/register).
 */
export const createAuthRateLimiter = (): RequestHandler =>
  createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: "Too many authentication attempts, please try again later",
  });
