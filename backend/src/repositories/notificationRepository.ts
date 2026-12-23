import { Prisma, type PrismaClient } from "../generated/prisma/client.js";
import type {
  DeviceTokenRecord,
  INotificationRepository,
  NotificationPreferenceRecord,
  NotificationRecord,
} from "../interfaces/notification.js";

export const DEFAULT_OVERDUE_REMINDER_DAYS = 3;

const toPrefRecord = (row: {
  userId: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  overdueReminderDays: number | null;
  updatedAt: Date;
}): NotificationPreferenceRecord => ({
  userId: row.userId,
  inAppEnabled: row.inAppEnabled,
  emailEnabled: row.emailEnabled,
  pushEnabled: row.pushEnabled,
  overdueReminderDays: row.overdueReminderDays ?? DEFAULT_OVERDUE_REMINDER_DAYS,
  updatedAt: row.updatedAt,
});

const toNotificationRecord = (row: {
  id: string;
  userId: string;
  ownerId: string | null;
  eventType: NotificationRecord["eventType"];
  channel: NotificationRecord["channel"];
  title: string;
  body: string;
  payload: unknown;
  idempotencyKey: string;
  status: NotificationRecord["status"];
  readAt: Date | null;
  sentAt: Date | null;
  failureReason: string | null;
  attempts: number;
  createdAt: Date;
}): NotificationRecord => ({
  id: row.id,
  userId: row.userId,
  ownerId: row.ownerId,
  eventType: row.eventType,
  channel: row.channel,
  title: row.title,
  body: row.body,
  payload: row.payload,
  idempotencyKey: row.idempotencyKey,
  status: row.status,
  readAt: row.readAt,
  sentAt: row.sentAt,
  failureReason: row.failureReason,
  attempts: row.attempts,
  createdAt: row.createdAt,
});

