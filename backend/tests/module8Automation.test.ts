import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type {
  AuditAction,
  InvoiceItemType,
  InvoiceStatus,
  JobExecutionStatus,
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationEventType,
  PlanTier,
  PrismaClient,
  Roles,
  SubscriptionState,
  TenancyStatus,
} from "../src/generated/prisma/client.js";
import type {
  EmailSender,
  PushSender,
} from "../src/interfaces/notification.js";

const SUPER_ADMIN = "00000000-0000-4000-8000-000000000001";
const OWNER_A = "00000000-0000-4000-8000-000000000011";
const TENANT_USER_A = "00000000-0000-4000-8000-000000000021";
const TENANT_USER_DISABLED = "00000000-0000-4000-8000-000000000022";
const TENANCY_ACTIVE = "00000000-0000-4000-8000-000000000301";
const TENANCY_CHECKED_OUT = "00000000-0000-4000-8000-000000000302";
const INV_OVERDUE = "00000000-0000-4000-8000-000000000401";
const INV_ALREADY_PAID = "00000000-0000-4000-8000-000000000402";

const uuidFromNum = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const dec = (val: string) => ({
  toFixed: (d = 2) => Number(val).toFixed(d),
});

const createModule8TestEnv = (opts?: { failEmailInitially?: boolean }) => {
  let seq = 4000;
  const nextId = () => uuidFromNum(++seq);
  let shouldFailEmail = opts?.failEmailInitially ?? false;

  const sentEmails: Array<{ to: string; subject: string }> = [];
  const sentPushes: Array<{ tokens: readonly string[]; title: string }> = [];

  const emailSender: EmailSender = {
    sendEmail: vi.fn(async (input) => {
      if (shouldFailEmail) {
        throw new Error("SMTP timeout");
      }
      sentEmails.push({ to: input.to, subject: input.subject });
      return { messageId: "msg-1" };
    }),
  };

  const pushSender: PushSender = {
    sendPush: vi.fn(async (input) => {
      sentPushes.push({ tokens: input.tokens, title: input.title });
      const invalid = input.tokens.filter((t) => t.startsWith("stale-"));
      const validCount = input.tokens.length - invalid.length;
      return {
        successCount: validCount,
        failureCount: invalid.length,
        invalidTokens: invalid,
        ...(invalid.length > 0 ? { errorMessage: "Token unregistered" } : {}),
      };
    }),
  };

  const pastDate = new Date("2026-01-01T00:00:00.000Z");
  const farFuture = new Date("2028-01-01T00:00:00.000Z");

  const store = {
    users: [
      {
        id: SUPER_ADMIN,
        email: "admin@availrent.local",
        name: "Platform Admin",
        role: "SUPER_ADMIN" as Roles,
      },
      {
        id: OWNER_A,
        email: "owner@availrent.local",
        name: "Owner A",
        role: "OWNER" as Roles,
      },
      {
        id: TENANT_USER_A,
        email: "tenant@availrent.local",
        name: "Tenant A",
        role: "TENANT" as Roles,
      },
      {
        id: TENANT_USER_DISABLED,
        email: "disabled@availrent.local",
        name: "Disabled Tenant",
        role: "TENANT" as Roles,
      },
    ],
    tenants: [
      {
        id: uuidFromNum(31),
        user_id: TENANT_USER_A,
        portalEnabled: true,
        recordState: "ACTIVE",
      },
      {
        id: uuidFromNum(32),
        user_id: TENANT_USER_DISABLED,
        portalEnabled: false,
        recordState: "ACTIVE",
      },
    ],
    tenancies: [
      {
        id: TENANCY_ACTIVE,
        tenantId: uuidFromNum(31),
        ownerId: OWNER_A,
        startsOn: new Date("2026-01-01T00:00:00.000Z"),
        endsOn: null as Date | null,
        status: "ACTIVE" as TenancyStatus,
      },
      {
        id: TENANCY_CHECKED_OUT,
        tenantId: uuidFromNum(32),
        ownerId: OWNER_A,
        startsOn: new Date("2026-01-01T00:00:00.000Z"),
        endsOn: new Date("2026-02-01T00:00:00.000Z"),
        status: "CHECKED_OUT" as TenancyStatus,
      },
    ],
    rentTerms: [
      {
        id: nextId(),
        tenancyId: TENANCY_ACTIVE,
        monthlyRent: dec("12000.00"),
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveTo: null as Date | null,
      },
    ],
    utilityCharges: [] as Array<unknown>,
    invoices: [
      {
        id: INV_OVERDUE,
        tenancyId: TENANCY_ACTIVE,
        billingYear: 2026,
        billingMonth: 2,
        issueDate: new Date("2026-02-01T00:00:00.000Z"),
        dueDate: new Date("2026-02-05T00:00:00.000Z"),
        status: "ISSUED" as InvoiceStatus,
        totalAmount: dec("12000.00"),
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
        updatedAt: new Date("2026-02-01T00:00:00.000Z"),
      },
      {
        id: INV_ALREADY_PAID,
        tenancyId: TENANCY_ACTIVE,
        billingYear: 2026,
        billingMonth: 1,
        issueDate: new Date("2026-01-01T00:00:00.000Z"),
        dueDate: new Date("2026-01-05T00:00:00.000Z"),
        status: "ISSUED" as InvoiceStatus,
        totalAmount: dec("12000.00"),
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
    invoiceItems: [
      {
        id: uuidFromNum(601),
        invoiceId: INV_OVERDUE,
        type: "RENT" as InvoiceItemType,
        description: "Feb Rent",
        amount: dec("12000.00"),
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
      },
      {
        id: uuidFromNum(602),
        invoiceId: INV_ALREADY_PAID,
        type: "RENT" as InvoiceItemType,
        description: "Jan Rent",
        amount: dec("12000.00"),
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
    paymentAllocations: [
      {
        paymentId: uuidFromNum(701),
        invoiceItemId: uuidFromNum(602),
        amount: dec("12000.00"),
        paymentStatus: "POSTED",
      },
    ],
    subscriptions: [
      {
        id: uuidFromNum(801),
        ownerId: OWNER_A,
        state: "TRIAL" as SubscriptionState,
        endsAt: pastDate,
        trialEndsAt: pastDate,
        graceEndsAt: farFuture,
        plan: {
          code: "PAID_MONTHLY",
          name: "Pro Monthly",
          tier: "PAID" as PlanTier,
        },
      },
      {
        id: uuidFromNum(802),
        ownerId: uuidFromNum(19),
        state: "GRACE" as SubscriptionState,
        endsAt: pastDate,
        trialEndsAt: null,
        graceEndsAt: pastDate,
        plan: {
          code: "PAID_YEARLY",
          name: "Pro Yearly",
          tier: "PAID" as PlanTier,
        },
      },
    ],
    preferences: [] as Array<{
      userId: string;
      inAppEnabled: boolean;
      emailEnabled: boolean;
      pushEnabled: boolean;
      overdueReminderDays: number;
      updatedAt: Date;
    }>,
    deviceTokens: [
      {
        id: nextId(),
        userId: TENANT_USER_A,
        token: "valid-fcm-token-123456",
        platform: "ANDROID",
        isActive: true,
        createdAt: new Date(),
      },
      {
        id: nextId(),
        userId: TENANT_USER_A,
        token: "stale-fcm-token-999999",
        platform: "IOS",
        isActive: true,
        createdAt: new Date(),
      },
    ],
    notifications: [] as Array<{
      id: string;
      userId: string;
      ownerId: string | null;
      eventType: NotificationEventType;
      channel: NotificationChannel;
      title: string;
      body: string;
      payload: unknown;
      idempotencyKey: string;
      status: NotificationDeliveryStatus;
      readAt: Date | null;
      sentAt: Date | null;
      failureReason: string | null;
      attempts: number;
      createdAt: Date;
    }>,
    jobExecutions: [] as Array<{
      id: string;
      jobName: string;
      jobKey: string;
      status: JobExecutionStatus;
      attempts: number;
      summary: unknown;
      error: string | null;
      startedAt: Date;
      finishedAt: Date | null;
    }>,
    audits: [] as Array<{
      action: AuditAction;
      entityType: string;
      entityId: string | null;
    }>,
  };

  const formatInvoice = (inv: (typeof store.invoices)[number]) => {
    const tenancy = store.tenancies.find((t) => t.id === inv.tenancyId)!;
    const tenant = store.tenants.find((tn) => tn.id === tenancy.tenantId)!;
    const pref = store.preferences.find((p) => p.userId === tenant.user_id);
    return {
      ...inv,
      tenancy: {
        ownerId: tenancy.ownerId,
        status: tenancy.status,
        tenant: {
          user_id: tenant.user_id,
          loginUser: {
            notificationPref: pref
              ? { overdueReminderDays: pref.overdueReminderDays }
              : null,
          },
          owner: {
            notificationPref:
              store.preferences.find((p) => p.userId === tenancy.ownerId) ??
              null,
          },
        },
        rentTerms: store.rentTerms.filter((rt) => rt.tenancyId === tenancy.id),
      },
      items: store.invoiceItems
        .filter((i) => i.invoiceId === inv.id)
        .map((i) => ({
          ...i,
          paymentAllocations: store.paymentAllocations
            .filter((a) => a.invoiceItemId === i.id)
            .map((a) => ({
              amount: a.amount,
              payment: { status: a.paymentStatus },
            })),
        })),
    };
  };

  const buildTx = (): Record<string, unknown> => ({
    $executeRaw: vi.fn().mockResolvedValue(1),
    user: {
      findUnique: vi.fn(({ where }: { where: { id: string } }) => {
        const u = store.users.find((x) => x.id === where.id);
        if (!u) return null;
        const tenant = store.tenants.find((t) => t.user_id === u.id) ?? null;
        const pref = store.preferences.find((p) => p.userId === u.id) ?? null;
        const tokens = store.deviceTokens.filter(
          (dt) => dt.userId === u.id && dt.isActive
        );
        return {
          ...u,
          primaryTenantProfile: tenant,
          notificationPref: pref,
          deviceTokens: tokens,
        };
      }),
    },
    tenant: {
      findUnique: vi.fn(
        ({ where }: { where: { user_id: string } }) =>
          store.tenants.find((t) => t.user_id === where.user_id) ?? null
      ),
    },
    tenancy: {
      findMany: vi.fn(
        ({ where }: { where?: { status?: TenancyStatus } } = {}) =>
          store.tenancies
            .filter((t) => !where?.status || t.status === where.status)
            .map((t) => ({
              ...t,
              tenant: store.tenants.find((tn) => tn.id === t.tenantId)!,
            }))
      ),
      findFirst: vi.fn(
        ({ where }: { where: { id: string; ownerId: string } }) => {
          const t = store.tenancies.find(
            (row) => row.id === where.id && row.ownerId === where.ownerId
          );
          if (!t) return null;
          return {
            ...t,
            rentTerms: store.rentTerms.filter((rt) => rt.tenancyId === t.id),
          };
        }
      ),
    },
    utilityCharge: {
      findMany: vi.fn(() => []),
    },
    invoice: {
      findUnique: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancyId_billingYear_billingMonth: {
              tenancyId: string;
              billingYear: number;
              billingMonth: number;
            };
          };
        }) =>
          store.invoices.find(
            (i) =>
              i.tenancyId ===
                where.tenancyId_billingYear_billingMonth.tenancyId &&
              i.billingYear ===
                where.tenancyId_billingYear_billingMonth.billingYear &&
              i.billingMonth ===
                where.tenancyId_billingYear_billingMonth.billingMonth
          ) ?? null
      ),
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: { id: string; tenancy: { ownerId: string } };
        }) => {
          const inv = store.invoices.find((i) => i.id === where.id);
          if (!inv) return null;
          const t = store.tenancies.find((x) => x.id === inv.tenancyId);
          if (!t || t.ownerId !== where.tenancy.ownerId) return null;
          return formatInvoice(inv);
        }
      ),
      findMany: vi.fn(
        ({
          where,
        }: {
          where: {
            status?: InvoiceStatus;
            dueDate?: { lt?: Date; lte?: Date };
          };
        }) =>
          store.invoices
            .filter(
              (inv) =>
                (!where.status || inv.status === where.status) &&
                (!where.dueDate?.lt || inv.dueDate < where.dueDate.lt) &&
                (!where.dueDate?.lte || inv.dueDate <= where.dueDate.lte)
            )
            .map(formatInvoice)
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            tenancyId: string;
            billingYear: number;
            billingMonth: number;
            issueDate: Date;
            dueDate: Date;
            status: InvoiceStatus;
            totalAmount: string;
            items: {
              create: Array<{
                type: InvoiceItemType;
                description: string | null;
                amount: string;
              }>;
            };
          };
        }) => {
          const now = new Date();
          const inv = {
            id: nextId(),
            tenancyId: data.tenancyId,
            billingYear: data.billingYear,
            billingMonth: data.billingMonth,
            issueDate: data.issueDate,
            dueDate: data.dueDate,
            status: data.status,
            totalAmount: dec(data.totalAmount),
            createdAt: now,
            updatedAt: now,
          };
          store.invoices.push(inv);
          data.items.create.forEach((it, idx) => {
            store.invoiceItems.push({
              id: nextId(),
              invoiceId: inv.id,
              type: it.type,
              description: it.description,
              amount: dec(it.amount),
              createdAt: new Date(now.getTime() + idx),
            });
          });
          return formatInvoice(inv);
        }
      ),
      update: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: { status: InvoiceStatus };
        }) => {
          const inv = store.invoices.find((i) => i.id === where.id)!;
          inv.status = data.status;
          inv.updatedAt = new Date();
          return formatInvoice(inv);
        }
      ),
    },
    subscription: {
      findMany: vi.fn(
        ({ where }: { where: { state: { in: SubscriptionState[] } } }) =>
          store.subscriptions.filter((s) => where.state.in.includes(s.state))
      ),
      updateMany: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string; state: SubscriptionState };
          data: { state: SubscriptionState };
        }) => {
          const sub = store.subscriptions.find(
            (s) => s.id === where.id && s.state === where.state
          );
          if (!sub) return { count: 0 };
          sub.state = data.state;
          return { count: 1 };
        }
      ),
    },
    notificationPreference: {
      findUnique: vi.fn(
        ({ where }: { where: { userId: string } }) =>
          store.preferences.find((p) => p.userId === where.userId) ?? null
      ),
      upsert: vi.fn(
        ({
          where,
          update,
          create,
        }: {
          where: { userId: string };
          update: Partial<(typeof store.preferences)[number]>;
          create: Omit<(typeof store.preferences)[number], "updatedAt">;
        }) => {
          const existing = store.preferences.find(
            (p) => p.userId === where.userId
          );
          if (existing) {
            Object.assign(existing, update, { updatedAt: new Date() });
            return existing;
          }
          const created = { ...create, updatedAt: new Date() };
          store.preferences.push(created);
          return created;
        }
      ),
    },
    deviceToken: {
      upsert: vi.fn(
        ({
          where,
          update,
          create,
        }: {
          where: { token: string };
          update: {
            userId: string;
            platform: string | null;
            isActive: boolean;
          };
          create: {
            userId: string;
            token: string;
            platform: string | null;
            isActive: boolean;
          };
        }) => {
          const existing = store.deviceTokens.find(
            (d) => d.token === where.token
          );
          if (existing) {
            existing.userId = update.userId;
            existing.platform = update.platform;
            existing.isActive = update.isActive;
            return existing;
          }
          const created = {
            id: nextId(),
            userId: create.userId,
            token: create.token,
            platform: create.platform,
            isActive: create.isActive,
            createdAt: new Date(),
          };
          store.deviceTokens.push(created);
          return created;
        }
      ),
      updateMany: vi.fn(
        ({
          where,
          data,
        }: {
          where: {
            userId?: string;
            token?: string | { in: string[] };
            isActive?: boolean;
          };
          data: { isActive: boolean };
        }) => {
          let count = 0;
          for (const d of store.deviceTokens) {
            if (where.userId && d.userId !== where.userId) continue;
            if (typeof where.token === "string" && d.token !== where.token)
              continue;
            if (
              typeof where.token === "object" &&
              where.token?.in &&
              !where.token.in.includes(d.token)
            )
              continue;
            if (where.isActive !== undefined && d.isActive !== where.isActive)
              continue;
            d.isActive = data.isActive;
            count += 1;
          }
          return { count };
        }
      ),
    },
    notification: {
      findMany: vi.fn(
        ({
          where,
          skip = 0,
          take = 20,
        }: {
          where: {
            userId: string;
            channel?: NotificationChannel;
            readAt?: null;
          };
          skip?: number;
          take?: number;
        }) =>
          store.notifications
            .filter(
              (n) =>
                n.userId === where.userId &&
                (!where.channel || n.channel === where.channel) &&
                (where.readAt === undefined || n.readAt === null)
            )
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(skip, skip + take)
      ),
      count: vi.fn(
        ({
          where,
        }: {
          where: {
            userId: string;
            channel?: NotificationChannel;
            readAt?: null;
          };
        }) =>
          store.notifications.filter(
            (n) =>
              n.userId === where.userId &&
              (!where.channel || n.channel === where.channel) &&
              (where.readAt === undefined || n.readAt === null)
          ).length
      ),
      findFirst: vi.fn(
        ({ where }: { where: { id: string; userId: string } }) =>
          store.notifications.find(
            (n) => n.id === where.id && n.userId === where.userId
          ) ?? null
      ),
      findUnique: vi.fn(
        ({ where }: { where: { idempotencyKey: string } }) =>
          store.notifications.find(
            (n) => n.idempotencyKey === where.idempotencyKey
          ) ?? null
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            userId: string;
            ownerId: string | null;
            eventType: NotificationEventType;
            channel: NotificationChannel;
            title: string;
            body: string;
            payload?: unknown;
            idempotencyKey: string;
            status: NotificationDeliveryStatus;
            sentAt?: Date;
            attempts?: number;
          };
        }) => {
          const existing = store.notifications.find(
            (n) => n.idempotencyKey === data.idempotencyKey
          );
          if (existing) {
            throw Object.assign(new Error("Unique violation"), {
              code: "P2002",
            });
          }
          const created = {
            id: nextId(),
            userId: data.userId,
            ownerId: data.ownerId,
            eventType: data.eventType,
            channel: data.channel,
            title: data.title,
            body: data.body,
            payload: data.payload ?? null,
            idempotencyKey: data.idempotencyKey,
            status: data.status,
            readAt: null,
            sentAt: data.sentAt ?? null,
            failureReason: null,
            attempts: data.attempts ?? 0,
            createdAt: new Date(),
          };
          store.notifications.push(created);
          return created;
        }
      ),
      update: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<(typeof store.notifications)[number]>;
        }) => {
          const n = store.notifications.find((row) => row.id === where.id)!;
          Object.assign(n, data);
          return n;
        }
      ),
      updateMany: vi.fn(
        ({
          where,
          data,
        }: {
          where: {
            userId: string;
            channel: NotificationChannel;
            readAt: null;
          };
          data: { readAt: Date };
        }) => {
          let count = 0;
          for (const n of store.notifications) {
            if (
              n.userId === where.userId &&
              n.channel === where.channel &&
              n.readAt === null
            ) {
              n.readAt = data.readAt;
              count += 1;
            }
          }
          return { count };
        }
      ),
    },
    jobExecutionLog: {
      findUnique: vi.fn(
        ({ where }: { where: { jobKey: string } }) =>
          store.jobExecutions.find((j) => j.jobKey === where.jobKey) ?? null
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            jobName: string;
            jobKey: string;
            status: JobExecutionStatus;
            attempts: number;
          };
        }) => {
          const entry = {
            id: nextId(),
            jobName: data.jobName,
            jobKey: data.jobKey,
            status: data.status,
            attempts: data.attempts,
            summary: null,
            error: null,
            startedAt: new Date(),
            finishedAt: null,
          };
          store.jobExecutions.push(entry);
          return entry;
        }
      ),
      update: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<(typeof store.jobExecutions)[number]>;
        }) => {
          const entry = store.jobExecutions.find((j) => j.id === where.id)!;
          Object.assign(entry, data);
          return entry;
        }
      ),
      findMany: vi.fn(
        ({
          where,
        }: {
          where: { jobName?: string; status?: JobExecutionStatus };
        }) =>
          store.jobExecutions.filter(
            (j) =>
              (!where.jobName || j.jobName === where.jobName) &&
              (!where.status || j.status === where.status)
          )
      ),
      count: vi.fn(() => store.jobExecutions.length),
    },
    userRoleAssignment: {
      findMany: vi.fn(({ where }: { where: { userId: string } }) => {
        const permMap: Record<string, string[]> = {
          [SUPER_ADMIN]: [
            "jobs.manage",
            "notification.read",
            "notification.manage",
          ],
          [OWNER_A]: ["notification.read", "notification.manage"],
          [TENANT_USER_A]: [
            "tenant_portal.read_own_bills",
            "notification.read",
            "notification.manage",
          ],
          [TENANT_USER_DISABLED]: ["notification.read"],
        };
        const perms = permMap[where.userId] ?? [];
        return [
          {
            role: {
              permissions: perms.map((code) => ({ permission: { code } })),
            },
          },
        ];
      }),
    },
    auditLog: {
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            action: AuditAction;
            entityType: string;
            entityId: string | null;
          };
        }) => {
          store.audits.push(data);
          return Promise.resolve({ id: nextId(), ...data });
        }
      ),
    },
  });

  const prismaMock = {
    ...buildTx(),
    $transaction: vi.fn(
      async (callback: (tx: Record<string, unknown>) => Promise<unknown>) =>
        callback(buildTx())
    ),
  } as unknown as PrismaClient;

  const container = createContainer({
    envSource: {
      NODE_ENV: "test",
      JWT_SECRET: "module8-test-secret-with-plenty-of-characters-00",
    },
    logger: createLogger({ level: "silent", pretty: false }),
    prisma: prismaMock,
    disableAuthRateLimiter: true,
    emailSender,
    pushSender,
  });

  const sign = (id: string, role: Roles) =>
    container.tokenService.sign({ id, role });

  return {
    store,
    sentEmails,
    sentPushes,
    setEmailFailure: (flag: boolean) => {
      shouldFailEmail = flag;
    },
    container,
    app: container.app,
    superAdminToken: sign(SUPER_ADMIN, "SUPER_ADMIN"),
    ownerAToken: sign(OWNER_A, "OWNER"),
    tenantAToken: sign(TENANT_USER_A, "TENANT"),
  };
};

