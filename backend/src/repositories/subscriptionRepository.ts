import { badRequest, conflict, notFound } from "../errors/appError.js";
import type {
  BillingInterval,
  PrismaClient,
  SubscriptionPaymentStatus,
} from "../generated/prisma/client.js";
import type {
  AdminSubscriptionPaymentRecord,
  AssignSubscriptionRepoInput,
  CreatePendingPaymentData,
  ISubscriptionRepository,
  PlanRecord,
  SubscriptionPaymentRecord,
  SubscriptionRecord,
  VerifyPaymentRepoInput,
} from "../interfaces/subscription.js";

const addBillingInterval = (
  start: Date,
  interval: BillingInterval | null
): Date | null => {
  if (!interval) return null;
  const end = new Date(start.getTime());
  if (interval === "MONTHLY") end.setUTCMonth(end.getUTCMonth() + 1);
  if (interval === "QUARTERLY") end.setUTCMonth(end.getUTCMonth() + 3);
  if (interval === "YEARLY") end.setUTCFullYear(end.getUTCFullYear() + 1);
  return end;
};

const addDays = (date: Date, days: number): Date => {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
};

const toPlanRecord = (row: {
  id: string;
  code: string;
  name: string;
  tier: PlanRecord["tier"];
  billingInterval: PlanRecord["billingInterval"];
  price: { toFixed(d?: number): string } | null;
  propertyLimit: number | null;
  roomLimit: number | null;
  trialDays: number;
  graceDays: number;
  isActive: boolean;
}): PlanRecord => ({
  id: row.id,
  code: row.code,
  name: row.name,
  tier: row.tier,
  billingInterval: row.billingInterval,
  price: row.price ? row.price.toFixed(2) : null,
  propertyLimit: row.propertyLimit,
  roomLimit: row.roomLimit,
  trialDays: row.trialDays,
  graceDays: row.graceDays,
  isActive: row.isActive,
});

export const toSubscriptionRecord = (row: {
  id: string;
  ownerId: string;
  planId: string;
  state: SubscriptionRecord["state"];
  startsAt: Date;
  endsAt: Date | null;
  trialEndsAt: Date | null;
  graceEndsAt: Date | null;
  priceSnapshot: { toFixed(d?: number): string } | null;
  propertyLimitSnapshot: number | null;
  roomLimitSnapshot: number | null;
  createdAt: Date;
  plan?: {
    code: string;
    name: string;
    tier: PlanRecord["tier"];
    billingInterval: PlanRecord["billingInterval"];
  };
}): SubscriptionRecord => ({
  id: row.id,
  ownerId: row.ownerId,
  planId: row.planId,
  state: row.state,
  startsAt: row.startsAt,
  endsAt: row.endsAt,
  trialEndsAt: row.trialEndsAt,
  graceEndsAt: row.graceEndsAt,
  priceSnapshot: row.priceSnapshot ? row.priceSnapshot.toFixed(2) : null,
  propertyLimitSnapshot: row.propertyLimitSnapshot,
  roomLimitSnapshot: row.roomLimitSnapshot,
  createdAt: row.createdAt,
  ...(row.plan ? { plan: row.plan } : {}),
});

export const toSubscriptionPaymentRecord = (row: {
  id: string;
  ownerId: string;
  requestedPlanId: string;
  subscriptionId: string | null;
  amount: { toFixed(d?: number): string };
  paidOn: Date;
  method: SubscriptionPaymentRecord["method"];
  reference: string | null;
  status: SubscriptionPaymentRecord["status"];
  verifiedById: string | null;
  verifiedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
}): SubscriptionPaymentRecord => ({
  id: row.id,
  ownerId: row.ownerId,
  requestedPlanId: row.requestedPlanId,
  subscriptionId: row.subscriptionId,
  amount: row.amount.toFixed(2),
  paidOn: row.paidOn,
  method: row.method,
  reference: row.reference,
  status: row.status,
  verifiedById: row.verifiedById,
  verifiedAt: row.verifiedAt,
  rejectionReason: row.rejectionReason,
  createdAt: row.createdAt,
});

const planSummarySelect = {
  code: true,
  name: true,
  tier: true,
  billingInterval: true,
} as const;

/**
 * Data Access Layer for SaaS Plans, Subscriptions, and Subscription Payments.
 */
