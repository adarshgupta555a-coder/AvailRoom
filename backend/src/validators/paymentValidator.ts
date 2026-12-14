import { z } from "zod";
import { sumPaise, toPaise } from "../utils/money.js";

const positiveMoneySchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,2})?$/,
    "Amount must be a positive decimal string (up to 2 decimals)"
  )
  .refine((val) => Number(val) > 0, "Amount must be greater than zero");

export const recordPaymentSchema = z
  .object({
    tenancyId: z.string().uuid("Valid tenancyId is required"),
    amount: positiveMoneySchema,
    method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "OTHER"]),
    paidOn: z.string().date("paidOn must be YYYY-MM-DD"),
    reference: z.string().trim().min(1).max(120).optional(),
    allocations: z
      .array(
        z.object({
          invoiceItemId: z.string().uuid("Valid invoiceItemId is required"),
          amount: positiveMoneySchema,
        })
      )
      .min(1, "Explicit item-wise allocations are required")
      .max(50),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    for (let i = 0; i < data.allocations.length; i += 1) {
      const itemId = data.allocations[i]!.invoiceItemId;
      if (seen.has(itemId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["allocations", i, "invoiceItemId"],
          message: "Duplicate invoiceItemId in payment allocations",
        });
      }
      seen.add(itemId);
    }

    const paymentPaise = toPaise(data.amount);
    const allocatedPaise = sumPaise(
      data.allocations.map((a) => toPaise(a.amount))
    );
    if (allocatedPaise !== paymentPaise) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["allocations"],
        message:
          "Sum of item allocations must exactly equal payment amount (unallocated or over-allocated amounts are rejected)",
      });
    }
  });

export const reversePaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Reversal reason must be at least 3 characters")
    .max(500),
});

export const paymentListQuerySchema = z.object({
  tenancyId: z.string().uuid().optional(),
  method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "OTHER"]).optional(),
  status: z.enum(["POSTED", "REVERSED"]).optional(),
  fromDate: z.string().date().optional(),
  toDate: z.string().date().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});
