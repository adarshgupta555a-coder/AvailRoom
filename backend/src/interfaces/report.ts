import type { InvoiceCollectionStatus } from "./invoice.js";

export interface FinancialReportQuery {
  billingYear?: number | undefined;
  billingMonth?: number | undefined;
  fromDate?: string | undefined;
  toDate?: string | undefined;
  propertyId?: string | undefined;
}

export interface FinancialReportData {
  ownerId: string;
  propertyId: string | null;
  asOfDate: Date;
  period: {
    fromDate: Date;
    toDateExclusive: Date;
    billingYear: number | null;
    billingMonth: number | null;
  };
  billedRevenue: {
    rent: string;
    electricity: string;
    water: string;
    other: string;
    total: string;
    issuedInvoiceCount: number;
  };
  cashCollections: {
    rent: string;
    electricity: string;
    water: string;
    other: string;
    total: string;
    postedPaymentCount: number;
    reversedPaymentCount: number;
    reversedAmountExcluded: string;
  };
  receivables: {
    totalOutstanding: string;
    overdueReceivables: string;
    overdueInvoiceCount: number;
  };
  expenses: {
    MAINTENANCE: string;
    REPAIRS: string;
    UTILITIES: string;
    SALARY: string;
    OTHER: string;
    total: string;
    activeExpenseCount: number;
  };
  profitLoss: {
    accrualBasis: {
      operatingRevenue: string;
      operatingExpenses: string;
      netOperatingProfit: string;
    };
    cashBasis: {
      operatingRevenue: string;
      operatingExpenses: string;
      netOperatingProfit: string;
    };
  };
  securityDepositsLiability: {
    receivedInPeriod: string;
    deductedInPeriod: string;
    adjustedInPeriod: string;
    refundedInPeriod: string;
    currentHeldBalance: string;
  };
}

export interface DuesReportItem {
  invoiceId: string;
  tenancyId: string;
  tenantName: string;
  propertyName: string | null;
  roomNumber: string | null;
  billingYear: number;
  billingMonth: number;
  issueDate: Date;
  dueDate: Date;
  totalAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  collectionStatus: InvoiceCollectionStatus;
  isOverdue: boolean;
}

export interface DuesReportData {
  ownerId: string;
  asOfDate: Date;
  totalOutstanding: string;
  totalOverdue: string;
  items: DuesReportItem[];
}

export interface IFinancialReportRepository {
  getFinancialReport(input: {
    ownerId: string;
    fromDate: Date;
    toDateExclusive: Date;
    billingYear: number | null;
    billingMonth: number | null;
    propertyId?: string | undefined;
    asOfDate: Date;
  }): Promise<FinancialReportData>;
  getDuesReport(input: {
    ownerId: string;
    propertyId?: string | undefined;
    overdueOnly: boolean;
    asOfDate: Date;
  }): Promise<DuesReportData>;
}

export interface IFinancialReportService {
  getFinancialReport(
    ownerId: string,
    query: FinancialReportQuery
  ): Promise<FinancialReportData>;
  getDuesReport(
    ownerId: string,
    query: {
      propertyId?: string | undefined;
      overdueOnly?: boolean | undefined;
    }
  ): Promise<DuesReportData>;
}

export interface IExportService {
  exportInvoicePdf(ownerId: string, invoiceId: string): Promise<Buffer>;
  exportPaymentReceiptPdf(ownerId: string, paymentId: string): Promise<Buffer>;
  exportDepositStatementPdf(
    ownerId: string,
    tenancyId: string
  ): Promise<Buffer>;
  exportFinancialReportPdf(
    ownerId: string,
    query: FinancialReportQuery
  ): Promise<Buffer>;
  exportPaymentsExcel(
    ownerId: string,
    query: { fromDate?: string | undefined; toDate?: string | undefined }
  ): Promise<Buffer>;
  exportExpensesExcel(
    ownerId: string,
    query: { fromDate?: string | undefined; toDate?: string | undefined }
  ): Promise<Buffer>;
  exportInvoicesExcel(
    ownerId: string,
    query: {
      billingYear?: number | undefined;
      billingMonth?: number | undefined;
    }
  ): Promise<Buffer>;
  exportDuesExcel(
    ownerId: string,
    query: {
      propertyId?: string | undefined;
      overdueOnly?: boolean | undefined;
    }
  ): Promise<Buffer>;
  exportFinancialReportExcel(
    ownerId: string,
    query: FinancialReportQuery
  ): Promise<Buffer>;
}
