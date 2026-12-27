import type { Application, RequestHandler } from "express";
import type { Logger } from "pino";
import { createApp, type RouteMount } from "./app.js";
import { createPrismaClient } from "./config/database.js";
import { createEnvConfig, type EnvConfig } from "./config/env.js";
import { createHttpLogger, createLogger } from "./config/logger.js";
import { createAdminController } from "./controllers/adminController.js";
import { createAnalyticsController } from "./controllers/analyticsController.js";
import { createAppVersionController } from "./controllers/appVersionController.js";
import { createAuditController } from "./controllers/auditController.js";
import { createAuthController } from "./controllers/authController.js";
import { createDashboardController } from "./controllers/dashboardController.js";
import { createDepositController } from "./controllers/depositController.js";
import { createExpenseController } from "./controllers/expenseController.js";
import { createExportController } from "./controllers/exportController.js";
import { createInvoiceController } from "./controllers/invoiceController.js";
import { createJobController } from "./controllers/jobController.js";
import { createNotificationController } from "./controllers/notificationController.js";
import { createPaymentController } from "./controllers/paymentController.js";
import { createPropertyController } from "./controllers/propertyController.js";
import { createRbacAdminController } from "./controllers/rbacAdminController.js";
import { createReportController } from "./controllers/reportController.js";
import { createRoomCategoryController } from "./controllers/roomCategoryController.js";
import { createRoomController } from "./controllers/roomController.js";
import { createSubscriptionController } from "./controllers/subscriptionController.js";
import { createTenancyController } from "./controllers/tenancyController.js";
import { createTenantController } from "./controllers/tenantController.js";
import { createTenantPortalController } from "./controllers/tenantPortalController.js";
import { createUploadController } from "./controllers/uploadController.js";
import { createUtilityController } from "./controllers/utilityController.js";
import type { PrismaClient } from "./generated/prisma/client.js";
import type { IAdminService } from "./interfaces/admin.js";
import type { IAnalyticsService } from "./interfaces/analytics.js";
import type { IAppVersionService } from "./interfaces/appVersion.js";
import type { IAuditQueryService, IAuditService } from "./interfaces/audit.js";
import type { IAuthService } from "./interfaces/auth.js";
import type { IDashboardService } from "./interfaces/dashboard.js";
import type { IDepositService } from "./interfaces/deposit.js";
import type { IExpenseService } from "./interfaces/expense.js";
import type { IInvoiceService } from "./interfaces/invoice.js";
import type { IJobAutomationService } from "./interfaces/job.js";
import type {
  EmailSender,
  INotificationService,
  PushSender,
} from "./interfaces/notification.js";
import type { IPaymentService } from "./interfaces/payment.js";
import type { IPropertyService } from "./interfaces/property.js";
import type { IRbacAdminService, IRbacService } from "./interfaces/rbac.js";
import type {
  IExportService,
  IFinancialReportService,
} from "./interfaces/report.js";
import type { IRoomService } from "./interfaces/room.js";
import type { PasswordHasher, TokenService } from "./interfaces/security.js";
import type { ISubscriptionService } from "./interfaces/subscription.js";
import type { ITenancyService } from "./interfaces/tenancy.js";
import type { ITenantService } from "./interfaces/tenant.js";
import type { ITenantPortalService } from "./interfaces/tenantPortal.js";
import type { IUtilityService } from "./interfaces/utility.js";
import {
  createBullMqManager,
  type BullMqManager,
} from "./jobs/bullmqManager.js";
import {
  createAuthMiddleware,
  createJwtTokenService,
  createOptionalAuthMiddleware,
} from "./middlewares/authMiddleware.js";
import {
  createRequireAnyPermission,
  createRequirePermission,
} from "./middlewares/permissionMiddleware.js";
import {
  createAuthRateLimiter,
  createRateLimiter,
  createRefreshRateLimiter,
  REFRESH_PATH,
} from "./middlewares/rateLimiter.js";
import { createAdminRepository } from "./repositories/adminRepository.js";
import { createAnalyticsRepository } from "./repositories/analyticsRepository.js";
import { createAppVersionRepository } from "./repositories/appVersionRepository.js";
import {
  createAuditQueryRepository,
  createAuditRepository,
} from "./repositories/auditRepository.js";
import { createBillingDocumentRepository } from "./repositories/billingDocumentRepository.js";
import { createDashboardRepository } from "./repositories/dashboardRepository.js";
import { createDepositRepository } from "./repositories/depositRepository.js";
import { createExpenseRepository } from "./repositories/expenseRepository.js";
import { createInvoiceRepository } from "./repositories/invoiceRepository.js";
import { createJobRepository } from "./repositories/jobRepository.js";
import { createNotificationRepository } from "./repositories/notificationRepository.js";
import { createPaymentRepository } from "./repositories/paymentRepository.js";
import { createPropertyRepository } from "./repositories/propertyRepository.js";
import { createRbacAdminRepository } from "./repositories/rbacAdminRepository.js";
import { createRbacRepository } from "./repositories/rbacRepository.js";
import { createRefreshSessionRepository } from "./repositories/refreshSessionRepository.js";
import { createFinancialReportRepository } from "./repositories/reportRepository.js";
import { createRoomCategoryRepository } from "./repositories/roomCategoryRepository.js";
import { createRoomRepository } from "./repositories/roomRepository.js";
import { createSubscriptionRepository } from "./repositories/subscriptionRepository.js";
import { createTenancyRepository } from "./repositories/tenancyRepository.js";
import { createTenantPortalRepository } from "./repositories/tenantPortalRepository.js";
import { createTenantRepository } from "./repositories/tenantRepository.js";
import { createUserRepository } from "./repositories/userRepository.js";
import { createUtilityRepository } from "./repositories/utilityRepository.js";
import { createAppRoutes } from "./routes/index.js";
import { createAdminService } from "./services/adminService.js";
import { createAnalyticsService } from "./services/analyticsService.js";
import { createAppVersionService } from "./services/appVersionService.js";
import {
  createAuditQueryService,
  createAuditService,
} from "./services/auditService.js";
import { createAuthService } from "./services/authService.js";
import { createDashboardService } from "./services/dashboardService.js";
import { createDepositService } from "./services/depositService.js";
import { createExpenseService } from "./services/expenseService.js";
import { createExportService } from "./services/exportService.js";
import { createInvoiceService } from "./services/invoiceService.js";
import { createJobAutomationService } from "./services/jobAutomationService.js";
import { createNotificationService } from "./services/notificationService.js";
import {
  createFcmPushSender,
  createNodemailerSender,
} from "./services/notificationTransports.js";
import { createPaymentService } from "./services/paymentService.js";
import { createPropertyService } from "./services/propertyService.js";
import { createRbacAdminService } from "./services/rbacAdminService.js";
import { createRbacService } from "./services/rbacService.js";
import { createFinancialReportService } from "./services/reportService.js";
import { createRoomCategoryService } from "./services/roomCategoryService.js";
import { createRoomService } from "./services/roomService.js";
import { createSubscriptionService } from "./services/subscriptionService.js";
import { createTenancyService } from "./services/tenancyService.js";
import { createTenantPortalService } from "./services/tenantPortalService.js";
import { createTenantService } from "./services/tenantService.js";
import { createUtilityService } from "./services/utilityService.js";
import { createPasswordHasher } from "./utils/password.js";

