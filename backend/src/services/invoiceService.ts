import type { Logger } from "pino";
import { AppError, badRequest, notFound } from "../errors/appError.js";
import type { InvoiceStatus } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  CollectionItem,
  CollectionResult,
  CollectionSection,
  CreateDraftInvoiceInput,
  GenerateInvoicesInput,
  GenerateInvoicesResult,
  IInvoiceRepository,
  IInvoiceService,
  InvoiceCandidate,
  InvoiceCollectionStatus,
  InvoiceDetail,
  UnpaidPart,
  UpdateDraftInvoiceInput,
} from "../interfaces/invoice.js";
import type { INotificationService } from "../interfaces/notification.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { parseUtcDate } from "../utils/intervals.js";
import { dispatchSafely } from "../utils/notify.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface InvoiceServiceDeps {
  invoiceRepo: IInvoiceRepository;
  auditService: IAuditService;
  notificationService?: INotificationService | undefined;
  resolveTenantUserId?:
    | ((tenancyId: string, ownerId: string) => Promise<string | null>)
    | undefined;
  logger?: Logger | undefined;
}

const collectionSection = (
  dueDate: Date | null,
  asOfDate: Date,
  unpaidParts: readonly UnpaidPart[]
): CollectionSection => {
  if (!dueDate || dueDate > asOfDate) return "UPCOMING";
  if (dueDate.getTime() === asOfDate.getTime()) return "TODAY";
  return unpaidParts.includes("RENT") && unpaidParts.includes("UTILITY")
    ? "OVERDUE_BOTH"
    : "OVERDUE_PARTIAL";
};

const matchesSearch = (item: CollectionItem, search: string): boolean => {
  const text = search.toLowerCase();
  const digits = search.replace(/[\s+-]/g, "");
  return (
    item.tenantName.toLowerCase().includes(text) ||
    item.roomNumbers.some((room) => room.toLowerCase().includes(text)) ||
    (/^\d+$/.test(digits) && item.mobile_no.replace(/\D/g, "").includes(digits))
  );
};

const recordDraftCreated = (
  deps: InvoiceServiceDeps,
  ownerId: string,
  created: InvoiceDetail
) =>
  deps.auditService.record({
    actorId: ownerId,
    action: "CREATE",
    entityType: "INVOICE",
    entityId: created.id,
    newValues: {
      tenancyId: created.tenancyId,
      billingYear: created.billingYear,
      billingMonth: created.billingMonth,
      status: created.status,
      totalAmount: created.totalAmount,
      itemCount: created.items.length,
    },
  });

/**
 * Business service for monthly draft generation, edits, issuing, voiding, and derived collection status.
 */
