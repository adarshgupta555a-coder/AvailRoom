import type {
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationEventType,
} from "../generated/prisma/enums.js";
import type { SupportedLang } from "../i18n/index.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface NotificationPreferenceRecord {
  userId: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  overdueReminderDays: number;
  updatedAt: Date;
}

export interface DeviceTokenRecord {
  id: string;
  userId: string;
  token: string;
  platform: string | null;
  isActive: boolean;
  createdAt: Date;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  ownerId: string | null;
  eventType: NotificationEventType;
  channel: NotificationChannel;
  title: string;
  body: string;
  payload: unknown;
  idempotencyKey: string;
  status: NotificationDeliveryStatus;
  readAt: Date | null;
  sentAt: Date | null;
  failureReason: string | null;
  attempts: number;
  createdAt: Date;
}

export interface DispatchNotificationInput {
  userId: string;
  ownerId?: string | null | undefined;
  eventType: NotificationEventType;
  title: string;
  body: string;
  lang?: SupportedLang | undefined;
  templateParams?: Record<string, string | number> | undefined;
  payload?: Record<string, unknown> | undefined;
  idempotencyBaseKey: string;
  channels?: readonly NotificationChannel[] | undefined;
}

export interface EmailSender {
  sendEmail(input: {
    to: string;
    subject: string;
    text: string;
  }): Promise<{ messageId?: string | undefined }>;
}

export interface PushSender {
  sendPush(input: {
    tokens: readonly string[];
    title: string;
    body: string;
    data?: Record<string, string> | undefined;
  }): Promise<{
    successCount: number;
    failureCount: number;
    invalidTokens: string[];
    errorMessage?: string | undefined;
  }>;
}

export interface INotificationRepository {
  getOrDefaultPreference(userId: string): Promise<NotificationPreferenceRecord>;
  upsertPreference(
    userId: string,
    input: {
      inAppEnabled?: boolean | undefined;
      emailEnabled?: boolean | undefined;
      pushEnabled?: boolean | undefined;
      overdueReminderDays?: number | undefined;
    }
  ): Promise<NotificationPreferenceRecord>;
  upsertDeviceToken(
    userId: string,
    token: string,
    platform?: string | undefined
  ): Promise<DeviceTokenRecord>;
  deactivateDeviceToken(userId: string, token: string): Promise<boolean>;
  getRecipientContext(userId: string): Promise<{
    id: string;
    email: string | null;
    name: string;
    role: string;
    portalEnabled: boolean | null;
    preference: NotificationPreferenceRecord;
    activeTokens: string[];
  } | null>;
  listUserNotifications(filter: {
    userId: string;
    channel?: NotificationChannel | undefined;
    unreadOnly?: boolean | undefined;
    skip: number;
    take: number;
  }): Promise<{
    items: NotificationRecord[];
    unreadCount: number;
    total: number;
  }>;
  markAsRead(
    userId: string,
    notificationId: string
  ): Promise<NotificationRecord | null>;
  markAllAsRead(userId: string): Promise<number>;
  findByIdempotencyKey(
    idempotencyKey: string
  ): Promise<NotificationRecord | null>;
  createPendingOrSkip(data: {
    userId: string;
    ownerId: string | null;
    eventType: NotificationEventType;
    channel: NotificationChannel;
    title: string;
    body: string;
    payload: unknown;
    idempotencyKey: string;
    status?: NotificationDeliveryStatus | undefined;
  }): Promise<{ created: boolean; record: NotificationRecord }>;
  markDeliveryResult(
    id: string,
    data: {
      status: NotificationDeliveryStatus;
      attempts: number;
      sentAt?: Date | null | undefined;
      failureReason?: string | null | undefined;
    }
  ): Promise<NotificationRecord>;
  deactivateTokensByValues(tokens: readonly string[]): Promise<void>;
}

export interface INotificationService {
  dispatchEvent(
    input: DispatchNotificationInput
  ): Promise<NotificationRecord[]>;
  listMyNotifications(
    userId: string,
    query: {
      channel?: NotificationChannel | undefined;
      unreadOnly?: "true" | "false" | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{
    items: NotificationRecord[];
    unreadCount: number;
    meta: PaginationMeta;
  }>;
  markAsRead(
    userId: string,
    notificationId: string
  ): Promise<NotificationRecord>;
  markAllAsRead(userId: string): Promise<{ updatedCount: number }>;
  getPreferences(userId: string): Promise<NotificationPreferenceRecord>;
  updatePreferences(
    userId: string,
    input: {
      inAppEnabled?: boolean | undefined;
      emailEnabled?: boolean | undefined;
      pushEnabled?: boolean | undefined;
      overdueReminderDays?: number | undefined;
    }
  ): Promise<NotificationPreferenceRecord>;
  registerDevice(
    userId: string,
    token: string,
    platform?: string | undefined
  ): Promise<DeviceTokenRecord>;
  removeDevice(userId: string, token: string): Promise<void>;
}
