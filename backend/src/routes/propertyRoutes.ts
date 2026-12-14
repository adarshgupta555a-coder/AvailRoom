import { Router, type RequestHandler } from "express";
import type { PropertyController } from "../controllers/propertyController.js";
import type { RoomController } from "../controllers/roomController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface PropertyRouterDeps {
  propertyController: PropertyController;
  roomController: RoomController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/properties` endpoints.
 */
export const createPropertyRouter = (deps: PropertyRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  // Property CRUD & archival
  router.get(
    "/",
    deps.requirePermission("property.read"),
    deps.propertyController.listProperties
  );
  router.post(
    "/",
    deps.requirePermission("property.create"),
    deps.propertyController.createProperty
  );
  router.get(
    "/:id",
    deps.requirePermission("property.read"),
    deps.propertyController.getProperty
  );
  router.patch(
    "/:id",
    deps.requirePermission("property.update"),
    deps.propertyController.updateProperty
  );
  router.post(
    "/:id/archive",
    deps.requirePermission("property.archive"),
    deps.propertyController.archiveProperty
  );

  // Property-level electricity rates
  router.get(
    "/:propertyId/electricity-rates",
    deps.requirePermission("utility.read"),
    deps.propertyController.listElectricityRates
  );
  router.post(
    "/:propertyId/electricity-rates",
    deps.requirePermission("utility.configure"),
    deps.propertyController.addElectricityRate
  );

  // Property-scoped rooms & bulk creation
  router.get(
    "/:propertyId/rooms",
    deps.requirePermission("room.read"),
    deps.roomController.listRooms
  );
  router.post(
    "/:propertyId/rooms",
    deps.requirePermission("room.create"),
    deps.roomController.createRoom
  );
  router.post(
    "/:propertyId/rooms/bulk",
    deps.requirePermission("room.create"),
    deps.roomController.createBulkRooms
  );

  return router;
};
