import { z } from "zod";

export const notificationListQuerySchema = z.object({
  channel: z.enum(["IN_APP", "EMAIL", "PUSH"]).optional(),
  unreadOnly: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const updateNotificationPreferenceSchema = z
  .object({
    inAppEnabled: z.boolean().optional(),
    emailEnabled: z.boolean().optional(),
    pushEnabled: z.boolean().optional(),
    overdueReminderDays: z.number().int().positive().max(60).optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: "Provide at least one preference field to update",
  });

export const registerDeviceTokenSchema = z.object({
  token: z.string().trim().min(10, "Device token is too short").max(512),
  platform: z.enum(["ANDROID", "IOS", "WEB", "OTHER"]).optional(),
});

export const deviceTokenParamSchema = z.object({
  token: z.string().trim().min(10).max(512),
});
