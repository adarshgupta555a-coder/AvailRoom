import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IRoomCategoryService } from "../interfaces/roomCategory.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  createRoomCategorySchema,
  roomCategoryListQuerySchema,
  updateRoomCategorySchema,
} from "../validators/roomCategoryValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface RoomCategoryControllerDeps {
  roomCategoryService: IRoomCategoryService;
}

export interface RoomCategoryController {
  listCategories: RequestHandler;
  getCategory: RequestHandler;
  createCategory: RequestHandler;
  updateCategory: RequestHandler;
  archiveCategory: RequestHandler;
}

/**
 * HTTP controller for `/api/v1/room-categories` endpoints.
 */
export const createRoomCategoryController = (
  deps: RoomCategoryControllerDeps
): RoomCategoryController => ({
  listCategories: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = roomCategoryListQuerySchema.parse(req.query);
    const result = await deps.roomCategoryService.listCategories(
      ownerId,
      query
    );

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getCategory: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const category = await deps.roomCategoryService.getCategory(ownerId, id);

    res.status(200).json({
      success: true,
      data: { category },
    });
  }),

  createCategory: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = createRoomCategorySchema.parse(req.body);
    const category = await deps.roomCategoryService.createCategory(
      ownerId,
      body
    );

    res.status(201).json({
      success: true,
      data: { category },
    });
  }),

  updateCategory: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateRoomCategorySchema.parse(req.body);
    const result = await deps.roomCategoryService.updateCategory(
      ownerId,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  }),

  archiveCategory: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const category = await deps.roomCategoryService.archiveCategory(
      ownerId,
      id
    );

    res.status(200).json({
      success: true,
      data: { category },
    });
  }),
});
