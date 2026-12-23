import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { ITenantPortalService } from "../interfaces/tenantPortal.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";
import {
  portalInvoiceQuerySchema,
  portalPaymentQuerySchema,
} from "../validators/tenantPortalValidator.js";

export interface TenantPortalControllerDeps {
  tenantPortalService: ITenantPortalService;
}

export interface TenantPortalController {
  getActiveTenancy: RequestHandler;
  listInvoices: RequestHandler;
  getInvoiceDetail: RequestHandler;
  listPayments: RequestHandler;
  downloadInvoicePdf: RequestHandler;
  downloadPaymentReceiptPdf: RequestHandler;
  getDeposit: RequestHandler;
}

/**
 * HTTP controller for Primary Tenant self-service portal endpoints (`/api/v1/tenant/me/...`).
 */
export const createTenantPortalController = (
  deps: TenantPortalControllerDeps
): TenantPortalController => ({
  getActiveTenancy: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const tenancy = await deps.tenantPortalService.getActiveTenancy(
      req.user.id
    );

    res.status(200).json({
      success: true,
      data: { tenancy },
    });
  }),

  listInvoices: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = portalInvoiceQuerySchema.parse(req.query);
    const result = await deps.tenantPortalService.listInvoices(
      req.user.id,
      query
    );

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getInvoiceDetail: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const invoice = await deps.tenantPortalService.getInvoiceDetail(
      req.user.id,
      id
    );

    res.status(200).json({
      success: true,
      data: { invoice },
    });
  }),

  listPayments: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = portalPaymentQuerySchema.parse(req.query);
    const result = await deps.tenantPortalService.listPayments(
      req.user.id,
      query
    );

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  downloadInvoicePdf: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const buffer = await deps.tenantPortalService.getInvoicePdf(
      req.user.id,
      id
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="invoice-${id}.pdf"`
    );
    res.status(200).send(buffer);
  }),

  downloadPaymentReceiptPdf: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const buffer = await deps.tenantPortalService.getPaymentReceiptPdf(
      req.user.id,
      id
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="receipt-${id}.pdf"`
    );
    res.status(200).send(buffer);
  }),

  getDeposit: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const deposit = await deps.tenantPortalService.getDeposit(req.user.id);

    res.status(200).json({
      success: true,
      data: { deposit },
    });
  }),
});
