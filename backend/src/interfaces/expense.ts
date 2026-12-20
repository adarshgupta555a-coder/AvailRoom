import type {
  ExpenseCategory,
  ExpenseStatus,
  PaymentMethod,
} from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface ExpenseRecord {
  id: string;
  ownerId: string;
  propertyId: string | null;
  propertyName: string | null;
  category: ExpenseCategory;
  amount: string;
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
}

export interface CreateExpenseInput {
  propertyId?: string | null | undefined;
  category: ExpenseCategory;
  amount: string;
  incurredOn: string;
  paymentMethod: PaymentMethod;
  description?: string | undefined;
  reference?: string | undefined;
  receiptImageUrl?: string | null | undefined;
}

export interface UpdateExpenseInput {
  propertyId?: string | null | undefined;
  category?: ExpenseCategory | undefined;
  amount?: string | undefined;
  incurredOn?: string | undefined;
  paymentMethod?: PaymentMethod | undefined;
  description?: string | null | undefined;
  reference?: string | null | undefined;
  receiptImageUrl?: string | null | undefined;
}

export interface IExpenseRepository {
  listByOwner(filter: {
    ownerId: string;
    propertyId?: string | undefined;
    category?: ExpenseCategory | undefined;
    status?: ExpenseStatus | undefined;
    fromDate?: Date | undefined;
    toDate?: Date | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: ExpenseRecord[]; total: number }>;
  findByIdForOwner(
    expenseId: string,
    ownerId: string
  ): Promise<ExpenseRecord | null>;
  createForOwner(
    ownerId: string,
    data: {
      propertyId: string | null;
      category: ExpenseCategory;
      amount: string;
      incurredOn: Date;
      paymentMethod: PaymentMethod;
      description: string | null;
      reference: string | null;
      receiptImageUrl?: string | null | undefined;
    }
  ): Promise<ExpenseRecord>;
  updateActiveForOwner(
    expenseId: string,
    ownerId: string,
    data: {
      propertyId?: string | null | undefined;
      category?: ExpenseCategory | undefined;
      amount?: string | undefined;
      incurredOn?: Date | undefined;
      paymentMethod?: PaymentMethod | undefined;
      description?: string | null | undefined;
      reference?: string | null | undefined;
      receiptImageUrl?: string | null | undefined;
    }
  ): Promise<{ before: ExpenseRecord; after: ExpenseRecord }>;
  voidForOwner(
    expenseId: string,
    ownerId: string,
    actorId: string,
    reason: string
  ): Promise<ExpenseRecord>;
}

export interface IExpenseService {
  listExpenses(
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
  ): Promise<{ items: ExpenseRecord[]; meta: PaginationMeta }>;
  getExpense(ownerId: string, expenseId: string): Promise<ExpenseRecord>;
  createExpense(
    ownerId: string,
    input: CreateExpenseInput
  ): Promise<ExpenseRecord>;
  updateExpense(
    ownerId: string,
    expenseId: string,
    input: UpdateExpenseInput
  ): Promise<ExpenseRecord>;
  voidExpense(
    ownerId: string,
    actorId: string,
    expenseId: string,
    reason: string
  ): Promise<ExpenseRecord>;
}
