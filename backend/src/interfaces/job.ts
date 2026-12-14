import type { JobExecutionStatus } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface JobExecutionRecord {
  id: string;
  jobName: string;
  jobKey: string;
  status: JobExecutionStatus;
  attempts: number;
  summary: unknown;
  error: string | null;
  startedAt: Date;
  finishedAt: Date | null;
}

export interface MonthlyBillingJobInput {
  billingYear?: number | undefined;
  billingMonth?: number | undefined;
  autoIssue?: boolean | undefined;
  dueDaysAfterIssue?: number | undefined;
  actorId?: string | undefined;
}

export interface MonthlyBillingJobSummary {
  billingYear: number;
  billingMonth: number;
  eligibleTenancies: number;
  createdDrafts: number;
  issuedInvoices: number;
  skippedDuplicates: number;
  failures: Array<{ tenancyId: string; error: string }>;
}

export interface OverdueReminderJobSummary {
  businessDate: string;
  evaluatedInvoices: number;
  remindersSent: number;
  skippedByPreferenceOrSchedule: number;
  failures: Array<{ invoiceId: string; error: string }>;
}

export interface SubscriptionAutomationJobSummary {
  businessDate: string;
  evaluatedSubscriptions: number;
  transitionedToGrace: number;
  transitionedToExpired: number;
  expiryWarningsSent: number;
}

export interface IJobRepository {
  acquireJobLock(
    jobName: string,
    jobKey: string
  ): Promise<{ acquired: boolean; execution: JobExecutionRecord }>;
  completeJobSuccess(
    executionId: string,
    summary: unknown
  ): Promise<JobExecutionRecord>;
  completeJobFailure(
    executionId: string,
    error: string
  ): Promise<JobExecutionRecord>;
  listExecutions(filter: {
    jobName?: string | undefined;
    status?: JobExecutionStatus | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: JobExecutionRecord[]; total: number }>;
}

export interface IJobAutomationService {
  runMonthlyBillingJob(
    input?: MonthlyBillingJobInput
  ): Promise<{ skipped: boolean; summary: MonthlyBillingJobSummary | null }>;
  runOverdueReminderJob(input?: {
    asOfDate?: Date | undefined;
  }): Promise<{ skipped: boolean; summary: OverdueReminderJobSummary | null }>;
  runSubscriptionAutomationJob(input?: {
    now?: Date | undefined;
    notifyWithinDays?: number | undefined;
  }): Promise<{
    skipped: boolean;
    summary: SubscriptionAutomationJobSummary | null;
  }>;
  listExecutions(query: {
    jobName?: string | undefined;
    status?: JobExecutionStatus | undefined;
    page?: number | undefined;
    limit?: number | undefined;
  }): Promise<{ items: JobExecutionRecord[]; meta: PaginationMeta }>;
}
