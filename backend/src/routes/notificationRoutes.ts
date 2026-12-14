import { Router, type RequestHandler } from "express";
import type { NotificationController } from "../controllers/notificationController.js";

export interface NotificationRouterDeps {
  notificationController: NotificationController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/notifications` endpoints (all authenticated roles, user-scoped).
 */
export const createNotificationRouter = (
  deps: NotificationRouterDeps
): Router => {
  const router = Router();

  router.use(deps.authenticate);

  router.get(
    "/",
    deps.requirePermission("notification.read"),
    deps.notificationController.listMyNotifications
  );
  router.post(
    "/read-all",
    deps.requirePermission("notification.read"),
    deps.notificationController.markAllAsRead
  );
  router.get(
    "/preferences",
    deps.requirePermission("notification.read"),
    deps.notificationController.getPreferences
  );
  router.put(
    "/preferences",
    deps.requirePermission("notification.manage"),
    deps.notificationController.updatePreferences
  );
  router.post(
    "/devices",
    deps.requirePermission("notification.manage"),
    deps.notificationController.registerDevice
  );
  router.delete(
    "/devices/:token",
    deps.requirePermission("notification.manage"),
    deps.notificationController.removeDevice
  );
  router.post(
    "/:id/read",
    deps.requirePermission("notification.read"),
    deps.notificationController.markAsRead
  );

  return router;
};
