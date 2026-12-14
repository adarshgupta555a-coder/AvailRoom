import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from "../errors/appError.js";
import {
  Prisma,
  type PrismaClient,
  type Roles,
} from "../generated/prisma/client.js";
import type {
  AccessRoleSummary,
  IRbacAdminRepository,
  PermissionCatalogItem,
  UserRolesSummary,
} from "../interfaces/rbac.js";

const PLATFORM_ONLY_PERMISSIONS = new Set([
  "rbac.manage",
  "subscription.verify",
  "jobs.manage",
]);

const TENANT_ALLOWED_PERMISSIONS = new Set([
  "tenant_portal.read_own_bills",
  "notification.read",
  "notification.manage",
]);

const assertCategoryPermissionCompatibility = (
  accountRole: Roles,
  permissionCodes: readonly string[]
): void => {
  for (const code of permissionCodes) {
    if (
      accountRole === "TENANT" &&
      !code.startsWith("tenant_portal.") &&
      !TENANT_ALLOWED_PERMISSIONS.has(code)
    ) {
      throw forbidden(
        `Privilege escalation blocked: permission "${code}" is not allowed on TENANT roles`
      );
    }
    if (accountRole === "OWNER" && PLATFORM_ONLY_PERMISSIONS.has(code)) {
      throw forbidden(
        `Privilege escalation blocked: permission "${code}" is restricted to SUPER_ADMIN roles`
      );
    }
  }
};