export interface ContainerOverrides {
  envSource?: Record<string, string | undefined> | undefined;
  logger?: Logger | undefined;
  prisma?: PrismaClient | undefined;
  routes?: readonly RouteMount[] | undefined;
  disableAuthRateLimiter?: boolean | undefined;
  emailSender?: EmailSender | undefined;
  pushSender?: PushSender | undefined;
}

export interface AppContainer {
  env: EnvConfig;
  logger: Logger;
  prisma: PrismaClient;
  passwordHasher: PasswordHasher;
  tokenService: TokenService;
  auditService: IAuditService;
  rbacService: IRbacService;
  authService: IAuthService;
  subscriptionService: ISubscriptionService;
  adminService: IAdminService;
  analyticsService: IAnalyticsService;
  appVersionService: IAppVersionService;
  propertyService: IPropertyService;
  roomService: IRoomService;
  tenantService: ITenantService;
  tenancyService: ITenancyService;
  utilityService: IUtilityService;
  invoiceService: IInvoiceService;
  paymentService: IPaymentService;
  depositService: IDepositService;
  tenantPortalService: ITenantPortalService;
  auditQueryService: IAuditQueryService;
  dashboardService: IDashboardService;
  rbacAdminService: IRbacAdminService;
  expenseService: IExpenseService;
  reportService: IFinancialReportService;
  exportService: IExportService;
  notificationService: INotificationService;
  jobService: IJobAutomationService;
  bullMqManager: BullMqManager;
  authenticate: RequestHandler;
  requirePermission: (permissionCode: string) => RequestHandler;
  requireAnyPermission: (permissionCodes: readonly string[]) => RequestHandler;
  app: Application;
}

