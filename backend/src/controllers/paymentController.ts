import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IPaymentService } from "../interfaces/payment.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  paymentListQuerySchema,
  recordPaymentSchema,
  reversePaymentSchema,
} from "../validators/paymentValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface PaymentControllerDeps {
  paymentService: IPaymentService;
}

export interface PaymentController {
  listPayments: RequestHandler;
  getPayment: RequestHandler;
  recordPayment: RequestHandler;
  reversePayment: RequestHandler;
}

/**
 * HTTP controller for explicit item-wise partial and full payments.
 */
export const createPaymentController = (
  deps: PaymentControllerDeps
): PaymentController => ({
  listPayments: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = paymentListQuerySchema.parse(req.query);
    const result = await deps.paymentService.listPayments(ownerId, query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getPayment: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const payment = await deps.paymentService.getPayment(ownerId, id);

    res.status(200).json({
      success: true,
      data: { payment },
    });
  }),

  recordPayment: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = recordPaymentSchema.parse(req.body);
    const payment = await deps.paymentService.recordPayment(ownerId, body);

    res.status(201).json({
      success: true,
      data: { payment },
    });
  }),

  reversePayment: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = reversePaymentSchema.parse(req.body);
    const payment = await deps.paymentService.reversePayment(
      ownerId,
      req.user.id,
      id,
      body.reason
    );

    res.status(200).json({
      success: true,
      data: { payment },
    });
  }),
});
