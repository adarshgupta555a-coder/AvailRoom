import { Router, type RequestHandler } from "express";
import type { ExportController } from "../controllers/exportController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface ExportRouterDeps {
  exportController: ExportController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/exports` PDF and Excel download endpoints.
 */
export const createExportRouter = (deps: ExportRouterDeps): Router => {
  const router = Router();

  router.use(
    deps.authenticate,
    requireRole("OWNER", "SUPER_ADMIN"),
    deps.requirePermission("export.generate")
  );

  router.get("/invoices/:id/pdf", deps.exportController.exportInvoicePdf);
  router.get(
    "/payments/:id/pdf",
    deps.exportController.exportPaymentReceiptPdf
  );
  router.get(
    "/deposits/:tenancyId/pdf",
    deps.exportController.exportDepositStatementPdf
  );
  router.get(
    "/reports/financial/pdf",
    deps.exportController.exportFinancialReportPdf
  );

  router.get("/payments/excel", deps.exportController.exportPaymentsExcel);
  router.get("/expenses/excel", deps.exportController.exportExpensesExcel);
  router.get("/invoices/excel", deps.exportController.exportInvoicesExcel);
  router.get("/dues/excel", deps.exportController.exportDuesExcel);
  router.get(
    "/reports/financial/excel",
    deps.exportController.exportFinancialReportExcel
  );

  return router;
};
