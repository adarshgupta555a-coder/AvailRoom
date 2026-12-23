import { forbidden, notFound } from "../errors/appError.js";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import type { InvoiceCollectionStatus } from "../interfaces/invoice.js";
import type {
  ITenantPortalRepository,
  PortalDepositSummary,
  PortalInvoiceDetail,
  PortalInvoiceSummary,
  PortalPaymentRecord,
  PortalTenancySummary,
} from "../interfaces/tenantPortal.js";
import { fromPaise, sumPaise, toPaise } from "../utils/money.js";
import { toPortalVisibility } from "./tenancyRepository.js";

const requireAuthorizedActiveTenancy = async (
  prisma: PrismaClient,
  userId: string
): Promise<{ id: string }> => {
  const tenant = await prisma.tenant.findUnique({
    where: { user_id: userId },
    select: {
      id: true,
      portalEnabled: true,
      recordState: true,
    },
  });

  if (!tenant || !tenant.portalEnabled || tenant.recordState !== "ACTIVE") {
    throw forbidden("Tenant portal access is disabled");
  }

  const activeTenancy = await prisma.tenancy.findFirst({
    where: {
      tenantId: tenant.id,
      status: "ACTIVE",
    },
    orderBy: { startsOn: "desc" },
    select: { id: true },
  });

  if (!activeTenancy) {
    throw forbidden("No active tenancy authorized for tenant portal");
  }

  return activeTenancy;
};

const computeInvoiceTotals = (
  items: ReadonlyArray<{
    amount: { toFixed(d?: number): string };
    paymentAllocations: ReadonlyArray<{
      amount: { toFixed(d?: number): string };
      payment?: { status: string } | undefined;
    }>;
  }>,
  dueDate: Date,
  asOfDate: Date
): {
  totalAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  collectionStatus: InvoiceCollectionStatus;
  isOverdue: boolean;
} => {
  const totalPaise = sumPaise(
    items.map((item) => toPaise(item.amount.toFixed(2)))
  );
  const paidPaise = sumPaise(
    items.flatMap((item) =>
      item.paymentAllocations
        .filter((alloc) => alloc.payment?.status !== "REVERSED")
        .map((alloc) => toPaise(alloc.amount.toFixed(2)))
    )
  );
  const outstandingPaise = Math.max(0, totalPaise - paidPaise);

  let collectionStatus: InvoiceCollectionStatus = "UNPAID";
  if (outstandingPaise === 0) {
    collectionStatus = "PAID";
  } else if (paidPaise > 0) {
    collectionStatus = "PARTIAL";
  }

  return {
    totalAmount: fromPaise(totalPaise),
    paidAmount: fromPaise(paidPaise),
    outstandingAmount: fromPaise(outstandingPaise),
    collectionStatus,
    isOverdue: outstandingPaise > 0 && dueDate < asOfDate,
  };
};

const portalPaymentSelect = {
  id: true,
  tenancyId: true,
  amount: true,
  method: true,
  paidOn: true,
  reference: true,
  allocations: {
    select: {
      invoiceItemId: true,
      amount: true,
      invoiceItem: {
        select: {
          invoiceId: true,
          invoice: { select: { status: true } },
        },
      },
    },
  },
} as const;

const toPortalPaymentRecord = (
  row: Prisma.PaymentGetPayload<{ select: typeof portalPaymentSelect }>
): PortalPaymentRecord => ({
  id: row.id,
  tenancyId: row.tenancyId,
  amount: row.amount.toFixed(2),
  method: row.method,
  paidOn: row.paidOn,
  reference: row.reference,
  allocations: row.allocations
    .filter((alloc) => alloc.invoiceItem.invoice.status === "ISSUED")
    .map((alloc) => ({
      invoiceItemId: alloc.invoiceItemId,
      invoiceId: alloc.invoiceItem.invoiceId,
      amount: alloc.amount.toFixed(2),
    })),
});

/**
 * Read-only Data Access Layer for the Primary Tenant self-service portal.
 * Enforces active portal access, active tenancy ownership, ISSUED-only invoice visibility,
 * and strict column projections excluding Aadhaar and other members' PII.
 */