export const createSubscriptionRepository = (
  prisma: PrismaClient
): ISubscriptionRepository => ({
  async listActivePlans(): Promise<PlanRecord[]> {
    const rows = await prisma.plan.findMany({
      where: { isActive: true },
      orderBy: [{ tier: "asc" }, { code: "asc" }],
    });
    return rows.map(toPlanRecord);
  },

  async findPlanById(id: string): Promise<PlanRecord | null> {
    const row = await prisma.plan.findUnique({ where: { id } });
    return row ? toPlanRecord(row) : null;
  },

  async findLatestSubscriptionByOwner(
    ownerId: string
  ): Promise<SubscriptionRecord | null> {
    const live = await prisma.subscription.findFirst({
      where: { ownerId, state: { in: ["TRIAL", "ACTIVE", "GRACE"] } },
      include: { plan: { select: planSummarySelect } },
      orderBy: { createdAt: "desc" },
    });
    if (live) return toSubscriptionRecord(live);

    const latest = await prisma.subscription.findFirst({
      where: { ownerId },
      include: { plan: { select: planSummarySelect } },
      orderBy: { createdAt: "desc" },
    });
    return latest ? toSubscriptionRecord(latest) : null;
  },

  async listOwnerPayments(
    ownerId: string,
    skip: number,
    take: number
  ): Promise<{ items: SubscriptionPaymentRecord[]; total: number }> {
    const [rows, total] = await Promise.all([
      prisma.subscriptionPayment.findMany({
        where: { ownerId },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.subscriptionPayment.count({ where: { ownerId } }),
    ]);

    return {
      items: rows.map(toSubscriptionPaymentRecord),
      total,
    };
  },

  async createPendingPayment(
    data: CreatePendingPaymentData
  ): Promise<SubscriptionPaymentRecord> {
    const row = await prisma.subscriptionPayment.create({
      data: {
        ownerId: data.ownerId,
        requestedPlanId: data.requestedPlanId,
        amount: data.amount,
        paidOn: data.paidOn,
        method: data.method,
        reference: data.reference ?? null,
        status: "PENDING",
      },
    });
    return toSubscriptionPaymentRecord(row);
  },

  async listAdminPayments(filter: {
    status?: SubscriptionPaymentStatus | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: AdminSubscriptionPaymentRecord[]; total: number }> {
    const where = filter.status ? { status: filter.status } : {};
    const [rows, total] = await Promise.all([
      prisma.subscriptionPayment.findMany({
        where,
        include: {
          owner: {
            select: { id: true, name: true, email: true, mobile_no: true },
          },
          requestedPlan: { select: { id: true, name: true, price: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.subscriptionPayment.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        ...toSubscriptionPaymentRecord(row),
        owner: row.owner,
        plan: {
          id: row.requestedPlan.id,
          name: row.requestedPlan.name,
          price: row.requestedPlan.price?.toFixed(2) ?? null,
        },
      })),
      total,
    };
  },

  async findPaymentById(id: string): Promise<SubscriptionPaymentRecord | null> {
    const row = await prisma.subscriptionPayment.findUnique({ where: { id } });
    return row ? toSubscriptionPaymentRecord(row) : null;
  },

  verifyOrRejectPaymentAtomically(input: VerifyPaymentRepoInput) {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.subscriptionPayment.findUnique({
        where: { id: input.paymentId },
      });
      if (!payment) {
        throw notFound("Subscription payment not found");
      }
      if (payment.status !== "PENDING") {
        throw conflict("Subscription payment has already been processed");
      }

      const now = new Date();

      if (input.decision === "REJECTED") {
        const updated = await tx.subscriptionPayment.update({
          where: { id: payment.id },
          data: {
            status: "REJECTED",
            verifiedById: input.verifierId,
            verifiedAt: now,
            rejectionReason: input.rejectionReason ?? "Rejected by admin",
          },
        });
        return {
          payment: toSubscriptionPaymentRecord(updated),
          subscription: null,
        };
      }

      const plan = await tx.plan.findUnique({
        where: { id: payment.requestedPlanId },
      });
      if (!plan || !plan.isActive) {
        throw badRequest("Requested subscription plan is unavailable");
      }

      await tx.subscription.updateMany({
        where: {
          ownerId: payment.ownerId,
          state: { in: ["TRIAL", "ACTIVE", "GRACE"] },
        },
        data: {
          state: "EXPIRED",
          endsAt: now,
        },
      });

      const endsAt = addBillingInterval(now, plan.billingInterval);
      const graceEndsAt =
        endsAt && plan.graceDays > 0 ? addDays(endsAt, plan.graceDays) : null;

      const createdSub = await tx.subscription.create({
        data: {
          ownerId: payment.ownerId,
          planId: plan.id,
          state: "ACTIVE",
          startsAt: now,
          endsAt,
          trialEndsAt: null,
          graceEndsAt,
          priceSnapshot: plan.price,
          propertyLimitSnapshot: plan.propertyLimit,
          roomLimitSnapshot: plan.roomLimit,
        },
        include: { plan: { select: planSummarySelect } },
      });

      const updatedPayment = await tx.subscriptionPayment.update({
        where: { id: payment.id },
        data: {
          status: "VERIFIED",
          verifiedById: input.verifierId,
          verifiedAt: now,
          rejectionReason: null,
          subscriptionId: createdSub.id,
        },
      });

      return {
        payment: toSubscriptionPaymentRecord(updatedPayment),
        subscription: toSubscriptionRecord(createdSub),
      };
    });
  },

  assignSubscriptionAtomically(input: AssignSubscriptionRepoInput) {
    return prisma.$transaction(async (tx) => {
      const plan = await tx.plan.findUnique({ where: { id: input.planId } });
      if (!plan || !plan.isActive) {
        throw badRequest("Subscription plan is unavailable");
      }

      await tx.subscription.updateMany({
        where: {
          ownerId: input.ownerId,
          state: { in: ["TRIAL", "ACTIVE", "GRACE"] },
        },
        data: {
          state: "EXPIRED",
          endsAt: input.startsAt,
        },
      });

      const created = await tx.subscription.create({
        data: {
          ownerId: input.ownerId,
          planId: plan.id,
          state: input.state,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          trialEndsAt: input.trialEndsAt,
          graceEndsAt: input.graceEndsAt,
          priceSnapshot: plan.price,
          propertyLimitSnapshot: plan.propertyLimit,
          roomLimitSnapshot: plan.roomLimit,
        },
        include: { plan: { select: planSummarySelect } },
      });

      return toSubscriptionRecord(created);
    });
  },
});
