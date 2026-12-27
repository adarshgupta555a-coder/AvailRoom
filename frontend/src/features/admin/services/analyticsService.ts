import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AnalyticsGranularity,
  AnalyticsOverviewData,
  AnalyticsRealtimeData,
} from "@/types/analytics";
import type { ApiSuccessResponse } from "@/types/api";

export interface AnalyticsOverviewParams {
  days?: number;
  from?: string;
  to?: string;
  granularity: AnalyticsGranularity;
}

export const analyticsService = {
  async getOverview(
    params: AnalyticsOverviewParams
  ): Promise<AnalyticsOverviewData> {
    const res = await apiClient.get<ApiSuccessResponse<AnalyticsOverviewData>>(
      API_ENDPOINTS.ADMIN.ANALYTICS_OVERVIEW,
      { params }
    );
    return res.data.data;
  },

  async getRealtime(): Promise<AnalyticsRealtimeData> {
    const res = await apiClient.get<ApiSuccessResponse<AnalyticsRealtimeData>>(
      API_ENDPOINTS.ADMIN.ANALYTICS_REALTIME
    );
    return res.data.data;
  },
};