export const createInvoiceService = (
  deps: InvoiceServiceDeps
): IInvoiceService => ({
  async listInvoices(
    ownerId: string,
    query: {
      tenancyId?: string | undefined;
      billingYear?: number | undefined;
      billingMonth?: number | undefined;
      status?: InvoiceStatus | undefined;
      overdueOnly?: "true" | "false" | undefined;
      unpaidOnly?: "true" | "false" | undefined;
      collectionStatus?: InvoiceCollectionStatus | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const asOfDate = getBusinessDateUtc();
    const { items, total } = await deps.invoiceRepo.listByOwner({
      ownerId,
      tenancyId: query.tenancyId,
      billingYear: query.billingYear,
      billingMonth: query.billingMonth,
      status: query.status,
      overdueOnly: query.overdueOnly === "true",
      unpaidOnly: query.unpaidOnly === "true",
      collectionStatus: query.collectionStatus,
      skip: pagination.skip,
      take: pagination.limit,
      asOfDate,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async getInvoice(ownerId: string, invoiceId: string): Promise<InvoiceDetail> {
    const asOfDate = getBusinessDateUtc();
    const invoice = await deps.invoiceRepo.findByIdForOwner(
      invoiceId,
      ownerId,
      asOfDate
    );
    if (!invoice) {
      throw notFound("Invoice not found");
    }
    return invoice;
  },

  async createDraftInvoice(
    ownerId: string,
    input: CreateDraftInvoiceInput
  ): Promise<InvoiceDetail> {
    const asOfDate = getBusinessDateUtc();
    const issueDate = input.issueDate
      ? parseUtcDate(input.issueDate)
      : asOfDate;
    const dueDate = input.dueDate ? parseUtcDate(input.dueDate) : undefined;

    if (dueDate && dueDate.getTime() < issueDate.getTime()) {
      throw badRequest("dueDate must be on or after issueDate");
    }

    const created = await deps.invoiceRepo.createDraftAtomically(
      ownerId,
      {
        tenancyId: input.tenancyId,
        billingYear: input.billingYear,
        billingMonth: input.billingMonth,
        issueDate,
        dueDate,
        includeUtilityCharges: input.includeUtilityCharges,
        extraItems: input.extraItems,
      },
      asOfDate
    );

    await recordDraftCreated(deps, ownerId, created);

    return created;
  },

  async listCollection(ownerId, query): Promise<CollectionResult> {
    const pagination = parsePagination(query as Record<string, unknown>);
    const asOfDate = getBusinessDateUtc();
    const monthAt = (offset: number) => {
      const first = new Date(
        Date.UTC(asOfDate.getUTCFullYear(), asOfDate.getUTCMonth() + offset, 1)
      );
      return {
        billingYear: first.getUTCFullYear(),
        billingMonth: first.getUTCMonth() + 1,
      };
    };
    const thisMonth = monthAt(0);
    const nextMonth = monthAt(1);

    const [unpaid, current, next] = await Promise.all([
      deps.invoiceRepo.listUnpaidWithTenant(ownerId, asOfDate),
      deps.invoiceRepo.listCandidatesForMonth({ ownerId, ...thisMonth }),
      deps.invoiceRepo.listCandidatesForMonth({ ownerId, ...nextMonth }),
    ]);

    const notInvoiced = (
      candidate: InvoiceCandidate,
      month: { billingYear: number; billingMonth: number }
    ): CollectionItem => {
      const dueDate = candidate.dueDay
        ? new Date(
            Date.UTC(
              month.billingYear,
              month.billingMonth - 1,
              candidate.dueDay
            )
          )
        : null;
      const unpaidParts: UnpaidPart[] = candidate.hasUtilities
        ? ["RENT", "UTILITY"]
        : ["RENT"];
      return {
        section: collectionSection(dueDate, asOfDate, unpaidParts),
        tenancyId: candidate.tenancyId,
        tenantName: candidate.tenantName,
        mobile_no: candidate.mobile_no,
        roomNumbers: candidate.roomNumbers,
        ...month,
        dueDate,
        invoiceId: null,
        invoiceStatus: null,
        unpaidParts,
        outstandingAmount: null,
        rentOutstanding: null,
        utilityOutstanding: null,
        monthlyRent: candidate.monthlyRent,
        missingUtilities: candidate.missingUtilities,
      };
    };

    // Next month is offered (for early payers) only once this month is invoiced.
    const openThisMonth = current.filter((c) => !c.alreadyInvoiced);
    const openIds = new Set(openThisMonth.map((c) => c.tenancyId));

    const all: CollectionItem[] = [
      ...unpaid.map(({ invoice, ...tenant }) => ({
        section: collectionSection(
          invoice.dueDate,
          asOfDate,
          tenant.unpaidParts
        ),
        tenancyId: invoice.tenancyId,
        ...tenant,
        billingYear: invoice.billingYear,
        billingMonth: invoice.billingMonth,
        dueDate: invoice.dueDate,
        invoiceId: invoice.id,
        invoiceStatus: invoice.status,
        outstandingAmount: invoice.outstandingAmount,
        monthlyRent: null,
        missingUtilities: [],
      })),
      ...openThisMonth.map((c) => notInvoiced(c, thisMonth)),
      ...next
        .filter((c) => !c.alreadyInvoiced && !openIds.has(c.tenancyId))
        .map((c) => notInvoiced(c, nextMonth)),
    ];

    const { search, section } = query;
    const found = search ? all.filter((i) => matchesSearch(i, search)) : all;
    const counts = {
      OVERDUE_BOTH: 0,
      TODAY: 0,
      OVERDUE_PARTIAL: 0,
      UPCOMING: 0,
    };
    for (const item of found) counts[item.section] += 1;

    const dueTime = (item: CollectionItem) =>
      item.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const items = found
      .filter((i) => !section || i.section === section)
      .sort(
        (a, b) =>
          dueTime(a) - dueTime(b) || a.tenantName.localeCompare(b.tenantName)
      );

    return {
      items: items.slice(pagination.skip, pagination.skip + pagination.limit),
      counts,
      meta: buildPaginationMeta(items.length, pagination),
    };
  },

  async generateInvoices(
    ownerId: string,
    input: GenerateInvoicesInput
  ): Promise<GenerateInvoicesResult> {
    const asOfDate = getBusinessDateUtc();
    const billingYear = input.billingYear ?? asOfDate.getUTCFullYear();
    const billingMonth = input.billingMonth ?? asOfDate.getUTCMonth() + 1;
    const candidates = await deps.invoiceRepo.listCandidatesForMonth({
      ownerId,
      billingYear,
      billingMonth,
      dueDay: input.dueDay,
      tenancyIds: input.tenancyIds,
    });

    const result: GenerateInvoicesResult = {
      billingYear,
      billingMonth,
      created: [],
      pendingUtilities: [],
      failed: [],
      alreadyInvoicedCount: 0,
    };

    for (const candidate of candidates) {
      const {
        alreadyInvoiced,
        missingUtilities,
        hasUtilities: _hasUtilities,
        ...info
      } = candidate;
      if (alreadyInvoiced) {
        result.alreadyInvoicedCount += 1;
        continue;
      }
      // A charge added later is not pulled into an existing invoice.
      if (missingUtilities.length > 0 && !input.includePendingUtilities) {
        result.pendingUtilities.push({ ...info, missingUtilities });
        continue;
      }

      let invoice: InvoiceDetail;
      try {
        invoice = await deps.invoiceRepo.createDraftAtomically(
          ownerId,
          {
            tenancyId: info.tenancyId,
            billingYear,
            billingMonth,
            issueDate: asOfDate,
            includeUtilityCharges: true,
            extraItems: [],
          },
          asOfDate
        );
      } catch (err) {
        if (!(err instanceof AppError)) throw err;
        result.failed.push({ ...info, reason: err.message });
        continue;
      }
      await recordDraftCreated(deps, ownerId, invoice);
      result.created.push({ ...info, invoice });
    }

    return result;
  },

  async updateDraftInvoice(
    ownerId: string,
    invoiceId: string,
    input: UpdateDraftInvoiceInput
  ): Promise<InvoiceDetail> {
    const asOfDate = getBusinessDateUtc();
    const updated = await deps.invoiceRepo.updateDraftAtomically(
      invoiceId,
      ownerId,
      {
        dueDate: input.dueDate ? parseUtcDate(input.dueDate) : undefined,
        items: input.items,
      },
      asOfDate
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "INVOICE",
      entityId: updated.id,
      newValues: {
        dueDate: updated.dueDate.toISOString(),
        totalAmount: updated.totalAmount,
        itemCount: updated.items.length,
      },
    });

    return updated;
  },

  async issueInvoice(
    ownerId: string,
    invoiceId: string
  ): Promise<InvoiceDetail> {
    const asOfDate = getBusinessDateUtc();
    const issued = await deps.invoiceRepo.issueForOwner(
      invoiceId,
      ownerId,
      asOfDate
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "APPROVE",
      entityType: "INVOICE",
      entityId: issued.id,
      oldValues: { status: "DRAFT" },
      newValues: { status: issued.status, totalAmount: issued.totalAmount },
    });

    if (deps.notificationService && deps.resolveTenantUserId) {
      const tenantUserId = await deps
        .resolveTenantUserId(issued.tenancyId, ownerId)
        .catch(() => null);
      if (tenantUserId) {
        const period = `${issued.billingYear}-${String(issued.billingMonth).padStart(2, "0")}`;
        const dueDate = issued.dueDate.toISOString().slice(0, 10);
        await dispatchSafely(deps.notificationService, deps.logger, {
          userId: tenantUserId,
          ownerId,
          eventType: "INVOICE_ISSUED",
          title: `Rent Invoice Issued (${period})`,
          body: `Invoice for INR ${issued.totalAmount} is due on ${dueDate}.`,
          payload: {
            invoiceId: issued.id,
            tenancyId: issued.tenancyId,
            billingYear: issued.billingYear,
            billingMonth: issued.billingMonth,
            totalAmount: issued.totalAmount,
            dueDate,
          },
          idempotencyBaseKey: `invoice-issued:${issued.id}`,
          channels: ["IN_APP", "PUSH"],
        });
      }
    }

    return issued;
  },

  async voidInvoice(
    ownerId: string,
    invoiceId: string
  ): Promise<InvoiceDetail> {
    const asOfDate = getBusinessDateUtc();
    const voided = await deps.invoiceRepo.voidForOwner(
      invoiceId,
      ownerId,
      asOfDate
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "REVERSE",
      entityType: "INVOICE",
      entityId: voided.id,
      newValues: { status: voided.status },
    });

    return voided;
  },
});
