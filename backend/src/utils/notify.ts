import type { Logger } from "pino";
import type {
  DispatchNotificationInput,
  INotificationService,
} from "../interfaces/notification.js";

/**
 * Best-effort notification dispatcher so transient push/notification errors
 * never break committed financial or tenancy transactions.
 */
export const dispatchSafely = async (
  notificationService: INotificationService | undefined,
  logger: Logger | undefined,
  input: DispatchNotificationInput
): Promise<void> => {
  if (!notificationService) return;
  try {
    await notificationService.dispatchEvent(input);
  } catch (err) {
    logger?.error(
      {
        eventType: input.eventType,
        userId: input.userId,
        idempotencyBaseKey: input.idempotencyBaseKey,
        err: err instanceof Error ? err.message : "Unknown notification error",
      },
      "Failed to dispatch notification event"
    );
  }
};
