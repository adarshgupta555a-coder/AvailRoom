import { Router, type RequestHandler } from "express";
import type { PaymentController } from "../controllers/paymentController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface PaymentRouterDeps {
  paymentController: PaymentController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/payments` endpoints.
 */
export const createPaymentRouter = (deps: PaymentRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("payment.read"),
    deps.paymentController.listPayments
  );
  router.post(
    "/",
    deps.requirePermission("payment.record"),
    deps.paymentController.recordPayment
  );
  router.get(
    "/:id",
    deps.requirePermission("payment.read"),
    deps.paymentController.getPayment
  );
  router.post(
    "/:id/reverse",
    deps.requirePermission("payment.reverse"),
    deps.paymentController.reversePayment
  );

  return router;
};
