import type { RequestHandler, Router } from "express";
import type { AdminController } from "../controllers/adminController.js";
import type { AnalyticsController } from "../controllers/analyticsController.js";
import type { AppVersionController } from "../controllers/appVersionController.js";
import type { AuditController } from "../controllers/auditController.js";
import type { AuthController } from "../controllers/authController.js";
import type { DashboardController } from "../controllers/dashboardController.js";
import type { DepositController } from "../controllers/depositController.js";
import type { ExpenseController } from "../controllers/expenseController.js";
import type { ExportController } from "../controllers/exportController.js";
import type { InvoiceController } from "../controllers/invoiceController.js";
import type { JobController } from "../controllers/jobController.js";
import type { NotificationController } from "../controllers/notificationController.js";
import type { PaymentController } from "../controllers/paymentController.js";
import type { PropertyController } from "../controllers/propertyController.js";
import type { RbacAdminController } from "../controllers/rbacAdminController.js";
import type { ReportController } from "../controllers/reportController.js";
import type { RoomCategoryController } from "../controllers/roomCategoryController.js";
import type { RoomController } from "../controllers/roomController.js";
import type { SubscriptionController } from "../controllers/subscriptionController.js";
import type { TenancyController } from "../controllers/tenancyController.js";
import type { TenantController } from "../controllers/tenantController.js";
import type { TenantPortalController } from "../controllers/tenantPortalController.js";
import type { UploadController } from "../controllers/uploadController.js";
import type { UtilityController } from "../controllers/utilityController.js";
import { createAdminRouter } from "./adminRoutes.js";
import {
  createAdminAnalyticsRouter,
  createPublicAnalyticsRouter,
} from "./analyticsRoutes.js";
import { createAppVersionRouter } from "./appVersionRoutes.js";
import { createAuditRouter } from "./auditRoutes.js";
import { createAuthRouter } from "./authRoutes.js";
import { createDashboardRouter } from "./dashboardRoutes.js";
import { createDepositRouter } from "./depositRoutes.js";
import { createDocsRouter } from "./docsRoutes.js";
import { createExpenseRouter } from "./expenseRoutes.js";
import { createExportRouter } from "./exportRoutes.js";
import { createHealthRouter } from "./healthRoutes.js";
import { createInvoiceRouter } from "./invoiceRoutes.js";
import { createJobRouter } from "./jobRoutes.js";
import { createNotificationRouter } from "./notificationRoutes.js";
import { createPaymentRouter } from "./paymentRoutes.js";
import { createPropertyRouter } from "./propertyRoutes.js";
import { createRbacAdminRouter } from "./rbacRoutes.js";
import { createReportRouter } from "./reportRoutes.js";
import { createRoomCategoryRouter } from "./roomCategoryRoutes.js";
import { createRoomRouter } from "./roomRoutes.js";
import { createSubscriptionRouter } from "./subscriptionRoutes.js";
import { createTenancyRouter } from "./tenancyRoutes.js";
import { createTenantPortalRouter } from "./tenantPortalRoutes.js";
import { createTenantRouter } from "./tenantRoutes.js";
import { createUploadRouter } from "./uploadRoutes.js";
import { createUtilityRouter } from "./utilityRoutes.js";

export interface RouteMount {
  path: string;
  router: Router;
}

export interface AppRoutesDeps {
  authController: AuthController;
  subscriptionController: SubscriptionController;
  adminController: AdminController;
  propertyController: PropertyController;
  roomController: RoomController;
  tenantController: TenantController;
  tenancyController: TenancyController;
  utilityController: UtilityController;
  invoiceController: InvoiceController;
  paymentController: PaymentController;
  depositController: DepositController;
  tenantPortalController: TenantPortalController;
  auditController: AuditController;
  dashboardController: DashboardController;
  rbacAdminController: RbacAdminController;
  expenseController: ExpenseController;
  reportController: ReportController;
  exportController: ExportController;
  notificationController: NotificationController;
  jobController: JobController;
  uploadController?: UploadController | undefined;
  roomCategoryController?: RoomCategoryController | undefined;
  appVersionController?: AppVersionController | undefined;
  analyticsController?: AnalyticsController | undefined;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
  requireAnyPermission: (codes: readonly string[]) => RequestHandler;
  apiPort?: number | undefined;
  optionalAuthenticate: RequestHandler;
  authRateLimiter?: RequestHandler | undefined;
  refreshRateLimiter?: RequestHandler | undefined;
  extraRoutes?: readonly RouteMount[] | undefined;
}

