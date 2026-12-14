import { z } from "zod";

export const jobExecutionListQuerySchema = z.object({
  jobName: z.string().trim().min(1).max(80).optional(),
  status: z.enum(["RUNNING", "SUCCEEDED", "FAILED", "SKIPPED"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const triggerMonthlyBillingSchema = z.object({
  billingYear: z.number().int().min(2000).max(2200).optional(),
  billingMonth: z.number().int().min(1).max(12).optional(),
  autoIssue: z.boolean().default(true),
  dueDaysAfterIssue: z.number().int().min(1).max(45).default(7),
});

export const triggerOverdueRemindersSchema = z.object({
  asOfDate: z.string().date("asOfDate must be YYYY-MM-DD").optional(),
});

export const triggerSubscriptionAutomationSchema = z.object({
  notifyWithinDays: z.number().int().min(1).max(30).default(7),
});
