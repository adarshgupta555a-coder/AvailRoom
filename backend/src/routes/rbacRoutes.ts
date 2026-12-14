import { Router, type RequestHandler } from "express";
import type { RbacAdminController } from "../controllers/rbacAdminController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface RbacAdminRouterDeps {
  rbacAdminController: RbacAdminController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/admin` RBAC endpoints (SUPER_ADMIN + `rbac.manage`).
 */
export const createRbacAdminRouter = (deps: RbacAdminRouterDeps): Router => {
  const router = Router();

  router.use(
    deps.authenticate,
    requireRole("SUPER_ADMIN"),
    deps.requirePermission("rbac.manage")
  );

  router.get("/permissions", deps.rbacAdminController.listPermissions);
  router.get("/roles", deps.rbacAdminController.listRoles);
  router.post("/roles", deps.rbacAdminController.createCustomRole);
  router.get("/roles/:id", deps.rbacAdminController.getRole);
  router.patch("/roles/:id", deps.rbacAdminController.updateCustomRole);
  router.post("/roles/:id/disable", deps.rbacAdminController.disableCustomRole);
  router.put(
    "/roles/:id/permissions",
    deps.rbacAdminController.replaceRolePermissions
  );

  router.get("/users/:userId/roles", deps.rbacAdminController.getUserRoles);
  router.post(
    "/users/:userId/roles",
    deps.rbacAdminController.assignRoleToUser
  );
  router.put("/users/:userId/roles", deps.rbacAdminController.replaceUserRoles);
  router.delete(
    "/users/:userId/roles/:roleId",
    deps.rbacAdminController.revokeRoleFromUser
  );

  return router;
};
