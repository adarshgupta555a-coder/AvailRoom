import { notFound } from "../errors/appError.js";
import type { InvoiceStatus } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  CreateDraftInvoiceInput,
  IInvoiceRepository,
  IInvoiceService,
  InvoiceDetail,
  UpdateDraftInvoiceInput,
} from "../interfaces/invoice.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { parseUtcDate } from "../utils/intervals.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface InvoiceServiceDeps {
  invoiceRepo: IInvoiceRepository;
  auditService: IAuditService;
}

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
    const dueDate = parseUtcDate(input.dueDate);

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

    await deps.auditService.record({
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

    return created;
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
