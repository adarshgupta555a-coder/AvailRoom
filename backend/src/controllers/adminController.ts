import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IAdminService } from "../interfaces/admin.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  adminPaymentListQuerySchema,
  assignOwnerSubscriptionSchema,
  updateOwnerStatusSchema,
  verifySubscriptionPaymentSchema,
} from "../validators/adminValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface AdminControllerDeps {
  adminService: IAdminService;
}

export interface AdminController {
  listOwners: RequestHandler;
  getOwnerDetail: RequestHandler;
  updateOwnerStatus: RequestHandler;
  listSubscriptionPayments: RequestHandler;
  verifySubscriptionPayment: RequestHandler;
  assignOwnerSubscription: RequestHandler;
}

/**
 * HTTP controller for Platform Admin owner governance and manual subscription verification.
 */
export const createAdminController = (
  deps: AdminControllerDeps
): AdminController => ({
  listOwners: asyncHandler(async (req, res) => {
    const result = await deps.adminService.listOwners(
      req.query as Record<string, unknown>
    );
    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getOwnerDetail: asyncHandler(async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    const owner = await deps.adminService.getOwnerDetail(id);
    res.status(200).json({
      success: true,
      data: { owner },
    });
  }),

  updateOwnerStatus: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateOwnerStatusSchema.parse(req.body);
    const owner = await deps.adminService.updateOwnerStatus(
      req.user.id,
      id,
      body
    );
    res.status(200).json({
      success: true,
      data: { owner },
    });
  }),

  listSubscriptionPayments: asyncHandler(async (req, res) => {
    const query = adminPaymentListQuerySchema.parse(req.query);
    const result = await deps.adminService.listSubscriptionPayments(query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  verifySubscriptionPayment: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const body = verifySubscriptionPaymentSchema.parse(req.body);
    const result = await deps.adminService.verifySubscriptionPayment(
      req.user.id,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  }),

  assignOwnerSubscription: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const body = assignOwnerSubscriptionSchema.parse(req.body);
    const subscription = await deps.adminService.assignOwnerSubscription(
      req.user.id,
      id,
      body
    );

    res.status(201).json({
      success: true,
      data: { subscription },
    });
  }),
});
