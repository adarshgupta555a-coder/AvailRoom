import { badRequest, conflict, notFound } from "../errors/appError.js";
import type {
  InvoiceItemType,
  InvoiceStatus,
  PrismaClient,
} from "../generated/prisma/client.js";
import type {
  IInvoiceRepository,
  InvoiceCollectionStatus,
  InvoiceDetail,
  InvoiceItemDetail,
  InvoiceSummary,
  UnpaidPart,
} from "../interfaces/invoice.js";
import { resolveInvoiceDueDate } from "../utils/dueDate.js";
import { intervalsOverlap } from "../utils/intervals.js";
import {
  computeProratedRentPaise,
  fromPaise,
  sumPaise,
  toPaise,
} from "../utils/money.js";
import { runOwnerSerializedTransaction } from "./quotaHelper.js";

const DAY_MS = 86_400_000;

interface InvoiceRowWithItems {
  id: string;
  tenancyId: string;
  billingMonth: number;
  billingYear: number;
  issueDate: Date;
  dueDate: Date;
  status: InvoiceStatus;
  totalAmount: { toFixed(d?: number): string };
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    id: string;
    invoiceId: string;
    type: InvoiceItemType;
    description: string | null;
    amount: { toFixed(d?: number): string };
    createdAt: Date;
    paymentAllocations: Array<{
      amount: { toFixed(d?: number): string };
      payment?: { status: string } | undefined;
    }>;
  }>;
}

const buildInvoiceDetail = (
  row: InvoiceRowWithItems,
  asOfDate: Date
): InvoiceDetail => {
  const items: InvoiceItemDetail[] = row.items.map((item) => {
    const itemPaise = toPaise(item.amount.toFixed(2));
    const allocatedPaise = sumPaise(
      item.paymentAllocations
        .filter((a) => a.payment?.status !== "REVERSED")
        .map((a) => toPaise(a.amount.toFixed(2)))
    );
    const remainingPaise = Math.max(0, itemPaise - allocatedPaise);

    return {
      id: item.id,
      invoiceId: item.invoiceId,
      type: item.type,
      description: item.description,
      amount: fromPaise(itemPaise),
      allocatedAmount: fromPaise(allocatedPaise),
      remainingAmount: fromPaise(remainingPaise),
      createdAt: item.createdAt,
    };
  });

  const totalPaise = toPaise(row.totalAmount.toFixed(2));
  const paidPaise = sumPaise(items.map((i) => toPaise(i.allocatedAmount)));
  const outstandingPaise = Math.max(0, totalPaise - paidPaise);

  const collectionStatus: InvoiceCollectionStatus =
    outstandingPaise === 0 ? "PAID" : paidPaise > 0 ? "PARTIAL" : "UNPAID";

  const isOverdue =
    row.status === "ISSUED" &&
    outstandingPaise > 0 &&
    asOfDate.getTime() > row.dueDate.getTime();

  return {
    id: row.id,
    tenancyId: row.tenancyId,
    billingMonth: row.billingMonth,
    billingYear: row.billingYear,
    issueDate: row.issueDate,
    dueDate: row.dueDate,
    status: row.status,
    totalAmount: fromPaise(totalPaise),
    paidAmount: fromPaise(paidPaise),
    outstandingAmount: fromPaise(outstandingPaise),
    collectionStatus,
    isOverdue,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    items,
  };
};

const toSummary = (detail: InvoiceDetail): InvoiceSummary => {
  const { items: _items, ...summary } = detail;
  return summary;
};

/**
 * Data Access Layer for Monthly Invoices and Invoice Items.
 */
