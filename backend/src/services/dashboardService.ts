import type {
  IDashboardRepository,
  IDashboardService,
  OwnerDashboardSummary,
} from "../interfaces/dashboard.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";

export interface DashboardServiceDeps {
  dashboardRepo: IDashboardRepository;
}

/**
 * Read-only business service for owner operational and financial dashboard summaries.
 */
export const createDashboardService = (
  deps: DashboardServiceDeps
): IDashboardService => ({
  async getOwnerSummary(
    ownerId: string,
    query: {
      billingYear?: number | undefined;
      billingMonth?: number | undefined;
    }
  ): Promise<OwnerDashboardSummary> {
    const asOfDate = getBusinessDateUtc();
    const billingYear = query.billingYear ?? asOfDate.getUTCFullYear();
    const billingMonth = query.billingMonth ?? asOfDate.getUTCMonth() + 1;

    return deps.dashboardRepo.getOwnerSummary({
      ownerId,
      billingYear,
      billingMonth,
      asOfDate,
    });
  },
});
