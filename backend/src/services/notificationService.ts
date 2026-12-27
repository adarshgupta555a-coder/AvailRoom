import type { Logger } from "pino";
import { notFound } from "../errors/appError.js";
import type { NotificationChannel } from "../generated/prisma/enums.js";
import { renderNotificationTemplate } from "../i18n/index.js";
import type {
  DispatchNotificationInput,
  EmailSender,
  INotificationRepository,
  INotificationService,
  NotificationRecord,
  PushSender,
} from "../interfaces/notification.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { redactSensitiveData } from "../utils/redact.js";

export interface NotificationServiceDeps {
  notificationRepo: INotificationRepository;
  emailSender: EmailSender;
  pushSender: PushSender;
  logger: Logger;
}

const DEFAULT_CHANNELS: readonly NotificationChannel[] = [
  "IN_APP",
  "EMAIL",
  "PUSH",
];

/**
 * Business service orchestrating idempotent In-App, Email (Nodemailer), and Push (FCM) notifications
 * while respecting recipient preferences, tenant portal privacy, and delivery auditability.
 */
export const createNotificationService = (
  deps: NotificationServiceDeps
): INotificationService => ({
  async dispatchEvent(
    input: DispatchNotificationInput
  ): Promise<NotificationRecord[]> {
    const recipient = await deps.notificationRepo.getRecipientContext(
      input.userId
    );
    if (!recipient) {
      deps.logger.warn(
        { userId: input.userId, eventType: input.eventType },
        "Skipped notification: recipient user not found"
      );
      return [];
    }

    // Tenant portal privacy check: never dispatch IN_APP/PUSH notifications if tenant portal is disabled
    const tenantPortalBlocked =
      recipient.role === "TENANT" && recipient.portalEnabled === false;

    const rendered =
      input.templateParams !== undefined ||
      (input.lang !== undefined && input.lang !== "en")
        ? renderNotificationTemplate(
            input.lang ?? "en",
            input.eventType,
            input.templateParams
          )
        : null;
    const title = rendered?.title ?? input.title;
    const body = rendered?.body ?? input.body;

    const sanitizedPayload = redactSensitiveData(input.payload ?? null);
    const channels = input.channels ?? DEFAULT_CHANNELS;
    const results: NotificationRecord[] = [];

    for (const channel of channels) {
      const idempotencyKey = `${input.idempotencyBaseKey}:${recipient.id}:${channel}`;

      if (tenantPortalBlocked && channel !== "EMAIL") {
        const res = await deps.notificationRepo.createPendingOrSkip({
          userId: recipient.id,
          ownerId: input.ownerId ?? null,
          eventType: input.eventType,
          channel,
          title,
          body,
          payload: sanitizedPayload,
          idempotencyKey,
          status: "SKIPPED",
        });
        results.push(res.record);
        continue;
      }

      const enabledByPref =
        (channel === "IN_APP" && recipient.preference.inAppEnabled) ||
        (channel === "EMAIL" && recipient.preference.emailEnabled) ||
        (channel === "PUSH" && recipient.preference.pushEnabled);

      if (!enabledByPref) {
        const res = await deps.notificationRepo.createPendingOrSkip({
          userId: recipient.id,
          ownerId: input.ownerId ?? null,
          eventType: input.eventType,
          channel,
          title,
          body,
          payload: sanitizedPayload,
          idempotencyKey,
          status: "SKIPPED",
        });
        results.push(res.record);
        continue;
      }

      if (channel === "IN_APP") {
        const res = await deps.notificationRepo.createPendingOrSkip({
          userId: recipient.id,
          ownerId: input.ownerId ?? null,
          eventType: input.eventType,
          channel,
          title,
          body,
          payload: sanitizedPayload,
          idempotencyKey,
          status: "DELIVERED",
        });
        results.push(res.record);
        continue;
      }

      const { created, record } =
        await deps.notificationRepo.createPendingOrSkip({
          userId: recipient.id,
          ownerId: input.ownerId ?? null,
          eventType: input.eventType,
          channel,
          title,
          body,
          payload: sanitizedPayload,
          idempotencyKey,
          status: "PENDING",
        });

      if (
        !created &&
        (record.status === "SENT" || record.status === "DELIVERED")
      ) {
        results.push(record);
        continue;
      }

      const nextAttempt = record.attempts + 1;

      if (channel === "EMAIL") {
        if (!recipient.email) {
          results.push(
            await deps.notificationRepo.markDeliveryResult(record.id, {
              status: "SKIPPED",
              attempts: nextAttempt,
              failureReason: "Recipient has no email address",
            })
          );
          continue;
        }

        try {
          await deps.emailSender.sendEmail({
            to: recipient.email,
            subject: title,
            text: body,
          });
          results.push(
            await deps.notificationRepo.markDeliveryResult(record.id, {
              status: "SENT",
              attempts: nextAttempt,
              sentAt: new Date(),
              failureReason: null,
            })
          );
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Unknown email delivery error";
          deps.logger.error(
            { notificationId: record.id, err: message },
            "Email notification delivery failed"
          );
          results.push(
            await deps.notificationRepo.markDeliveryResult(record.id, {
              status: "FAILED",
              attempts: nextAttempt,
              failureReason: message,
            })
          );
        }
      } else if (channel === "PUSH") {
        if (recipient.activeTokens.length === 0) {
          results.push(
            await deps.notificationRepo.markDeliveryResult(record.id, {
              status: "SKIPPED",
              attempts: nextAttempt,
              failureReason: "No active FCM device tokens registered",
            })
          );
          continue;
        }

        try {
          const pushResult = await deps.pushSender.sendPush({
            tokens: recipient.activeTokens,
            title,
            body,
            data: {
              eventType: input.eventType,
              notificationId: record.id,
            },
          });

          if (pushResult.invalidTokens.length > 0) {
            await deps.notificationRepo.deactivateTokensByValues(
              pushResult.invalidTokens
            );
          }

          if (pushResult.successCount > 0) {
            results.push(
              await deps.notificationRepo.markDeliveryResult(record.id, {
                status: "SENT",
                attempts: nextAttempt,
                sentAt: new Date(),
                failureReason:
                  pushResult.failureCount > 0
                    ? (pushResult.errorMessage ?? "Partial FCM failure")
                    : null,
              })
            );
          } else {
            results.push(
              await deps.notificationRepo.markDeliveryResult(record.id, {
                status: "FAILED",
                attempts: nextAttempt,
                failureReason:
                  pushResult.errorMessage ?? "Push delivery failed",
              })
            );
          }
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Unknown FCM delivery error";
          deps.logger.error(
            { notificationId: record.id, err: message },
            "FCM push notification delivery failed"
          );
          results.push(
            await deps.notificationRepo.markDeliveryResult(record.id, {
              status: "FAILED",
              attempts: nextAttempt,
              failureReason: message,
            })
          );
        }
      }
    }

    return results;
  },

  async listMyNotifications(userId, query) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const { items, unreadCount, total } =
      await deps.notificationRepo.listUserNotifications({
        userId,
        channel: query.channel,
        unreadOnly: query.unreadOnly === "true",
        skip: pagination.skip,
        take: pagination.limit,
      });

    return {
      items,
      unreadCount,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async markAsRead(userId: string, notificationId: string) {
    const updated = await deps.notificationRepo.markAsRead(
      userId,
      notificationId
    );
    if (!updated) {
      throw notFound("Notification not found");
    }
    return updated;
  },

  async markAllAsRead(userId: string) {
    const updatedCount = await deps.notificationRepo.markAllAsRead(userId);
    return { updatedCount };
  },

  async getPreferences(userId: string) {
    return deps.notificationRepo.getOrDefaultPreference(userId);
  },

  async updatePreferences(userId: string, input) {
    return deps.notificationRepo.upsertPreference(userId, input);
  },

  async registerDevice(userId, token, platform) {
    return deps.notificationRepo.upsertDeviceToken(userId, token, platform);
  },

  async removeDevice(userId, token) {
    const removed = await deps.notificationRepo.deactivateDeviceToken(
      userId,
      token
    );
    if (!removed) {
      throw notFound("Active device token not found");
    }
  },
});
