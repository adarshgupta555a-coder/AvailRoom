import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AccessRoleSummary,
  PermissionCatalogItem,
  UserRolesSummary,
} from "@/types/admin";
import type { ApiSuccessResponse } from "@/types/api";
import type { Roles } from "@/types/auth";

export const rbacService = {
  async listPermissions(): Promise<PermissionCatalogItem[]> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ permissions: PermissionCatalogItem[] }>
    >(API_ENDPOINTS.ADMIN.PERMISSIONS);
    return response.data.data.permissions;
  },

  async listRoles(params: {
    accountRole?: Roles;
    isActive?: "true" | "false";
    includeSystem?: "true" | "false";
  } = {}): Promise<AccessRoleSummary[]> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ roles: AccessRoleSummary[] }>
    >(API_ENDPOINTS.ADMIN.ROLES, { params });
    return response.data.data.roles;
  },

  async createCustomRole(body: {
    name: string;
    accountRole: Roles;
    description?: string;
    permissionCodes: string[];
  }): Promise<AccessRoleSummary> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ role: AccessRoleSummary }>
    >(API_ENDPOINTS.ADMIN.ROLES, body);
    return response.data.data.role;
  },

  async updateCustomRole(
    id: string,
    body: {
      name?: string;
      description?: string | null;
      isActive?: boolean;
    }
  ): Promise<AccessRoleSummary> {
    const response = await apiClient.patch<
      ApiSuccessResponse<{ role: AccessRoleSummary }>
    >(API_ENDPOINTS.ADMIN.ROLE_DETAIL(id), body);
    return response.data.data.role;
  },

  async disableCustomRole(id: string): Promise<AccessRoleSummary> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ role: AccessRoleSummary }>
    >(API_ENDPOINTS.ADMIN.DISABLE_ROLE(id));
    return response.data.data.role;
  },

  async replaceRolePermissions(
    id: string,
    permissionCodes: string[]
  ): Promise<AccessRoleSummary> {
    const response = await apiClient.put<
      ApiSuccessResponse<{ role: AccessRoleSummary }>
    >(API_ENDPOINTS.ADMIN.ROLE_PERMISSIONS(id), { permissionCodes });
    return response.data.data.role;
  },

  async getUserRoles(userId: string): Promise<UserRolesSummary> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ userRoles: UserRolesSummary }>
    >(API_ENDPOINTS.ADMIN.USER_ROLES(userId));
    return response.data.data.userRoles;
  },

  async replaceUserRoles(
    userId: string,
    roleIds: string[]
  ): Promise<UserRolesSummary> {
    const response = await apiClient.put<
      ApiSuccessResponse<{ userRoles: UserRolesSummary }>
    >(API_ENDPOINTS.ADMIN.USER_ROLES(userId), { roleIds });
    return response.data.data.userRoles;
  },
};
