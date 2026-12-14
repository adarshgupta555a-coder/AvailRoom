import { Router, type RequestHandler } from "express";
import type { DepositController } from "../controllers/depositController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface DepositRouterDeps {
  depositController: DepositController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
  requireAnyPermission: (codes: readonly string[]) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/deposits` endpoints.
 */
export const createDepositRouter = (deps: DepositRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/:tenancyId",
    deps.requirePermission("deposit.read"),
    deps.depositController.getDeposit
  );
  router.post(
    "/:tenancyId/transactions",
    deps.requireAnyPermission(["deposit.receive", "deposit.settle"]),
    deps.depositController.recordTransaction
  );
  router.post(
    "/:tenancyId/settle",
    deps.requirePermission("deposit.settle"),
    deps.depositController.settleDeposit
  );

  return router;
};
