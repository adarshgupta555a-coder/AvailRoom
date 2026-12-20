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

    const hasSqlAggregates =
      typeof prisma.room.count === "function" &&
      typeof prisma.occupancy?.count === "function" &&
      typeof prisma.invoice.aggregate === "function" &&
      typeof prisma.payment.aggregate === "function" &&
      typeof prisma.paymentAllocation?.aggregate === "function" &&
      typeof prisma.depositTransaction?.groupBy === "function";

    if (hasSqlAggregates) {
      const [
        activeProperties,
        archivedProperties,
        totalActiveRooms,
        occupiedRooms,
        activeTenancies,
        monthlyBilledAgg,
        totalIssuedAgg,
        totalAllocatedAgg,
        overdueCandidates,
        monthlyCollectedAgg,
        depositTxnGroups,
      ] = await Promise.all([
        prisma.property.count({
          where: { owner_id: input.ownerId, recordState: "ACTIVE" },
        }),
        prisma.property.count({
          where: { owner_id: input.ownerId, recordState: "ARCHIVED" },
        }),
        prisma.room.count({
          where: { owner_id: input.ownerId, recordState: "ACTIVE" },
        }),
        prisma.occupancy.count({
          where: {
            ownerId: input.ownerId,
            room: { recordState: "ACTIVE" },
            ...currentOccupancyFilter(input.asOfDate),
          },
        }),
        prisma.tenancy.count({
          where: { ownerId: input.ownerId, status: "ACTIVE" },
        }),
        prisma.invoice.aggregate({
          where: {
            tenancy: { ownerId: input.ownerId },
            status: "ISSUED",
            billingYear: input.billingYear,
            billingMonth: input.billingMonth,
          },
          _sum: { totalAmount: true },
        }),
        prisma.invoice.aggregate({
          where: {
            tenancy: { ownerId: input.ownerId },
            status: "ISSUED",
          },
          _sum: { totalAmount: true },
        }),
        prisma.paymentAllocation.aggregate({
          where: {
            payment: { status: "POSTED" },
            invoiceItem: {
              invoice: {
                tenancy: { ownerId: input.ownerId },
                status: "ISSUED",
              },
            },
          },
          _sum: { amount: true },
        }),
        prisma.invoice.findMany({
          where: {
            tenancy: { ownerId: input.ownerId },
            status: "ISSUED",
            dueDate: { lt: input.asOfDate },
          },
          select: {
            id: true,
            totalAmount: true,
            items: {
              select: {
                paymentAllocations: {
                  where: { payment: { status: "POSTED" } },
                  select: { amount: true },
                },
              },
            },
          },
        }),
        prisma.payment.aggregate({
          where: {
            tenancy: { ownerId: input.ownerId },
            status: "POSTED",
            paidOn: { gte: monthStart, lt: monthEnd },
          },
          _sum: { amount: true },
        }),
        prisma.depositTransaction.groupBy({
          by: ["type"],
          where: {
            deposit: {
              tenancy: { ownerId: input.ownerId },
              status: { not: "SETTLED" },
              settlement: null,
            },
          },
          _sum: { amount: true },
        }),
      ]);

      const vacantRooms = Math.max(0, totalActiveRooms - occupiedRooms);
      const monthlyBilledPaise = monthlyBilledAgg._sum.totalAmount
        ? toPaise(monthlyBilledAgg._sum.totalAmount.toFixed(2))
        : 0;
      const totalIssuedPaise = totalIssuedAgg._sum.totalAmount
        ? toPaise(totalIssuedAgg._sum.totalAmount.toFixed(2))
        : 0;
      const totalAllocatedPaise = totalAllocatedAgg._sum.amount
        ? toPaise(totalAllocatedAgg._sum.amount.toFixed(2))
        : 0;
      const totalOutstandingPaise = Math.max(
        0,
        totalIssuedPaise - totalAllocatedPaise
      );

      let overdueReceivablesPaise = 0;
      let overdueInvoiceCount = 0;
      for (const inv of overdueCandidates) {
        const invTotalPaise = toPaise(inv.totalAmount.toFixed(2));
        const invPaidPaise = sumPaise(
          inv.items.flatMap((item) =>
            item.paymentAllocations.map((alloc) =>
              toPaise(alloc.amount.toFixed(2))
            )
          )
        );
        const invOutstandingPaise = Math.max(0, invTotalPaise - invPaidPaise);
        if (invOutstandingPaise > 0) {
          overdueReceivablesPaise += invOutstandingPaise;
          overdueInvoiceCount += 1;
        }
      }

      const monthlyCollectedPaise = monthlyCollectedAgg._sum.amount
        ? toPaise(monthlyCollectedAgg._sum.amount.toFixed(2))
        : 0;

      let securityDepositsHeldPaise = 0;
      for (const grp of depositTxnGroups) {
        const sumAmt = grp._sum.amount
          ? toPaise(grp._sum.amount.toFixed(2))
          : 0;
        if (grp.type === "RECEIVED") {
          securityDepositsHeldPaise += sumAmt;
        } else {
          securityDepositsHeldPaise -= sumAmt;
        }
      }
      securityDepositsHeldPaise = Math.max(0, securityDepositsHeldPaise);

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
    }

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
