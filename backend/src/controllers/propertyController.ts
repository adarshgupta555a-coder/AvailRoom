import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IPropertyService } from "../interfaces/property.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createElectricityRateSchema,
  createPropertySchema,
  propertyListQuerySchema,
  updatePropertySchema,
} from "../validators/propertyValidator.js";
import { propertyIdParamSchema } from "../validators/roomValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface PropertyControllerDeps {
  propertyService: IPropertyService;
}

export interface PropertyController {
  listProperties: RequestHandler;
  getProperty: RequestHandler;
  createProperty: RequestHandler;
  updateProperty: RequestHandler;
  archiveProperty: RequestHandler;
  listElectricityRates: RequestHandler;
  addElectricityRate: RequestHandler;
}

/**
 * HTTP controller for owner-scoped properties and electricity rate history.
 */
export const createPropertyController = (
  deps: PropertyControllerDeps
): PropertyController => ({
  listProperties: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = propertyListQuerySchema.parse(req.query);
    const result = await deps.propertyService.listProperties(ownerId, query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getProperty: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const property = await deps.propertyService.getProperty(ownerId, id);

    res.status(200).json({
      success: true,
      data: { property },
    });
  }),

  createProperty: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = createPropertySchema.parse(req.body);
    const property = await deps.propertyService.createProperty(ownerId, body);

    res.status(201).json({
      success: true,
      data: { property },
    });
  }),

  updateProperty: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updatePropertySchema.parse(req.body);
    const property = await deps.propertyService.updateProperty(
      ownerId,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: { property },
    });
  }),

  archiveProperty: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const property = await deps.propertyService.archiveProperty(ownerId, id);

    res.status(200).json({
      success: true,
      data: { property },
    });
  }),

  listElectricityRates: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { propertyId } = propertyIdParamSchema.parse(req.params);
    const result = await deps.propertyService.listElectricityRates(
      ownerId,
      propertyId
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  }),

  addElectricityRate: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { propertyId } = propertyIdParamSchema.parse(req.params);
    const body = createElectricityRateSchema.parse(req.body);
    const rate = await deps.propertyService.addElectricityRate(
      ownerId,
      propertyId,
      body
    );

    res.status(201).json({
      success: true,
      data: { rate },
    });
  }),
});
