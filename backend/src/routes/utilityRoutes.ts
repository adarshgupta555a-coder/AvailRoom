import { Router, type RequestHandler } from "express";
import type { UtilityController } from "../controllers/utilityController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface UtilityRouterDeps {
  utilityController: UtilityController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/utility-charges` endpoints.
 */
export const createUtilityRouter = (deps: UtilityRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("utility.read"),
    deps.utilityController.listUtilityCharges
  );
  router.post(
    "/",
    deps.requirePermission("utility.record"),
    deps.utilityController.createUtilityCharge
  );

  return router;
};
