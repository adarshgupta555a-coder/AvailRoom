import { Router, type RequestHandler } from "express";
import type { TenancyController } from "../controllers/tenancyController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface TenancyRouterDeps {
  tenancyController: TenancyController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/tenancies` endpoints.
 */
export const createTenancyRouter = (deps: TenancyRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  // Tenancies
  router.get(
    "/",
    deps.requirePermission("tenancy.read"),
    deps.tenancyController.listTenancies
  );
  router.post(
    "/",
    deps.requirePermission("tenancy.create"),
    deps.tenancyController.createTenancy
  );
  router.get(
    "/:id",
    deps.requirePermission("tenancy.read"),
    deps.tenancyController.getTenancy
  );

  router.patch(
    "/:id/portal-visibility",
    deps.requirePermission("tenancy.update"),
    deps.tenancyController.updatePortalVisibility
  );

  // Members
  router.get(
    "/:id/members",
    deps.requirePermission("member.read"),
    deps.tenancyController.listMembers
  );
  router.post(
    "/:id/members",
    deps.requirePermission("member.create"),
    deps.tenancyController.addMember
  );
  router.patch(
    "/:id/members/:memberId",
    deps.requirePermission("member.update"),
    deps.tenancyController.updateMember
  );
  router.post(
    "/:id/members/:memberId/leave",
    deps.requirePermission("member.leave"),
    deps.tenancyController.markMemberLeft
  );

  // Rent revisions
  router.get(
    "/:id/rent-terms",
    deps.requirePermission("tenancy.read"),
    deps.tenancyController.listRentTerms
  );
  router.post(
    "/:id/rent-terms",
    deps.requirePermission("tenancy.update"),
    deps.tenancyController.createRentTerm
  );

  // Room transfer & Checkout
  router.post(
    "/:id/transfer",
    deps.requirePermission("tenancy.transfer"),
    deps.tenancyController.transferRoom
  );
  router.post(
    "/:id/checkout",
    deps.requirePermission("tenancy.checkout"),
    deps.tenancyController.checkoutTenancy
  );

  return router;
};
