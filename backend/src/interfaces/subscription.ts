import type {
  BillingInterval,
  PaymentMethod,
  PlanTier,
  SubscriptionPaymentStatus,
  SubscriptionState,
} from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface PlanRecord {
  id: string;
  code: string;
  name: string;
  tier: PlanTier;
  billingInterval: BillingInterval | null;
  price: string | null;
  propertyLimit: number | null;
  roomLimit: number | null;
  trialDays: number;
  graceDays: number;
  isActive: boolean;
}

export interface SubscriptionRecord {
  id: string;
  ownerId: string;
  planId: string;
  state: SubscriptionState;
  startsAt: Date;
  endsAt: Date | null;
  trialEndsAt: Date | null;
  graceEndsAt: Date | null;
  priceSnapshot: string | null;
  propertyLimitSnapshot: number | null;
  roomLimitSnapshot: number | null;
  createdAt: Date;
  plan?: {
    code: string;
    name: string;
    tier: PlanTier;
    billingInterval: BillingInterval | null;
  };
}

export interface SubscriptionPaymentRecord {
  id: string;
  ownerId: string;
  requestedPlanId: string;
  subscriptionId: string | null;
  amount: string;
  paidOn: Date;
  method: PaymentMethod;
  reference: string | null;
  status: SubscriptionPaymentStatus;
  verifiedById: string | null;
  verifiedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
}

export interface AdminSubscriptionPaymentRecord extends SubscriptionPaymentRecord {
  owner: {
    id: string;
    name: string;
    email: string | null;
    mobile_no: string;
  };
  plan: { id: string; name: string; price: string | null };
}

export interface SubmitPaymentInput {
  requestedPlanId: string;
  amount: string;
  paidOn: string;
  method: PaymentMethod;
  reference?: string | undefined;
}

export interface CreatePendingPaymentData {
  ownerId: string;
  requestedPlanId: string;
  amount: string;
  paidOn: Date;
  method: PaymentMethod;
  reference?: string | undefined;
}

export interface VerifyPaymentRepoInput {
  paymentId: string;
  verifierId: string;
  decision: "VERIFIED" | "REJECTED";
  rejectionReason?: string | undefined;
}

export interface AssignSubscriptionRepoInput {
  ownerId: string;
  planId: string;
  state: "TRIAL" | "ACTIVE";
  startsAt: Date;
  endsAt: Date | null;
  trialEndsAt: Date | null;
  graceEndsAt: Date | null;
}

export interface ISubscriptionRepository {
  listActivePlans(): Promise<PlanRecord[]>;
  findPlanById(id: string): Promise<PlanRecord | null>;
  findLatestSubscriptionByOwner(
    ownerId: string
  ): Promise<SubscriptionRecord | null>;
  listOwnerPayments(
    ownerId: string,
    skip: number,
    take: number
  ): Promise<{ items: SubscriptionPaymentRecord[]; total: number }>;
  createPendingPayment(
    data: CreatePendingPaymentData
  ): Promise<SubscriptionPaymentRecord>;
  listAdminPayments(filter: {
    status?: SubscriptionPaymentStatus | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: AdminSubscriptionPaymentRecord[]; total: number }>;
  findPaymentById(id: string): Promise<SubscriptionPaymentRecord | null>;
  verifyOrRejectPaymentAtomically(input: VerifyPaymentRepoInput): Promise<{
    payment: SubscriptionPaymentRecord;
    subscription: SubscriptionRecord | null;
  }>;
  assignSubscriptionAtomically(
    input: AssignSubscriptionRepoInput
  ): Promise<SubscriptionRecord>;
}

export interface ISubscriptionService {
  listPlans(): Promise<PlanRecord[]>;
  getOwnerSubscription(
    ownerId: string
  ): Promise<{ subscription: SubscriptionRecord | null }>;
  listOwnerPayments(
    ownerId: string,
    query: Record<string, unknown>
  ): Promise<{ items: SubscriptionPaymentRecord[]; meta: PaginationMeta }>;
  submitPayment(
    ownerId: string,
    input: SubmitPaymentInput
  ): Promise<SubscriptionPaymentRecord>;
}
