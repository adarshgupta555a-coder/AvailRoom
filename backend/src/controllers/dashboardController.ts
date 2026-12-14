import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IDashboardService } from "../interfaces/dashboard.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { dashboardSummaryQuerySchema } from "../validators/dashboardValidator.js";

export interface DashboardControllerDeps {
  dashboardService: IDashboardService;
}

export interface DashboardController {
  getOwnerSummary: RequestHandler;
}

/**
 * HTTP controller for owner operational and financial dashboard summaries.
 */
export const createDashboardController = (
  deps: DashboardControllerDeps
): DashboardController => ({
  getOwnerSummary: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = dashboardSummaryQuerySchema.parse(req.query);
    const ownerId = resolveScopedOwnerId(req.user, query.ownerId);
    const summary = await deps.dashboardService.getOwnerSummary(ownerId, {
      billingYear: query.billingYear,
      billingMonth: query.billingMonth,
    });

    res.status(200).json({
      success: true,
      data: { summary },
    });
  }),
});
