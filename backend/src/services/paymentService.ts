import type { Logger } from "pino";
import { badRequest, notFound } from "../errors/appError.js";
import type {
  PaymentMethod,
  PaymentStatus,
} from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type { INotificationService } from "../interfaces/notification.js";
import type {
  IPaymentRepository,
  IPaymentService,
  PaymentRecord,
  RecordPaymentInput,
} from "../interfaces/payment.js";
import { parseUtcDate } from "../utils/intervals.js";
import { sumPaise, toPaise } from "../utils/money.js";
import { dispatchSafely } from "../utils/notify.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface PaymentServiceDeps {
  paymentRepo: IPaymentRepository;
  auditService: IAuditService;
  notificationService?: INotificationService | undefined;
  resolveTenantUserId?:
    | ((tenancyId: string, ownerId: string) => Promise<string | null>)
    | undefined;
  logger?: Logger | undefined;
}

/**
 * Business service for explicit item-wise partial/full payments and allocations.
 */
export const createPaymentService = (
  deps: PaymentServiceDeps
): IPaymentService => ({
  async listPayments(
    ownerId: string,
    query: {
      tenancyId?: string | undefined;
      method?: PaymentMethod | undefined;
      status?: PaymentStatus | undefined;
      fromDate?: string | undefined;
      toDate?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const { items, total } = await deps.paymentRepo.listByOwner({
      ownerId,
      tenancyId: query.tenancyId,
      method: query.method,
      status: query.status,
      fromDate: query.fromDate ? parseUtcDate(query.fromDate) : undefined,
      toDate: query.toDate ? parseUtcDate(query.toDate) : undefined,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async getPayment(ownerId: string, paymentId: string): Promise<PaymentRecord> {
    const payment = await deps.paymentRepo.findByIdForOwner(paymentId, ownerId);
    if (!payment) {
      throw notFound("Payment not found");
    }
    return payment;
  },

  async recordPayment(
    ownerId: string,
    input: RecordPaymentInput
  ): Promise<PaymentRecord> {
    if (input.allocations.length === 0) {
      throw badRequest("Explicit item-wise allocations are required");
    }

    const totalPaise = toPaise(input.amount);
    const allocatedPaise = sumPaise(
      input.allocations.map((allocation) => toPaise(allocation.amount))
    );
    if (totalPaise <= 0) {
      throw badRequest("Payment amount must be greater than zero");
    }
    if (allocatedPaise !== totalPaise) {
      throw badRequest(
        "Sum of item allocations must exactly equal payment amount"
      );
    }

    const paidOn = parseUtcDate(input.paidOn);
    const created = await deps.paymentRepo.recordWithAllocationsAtomically(
      ownerId,
      {
        tenancyId: input.tenancyId,
        amount: input.amount,
        method: input.method,
        paidOn,
        reference: input.reference,
        allocations: input.allocations,
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "PAYMENT",
      entityId: created.id,
      newValues: {
        tenancyId: created.tenancyId,
        amount: created.amount,
        method: created.method,
        paidOn: input.paidOn,
        allocationCount: created.allocations.length,
      },
    });

    if (deps.notificationService) {
      const payload = {
        paymentId: created.id,
        tenancyId: created.tenancyId,
        amount: created.amount,
        method: created.method,
        paidOn: input.paidOn,
      };
      const idempotencyBaseKey = `payment-received:${created.id}`;

      await dispatchSafely(deps.notificationService, deps.logger, {
        userId: ownerId,
        ownerId,
        eventType: "PAYMENT_RECEIVED",
        title: "Payment Received",
        body: `Payment of INR ${created.amount} (${created.method}) recorded on ${input.paidOn}.`,
        payload,
        idempotencyBaseKey,
        channels: ["IN_APP", "PUSH"],
      });

      if (deps.resolveTenantUserId) {
        const tenantUserId = await deps
          .resolveTenantUserId(created.tenancyId, ownerId)
          .catch(() => null);
        if (tenantUserId) {
          await dispatchSafely(deps.notificationService, deps.logger, {
            userId: tenantUserId,
            ownerId,
            eventType: "PAYMENT_RECEIVED",
            title: "Payment Received",
            body: `Your payment of INR ${created.amount} (${created.method}) on ${input.paidOn} has been recorded.`,
            payload,
            idempotencyBaseKey,
            channels: ["IN_APP", "PUSH"],
          });
        }
      }
    }

    return created;
  },

  async reversePayment(
    ownerId: string,
    actorId: string,
    paymentId: string,
    reason: string
  ): Promise<PaymentRecord> {
    const reversed = await deps.paymentRepo.reverseAtomically(
      paymentId,
      ownerId,
      actorId,
      reason
    );

    await deps.auditService.record({
      actorId,
      action: "REVERSE",
      entityType: "PAYMENT",
      entityId: reversed.id,
      oldValues: { status: "POSTED", amount: reversed.amount },
      newValues: {
        status: reversed.status,
        reversedAt: reversed.reversedAt?.toISOString() ?? null,
        reversalReason: reversed.reversalReason,
      },
      reason,
    });

    return reversed;
  },
});
