import type {
  PaymentMethod,
  PaymentStatus,
} from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface PaymentAllocationRecord {
  paymentId: string;
  invoiceItemId: string;
  invoiceId: string;
  amount: string;
  createdAt: Date;
}

export interface PaymentRecord {
  id: string;
  tenancyId: string;
  amount: string;
  method: PaymentMethod;
  paidOn: Date;
  reference: string | null;
  status: PaymentStatus;
  reversedAt: Date | null;
  reversedById: string | null;
  reversalReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  allocations: PaymentAllocationRecord[];
}

export interface RecordPaymentInput {
  tenancyId: string;
  amount: string;
  method: PaymentMethod;
  paidOn: string;
  reference?: string | undefined;
  allocations: Array<{
    invoiceItemId: string;
    amount: string;
  }>;
}

export interface IPaymentRepository {
  listByOwner(filter: {
    ownerId: string;
    tenancyId?: string | undefined;
    method?: PaymentMethod | undefined;
    status?: PaymentStatus | undefined;
    fromDate?: Date | undefined;
    toDate?: Date | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: PaymentRecord[]; total: number }>;
  findByIdForOwner(
    paymentId: string,
    ownerId: string
  ): Promise<PaymentRecord | null>;
  recordWithAllocationsAtomically(
    ownerId: string,
    data: {
      tenancyId: string;
      amount: string;
      method: PaymentMethod;
      paidOn: Date;
      reference?: string | undefined;
      allocations: Array<{ invoiceItemId: string; amount: string }>;
    }
  ): Promise<PaymentRecord>;
  reverseAtomically(
    paymentId: string,
    ownerId: string,
    actorId: string,
    reason: string
  ): Promise<PaymentRecord>;
}

export interface IPaymentService {
  listPayments(
    ownerId: string,
    query: {
      tenancyId?: string | undefined;
      method?: PaymentMethod | undefined;
      status?: PaymentStatus | undefined;
      fromDate?: string | undefined;
      toDate?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: PaymentRecord[]; meta: PaginationMeta }>;
  getPayment(ownerId: string, paymentId: string): Promise<PaymentRecord>;
  recordPayment(
    ownerId: string,
    input: RecordPaymentInput
  ): Promise<PaymentRecord>;
  reversePayment(
    ownerId: string,
    actorId: string,
    paymentId: string,
    reason: string
  ): Promise<PaymentRecord>;
}
