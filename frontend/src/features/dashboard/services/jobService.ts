import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { JobExecutionRecord, JobExecutionStatus } from "@/types/admin";
import type { ApiSuccessResponse, PaginationMeta } from "@/types/api";

export const jobService = {
  async listExecutions(params: {
    jobName?: string;
    status?: JobExecutionStatus;
    page?: number;
    limit?: number;
  } = {}): Promise<{ items: JobExecutionRecord[]; meta: PaginationMeta }> {
    const response = await apiClient.get<
      ApiSuccessResponse<JobExecutionRecord[]>
    >(API_ENDPOINTS.JOBS.EXECUTIONS, { params });
    return {
      items: response.data.data,
      meta: response.data.meta ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        total: response.data.data.length,
        totalPages: 1,
      },
    };
  },

  async runMonthlyBilling(body: {
    billingYear?: number;
    billingMonth?: number;
    autoIssue?: boolean;
    dueDaysAfterIssue?: number;
  } = {}) {
    const response = await apiClient.post<ApiSuccessResponse<unknown>>(
      API_ENDPOINTS.JOBS.RUN_MONTHLY_BILLING,
      body
    );
    return response.data.data;
  },

  async runOverdueReminders(body: { asOfDate?: string } = {}) {
    const response = await apiClient.post<ApiSuccessResponse<unknown>>(
      API_ENDPOINTS.JOBS.RUN_OVERDUE_REMINDERS,
      body
    );
    return response.data.data;
  },

  async runSubscriptionAutomation(body: { notifyWithinDays?: number } = {}) {
    const response = await apiClient.post<ApiSuccessResponse<unknown>>(
      API_ENDPOINTS.JOBS.RUN_SUBSCRIPTION_AUTOMATION,
      body
    );
    return response.data.data;
  },
};
