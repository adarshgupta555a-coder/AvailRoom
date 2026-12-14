import type { Roles } from "../generated/prisma/enums.js";

export interface IRbacRepository {
  getUserPermissionCodes(userId: string, accountRole: Roles): Promise<string[]>;
}

export interface IRbacService {
  getPermissions(userId: string, accountRole: Roles): Promise<Set<string>>;
  hasPermission(
    userId: string,
    accountRole: Roles,
    permissionCode: string
  ): Promise<boolean>;
}

export interface PermissionCatalogItem {
  id: string;
  code: string;
  name: string;
  module: string;
}

export interface AccessRoleSummary {
  id: string;
  name: string;
  accountRole: Roles;
  isSystem: boolean;
  isActive: boolean;
  description: string | null;
  permissionCodes: string[];
  assignedUserCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserRolesSummary {
  userId: string;
  accountRole: Roles;
  roles: Array<{
    id: string;
    name: string;
    accountRole: Roles;
    isSystem: boolean;
    isActive: boolean;
  }>;
  effectivePermissions: string[];
}

export interface IRbacAdminRepository {
  listPermissions(): Promise<PermissionCatalogItem[]>;
  listRoles(filter: {
    accountRole?: Roles | undefined;
    isActive?: boolean | undefined;
    includeSystem: boolean;
  }): Promise<AccessRoleSummary[]>;
  findRoleById(roleId: string): Promise<AccessRoleSummary | null>;
  createCustomRoleAtomically(input: {
    name: string;
    accountRole: Roles;
    description?: string | undefined;
    permissionCodes: string[];
  }): Promise<AccessRoleSummary>;
  updateCustomRoleAtomically(
    roleId: string,
    input: {
      name?: string | undefined;
      description?: string | null | undefined;
      isActive?: boolean | undefined;
    }
  ): Promise<{ before: AccessRoleSummary; after: AccessRoleSummary }>;
  replaceRolePermissionsAtomically(
    roleId: string,
    permissionCodes: string[]
  ): Promise<{ before: AccessRoleSummary; after: AccessRoleSummary }>;
  getUserRolesSummary(userId: string): Promise<UserRolesSummary | null>;
  assignRoleToUserAtomically(
    userId: string,
    roleId: string
  ): Promise<UserRolesSummary>;
  replaceUserRolesAtomically(
    userId: string,
    roleIds: string[]
  ): Promise<{ before: UserRolesSummary; after: UserRolesSummary }>;
  revokeUserRoleAtomically(
    userId: string,
    roleId: string
  ): Promise<UserRolesSummary>;
}

export interface IRbacAdminService {
  listPermissions(): Promise<PermissionCatalogItem[]>;
  listRoles(query: {
    accountRole?: Roles | undefined;
    isActive?: "true" | "false" | undefined;
    includeSystem?: "true" | "false" | undefined;
  }): Promise<AccessRoleSummary[]>;
  getRole(roleId: string): Promise<AccessRoleSummary>;
  createCustomRole(
    actorId: string,
    actorRole: Roles,
    input: {
      name: string;
      accountRole: Roles;
      description?: string | undefined;
      permissionCodes: string[];
    }
  ): Promise<AccessRoleSummary>;
  updateCustomRole(
    actorId: string,
    roleId: string,
    input: {
      name?: string | undefined;
      description?: string | null | undefined;
      isActive?: boolean | undefined;
    }
  ): Promise<AccessRoleSummary>;
  disableCustomRole(
    actorId: string,
    roleId: string
  ): Promise<AccessRoleSummary>;
  replaceRolePermissions(
    actorId: string,
    actorRole: Roles,
    roleId: string,
    permissionCodes: string[]
  ): Promise<AccessRoleSummary>;
  getUserRoles(userId: string): Promise<UserRolesSummary>;
  assignRoleToUser(
    actorId: string,
    userId: string,
    roleId: string
  ): Promise<UserRolesSummary>;
  replaceUserRoles(
    actorId: string,
    userId: string,
    roleIds: string[]
  ): Promise<UserRolesSummary>;
  revokeRoleFromUser(
    actorId: string,
    userId: string,
    roleId: string
  ): Promise<UserRolesSummary>;
}
