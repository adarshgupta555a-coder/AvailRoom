import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { AuditAction, AuditLogRecord } from "@/types/admin";
import type { ApiSuccessResponse, PaginationMeta } from "@/types/api";

export interface AuditLogQuery {
  actorId?: string;
  entityType?: string;
  entityId?: string;
  action?: AuditAction;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export const auditService = {
  async listLogs(
    params: AuditLogQuery = {}
  ): Promise<{ items: AuditLogRecord[]; meta: PaginationMeta }> {
    const response = await apiClient.get<ApiSuccessResponse<AuditLogRecord[]>>(
      API_ENDPOINTS.AUDIT.LOGS,
      { params }
    );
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
};
