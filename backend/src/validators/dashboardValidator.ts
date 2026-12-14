import { z } from "zod";

export const dashboardSummaryQuerySchema = z.object({
  billingYear: z.coerce.number().int().min(2000).max(2200).optional(),
  billingMonth: z.coerce.number().int().min(1).max(12).optional(),
  ownerId: z.string().uuid().optional(),
});
