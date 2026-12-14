import type {
  DuesReportData,
  FinancialReportData,
  FinancialReportQuery,
  IFinancialReportRepository,
  IFinancialReportService,
} from "../interfaces/report.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { parseUtcDate } from "../utils/intervals.js";

export interface FinancialReportServiceDeps {
  reportRepo: IFinancialReportRepository;
}

const resolveReportWindow = (
  query: FinancialReportQuery,
  asOfDate: Date
): {
  fromDate: Date;
  toDateExclusive: Date;
  billingYear: number | null;
  billingMonth: number | null;
} => {
  if (query.fromDate && query.toDate) {
    const fromDate = parseUtcDate(query.fromDate);
    const toDateExclusive = parseUtcDate(query.toDate);
    toDateExclusive.setUTCDate(toDateExclusive.getUTCDate() + 1);
    return {
      fromDate,
      toDateExclusive,
      billingYear: null,
      billingMonth: null,
    };
  }

  const year = query.billingYear ?? asOfDate.getUTCFullYear();
  if (query.billingYear !== undefined && query.billingMonth === undefined) {
    return {
      fromDate: new Date(Date.UTC(year, 0, 1)),
      toDateExclusive: new Date(Date.UTC(year + 1, 0, 1)),
      billingYear: year,
      billingMonth: null,
    };
  }

  const month = query.billingMonth ?? asOfDate.getUTCMonth() + 1;
  return {
    fromDate: new Date(Date.UTC(year, month - 1, 1)),
    toDateExclusive: new Date(Date.UTC(year, month, 1)),
    billingYear: year,
    billingMonth: month,
  };
};

/**
 * Read-only business service for P&L, collections vs billed revenue, receivables, and deposit liabilities.
 */
export const createFinancialReportService = (
  deps: FinancialReportServiceDeps
): IFinancialReportService => ({
  async getFinancialReport(
    ownerId: string,
    query: FinancialReportQuery
  ): Promise<FinancialReportData> {
    const asOfDate = getBusinessDateUtc();
    const window = resolveReportWindow(query, asOfDate);

    return deps.reportRepo.getFinancialReport({
      ownerId,
      fromDate: window.fromDate,
      toDateExclusive: window.toDateExclusive,
      billingYear: window.billingYear,
      billingMonth: window.billingMonth,
      propertyId: query.propertyId,
      asOfDate,
    });
  },

  async getDuesReport(
    ownerId: string,
    query: {
      propertyId?: string | undefined;
      overdueOnly?: boolean | undefined;
    }
  ): Promise<DuesReportData> {
    const asOfDate = getBusinessDateUtc();
    return deps.reportRepo.getDuesReport({
      ownerId,
      propertyId: query.propertyId,
      overdueOnly: Boolean(query.overdueOnly),
      asOfDate,
    });
  },
});
