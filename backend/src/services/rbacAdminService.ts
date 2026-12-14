import { conflict, forbidden, notFound } from "../errors/appError.js";
import type { Roles } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  AccessRoleSummary,
  IRbacAdminRepository,
  IRbacAdminService,
  IRbacService,
  PermissionCatalogItem,
  UserRolesSummary,
} from "../interfaces/rbac.js";

export interface RbacAdminServiceDeps {
  rbacAdminRepo: IRbacAdminRepository;
  rbacService: IRbacService;
  auditService: IAuditService;
}

const assertSuperAdminCapability = async (
  rbacService: IRbacService,
  actorId: string,
  actorRole: Roles
): Promise<Set<string>> => {
  if (actorRole !== "SUPER_ADMIN") {
    throw forbidden("Only SUPER_ADMIN may manage RBAC roles and permissions");
  }
  const perms = await rbacService.getPermissions(actorId, actorRole);
  if (!perms.has("rbac.manage")) {
    throw forbidden("Missing required permission: rbac.manage");
  }
  return perms;
};

const assertActorCanGrantPermissions = (
  accountRole: Roles,
  permissionCodes: readonly string[],
  actorPermissions: ReadonlySet<string>
): void => {
  if (accountRole === "SUPER_ADMIN") {
    for (const code of permissionCodes) {
      if (!actorPermissions.has(code)) {
        throw forbidden(
          `Privilege escalation blocked: actor lacks permission "${code}"`
        );
      }
    }
  }
};

/**
 * Business service for Super Admin RBAC role/permission management and user assignments.
 */
export const createRbacAdminService = (
  deps: RbacAdminServiceDeps
): IRbacAdminService => ({
  async listPermissions(): Promise<PermissionCatalogItem[]> {
    return deps.rbacAdminRepo.listPermissions();
  },

  async listRoles(query) {
    return deps.rbacAdminRepo.listRoles({
      accountRole: query.accountRole,
      isActive:
        query.isActive === undefined ? undefined : query.isActive === "true",
      includeSystem: query.includeSystem !== "false",
    });
  },

  async getRole(roleId: string): Promise<AccessRoleSummary> {
    const role = await deps.rbacAdminRepo.findRoleById(roleId);
    if (!role) {
      throw notFound("Access role not found");
    }
    return role;
  },

  async createCustomRole(actorId, actorRole, input) {
    const actorPerms = await assertSuperAdminCapability(
      deps.rbacService,
      actorId,
      actorRole
    );
    assertActorCanGrantPermissions(
      input.accountRole,
      input.permissionCodes,
      actorPerms
    );

    const created = await deps.rbacAdminRepo.createCustomRoleAtomically(input);

    await deps.auditService.record({
      actorId,
      action: "CREATE",
      entityType: "ACCESS_ROLE",
      entityId: created.id,
      newValues: {
        name: created.name,
        accountRole: created.accountRole,
        permissionCodes: created.permissionCodes,
      },
    });

    return created;
  },

  async updateCustomRole(actorId, roleId, input) {
    await assertSuperAdminCapability(deps.rbacService, actorId, "SUPER_ADMIN");

    const { before, after } =
      await deps.rbacAdminRepo.updateCustomRoleAtomically(roleId, input);

    await deps.auditService.record({
      actorId,
      action: "UPDATE",
      entityType: "ACCESS_ROLE",
      entityId: after.id,
      oldValues: {
        name: before.name,
        description: before.description,
        isActive: before.isActive,
      },
      newValues: {
        name: after.name,
        description: after.description,
        isActive: after.isActive,
      },
    });

    return after;
  },

  async disableCustomRole(actorId, roleId) {
    await assertSuperAdminCapability(deps.rbacService, actorId, "SUPER_ADMIN");

    const { before, after } =
      await deps.rbacAdminRepo.updateCustomRoleAtomically(roleId, {
        isActive: false,
      });

    await deps.auditService.record({
      actorId,
      action: "UPDATE",
      entityType: "ACCESS_ROLE",
      entityId: after.id,
      oldValues: { isActive: before.isActive },
      newValues: { isActive: after.isActive },
      reason: "Disabled custom access role",
    });

    return after;
  },

  async replaceRolePermissions(actorId, actorRole, roleId, permissionCodes) {
    const actorPerms = await assertSuperAdminCapability(
      deps.rbacService,
      actorId,
      actorRole
    );

    const target = await deps.rbacAdminRepo.findRoleById(roleId);
    if (!target) {
      throw notFound("Access role not found");
    }
    if (target.isSystem) {
      throw conflict("System role permissions cannot be modified");
    }

    assertActorCanGrantPermissions(
      target.accountRole,
      permissionCodes,
      actorPerms
    );

    const { before, after } =
      await deps.rbacAdminRepo.replaceRolePermissionsAtomically(
        roleId,
        permissionCodes
      );

    await deps.auditService.record({
      actorId,
      action: "UPDATE",
      entityType: "ROLE_PERMISSION",
      entityId: after.id,
      oldValues: { permissionCodes: before.permissionCodes },
      newValues: { permissionCodes: after.permissionCodes },
    });

    return after;
  },

  async getUserRoles(userId: string): Promise<UserRolesSummary> {
    const summary = await deps.rbacAdminRepo.getUserRolesSummary(userId);
    if (!summary) {
      throw notFound("User not found");
    }
    return summary;
  },

  async assignRoleToUser(actorId, userId, roleId) {
    await assertSuperAdminCapability(deps.rbacService, actorId, "SUPER_ADMIN");

    const updated = await deps.rbacAdminRepo.assignRoleToUserAtomically(
      userId,
      roleId
    );

    await deps.auditService.record({
      actorId,
      action: "CREATE",
      entityType: "USER_ROLE_ASSIGNMENT",
      entityId: `${userId}:${roleId}`,
      newValues: {
        userId,
        roleId,
        roleIds: updated.roles.map((r) => r.id),
        effectivePermissions: updated.effectivePermissions,
      },
    });

    return updated;
  },

  async replaceUserRoles(actorId, userId, roleIds) {
    await assertSuperAdminCapability(deps.rbacService, actorId, "SUPER_ADMIN");

    const { before, after } =
      await deps.rbacAdminRepo.replaceUserRolesAtomically(userId, roleIds);

    await deps.auditService.record({
      actorId,
      action: "UPDATE",
      entityType: "USER_ROLE_ASSIGNMENT",
      entityId: userId,
      oldValues: {
        roleIds: before.roles.map((r) => r.id),
        effectivePermissions: before.effectivePermissions,
      },
      newValues: {
        roleIds: after.roles.map((r) => r.id),
        effectivePermissions: after.effectivePermissions,
      },
    });

    return after;
  },

  async revokeRoleFromUser(actorId, userId, roleId) {
    await assertSuperAdminCapability(deps.rbacService, actorId, "SUPER_ADMIN");

    const updated = await deps.rbacAdminRepo.revokeUserRoleAtomically(
      userId,
      roleId
    );

    await deps.auditService.record({
      actorId,
      action: "DELETE",
      entityType: "USER_ROLE_ASSIGNMENT",
      entityId: `${userId}:${roleId}`,
      newValues: {
        userId,
        revokedRoleId: roleId,
        remainingRoleIds: updated.roles.map((r) => r.id),
        effectivePermissions: updated.effectivePermissions,
      },
    });

    return updated;
  },
});