export const createTenantPortalRepository = (
  prisma: PrismaClient
): ITenantPortalRepository => ({
  async getAuthorizedActiveTenancy(
    userId: string,
    asOfDate: Date
  ): Promise<PortalTenancySummary> {
    const { id: activeTenancyId } = await requireAuthorizedActiveTenancy(
      prisma,
      userId
    );

    const tenancy = await prisma.tenancy.findUnique({
      where: { id: activeTenancyId },
      select: {
        id: true,
        status: true,
        startsOn: true,
        endsOn: true,
        dueDay: true,
        portalShowOutstanding: true,
        portalShowDeposit: true,
        portalShowDueDates: true,
        occupancies: {
          where: {
            startsOn: { lte: asOfDate },
            OR: [{ endsOn: null }, { endsOn: { gt: asOfDate } }],
          },
          orderBy: { startsOn: "desc" },
          take: 1,
          select: {
            room: {
              select: {
                id: true,
                number: true,
                floor: true,
                property: {
                  select: {
                    id: true,
                    name: true,
                    addressLine1: true,
                    city: true,
                  },
                },
              },
            },
          },
        },
        rentTerms: {
          where: {
            effectiveFrom: { lte: asOfDate },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: asOfDate } }],
          },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
          select: {
            monthlyRent: true,
            effectiveFrom: true,
          },
        },
        members: {
          orderBy: { joinedOn: "asc" },
          select: {
            id: true,
            name: true,
            relationship: true,
            joinedOn: true,
            leftOn: true,
          },
        },
        invoices: {
          where: { status: "ISSUED" },
          select: {
            items: {
              select: {
                amount: true,
                paymentAllocations: {
                  select: { amount: true },
                },
              },
            },
          },
        },
      },
    });

    if (!tenancy || tenancy.status !== "ACTIVE") {
      throw notFound("Active tenancy not found");
    }

    const activeOcc = tenancy.occupancies[0];
    const activeRent = tenancy.rentTerms[0];

    let totalBilledPaise = 0;
    let totalPaidPaise = 0;
    for (const inv of tenancy.invoices) {
      for (const item of inv.items) {
        totalBilledPaise += toPaise(item.amount.toFixed(2));
        for (const alloc of item.paymentAllocations) {
          if (
            (alloc as { payment?: { status: string } }).payment?.status !==
            "REVERSED"
          ) {
            totalPaidPaise += toPaise(alloc.amount.toFixed(2));
          }
        }
      }
    }

    return {
      id: tenancy.id,
      status: tenancy.status,
      startsOn: tenancy.startsOn,
      endsOn: tenancy.endsOn,
      currentRoom: activeOcc
        ? {
            roomId: activeOcc.room.id,
            roomNumber: activeOcc.room.number,
            floor: activeOcc.room.floor,
            propertyId: activeOcc.room.property.id,
            propertyName: activeOcc.room.property.name,
            propertyAddressLine1: activeOcc.room.property.addressLine1,
            propertyCity: activeOcc.room.property.city,
          }
        : null,
      currentMonthlyRent: activeRent ? activeRent.monthlyRent.toFixed(2) : null,
      currentRentEffectiveFrom: activeRent ? activeRent.effectiveFrom : null,
      outstandingTotal: fromPaise(
        Math.max(0, totalBilledPaise - totalPaidPaise)
      ),
      dueDay: tenancy.dueDay,
      visibility: toPortalVisibility(tenancy),
      members: tenancy.members,
    };
  },

  async listIssuedInvoices(filter) {
    const { id: activeTenancyId } = await requireAuthorizedActiveTenancy(
      prisma,
      filter.userId
    );

    const where = {
      tenancyId: activeTenancyId,
      status: "ISSUED" as const,
      ...(filter.billingYear !== undefined
        ? { billingYear: filter.billingYear }
        : {}),
      ...(filter.billingMonth !== undefined
        ? { billingMonth: filter.billingMonth }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        select: {
          id: true,
          tenancyId: true,
          billingYear: true,
          billingMonth: true,
          issueDate: true,
          dueDate: true,
          status: true,
          items: {
            select: {
              amount: true,
              paymentAllocations: { select: { amount: true } },
            },
          },
        },
        orderBy: [{ billingYear: "desc" }, { billingMonth: "desc" }],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.invoice.count({ where }),
    ]);

    const items: PortalInvoiceSummary[] = rows.map((row) => ({
      id: row.id,
      tenancyId: row.tenancyId,
      billingYear: row.billingYear,
      billingMonth: row.billingMonth,
      issueDate: row.issueDate,
      dueDate: row.dueDate,
      status: row.status,
      ...computeInvoiceTotals(row.items, row.dueDate, filter.asOfDate),
    }));

    return { items, total };
  },

  async findIssuedInvoiceDetail(
    userId: string,
    invoiceId: string,
    asOfDate: Date
  ): Promise<PortalInvoiceDetail | null> {
    const { id: activeTenancyId } = await requireAuthorizedActiveTenancy(
      prisma,
      userId
    );

    const row = await prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        tenancyId: activeTenancyId,
        status: "ISSUED",
      },
      select: {
        id: true,
        tenancyId: true,
        billingYear: true,
        billingMonth: true,
        issueDate: true,
        dueDate: true,
        status: true,
        items: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            type: true,
            description: true,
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

    if (!row) return null;

    return {
      id: row.id,
      tenancyId: row.tenancyId,
      billingYear: row.billingYear,
      billingMonth: row.billingMonth,
      issueDate: row.issueDate,
      dueDate: row.dueDate,
      status: row.status,
      ...computeInvoiceTotals(row.items, row.dueDate, asOfDate),
      items: row.items.map((item) => {
        const itemPaise = toPaise(item.amount.toFixed(2));
        const allocatedPaise = sumPaise(
          item.paymentAllocations
            .filter(
              (a) =>
                (a as { payment?: { status: string } }).payment?.status !==
                "REVERSED"
            )
            .map((a) => toPaise(a.amount.toFixed(2)))
        );
        return {
          id: item.id,
          type: item.type,
          description: item.description,
          amount: fromPaise(itemPaise),
          allocatedAmount: fromPaise(allocatedPaise),
          remainingAmount: fromPaise(Math.max(0, itemPaise - allocatedPaise)),
        };
      }),
    };
  },

  async listPayments(filter) {
    const { id: activeTenancyId } = await requireAuthorizedActiveTenancy(
      prisma,
      filter.userId
    );

    const paidOnFilter =
      filter.fromDate || filter.toDate
        ? {
            ...(filter.fromDate ? { gte: filter.fromDate } : {}),
            ...(filter.toDate ? { lte: filter.toDate } : {}),
          }
        : undefined;

    const where = {
      tenancyId: activeTenancyId,
      status: "POSTED" as const,
      ...(paidOnFilter ? { paidOn: paidOnFilter } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        select: portalPaymentSelect,
        orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.payment.count({ where }),
    ]);

    return { items: rows.map(toPortalPaymentRecord), total };
  },

  async findPostedPayment(userId, paymentId) {
    const { id: activeTenancyId } = await requireAuthorizedActiveTenancy(
      prisma,
      userId
    );
    const row = await prisma.payment.findFirst({
      where: { id: paymentId, tenancyId: activeTenancyId, status: "POSTED" },
      select: portalPaymentSelect,
    });
    return row ? toPortalPaymentRecord(row) : null;
  },

  async getDepositSummary(
    userId: string
  ): Promise<PortalDepositSummary | null> {
    const { id: activeTenancyId } = await requireAuthorizedActiveTenancy(
      prisma,
      userId
    );

    const dep = await prisma.securityDeposit.findFirst({
      where: { tenancyId: activeTenancyId },
      select: {
        id: true,
        tenancyId: true,
        status: true,
        transactions: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            type: true,
            amount: true,
            reason: true,
            createdAt: true,
          },
        },
        settlement: {
          select: {
            settledOn: true,
            totalReceived: true,
            totalDeducted: true,
            totalAdjusted: true,
            totalRefunded: true,
            remarks: true,
          },
        },
      },
    });

    if (!dep) return null;

    let receivedPaise = 0;
    let deductedPaise = 0;
    let adjustedPaise = 0;
    let refundedPaise = 0;

    for (const txn of dep.transactions) {
      const amt = toPaise(txn.amount.toFixed(2));
      if (txn.type === "RECEIVED") receivedPaise += amt;
      else if (txn.type === "DEDUCTION") deductedPaise += amt;
      else if (txn.type === "RENT_ADJUSTMENT") adjustedPaise += amt;
      else if (txn.type === "REFUND") refundedPaise += amt;
    }

    const heldPaise = Math.max(
      0,
      receivedPaise - deductedPaise - adjustedPaise - refundedPaise
    );

    return {
      id: dep.id,
      tenancyId: dep.tenancyId,
      status: dep.status,
      totalReceived: fromPaise(receivedPaise),
      totalDeducted: fromPaise(deductedPaise),
      totalAdjusted: fromPaise(adjustedPaise),
      totalRefunded: fromPaise(refundedPaise),
      heldBalance: fromPaise(heldPaise),
      transactions: dep.transactions.map((txn) => ({
        id: txn.id,
        type: txn.type,
        amount: txn.amount.toFixed(2),
        reason: txn.reason,
        createdAt: txn.createdAt,
      })),
      settlement: dep.settlement
        ? {
            settledOn: dep.settlement.settledOn,
            totalReceived: dep.settlement.totalReceived.toFixed(2),
            totalDeducted: dep.settlement.totalDeducted.toFixed(2),
            totalAdjusted: dep.settlement.totalAdjusted.toFixed(2),
            totalRefunded: dep.settlement.totalRefunded.toFixed(2),
            remarks: dep.settlement.remarks,
          }
        : null,
    };
  },
});
