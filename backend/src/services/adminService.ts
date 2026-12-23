import type { Logger } from "pino";
import { badRequest, notFound } from "../errors/appError.js";
import type { BillingInterval } from "../generated/prisma/enums.js";
import type {
  AdminOwnerDetail,
  AdminOwnerSummary,
  AssignSubscriptionInput,
  IAdminRepository,
  IAdminService,
  OwnerStatusRecord,
  UpdateOwnerStatusInput,
  VerifyPaymentInput,
} from "../interfaces/admin.js";
import type { IAuditService } from "../interfaces/audit.js";
import type { INotificationService } from "../interfaces/notification.js";
import type {
  ISubscriptionRepository,
  SubscriptionPaymentRecord,
  SubscriptionRecord,
} from "../interfaces/subscription.js";
import { dispatchSafely } from "../utils/notify.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface AdminServiceDeps {
  adminRepo: IAdminRepository;
  subscriptionRepo: ISubscriptionRepository;
  auditService: IAuditService;
  notificationService?: INotificationService | undefined;
  logger?: Logger | undefined;
}

const addDays = (date: Date, days: number): Date => {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
};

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

/**
 * Business service for Platform Admin owner inspection, subscription assignment,
 * and manual payment verification.
 */
export const createAdminService = (deps: AdminServiceDeps): IAdminService => ({
  async listOwners(query: Record<string, unknown>) {
    const pagination = parsePagination(query);
    const { items, total } = await deps.adminRepo.listOwners(
      pagination.skip,
      pagination.limit
    );
    return {
      items: items as AdminOwnerSummary[],
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async getOwnerDetail(ownerId: string): Promise<AdminOwnerDetail> {
    const owner = await deps.adminRepo.findOwnerById(ownerId);
    if (!owner) {
      throw notFound("Owner not found");
    }
    return owner;
  },

  async updateOwnerStatus(
    actorId: string,
    ownerId: string,
    input: UpdateOwnerStatusInput
  ): Promise<OwnerStatusRecord> {
    const result = await deps.adminRepo.setOwnerStatus(ownerId, input.status);
    if (!result) {
      throw notFound("Owner not found");
    }

    if (result.changed) {
      await deps.auditService.record({
        actorId,
        action: "UPDATE",
        entityType: "OWNER_ACCOUNT_STATUS",
        entityId: ownerId,
        newValues: { status: result.owner.status },
        reason: input.reason ?? null,
      });
    }

    return result.owner;
  },

  async listSubscriptionPayments(query) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const { items, total } = await deps.subscriptionRepo.listAdminPayments({
      status: query.status,
      skip: pagination.skip,
      take: pagination.limit,
    });
    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async verifySubscriptionPayment(
    actorId: string,
    paymentId: string,
    input: VerifyPaymentInput
  ): Promise<{
    payment: SubscriptionPaymentRecord;
    subscription: SubscriptionRecord | null;
  }> {
    const result = await deps.subscriptionRepo.verifyOrRejectPaymentAtomically({
      paymentId,
      verifierId: actorId,
      decision: input.decision,
      rejectionReason: input.rejectionReason,
    });

    await deps.auditService.record({
      actorId,
      action: input.decision === "VERIFIED" ? "APPROVE" : "REJECT",
      entityType: "SUBSCRIPTION_PAYMENT",
      entityId: result.payment.id,
      newValues: {
        status: result.payment.status,
        subscriptionId: result.payment.subscriptionId,
        rejectionReason: result.payment.rejectionReason,
      },
      reason: input.rejectionReason ?? null,
    });

    const isVerified = result.payment.status === "VERIFIED";
    await dispatchSafely(deps.notificationService, deps.logger, {
      userId: result.payment.ownerId,
      ownerId: result.payment.ownerId,
      eventType: "PAYMENT_VERIFIED",
      title: isVerified
        ? "Subscription Payment Verified"
        : "Subscription Payment Rejected",
      body: isVerified
        ? `Your subscription payment of INR ${result.payment.amount} has been verified and your plan is active.`
        : `Your subscription payment of INR ${result.payment.amount} was rejected${result.payment.rejectionReason ? `: ${result.payment.rejectionReason}` : "."}`,
      payload: {
        paymentId: result.payment.id,
        subscriptionId: result.payment.subscriptionId,
        status: result.payment.status,
        amount: result.payment.amount,
      },
      idempotencyBaseKey: `payment-verified:${result.payment.id}:${result.payment.status}`,
      channels: ["IN_APP", "PUSH"],
    });

    return result;
  },

  async assignOwnerSubscription(
    actorId: string,
    ownerId: string,
    input: AssignSubscriptionInput
  ): Promise<SubscriptionRecord> {
    const ownerFound = await deps.adminRepo.ownerExists(ownerId);
    if (!ownerFound) {
      throw notFound("Owner not found");
    }

    const plan = await deps.subscriptionRepo.findPlanById(input.planId);
    if (!plan || !plan.isActive) {
      throw badRequest("Subscription plan is unavailable");
    }

    const startsAt = input.startsAt ? new Date(input.startsAt) : new Date();
    const explicitEndsAt = input.endsAt ? new Date(input.endsAt) : null;

    if (explicitEndsAt && explicitEndsAt <= startsAt) {
      throw badRequest("endsAt must be after startsAt");
    }

    const trialEndsAt =
      input.state === "TRIAL"
        ? (explicitEndsAt ?? addDays(startsAt, plan.trialDays || 30))
        : null;

    const endsAt =
      explicitEndsAt ??
      (input.state === "TRIAL"
        ? trialEndsAt
        : addBillingInterval(startsAt, plan.billingInterval));

    const graceEndsAt =
      endsAt && plan.graceDays > 0 ? addDays(endsAt, plan.graceDays) : null;

    const subscription =
      await deps.subscriptionRepo.assignSubscriptionAtomically({
        ownerId,
        planId: plan.id,
        state: input.state,
        startsAt,
        endsAt,
        trialEndsAt,
        graceEndsAt,
      });

    await deps.auditService.record({
      actorId,
      action: "CREATE",
      entityType: "SUBSCRIPTION",
      entityId: subscription.id,
      newValues: {
        ownerId,
        planId: plan.id,
        state: subscription.state,
        startsAt: subscription.startsAt,
        endsAt: subscription.endsAt,
      },
    });

    return subscription;
  },
});