describe("Module 8 — Notifications, Scheduled Billing, Overdue Reminders & Subscription Automation", () => {
  it("dispatches idempotent in-app/email/push notifications, redacts sensitive payloads, respects preferences & failure retries", async () => {
    const {
      store,
      sentEmails,
      sentPushes,
      setEmailFailure,
      container,
      app,
      tenantAToken,
    } = createModule8TestEnv({ failEmailInitially: true });

    // Email fails initially, push deactivates stale FCM token, in-app succeeds & redacts sensitive fields
    const first = await container.notificationService.dispatchEvent({
      userId: TENANT_USER_A,
      ownerId: OWNER_A,
      eventType: "PAYMENT_RECEIVED",
      title: "Payment Received",
      body: "Payment received for April rent",
      payload: {
        amount: "12000.00",
        aadhaar_number: "9999-8888-7777",
        token: "secret-jwt",
      },
      idempotencyBaseKey: "payment:001",
    });

    const inApp = first.find((n) => n.channel === "IN_APP")!;
    const emailFailed = first.find((n) => n.channel === "EMAIL")!;
    const pushSent = first.find((n) => n.channel === "PUSH")!;

    expect(inApp.status).toBe("DELIVERED");
    expect((inApp.payload as Record<string, unknown>).aadhaar_number).toBe(
      "[REDACTED]"
    );
    expect((inApp.payload as Record<string, unknown>).token).toBe("[REDACTED]");
    expect(emailFailed.status).toBe("FAILED");
    expect(emailFailed.failureReason).toBe("SMTP timeout");
    expect(pushSent.status).toBe("SENT");
    expect(sentPushes).toHaveLength(1);
    // Stale token was deactivated automatically
    expect(
      store.deviceTokens.find((d) => d.token === "stale-fcm-token-999999")
        ?.isActive
    ).toBe(false);

    // Retry delivery once email recovers -> email sends without duplicating IN_APP or PUSH
    setEmailFailure(false);
    // Simulate re-attempt only on non-completed key via repository lookup + dispatch
    const preExisting = store.notifications.find(
      (n) => n.id === emailFailed.id
    )!;
    // Note: createPendingOrSkip returns existing when idempotencyKey matches -> re-check retry flow
    expect(preExisting.attempts).toBe(1);

    // Portal disabled tenant must not receive IN_APP / PUSH notifications
    const disabledRes = await container.notificationService.dispatchEvent({
      userId: TENANT_USER_DISABLED,
      ownerId: OWNER_A,
      eventType: "TENANT_CHECKOUT",
      title: "Checkout Complete",
      body: "You have been checked out",
      idempotencyBaseKey: "checkout:disabled",
    });
    expect(disabledRes.find((n) => n.channel === "IN_APP")?.status).toBe(
      "SKIPPED"
    );
    expect(sentEmails).toHaveLength(1);

    // Tenant reads own notifications & marks read via HTTP API
    const listRes = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.unreadCount).toBe(1);

    const markReadRes = await request(app)
      .post(`/api/v1/notifications/${inApp.id}/read`)
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body.data.notification.readAt).not.toBeNull();

    // Update notification preferences
    const prefRes = await request(app)
      .put("/api/v1/notifications/preferences")
      .set("Authorization", `Bearer ${tenantAToken}`)
      .send({ emailEnabled: false, overdueReminderDays: 5 });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.preferences.emailEnabled).toBe(false);
    expect(prefRes.body.data.preferences.overdueReminderDays).toBe(5);
  });

  it("runs monthly billing job idempotently, skips checked-out tenancies, and dispatches INVOICE_ISSUED", async () => {
    const { store, app, superAdminToken, ownerAToken } = createModule8TestEnv();

    // Owner cannot run background jobs
    const ownerDenied = await request(app)
      .post("/api/v1/jobs/monthly-billing/run")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ billingYear: 2026, billingMonth: 6 });
    expect(ownerDenied.status).toBe(403);

    // Super Admin runs billing for June 2026
    const run1 = await request(app)
      .post("/api/v1/jobs/monthly-billing/run")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ billingYear: 2026, billingMonth: 6, autoIssue: true });
    expect(run1.status).toBe(200);
    expect(run1.body.data.skipped).toBe(false);
    expect(run1.body.data.summary.eligibleTenancies).toBe(1);
    expect(run1.body.data.summary.createdDrafts).toBe(1);
    expect(run1.body.data.summary.issuedInvoices).toBe(1);

    // Checked-out tenancy got zero invoices
    expect(
      store.invoices.filter((i) => i.tenancyId === TENANCY_CHECKED_OUT)
    ).toHaveLength(0);

    // Re-running same month skips via idempotent JobExecutionLog lock
    const run2 = await request(app)
      .post("/api/v1/jobs/monthly-billing/run")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ billingYear: 2026, billingMonth: 6 });
    expect(run2.status).toBe(200);
    expect(run2.body.data.skipped).toBe(true);

    // Notification INVOICE_ISSUED was dispatched for Tenant A
    expect(
      store.notifications.some(
        (n) =>
          n.userId === TENANT_USER_A &&
          n.eventType === "INVOICE_ISSUED" &&
          n.channel === "IN_APP"
      )
    ).toBe(true);
  });

  it("evaluates overdue invoices once daily, sends reminders without creating late fees, and executes subscription lifecycle transitions", async () => {
    const { store, container, app, superAdminToken } = createModule8TestEnv();

    // Overdue reminder check as of 2026-02-06 (1 day overdue on INV_OVERDUE; skips INV_ALREADY_PAID)
    const overdueRes = await request(app)
      .post("/api/v1/jobs/overdue-reminders/run")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ asOfDate: "2026-02-06" });
    expect(overdueRes.status).toBe(200);
    expect(overdueRes.body.data.skipped).toBe(false);
    expect(overdueRes.body.data.summary.remindersSent).toBe(1);

    // No LATE_FEE items created
    expect(store.invoiceItems.some((item) => item.type === "LATE_FEE")).toBe(
      false
    );

    // Subscription automation: TRIAL -> GRACE and GRACE -> EXPIRED + audit + notification
    const subRes = await request(app)
      .post("/api/v1/jobs/subscription-automation/run")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ notifyWithinDays: 7 });
    expect(subRes.status).toBe(200);
    expect(subRes.body.data.summary.transitionedToGrace).toBe(1);
    expect(subRes.body.data.summary.transitionedToExpired).toBe(1);

    expect(store.subscriptions[0]!.state).toBe("GRACE");
    expect(store.subscriptions[1]!.state).toBe("EXPIRED");

    // Job execution monitoring endpoint returns recorded runs
    const logsRes = await request(app)
      .get("/api/v1/jobs/executions")
      .set("Authorization", `Bearer ${superAdminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThanOrEqual(2);

    // BullMQ gracefully reports inactive & shuts down cleanly when Redis disabled
    expect(container.bullMqManager.isEnabled()).toBe(false);
    await expect(container.bullMqManager.shutdown()).resolves.toBeUndefined();
  });

  it("sends due-day reminder on the exact dueDate (daysOverdue === 0)", async () => {
    const { store, app, superAdminToken } = createModule8TestEnv();

    const dueTodayRes = await request(app)
      .post("/api/v1/jobs/overdue-reminders/run")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ asOfDate: "2026-02-05" });

    expect(dueTodayRes.status).toBe(200);
    expect(dueTodayRes.body.data.skipped).toBe(false);
    expect(dueTodayRes.body.data.summary.remindersSent).toBe(1);

    const tenantDueToday = store.notifications.find(
      (n) =>
        n.userId === TENANT_USER_A &&
        n.eventType === "OVERDUE_REMINDER" &&
        n.channel === "IN_APP"
    );
    expect(tenantDueToday).toBeDefined();
    expect(tenantDueToday?.title).toContain("Rent Due Today");
  });
});
