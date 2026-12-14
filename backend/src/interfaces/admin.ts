import type { SubscriptionPaymentStatus } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";
import type {
  SubscriptionPaymentRecord,
  SubscriptionRecord,
} from "./subscription.js";

export interface AdminOwnerSummary {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  createdAt: Date;
  propertyCount: number;
  roomCount: number;
  liveSubscription: SubscriptionRecord | null;
}

export interface AdminOwnerDetail {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  createdAt: Date;
  propertyCount: number;
  roomCount: number;
  subscriptions: SubscriptionRecord[];
  payments: SubscriptionPaymentRecord[];
}

export interface VerifyPaymentInput {
  decision: "VERIFIED" | "REJECTED";
  rejectionReason?: string | undefined;
}

export interface AssignSubscriptionInput {
  planId: string;
  state: "TRIAL" | "ACTIVE";
  startsAt?: string | undefined;
  endsAt?: string | undefined;
}

export interface IAdminRepository {
  listOwners(
    skip: number,
    take: number
  ): Promise<{ items: AdminOwnerSummary[]; total: number }>;
  findOwnerById(ownerId: string): Promise<AdminOwnerDetail | null>;
  ownerExists(ownerId: string): Promise<boolean>;
}

export interface IAdminService {
  listOwners(
    query: Record<string, unknown>
  ): Promise<{ items: AdminOwnerSummary[]; meta: PaginationMeta }>;
  getOwnerDetail(ownerId: string): Promise<AdminOwnerDetail>;
  listSubscriptionPayments(query: {
    status?: SubscriptionPaymentStatus | undefined;
    page?: number | undefined;
    limit?: number | undefined;
  }): Promise<{ items: SubscriptionPaymentRecord[]; meta: PaginationMeta }>;
  verifySubscriptionPayment(
    actorId: string,
    paymentId: string,
    input: VerifyPaymentInput
  ): Promise<{
    payment: SubscriptionPaymentRecord;
    subscription: SubscriptionRecord | null;
  }>;
  assignOwnerSubscription(
    actorId: string,
    ownerId: string,
    input: AssignSubscriptionInput
  ): Promise<SubscriptionRecord>;
}
