import { Router, type RequestHandler } from "express";
import type { AnalyticsController } from "../controllers/analyticsController.js";
import { requireRole } from "../middlewares/authMiddleware.js";
import { createRateLimiter } from "../middlewares/rateLimiter.js";

export interface PublicAnalyticsRouterDeps {
  analyticsController: AnalyticsController;
  rateLimiter?: RequestHandler | undefined;
}

export interface AdminAnalyticsRouterDeps {
  analyticsController: AnalyticsController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Public analytics tracking endpoint (`/api/v1/analytics/track`).
 */
export const createPublicAnalyticsRouter = (
  deps: PublicAnalyticsRouterDeps
): Router => {
  const router = Router();
  const limiter =
    deps.rateLimiter ??
    createRateLimiter({
      windowMs: 60 * 1000,
      max: 120,
      message: "Too many analytics events, please slow down",
    });

  router.post("/track", limiter, deps.analyticsController.track);

  return router;
};

/**
 * Super Admin analytics reporting router (`/api/v1/admin/analytics/*`).
 */
export const createAdminAnalyticsRouter = (
  deps: AdminAnalyticsRouterDeps
): Router => {
  const router = Router();

  router.use(
    deps.authenticate,
    requireRole("SUPER_ADMIN"),
    deps.requirePermission("analytics.read")
  );

  router.get("/overview", deps.analyticsController.getOverview);
  router.get("/realtime", deps.analyticsController.getRealtime);

  return router;
};