export { createAdminRouter } from "./adminRoutes.js";
export { createAuthRouter } from "./authRoutes.js";
export { createDocsRouter } from "./docsRoutes.js";
export { createHealthRouter } from "./healthRoutes.js";
export { createPropertyRouter } from "./propertyRoutes.js";
export { createRoomRouter } from "./roomRoutes.js";
export { createSubscriptionRouter } from "./subscriptionRoutes.js";
export { createTenancyRouter } from "./tenancyRoutes.js";
export { createTenantRouter } from "./tenantRoutes.js";

/**
 * Central route aggregator building all API route mounts.
 */
export const createAppRoutes = (deps: AppRoutesDeps): RouteMount[] => [
  { path: "/api/health", router: createHealthRouter() },
  {
    path: "/api/docs",
    router: createDocsRouter({ port: deps.apiPort }),
  },
  {
    path: "/api/v1/auth",
    router: createAuthRouter({
      authController: deps.authController,
      authenticate: deps.authenticate,
      optionalAuthenticate: deps.optionalAuthenticate,
      authRateLimiter: deps.authRateLimiter,
      refreshRateLimiter: deps.refreshRateLimiter,
    }),
  },
  {
    path: "/api/v1/subscriptions",
    router: createSubscriptionRouter({
      subscriptionController: deps.subscriptionController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/admin",
    router: createAdminRouter({
      adminController: deps.adminController,
      appVersionController: deps.appVersionController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/properties",
    router: createPropertyRouter({
      propertyController: deps.propertyController,
      roomController: deps.roomController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/rooms",
    router: createRoomRouter({
      roomController: deps.roomController,
      utilityController: deps.utilityController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/tenants",
    router: createTenantRouter({
      tenantController: deps.tenantController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/tenancies",
    router: createTenancyRouter({
      tenancyController: deps.tenancyController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/utility-charges",
    router: createUtilityRouter({
      utilityController: deps.utilityController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/invoices",
    router: createInvoiceRouter({
      invoiceController: deps.invoiceController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/payments",
    router: createPaymentRouter({
      paymentController: deps.paymentController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/deposits",
    router: createDepositRouter({
      depositController: deps.depositController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
      requireAnyPermission: deps.requireAnyPermission,
    }),
  },
  {
    path: "/api/v1/tenant/me",
    router: createTenantPortalRouter({
      tenantPortalController: deps.tenantPortalController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/audit-logs",
    router: createAuditRouter({
      auditController: deps.auditController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/dashboard",
    router: createDashboardRouter({
      dashboardController: deps.dashboardController,
      authenticate: deps.authenticate,
      requireAnyPermission: deps.requireAnyPermission,
    }),
  },
  {
    path: "/api/v1/admin",
    router: createRbacAdminRouter({
      rbacAdminController: deps.rbacAdminController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/expenses",
    router: createExpenseRouter({
      expenseController: deps.expenseController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/reports",
    router: createReportRouter({
      reportController: deps.reportController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/exports",
    router: createExportRouter({
      exportController: deps.exportController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/notifications",
    router: createNotificationRouter({
      notificationController: deps.notificationController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  {
    path: "/api/v1/jobs",
    router: createJobRouter({
      jobController: deps.jobController,
      authenticate: deps.authenticate,
      requirePermission: deps.requirePermission,
    }),
  },
  ...(deps.uploadController
    ? [
        {
          path: "/api/v1/uploads",
          router: createUploadRouter({
            uploadController: deps.uploadController,
            authenticate: deps.authenticate,
          }),
        },
      ]
    : []),
  ...(deps.roomCategoryController
    ? [
        {
          path: "/api/v1/room-categories",
          router: createRoomCategoryRouter({
            roomCategoryController: deps.roomCategoryController,
            authenticate: deps.authenticate,
            requirePermission: deps.requirePermission,
          }),
        },
      ]
    : []),
  ...(deps.appVersionController
    ? [
        {
          path: "/api/v1/app",
          router: createAppVersionRouter({
            appVersionController: deps.appVersionController,
          }),
        },
      ]
    : []),
  ...(deps.analyticsController
    ? [
        {
          path: "/api/v1/analytics",
          router: createPublicAnalyticsRouter({
            analyticsController: deps.analyticsController,
          }),
        },
        {
          path: "/api/v1/admin/analytics",
          router: createAdminAnalyticsRouter({
            analyticsController: deps.analyticsController,
            authenticate: deps.authenticate,
            requirePermission: deps.requirePermission,
          }),
        },
      ]
    : []),
  ...(deps.extraRoutes ?? []),
];
