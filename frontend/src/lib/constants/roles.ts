export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  OWNER: "OWNER",
  TENANT: "TENANT",
} as const;

export const PERMISSIONS = {
  SUBSCRIPTION_VERIFY: "subscription.verify",
  RBAC_MANAGE: "rbac.manage",
  AUDIT_READ: "audit.read",
  JOBS_MANAGE: "jobs.manage",
  NOTIFICATION_READ: "notification.read",
  NOTIFICATION_MANAGE: "notification.manage",
  ANALYTICS_READ: "analytics.read",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
