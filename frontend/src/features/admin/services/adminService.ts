import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AccessRoleSummary,
  AccountRole,
  AdminOwnerDetail,
  AdminOwnerSummary,
  AssignSubscriptionPayload,
  AuditAction,
  AuditLogRecord,
  PermissionCatalogItem,
  PlanRecord,
  SubscriptionPaymentRecord,
  SubscriptionPaymentStatus,
  SubscriptionRecord,
  UserRolesSummary,
} from "@/types/admin";
import type { ApiSuccessResponse, PaginationMeta } from "@/types/api";

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export type PaginatedOwnersResult = PaginatedResult<AdminOwnerSummary>;

export const adminService = {
  async listOwners(page = 1, limit = 20): Promise<PaginatedOwnersResult> {
    const response = await apiClient.get<
      ApiSuccessResponse<AdminOwnerSummary[]>
    >(API_ENDPOINTS.ADMIN.OWNERS, {
      params: { page, limit },
    });
    return {
      items: response.data.data,
      meta: response.data.meta ?? {
        page,
        limit,
        total: response.data.data.length,
        totalPages: 1,
      },
    };
  },

  async getOwnerDetail(ownerId: string): Promise<AdminOwnerDetail> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ owner: AdminOwnerDetail }>
    >(API_ENDPOINTS.ADMIN.OWNER_DETAIL(ownerId));
    return response.data.data.owner;
  },

  async listPlans(): Promise<PlanRecord[]> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ plans: PlanRecord[] }>
    >(API_ENDPOINTS.SUBSCRIPTIONS.PLANS);
    return response.data.data.plans;
  },

  async assignOwnerSubscription(
    ownerId: string,
    payload: AssignSubscriptionPayload
  ): Promise<SubscriptionRecord> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ subscription: SubscriptionRecord }>
    >(API_ENDPOINTS.ADMIN.ASSIGN_SUBSCRIPTION(ownerId), payload);
    return response.data.data.subscription;
  },

  async listSubscriptionPayments(params: {
    status?: SubscriptionPaymentStatus;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<SubscriptionPaymentRecord>> {
    const response = await apiClient.get<
      ApiSuccessResponse<SubscriptionPaymentRecord[]>
    >(API_ENDPOINTS.ADMIN.SUBSCRIPTION_PAYMENTS, { params });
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

  async verifySubscriptionPayment(
    paymentId: string,
    payload: { decision: "VERIFIED" | "REJECTED"; rejectionReason?: string }
  ): Promise<{
    payment: SubscriptionPaymentRecord;
    subscription: SubscriptionRecord | null;
  }> {
    const response = await apiClient.post<
      ApiSuccessResponse<{
        payment: SubscriptionPaymentRecord;
        subscription: SubscriptionRecord | null;
      }>
    >(API_ENDPOINTS.ADMIN.VERIFY_PAYMENT(paymentId), payload);
    return response.data.data;
  },

  async listPermissions(): Promise<PermissionCatalogItem[]> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ permissions: PermissionCatalogItem[] }>
    >(API_ENDPOINTS.ADMIN.PERMISSIONS);
    return response.data.data.permissions;
  },

  async listRoles(params?: {
    accountRole?: AccountRole;
    includeSystem?: "true" | "false";
  }): Promise<AccessRoleSummary[]> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ roles: AccessRoleSummary[] }>
    >(API_ENDPOINTS.ADMIN.ROLES, { params });
    return response.data.data.roles;
  },

  async createCustomRole(payload: {
    name: string;
    accountRole: AccountRole;
    description?: string;
    permissionCodes: string[];
  }): Promise<AccessRoleSummary> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ role: AccessRoleSummary }>
    >(API_ENDPOINTS.ADMIN.ROLES, payload);
    return response.data.data.role;
  },

  async disableCustomRole(roleId: string): Promise<AccessRoleSummary> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ role: AccessRoleSummary }>
    >(API_ENDPOINTS.ADMIN.DISABLE_ROLE(roleId));
    return response.data.data.role;
  },

  async replaceRolePermissions(
    roleId: string,
    permissionCodes: string[]
  ): Promise<AccessRoleSummary> {
    const response = await apiClient.put<
      ApiSuccessResponse<{ role: AccessRoleSummary }>
    >(API_ENDPOINTS.ADMIN.ROLE_PERMISSIONS(roleId), { permissionCodes });
    return response.data.data.role;
  },

  async getUserRoles(userId: string): Promise<UserRolesSummary> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ userRoles: UserRolesSummary }>
    >(API_ENDPOINTS.ADMIN.USER_ROLES(userId));
    return response.data.data.userRoles;
  },

  async assignRoleToUser(
    userId: string,
    roleId: string
  ): Promise<UserRolesSummary> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ userRoles: UserRolesSummary }>
    >(API_ENDPOINTS.ADMIN.USER_ROLES(userId), { roleId });
    return response.data.data.userRoles;
  },

  async revokeRoleFromUser(
    userId: string,
    roleId: string
  ): Promise<UserRolesSummary> {
    const response = await apiClient.delete<
      ApiSuccessResponse<{ userRoles: UserRolesSummary }>
    >(API_ENDPOINTS.ADMIN.REVOKE_USER_ROLE(userId, roleId));
    return response.data.data.userRoles;
  },

  async listAuditLogs(params: {
    action?: AuditAction;
    entityType?: string;
    actorId?: string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<AuditLogRecord>> {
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
