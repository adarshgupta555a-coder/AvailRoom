import { Router, type RequestHandler } from "express";
import type { InvoiceController } from "../controllers/invoiceController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface InvoiceRouterDeps {
  invoiceController: InvoiceController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/invoices` endpoints.
 */
export const createInvoiceRouter = (deps: InvoiceRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("invoice.read"),
    deps.invoiceController.listInvoices
  );
  router.post(
    "/draft",
    deps.requirePermission("invoice.create"),
    deps.invoiceController.createDraftInvoice
  );
  router.post(
    "/generate",
    deps.requirePermission("invoice.create"),
    deps.invoiceController.generateInvoices
  );
  router.get(
    "/collection",
    deps.requirePermission("invoice.read"),
    deps.invoiceController.listCollection
  );
  router.get(
    "/:id",
    deps.requirePermission("invoice.read"),
    deps.invoiceController.getInvoice
  );
  router.patch(
    "/:id",
    deps.requirePermission("invoice.create"),
    deps.invoiceController.updateDraftInvoice
  );
  router.post(
    "/:id/issue",
    deps.requirePermission("invoice.issue"),
    deps.invoiceController.issueInvoice
  );
  router.post(
    "/:id/void",
    deps.requirePermission("invoice.void"),
    deps.invoiceController.voidInvoice
  );

  return router;
};
