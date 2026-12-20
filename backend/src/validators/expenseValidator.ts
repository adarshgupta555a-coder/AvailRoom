import { z } from "zod";

const positiveMoneySchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,2})?$/,
    "Amount must be a positive decimal string (up to 2 decimals)"
  )
  .refine((val) => Number(val) > 0, "Amount must be greater than zero");

export const createExpenseSchema = z.object({
  propertyId: z.string().uuid().nullable().optional(),
  category: z.enum(["MAINTENANCE", "REPAIRS", "UTILITIES", "SALARY", "OTHER"]),
  amount: positiveMoneySchema,
  incurredOn: z.string().date("incurredOn must be YYYY-MM-DD"),
  paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "OTHER"]),
  description: z.string().trim().max(500).optional(),
  reference: z.string().trim().max(120).optional(),
  receiptImageUrl: z.string().trim().max(500).nullable().optional(),
});

export const updateExpenseSchema = z
  .object({
    propertyId: z.string().uuid().nullable().optional(),
    category: z
      .enum(["MAINTENANCE", "REPAIRS", "UTILITIES", "SALARY", "OTHER"])
      .optional(),
    amount: positiveMoneySchema.optional(),
    incurredOn: z.string().date("incurredOn must be YYYY-MM-DD").optional(),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "OTHER"]).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    reference: z.string().trim().max(120).nullable().optional(),
    receiptImageUrl: z.string().trim().max(500).nullable().optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: "Provide at least one field to update",
  });

export const voidExpenseSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Void reason must be at least 3 characters")
    .max(500),
});

export const expenseListQuerySchema = z.object({
  propertyId: z.string().uuid().optional(),
  category: z
    .enum(["MAINTENANCE", "REPAIRS", "UTILITIES", "SALARY", "OTHER"])
    .optional(),
  status: z.enum(["ACTIVE", "VOID"]).optional(),
  fromDate: z.string().date().optional(),
  toDate: z.string().date().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});
