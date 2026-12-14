import { Router, type RequestHandler } from "express";
import type { SubscriptionController } from "../controllers/subscriptionController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface SubscriptionRouterDeps {
  subscriptionController: SubscriptionController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/subscriptions` endpoints.
 */
export const createSubscriptionRouter = (
  deps: SubscriptionRouterDeps
): Router => {
  const router = Router();

  router.use(deps.authenticate);

  router.get("/plans", deps.subscriptionController.listPlans);

  router.get(
    "/me",
    requireRole("OWNER", "SUPER_ADMIN"),
    deps.requirePermission("subscription.read"),
    deps.subscriptionController.getMySubscription
  );

  router.get(
    "/payments",
    requireRole("OWNER", "SUPER_ADMIN"),
    deps.requirePermission("subscription.read"),
    deps.subscriptionController.listMyPayments
  );

  router.post(
    "/payments",
    requireRole("OWNER", "SUPER_ADMIN"),
    deps.requirePermission("subscription.submit"),
    deps.subscriptionController.submitPayment
  );

  return router;
};
