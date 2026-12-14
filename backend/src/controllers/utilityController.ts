import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IUtilityService } from "../interfaces/utility.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createUtilityChargeSchema,
  meterReadingQuerySchema,
  recordMeterReadingSchema,
  roomIdParamSchema,
  roomUtilityParamsSchema,
  upsertUtilityConfigSchema,
  utilityChargeQuerySchema,
} from "../validators/utilityValidator.js";

export interface UtilityControllerDeps {
  utilityService: IUtilityService;
}

export interface UtilityController {
  listRoomConfigs: RequestHandler;
  upsertRoomConfig: RequestHandler;
  listMeterReadings: RequestHandler;
  recordMeterReading: RequestHandler;
  listUtilityCharges: RequestHandler;
  createUtilityCharge: RequestHandler;
}

/**
 * HTTP controller for room utility configs, meter readings, and immutable billing snapshots.
 */
export const createUtilityController = (
  deps: UtilityControllerDeps
): UtilityController => ({
  listRoomConfigs: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { roomId } = roomIdParamSchema.parse(req.params);
    const configs = await deps.utilityService.listRoomConfigs(ownerId, roomId);

    res.status(200).json({
      success: true,
      data: { configs },
    });
  }),

  upsertRoomConfig: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { roomId, utilityType } = roomUtilityParamsSchema.parse(req.params);
    const body = upsertUtilityConfigSchema.parse(req.body);
    const config = await deps.utilityService.upsertRoomConfig(
      ownerId,
      roomId,
      utilityType,
      body
    );

    res.status(200).json({
      success: true,
      data: { config },
    });
  }),

  listMeterReadings: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { roomId } = roomIdParamSchema.parse(req.params);
    const query = meterReadingQuerySchema.parse(req.query);
    const result = await deps.utilityService.listMeterReadings(
      ownerId,
      roomId,
      query
    );

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  recordMeterReading: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { roomId } = roomIdParamSchema.parse(req.params);
    const body = recordMeterReadingSchema.parse(req.body);
    const reading = await deps.utilityService.recordMeterReading(
      ownerId,
      req.user.id,
      roomId,
      body
    );

    res.status(201).json({
      success: true,
      data: { reading },
    });
  }),

  listUtilityCharges: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = utilityChargeQuerySchema.parse(req.query);
    const result = await deps.utilityService.listUtilityCharges(ownerId, query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  createUtilityCharge: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = createUtilityChargeSchema.parse(req.body);
    const utilityCharge = await deps.utilityService.createUtilityCharge(
      ownerId,
      body
    );

    res.status(201).json({
      success: true,
      data: { utilityCharge },
    });
  }),
});
