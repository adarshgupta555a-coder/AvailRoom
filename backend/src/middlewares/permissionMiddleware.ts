import type { RequestHandler } from "express";
import { forbidden, unauthorized } from "../errors/appError.js";
import type { IRbacService } from "../interfaces/rbac.js";
import type { AuthUser } from "../interfaces/security.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export interface PermissionMiddlewareDeps {
  rbacService: IRbacService;
}

/**
 * Factory creating a capability-based authorization middleware (`permission.code`).
 * Enforces that active AccessRole assignments match the user's account role.
 */
export const createRequirePermission = (deps: PermissionMiddlewareDeps) => {
  return (permissionCode: string): RequestHandler =>
    asyncHandler(async (req, _res, next) => {
      if (!req.user) {
        throw unauthorized();
      }

      const allowed = await deps.rbacService.hasPermission(
        req.user.id,
        req.user.role,
        permissionCode
      );
      if (!allowed) {
        throw forbidden(`Missing required permission: ${permissionCode}`);
      }

      next();
    });
};

/**
 * Factory creating a middleware allowing access if the user holds at least one listed capability.
 */
export const createRequireAnyPermission = (deps: PermissionMiddlewareDeps) => {
  return (permissionCodes: readonly string[]): RequestHandler =>
    asyncHandler(async (req, _res, next) => {
      if (!req.user) {
        throw unauthorized();
      }

      const perms = await deps.rbacService.getPermissions(
        req.user.id,
        req.user.role
      );
      if (!permissionCodes.some((code) => perms.has(code))) {
        throw forbidden(
          `Missing required permission (one of: ${permissionCodes.join(", ")})`
        );
      }

      next();
    });
};

/**
 * Enforces owner data isolation from authenticated principal (`RBAC_SECURITY.md`).
 * Owners are always locked to their own user ID; Super Admins may specify target ownerId.
 */
export const resolveScopedOwnerId = (
  user: AuthUser,
  requestedOwnerId?: string
): string => {
  if (user.role === "OWNER") {
    if (requestedOwnerId && requestedOwnerId !== user.id) {
      throw forbidden("Cross-owner access is forbidden");
    }
    return user.id;
  }

  if (user.role === "SUPER_ADMIN") {
    return requestedOwnerId ?? user.id;
  }

  throw forbidden("Insufficient role for owner-scoped resource");
};
