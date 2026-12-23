import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { ITenancyService } from "../interfaces/tenancy.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";
import {
  addMemberSchema,
  checkoutTenancySchema,
  createRentTermSchema,
  createTenancySchema,
  memberLeaveSchema,
  portalVisibilitySchema,
  tenancyListQuerySchema,
  tenancyMemberParamsSchema,
  transferRoomSchema,
  updateMemberSchema,
} from "../validators/tenancyValidator.js";

export interface TenancyControllerDeps {
  tenancyService: ITenancyService;
}

export interface TenancyController {
  listTenancies: RequestHandler;
  getTenancy: RequestHandler;
  createTenancy: RequestHandler;
  listMembers: RequestHandler;
  addMember: RequestHandler;
  updateMember: RequestHandler;
  updatePortalVisibility: RequestHandler;
  markMemberLeft: RequestHandler;
  listRentTerms: RequestHandler;
  createRentTerm: RequestHandler;
  transferRoom: RequestHandler;
  checkoutTenancy: RequestHandler;
}

/**
 * HTTP controller for tenancies, members, rent revisions, transfers, and checkout.
 */
export const createTenancyController = (
  deps: TenancyControllerDeps
): TenancyController => ({
  listTenancies: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = tenancyListQuerySchema.parse(req.query);
    const result = await deps.tenancyService.listTenancies(ownerId, query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getTenancy: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const tenancy = await deps.tenancyService.getTenancy(ownerId, id);

    res.status(200).json({
      success: true,
      data: { tenancy },
    });
  }),

  createTenancy: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = createTenancySchema.parse(req.body);
    const tenancy = await deps.tenancyService.createTenancy(ownerId, body);

    res.status(201).json({
      success: true,
      data: { tenancy },
    });
  }),

  listMembers: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const members = await deps.tenancyService.listMembers(ownerId, id);

    res.status(200).json({
      success: true,
      data: { members },
    });
  }),

  addMember: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = addMemberSchema.parse(req.body);
    const member = await deps.tenancyService.addMember(ownerId, id, body);

    res.status(201).json({
      success: true,
      data: { member },
    });
  }),

  updateMember: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id, memberId } = tenancyMemberParamsSchema.parse(req.params);
    const body = updateMemberSchema.parse(req.body);
    const member = await deps.tenancyService.updateMember(
      ownerId,
      id,
      memberId,
      body
    );

    res.status(200).json({
      success: true,
      data: { member },
    });
  }),

  updatePortalVisibility: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = portalVisibilitySchema.parse(req.body);
    const portalVisibility = await deps.tenancyService.updatePortalVisibility(
      ownerId,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: { portalVisibility },
    });
  }),

  markMemberLeft: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id, memberId } = tenancyMemberParamsSchema.parse(req.params);
    const { leftOn } = memberLeaveSchema.parse(req.body);
    const member = await deps.tenancyService.markMemberLeft(
      ownerId,
      id,
      memberId,
      leftOn
    );

    res.status(200).json({
      success: true,
      data: { member },
    });
  }),

  listRentTerms: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const rentTerms = await deps.tenancyService.listRentTerms(ownerId, id);

    res.status(200).json({
      success: true,
      data: { rentTerms },
    });
  }),

  createRentTerm: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = createRentTermSchema.parse(req.body);
    const rentTerm = await deps.tenancyService.createRentTerm(
      ownerId,
      id,
      body
    );

    res.status(201).json({
      success: true,
      data: { rentTerm },
    });
  }),

  transferRoom: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = transferRoomSchema.parse(req.body);
    const result = await deps.tenancyService.transferRoom(ownerId, id, body);

    res.status(201).json({
      success: true,
      data: result,
    });
  }),

  checkoutTenancy: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = checkoutTenancySchema.parse(req.body);
    const result = await deps.tenancyService.checkoutTenancy(
      ownerId,
      req.user.id,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  }),
});
