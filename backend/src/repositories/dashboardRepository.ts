import type { PrismaClient } from "../generated/prisma/client.js";
import type {
  IDashboardRepository,
  OwnerDashboardSummary,
} from "../interfaces/dashboard.js";
import { fromPaise, sumPaise, toPaise } from "../utils/money.js";
import { currentOccupancyFilter } from "./quotaHelper.js";

/**
 * Read-only Data Access Layer for owner-scoped operational & financial dashboard metrics.
 * Aggregates directly from canonical ledger tables without double-counting allocations or deposits.
 */
export const createDashboardRepository = (
  prisma: PrismaClient
): IDashboardRepository => ({
  async getOwnerSummary(input): Promise<OwnerDashboardSummary> {
    const monthStart = new Date(
      Date.UTC(input.billingYear, input.billingMonth - 1, 1)
    );
    const monthEnd = new Date(
      Date.UTC(input.billingYear, input.billingMonth, 1)
    );

    const [
      activeProperties,
      archivedProperties,
      activeRooms,
      activeTenancies,
      issuedInvoices,
      monthPayments,
      deposits,
    ] = await Promise.all([
      prisma.property.count({
        where: { owner_id: input.ownerId, recordState: "ACTIVE" },
      }),
      prisma.property.count({
        where: { owner_id: input.ownerId, recordState: "ARCHIVED" },
      }),
      prisma.room.findMany({
        where: { owner_id: input.ownerId, recordState: "ACTIVE" },
        select: {
          id: true,
          occupancies: {
            where: currentOccupancyFilter(input.asOfDate),
            select: { id: true },
            take: 1,
          },
        },
      }),
      prisma.tenancy.count({
        where: { ownerId: input.ownerId, status: "ACTIVE" },
      }),
      prisma.invoice.findMany({
        where: {
          tenancy: { ownerId: input.ownerId },
          status: "ISSUED",
        },
        select: {
          id: true,
          billingYear: true,
          billingMonth: true,
          dueDate: true,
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
      }),
      prisma.payment.findMany({
        where: {
          tenancy: { ownerId: input.ownerId },
          status: "POSTED",
          paidOn: { gte: monthStart, lt: monthEnd },
        },
        select: { amount: true, status: true },
      }),
      prisma.securityDeposit.findMany({
        where: {
          tenancy: { ownerId: input.ownerId },
          status: { not: "SETTLED" },
        },
        select: {
          status: true,
          settlement: { select: { id: true } },
          transactions: { select: { type: true, amount: true } },
        },
      }),
    ]);

    const totalActiveRooms = activeRooms.length;
    const occupiedRooms = activeRooms.filter(
      (room) => room.occupancies.length > 0
    ).length;
    const vacantRooms = totalActiveRooms - occupiedRooms;

    let monthlyBilledPaise = 0;
    let totalOutstandingPaise = 0;
    let overdueReceivablesPaise = 0;
    let overdueInvoiceCount = 0;

    for (const invoice of issuedInvoices) {
      const invoiceTotalPaise = sumPaise(
        invoice.items.map((item) => toPaise(item.amount.toFixed(2)))
      );
      const invoicePaidPaise = sumPaise(
        invoice.items.flatMap((item) =>
          item.paymentAllocations
            .filter(
              (alloc) =>
                (alloc as { payment?: { status: string } }).payment?.status !==
                "REVERSED"
            )
            .map((alloc) => toPaise(alloc.amount.toFixed(2)))
        )
      );
      const outstandingPaise = Math.max(
        0,
        invoiceTotalPaise - invoicePaidPaise
      );

      if (
        invoice.billingYear === input.billingYear &&
        invoice.billingMonth === input.billingMonth
      ) {
        monthlyBilledPaise += invoiceTotalPaise;
      }

      totalOutstandingPaise += outstandingPaise;
      if (outstandingPaise > 0 && invoice.dueDate < input.asOfDate) {
        overdueReceivablesPaise += outstandingPaise;
        overdueInvoiceCount += 1;
      }
    }

    const monthlyCollectedPaise = sumPaise(
      monthPayments
        .filter((p) => (p as { status?: string }).status !== "REVERSED")
        .map((p) => toPaise(p.amount.toFixed(2)))
    );

    let securityDepositsHeldPaise = 0;
    for (const deposit of deposits) {
      if (deposit.status === "SETTLED" || deposit.settlement !== null) {
        continue;
      }
      let held = 0;
      for (const txn of deposit.transactions) {
        const amt = toPaise(txn.amount.toFixed(2));
        if (txn.type === "RECEIVED") held += amt;
        else held -= amt;
      }
      securityDepositsHeldPaise += Math.max(0, held);
    }

    return {
      ownerId: input.ownerId,
      asOfDate: input.asOfDate,
      billingPeriod: {
        billingYear: input.billingYear,
        billingMonth: input.billingMonth,
      },
      properties: {
        active: activeProperties,
        archived: archivedProperties,
      },
      rooms: {
        totalActive: totalActiveRooms,
        occupied: occupiedRooms,
        vacant: vacantRooms,
      },
      tenancies: {
        active: activeTenancies,
      },
      financials: {
        monthlyBilledAmount: fromPaise(monthlyBilledPaise),
        monthlyCollectedAmount: fromPaise(monthlyCollectedPaise),
        totalOutstandingAmount: fromPaise(totalOutstandingPaise),
        overdueReceivablesAmount: fromPaise(overdueReceivablesPaise),
        overdueInvoiceCount,
        securityDepositsHeldAmount: fromPaise(securityDepositsHeldPaise),
      },
    };
  },
});
