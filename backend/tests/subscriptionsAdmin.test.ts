import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type { PrismaClient } from "../src/generated/prisma/client.js";

const FREE_PLAN_ID = "00000000-0000-4000-8000-000000000001";
const PAID_PLAN_ID = "00000000-0000-4000-8000-000000000002";
const OWNER_ID = "00000000-0000-4000-8000-000000000010";
const ADMIN_ID = "00000000-0000-4000-8000-000000000099";
const TENANT_ID = "00000000-0000-4000-8000-000000000050";

const decimalLike = (val: string) => ({
  toFixed: (d = 2) => Number(val).toFixed(d),
});

const createModule2MockPrisma = () => {
  const plans = [
    {
      id: FREE_PLAN_ID,
      code: "FREE",
      name: "Free Plan",
      tier: "FREE" as const,
      billingInterval: null,
      price: null,
      propertyLimit: 1,
      roomLimit: 20,
      trialDays: 0,
      graceDays: 0,
      isActive: true,
    },
    {
      id: PAID_PLAN_ID,
      code: "PAID_MONTHLY",
      name: "Paid Monthly Plan",
      tier: "PAID" as const,
      billingInterval: "MONTHLY" as const,
      price: decimalLike("499.00"),
      propertyLimit: null,
      roomLimit: null,
      trialDays: 30,
      graceDays: 7,
      isActive: true,
    },
  ];

  const owners = [
    {
      id: OWNER_ID,
      name: "Kiran Owner",
      email: "kiran@example.com",
      mobile_no: "9876543210",
      role: "OWNER" as const,
      createdAt: new Date("2026-12-01T00:00:00Z"),
    },
  ];

  const subscriptions: Array<{
    id: string;
    ownerId: string;
    planId: string;
    state: "SCHEDULED" | "TRIAL" | "ACTIVE" | "GRACE" | "EXPIRED" | "CANCELLED";
    startsAt: Date;
    endsAt: Date | null;
    trialEndsAt: Date | null;
    graceEndsAt: Date | null;
    priceSnapshot: ReturnType<typeof decimalLike> | null;
    propertyLimitSnapshot: number | null;
    roomLimitSnapshot: number | null;
    createdAt: Date;
  }> = [];

  const payments: Array<{
    id: string;
    ownerId: string;
    requestedPlanId: string;
    subscriptionId: string | null;
    amount: ReturnType<typeof decimalLike>;
    paidOn: Date;
    method: "CASH" | "UPI" | "BANK_TRANSFER" | "OTHER";
    reference: string | null;
    status: "PENDING" | "VERIFIED" | "REJECTED";
    verifiedById: string | null;
    verifiedAt: Date | null;
    rejectionReason: string | null;
    createdAt: Date;
  }> = [];

  const auditLogs: unknown[] = [];

  const mockPrisma = {
    $transaction: async <T>(fn: (tx: typeof mockPrisma) => Promise<T>) =>
      fn(mockPrisma),
    plan: {
      findMany: vi.fn(async () => plans.filter((p) => p.isActive)),
      findUnique: vi.fn(
        async ({ where }: { where: { id: string } }) =>
          plans.find((p) => p.id === where.id) ?? null
      ),
    },
    user: {
      findUnique: async () => ({ suspendedAt: null }),
      findMany: vi.fn(async () =>
        owners.map((o) => ({
          ...o,
          _count: { ownedProperties: 1, ownedRooms: 5 },
          subscriptions: subscriptions
            .filter(
              (s) =>
                s.ownerId === o.id &&
                ["TRIAL", "ACTIVE", "GRACE"].includes(s.state)
            )
            .map((s) => ({
              ...s,
              plan: plans.find((p) => p.id === s.planId),
            })),
        }))
      ),
      count: vi.fn(async () => owners.length),
      findFirst: vi.fn(
        async ({ where }: { where: { id: string; role?: string } }) => {
          const o = owners.find((item) => item.id === where.id);
          if (!o) return null;
          return {
            ...o,
            _count: { ownedProperties: 1, ownedRooms: 5 },
            subscriptions: subscriptions
              .filter((s) => s.ownerId === o.id)
              .map((s) => ({
                ...s,
                plan: plans.find((p) => p.id === s.planId),
              })),
            subscriptionPayments: payments.filter((p) => p.ownerId === o.id),
          };
        }
      ),
    },
    subscription: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { ownerId: string; state?: { in: string[] } };
        }) => {
          const list = subscriptions.filter((s) => {
            if (s.ownerId !== where.ownerId) return false;
            if (where.state && !where.state.in.includes(s.state)) return false;
            return true;
          });
          const match = list.at(-1);
          if (!match) return null;
          return {
            ...match,
            plan: plans.find((p) => p.id === match.planId),
          };
        }
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { ownerId: string; state: { in: string[] } };
          data: { state: "EXPIRED"; endsAt: Date };
        }) => {
          let count = 0;
          for (const sub of subscriptions) {
            if (
              sub.ownerId === where.ownerId &&
              where.state.in.includes(sub.state)
            ) {
              sub.state = data.state;
              sub.endsAt = data.endsAt;
              count += 1;
            }
          }
          return { count };
        }
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            ownerId: string;
            planId: string;
            state: "TRIAL" | "ACTIVE";
            startsAt: Date;
            endsAt: Date | null;
            trialEndsAt: Date | null;
            graceEndsAt: Date | null;
            priceSnapshot: ReturnType<typeof decimalLike> | null;
            propertyLimitSnapshot: number | null;
            roomLimitSnapshot: number | null;
          };
        }) => {
          const created = {
            id: `00000000-0000-4000-8000-00000000100${subscriptions.length + 1}`,
            ...data,
            createdAt: new Date(),
          };
          subscriptions.push(created);
          return {
            ...created,
            plan: plans.find((p) => p.id === created.planId),
          };
        }
      ),
    },
    subscriptionPayment: {
      findMany: vi.fn(
        async ({ where }: { where: { ownerId?: string; status?: string } }) =>
          payments.filter((p) => {
            if (where.ownerId && p.ownerId !== where.ownerId) return false;
            if (where.status && p.status !== where.status) return false;
            return true;
          })
      ),
      count: vi.fn(
        async ({ where }: { where: { ownerId?: string; status?: string } }) =>
          payments.filter((p) => {
            if (where.ownerId && p.ownerId !== where.ownerId) return false;
            if (where.status && p.status !== where.status) return false;
            return true;
          }).length
      ),
      findUnique: vi.fn(
        async ({ where }: { where: { id: string } }) =>
          payments.find((p) => p.id === where.id) ?? null
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            ownerId: string;
            requestedPlanId: string;
            amount: string;
            paidOn: Date;
            method: "CASH" | "UPI" | "BANK_TRANSFER" | "OTHER";
            reference: string | null;
            status: "PENDING";
          };
        }) => {
          const created = {
            id: `00000000-0000-4000-8000-00000000200${payments.length + 1}`,
            ownerId: data.ownerId,
            requestedPlanId: data.requestedPlanId,
            subscriptionId: null,
            amount: decimalLike(data.amount),
            paidOn: data.paidOn,
            method: data.method,
            reference: data.reference,
            status: data.status,
            verifiedById: null,
            verifiedAt: null,
            rejectionReason: null,
            createdAt: new Date(),
          };
          payments.push(created);
          return created;
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const target = payments.find((p) => p.id === where.id)!;
          Object.assign(target, data);
          return target;
        }
      ),
    },
    userRoleAssignment: {
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        if (where.userId === ADMIN_ID) {
          return [
            {
              role: {
                permissions: [
                  { permission: { code: "subscription.verify" } },
                  { permission: { code: "rbac.manage" } },
                ],
              },
            },
          ];
        }
        if (where.userId === OWNER_ID) {
          return [
            {
              role: {
                permissions: [
                  { permission: { code: "subscription.read" } },
                  { permission: { code: "subscription.submit" } },
                ],
              },
            },
          ];
        }
        return [];
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: unknown }) => {
        auditLogs.push(data);
        return data;
      }),
    },
  };

  return {
    prisma: mockPrisma as unknown as PrismaClient,
    subscriptions,
    payments,
    auditLogs,
  };
};

