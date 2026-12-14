export interface OwnerDashboardSummary {
  ownerId: string;
  asOfDate: Date;
  billingPeriod: {
    billingYear: number;
    billingMonth: number;
  };
  properties: {
    active: number;
    archived: number;
  };
  rooms: {
    totalActive: number;
    occupied: number;
    vacant: number;
  };
  tenancies: {
    active: number;
  };
  financials: {
    monthlyBilledAmount: string;
    monthlyCollectedAmount: string;
    totalOutstandingAmount: string;
    overdueReceivablesAmount: string;
    overdueInvoiceCount: number;
    securityDepositsHeldAmount: string;
  };
}

export interface IDashboardRepository {
  getOwnerSummary(input: {
    ownerId: string;
    billingYear: number;
    billingMonth: number;
    asOfDate: Date;
  }): Promise<OwnerDashboardSummary>;
}

export interface IDashboardService {
  getOwnerSummary(
    ownerId: string,
    query: {
      billingYear?: number | undefined;
      billingMonth?: number | undefined;
    }
  ): Promise<OwnerDashboardSummary>;
}
