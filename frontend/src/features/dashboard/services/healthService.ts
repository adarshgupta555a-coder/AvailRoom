import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { HealthStatusResponse } from "@/types/admin";

export const healthService = {
  async checkHealth(): Promise<HealthStatusResponse> {
    const response = await apiClient.get<HealthStatusResponse>(
      API_ENDPOINTS.HEALTH
    );
    return response.data;
  },
};
