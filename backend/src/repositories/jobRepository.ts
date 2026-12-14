import { Prisma, type PrismaClient } from "../generated/prisma/client.js";
import type { IJobRepository, JobExecutionRecord } from "../interfaces/job.js";

const toExecutionRecord = (row: {
  id: string;
  jobName: string;
  jobKey: string;
  status: JobExecutionRecord["status"];
  attempts: number;
  summary: unknown;
  error: string | null;
  startedAt: Date;
  finishedAt: Date | null;
}): JobExecutionRecord => ({
  id: row.id,
  jobName: row.jobName,
  jobKey: row.jobKey,
  status: row.status,
  attempts: row.attempts,
  summary: row.summary,
  error: row.error,
  startedAt: row.startedAt,
  finishedAt: row.finishedAt,
});

const toJson = (
  value: unknown
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined => {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
};

/**
 * Data Access Layer for idempotent JobExecutionLog locks across worker instances.
 */
export const createJobRepository = (prisma: PrismaClient): IJobRepository => ({
  async acquireJobLock(jobName: string, jobKey: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.jobExecutionLog.findUnique({
        where: { jobKey },
      });

      if (existing) {
        if (existing.status === "SUCCEEDED" || existing.status === "RUNNING") {
          return { acquired: false, execution: toExecutionRecord(existing) };
        }

        // Previous attempt FAILED or SKIPPED -> allow retry
        const retried = await tx.jobExecutionLog.update({
          where: { id: existing.id },
          data: {
            status: "RUNNING",
            attempts: existing.attempts + 1,
            error: null,
            finishedAt: null,
          },
        });
        return { acquired: true, execution: toExecutionRecord(retried) };
      }

      const created = await tx.jobExecutionLog.create({
        data: {
          jobName,
          jobKey,
          status: "RUNNING",
          attempts: 1,
        },
      });
      return { acquired: true, execution: toExecutionRecord(created) };
    });
  },

  async completeJobSuccess(executionId: string, summary: unknown) {
    const jsonSummary = toJson(summary);
    const updated = await prisma.jobExecutionLog.update({
      where: { id: executionId },
      data: {
        status: "SUCCEEDED",
        ...(jsonSummary !== undefined ? { summary: jsonSummary } : {}),
        error: null,
        finishedAt: new Date(),
      },
    });
    return toExecutionRecord(updated);
  },

  async completeJobFailure(executionId: string, error: string) {
    const updated = await prisma.jobExecutionLog.update({
      where: { id: executionId },
      data: {
        status: "FAILED",
        error,
        finishedAt: new Date(),
      },
    });
    return toExecutionRecord(updated);
  },

  async listExecutions(filter) {
    const where = {
      ...(filter.jobName ? { jobName: filter.jobName } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.jobExecutionLog.findMany({
        where,
        orderBy: { startedAt: "desc" },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.jobExecutionLog.count({ where }),
    ]);

    return {
      items: rows.map(toExecutionRecord),
      total,
    };
  },
});
