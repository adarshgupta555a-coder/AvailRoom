import { Router, type RequestHandler } from "express";
import type { DashboardController } from "../controllers/dashboardController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface DashboardRouterDeps {
  dashboardController: DashboardController;
  authenticate: RequestHandler;
  requireAnyPermission: (codes: readonly string[]) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/dashboard` endpoints.
 */
export const createDashboardRouter = (deps: DashboardRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/summary",
    deps.requireAnyPermission([
      "property.read",
      "room.read",
      "tenancy.read",
      "invoice.read",
      "payment.read",
      "deposit.read",
    ]),
    deps.dashboardController.getOwnerSummary
  );

  return router;
};
