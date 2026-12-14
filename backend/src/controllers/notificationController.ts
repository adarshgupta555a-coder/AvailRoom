import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { INotificationService } from "../interfaces/notification.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  deviceTokenParamSchema,
  notificationListQuerySchema,
  registerDeviceTokenSchema,
  updateNotificationPreferenceSchema,
} from "../validators/notificationValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface NotificationControllerDeps {
  notificationService: INotificationService;
}

export interface NotificationController {
  listMyNotifications: RequestHandler;
  markAsRead: RequestHandler;
  markAllAsRead: RequestHandler;
  getPreferences: RequestHandler;
  updatePreferences: RequestHandler;
  registerDevice: RequestHandler;
  removeDevice: RequestHandler;
}

/**
 * HTTP controller for user-scoped In-App notifications, channel preferences, and FCM devices.
 */
export const createNotificationController = (
  deps: NotificationControllerDeps
): NotificationController => ({
  listMyNotifications: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = notificationListQuerySchema.parse(req.query);
    const result = await deps.notificationService.listMyNotifications(
      req.user.id,
      query
    );

    res.status(200).json({
      success: true,
      data: result.items,
      unreadCount: result.unreadCount,
      meta: result.meta,
    });
  }),

  markAsRead: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const notification = await deps.notificationService.markAsRead(
      req.user.id,
      id
    );

    res.status(200).json({
      success: true,
      data: { notification },
    });
  }),

  markAllAsRead: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const result = await deps.notificationService.markAllAsRead(req.user.id);

    res.status(200).json({
      success: true,
      data: result,
    });
  }),

  getPreferences: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const preferences = await deps.notificationService.getPreferences(
      req.user.id
    );

    res.status(200).json({
      success: true,
      data: { preferences },
    });
  }),

  updatePreferences: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const body = updateNotificationPreferenceSchema.parse(req.body);
    const preferences = await deps.notificationService.updatePreferences(
      req.user.id,
      body
    );

    res.status(200).json({
      success: true,
      data: { preferences },
    });
  }),

  registerDevice: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const body = registerDeviceTokenSchema.parse(req.body);
    const device = await deps.notificationService.registerDevice(
      req.user.id,
      body.token,
      body.platform
    );

    res.status(201).json({
      success: true,
      data: { device },
    });
  }),

  removeDevice: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { token } = deviceTokenParamSchema.parse(req.params);
    await deps.notificationService.removeDevice(req.user.id, token);

    res.status(200).json({
      success: true,
      data: { removed: true },
    });
  }),
});
