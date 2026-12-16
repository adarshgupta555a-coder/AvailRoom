export const APP_ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  REGISTER: "/register",
  ADMIN_ROOT: "/admin",
  ADMIN_DASHBOARD: "/admin/dashboard",
  ADMIN_OWNERS: "/admin/owners",
  ADMIN_PLANS: "/admin/plans",
  ADMIN_SUBSCRIPTIONS: "/admin/subscriptions",
  ADMIN_PAYMENT_VERIFICATION: "/admin/payment-verification",
  ADMIN_ROLES: "/admin/roles",
  ADMIN_AUDIT_LOGS: "/admin/audit-logs",
} as const;

export const DORMANT_ROUTE_PREFIXES = ["/owner", "/tenant"] as const;
