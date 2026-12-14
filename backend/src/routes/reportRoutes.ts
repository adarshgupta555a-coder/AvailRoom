import { Router, type RequestHandler } from "express";
import type { ReportController } from "../controllers/reportController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface ReportRouterDeps {
  reportController: ReportController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/reports` endpoints.
 */
export const createReportRouter = (deps: ReportRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/financial",
    deps.requirePermission("report.read"),
    deps.reportController.getFinancialReport
  );
  router.get(
    "/dues",
    deps.requirePermission("report.read"),
    deps.reportController.getDuesReport
  );

  return router;
};
