import { z } from "zod";

export const auditLogQuerySchema = z
  .object({
    actorId: z.string().uuid().optional(),
    entityType: z.string().trim().min(1).max(80).optional(),
    entityId: z.string().trim().min(1).max(80).optional(),
    action: z
      .enum([
        "CREATE",
        "UPDATE",
        "DELETE",
        "VIEW",
        "APPROVE",
        "REJECT",
        "REVERSE",
        "LOGIN",
        "LOGOUT",
      ])
      .optional(),
    fromDate: z.string().date("fromDate must be YYYY-MM-DD").optional(),
    toDate: z.string().date("toDate must be YYYY-MM-DD").optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.fromDate && data.toDate && data.toDate < data.fromDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toDate"],
        message: "toDate must be on or after fromDate",
      });
    }
  });
