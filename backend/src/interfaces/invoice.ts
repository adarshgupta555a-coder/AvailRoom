import type {
  InvoiceItemType,
  InvoiceStatus,
} from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export type InvoiceCollectionStatus = "PAID" | "PARTIAL" | "UNPAID";

export interface InvoiceItemDetail {
  id: string;
  invoiceId: string;
  type: InvoiceItemType;
  description: string | null;
  amount: string;
  allocatedAmount: string;
  remainingAmount: string;
  createdAt: Date;
}

export interface InvoiceSummary {
  id: string;
  tenancyId: string;
  billingMonth: number;
  billingYear: number;
  issueDate: Date;
  dueDate: Date;
  status: InvoiceStatus;
  totalAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  collectionStatus: InvoiceCollectionStatus;
  isOverdue: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface InvoiceDetail extends InvoiceSummary {
  items: InvoiceItemDetail[];
}

export interface CreateDraftInvoiceInput {
  tenancyId: string;
  billingYear: number;
  billingMonth: number;
  issueDate?: string | undefined;
  dueDate: string;
  includeUtilityCharges: boolean;
  extraItems: Array<{
    type: "OTHER";
    description?: string | undefined;
    amount: string;
  }>;
}

export interface UpdateDraftInvoiceInput {
  dueDate?: string | undefined;
  items?:
    | Array<{
        type: "RENT" | "ELECTRICITY" | "WATER" | "OTHER";
        description?: string | null | undefined;
        amount: string;
      }>
    | undefined;
}

export interface IInvoiceRepository {
  listByOwner(filter: {
    ownerId: string;
    tenancyId?: string | undefined;
    billingYear?: number | undefined;
    billingMonth?: number | undefined;
    status?: InvoiceStatus | undefined;
    overdueOnly?: boolean | undefined;
    unpaidOnly?: boolean | undefined;
    collectionStatus?: InvoiceCollectionStatus | undefined;
    skip: number;
    take: number;
    asOfDate: Date;
  }): Promise<{ items: InvoiceSummary[]; total: number }>;
  findByIdForOwner(
    invoiceId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<InvoiceDetail | null>;
  createDraftAtomically(
    ownerId: string,
    data: {
      tenancyId: string;
      billingYear: number;
      billingMonth: number;
      issueDate: Date;
      dueDate: Date;
      includeUtilityCharges: boolean;
      extraItems: Array<{
        type: "OTHER";
        description?: string | undefined;
        amount: string;
      }>;
    },
    asOfDate: Date
  ): Promise<InvoiceDetail>;
  updateDraftAtomically(
    invoiceId: string,
    ownerId: string,
    data: {
      dueDate?: Date | undefined;
      items?:
        | Array<{
            type: "RENT" | "ELECTRICITY" | "WATER" | "OTHER";
            description?: string | null | undefined;
            amount: string;
          }>
        | undefined;
    },
    asOfDate: Date
  ): Promise<InvoiceDetail>;
  issueForOwner(
    invoiceId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<InvoiceDetail>;
  voidForOwner(
    invoiceId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<InvoiceDetail>;
}

export interface IInvoiceService {
  listInvoices(
    ownerId: string,
    query: {
      tenancyId?: string | undefined;
      billingYear?: number | undefined;
      billingMonth?: number | undefined;
      status?: InvoiceStatus | undefined;
      overdueOnly?: "true" | "false" | undefined;
      unpaidOnly?: "true" | "false" | undefined;
      collectionStatus?: InvoiceCollectionStatus | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: InvoiceSummary[]; meta: PaginationMeta }>;
  getInvoice(ownerId: string, invoiceId: string): Promise<InvoiceDetail>;
  createDraftInvoice(
    ownerId: string,
    input: CreateDraftInvoiceInput
  ): Promise<InvoiceDetail>;
  updateDraftInvoice(
    ownerId: string,
    invoiceId: string,
    input: UpdateDraftInvoiceInput
  ): Promise<InvoiceDetail>;
  issueInvoice(ownerId: string, invoiceId: string): Promise<InvoiceDetail>;
  voidInvoice(ownerId: string, invoiceId: string): Promise<InvoiceDetail>;
}