/**
 * Central Dependency Injection wiring file connecting Repositories, Services,
 * Controllers, Routes, Middlewares, and the Express Application.
 */
export const createContainer = (
  overrides: ContainerOverrides = {}
): AppContainer => {
  const env = createEnvConfig(overrides.envSource);
  const isProduction = env.nodeEnv === "production";
  const logger =
    overrides.logger ??
    createLogger({
      level: env.logLevel,
      pretty: env.nodeEnv === "development",
    });

  if (env.jwtSecretIsEphemeral) {
    logger.warn(
      "JWT_SECRET is not set; using an ephemeral non-production secret"
    );
  }

  const prisma = overrides.prisma ?? createPrismaClient(env.databaseUrl);

  // Core security utilities
  const passwordHasher = createPasswordHasher();
  const tokenService = createJwtTokenService(
    env.jwtSecret,
    env.jwtExpiresIn,
    env.jwtRefreshSecret
  );

  // Repositories (DAL)
  const auditRepo = createAuditRepository(prisma);
  const rbacRepo = createRbacRepository(prisma);
  const userRepo = createUserRepository(prisma);
  const refreshSessionRepo = createRefreshSessionRepository(prisma);
  const subscriptionRepo = createSubscriptionRepository(prisma);
  const adminRepo = createAdminRepository(prisma);
  const analyticsRepo = createAnalyticsRepository(prisma);
  const appVersionRepo = createAppVersionRepository(prisma);
  const propertyRepo = createPropertyRepository(prisma);
  const roomCategoryRepo = createRoomCategoryRepository(prisma);
  const roomRepo = createRoomRepository(prisma);
  const tenantRepo = createTenantRepository(prisma);
  const tenancyRepo = createTenancyRepository(prisma);
  const utilityRepo = createUtilityRepository(prisma);
  const invoiceRepo = createInvoiceRepository(prisma);
  const paymentRepo = createPaymentRepository(prisma);
  const depositRepo = createDepositRepository(prisma);
  const tenantPortalRepo = createTenantPortalRepository(prisma);
  const billingDocumentRepo = createBillingDocumentRepository(prisma);
  const auditQueryRepo = createAuditQueryRepository(prisma);
  const dashboardRepo = createDashboardRepository(prisma);
  const rbacAdminRepo = createRbacAdminRepository(prisma);
  const expenseRepo = createExpenseRepository(prisma);
  const reportRepo = createFinancialReportRepository(prisma);
  const notificationRepo = createNotificationRepository(prisma);
  const jobRepo = createJobRepository(prisma);

  const emailSender =
    overrides.emailSender ??
    createNodemailerSender({
      host: env.smtpHost,
      port: env.smtpPort,
      user: env.smtpUser,
      pass: env.smtpPass,
      from: env.smtpFrom,
    });
  const pushSender =
    overrides.pushSender ??
    createFcmPushSender({
      projectId: env.fcmProjectId,
      clientEmail: env.fcmClientEmail,
      privateKey: env.fcmPrivateKey,
      logger,
    });

  // Services
  const auditService = createAuditService({ auditRepo });
  const rbacService = createRbacService({ rbacRepo });
  const notificationService = createNotificationService({
    notificationRepo,
    emailSender,
    pushSender,
    logger,
  });
  const canDispatchNotifications =
    typeof (prisma as { notification?: { create?: unknown } }).notification
      ?.create === "function" &&
    typeof (prisma as { user?: { findUnique?: unknown } }).user?.findUnique ===
      "function";
  const resolveTenantUserId = async (
    tenancyId: string,
    ownerId: string
  ): Promise<string | null> => {
    if (
      typeof (prisma as { tenancy?: { findFirst?: unknown } }).tenancy
        ?.findFirst !== "function"
    ) {
      return null;
    }
    const row = await prisma.tenancy.findFirst({
      where: { id: tenancyId, ownerId },
      select: { tenant: { select: { user_id: true } } },
    });
    return row?.tenant?.user_id ?? null;
  };
  const optionalNotificationService = canDispatchNotifications
    ? notificationService
    : undefined;
  const authService = createAuthService({
    userRepo,
    refreshSessionRepo,
    passwordHasher,
    tokenService,
    rbacService,
    auditService,
    emailSender,
  });
  const subscriptionService = createSubscriptionService({
    subscriptionRepo,
    auditService,
  });
  const adminService = createAdminService({
    adminRepo,
    subscriptionRepo,
    auditService,
    notificationService: optionalNotificationService,
    logger,
  });
  const propertyService = createPropertyService({
    propertyRepo,
    auditService,
  });
  const roomCategoryService = createRoomCategoryService({
    roomCategoryRepo,
    auditService,
  });
  const roomService = createRoomService({
    roomRepo,
    auditService,
  });
  const tenantService = createTenantService({
    tenantRepo,
    passwordHasher,
    auditService,
  });
  const tenancyService = createTenancyService({
    tenancyRepo,
    auditService,
    notificationService: optionalNotificationService,
    resolveTenantUserId,
    logger,
  });
  const utilityService = createUtilityService({
    utilityRepo,
    auditService,
  });
  const invoiceService = createInvoiceService({
    invoiceRepo,
    auditService,
    notificationService: optionalNotificationService,
    resolveTenantUserId,
    logger,
  });
  const paymentService = createPaymentService({
    paymentRepo,
    auditService,
    notificationService: optionalNotificationService,
    resolveTenantUserId,
    logger,
  });
  const depositService = createDepositService({
    depositRepo,
    auditService,
  });
  const tenantPortalService = createTenantPortalService({
    tenantPortalRepo,
    billingDocumentRepo,
    rbacService,
  });
  const auditQueryService = createAuditQueryService({
    auditQueryRepo,
  });
  const dashboardService = createDashboardService({
    dashboardRepo,
  });
  const rbacAdminService = createRbacAdminService({
    rbacAdminRepo,
    rbacService,
    auditService,
  });
  const expenseService = createExpenseService({
    expenseRepo,
    auditService,
  });
  const reportService = createFinancialReportService({
    reportRepo,
  });
  const exportService = createExportService({
    invoiceRepo,
    paymentRepo,
    depositRepo,
    billingDocumentRepo,
    expenseRepo,
    reportService,
  });
  const jobService = createJobAutomationService({
    prisma,
    jobRepo,
    invoiceRepo,
    notificationService,
    auditService,
    logger,
  });
  const appVersionService = createAppVersionService({
    appVersionRepo,
    fallbackEnv: {
      appAndroidVersionCode: env.appAndroidVersionCode,
      appAndroidVersionName: env.appAndroidVersionName,
      appAndroidApkUrl: env.appAndroidApkUrl,
      appAndroidMinSupportedVersionCode: env.appAndroidMinSupportedVersionCode,
      appAndroidForceUpdate: env.appAndroidForceUpdate,
      appAndroidReleaseNotes: env.appAndroidReleaseNotes,
    },
    auditService,
  });
  const analyticsService = createAnalyticsService({
    analyticsRepo,
  });
  const bullMqManager = createBullMqManager({
    redisUrl: env.redisUrl,
    enabled: env.enableBackgroundWorkers,
    timezone: env.businessTimezone,
    jobService,
    logger,
  });

  // Middlewares
  const checkTenantAccess =
    typeof (prisma as { tenant?: { findUnique?: unknown } }).tenant
      ?.findUnique === "function"
      ? (userId: string) => tenantRepo.isPortalActiveForUser(userId)
      : undefined;
  const authenticate = createAuthMiddleware(
    tokenService.verify,
    checkTenantAccess,
    (userId) => userRepo.isSuspended(userId)
  );
  const requirePermission = createRequirePermission({ rbacService });
  const requireAnyPermission = createRequireAnyPermission({ rbacService });
  const rateLimiter = createRateLimiter({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMax,
    skip: (req) => req.originalUrl.split("?")[0] === REFRESH_PATH,
  });
  const authRateLimiter = overrides.disableAuthRateLimiter
    ? undefined
    : createAuthRateLimiter();
  const refreshRateLimiter = overrides.disableAuthRateLimiter
    ? undefined
    : createRefreshRateLimiter();

  // Controllers & Routes
  const authController = createAuthController({
    authService,
    isProduction,
  });
  const subscriptionController = createSubscriptionController({
    subscriptionService,
  });
  const adminController = createAdminController({
    adminService,
  });
  const propertyController = createPropertyController({
    propertyService,
  });
  const roomCategoryController = createRoomCategoryController({
    roomCategoryService,
  });
  const roomController = createRoomController({
    roomService,
  });
  const tenantController = createTenantController({
    tenantService,
  });
  const tenancyController = createTenancyController({
    tenancyService,
  });
  const utilityController = createUtilityController({
    utilityService,
  });
  const invoiceController = createInvoiceController({
    invoiceService,
  });
  const paymentController = createPaymentController({
    paymentService,
  });
  const depositController = createDepositController({
    depositService,
    rbacService,
  });
  const tenantPortalController = createTenantPortalController({
    tenantPortalService,
  });
  const auditController = createAuditController({
    auditQueryService,
  });
  const dashboardController = createDashboardController({
    dashboardService,
  });
  const rbacAdminController = createRbacAdminController({
    rbacAdminService,
  });
  const expenseController = createExpenseController({
    expenseService,
  });
  const reportController = createReportController({
    reportService,
  });
  const exportController = createExportController({
    exportService,
  });
  const notificationController = createNotificationController({
    notificationService,
  });
  const jobController = createJobController({
    jobService,
  });
  const uploadController = createUploadController({
    cloudinaryCloudName: env.cloudinaryCloudName,
    cloudinaryApiKey: env.cloudinaryApiKey,
    cloudinaryApiSecret: env.cloudinaryApiSecret,
    publicBaseUrl: env.publicBaseUrl,
  });
  const appVersionController = createAppVersionController(appVersionService);
  const analyticsController = createAnalyticsController(analyticsService);
  const routes = createAppRoutes({
    authController,
    subscriptionController,
    adminController,
    propertyController,
    roomController,
    tenantController,
    tenancyController,
    utilityController,
    invoiceController,
    paymentController,
    depositController,
    tenantPortalController,
    auditController,
    dashboardController,
    rbacAdminController,
    expenseController,
    reportController,
    exportController,
    notificationController,
    jobController,
    uploadController,
    roomCategoryController,
    appVersionController,
    analyticsController,
    authenticate,
    requirePermission,
    requireAnyPermission,
    apiPort: env.port,
    optionalAuthenticate: createOptionalAuthMiddleware(tokenService.verify),
    authRateLimiter,
    refreshRateLimiter,
    extraRoutes: overrides.routes,
  });

  // Express application
  const app = createApp({
    authenticate,
    clientUrl: env.clientUrl,
    isProduction,
    httpLogger: createHttpLogger(logger),
    logger,
    rateLimiter,
    routes,
  });

  return {
    env,
    logger,
    prisma,
    passwordHasher,
    tokenService,
    auditService,
    rbacService,
    authService,
    subscriptionService,
    adminService,
    analyticsService,
    appVersionService,
    propertyService,
    roomService,
    tenantService,
    tenancyService,
    utilityService,
    invoiceService,
    paymentService,
    depositService,
    tenantPortalService,
    auditQueryService,
    dashboardService,
    rbacAdminService,
    expenseService,
    reportService,
    exportService,
    notificationService,
    jobService,
    bullMqManager,
    authenticate,
    requirePermission,
    requireAnyPermission,
    app,
  };
};
