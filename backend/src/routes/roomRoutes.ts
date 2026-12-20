import { Router, type RequestHandler } from "express";
import type { RoomController } from "../controllers/roomController.js";
import type { UtilityController } from "../controllers/utilityController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface RoomRouterDeps {
  roomController: RoomController;
  utilityController: UtilityController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/rooms` endpoints.
 */
export const createRoomRouter = (deps: RoomRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("room.read"),
    deps.roomController.listAllRooms
  );

  router.get(
    "/:roomId/utility-configs",
    deps.requirePermission("utility.read"),
    deps.utilityController.listRoomConfigs
  );
  router.put(
    "/:roomId/utility-configs/:utilityType",
    deps.requirePermission("utility.configure"),
    deps.utilityController.upsertRoomConfig
  );
  router.get(
    "/:roomId/meter-readings",
    deps.requirePermission("utility.read"),
    deps.utilityController.listMeterReadings
  );
  router.post(
    "/:roomId/meter-readings",
    deps.requirePermission("utility.record"),
    deps.utilityController.recordMeterReading
  );

  router.get(
    "/:id",
    deps.requirePermission("room.read"),
    deps.roomController.getRoom
  );
  router.patch(
    "/:id",
    deps.requirePermission("room.update"),
    deps.roomController.updateRoom
  );
  router.post(
    "/:id/archive",
    deps.requirePermission("room.archive"),
    deps.roomController.archiveRoom
  );

  return router;
};