const toRoleSummary = (row: {
  id: string;
  name: string;
  accountRole: Roles;
  isSystem: boolean;
  isActive: boolean;
  description: string | null;
  permissions: Array<{ permission: { code: string } }>;
  _count: { assignments: number };
  createdAt: Date;
  updatedAt: Date;
}): AccessRoleSummary => ({
  id: row.id,
  name: row.name,
  accountRole: row.accountRole,
  isSystem: row.isSystem,
  isActive: row.isActive,
  description: row.description,
  permissionCodes: row.permissions.map((p) => p.permission.code).sort(),
  assignedUserCount: row._count.assignments,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const roleInclude = {
  permissions: {
    select: { permission: { select: { code: true } } },
  },
  _count: {
    select: { assignments: true },
  },
} as const;

const runRbacSerializedTx = async <T>(
  prisma: PrismaClient,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> =>
  prisma.$transaction(async (tx) => fn(tx), {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  });

/**
 * Verifies at least one SUPER_ADMIN user still holds an active SUPER_ADMIN AccessRole
 * granting `rbac.manage` after any role deactivation, permission removal, or unassignment.
 */
const assertActiveSuperAdminRemains = async (
  tx: Prisma.TransactionClient
): Promise<void> => {
  const activeAdmins = await tx.userRoleAssignment.findMany({
    where: {
      user: { role: "SUPER_ADMIN" },
      role: {
        isActive: true,
        accountRole: "SUPER_ADMIN",
        permissions: {
          some: {
            permission: { code: "rbac.manage" },
          },
        },
      },
    },
    select: { userId: true },
  });

  if (activeAdmins.length === 0) {
    throw conflict(
      "Operation blocked: cannot remove or disable the last active Super Admin with rbac.manage"
    );
  }
};

const loadUserRolesSummary = async (
  client: Pick<PrismaClient, "user" | "userRoleAssignment">,
  userId: string
): Promise<UserRolesSummary | null> => {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
  if (!user) return null;

  const assignments = await client.userRoleAssignment.findMany({
    where: { userId: user.id },
    select: {
      role: {
        select: {
          id: true,
          name: true,
          accountRole: true,
          isSystem: true,
          isActive: true,
          permissions: {
            select: { permission: { select: { code: true } } },
          },
        },
      },
    },
  });

  const effective = new Set<string>();
  const roles = assignments.map((a) => {
    if (a.role.isActive && a.role.accountRole === user.role) {
      for (const rp of a.role.permissions) {
        effective.add(rp.permission.code);
      }
    }
    return {
      id: a.role.id,
      name: a.role.name,
      accountRole: a.role.accountRole,
      isSystem: a.role.isSystem,
      isActive: a.role.isActive,
    };
  });

  return {
    userId: user.id,
    accountRole: user.role,
    roles,
    effectivePermissions: [...effective].sort(),
  };
};

/**
 * Data Access Layer for Super Admin RBAC management (custom AccessRoles,
 * RolePermission mappings, and UserRoleAssignments).
 */
export const createRbacAdminRepository = (
  prisma: PrismaClient
): IRbacAdminRepository => ({
  async listPermissions(): Promise<PermissionCatalogItem[]> {
    return prisma.permission.findMany({
      select: { id: true, code: true, name: true, module: true },
      orderBy: [{ module: "asc" }, { code: "asc" }],
    });
  },

  async listRoles(filter) {
    const rows = await prisma.accessRole.findMany({
      where: {
        ...(filter.accountRole ? { accountRole: filter.accountRole } : {}),
        ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
        ...(!filter.includeSystem ? { isSystem: false } : {}),
      },
      include: roleInclude,
      orderBy: [{ isSystem: "desc" }, { accountRole: "asc" }, { name: "asc" }],
    });

    return rows.map(toRoleSummary);
  },

  async findRoleById(roleId: string): Promise<AccessRoleSummary | null> {
    const row = await prisma.accessRole.findUnique({
      where: { id: roleId },
      include: roleInclude,
    });
    return row ? toRoleSummary(row) : null;
  },

  createCustomRoleAtomically(input) {
    return runRbacSerializedTx(prisma, async (tx) => {
      assertCategoryPermissionCompatibility(
        input.accountRole,
        input.permissionCodes
      );

      const duplicate = await tx.accessRole.findUnique({
        where: {
          accountRole_name: {
            accountRole: input.accountRole,
            name: input.name,
          },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw conflict(
          `Role "${input.name}" already exists for ${input.accountRole}`
        );
      }

      const uniqueCodes = [...new Set(input.permissionCodes)];
      const permissions =
        uniqueCodes.length > 0
          ? await tx.permission.findMany({
              where: { code: { in: uniqueCodes } },
              select: { id: true, code: true },
            })
          : [];

      const foundCodes = new Set(permissions.map((p) => p.code));
      for (const code of uniqueCodes) {
        if (!foundCodes.has(code)) {
          throw badRequest(`Unknown permission code: ${code}`);
        }
      }

      const created = await tx.accessRole.create({
        data: {
          name: input.name,
          accountRole: input.accountRole,
          isSystem: false,
          isActive: true,
          description: input.description ?? null,
          ...(permissions.length > 0
            ? {
                permissions: {
                  create: permissions.map((p) => ({ permissionId: p.id })),
                },
              }
            : {}),
        },
        include: roleInclude,
      });

      return toRoleSummary(created);
    });
  },

  updateCustomRoleAtomically(roleId, input) {
    return runRbacSerializedTx(prisma, async (tx) => {
      const existing = await tx.accessRole.findUnique({
        where: { id: roleId },
        include: roleInclude,
      });
      if (!existing) {
        throw notFound("Access role not found");
      }
      if (existing.isSystem) {
        throw conflict("System roles are protected and cannot be modified");
      }

      if (input.name && input.name !== existing.name) {
        const duplicate = await tx.accessRole.findUnique({
          where: {
            accountRole_name: {
              accountRole: existing.accountRole,
              name: input.name,
            },
          },
          select: { id: true },
        });
        if (duplicate) {
          throw conflict(
            `Role "${input.name}" already exists for ${existing.accountRole}`
          );
        }
      }

      const updated = await tx.accessRole.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: roleInclude,
      });

      if (existing.accountRole === "SUPER_ADMIN" && input.isActive === false) {
        await assertActiveSuperAdminRemains(tx);
      }

      return {
        before: toRoleSummary(existing),
        after: toRoleSummary(updated),
      };
    });
  },

  replaceRolePermissionsAtomically(roleId, permissionCodes) {
    return runRbacSerializedTx(prisma, async (tx) => {
      const existing = await tx.accessRole.findUnique({
        where: { id: roleId },
        include: roleInclude,
      });
      if (!existing) {
        throw notFound("Access role not found");
      }
      if (existing.isSystem) {
        throw conflict("System role permissions cannot be modified");
      }

      assertCategoryPermissionCompatibility(
        existing.accountRole,
        permissionCodes
      );

      const permissions =
        permissionCodes.length > 0
          ? await tx.permission.findMany({
              where: { code: { in: permissionCodes } },
              select: { id: true, code: true },
            })
          : [];

      const foundCodes = new Set(permissions.map((p) => p.code));
      for (const code of permissionCodes) {
        if (!foundCodes.has(code)) {
          throw badRequest(`Unknown permission code: ${code}`);
        }
      }

      await tx.rolePermission.deleteMany({ where: { roleId: existing.id } });
      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((p) => ({
            roleId: existing.id,
            permissionId: p.id,
          })),
        });
      }

      if (existing.accountRole === "SUPER_ADMIN") {
        await assertActiveSuperAdminRemains(tx);
      }

      const updated = await tx.accessRole.findUnique({
        where: { id: existing.id },
        include: roleInclude,
      });

      return {
        before: toRoleSummary(existing),
        after: toRoleSummary(updated!),
      };
    });
  },

  getUserRolesSummary(userId: string) {
    return loadUserRolesSummary(prisma, userId);
  },

  assignRoleToUserAtomically(userId, roleId) {
    return runRbacSerializedTx(prisma, async (tx) => {
      const [user, role] = await Promise.all([
        tx.user.findUnique({
          where: { id: userId },
          select: { id: true, role: true },
        }),
        tx.accessRole.findUnique({
          where: { id: roleId },
          select: { id: true, name: true, accountRole: true, isActive: true },
        }),
      ]);

      if (!user) throw notFound("User not found");
      if (!role) throw notFound("Access role not found");
      if (!role.isActive) {
        throw conflict("Cannot assign an inactive access role");
      }
      if (role.accountRole !== user.role) {
        throw badRequest(
          `Role category mismatch: ${role.accountRole} role cannot be assigned to ${user.role} user`
        );
      }

      const existing = await tx.userRoleAssignment.findUnique({
        where: { userId_roleId: { userId: user.id, roleId: role.id } },
        select: { userId: true },
      });
      if (existing) {
        throw conflict("Access role is already assigned to this user");
      }

      await tx.userRoleAssignment.create({
        data: { userId: user.id, roleId: role.id },
      });

      const summary = await loadUserRolesSummary(tx, user.id);
      return summary!;
    });
  },

  replaceUserRolesAtomically(userId, roleIds) {
    return runRbacSerializedTx(prisma, async (tx) => {
      const before = await loadUserRolesSummary(tx, userId);
      if (!before) throw notFound("User not found");

      if (roleIds.length > 0) {
        const roles = await tx.accessRole.findMany({
          where: { id: { in: roleIds } },
          select: { id: true, accountRole: true, isActive: true },
        });
        const byId = new Map(roles.map((r) => [r.id, r]));

        for (const id of roleIds) {
          const role = byId.get(id);
          if (!role) throw notFound(`Access role ${id} not found`);
          if (!role.isActive) {
            throw conflict(`Cannot assign inactive access role ${id}`);
          }
          if (role.accountRole !== before.accountRole) {
            throw badRequest(
              `Role category mismatch: ${role.accountRole} role cannot be assigned to ${before.accountRole} user`
            );
          }
        }
      }

      await tx.userRoleAssignment.deleteMany({ where: { userId } });
      if (roleIds.length > 0) {
        await tx.userRoleAssignment.createMany({
          data: roleIds.map((roleId) => ({ userId, roleId })),
        });
      }

      if (before.accountRole === "SUPER_ADMIN") {
        await assertActiveSuperAdminRemains(tx);
      }

      const after = await loadUserRolesSummary(tx, userId);
      return { before, after: after! };
    });
  },

  revokeUserRoleAtomically(userId, roleId) {
    return runRbacSerializedTx(prisma, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true },
      });
      if (!user) throw notFound("User not found");

      const existing = await tx.userRoleAssignment.findUnique({
        where: { userId_roleId: { userId: user.id, roleId } },
        select: { userId: true },
      });
      if (!existing) {
        throw notFound("Role assignment not found for this user");
      }

      await tx.userRoleAssignment.delete({
        where: { userId_roleId: { userId: user.id, roleId } },
      });

      if (user.role === "SUPER_ADMIN") {
        await assertActiveSuperAdminRemains(tx);
      }

      const summary = await loadUserRolesSummary(tx, user.id);
      return summary!;
    });
  },
});
