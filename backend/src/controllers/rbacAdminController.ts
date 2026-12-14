import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IRbacAdminService } from "../interfaces/rbac.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  assignUserRoleSchema,
  createAccessRoleSchema,
  replaceRolePermissionsSchema,
  replaceUserRolesSchema,
  roleListQuerySchema,
  updateAccessRoleSchema,
  userIdParamSchema,
  userRoleParamsSchema,
} from "../validators/rbacValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface RbacAdminControllerDeps {
  rbacAdminService: IRbacAdminService;
}

export interface RbacAdminController {
  listPermissions: RequestHandler;
  listRoles: RequestHandler;
  getRole: RequestHandler;
  createCustomRole: RequestHandler;
  updateCustomRole: RequestHandler;
  disableCustomRole: RequestHandler;
  replaceRolePermissions: RequestHandler;
  getUserRoles: RequestHandler;
  assignRoleToUser: RequestHandler;
  replaceUserRoles: RequestHandler;
  revokeRoleFromUser: RequestHandler;
}

/**
 * HTTP controller for Super Admin RBAC role/permission management (`/api/v1/admin/...`).
 */
export const createRbacAdminController = (
  deps: RbacAdminControllerDeps
): RbacAdminController => ({
  listPermissions: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const permissions = await deps.rbacAdminService.listPermissions();

    res.status(200).json({
      success: true,
      data: { permissions },
    });
  }),

  listRoles: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const query = roleListQuerySchema.parse(req.query);
    const roles = await deps.rbacAdminService.listRoles(query);

    res.status(200).json({
      success: true,
      data: { roles },
    });
  }),

  getRole: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const role = await deps.rbacAdminService.getRole(id);

    res.status(200).json({
      success: true,
      data: { role },
    });
  }),

  createCustomRole: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const body = createAccessRoleSchema.parse(req.body);
    const role = await deps.rbacAdminService.createCustomRole(
      req.user.id,
      req.user.role,
      body
    );

    res.status(201).json({
      success: true,
      data: { role },
    });
  }),

  updateCustomRole: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateAccessRoleSchema.parse(req.body);
    const role = await deps.rbacAdminService.updateCustomRole(
      req.user.id,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: { role },
    });
  }),

  disableCustomRole: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const role = await deps.rbacAdminService.disableCustomRole(req.user.id, id);

    res.status(200).json({
      success: true,
      data: { role },
    });
  }),

  replaceRolePermissions: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { id } = uuidParamSchema.parse(req.params);
    const body = replaceRolePermissionsSchema.parse(req.body);
    const role = await deps.rbacAdminService.replaceRolePermissions(
      req.user.id,
      req.user.role,
      id,
      body.permissionCodes
    );

    res.status(200).json({
      success: true,
      data: { role },
    });
  }),

  getUserRoles: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { userId } = userIdParamSchema.parse(req.params);
    const userRoles = await deps.rbacAdminService.getUserRoles(userId);

    res.status(200).json({
      success: true,
      data: { userRoles },
    });
  }),

  assignRoleToUser: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { userId } = userIdParamSchema.parse(req.params);
    const body = assignUserRoleSchema.parse(req.body);
    const userRoles = await deps.rbacAdminService.assignRoleToUser(
      req.user.id,
      userId,
      body.roleId
    );

    res.status(201).json({
      success: true,
      data: { userRoles },
    });
  }),

  replaceUserRoles: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { userId } = userIdParamSchema.parse(req.params);
    const body = replaceUserRolesSchema.parse(req.body);
    const userRoles = await deps.rbacAdminService.replaceUserRoles(
      req.user.id,
      userId,
      body.roleIds
    );

    res.status(200).json({
      success: true,
      data: { userRoles },
    });
  }),

  revokeRoleFromUser: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const { userId, roleId } = userRoleParamsSchema.parse(req.params);
    const userRoles = await deps.rbacAdminService.revokeRoleFromUser(
      req.user.id,
      userId,
      roleId
    );

    res.status(200).json({
      success: true,
      data: { userRoles },
    });
  }),
});
