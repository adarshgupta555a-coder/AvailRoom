import type {
  InvoiceItemType,
  InvoiceStatus,
  UtilityType,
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
  dueDate?: string | undefined;
  includeUtilityCharges: boolean;
  extraItems: Array<{
    type: "OTHER";
    description?: string | undefined;
    amount: string;
  }>;
}

export interface GenerateInvoicesInput {
  billingYear?: number | undefined;
  billingMonth?: number | undefined;
  /** Only tenancies with this monthly due day. */
  dueDay?: number | undefined;
  /** Only these tenancies. */
  tenancyIds?: string[] | undefined;
  /** Bill tenancies even when an electricity/water charge is still missing. */
  includePendingUtilities: boolean;
}

export interface InvoiceCandidate {
  tenancyId: string;
  tenantName: string;
  mobile_no: string;
  roomNumbers: string[];
  dueDay: number | null;
  monthlyRent: string | null;
  alreadyInvoiced: boolean;
  /** The rooms have electricity/water billing, or a charge for the month. */
  hasUtilities: boolean;
  missingUtilities: UtilityType[];
}

type CandidateInfo = Pick<
  InvoiceCandidate,
  | "tenancyId"
  | "tenantName"
  | "mobile_no"
  | "roomNumbers"
  | "dueDay"
  | "monthlyRent"
>;

/**
 * OVERDUE_BOTH: past due with rent and electricity/water unpaid.
 * OVERDUE_PARTIAL: past due with anything less than both unpaid.
 */
export type CollectionSection =
  "OVERDUE_BOTH" | "TODAY" | "OVERDUE_PARTIAL" | "UPCOMING";

export type UnpaidPart = "RENT" | "UTILITY" | "OTHER";

export interface UnpaidInvoice {
  tenantName: string;
  mobile_no: string;
  roomNumbers: string[];
  rentOutstanding: string;
  utilityOutstanding: string;
  unpaidParts: UnpaidPart[];
  invoice: InvoiceSummary;
}

/** One amount to collect: an unpaid invoice, or a month not invoiced yet. */
export interface CollectionItem {
  section: CollectionSection;
  tenancyId: string;
  tenantName: string;
  mobile_no: string;
  roomNumbers: string[];
  billingYear: number;
  billingMonth: number;
  dueDate: Date | null;
  invoiceId: string | null;
  invoiceStatus: InvoiceStatus | null;
  unpaidParts: UnpaidPart[];
  outstandingAmount: string | null;
  rentOutstanding: string | null;
  utilityOutstanding: string | null;
  monthlyRent: string | null;
  missingUtilities: UtilityType[];
}

export interface CollectionResult {
  items: CollectionItem[];
  counts: Record<CollectionSection, number>;
  meta: PaginationMeta;
}

export interface GenerateInvoicesResult {
  billingYear: number;
  billingMonth: number;
  created: Array<CandidateInfo & { invoice: InvoiceDetail }>;
  pendingUtilities: Array<CandidateInfo & { missingUtilities: UtilityType[] }>;
  failed: Array<CandidateInfo & { reason: string }>;
  alreadyInvoicedCount: number;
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
  listCandidatesForMonth(filter: {
    ownerId: string;
    billingYear: number;
    billingMonth: number;
    dueDay?: number | undefined;
    tenancyIds?: string[] | undefined;
  }): Promise<InvoiceCandidate[]>;
  listUnpaidWithTenant(
    ownerId: string,
    asOfDate: Date
  ): Promise<UnpaidInvoice[]>;
  createDraftAtomically(
    ownerId: string,
    data: {
      tenancyId: string;
      billingYear: number;
      billingMonth: number;
      issueDate: Date;
      dueDate?: Date | undefined;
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
  listCollection(
    ownerId: string,
    query: {
      section?: CollectionSection | undefined;
      search?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<CollectionResult>;
  generateInvoices(
    ownerId: string,
    input: GenerateInvoicesInput
  ): Promise<GenerateInvoicesResult>;
  updateDraftInvoice(
    ownerId: string,
    invoiceId: string,
    input: UpdateDraftInvoiceInput
  ): Promise<InvoiceDetail>;
  issueInvoice(ownerId: string, invoiceId: string): Promise<InvoiceDetail>;
  voidInvoice(ownerId: string, invoiceId: string): Promise<InvoiceDetail>;
}
