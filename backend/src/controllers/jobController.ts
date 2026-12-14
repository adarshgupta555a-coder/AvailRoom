import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IJobAutomationService } from "../interfaces/job.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parseUtcDate } from "../utils/intervals.js";
import {
  jobExecutionListQuerySchema,
  triggerMonthlyBillingSchema,
  triggerOverdueRemindersSchema,
  triggerSubscriptionAutomationSchema,
} from "../validators/jobValidator.js";

export interface JobControllerDeps {
  jobService: IJobAutomationService;
}

export interface JobController {
  listExecutions: RequestHandler;
  runMonthlyBilling: RequestHandler;
  runOverdueReminders: RequestHandler;
  runSubscriptionAutomation: RequestHandler;
}

/**
 * HTTP controller for SUPER_ADMIN background job monitoring and manual triggers.
 */
export const createJobController = (
  deps: JobControllerDeps
): JobController => ({
  listExecutions: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = jobExecutionListQuerySchema.parse(req.query);
    const result = await deps.jobService.listExecutions(query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  runMonthlyBilling: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const body = triggerMonthlyBillingSchema.parse(req.body ?? {});
    const result = await deps.jobService.runMonthlyBillingJob({
      billingYear: body.billingYear,
      billingMonth: body.billingMonth,
      autoIssue: body.autoIssue,
      dueDaysAfterIssue: body.dueDaysAfterIssue,
      actorId: req.user.id,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }),

  runOverdueReminders: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const body = triggerOverdueRemindersSchema.parse(req.body ?? {});
    const result = await deps.jobService.runOverdueReminderJob({
      asOfDate: body.asOfDate ? parseUtcDate(body.asOfDate) : undefined,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }),

  runSubscriptionAutomation: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const body = triggerSubscriptionAutomationSchema.parse(req.body ?? {});
    const result = await deps.jobService.runSubscriptionAutomationJob({
      notifyWithinDays: body.notifyWithinDays,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }),
});
