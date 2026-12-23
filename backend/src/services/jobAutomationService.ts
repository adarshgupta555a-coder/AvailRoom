import type { Logger } from "pino";
import { AppError } from "../errors/appError.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { IAuditService } from "../interfaces/audit.js";
import type { IInvoiceRepository } from "../interfaces/invoice.js";
import type {
  IJobAutomationService,
  IJobRepository,
  MonthlyBillingJobInput,
  MonthlyBillingJobSummary,
  OverdueReminderJobSummary,
  SubscriptionAutomationJobSummary,
} from "../interfaces/job.js";
import type { INotificationService } from "../interfaces/notification.js";
import { DEFAULT_OVERDUE_REMINDER_DAYS } from "../repositories/notificationRepository.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { intervalsOverlap } from "../utils/intervals.js";
import { fromPaise, sumPaise, toPaise } from "../utils/money.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface JobAutomationServiceDeps {
  prisma: PrismaClient;
  jobRepo: IJobRepository;
  invoiceRepo: IInvoiceRepository;
  notificationService: INotificationService;
  auditService: IAuditService;
  logger: Logger;
}

const DAY_MS = 86_400_000;

const fmtDate = (d: Date): string => d.toISOString().slice(0, 10);

const addDays = (date: Date, days: number): Date => {
  const res = new Date(date.getTime());
  res.setUTCDate(res.getUTCDate() + days);
  return res;
};

/**
 * Business service running idempotent scheduled & on-demand background workflows:
 * monthly billing, overdue reminders, and subscription lifecycle automation.
 * Reuses existing Module 2/5 repositories without duplicating financial logic.
 */
