import { Router, type RequestHandler } from "express";
import type { JobController } from "../controllers/jobController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface JobRouterDeps {
  jobController: JobController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/jobs` background worker endpoints (SUPER_ADMIN + `jobs.manage`).
 */
export const createJobRouter = (deps: JobRouterDeps): Router => {
  const router = Router();

  router.use(
    deps.authenticate,
    requireRole("SUPER_ADMIN"),
    deps.requirePermission("jobs.manage")
  );

  router.get("/executions", deps.jobController.listExecutions);
  router.post("/monthly-billing/run", deps.jobController.runMonthlyBilling);
  router.post("/overdue-reminders/run", deps.jobController.runOverdueReminders);
  router.post(
    "/subscription-automation/run",
    deps.jobController.runSubscriptionAutomation
  );

  return router;
};
