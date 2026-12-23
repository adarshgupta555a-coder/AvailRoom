import type { SubscriptionPaymentStatus } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";
import type {
  AdminSubscriptionPaymentRecord,
  SubscriptionPaymentRecord,
  SubscriptionRecord,
} from "./subscription.js";

export type OwnerAccountStatus = "ACTIVE" | "SUSPENDED";

export interface OwnerStatusRecord {
  id: string;
  status: OwnerAccountStatus;
  suspendedAt: Date | null;
}

export interface UpdateOwnerStatusInput {
  status: OwnerAccountStatus;
  reason?: string | undefined;
}

export interface AdminOwnerSummary {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  status: OwnerAccountStatus;
  suspendedAt: Date | null;
  createdAt: Date;
  propertyCount: number;
  roomCount: number;
  liveSubscription: SubscriptionRecord | null;
}

export interface AdminOwnerPropertyItem {
  id: string;
  name: string;
  addressLine1: string;
  city: string | null;
  state: string | null;
  recordState: string;
  roomCount: number;
  createdAt: Date;
}

export interface AdminOwnerRoomItem {
  id: string;
  number: string;
  floor: string | null;
  asked_rent: string | null;
  isAc: boolean;
  attachedBathroom: boolean;
  isFurnished: boolean;
  recordState: string;
  propertyId: string;
  propertyName: string;
}

export interface AdminOwnerTenantItem {
  id: string;
  userId: string;
  name: string;
  email: string | null;
  mobile_no: string;
  portalEnabled: boolean;
  isAadhaarVerified: boolean;
  recordState: string;
  createdAt: Date;
  activeTenancy: {
    id: string;
    startsOn: Date;
    roomNumber: string | null;
    propertyName: string | null;
  } | null;
}

export interface AdminOwnerDetail {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  status: OwnerAccountStatus;
  suspendedAt: Date | null;
  createdAt: Date;
  propertyCount: number;
  roomCount: number;
  tenantCount: number;
  subscriptions: SubscriptionRecord[];
  payments: SubscriptionPaymentRecord[];
  properties: AdminOwnerPropertyItem[];
  rooms: AdminOwnerRoomItem[];
  tenants: AdminOwnerTenantItem[];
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
  /** Returns null when the owner does not exist. */
  setOwnerStatus(
    ownerId: string,
    status: OwnerAccountStatus
  ): Promise<{ owner: OwnerStatusRecord; changed: boolean } | null>;
  ownerExists(ownerId: string): Promise<boolean>;
}

export interface IAdminService {
  listOwners(
    query: Record<string, unknown>
  ): Promise<{ items: AdminOwnerSummary[]; meta: PaginationMeta }>;
  getOwnerDetail(ownerId: string): Promise<AdminOwnerDetail>;
  updateOwnerStatus(
    actorId: string,
    ownerId: string,
    input: UpdateOwnerStatusInput
  ): Promise<OwnerStatusRecord>;
  listSubscriptionPayments(query: {
    status?: SubscriptionPaymentStatus | undefined;
    page?: number | undefined;
    limit?: number | undefined;
  }): Promise<{
    items: AdminSubscriptionPaymentRecord[];
    meta: PaginationMeta;
  }>;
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
