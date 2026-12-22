import { Router, type RequestHandler } from "express";
import type { RoomCategoryController } from "../controllers/roomCategoryController.js";
import { requireRole } from "../middlewares/authMiddleware.js";

export interface RoomCategoryRouterDeps {
  roomCategoryController: RoomCategoryController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/room-categories` endpoints.
 */
export const createRoomCategoryRouter = (
  deps: RoomCategoryRouterDeps
): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("room.read"),
    deps.roomCategoryController.listCategories
  );
  router.post(
    "/",
    deps.requirePermission("room.create"),
    deps.roomCategoryController.createCategory
  );
  router.get(
    "/:id",
    deps.requirePermission("room.read"),
    deps.roomCategoryController.getCategory
  );
  router.patch(
    "/:id",
    deps.requirePermission("room.update"),
    deps.roomCategoryController.updateCategory
  );
  router.post(
    "/:id/archive",
    deps.requirePermission("room.archive"),
    deps.roomCategoryController.archiveCategory
  );

  return router;
};
