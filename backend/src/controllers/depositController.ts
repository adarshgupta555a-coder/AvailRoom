import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IDepositService } from "../interfaces/deposit.js";
import type { IRbacService } from "../interfaces/rbac.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  recordDepositTransactionSchema,
  settleDepositSchema,
  tenancyIdParamSchema,
} from "../validators/depositValidator.js";

export interface DepositControllerDeps {
  depositService: IDepositService;
  rbacService: IRbacService;
}

export interface DepositController {
  getDeposit: RequestHandler;
  recordTransaction: RequestHandler;
  settleDeposit: RequestHandler;
}

/**
 * HTTP controller for tenancy security deposits, ledger transactions, and settlement.
 */
export const createDepositController = (
  deps: DepositControllerDeps
): DepositController => ({
  getDeposit: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { tenancyId } = tenancyIdParamSchema.parse(req.params);
    const deposit = await deps.depositService.getDeposit(ownerId, tenancyId);

    res.status(200).json({
      success: true,
      data: { deposit },
    });
  }),

  recordTransaction: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { tenancyId } = tenancyIdParamSchema.parse(req.params);
    const body = recordDepositTransactionSchema.parse(req.body);
    const permissions = await deps.rbacService.getPermissions(
      req.user.id,
      req.user.role
    );
    const result = await deps.depositService.recordTransaction(
      ownerId,
      permissions,
      tenancyId,
      body
    );

    res.status(201).json({
      success: true,
      data: result,
    });
  }),

  settleDeposit: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { tenancyId } = tenancyIdParamSchema.parse(req.params);
    const body = settleDepositSchema.parse(req.body);
    const deposit = await deps.depositService.settleDeposit(
      ownerId,
      tenancyId,
      body
    );

    res.status(200).json({
      success: true,
      data: { deposit },
    });
  }),
});
