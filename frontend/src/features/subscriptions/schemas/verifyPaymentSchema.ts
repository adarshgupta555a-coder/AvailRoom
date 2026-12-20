import { z } from "zod";

export const rejectPaymentFormSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(2, "Rejection reason must be at least 2 characters")
    .max(500, "Rejection reason must be at most 500 characters"),
});

export type RejectPaymentFormValues = z.infer<typeof rejectPaymentFormSchema>;

export const verifySubscriptionPaymentSchema = z
  .object({
    decision: z.enum(["VERIFIED", "REJECTED"]),
    rejectionReason: z.string().trim().min(2).max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "REJECTED" && !data.rejectionReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rejectionReason"],
        message: "Rejection reason is required when rejecting a payment",
      });
    }
    if (data.decision === "VERIFIED" && data.rejectionReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rejectionReason"],
        message: "Rejection reason must be omitted when verifying a payment",
      });
    }
  });
