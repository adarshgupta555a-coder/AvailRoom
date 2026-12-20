import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { ITenantService } from "../interfaces/tenant.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";
import {
  createTenantSchema,
  tenantListQuerySchema,
  updateTenantLoginSchema,
  updateTenantSchema,
} from "../validators/tenantValidator.js";

export interface TenantControllerDeps {
  tenantService: ITenantService;
}

export interface TenantController {
  listTenants: RequestHandler;
  getTenant: RequestHandler;
  createTenant: RequestHandler;
  updateTenant: RequestHandler;
  updateTenantLogin: RequestHandler;
  archiveTenant: RequestHandler;
}

/**
 * HTTP controller for owner-scoped primary Tenant profiles and portal credentials.
 */
export const createTenantController = (
  deps: TenantControllerDeps
): TenantController => ({
  listTenants: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = tenantListQuerySchema.parse(req.query);
    const result = await deps.tenantService.listTenants(ownerId, query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getTenant: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const tenant = await deps.tenantService.getTenant(ownerId, id);

    res.status(200).json({
      success: true,
      data: { tenant },
    });
  }),

  createTenant: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = createTenantSchema.parse(req.body);
    const tenant = await deps.tenantService.createTenant(ownerId, body);

    res.status(201).json({
      success: true,
      data: { tenant },
    });
  }),

  updateTenant: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateTenantSchema.parse(req.body);
    const tenant = await deps.tenantService.updateTenant(ownerId, id, body);

    res.status(200).json({
      success: true,
      data: { tenant },
    });
  }),

  updateTenantLogin: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateTenantLoginSchema.parse(req.body);
    const tenant = await deps.tenantService.updateTenantLogin(
      ownerId,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: { tenant },
    });
  }),

  archiveTenant: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const tenant = await deps.tenantService.archiveTenant?.(ownerId, id);

    res.status(200).json({
      success: true,
      data: { tenant },
    });
  }),
});
