import { z } from "zod";

export const adminPaymentListQuerySchema = z.object({
  status: z.enum(["PENDING", "VERIFIED", "REJECTED"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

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
        message: "rejectionReason is required when rejecting a payment",
      });
    }
    if (data.decision === "VERIFIED" && data.rejectionReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rejectionReason"],
        message: "rejectionReason must be omitted when verifying a payment",
      });
    }
  });

export const updateOwnerStatusSchema = z
  .object({
    status: z.enum(["ACTIVE", "SUSPENDED"]),
    reason: z.string().trim().min(2).max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === "SUSPENDED" && !data.reason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "reason is required when suspending an owner",
      });
    }
  });

export const assignOwnerSubscriptionSchema = z.object({
  planId: z.string().uuid("Valid planId is required"),
  state: z.enum(["TRIAL", "ACTIVE"]).default("ACTIVE"),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
});

export type VerifySubscriptionPaymentBody = z.infer<
  typeof verifySubscriptionPaymentSchema
>;
export type AssignOwnerSubscriptionBody = z.infer<
  typeof assignOwnerSubscriptionSchema
>;
