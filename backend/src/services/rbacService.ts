import type { Roles } from "../generated/prisma/enums.js";
import type { IRbacRepository, IRbacService } from "../interfaces/rbac.js";

export interface RbacServiceDeps {
  rbacRepo: IRbacRepository;
}

/**
 * Business service resolving effective permission codes for an account category.
 */
export const createRbacService = (deps: RbacServiceDeps): IRbacService => ({
  async getPermissions(
    userId: string,
    accountRole: Roles
  ): Promise<Set<string>> {
    const codes = await deps.rbacRepo.getUserPermissionCodes(
      userId,
      accountRole
    );
    return new Set(codes);
  },

  async hasPermission(
    userId: string,
    accountRole: Roles,
    permissionCode: string
  ): Promise<boolean> {
    const permissions = await this.getPermissions(userId, accountRole);
    return permissions.has(permissionCode);
  },
});
