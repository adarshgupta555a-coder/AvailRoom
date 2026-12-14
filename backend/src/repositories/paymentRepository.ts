import { badRequest, conflict, notFound } from "../errors/appError.js";
import type {
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
} from "../generated/prisma/client.js";
import type {
  IPaymentRepository,
  PaymentRecord,
} from "../interfaces/payment.js";
import { fromPaise, sumPaise, toPaise } from "../utils/money.js";
import { runOwnerSerializedTransaction } from "./quotaHelper.js";

const toPaymentRecord = (row: {
  id: string;
  tenancyId: string;
  amount: { toFixed(d?: number): string };
  method: PaymentMethod;
  paidOn: Date;
  reference: string | null;
  status?: PaymentStatus | undefined;
  reversedAt?: Date | null | undefined;
  reversedById?: string | null | undefined;
  reversalReason?: string | null | undefined;
  createdAt: Date;
  updatedAt: Date;
  allocations: Array<{
    paymentId: string;
    invoiceItemId: string;
    amount: { toFixed(d?: number): string };
    createdAt: Date;
    invoiceItem: { invoiceId: string };
  }>;
}): PaymentRecord => ({
  id: row.id,
  tenancyId: row.tenancyId,
  amount: row.amount.toFixed(2),
  method: row.method,
  paidOn: row.paidOn,
  reference: row.reference,
  status: row.status ?? "POSTED",
  reversedAt: row.reversedAt ?? null,
  reversedById: row.reversedById ?? null,
  reversalReason: row.reversalReason ?? null,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  allocations: row.allocations.map((a) => ({
    paymentId: a.paymentId,
    invoiceItemId: a.invoiceItemId,
    invoiceId: a.invoiceItem.invoiceId,
    amount: a.amount.toFixed(2),
    createdAt: a.createdAt,
  })),
});

/**
 * Data Access Layer for Payments and per-item Payment Allocations.
 */
export const createPaymentRepository = (
  prisma: PrismaClient
): IPaymentRepository => ({
  async listByOwner(filter) {
    const paidOnFilter =
      filter.fromDate || filter.toDate
        ? {
            ...(filter.fromDate ? { gte: filter.fromDate } : {}),
            ...(filter.toDate ? { lte: filter.toDate } : {}),
          }
        : undefined;

    const where = {
      tenancy: { ownerId: filter.ownerId },
      ...(filter.tenancyId ? { tenancyId: filter.tenancyId } : {}),
      ...(filter.method ? { method: filter.method } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(paidOnFilter ? { paidOn: paidOnFilter } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          allocations: {
            include: { invoiceItem: { select: { invoiceId: true } } },
          },
        },
        orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.payment.count({ where }),
    ]);

    return {
      items: rows.map(toPaymentRecord),
      total,
    };
  },

  async findByIdForOwner(
    paymentId: string,
    ownerId: string
  ): Promise<PaymentRecord | null> {
    const row = await prisma.payment.findFirst({
      where: { id: paymentId, tenancy: { ownerId } },
      include: {
        allocations: {
          include: { invoiceItem: { select: { invoiceId: true } } },
        },
      },
    });
    return row ? toPaymentRecord(row) : null;
  },

  recordWithAllocationsAtomically(ownerId, data): Promise<PaymentRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const paymentPaise = toPaise(data.amount);
      const allocatedPaise = sumPaise(
        data.allocations.map((a) => toPaise(a.amount))
      );

      // Clarification 3: Explicit item-wise allocations only; reject unallocated or over-allocated amounts.
      if (data.allocations.length === 0 || allocatedPaise !== paymentPaise) {
        throw badRequest(
          "Sum of explicit item allocations must exactly equal payment amount"
        );
      }

      const tenancy = await tx.tenancy.findFirst({
        where: { id: data.tenancyId, ownerId },
        select: { id: true, status: true },
      });
      if (!tenancy) {
        throw notFound("Tenancy not found");
      }
      if (tenancy.status === "CANCELLED") {
        throw conflict("Cannot record payment for a cancelled tenancy");
      }

      const itemIds = data.allocations.map((a) => a.invoiceItemId);
      const items = await tx.invoiceItem.findMany({
        where: { id: { in: itemIds } },
        include: {
          invoice: {
            select: { id: true, tenancyId: true, status: true },
          },
          paymentAllocations: {
            select: {
              amount: true,
              payment: { select: { status: true } },
            },
          },
        },
      });

      const itemById = new Map(items.map((item) => [item.id, item]));

      for (const alloc of data.allocations) {
        const item = itemById.get(alloc.invoiceItemId);
        if (!item || item.invoice.tenancyId !== tenancy.id) {
          throw notFound(
            `Invoice item ${alloc.invoiceItemId} not found for this tenancy`
          );
        }
        if (item.invoice.status !== "ISSUED") {
          throw conflict("Payments can only be allocated to ISSUED invoices");
        }

        const itemPaise = toPaise(item.amount.toFixed(2));
        const alreadyAllocatedPaise = sumPaise(
          item.paymentAllocations
            .filter((a) => a.payment?.status !== "REVERSED")
            .map((a) => toPaise(a.amount.toFixed(2)))
        );
        const allocPaise = toPaise(alloc.amount);

        if (alreadyAllocatedPaise + allocPaise > itemPaise) {
          throw conflict(
            `Allocation exceeds remaining balance for invoice item ${alloc.invoiceItemId}`
          );
        }
      }

      const createdPayment = await tx.payment.create({
        data: {
          tenancyId: tenancy.id,
          amount: fromPaise(paymentPaise),
          method: data.method,
          paidOn: data.paidOn,
          reference: data.reference ?? null,
          allocations: {
            create: data.allocations.map((a) => ({
              invoiceItemId: a.invoiceItemId,
              amount: fromPaise(toPaise(a.amount)),
            })),
          },
        },
        include: {
          allocations: {
            include: { invoiceItem: { select: { invoiceId: true } } },
          },
        },
      });

      return toPaymentRecord(createdPayment);
    });
  },

  reverseAtomically(
    paymentId: string,
    ownerId: string,
    actorId: string,
    reason: string
  ): Promise<PaymentRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.payment.findFirst({
        where: { id: paymentId, tenancy: { ownerId } },
        select: { id: true, status: true },
      });
      if (!existing) {
        throw notFound("Payment not found");
      }
      if (existing.status === "REVERSED") {
        throw conflict("Payment has already been reversed");
      }

      const updated = await tx.payment.update({
        where: { id: existing.id },
        data: {
          status: "REVERSED",
          reversedAt: new Date(),
          reversedById: actorId,
          reversalReason: reason,
        },
        include: {
          allocations: {
            include: { invoiceItem: { select: { invoiceId: true } } },
          },
        },
      });

      return toPaymentRecord(updated);
    });
  },
});
