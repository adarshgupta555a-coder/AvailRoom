import { Router, type RequestHandler } from "express";
import type { AdminController } from "../controllers/adminController.js";
import type { AppVersionController } from "../controllers/appVersionController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface AdminRouterDeps {
  adminController: AdminController;
  appVersionController?: AppVersionController | undefined;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/admin` endpoints (SUPER_ADMIN only).
 */
export const createAdminRouter = (deps: AdminRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("SUPER_ADMIN"));

  router.get("/owners", deps.adminController.listOwners);
  router.get("/owners/:id", deps.adminController.getOwnerDetail);
  router.patch(
    "/owners/:id/status",
    deps.requirePermission("subscription.verify"),
    deps.adminController.updateOwnerStatus
  );
  router.post(
    "/owners/:id/subscriptions",
    deps.requirePermission("subscription.verify"),
    deps.adminController.assignOwnerSubscription
  );

  router.get(
    "/subscription-payments",
    deps.requirePermission("subscription.verify"),
    deps.adminController.listSubscriptionPayments
  );
  router.post(
    "/subscription-payments/:id/verify",
    deps.requirePermission("subscription.verify"),
    deps.adminController.verifySubscriptionPayment
  );

  if (deps.appVersionController) {
    router.put("/app-version", deps.appVersionController.upsertVersion);
  }

  return router;
};
