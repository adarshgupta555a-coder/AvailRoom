import type {
  DepositStatus,
  DepositTransactionType,
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  TenancyStatus,
} from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";
import type { InvoiceCollectionStatus } from "./invoice.js";
import type { PortalVisibility } from "./tenancy.js";

export interface PortalMemberSummary {
  id: string;
  name: string;
  relationship: string | null;
  joinedOn: Date;
  leftOn: Date | null;
}

export interface PortalRoomSummary {
  roomId: string;
  roomNumber: string;
  floor: string | null;
  propertyId: string;
  propertyName: string;
  propertyAddressLine1: string;
  propertyCity: string | null;
}

export interface PortalTenancySummary {
  id: string;
  status: TenancyStatus;
  startsOn: Date;
  endsOn: Date | null;
  currentRoom: PortalRoomSummary | null;
  currentMonthlyRent: string | null;
  currentRentEffectiveFrom: Date | null;
  outstandingTotal: string;
  dueDay: number | null;
  visibility: PortalVisibility;
  members: PortalMemberSummary[];
}

export interface PortalInvoiceSummary {
  id: string;
  tenancyId: string;
  billingYear: number;
  billingMonth: number;
  issueDate: Date;
  dueDate: Date;
  status: InvoiceStatus;
  totalAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  collectionStatus: InvoiceCollectionStatus;
  isOverdue: boolean;
}

export interface PortalInvoiceItemDetail {
  id: string;
  type: InvoiceItemType;
  description: string | null;
  amount: string;
  allocatedAmount: string;
  remainingAmount: string;
}

export interface PortalInvoiceDetail extends PortalInvoiceSummary {
  items: PortalInvoiceItemDetail[];
}

export interface PortalPaymentAllocation {
  invoiceItemId: string;
  invoiceId: string;
  amount: string;
}

export interface PortalPaymentRecord {
  id: string;
  tenancyId: string;
  amount: string;
  method: PaymentMethod;
  paidOn: Date;
  reference: string | null;
  allocations: PortalPaymentAllocation[];
}

export interface PortalDepositTransaction {
  id: string;
  type: DepositTransactionType;
  amount: string;
  reason: string | null;
  createdAt: Date;
}

export interface PortalDepositSummary {
  id: string;
  tenancyId: string;
  status: DepositStatus;
  totalReceived: string;
  totalDeducted: string;
  totalAdjusted: string;
  totalRefunded: string;
  heldBalance: string;
  transactions: PortalDepositTransaction[];
  settlement: {
    settledOn: Date;
    totalReceived: string;
    totalDeducted: string;
    totalAdjusted: string;
    totalRefunded: string;
    remarks: string | null;
  } | null;
}

export interface ITenantPortalRepository {
  getAuthorizedActiveTenancy(
    userId: string,
    asOfDate: Date
  ): Promise<PortalTenancySummary>;
  listIssuedInvoices(filter: {
    userId: string;
    billingYear?: number | undefined;
    billingMonth?: number | undefined;
    skip: number;
    take: number;
    asOfDate: Date;
  }): Promise<{ items: PortalInvoiceSummary[]; total: number }>;
  findIssuedInvoiceDetail(
    userId: string,
    invoiceId: string,
    asOfDate: Date
  ): Promise<PortalInvoiceDetail | null>;
  listPayments(filter: {
    userId: string;
    fromDate?: Date | undefined;
    toDate?: Date | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: PortalPaymentRecord[]; total: number }>;
  findPostedPayment(
    userId: string,
    paymentId: string
  ): Promise<PortalPaymentRecord | null>;
  getDepositSummary(userId: string): Promise<PortalDepositSummary | null>;
}

export interface ITenantPortalService {
  getActiveTenancy(userId: string): Promise<PortalTenancySummary>;
  listInvoices(
    userId: string,
    query: {
      billingYear?: number | undefined;
      billingMonth?: number | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: PortalInvoiceSummary[]; meta: PaginationMeta }>;
  getInvoiceDetail(
    userId: string,
    invoiceId: string
  ): Promise<PortalInvoiceDetail>;
  listPayments(
    userId: string,
    query: {
      fromDate?: string | undefined;
      toDate?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: PortalPaymentRecord[]; meta: PaginationMeta }>;
  getInvoicePdf(userId: string, invoiceId: string): Promise<Buffer>;
  getPaymentReceiptPdf(userId: string, paymentId: string): Promise<Buffer>;
  getDeposit(userId: string): Promise<PortalDepositSummary>;
}