export const createInvoiceRepository = (
  prisma: PrismaClient
): IInvoiceRepository => ({
  async listByOwner(filter) {
    const baseWhere = {
      tenancy: { ownerId: filter.ownerId },
      ...(filter.tenancyId ? { tenancyId: filter.tenancyId } : {}),
      ...(filter.billingYear !== undefined
        ? { billingYear: filter.billingYear }
        : {}),
      ...(filter.billingMonth !== undefined
        ? { billingMonth: filter.billingMonth }
        : {}),
      ...(filter.status ? { status: filter.status } : {}),
    };

    const orderBy = [
      { billingYear: "desc" as const },
      { billingMonth: "desc" as const },
      { createdAt: "desc" as const },
    ];

    const include = {
      items: {
        include: {
          paymentAllocations: {
            select: { amount: true, payment: { select: { status: true } } },
          },
        },
      },
    };

    const needsDerivedFilter = Boolean(
      filter.overdueOnly || filter.unpaidOnly || filter.collectionStatus
    );

    if (!needsDerivedFilter) {
      const canCount = typeof prisma.invoice.count === "function";
      const [rows, counted] = await Promise.all([
        prisma.invoice.findMany({
          where: baseWhere,
          include,
          orderBy,
          skip: filter.skip,
          take: filter.take,
        }),
        canCount
          ? prisma.invoice.count({ where: baseWhere })
          : Promise.resolve(-1),
      ]);

      const items = rows.map((row) =>
        toSummary(buildInvoiceDetail(row, filter.asOfDate))
      );
      return {
        items,
        total: counted >= 0 ? counted : items.length,
      };
    }

    // Narrow at SQL level to ISSUED invoices when filtering by overdue / unpaid / collectionStatus
    const derivedWhere = {
      ...baseWhere,
      status: filter.status ?? ("ISSUED" as const),
      ...(filter.overdueOnly ? { dueDate: { lt: filter.asOfDate } } : {}),
    };

    const candidateRows = await prisma.invoice.findMany({
      where: derivedWhere,
      include,
      orderBy,
    });

    const filteredSummaries = candidateRows
      .map((row) => toSummary(buildInvoiceDetail(row, filter.asOfDate)))
      .filter((inv) => {
        if (filter.overdueOnly && !inv.isOverdue) return false;
        if (filter.unpaidOnly && inv.collectionStatus === "PAID") return false;
        if (
          filter.collectionStatus &&
          inv.collectionStatus !== filter.collectionStatus
        ) {
          return false;
        }
        return true;
      });

    return {
      items: filteredSummaries.slice(filter.skip, filter.skip + filter.take),
      total: filteredSummaries.length,
    };
  },

  async findByIdForOwner(
    invoiceId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<InvoiceDetail | null> {
    const row = await prisma.invoice.findFirst({
      where: { id: invoiceId, tenancy: { ownerId } },
      include: {
        items: {
          include: {
            paymentAllocations: {
              select: { amount: true, payment: { select: { status: true } } },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return row ? buildInvoiceDetail(row, asOfDate) : null;
  },

  async listCandidatesForMonth(filter) {
    const { billingYear, billingMonth } = filter;
    const monthStart = new Date(Date.UTC(billingYear, billingMonth - 1, 1));
    const monthEnd = new Date(Date.UTC(billingYear, billingMonth, 1));
    const inMonth = {
      startsOn: { lt: monthEnd },
      OR: [{ endsOn: null }, { endsOn: { gt: monthStart } }],
    };

    const rows = await prisma.tenancy.findMany({
      where: {
        ownerId: filter.ownerId,
        status: "ACTIVE",
        ...(filter.dueDay !== undefined ? { dueDay: filter.dueDay } : {}),
        ...(filter.tenancyIds ? { id: { in: filter.tenancyIds } } : {}),
        ...inMonth,
      },
      select: {
        id: true,
        dueDay: true,
        tenant: {
          select: { loginUser: { select: { name: true, mobile_no: true } } },
        },
        rentTerms: {
          where: { effectiveFrom: { lt: monthEnd } },
          select: { monthlyRent: true },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
        },
        invoices: {
          where: { billingYear, billingMonth },
          select: { id: true },
        },
        utilityCharges: {
          where: { billingYear, billingMonth },
          select: { roomId: true, utilityType: true },
        },
        occupancies: {
          where: inMonth,
          select: {
            roomId: true,
            room: {
              select: {
                number: true,
                utilityConfigs: {
                  where: { billingMode: { not: "DISABLED" } },
                  select: { utilityType: true },
                },
              },
            },
          },
          orderBy: { startsOn: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return rows.map((row) => {
      const missing = row.occupancies.flatMap((occ) =>
        occ.room.utilityConfigs
          .map((config) => config.utilityType)
          .filter(
            (type) =>
              !row.utilityCharges.some(
                (c) => c.roomId === occ.roomId && c.utilityType === type
              )
          )
      );
      return {
        tenancyId: row.id,
        tenantName: row.tenant.loginUser.name,
        mobile_no: row.tenant.loginUser.mobile_no,
        roomNumbers: [...new Set(row.occupancies.map((o) => o.room.number))],
        dueDay: row.dueDay,
        monthlyRent: row.rentTerms[0]?.monthlyRent.toFixed(2) ?? null,
        alreadyInvoiced: row.invoices.length > 0,
        hasUtilities: missing.length > 0 || row.utilityCharges.length > 0,
        missingUtilities: [...new Set(missing)],
      };
    });
  },

  async listUnpaidWithTenant(ownerId, asOfDate) {
    const rows = await prisma.invoice.findMany({
      where: { tenancy: { ownerId }, status: { in: ["DRAFT", "ISSUED"] } },
      include: {
        items: {
          include: {
            paymentAllocations: {
              select: { amount: true, payment: { select: { status: true } } },
            },
          },
        },
        tenancy: {
          select: {
            tenant: {
              select: {
                loginUser: { select: { name: true, mobile_no: true } },
              },
            },
            occupancies: {
              select: { room: { select: { number: true } } },
              orderBy: { startsOn: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    return rows
      .map((row) => {
        const detail = buildInvoiceDetail(row, asOfDate);
        const unpaid: Record<UnpaidPart, number> = {
          RENT: 0,
          UTILITY: 0,
          OTHER: 0,
        };
        for (const item of detail.items) {
          const part =
            item.type === "RENT"
              ? "RENT"
              : item.type === "ELECTRICITY" || item.type === "WATER"
                ? "UTILITY"
                : "OTHER";
          unpaid[part] += toPaise(item.remainingAmount);
        }
        return {
          tenantName: row.tenancy.tenant.loginUser.name,
          mobile_no: row.tenancy.tenant.loginUser.mobile_no,
          roomNumbers: row.tenancy.occupancies.map((o) => o.room.number),
          rentOutstanding: fromPaise(unpaid.RENT),
          utilityOutstanding: fromPaise(unpaid.UTILITY),
          unpaidParts: (["RENT", "UTILITY", "OTHER"] as const).filter(
            (part) => unpaid[part] > 0
          ),
          invoice: toSummary(detail),
        };
      })
      .filter((row) => row.invoice.collectionStatus !== "PAID");
  },

  createDraftAtomically(ownerId, data, asOfDate): Promise<InvoiceDetail> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const monthStart = new Date(
        Date.UTC(data.billingYear, data.billingMonth - 1, 1)
      );
      const monthEnd = new Date(
        Date.UTC(data.billingYear, data.billingMonth, 1)
      );
      const totalDaysInMonth = Math.round(
        (monthEnd.getTime() - monthStart.getTime()) / DAY_MS
      );

      const tenancy = await tx.tenancy.findFirst({
        where: { id: data.tenancyId, ownerId },
        include: {
          rentTerms: { orderBy: { effectiveFrom: "asc" } },
        },
      });

      if (!tenancy) {
        throw notFound("Tenancy not found");
      }
      if (tenancy.status === "CANCELLED") {
        throw conflict("Cannot generate invoice for a cancelled tenancy");
      }

      if (
        !intervalsOverlap(
          { start: tenancy.startsOn, end: tenancy.endsOn },
          { start: monthStart, end: monthEnd }
        )
      ) {
        throw conflict(
          "Tenancy was not active during the specified billing month"
        );
      }

      const existing = await tx.invoice.findUnique({
        where: {
          tenancyId_billingYear_billingMonth: {
            tenancyId: tenancy.id,
            billingYear: data.billingYear,
            billingMonth: data.billingMonth,
          },
        },
        select: { id: true },
      });
      if (existing) {
        throw conflict(
          "An invoice already exists for this tenancy and billing month"
        );
      }

      // Compute active window inside [monthStart, monthEnd)
      const activeStartMs = Math.max(
        tenancy.startsOn.getTime(),
        monthStart.getTime()
      );
      const activeEndMs = Math.min(
        tenancy.endsOn ? tenancy.endsOn.getTime() : monthEnd.getTime(),
        monthEnd.getTime()
      );

      const draftItems: Array<{
        type: InvoiceItemType;
        description: string | null;
        amount: string;
      }> = [];

      // Clarification 2: Daily prorated rent across actual calendar days, including join, checkout, and rent revisions.
      for (const term of tenancy.rentTerms) {
        const termStartMs = term.effectiveFrom.getTime();
        const termEndMs = term.effectiveTo
          ? term.effectiveTo.getTime()
          : activeEndMs;

        const segStartMs = Math.max(activeStartMs, termStartMs);
        const segEndMs = Math.min(activeEndMs, termEndMs);
        if (segEndMs <= segStartMs) continue;

        const activeDays = Math.round((segEndMs - segStartMs) / DAY_MS);
        const monthlyRentStr = term.monthlyRent.toFixed(2);
        const proratedPaise = computeProratedRentPaise(
          monthlyRentStr,
          activeDays,
          totalDaysInMonth
        );

        const desc =
          activeDays === totalDaysInMonth
            ? `Monthly rent (${activeDays}/${totalDaysInMonth} days)`
            : `Prorated rent (${activeDays}/${totalDaysInMonth} days @ ${monthlyRentStr})`;

        draftItems.push({
          type: "RENT",
          description: desc,
          amount: fromPaise(proratedPaise),
        });
      }

      if (draftItems.length === 0) {
        throw badRequest(
          "No RentTerm covers the tenancy active days in this billing month"
        );
      }

      if (data.includeUtilityCharges) {
        const charges = await tx.utilityCharge.findMany({
          where: {
            tenancyId: tenancy.id,
            ownerId,
            billingYear: data.billingYear,
            billingMonth: data.billingMonth,
          },
          orderBy: { createdAt: "asc" },
        });

        for (const charge of charges) {
          const desc =
            charge.billingMode === "METERED" && charge.unitsConsumed
              ? `${charge.utilityType} (${charge.unitsConsumed.toFixed(3)} units @ ${charge.unitRate?.toFixed(4) ?? "0"})`
              : `${charge.utilityType} (${charge.billingMode})`;

          draftItems.push({
            type: charge.utilityType,
            description: desc,
            amount: charge.amount.toFixed(2),
          });
        }
      }

      for (const extra of data.extraItems) {
        draftItems.push({
          type: extra.type,
          description: extra.description ?? null,
          amount: fromPaise(toPaise(extra.amount)),
        });
      }

      const totalPaise = sumPaise(draftItems.map((i) => toPaise(i.amount)));

      const created = await tx.invoice.create({
        data: {
          tenancyId: tenancy.id,
          billingYear: data.billingYear,
          billingMonth: data.billingMonth,
          issueDate: data.issueDate,
          dueDate:
            data.dueDate ??
            resolveInvoiceDueDate({
              dueDay: tenancy.dueDay,
              billingYear: data.billingYear,
              billingMonth: data.billingMonth,
              issueDate: data.issueDate,
            }),
          status: "DRAFT",
          totalAmount: fromPaise(totalPaise),
          items: {
            create: draftItems,
          },
        },
        include: {
          items: {
            include: {
              paymentAllocations: {
                select: { amount: true, payment: { select: { status: true } } },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });

      return buildInvoiceDetail(created, asOfDate);
    });
  },

  updateDraftAtomically(invoiceId, ownerId, data, asOfDate) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.invoice.findFirst({
        where: { id: invoiceId, tenancy: { ownerId } },
        include: {
          items: {
            include: {
              paymentAllocations: {
                select: { amount: true, payment: { select: { status: true } } },
              },
            },
          },
        },
      });

      if (!existing) {
        throw notFound("Invoice not found");
      }
      if (existing.status !== "DRAFT") {
        throw conflict("Only DRAFT invoices can be modified");
      }

      const nextDueDate = data.dueDate ?? existing.dueDate;
      if (nextDueDate < existing.issueDate) {
        throw badRequest("dueDate must be on or after issueDate");
      }

      if (data.items) {
        await tx.invoiceItem.deleteMany({ where: { invoiceId: existing.id } });
        const normalized = data.items.map((item) => ({
          invoiceId: existing.id,
          type: item.type,
          description: item.description ?? null,
          amount: fromPaise(toPaise(item.amount)),
        }));
        await tx.invoiceItem.createMany({ data: normalized });

        const newTotalPaise = sumPaise(
          normalized.map((item) => toPaise(item.amount))
        );
        const updated = await tx.invoice.update({
          where: { id: existing.id },
          data: {
            dueDate: nextDueDate,
            totalAmount: fromPaise(newTotalPaise),
          },
          include: {
            items: {
              include: {
                paymentAllocations: {
                  select: {
                    amount: true,
                    payment: { select: { status: true } },
                  },
                },
              },
              orderBy: { createdAt: "asc" },
            },
          },
        });
        return buildInvoiceDetail(updated, asOfDate);
      }

      const updated = await tx.invoice.update({
        where: { id: existing.id },
        data: { dueDate: nextDueDate },
        include: {
          items: {
            include: {
              paymentAllocations: {
                select: { amount: true, payment: { select: { status: true } } },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });

      return buildInvoiceDetail(updated, asOfDate);
    });
  },

  issueForOwner(invoiceId, ownerId, asOfDate) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.invoice.findFirst({
        where: { id: invoiceId, tenancy: { ownerId } },
        include: {
          items: {
            include: {
              paymentAllocations: {
                select: { amount: true, payment: { select: { status: true } } },
              },
            },
          },
        },
      });

      if (!existing) {
        throw notFound("Invoice not found");
      }
      if (existing.status !== "DRAFT") {
        throw conflict("Only DRAFT invoices can be issued");
      }
      if (existing.items.length === 0) {
        throw badRequest("Cannot issue an invoice with zero line items");
      }

      const issued = await tx.invoice.update({
        where: { id: existing.id },
        data: { status: "ISSUED" },
        include: {
          items: {
            include: {
              paymentAllocations: {
                select: { amount: true, payment: { select: { status: true } } },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });

      return buildInvoiceDetail(issued, asOfDate);
    });
  },

  voidForOwner(invoiceId, ownerId, asOfDate) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.invoice.findFirst({
        where: { id: invoiceId, tenancy: { ownerId } },
        include: {
          items: {
            include: {
              paymentAllocations: {
                select: { amount: true, payment: { select: { status: true } } },
              },
            },
          },
        },
      });

      if (!existing) {
        throw notFound("Invoice not found");
      }
      if (existing.status === "VOID") {
        throw conflict("Invoice is already void");
      }

      const allocatedPaise = sumPaise(
        existing.items.flatMap((i) =>
          i.paymentAllocations
            .filter(
              (a) =>
                (a as { payment?: { status: string } }).payment?.status !==
                "REVERSED"
            )
            .map((a) => toPaise(a.amount.toFixed(2)))
        )
      );
      if (allocatedPaise > 0) {
        throw conflict(
          "Cannot void an invoice that already has payment allocations"
        );
      }

      const voided = await tx.invoice.update({
        where: { id: existing.id },
        data: { status: "VOID" },
        include: {
          items: {
            include: {
              paymentAllocations: {
                select: { amount: true, payment: { select: { status: true } } },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });

      return buildInvoiceDetail(voided, asOfDate);
    });
  },
});
