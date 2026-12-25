import { z } from "zod";

const nonNegativeMoneySchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,2})?$/,
    "Amount must be a non-negative decimal string (up to 2 decimals)"
  );

export const allowedInvoiceItemTypeSchema = z.enum([
  "RENT",
  "ELECTRICITY",
  "WATER",
  "OTHER",
]);

export const createDraftInvoiceSchema = z
  .object({
    tenancyId: z.string().uuid("Valid tenancyId is required"),
    billingYear: z.number().int().min(2000).max(2200),
    billingMonth: z.number().int().min(1).max(12),
    issueDate: z.string().date("issueDate must be YYYY-MM-DD").optional(),
    // Defaults to the tenancy's dueDay in the billing month.
    dueDate: z.string().date("dueDate must be YYYY-MM-DD").optional(),
    includeUtilityCharges: z.boolean().default(true),
    extraItems: z
      .array(
        z.object({
          type: z.literal("OTHER"),
          description: z.string().trim().max(300).optional(),
          amount: nonNegativeMoneySchema,
        })
      )
      .max(20)
      .default([]),
  })
  .superRefine((data, ctx) => {
    if (data.issueDate && data.dueDate && data.dueDate < data.issueDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDate"],
        message: "dueDate must be on or after issueDate",
      });
    }
  });

export const generateInvoicesSchema = z
  .object({
    billingYear: z.number().int().min(2000).max(2200).optional(),
    billingMonth: z.number().int().min(1).max(12).optional(),
    dueDay: z.number().int().min(1).max(28).optional(),
    tenancyIds: z.array(z.string().uuid()).min(1).max(100).optional(),
    includePendingUtilities: z.boolean().default(false),
  })
  .refine(
    (data) =>
      (data.billingYear === undefined) === (data.billingMonth === undefined),
    { message: "Provide billingYear and billingMonth together" }
  );

export const collectionQuerySchema = z.object({
  section: z
    .enum(["OVERDUE_BOTH", "TODAY", "OVERDUE_PARTIAL", "UPCOMING"])
    .optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const updateDraftInvoiceSchema = z
  .object({
    dueDate: z.string().date("dueDate must be YYYY-MM-DD").optional(),
    items: z
      .array(
        z.object({
          type: allowedInvoiceItemTypeSchema,
          description: z.string().trim().max(300).nullable().optional(),
          amount: nonNegativeMoneySchema,
        })
      )
      .min(1, "Invoice must contain at least one item")
      .max(50)
      .optional(),
  })
  .refine((data) => data.dueDate !== undefined || data.items !== undefined, {
    message: "Provide dueDate and/or items to update",
  });

export const invoiceListQuerySchema = z.object({
  tenancyId: z.string().uuid().optional(),
  billingYear: z.coerce.number().int().min(2000).max(2200).optional(),
  billingMonth: z.coerce.number().int().min(1).max(12).optional(),
  status: z.enum(["DRAFT", "ISSUED", "VOID"]).optional(),
  overdueOnly: z.enum(["true", "false"]).optional(),
  unpaidOnly: z.enum(["true", "false"]).optional(),
  collectionStatus: z.enum(["PAID", "PARTIAL", "UNPAID"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});
