import type { PrismaClient } from "../generated/prisma/client.js";
import type { InvoiceCollectionStatus } from "../interfaces/invoice.js";
import type {
  DuesReportData,
  DuesReportItem,
  FinancialReportData,
  IFinancialReportRepository,
} from "../interfaces/report.js";
import { fromPaise, sumPaise, toPaise } from "../utils/money.js";

const resolveOccupancyPropertyAtDate = (
  occupancies: ReadonlyArray<{
    startsOn: Date;
    endsOn: Date | null;
    room: {
      id: string;
      number: string;
      property: { id: string; name: string };
    };
  }>,
  targetDate: Date
) => {
  const match = occupancies.find(
    (o) =>
      o.startsOn <= targetDate && (o.endsOn === null || o.endsOn > targetDate)
  );
  if (match) return match.room;
  return occupancies[occupancies.length - 1]?.room ?? null;
};

/**
 * Read-only Data Access Layer for Owner Financial Reports and Dues Aging.
 * Uses canonical ISSUED invoices, POSTED payments/allocations, ACTIVE expenses,
 * and unsettled deposits without double-counting transfers, reversed payments, void items, or liabilities.
 */
export const createFinancialReportRepository = (
  prisma: PrismaClient
): IFinancialReportRepository => ({
  async getFinancialReport(input): Promise<FinancialReportData> {
    const [invoices, payments, expenses, deposits] = await Promise.all([
      prisma.invoice.findMany({
        where: {
          tenancy: { ownerId: input.ownerId },
          status: "ISSUED",
        },
        select: {
          id: true,
          tenancyId: true,
          billingYear: true,
          billingMonth: true,
          issueDate: true,
          dueDate: true,
          tenancy: {
            select: {
              occupancies: {
                orderBy: { startsOn: "asc" },
                select: {
                  startsOn: true,
                  endsOn: true,
                  room: {
                    select: {
                      id: true,
                      number: true,
                      property: { select: { id: true, name: true } },
                    },
                  },
                },
              },
            },
          },
          items: {
            select: {
              type: true,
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
          paidOn: { gte: input.fromDate, lt: input.toDateExclusive },
        },
        select: {
          id: true,
          amount: true,
          paidOn: true,
          status: true,
          tenancy: {
            select: {
              occupancies: {
                orderBy: { startsOn: "asc" },
                select: {
                  startsOn: true,
                  endsOn: true,
                  room: {
                    select: {
                      id: true,
                      number: true,
                      property: { select: { id: true, name: true } },
                    },
                  },
                },
              },
            },
          },
          allocations: {
            select: {
              amount: true,
              invoiceItem: {
                select: {
                  type: true,
                  invoice: { select: { status: true } },
                },
              },
            },
          },
        },
      }),
      prisma.expense.findMany({
        where: {
          ownerId: input.ownerId,
          status: "ACTIVE",
          incurredOn: { gte: input.fromDate, lt: input.toDateExclusive },
          ...(input.propertyId ? { propertyId: input.propertyId } : {}),
        },
        select: { category: true, amount: true },
      }),
      prisma.securityDeposit.findMany({
        where: { tenancy: { ownerId: input.ownerId } },
        select: {
          status: true,
          settlement: { select: { id: true } },
          tenancy: {
            select: {
              occupancies: {
                orderBy: { startsOn: "asc" },
                select: {
                  startsOn: true,
                  endsOn: true,
                  room: {
                    select: {
                      id: true,
                      number: true,
                      property: { select: { id: true, name: true } },
                    },
                  },
                },
              },
            },
          },
          transactions: {
            select: { type: true, amount: true, createdAt: true },
          },
        },
      }),
    ]);

    let billedRentPaise = 0;
    let billedElecPaise = 0;
    let billedWaterPaise = 0;
    let billedOtherPaise = 0;
    let issuedInvoiceCount = 0;
    let totalOutstandingPaise = 0;
    let overdueReceivablesPaise = 0;
    let overdueInvoiceCount = 0;

    for (const inv of invoices) {
      if (input.propertyId) {
        const invMonthDate = new Date(
          Date.UTC(inv.billingYear, inv.billingMonth - 1, 1)
        );
        const room = resolveOccupancyPropertyAtDate(
          inv.tenancy.occupancies,
          invMonthDate
        );
        if (!room || room.property.id !== input.propertyId) continue;
      }

      const inPeriod =
        input.billingYear !== null
          ? inv.billingYear === input.billingYear &&
            (input.billingMonth === null ||
              inv.billingMonth === input.billingMonth)
          : inv.issueDate >= input.fromDate &&
            inv.issueDate < input.toDateExclusive;

      let invTotalPaise = 0;
      let invPaidPaise = 0;

      for (const item of inv.items) {
        const itemPaise = toPaise(item.amount.toFixed(2));
        invTotalPaise += itemPaise;

        for (const alloc of item.paymentAllocations) {
          if (alloc.payment?.status !== "REVERSED") {
            invPaidPaise += toPaise(alloc.amount.toFixed(2));
          }
        }

        if (inPeriod) {
          if (item.type === "RENT") billedRentPaise += itemPaise;
          else if (item.type === "ELECTRICITY") billedElecPaise += itemPaise;
          else if (item.type === "WATER") billedWaterPaise += itemPaise;
          else billedOtherPaise += itemPaise;
        }
      }

      if (inPeriod) {
        issuedInvoiceCount += 1;
      }

      const outstandingPaise = Math.max(0, invTotalPaise - invPaidPaise);
      totalOutstandingPaise += outstandingPaise;
      if (outstandingPaise > 0 && inv.dueDate < input.asOfDate) {
        overdueReceivablesPaise += outstandingPaise;
        overdueInvoiceCount += 1;
      }
    }

    let collectedRentPaise = 0;
    let collectedElecPaise = 0;
    let collectedWaterPaise = 0;
    let collectedOtherPaise = 0;
    let totalCollectedPaise = 0;
    let postedPaymentCount = 0;
    let reversedPaymentCount = 0;
    let reversedAmountExcludedPaise = 0;

    for (const payment of payments) {
      if (input.propertyId) {
        const room = resolveOccupancyPropertyAtDate(
          payment.tenancy.occupancies,
          payment.paidOn
        );
        if (!room || room.property.id !== input.propertyId) continue;
      }

      const amtPaise = toPaise(payment.amount.toFixed(2));
      if (payment.status === "REVERSED") {
        reversedPaymentCount += 1;
        reversedAmountExcludedPaise += amtPaise;
        continue;
      }

      postedPaymentCount += 1;
      totalCollectedPaise += amtPaise;

      for (const alloc of payment.allocations) {
        if (alloc.invoiceItem.invoice.status !== "ISSUED") continue;
        const allocPaise = toPaise(alloc.amount.toFixed(2));
        if (alloc.invoiceItem.type === "RENT") collectedRentPaise += allocPaise;
        else if (alloc.invoiceItem.type === "ELECTRICITY")
          collectedElecPaise += allocPaise;
        else if (alloc.invoiceItem.type === "WATER")
          collectedWaterPaise += allocPaise;
        else collectedOtherPaise += allocPaise;
      }
    }

    const expByCategory = {
      MAINTENANCE: 0,
      REPAIRS: 0,
      UTILITIES: 0,
      SALARY: 0,
      OTHER: 0,
    };
    for (const exp of expenses) {
      expByCategory[exp.category] += toPaise(exp.amount.toFixed(2));
    }
    const totalExpensesPaise = sumPaise(Object.values(expByCategory));

    let depReceivedPeriod = 0;
    let depDeductedPeriod = 0;
    let depAdjustedPeriod = 0;
    let depRefundedPeriod = 0;
    let depHeldCurrent = 0;

    for (const deposit of deposits) {
      if (input.propertyId) {
        const room = resolveOccupancyPropertyAtDate(
          deposit.tenancy.occupancies,
          input.asOfDate
        );
        if (!room || room.property.id !== input.propertyId) continue;
      }

      let depositHeld = 0;
      for (const txn of deposit.transactions) {
        const amt = toPaise(txn.amount.toFixed(2));
        if (txn.type === "RECEIVED") depositHeld += amt;
        else depositHeld -= amt;

        if (
          txn.createdAt >= input.fromDate &&
          txn.createdAt < input.toDateExclusive
        ) {
          if (txn.type === "RECEIVED") depReceivedPeriod += amt;
          else if (txn.type === "DEDUCTION") depDeductedPeriod += amt;
          else if (txn.type === "RENT_ADJUSTMENT") depAdjustedPeriod += amt;
          else if (txn.type === "REFUND") depRefundedPeriod += amt;
        }
      }

      if (deposit.status !== "SETTLED" && deposit.settlement === null) {
        depHeldCurrent += Math.max(0, depositHeld);
      }
    }

    const totalBilledPaise =
      billedRentPaise + billedElecPaise + billedWaterPaise + billedOtherPaise;

    return {
      ownerId: input.ownerId,
      propertyId: input.propertyId ?? null,
      asOfDate: input.asOfDate,
      period: {
        fromDate: input.fromDate,
        toDateExclusive: input.toDateExclusive,
        billingYear: input.billingYear,
        billingMonth: input.billingMonth,
      },
      billedRevenue: {
        rent: fromPaise(billedRentPaise),
        electricity: fromPaise(billedElecPaise),
        water: fromPaise(billedWaterPaise),
        other: fromPaise(billedOtherPaise),
        total: fromPaise(totalBilledPaise),
        issuedInvoiceCount,
      },
      cashCollections: {
        rent: fromPaise(collectedRentPaise),
        electricity: fromPaise(collectedElecPaise),
        water: fromPaise(collectedWaterPaise),
        other: fromPaise(collectedOtherPaise),
        total: fromPaise(totalCollectedPaise),
        postedPaymentCount,
        reversedPaymentCount,
        reversedAmountExcluded: fromPaise(reversedAmountExcludedPaise),
      },
      receivables: {
        totalOutstanding: fromPaise(totalOutstandingPaise),
        overdueReceivables: fromPaise(overdueReceivablesPaise),
        overdueInvoiceCount,
      },
      expenses: {
        MAINTENANCE: fromPaise(expByCategory.MAINTENANCE),
        REPAIRS: fromPaise(expByCategory.REPAIRS),
        UTILITIES: fromPaise(expByCategory.UTILITIES),
        SALARY: fromPaise(expByCategory.SALARY),
        OTHER: fromPaise(expByCategory.OTHER),
        total: fromPaise(totalExpensesPaise),
        activeExpenseCount: expenses.length,
      },
      profitLoss: {
        accrualBasis: {
          operatingRevenue: fromPaise(totalBilledPaise),
          operatingExpenses: fromPaise(totalExpensesPaise),
          netOperatingProfit: fromPaise(totalBilledPaise - totalExpensesPaise),
        },
        cashBasis: {
          operatingRevenue: fromPaise(totalCollectedPaise),
          operatingExpenses: fromPaise(totalExpensesPaise),
          netOperatingProfit: fromPaise(
            totalCollectedPaise - totalExpensesPaise
          ),
        },
      },
      securityDepositsLiability: {
        receivedInPeriod: fromPaise(depReceivedPeriod),
        deductedInPeriod: fromPaise(depDeductedPeriod),
        adjustedInPeriod: fromPaise(depAdjustedPeriod),
        refundedInPeriod: fromPaise(depRefundedPeriod),
        currentHeldBalance: fromPaise(depHeldCurrent),
      },
    };
  },

  async getDuesReport(input): Promise<DuesReportData> {
    const invoices = await prisma.invoice.findMany({
      where: {
        tenancy: { ownerId: input.ownerId },
        status: "ISSUED",
      },
      select: {
        id: true,
        tenancyId: true,
        billingYear: true,
        billingMonth: true,
        issueDate: true,
        dueDate: true,
        tenancy: {
          select: {
            tenant: {
              select: {
                loginUser: { select: { name: true } },
              },
            },
            occupancies: {
              orderBy: { startsOn: "asc" },
              select: {
                startsOn: true,
                endsOn: true,
                room: {
                  select: {
                    id: true,
                    number: true,
                    property: { select: { id: true, name: true } },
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
      orderBy: [{ dueDate: "asc" }],
    });

    const items: DuesReportItem[] = [];
    let totalOutstandingPaise = 0;
    let totalOverduePaise = 0;

    for (const inv of invoices) {
      const room = resolveOccupancyPropertyAtDate(
        inv.tenancy.occupancies,
        input.asOfDate
      );
      if (
        input.propertyId &&
        (!room || room.property.id !== input.propertyId)
      ) {
        continue;
      }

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
      if (outstandingPaise === 0) continue;

      const isOverdue = inv.dueDate < input.asOfDate;
      if (input.overdueOnly && !isOverdue) continue;

      totalOutstandingPaise += outstandingPaise;
      if (isOverdue) totalOverduePaise += outstandingPaise;

      const collectionStatus: InvoiceCollectionStatus =
        paidPaise > 0 ? "PARTIAL" : "UNPAID";

      items.push({
        invoiceId: inv.id,
        tenancyId: inv.tenancyId,
        tenantName: inv.tenancy.tenant.loginUser.name,
        propertyName: room?.property.name ?? null,
        roomNumber: room?.number ?? null,
        billingYear: inv.billingYear,
        billingMonth: inv.billingMonth,
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        totalAmount: fromPaise(totalPaise),
        paidAmount: fromPaise(paidPaise),
        outstandingAmount: fromPaise(outstandingPaise),
        collectionStatus,
        isOverdue,
      });
    }

    return {
      ownerId: input.ownerId,
      asOfDate: input.asOfDate,
      totalOutstanding: fromPaise(totalOutstandingPaise),
      totalOverdue: fromPaise(totalOverduePaise),
      items,
    };
  },
});
