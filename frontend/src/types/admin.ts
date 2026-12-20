export type PlanTier = "FREE" | "PAID";
export type BillingInterval = "MONTHLY" | "YEARLY";
export type SubscriptionState = "TRIAL" | "ACTIVE" | "GRACE" | "EXPIRED";
export type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "OTHER";
export type SubscriptionPaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";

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

export interface AdminOwnerDetail {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  createdAt: string;
  propertyCount: number;
  roomCount: number;
  subscriptions: SubscriptionRecord[];
  payments: SubscriptionPaymentRecord[];
}

export interface AssignSubscriptionPayload {
  planId: string;
  state: "TRIAL" | "ACTIVE";
  startsAt?: string;
  endsAt?: string;
}

export type AccountRole = "SUPER_ADMIN" | "OWNER" | "TENANT";

export interface PermissionCatalogItem {
  id: string;
  code: string;
  name: string;
  module: string;
}

export interface AccessRoleSummary {
  id: string;
  name: string;
  accountRole: AccountRole;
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
  accountRole: AccountRole;
  roles: Array<{
    id: string;
    name: string;
    accountRole: AccountRole;
    isSystem: boolean;
    isActive: boolean;
  }>;
  effectivePermissions: string[];
}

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

