import { forbidden, notFound } from "../errors/appError.js";
import type { IBillingDocumentRepository } from "../interfaces/billingDocument.js";
import type { IRbacService } from "../interfaces/rbac.js";
import type {
  ITenantPortalRepository,
  ITenantPortalService,
  PortalDepositSummary,
  PortalInvoiceDetail,
  PortalTenancySummary,
} from "../interfaces/tenantPortal.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { parseUtcDate } from "../utils/intervals.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { renderInvoicePdf, renderPaymentReceiptPdf } from "./pdfRenderers.js";

export interface TenantPortalServiceDeps {
  tenantPortalRepo: ITenantPortalRepository;
  billingDocumentRepo: IBillingDocumentRepository;
  rbacService: IRbacService;
}

const assertPortalCapability = async (
  rbacService: IRbacService,
  userId: string
): Promise<void> => {
  const allowed = await rbacService.hasPermission(
    userId,
    "TENANT",
    "tenant_portal.read_own_bills"
  );
  if (!allowed) {
    throw forbidden(
      "Missing required permission: tenant_portal.read_own_bills"
    );
  }
};

/**
 * Business service for the read-only Primary Tenant portal (`/api/v1/tenant/me/...`).
 * Enforces RBAC capability and active tenancy authorization inside the service layer.
 */
export const createTenantPortalService = (
  deps: TenantPortalServiceDeps
): ITenantPortalService => ({
  async getActiveTenancy(userId: string): Promise<PortalTenancySummary> {
    await assertPortalCapability(deps.rbacService, userId);
    const asOfDate = getBusinessDateUtc();
    return deps.tenantPortalRepo.getAuthorizedActiveTenancy(userId, asOfDate);
  },

  async listInvoices(
    userId: string,
    query: {
      billingYear?: number | undefined;
      billingMonth?: number | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    await assertPortalCapability(deps.rbacService, userId);
    const pagination = parsePagination(query as Record<string, unknown>);
    const asOfDate = getBusinessDateUtc();

    const { items, total } = await deps.tenantPortalRepo.listIssuedInvoices({
      userId,
      billingYear: query.billingYear,
      billingMonth: query.billingMonth,
      skip: pagination.skip,
      take: pagination.limit,
      asOfDate,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async getInvoiceDetail(
    userId: string,
    invoiceId: string
  ): Promise<PortalInvoiceDetail> {
    await assertPortalCapability(deps.rbacService, userId);
    const asOfDate = getBusinessDateUtc();
    const invoice = await deps.tenantPortalRepo.findIssuedInvoiceDetail(
      userId,
      invoiceId,
      asOfDate
    );
    if (!invoice) {
      throw notFound("Invoice not found");
    }
    return invoice;
  },

  async listPayments(
    userId: string,
    query: {
      fromDate?: string | undefined;
      toDate?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    await assertPortalCapability(deps.rbacService, userId);
    const pagination = parsePagination(query as Record<string, unknown>);

    const { items, total } = await deps.tenantPortalRepo.listPayments({
      userId,
      fromDate: query.fromDate ? parseUtcDate(query.fromDate) : undefined,
      toDate: query.toDate ? parseUtcDate(query.toDate) : undefined,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async getInvoicePdf(userId: string, invoiceId: string): Promise<Buffer> {
    const invoice = await this.getInvoiceDetail(userId, invoiceId);
    return renderInvoicePdf(
      invoice,
      await deps.billingDocumentRepo.getInvoiceContext(invoice)
    );
  },

  async getPaymentReceiptPdf(
    userId: string,
    paymentId: string
  ): Promise<Buffer> {
    await assertPortalCapability(deps.rbacService, userId);
    const payment = await deps.tenantPortalRepo.findPostedPayment(
      userId,
      paymentId
    );
    if (!payment) {
      throw notFound("Payment not found");
    }
    return renderPaymentReceiptPdf(
      { ...payment, status: "POSTED" },
      await deps.billingDocumentRepo.getReceiptContext(payment)
    );
  },

  async getDeposit(userId: string): Promise<PortalDepositSummary> {
    await assertPortalCapability(deps.rbacService, userId);
    const deposit = await deps.tenantPortalRepo.getDepositSummary(userId);
    if (!deposit) {
      throw notFound("Security deposit not found");
    }
    return deposit;
  },
});
