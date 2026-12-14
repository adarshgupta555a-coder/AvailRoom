import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IExportService } from "../interfaces/report.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { tenancyIdParamSchema } from "../validators/depositValidator.js";
import {
  duesReportQuerySchema,
  financialReportQuerySchema,
} from "../validators/reportValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface ExportControllerDeps {
  exportService: IExportService;
}

export interface ExportController {
  exportInvoicePdf: RequestHandler;
  exportPaymentReceiptPdf: RequestHandler;
  exportDepositStatementPdf: RequestHandler;
  exportFinancialReportPdf: RequestHandler;
  exportPaymentsExcel: RequestHandler;
  exportExpensesExcel: RequestHandler;
  exportInvoicesExcel: RequestHandler;
  exportDuesExcel: RequestHandler;
  exportFinancialReportExcel: RequestHandler;
}

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * HTTP controller for owner-scoped PDF (`pdfkit`) and Excel (`exceljs`) downloads.
 */
export const createExportController = (
  deps: ExportControllerDeps
): ExportController => ({
  exportInvoicePdf: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const buffer = await deps.exportService.exportInvoicePdf(ownerId, id);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="invoice-${id}.pdf"`
    );
    res.status(200).send(buffer);
  }),

  exportPaymentReceiptPdf: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const buffer = await deps.exportService.exportPaymentReceiptPdf(
      ownerId,
      id
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="receipt-${id}.pdf"`
    );
    res.status(200).send(buffer);
  }),

  exportDepositStatementPdf: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { tenancyId } = tenancyIdParamSchema.parse(req.params);
    const buffer = await deps.exportService.exportDepositStatementPdf(
      ownerId,
      tenancyId
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="deposit-${tenancyId}.pdf"`
    );
    res.status(200).send(buffer);
  }),

  exportFinancialReportPdf: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = financialReportQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const buffer = await deps.exportService.exportFinancialReportPdf(
      ownerId,
      query
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="financial-report.pdf"'
    );
    res.status(200).send(buffer);
  }),

  exportPaymentsExcel: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = financialReportQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const buffer = await deps.exportService.exportPaymentsExcel(ownerId, {
      fromDate: query.fromDate,
      toDate: query.toDate,
    });

    res.setHeader("Content-Type", XLSX_MIME);
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="payments.xlsx"'
    );
    res.status(200).send(buffer);
  }),

  exportExpensesExcel: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = financialReportQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const buffer = await deps.exportService.exportExpensesExcel(ownerId, {
      fromDate: query.fromDate,
      toDate: query.toDate,
    });

    res.setHeader("Content-Type", XLSX_MIME);
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="expenses.xlsx"'
    );
    res.status(200).send(buffer);
  }),

  exportInvoicesExcel: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = financialReportQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const buffer = await deps.exportService.exportInvoicesExcel(ownerId, {
      billingYear: query.billingYear,
      billingMonth: query.billingMonth,
    });

    res.setHeader("Content-Type", XLSX_MIME);
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="invoices.xlsx"'
    );
    res.status(200).send(buffer);
  }),

  exportDuesExcel: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = duesReportQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const buffer = await deps.exportService.exportDuesExcel(ownerId, {
      propertyId: query.propertyId,
      overdueOnly: query.overdueOnly === "true",
    });

    res.setHeader("Content-Type", XLSX_MIME);
    res.setHeader("Content-Disposition", 'attachment; filename="dues.xlsx"');
    res.status(200).send(buffer);
  }),

  exportFinancialReportExcel: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = financialReportQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const buffer = await deps.exportService.exportFinancialReportExcel(
      ownerId,
      query
    );

    res.setHeader("Content-Type", XLSX_MIME);
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="financial-report.xlsx"'
    );
    res.status(200).send(buffer);
  }),
});
