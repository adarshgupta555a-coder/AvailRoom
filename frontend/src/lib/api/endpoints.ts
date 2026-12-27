export const API_ENDPOINTS = {
  HEALTH: "/api/health",
  ANALYTICS: {
    TRACK: "/api/v1/analytics/track",
  },
  AUTH: {
    LOGIN: "/api/v1/auth/login",
    LOGOUT: "/api/v1/auth/logout",
    ME: "/api/v1/auth/me",
    CHANGE_PASSWORD: "/api/v1/auth/change-password",
    FORGOT_PASSWORD: "/api/v1/auth/forgot-password",
    RESET_PASSWORD: "/api/v1/auth/reset-password",
  },
  ADMIN: {
    OWNERS: "/api/v1/admin/owners",
    OWNER_DETAIL: (id: string) => `/api/v1/admin/owners/${id}`,
    ASSIGN_SUBSCRIPTION: (id: string) =>
      `/api/v1/admin/owners/${id}/subscriptions`,
    SUBSCRIPTION_PAYMENTS: "/api/v1/admin/subscription-payments",
    VERIFY_PAYMENT: (id: string) =>
      `/api/v1/admin/subscription-payments/${id}/verify`,
    PERMISSIONS: "/api/v1/admin/permissions",
    ROLES: "/api/v1/admin/roles",
    ROLE_DETAIL: (id: string) => `/api/v1/admin/roles/${id}`,
    DISABLE_ROLE: (id: string) => `/api/v1/admin/roles/${id}/disable`,
    ROLE_PERMISSIONS: (id: string) => `/api/v1/admin/roles/${id}/permissions`,
    USER_ROLES: (userId: string) => `/api/v1/admin/users/${userId}/roles`,
    REVOKE_USER_ROLE: (userId: string, roleId: string) =>
      `/api/v1/admin/users/${userId}/roles/${roleId}`,
    ANALYTICS_OVERVIEW: "/api/v1/admin/analytics/overview",
    ANALYTICS_REALTIME: "/api/v1/admin/analytics/realtime",
  },
  SUBSCRIPTIONS: {
    PLANS: "/api/v1/subscriptions/plans",
  },
  AUDIT: {
    LOGS: "/api/v1/audit-logs",
  },
  JOBS: {
    EXECUTIONS: "/api/v1/jobs/executions",
    RUN_MONTHLY_BILLING: "/api/v1/jobs/monthly-billing/run",
    RUN_OVERDUE_REMINDERS: "/api/v1/jobs/overdue-reminders/run",
    RUN_SUBSCRIPTION_AUTOMATION: "/api/v1/jobs/subscription-automation/run",
  },
  NOTIFICATIONS: {
    LIST: "/api/v1/notifications",
    READ_ALL: "/api/v1/notifications/read-all",
    READ_ONE: (id: string) => `/api/v1/notifications/${id}/read`,
    PREFERENCES: "/api/v1/notifications/preferences",
  },
} as const;
