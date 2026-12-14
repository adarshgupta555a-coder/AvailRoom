import { Router, type RequestHandler } from "express";
import type { ExpenseController } from "../controllers/expenseController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface ExpenseRouterDeps {
  expenseController: ExpenseController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/expenses` endpoints.
 */
export const createExpenseRouter = (deps: ExpenseRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("expense.read"),
    deps.expenseController.listExpenses
  );
  router.post(
    "/",
    deps.requirePermission("expense.create"),
    deps.expenseController.createExpense
  );
  router.get(
    "/:id",
    deps.requirePermission("expense.read"),
    deps.expenseController.getExpense
  );
  router.patch(
    "/:id",
    deps.requirePermission("expense.update"),
    deps.expenseController.updateExpense
  );
  router.post(
    "/:id/void",
    deps.requirePermission("expense.void"),
    deps.expenseController.voidExpense
  );

  return router;
};
