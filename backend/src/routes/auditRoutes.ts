import { Router, type RequestHandler } from "express";
import type { AuditController } from "../controllers/auditController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface AuditRouterDeps {
  auditController: AuditController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/audit-logs` endpoints.
 */
export const createAuditRouter = (deps: AuditRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("audit.read"),
    deps.auditController.listLogs
  );

  return router;
};
