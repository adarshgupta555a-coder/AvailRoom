import type { PrismaClient, Roles } from "../generated/prisma/client.js";
import type { IRbacRepository } from "../interfaces/rbac.js";

/**
 * Data Access Layer for loading active permission codes assigned to a user.
 */
export const createRbacRepository = (
  prisma: PrismaClient
): IRbacRepository => ({
  async getUserPermissionCodes(
    userId: string,
    accountRole: Roles
  ): Promise<string[]> {
    const assignments = await prisma.userRoleAssignment.findMany({
      where: {
        userId,
        role: {
          isActive: true,
          accountRole,
        },
      },
      select: {
        role: {
          select: {
            permissions: {
              select: {
                permission: {
                  select: {
                    code: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const codes = new Set<string>();
    for (const assignment of assignments) {
      for (const rolePerm of assignment.role.permissions) {
        codes.add(rolePerm.permission.code);
      }
    }

    return [...codes];
  },
});
