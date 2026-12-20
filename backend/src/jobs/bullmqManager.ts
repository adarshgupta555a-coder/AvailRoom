import { Queue, Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import type { Logger } from "pino";
import type { IJobAutomationService } from "../interfaces/job.js";

export const AUTOMATION_QUEUE_NAME = "avail-rent-automation";

export interface BullMqManagerDeps {
  redisUrl?: string | undefined;
  enabled: boolean;
  timezone: string;
  jobService: IJobAutomationService;
  logger: Logger;
}

export interface BullMqManager {
  isEnabled(): boolean;
  start(): Promise<void>;
  enqueueMonthlyBilling(payload?: Record<string, unknown>): Promise<void>;
  enqueueOverdueReminders(): Promise<void>;
  enqueueSubscriptionAutomation(): Promise<void>;
  shutdown(): Promise<void>;
}

/**
 * Configures Redis + BullMQ scheduled queues/workers with exponential backoff,
 * `Asia/Kolkata` cron schedules, multi-instance deterministic job IDs, and graceful shutdown.
 */
export const createBullMqManager = (deps: BullMqManagerDeps): BullMqManager => {
  let connection: Redis | null = null;
  let queue: Queue | null = null;
  let worker: Worker | null = null;

  const processJob = async (job: Job): Promise<unknown> => {
    deps.logger.info(
      { jobId: job.id, jobName: job.name, attempt: job.attemptsMade + 1 },
      "Executing BullMQ automation job"
    );

    if (job.name === "monthly-billing") {
      return deps.jobService.runMonthlyBillingJob(
        (job.data ?? {}) as Parameters<
          IJobAutomationService["runMonthlyBillingJob"]
        >[0]
      );
    }
    if (job.name === "overdue-reminders") {
      return deps.jobService.runOverdueReminderJob();
    }
    if (job.name === "subscription-automation") {
      return deps.jobService.runSubscriptionAutomationJob();
    }

    throw new Error(`Unsupported automation job: ${job.name}`);
  };

  return {
    isEnabled: () => Boolean(deps.enabled && deps.redisUrl),

    async start(): Promise<void> {
      if (!deps.enabled || !deps.redisUrl) {
        deps.logger.info(
          "BullMQ workers inactive (set ENABLE_BACKGROUND_WORKERS=true and REDIS_URL to enable)"
        );
        return;
      }

      connection = new Redis(deps.redisUrl, {
        maxRetriesPerRequest: null,
        ...(deps.redisUrl.startsWith("rediss://") ? { tls: {} } : {}),
      });
      connection.on("error", (err) => {
        deps.logger.error(
          { err: err.message },
          "BullMQ Redis connection error"
        );
      });

      queue = new Queue(AUTOMATION_QUEUE_NAME, {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
          removeOnComplete: 100,
          removeOnFail: 200,
        },
      });

      worker = new Worker(AUTOMATION_QUEUE_NAME, processJob, {
        connection,
        concurrency: 2,
      });

      worker.on("failed", (job, err) => {
        deps.logger.error(
          {
            jobId: job?.id,
            jobName: job?.name,
            attemptsMade: job?.attemptsMade,
            err: err.message,
          },
          "BullMQ job execution failed"
        );
      });

      // Deterministic repeatable schedules in Asia/Kolkata timezone
      await queue.upsertJobScheduler(
        "monthly-billing-schedule",
        { pattern: "5 0 1 * *", tz: deps.timezone },
        { name: "monthly-billing", data: { autoIssue: true } }
      );

      await queue.upsertJobScheduler(
        "overdue-reminders-schedule",
        { pattern: "0 9 * * *", tz: deps.timezone },
        { name: "overdue-reminders", data: {} }
      );

      await queue.upsertJobScheduler(
        "subscription-automation-schedule",
        { pattern: "15 0 * * *", tz: deps.timezone },
        { name: "subscription-automation", data: {} }
      );

      deps.logger.info(
        { timezone: deps.timezone },
        "BullMQ automation schedulers and worker started"
      );
    },

    async enqueueMonthlyBilling(payload = {}): Promise<void> {
      if (!queue) {
        await deps.jobService.runMonthlyBillingJob(payload);
        return;
      }
      await queue.add("monthly-billing", payload);
    },

    async enqueueOverdueReminders(): Promise<void> {
      if (!queue) {
        await deps.jobService.runOverdueReminderJob();
        return;
      }
      await queue.add("overdue-reminders", {});
    },

    async enqueueSubscriptionAutomation(): Promise<void> {
      if (!queue) {
        await deps.jobService.runSubscriptionAutomationJob();
        return;
      }
      await queue.add("subscription-automation", {});
    },

    async shutdown(): Promise<void> {
      if (worker) {
        await worker.close();
        worker = null;
      }
      if (queue) {
        await queue.close();
        queue = null;
      }
      if (connection) {
        await connection.quit();
        connection = null;
      }
    },
  };
};
