import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IInvoiceService } from "../interfaces/invoice.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createDraftInvoiceSchema,
  invoiceListQuerySchema,
  updateDraftInvoiceSchema,
} from "../validators/invoiceValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface InvoiceControllerDeps {
  invoiceService: IInvoiceService;
}

export interface InvoiceController {
  listInvoices: RequestHandler;
  getInvoice: RequestHandler;
  createDraftInvoice: RequestHandler;
  updateDraftInvoice: RequestHandler;
  issueInvoice: RequestHandler;
  voidInvoice: RequestHandler;
}

/**
 * HTTP controller for monthly invoice generation, draft edits, issuing, and voiding.
 */
export const createInvoiceController = (
  deps: InvoiceControllerDeps
): InvoiceController => ({
  listInvoices: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = invoiceListQuerySchema.parse(req.query);
    const result = await deps.invoiceService.listInvoices(ownerId, query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getInvoice: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const invoice = await deps.invoiceService.getInvoice(ownerId, id);

    res.status(200).json({
      success: true,
      data: { invoice },
    });
  }),

  createDraftInvoice: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = createDraftInvoiceSchema.parse(req.body);
    const invoice = await deps.invoiceService.createDraftInvoice(ownerId, body);

    res.status(201).json({
      success: true,
      data: { invoice },
    });
  }),

  updateDraftInvoice: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateDraftInvoiceSchema.parse(req.body);
    const invoice = await deps.invoiceService.updateDraftInvoice(
      ownerId,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: { invoice },
    });
  }),

  issueInvoice: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const invoice = await deps.invoiceService.issueInvoice(ownerId, id);

    res.status(200).json({
      success: true,
      data: { invoice },
    });
  }),

  voidInvoice: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const invoice = await deps.invoiceService.voidInvoice(ownerId, id);

    res.status(200).json({
      success: true,
      data: { invoice },
    });
  }),
});
