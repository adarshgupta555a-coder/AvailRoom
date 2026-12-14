import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { ISubscriptionService } from "../interfaces/subscription.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { submitSubscriptionPaymentSchema } from "../validators/subscriptionValidator.js";

export interface SubscriptionControllerDeps {
  subscriptionService: ISubscriptionService;
}

export interface SubscriptionController {
  listPlans: RequestHandler;
  getMySubscription: RequestHandler;
  listMyPayments: RequestHandler;
  submitPayment: RequestHandler;
}

/**
 * HTTP controller for SaaS plans, owner subscription status, and payment submissions.
 */
export const createSubscriptionController = (
  deps: SubscriptionControllerDeps
): SubscriptionController => ({
  listPlans: asyncHandler(async (_req, res) => {
    const plans = await deps.subscriptionService.listPlans();
    res.status(200).json({
      success: true,
      data: { plans },
    });
  }),

  getMySubscription: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const result = await deps.subscriptionService.getOwnerSubscription(ownerId);

    res.status(200).json({
      success: true,
      data: result,
    });
  }),

  listMyPayments: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const result = await deps.subscriptionService.listOwnerPayments(
      ownerId,
      req.query as Record<string, unknown>
    );

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  submitPayment: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = submitSubscriptionPaymentSchema.parse(req.body);
    const payment = await deps.subscriptionService.submitPayment(ownerId, body);

    res.status(201).json({
      success: true,
      data: { payment },
    });
  }),
});
