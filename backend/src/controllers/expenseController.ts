import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IExpenseService } from "../interfaces/expense.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createExpenseSchema,
  expenseListQuerySchema,
  updateExpenseSchema,
  voidExpenseSchema,
} from "../validators/expenseValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface ExpenseControllerDeps {
  expenseService: IExpenseService;
}

export interface ExpenseController {
  listExpenses: RequestHandler;
  getExpense: RequestHandler;
  createExpense: RequestHandler;
  updateExpense: RequestHandler;
  voidExpense: RequestHandler;
}

/**
 * HTTP controller for owner expenses CRUD and soft-void lifecycle.
 */
export const createExpenseController = (
  deps: ExpenseControllerDeps
): ExpenseController => ({
  listExpenses: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = expenseListQuerySchema.parse(req.query);
    const result = await deps.expenseService.listExpenses(ownerId, query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getExpense: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const expense = await deps.expenseService.getExpense(ownerId, id);

    res.status(200).json({
      success: true,
      data: { expense },
    });
  }),

  createExpense: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = createExpenseSchema.parse(req.body);
    const expense = await deps.expenseService.createExpense(ownerId, body);

    res.status(201).json({
      success: true,
      data: { expense },
    });
  }),

  updateExpense: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateExpenseSchema.parse(req.body);
    const expense = await deps.expenseService.updateExpense(ownerId, id, body);

    res.status(200).json({
      success: true,
      data: { expense },
    });
  }),

  voidExpense: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = voidExpenseSchema.parse(req.body);
    const expense = await deps.expenseService.voidExpense(
      ownerId,
      req.user.id,
      id,
      body.reason
    );

    res.status(200).json({
      success: true,
      data: { expense },
    });
  }),
});
