import { z } from "zod";

const positiveMoneySchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,2})?$/,
    "Amount must be a positive decimal string (up to 2 decimals)"
  )
  .refine((val) => Number(val) > 0, "Amount must be greater than zero");

export const tenancyIdParamSchema = z.object({
  tenancyId: z.string().uuid("Invalid tenancyId parameter"),
});

export const recordDepositTransactionSchema = z
  .object({
    type: z.enum(["RECEIVED", "DEDUCTION", "RENT_ADJUSTMENT", "REFUND"]),
    amount: positiveMoneySchema,
    reason: z.string().trim().min(2).max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "DEDUCTION" && !data.reason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "reason is required for deposit deductions",
      });
    }
  });

export const settleDepositSchema = z.object({
  settledOn: z.string().date("settledOn must be YYYY-MM-DD"),
  refundRemaining: z.boolean().default(false),
  remarks: z.string().trim().max(500).optional(),
});
