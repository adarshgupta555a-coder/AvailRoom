import { badRequest } from "../errors/appError.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  ISubscriptionRepository,
  ISubscriptionService,
  PlanRecord,
  SubmitPaymentInput,
  SubscriptionPaymentRecord,
  SubscriptionRecord,
} from "../interfaces/subscription.js";
import {
  buildPaginationMeta,
  parsePagination,
  type PaginationMeta,
} from "../utils/pagination.js";

export interface SubscriptionServiceDeps {
  subscriptionRepo: ISubscriptionRepository;
  auditService: IAuditService;
}

/**
 * Business service for plans, owner subscription lookups, and payment submissions.
 */
export const createSubscriptionService = (
  deps: SubscriptionServiceDeps
): ISubscriptionService => ({
  listPlans(): Promise<PlanRecord[]> {
    return deps.subscriptionRepo.listActivePlans();
  },

  async getOwnerSubscription(
    ownerId: string
  ): Promise<{ subscription: SubscriptionRecord | null }> {
    const subscription =
      await deps.subscriptionRepo.findLatestSubscriptionByOwner(ownerId);
    return { subscription };
  },

  async listOwnerPayments(
    ownerId: string,
    query: Record<string, unknown>
  ): Promise<{ items: SubscriptionPaymentRecord[]; meta: PaginationMeta }> {
    const pagination = parsePagination(query);
    const { items, total } = await deps.subscriptionRepo.listOwnerPayments(
      ownerId,
      pagination.skip,
      pagination.limit
    );
    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async submitPayment(
    ownerId: string,
    input: SubmitPaymentInput
  ): Promise<SubscriptionPaymentRecord> {
    const plan = await deps.subscriptionRepo.findPlanById(
      input.requestedPlanId
    );
    if (!plan || !plan.isActive) {
      throw badRequest("Requested subscription plan is unavailable");
    }
    if (plan.tier !== "PAID") {
      throw badRequest("Payments can only be submitted for paid plans");
    }

    const payment = await deps.subscriptionRepo.createPendingPayment({
      ownerId,
      requestedPlanId: plan.id,
      amount: input.amount,
      paidOn: new Date(`${input.paidOn}T00:00:00.000Z`),
      method: input.method,
      reference: input.reference,
    });

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "SUBSCRIPTION_PAYMENT",
      entityId: payment.id,
      newValues: {
        requestedPlanId: payment.requestedPlanId,
        amount: payment.amount,
        method: payment.method,
        status: payment.status,
      },
    });

    return payment;
  },
});
