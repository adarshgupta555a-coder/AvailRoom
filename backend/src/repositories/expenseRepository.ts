import { conflict, notFound } from "../errors/appError.js";
import type {
  ExpenseCategory,
  ExpenseStatus,
  PaymentMethod,
  PrismaClient,
} from "../generated/prisma/client.js";
import type {
  ExpenseRecord,
  IExpenseRepository,
} from "../interfaces/expense.js";
import { fromPaise, toPaise } from "../utils/money.js";
import { runOwnerSerializedTransaction } from "./quotaHelper.js";

const toExpenseRecord = (row: {
  id: string;
  ownerId: string;
  propertyId: string | null;
  property?: { name: string } | null;
  category: ExpenseCategory;
  amount: { toFixed(d?: number): string };
  incurredOn: Date;
  paymentMethod: PaymentMethod;
  description: string | null;
  reference: string | null;
  receiptImageUrl?: string | null | undefined;
  status: ExpenseStatus;
  voidedAt: Date | null;
  voidedById: string | null;
  voidReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}): ExpenseRecord => ({
  id: row.id,
  ownerId: row.ownerId,
  propertyId: row.propertyId,
  propertyName: row.property?.name ?? null,
  category: row.category,
  amount: row.amount.toFixed(2),
  incurredOn: row.incurredOn,
  paymentMethod: row.paymentMethod,
  description: row.description,
  reference: row.reference,
  receiptImageUrl: row.receiptImageUrl ?? null,
  status: row.status,
  voidedAt: row.voidedAt,
  voidedById: row.voidedById,
  voidReason: row.voidReason,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const validatePropertyForOwner = async (
  tx: Pick<PrismaClient, "property">,
  propertyId: string,
  ownerId: string
): Promise<void> => {
  const property = await tx.property.findFirst({
    where: { id: propertyId, owner_id: ownerId },
    select: { id: true, recordState: true },
  });
  if (!property) {
    throw notFound("Property not found");
  }
  if (property.recordState === "ARCHIVED") {
    throw conflict("Cannot attach expense to an archived property");
  }
};

/**
 * Data Access Layer for owner-scoped Property & General Expenses.
 */
export const createExpenseRepository = (
  prisma: PrismaClient
): IExpenseRepository => ({
  async listByOwner(filter) {
    const incurredOnFilter =
      filter.fromDate || filter.toDate
        ? {
            ...(filter.fromDate ? { gte: filter.fromDate } : {}),
            ...(filter.toDate ? { lte: filter.toDate } : {}),
          }
        : undefined;

    const where = {
      ownerId: filter.ownerId,
      ...(filter.propertyId ? { propertyId: filter.propertyId } : {}),
      ...(filter.category ? { category: filter.category } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(incurredOnFilter ? { incurredOn: incurredOnFilter } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: { property: { select: { name: true } } },
        orderBy: [{ incurredOn: "desc" }, { createdAt: "desc" }],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.expense.count({ where }),
    ]);

    return {
      items: rows.map(toExpenseRecord),
      total,
    };
  },

  async findByIdForOwner(
    expenseId: string,
    ownerId: string
  ): Promise<ExpenseRecord | null> {
    const row = await prisma.expense.findFirst({
      where: { id: expenseId, ownerId },
      include: { property: { select: { name: true } } },
    });
    return row ? toExpenseRecord(row) : null;
  },

  createForOwner(ownerId, data) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      if (data.propertyId) {
        await validatePropertyForOwner(tx, data.propertyId, ownerId);
      }

      const created = await tx.expense.create({
        data: {
          ownerId,
          propertyId: data.propertyId,
          category: data.category,
          amount: fromPaise(toPaise(data.amount)),
          incurredOn: data.incurredOn,
          paymentMethod: data.paymentMethod,
          description: data.description,
          reference: data.reference,
          ...(data.receiptImageUrl !== undefined
            ? { receiptImageUrl: data.receiptImageUrl }
            : {}),
          status: "ACTIVE",
        },
        include: { property: { select: { name: true } } },
      });

      return toExpenseRecord(created);
    });
  },

  updateActiveForOwner(expenseId, ownerId, data) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.expense.findFirst({
        where: { id: expenseId, ownerId },
        include: { property: { select: { name: true } } },
      });
      if (!existing) {
        throw notFound("Expense not found");
      }
      if (existing.status === "VOID") {
        throw conflict("Cannot update a voided expense");
      }

      if (data.propertyId) {
        await validatePropertyForOwner(tx, data.propertyId, ownerId);
      }

      const updated = await tx.expense.update({
        where: { id: existing.id },
        data: {
          ...(data.propertyId !== undefined
            ? { propertyId: data.propertyId }
            : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.amount !== undefined
            ? { amount: fromPaise(toPaise(data.amount)) }
            : {}),
          ...(data.incurredOn !== undefined
            ? { incurredOn: data.incurredOn }
            : {}),
          ...(data.paymentMethod !== undefined
            ? { paymentMethod: data.paymentMethod }
            : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(data.reference !== undefined
            ? { reference: data.reference }
            : {}),
          ...((data as { receiptImageUrl?: string | null | undefined })
            .receiptImageUrl !== undefined
            ? {
                receiptImageUrl:
                  (data as { receiptImageUrl?: string | null | undefined })
                    .receiptImageUrl ?? null,
              }
            : {}),
        },
        include: { property: { select: { name: true } } },
      });

      return {
        before: toExpenseRecord(existing),
        after: toExpenseRecord(updated),
      };
    });
  },

  voidForOwner(expenseId, ownerId, actorId, reason) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.expense.findFirst({
        where: { id: expenseId, ownerId },
        select: { id: true, status: true },
      });
      if (!existing) {
        throw notFound("Expense not found");
      }
      if (existing.status === "VOID") {
        throw conflict("Expense is already voided");
      }

      const voided = await tx.expense.update({
        where: { id: existing.id },
        data: {
          status: "VOID",
          voidedAt: new Date(),
          voidedById: actorId,
          voidReason: reason,
        },
        include: { property: { select: { name: true } } },
      });

      return toExpenseRecord(voided);
    });
  },
});
