import { Router, type RequestHandler } from "express";
import type { TenantController } from "../controllers/tenantController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface TenantRouterDeps {
  tenantController: TenantController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/tenants` endpoints.
 */
export const createTenantRouter = (deps: TenantRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("tenancy.read"),
    deps.tenantController.listTenants
  );
  router.post(
    "/",
    deps.requirePermission("tenancy.create"),
    deps.tenantController.createTenant
  );
  router.get(
    "/:id",
    deps.requirePermission("tenancy.read"),
    deps.tenantController.getTenant
  );
  router.patch(
    "/:id",
    deps.requirePermission("tenancy.update"),
    deps.tenantController.updateTenant
  );
  router.put(
    "/:id/login",
    deps.requirePermission("tenancy.update"),
    deps.tenantController.updateTenantLogin
  );
  router.post(
    "/:id/archive",
    deps.requirePermission("tenancy.update"),
    deps.tenantController.archiveTenant
  );

  return router;
};
