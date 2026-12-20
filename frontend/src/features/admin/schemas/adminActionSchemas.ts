import { z } from "zod";

export const rejectPaymentSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(2, "Rejection reason must be at least 2 characters")
    .max(500),
});

export type RejectPaymentFormValues = z.infer<typeof rejectPaymentSchema>;

export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Role name must be at least 2 characters")
    .max(60),
  accountRole: z.enum(["SUPER_ADMIN", "OWNER", "TENANT"]),
  description: z.string().trim().max(300).optional(),
});

export type CreateRoleFormValues = z.infer<typeof createRoleSchema>;