describe("Module 2 — Admin & Subscriptions", () => {
  const buildCtx = () => {
    const mock = createModule2MockPrisma();
    const container = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma: mock.prisma,
      disableAuthRateLimiter: true,
    });

    const ownerToken = container.tokenService.sign({
      id: OWNER_ID,
      role: "OWNER",
    });
    const adminToken = container.tokenService.sign({
      id: ADMIN_ID,
      role: "SUPER_ADMIN",
    });
    const tenantToken = container.tokenService.sign({
      id: TENANT_ID,
      role: "TENANT",
      ownerId: OWNER_ID,
    });

    return { ...mock, container, ownerToken, adminToken, tenantToken };
  };

  it("lists plans, rejects free-plan payment, and allows owner payment submission", async () => {
    const { container, ownerToken, tenantToken, auditLogs } = buildCtx();

    const plansRes = await request(container.app)
      .get("/api/v1/subscriptions/plans")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(plansRes.status).toBe(200);
    expect(plansRes.body.data.plans).toHaveLength(2);

    const tenantForbidden = await request(container.app)
      .post("/api/v1/subscriptions/payments")
      .set("Authorization", `Bearer ${tenantToken}`)
      .send({
        requestedPlanId: PAID_PLAN_ID,
        amount: "499.00",
        paidOn: "2026-12-13",
        method: "UPI",
      });
    expect(tenantForbidden.status).toBe(403);

    const freeErr = await request(container.app)
      .post("/api/v1/subscriptions/payments")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        requestedPlanId: FREE_PLAN_ID,
        amount: "100.00",
        paidOn: "2026-12-13",
        method: "UPI",
      });
    expect(freeErr.status).toBe(400);

    const submitRes = await request(container.app)
      .post("/api/v1/subscriptions/payments")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        requestedPlanId: PAID_PLAN_ID,
        amount: "499.00",
        paidOn: "2026-12-13",
        method: "UPI",
        reference: "UPI-REF-123",
      });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.data.payment.status).toBe("PENDING");
    expect(submitRes.body.data.payment.amount).toBe("499.00");
    expect(auditLogs).toHaveLength(1);
  });

  it("verifies a pending payment atomically once and blocks duplicate verification", async () => {
    const { container, ownerToken, adminToken } = buildCtx();

    const submitRes = await request(container.app)
      .post("/api/v1/subscriptions/payments")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        requestedPlanId: PAID_PLAN_ID,
        amount: "499.00",
        paidOn: "2026-12-13",
        method: "BANK_TRANSFER",
        reference: "NEFT-001",
      });
    const paymentId = submitRes.body.data.payment.id as string;

    // Owner cannot verify
    const ownerVerify = await request(container.app)
      .post(`/api/v1/admin/subscription-payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ decision: "VERIFIED" });
    expect(ownerVerify.status).toBe(403);

    // Verification activates subscription atomically
    const verifyRes = await request(container.app)
      .post(`/api/v1/admin/subscription-payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "VERIFIED" });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.payment.status).toBe("VERIFIED");
    expect(verifyRes.body.data.subscription.state).toBe("ACTIVE");
    expect(verifyRes.body.data.payment.subscriptionId).toBe(
      verifyRes.body.data.subscription.id
    );

    // Owner sees active subscription via /me
    const mySubRes = await request(container.app)
      .get("/api/v1/subscriptions/me")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(mySubRes.status).toBe(200);
    expect(mySubRes.body.data.subscription.state).toBe("ACTIVE");

    // Second verification fails with 409 CONFLICT
    const duplicateVerify = await request(container.app)
      .post(`/api/v1/admin/subscription-payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "VERIFIED" });
    expect(duplicateVerify.status).toBe(409);
  });

  it("requires rejectionReason on rejection and handles admin owner endpoints", async () => {
    const { container, ownerToken, adminToken, subscriptions } = buildCtx();

    const submitRes = await request(container.app)
      .post("/api/v1/subscriptions/payments")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        requestedPlanId: PAID_PLAN_ID,
        amount: "499.00",
        paidOn: "2026-12-13",
        method: "CASH",
      });
    const paymentId = submitRes.body.data.payment.id as string;

    const missingReason = await request(container.app)
      .post(`/api/v1/admin/subscription-payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "REJECTED" });
    expect(missingReason.status).toBe(400);

    const rejectRes = await request(container.app)
      .post(`/api/v1/admin/subscription-payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "REJECTED", rejectionReason: "Receipt unclear" });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.payment.status).toBe("REJECTED");
    expect(rejectRes.body.data.subscription).toBeNull();

    // Admin assigns TRIAL, then ACTIVE — prior TRIAL closes so only one live subscription remains
    const trialRes = await request(container.app)
      .post(`/api/v1/admin/owners/${OWNER_ID}/subscriptions`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ planId: PAID_PLAN_ID, state: "TRIAL" });
    expect(trialRes.status).toBe(201);
    expect(trialRes.body.data.subscription.state).toBe("TRIAL");

    const activeRes = await request(container.app)
      .post(`/api/v1/admin/owners/${OWNER_ID}/subscriptions`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ planId: PAID_PLAN_ID, state: "ACTIVE" });
    expect(activeRes.status).toBe(201);
    expect(activeRes.body.data.subscription.state).toBe("ACTIVE");
    expect(subscriptions.filter((s) => s.state === "ACTIVE")).toHaveLength(1);
    expect(subscriptions.filter((s) => s.state === "EXPIRED")).toHaveLength(1);

    // Admin inspects owners
    const ownersRes = await request(container.app)
      .get("/api/v1/admin/owners")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(ownersRes.status).toBe(200);
    expect(ownersRes.body.data).toHaveLength(1);
    expect(ownersRes.body.data[0].propertyCount).toBe(1);

    const ownerDetail = await request(container.app)
      .get(`/api/v1/admin/owners/${OWNER_ID}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(ownerDetail.status).toBe(200);
    expect(ownerDetail.body.data.owner.payments).toHaveLength(1);

    const notFoundOwner = await request(container.app)
      .get("/api/v1/admin/owners/00000000-0000-4000-8000-000000009999")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(notFoundOwner.status).toBe(404);
  });
});