const toJsonValue = (
  value: unknown
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined => {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
};

/**
 * Data Access Layer for Notifications, NotificationPreferences, and FCM DeviceTokens.
 */
export const createNotificationRepository = (
  prisma: PrismaClient
): INotificationRepository => {
  /** Tenants who never chose a cadence inherit the one their owner set. */
  const withInheritedCadence = async (
    preference: NotificationPreferenceRecord,
    ownCadence: number | null | undefined
  ): Promise<NotificationPreferenceRecord> => {
    if (ownCadence != null) return preference;
    const tenant = await prisma.tenant.findUnique({
      where: { user_id: preference.userId },
      select: {
        owner: {
          select: {
            notificationPref: { select: { overdueReminderDays: true } },
          },
        },
      },
    });
    const inherited = tenant?.owner.notificationPref?.overdueReminderDays;
    return inherited != null
      ? { ...preference, overdueReminderDays: inherited }
      : preference;
  };

  return {
    async getOrDefaultPreference(
      userId: string
    ): Promise<NotificationPreferenceRecord> {
      const existing = await prisma.notificationPreference.findUnique({
        where: { userId },
      });
      if (existing) {
        return withInheritedCadence(
          toPrefRecord(existing),
          existing.overdueReminderDays
        );
      }

      return withInheritedCadence(
        {
          userId,
          inAppEnabled: true,
          emailEnabled: true,
          pushEnabled: true,
          overdueReminderDays: DEFAULT_OVERDUE_REMINDER_DAYS,
          updatedAt: new Date(0),
        },
        null
      );
    },

    async upsertPreference(userId, input) {
      const saved = await prisma.notificationPreference.upsert({
        where: { userId },
        update: {
          ...(input.inAppEnabled !== undefined
            ? { inAppEnabled: input.inAppEnabled }
            : {}),
          ...(input.emailEnabled !== undefined
            ? { emailEnabled: input.emailEnabled }
            : {}),
          ...(input.pushEnabled !== undefined
            ? { pushEnabled: input.pushEnabled }
            : {}),
          ...(input.overdueReminderDays !== undefined
            ? { overdueReminderDays: input.overdueReminderDays }
            : {}),
        },
        create: {
          userId,
          inAppEnabled: input.inAppEnabled ?? true,
          emailEnabled: input.emailEnabled ?? true,
          pushEnabled: input.pushEnabled ?? true,
          overdueReminderDays: input.overdueReminderDays ?? null,
        },
      });
      return withInheritedCadence(
        toPrefRecord(saved),
        saved.overdueReminderDays
      );
    },

    async upsertDeviceToken(
      userId: string,
      token: string,
      platform?: string | undefined
    ): Promise<DeviceTokenRecord> {
      const saved = await prisma.deviceToken.upsert({
        where: { token },
        update: {
          userId,
          platform: platform ?? null,
          isActive: true,
        },
        create: {
          userId,
          token,
          platform: platform ?? null,
          isActive: true,
        },
      });

      return {
        id: saved.id,
        userId: saved.userId,
        token: saved.token,
        platform: saved.platform,
        isActive: saved.isActive,
        createdAt: saved.createdAt,
      };
    },

    async deactivateDeviceToken(
      userId: string,
      token: string
    ): Promise<boolean> {
      const result = await prisma.deviceToken.updateMany({
        where: { userId, token, isActive: true },
        data: { isActive: false },
      });
      return result.count > 0;
    },

    async getRecipientContext(userId: string) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          primaryTenantProfile: {
            select: { portalEnabled: true, recordState: true },
          },
          notificationPref: true,
          deviceTokens: {
            where: { isActive: true },
            select: { token: true },
          },
        },
      });

      if (!user) return null;

      const preference = user.notificationPref
        ? toPrefRecord(user.notificationPref)
        : {
            userId: user.id,
            inAppEnabled: true,
            emailEnabled: true,
            pushEnabled: true,
            overdueReminderDays: DEFAULT_OVERDUE_REMINDER_DAYS,
            updatedAt: new Date(0),
          };

      const portalEnabled = user.primaryTenantProfile
        ? user.primaryTenantProfile.portalEnabled &&
          user.primaryTenantProfile.recordState === "ACTIVE"
        : null;

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        portalEnabled,
        preference,
        activeTokens: user.deviceTokens.map((d) => d.token),
      };
    },

    async listUserNotifications(filter) {
      const channelFilter = filter.channel ?? "IN_APP";
      const where = {
        userId: filter.userId,
        channel: channelFilter,
        ...(filter.unreadOnly ? { readAt: null } : {}),
      };

      const [rows, unreadCount, total] = await Promise.all([
        prisma.notification.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: filter.skip,
          take: filter.take,
        }),
        prisma.notification.count({
          where: {
            userId: filter.userId,
            channel: "IN_APP",
            readAt: null,
            status: { not: "SKIPPED" },
          },
        }),
        prisma.notification.count({ where }),
      ]);

      return {
        items: rows.map(toNotificationRecord),
        unreadCount,
        total,
      };
    },

    async markAsRead(
      userId: string,
      notificationId: string
    ): Promise<NotificationRecord | null> {
      const existing = await prisma.notification.findFirst({
        where: { id: notificationId, userId },
      });
      if (!existing) return null;
      if (existing.readAt) return toNotificationRecord(existing);

      const updated = await prisma.notification.update({
        where: { id: existing.id },
        data: { readAt: new Date() },
      });
      return toNotificationRecord(updated);
    },

    async markAllAsRead(userId: string): Promise<number> {
      const res = await prisma.notification.updateMany({
        where: { userId, channel: "IN_APP", readAt: null },
        data: { readAt: new Date() },
      });
      return res.count;
    },

    async findByIdempotencyKey(
      idempotencyKey: string
    ): Promise<NotificationRecord | null> {
      const existing = await prisma.notification.findUnique({
        where: { idempotencyKey },
      });
      return existing ? toNotificationRecord(existing) : null;
    },

    async createPendingOrSkip(data) {
      const payload = toJsonValue(data.payload);
      try {
        const created = await prisma.notification.create({
          data: {
            userId: data.userId,
            ownerId: data.ownerId,
            eventType: data.eventType,
            channel: data.channel,
            title: data.title,
            body: data.body,
            ...(payload !== undefined ? { payload } : {}),
            idempotencyKey: data.idempotencyKey,
            status: data.status ?? "PENDING",
            ...(data.status === "DELIVERED"
              ? { sentAt: new Date(), attempts: 1 }
              : {}),
          },
        });
        return { created: true, record: toNotificationRecord(created) };
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          const existing = await prisma.notification.findUnique({
            where: { idempotencyKey: data.idempotencyKey },
          });
          if (existing) {
            return { created: false, record: toNotificationRecord(existing) };
          }
        }
        throw error;
      }
    },

    async markDeliveryResult(id, data) {
      const updated = await prisma.notification.update({
        where: { id },
        data: {
          status: data.status,
          attempts: data.attempts,
          ...(data.sentAt !== undefined ? { sentAt: data.sentAt } : {}),
          ...(data.failureReason !== undefined
            ? { failureReason: data.failureReason }
            : {}),
        },
      });
      return toNotificationRecord(updated);
    },

    async deactivateTokensByValues(tokens: readonly string[]): Promise<void> {
      if (tokens.length === 0) return;
      await prisma.deviceToken.updateMany({
        where: { token: { in: [...tokens] } },
        data: { isActive: false },
      });
    },
  };
};
