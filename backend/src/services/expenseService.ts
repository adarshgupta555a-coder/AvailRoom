import { notFound } from "../errors/appError.js";
import type {
  ExpenseCategory,
  ExpenseStatus,
} from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  CreateExpenseInput,
  ExpenseRecord,
  IExpenseRepository,
  IExpenseService,
  UpdateExpenseInput,
} from "../interfaces/expense.js";
import { parseUtcDate } from "../utils/intervals.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface ExpenseServiceDeps {
  expenseRepo: IExpenseRepository;
  auditService: IAuditService;
}

/**
 * Business service for property & general operating expenses with soft-void and audit history.
 */
export const createExpenseService = (
  deps: ExpenseServiceDeps
): IExpenseService => ({
  async listExpenses(
    ownerId: string,
    query: {
      propertyId?: string | undefined;
      category?: ExpenseCategory | undefined;
      status?: ExpenseStatus | undefined;
      fromDate?: string | undefined;
      toDate?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const { items, total } = await deps.expenseRepo.listByOwner({
      ownerId,
      propertyId: query.propertyId,
      category: query.category,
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

  async getExpense(ownerId: string, expenseId: string): Promise<ExpenseRecord> {
    const expense = await deps.expenseRepo.findByIdForOwner(expenseId, ownerId);
    if (!expense) {
      throw notFound("Expense not found");
    }
    return expense;
  },

  async createExpense(
    ownerId: string,
    input: CreateExpenseInput
  ): Promise<ExpenseRecord> {
    const created = await deps.expenseRepo.createForOwner(ownerId, {
      propertyId: input.propertyId ?? null,
      category: input.category,
      amount: input.amount,
      incurredOn: parseUtcDate(input.incurredOn),
      paymentMethod: input.paymentMethod,
      description: input.description ?? null,
      reference: input.reference ?? null,
      receiptImageUrl: input.receiptImageUrl ?? null,
    });

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "EXPENSE",
      entityId: created.id,
      newValues: {
        propertyId: created.propertyId,
        category: created.category,
        amount: created.amount,
        incurredOn: input.incurredOn,
        paymentMethod: created.paymentMethod,
      },
    });

    return created;
  },

  async updateExpense(
    ownerId: string,
    expenseId: string,
    input: UpdateExpenseInput
  ): Promise<ExpenseRecord> {
    const { before, after } = await deps.expenseRepo.updateActiveForOwner(
      expenseId,
      ownerId,
      {
        propertyId: input.propertyId,
        category: input.category,
        amount: input.amount,
        incurredOn: input.incurredOn
          ? parseUtcDate(input.incurredOn)
          : undefined,
        paymentMethod: input.paymentMethod,
        description: input.description,
        reference: input.reference,
        receiptImageUrl: input.receiptImageUrl,
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "EXPENSE",
      entityId: after.id,
      oldValues: {
        category: before.category,
        amount: before.amount,
        propertyId: before.propertyId,
      },
      newValues: {
        category: after.category,
        amount: after.amount,
        propertyId: after.propertyId,
      },
    });

    return after;
  },

  async voidExpense(
    ownerId: string,
    actorId: string,
    expenseId: string,
    reason: string
  ): Promise<ExpenseRecord> {
    const voided = await deps.expenseRepo.voidForOwner(
      expenseId,
      ownerId,
      actorId,
      reason
    );

    await deps.auditService.record({
      actorId,
      action: "REVERSE",
      entityType: "EXPENSE",
      entityId: voided.id,
      oldValues: { status: "ACTIVE", amount: voided.amount },
      newValues: { status: voided.status, voidReason: voided.voidReason },
      reason,
    });

    return voided;
  },
});
