import type { Roles } from "@/types/auth";

export type PlanTier = "FREE" | "PAID";
export type BillingInterval = "MONTHLY" | "QUARTERLY" | "YEARLY";
export type SubscriptionState =
  | "SCHEDULED"
  | "TRIAL"
  | "ACTIVE"
  | "GRACE"
  | "EXPIRED"
  | "CANCELLED";
export type SubscriptionPaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "OTHER";
export type JobExecutionStatus = "RUNNING" | "SUCCEEDED" | "FAILED" | "SKIPPED";
export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "VIEW"
  | "APPROVE"
  | "REJECT"
  | "REVERSE"
  | "LOGIN"
  | "LOGOUT";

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
  startsAt: string;
  endsAt: string | null;
  trialEndsAt: string | null;
  graceEndsAt: string | null;
  priceSnapshot: string | null;
  propertyLimitSnapshot: number | null;
  roomLimitSnapshot: number | null;
  createdAt: string;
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
  paidOn: string;
  method: PaymentMethod;
  reference: string | null;
  status: SubscriptionPaymentStatus;
  verifiedById: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export interface AdminOwnerSummary {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  createdAt: string;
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
  createdAt: string;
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
  createdAt: string;
  activeTenancy: {
    id: string;
    startsOn: string;
    roomNumber: string | null;
    propertyName: string | null;
  } | null;
}

export interface AdminOwnerDetail {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  createdAt: string;
  propertyCount: number;
  roomCount: number;
  tenantCount?: number;
  subscriptions: SubscriptionRecord[];
  payments: SubscriptionPaymentRecord[];
  properties?: AdminOwnerPropertyItem[];
  rooms?: AdminOwnerRoomItem[];
  tenants?: AdminOwnerTenantItem[];
}

export interface PermissionCatalogItem {
  id: string;
  code: string;
  name: string;
  module: string;
}

export interface AccessRoleSummary {
  id: string;
  name: string;
  accountRole: Roles;
  isSystem: boolean;
  isActive: boolean;
  description: string | null;
  permissionCodes: string[];
  assignedUserCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserRolesSummary {
  userId: string;
  accountRole: Roles;
  roles: Array<{
    id: string;
    name: string;
    accountRole: Roles;
    isSystem: boolean;
    isActive: boolean;
  }>;
  effectivePermissions: string[];
}

export interface AuditLogRecord {
  id: string;
  actorId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  oldValues: unknown;
  newValues: unknown;
  reason: string | null;
  createdAt: string;
}

export interface JobExecutionRecord {
  id: string;
  jobName: string;
  jobKey: string;
  status: JobExecutionStatus;
  attempts: number;
  summary: unknown;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export type NotificationChannel = "IN_APP" | "EMAIL" | "PUSH";
export type NotificationDeliveryStatus = "PENDING" | "SENT" | "FAILED";

export interface NotificationRecord {
  id: string;
  userId: string;
  ownerId: string | null;
  eventType: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  payload: unknown;
  status: NotificationDeliveryStatus;
  readAt: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface NotificationPreferenceRecord {
  userId: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  overdueReminderDays: number;
  updatedAt: string;
}

export interface HealthStatusResponse {
  success: boolean;
  message: string;
  timestamp: string;
}
