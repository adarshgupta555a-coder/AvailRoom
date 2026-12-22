import type { Logger } from "pino";
import { badRequest, notFound } from "../errors/appError.js";
import type { InvoiceStatus } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  CreateDraftInvoiceInput,
  IInvoiceRepository,
  IInvoiceService,
  InvoiceCollectionStatus,
  InvoiceDetail,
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
    const dueDate = parseUtcDate(input.dueDate);

    if (dueDate.getTime() < issueDate.getTime()) {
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
