import { z } from "zod";

export const uuidParamSchema = z.object({
  id: z.string().uuid("Invalid UUID parameter"),
});

export const submitSubscriptionPaymentSchema = z.object({
  requestedPlanId: z.string().uuid("Valid plan ID is required"),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, "Amount must be a valid decimal string")
    .refine((val) => Number(val) > 0, "Amount must be greater than zero"),
  paidOn: z.string().date("paidOn must be YYYY-MM-DD"),
  method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "OTHER"]),
  reference: z.string().trim().min(1).max(120).optional(),
});

export type SubmitSubscriptionPaymentBody = z.infer<
  typeof submitSubscriptionPaymentSchema
>;