export const createJobAutomationService = (
  deps: JobAutomationServiceDeps
): IJobAutomationService => ({
  async runMonthlyBillingJob(input: MonthlyBillingJobInput = {}) {
    const asOfDate = getBusinessDateUtc();
    const billingYear = input.billingYear ?? asOfDate.getUTCFullYear();
    const billingMonth = input.billingMonth ?? asOfDate.getUTCMonth() + 1;
    const autoIssue = input.autoIssue ?? true;
    const dueDaysAfterIssue = input.dueDaysAfterIssue ?? 7;

    const jobName = "monthly-billing";
    const jobKey = `monthly-billing:${billingYear}-${String(billingMonth).padStart(2, "0")}`;

    const lock = await deps.jobRepo.acquireJobLock(jobName, jobKey);
    if (!lock.acquired) {
      deps.logger.info(
        { jobKey },
        "Monthly billing job skipped (already locked)"
      );
      return { skipped: true, summary: null };
    }

    try {
      const monthStart = new Date(Date.UTC(billingYear, billingMonth - 1, 1));
      const monthEnd = new Date(Date.UTC(billingYear, billingMonth, 1));
      const dueDate = addDays(asOfDate, dueDaysAfterIssue);

      const tenancies = await deps.prisma.tenancy.findMany({
        where: { status: "ACTIVE" },
        select: {
          id: true,
          ownerId: true,
          startsOn: true,
          endsOn: true,
          dueDay: true,
          tenant: { select: { user_id: true } },
        },
      });

      const eligible = tenancies.filter((t) =>
        intervalsOverlap(
          { start: t.startsOn, end: t.endsOn },
          { start: monthStart, end: monthEnd }
        )
      );

      const summary: MonthlyBillingJobSummary = {
        billingYear,
        billingMonth,
        eligibleTenancies: eligible.length,
        createdDrafts: 0,
        issuedInvoices: 0,
        skippedDuplicates: 0,
        failures: [],
      };

      for (const tenancy of eligible) {
        try {
          const tenancyDueDay = (tenancy as { dueDay?: number | null }).dueDay;
          const tenancyDueDate =
            tenancyDueDay && tenancyDueDay >= 1 && tenancyDueDay <= 28
              ? new Date(Date.UTC(billingYear, billingMonth - 1, tenancyDueDay))
              : dueDate;

          const draft = await deps.invoiceRepo.createDraftAtomically(
            tenancy.ownerId,
            {
              tenancyId: tenancy.id,
              billingYear,
              billingMonth,
              issueDate: asOfDate,
              dueDate: tenancyDueDate,
              includeUtilityCharges: true,
              extraItems: [],
            },
            asOfDate
          );
          summary.createdDrafts += 1;

          if (autoIssue) {
            const issued = await deps.invoiceRepo.issueForOwner(
              draft.id,
              tenancy.ownerId,
              asOfDate
            );
            summary.issuedInvoices += 1;

            await deps.notificationService.dispatchEvent({
              userId: tenancy.tenant.user_id,
              ownerId: tenancy.ownerId,
              eventType: "INVOICE_ISSUED",
              title: `Rent Invoice Issued (${billingYear}-${String(billingMonth).padStart(2, "0")})`,
              body: `Invoice for INR ${issued.totalAmount} is due on ${fmtDate(issued.dueDate)}.`,
              payload: {
                invoiceId: issued.id,
                tenancyId: tenancy.id,
                totalAmount: issued.totalAmount,
                dueDate: fmtDate(issued.dueDate),
              },
              idempotencyBaseKey: `invoice-issued:${issued.id}`,
            });
          }
        } catch (err) {
          if (err instanceof AppError && err.statusCode === 409) {
            summary.skippedDuplicates += 1;
            continue;
          }
          summary.failures.push({
            tenancyId: tenancy.id,
            error: err instanceof Error ? err.message : "Billing job failed",
          });
        }
      }

      await deps.jobRepo.completeJobSuccess(lock.execution.id, summary);
      return { skipped: false, summary };
    } catch (err) {
      await deps.jobRepo.completeJobFailure(
        lock.execution.id,
        err instanceof Error ? err.message : "Unknown error"
      );
      throw err;
    }
  },

  async runOverdueReminderJob(input = {}) {
    const asOfDate = input.asOfDate ?? getBusinessDateUtc();
    const businessDate = fmtDate(asOfDate);
    const jobName = "overdue-reminders";
    const jobKey = `overdue-reminders:${businessDate}`;

    const lock = await deps.jobRepo.acquireJobLock(jobName, jobKey);
    if (!lock.acquired) {
      deps.logger.info(
        { jobKey },
        "Overdue reminders job skipped (already locked)"
      );
      return { skipped: true, summary: null };
    }

    try {
      const invoices = await deps.prisma.invoice.findMany({
        where: {
          status: "ISSUED",
          dueDate: { lte: asOfDate },
        },
        select: {
          id: true,
          tenancyId: true,
          dueDate: true,
          billingYear: true,
          billingMonth: true,
          tenancy: {
            select: {
              ownerId: true,
              status: true,
              tenant: {
                select: {
                  user_id: true,
                  loginUser: {
                    select: {
                      notificationPref: {
                        select: { overdueReminderDays: true },
                      },
                    },
                  },
                  owner: {
                    select: {
                      notificationPref: {
                        select: { overdueReminderDays: true },
                      },
                    },
                  },
                },
              },
            },
          },
          items: {
            select: {
              amount: true,
              paymentAllocations: {
                select: {
                  amount: true,
                  payment: { select: { status: true } },
                },
              },
            },
          },
        },
      });

      const summary: OverdueReminderJobSummary = {
        businessDate,
        evaluatedInvoices: invoices.length,
        remindersSent: 0,
        skippedByPreferenceOrSchedule: 0,
        failures: [],
      };

      for (const inv of invoices) {
        try {
          const totalPaise = sumPaise(
            inv.items.map((item) => toPaise(item.amount.toFixed(2)))
          );
          const paidPaise = sumPaise(
            inv.items.flatMap((item) =>
              item.paymentAllocations
                .filter((alloc) => alloc.payment?.status !== "REVERSED")
                .map((alloc) => toPaise(alloc.amount.toFixed(2)))
            )
          );
          const outstandingPaise = Math.max(0, totalPaise - paidPaise);
          if (outstandingPaise === 0) {
            summary.skippedByPreferenceOrSchedule += 1;
            continue;
          }

          const daysOverdue = Math.max(
            0,
            Math.floor((asOfDate.getTime() - inv.dueDate.getTime()) / DAY_MS)
          );
          const cadence =
            inv.tenancy.tenant.loginUser.notificationPref
              ?.overdueReminderDays ??
            inv.tenancy.tenant.owner.notificationPref?.overdueReminderDays ??
            DEFAULT_OVERDUE_REMINDER_DAYS;

          if (daysOverdue > 1 && daysOverdue % cadence !== 0) {
            summary.skippedByPreferenceOrSchedule += 1;
            continue;
          }

          const outstandingStr = fromPaise(outstandingPaise);
          const period = `${inv.billingYear}-${String(inv.billingMonth).padStart(2, "0")}`;
          const dueDateStr = fmtDate(inv.dueDate);
          const isDueToday = daysOverdue === 0;

          if (inv.tenancy.status === "ACTIVE") {
            await deps.notificationService.dispatchEvent({
              userId: inv.tenancy.tenant.user_id,
              ownerId: inv.tenancy.ownerId,
              eventType: "OVERDUE_REMINDER",
              title: isDueToday
                ? `Rent Due Today (${period})`
                : `Overdue Rent Reminder (${period})`,
              body: isDueToday
                ? `Your invoice due today (${dueDateStr}) has an outstanding balance of INR ${outstandingStr}.`
                : `Your invoice due on ${dueDateStr} has an outstanding balance of INR ${outstandingStr}.`,
              payload: {
                invoiceId: inv.id,
                tenancyId: inv.tenancyId,
                outstandingAmount: outstandingStr,
                daysOverdue,
              },
              idempotencyBaseKey: `overdue:${inv.id}:${businessDate}`,
            });
          }

          await deps.notificationService.dispatchEvent({
            userId: inv.tenancy.ownerId,
            ownerId: inv.tenancy.ownerId,
            eventType: "OVERDUE_REMINDER",
            title: isDueToday
              ? `Tenant Invoice Due Today (${period})`
              : `Tenant Invoice Overdue (${period})`,
            body: isDueToday
              ? `Invoice ${inv.id} for INR ${outstandingStr} is due today (${dueDateStr}).`
              : `Invoice ${inv.id} has INR ${outstandingStr} overdue since ${dueDateStr}.`,
            payload: {
              invoiceId: inv.id,
              tenancyId: inv.tenancyId,
              outstandingAmount: outstandingStr,
              daysOverdue,
            },
            idempotencyBaseKey: `overdue-owner:${inv.id}:${businessDate}`,
          });

          summary.remindersSent += 1;
        } catch (err) {
          summary.failures.push({
            invoiceId: inv.id,
            error: err instanceof Error ? err.message : "Reminder error",
          });
        }
      }

      await deps.jobRepo.completeJobSuccess(lock.execution.id, summary);
      return { skipped: false, summary };
    } catch (err) {
      await deps.jobRepo.completeJobFailure(
        lock.execution.id,
        err instanceof Error ? err.message : "Unknown error"
      );
      throw err;
    }
  },

  async runSubscriptionAutomationJob(input = {}) {
    const now = input.now ?? getBusinessDateUtc();
    const notifyWithinDays = input.notifyWithinDays ?? 7;
    const businessDate = fmtDate(now);
    const jobName = "subscription-automation";
    const jobKey = `subscription-automation:${businessDate}`;

    const lock = await deps.jobRepo.acquireJobLock(jobName, jobKey);
    if (!lock.acquired) {
      deps.logger.info(
        { jobKey },
        "Subscription automation job skipped (already locked)"
      );
      return { skipped: true, summary: null };
    }

    try {
      const liveSubs = await deps.prisma.subscription.findMany({
        where: { state: { in: ["TRIAL", "ACTIVE", "GRACE"] } },
        select: {
          id: true,
          ownerId: true,
          state: true,
          endsAt: true,
          trialEndsAt: true,
          graceEndsAt: true,
          plan: { select: { code: true, name: true, tier: true } },
        },
      });

      const summary: SubscriptionAutomationJobSummary = {
        businessDate,
        evaluatedSubscriptions: liveSubs.length,
        transitionedToGrace: 0,
        transitionedToExpired: 0,
        expiryWarningsSent: 0,
      };

      const warningCutoff = addDays(now, notifyWithinDays);

      for (const sub of liveSubs) {
        if (sub.plan.tier === "FREE") continue;

        const termEnd =
          sub.state === "TRIAL" ? (sub.trialEndsAt ?? sub.endsAt) : sub.endsAt;

        if (sub.state === "TRIAL" || sub.state === "ACTIVE") {
          if (termEnd && termEnd <= now) {
            if (sub.graceEndsAt && sub.graceEndsAt > now) {
              const updated = await deps.prisma.subscription.updateMany({
                where: { id: sub.id, state: sub.state },
                data: { state: "GRACE" },
              });
              if (updated.count > 0) {
                summary.transitionedToGrace += 1;
                await deps.auditService.record({
                  actorId: null,
                  action: "UPDATE",
                  entityType: "SUBSCRIPTION",
                  entityId: sub.id,
                  oldValues: { state: sub.state },
                  newValues: { state: "GRACE" },
                  reason:
                    "Automated transition to GRACE period upon term expiry",
                });
                await deps.notificationService.dispatchEvent({
                  userId: sub.ownerId,
                  ownerId: sub.ownerId,
                  eventType: "SUBSCRIPTION_EXPIRY",
                  title: "Subscription Entered Grace Period",
                  body: `Your ${sub.plan.name} subscription entered grace period until ${fmtDate(sub.graceEndsAt)}. Please submit a renewal payment.`,
                  payload: {
                    subscriptionId: sub.id,
                    state: "GRACE",
                    graceEndsAt: fmtDate(sub.graceEndsAt),
                  },
                  idempotencyBaseKey: `sub-grace:${sub.id}:${businessDate}`,
                });
              }
            } else {
              const updated = await deps.prisma.subscription.updateMany({
                where: { id: sub.id, state: sub.state },
                data: { state: "EXPIRED" },
              });
              if (updated.count > 0) {
                summary.transitionedToExpired += 1;
                await deps.auditService.record({
                  actorId: null,
                  action: "UPDATE",
                  entityType: "SUBSCRIPTION",
                  entityId: sub.id,
                  oldValues: { state: sub.state },
                  newValues: { state: "EXPIRED" },
                  reason: "Automated expiration; owner reverts to FREE limits",
                });
                await deps.notificationService.dispatchEvent({
                  userId: sub.ownerId,
                  ownerId: sub.ownerId,
                  eventType: "SUBSCRIPTION_EXPIRY",
                  title: "Subscription Expired",
                  body: `Your ${sub.plan.name} subscription expired. Existing records remain preserved; new additions follow FREE plan limits.`,
                  payload: { subscriptionId: sub.id, state: "EXPIRED" },
                  idempotencyBaseKey: `sub-expired:${sub.id}:${businessDate}`,
                });
              }
            }
          } else if (termEnd && termEnd <= warningCutoff) {
            const daysRemaining = Math.max(
              1,
              Math.ceil((termEnd.getTime() - now.getTime()) / DAY_MS)
            );
            await deps.notificationService.dispatchEvent({
              userId: sub.ownerId,
              ownerId: sub.ownerId,
              eventType: "SUBSCRIPTION_EXPIRY",
              title: "Subscription Expiring Soon",
              body: `Your ${sub.plan.name} subscription expires in ${daysRemaining} day(s) on ${fmtDate(termEnd)}.`,
              payload: {
                subscriptionId: sub.id,
                daysRemaining,
                expiresOn: fmtDate(termEnd),
              },
              idempotencyBaseKey: `sub-warning:${sub.id}:${businessDate}`,
            });
            summary.expiryWarningsSent += 1;
          }
        } else if (sub.state === "GRACE") {
          const graceEnd = sub.graceEndsAt ?? sub.endsAt;
          if (graceEnd && graceEnd <= now) {
            const updated = await deps.prisma.subscription.updateMany({
              where: { id: sub.id, state: "GRACE" },
              data: { state: "EXPIRED" },
            });
            if (updated.count > 0) {
              summary.transitionedToExpired += 1;
              await deps.auditService.record({
                actorId: null,
                action: "UPDATE",
                entityType: "SUBSCRIPTION",
                entityId: sub.id,
                oldValues: { state: "GRACE" },
                newValues: { state: "EXPIRED" },
                reason: "Grace period expired; reverting limits to FREE tier",
              });
              await deps.notificationService.dispatchEvent({
                userId: sub.ownerId,
                ownerId: sub.ownerId,
                eventType: "SUBSCRIPTION_EXPIRY",
                title: "Subscription Grace Period Ended",
                body: `Your ${sub.plan.name} grace period ended. Account quota limits reverted to FREE tier without data loss.`,
                payload: { subscriptionId: sub.id, state: "EXPIRED" },
                idempotencyBaseKey: `sub-expired:${sub.id}:${businessDate}`,
              });
            }
          }
        }
      }

      await deps.jobRepo.completeJobSuccess(lock.execution.id, summary);
      return { skipped: false, summary };
    } catch (err) {
      await deps.jobRepo.completeJobFailure(
        lock.execution.id,
        err instanceof Error ? err.message : "Unknown error"
      );
      throw err;
    }
  },

  async listExecutions(query) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const { items, total } = await deps.jobRepo.listExecutions({
      jobName: query.jobName,
      status: query.status,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },
});
