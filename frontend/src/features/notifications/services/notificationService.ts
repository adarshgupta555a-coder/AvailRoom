import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  NotificationChannel,
  NotificationPreferenceRecord,
  NotificationRecord,
} from "@/types/admin";
import type { ApiSuccessResponse, PaginationMeta } from "@/types/api";

interface NotificationListResponse {
  success: true;
  data: NotificationRecord[];
  unreadCount: number;
  meta: PaginationMeta;
}

export const notificationService = {
  async listNotifications(
    params: {
      channel?: NotificationChannel;
      unreadOnly?: "true" | "false";
      page?: number;
      limit?: number;
    } = {}
  ): Promise<{
    items: NotificationRecord[];
    unreadCount: number;
    meta: PaginationMeta;
  }> {
    const response = await apiClient.get<NotificationListResponse>(
      API_ENDPOINTS.NOTIFICATIONS.LIST,
      { params }
    );
    return {
      items: response.data.data,
      unreadCount: response.data.unreadCount ?? 0,
      meta: response.data.meta ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 15,
        total: response.data.data.length,
        totalPages: 1,
      },
    };
  },

  async markAsRead(id: string): Promise<NotificationRecord> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ notification: NotificationRecord }>
    >(API_ENDPOINTS.NOTIFICATIONS.READ_ONE(id));
    return response.data.data.notification;
  },

  async markAllAsRead(): Promise<{ updatedCount: number }> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ updatedCount: number }>
    >(API_ENDPOINTS.NOTIFICATIONS.READ_ALL);
    return response.data.data;
  },

  async getPreferences(): Promise<NotificationPreferenceRecord> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ preferences: NotificationPreferenceRecord }>
    >(API_ENDPOINTS.NOTIFICATIONS.PREFERENCES);
    return response.data.data.preferences;
  },

  async updatePreferences(input: {
    inAppEnabled?: boolean;
    emailEnabled?: boolean;
    pushEnabled?: boolean;
    overdueReminderDays?: number;
  }): Promise<NotificationPreferenceRecord> {
    const response = await apiClient.put<
      ApiSuccessResponse<{ preferences: NotificationPreferenceRecord }>
    >(API_ENDPOINTS.NOTIFICATIONS.PREFERENCES, input);
    return response.data.data.preferences;
  },
};
