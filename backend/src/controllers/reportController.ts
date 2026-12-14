import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IFinancialReportService } from "../interfaces/report.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  duesReportQuerySchema,
  financialReportQuerySchema,
} from "../validators/reportValidator.js";

export interface ReportControllerDeps {
  reportService: IFinancialReportService;
}

export interface ReportController {
  getFinancialReport: RequestHandler;
  getDuesReport: RequestHandler;
}

/**
 * HTTP controller for financial statements and receivables dues reporting.
 */
export const createReportController = (
  deps: ReportControllerDeps
): ReportController => ({
  getFinancialReport: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = financialReportQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const report = await deps.reportService.getFinancialReport(ownerId, query);

    res.status(200).json({
      success: true,
      data: { report },
    });
  }),

  getDuesReport: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = duesReportQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const report = await deps.reportService.getDuesReport(ownerId, {
      propertyId: query.propertyId,
      overdueOnly: query.overdueOnly === "true",
    });

    res.status(200).json({
      success: true,
      data: { report },
    });
  }),
});
