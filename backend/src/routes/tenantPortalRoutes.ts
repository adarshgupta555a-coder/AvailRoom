import { Router, type RequestHandler } from "express";
import type { TenantPortalController } from "../controllers/tenantPortalController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface TenantPortalRouterDeps {
  tenantPortalController: TenantPortalController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/tenant/me` endpoints (Primary TENANT portal only).
 */
export const createTenantPortalRouter = (
  deps: TenantPortalRouterDeps
): Router => {
  const router = Router();

  router.use(
    deps.authenticate,
    requireRole("TENANT"),
    deps.requirePermission("tenant_portal.read_own_bills")
  );

  router.get("/tenancy", deps.tenantPortalController.getActiveTenancy);
  router.get("/invoices", deps.tenantPortalController.listInvoices);
  router.get("/invoices/:id", deps.tenantPortalController.getInvoiceDetail);
  router.get(
    "/invoices/:id/pdf",
    deps.tenantPortalController.downloadInvoicePdf
  );
  router.get("/payments", deps.tenantPortalController.listPayments);
  router.get(
    "/payments/:id/pdf",
    deps.tenantPortalController.downloadPaymentReceiptPdf
  );
  router.get("/deposit", deps.tenantPortalController.getDeposit);

  return router;
};
