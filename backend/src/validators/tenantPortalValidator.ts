import { z } from "zod";

export const portalInvoiceQuerySchema = z.object({
  billingYear: z.coerce.number().int().min(2000).max(2200).optional(),
  billingMonth: z.coerce.number().int().min(1).max(12).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const portalPaymentQuerySchema = z.object({
  fromDate: z.string().date().optional(),
  toDate: z.string().date().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});
