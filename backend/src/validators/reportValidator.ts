import { z } from "zod";

export const financialReportQuerySchema = z
  .object({
    billingYear: z.coerce.number().int().min(2000).max(2200).optional(),
    billingMonth: z.coerce.number().int().min(1).max(12).optional(),
    fromDate: z.string().date("fromDate must be YYYY-MM-DD").optional(),
    toDate: z.string().date("toDate must be YYYY-MM-DD").optional(),
    propertyId: z.string().uuid().optional(),
    ownerId: z.string().uuid().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.fromDate && data.toDate && data.toDate < data.fromDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toDate"],
        message: "toDate must be on or after fromDate",
      });
    }
    if ((data.fromDate && !data.toDate) || (!data.fromDate && data.toDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fromDate"],
        message: "Provide both fromDate and toDate together",
      });
    }
    if (data.billingMonth !== undefined && data.billingYear === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["billingYear"],
        message: "billingYear is required when billingMonth is specified",
      });
    }
  });

export const duesReportQuerySchema = z.object({
  propertyId: z.string().uuid().optional(),
  overdueOnly: z.enum(["true", "false"]).optional(),
  ownerId: z.string().uuid().optional(),
});
