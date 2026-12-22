import type { RequestHandler } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IRoomService } from "../interfaces/room.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  bulkCreateRoomsSchema,
  createRoomSchema,
  propertyIdParamSchema,
  roomListQuerySchema,
  updateRoomSchema,
} from "../validators/roomValidator.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";

export interface RoomControllerDeps {
  roomService: IRoomService;
}

export interface RoomController {
  listAllRooms: RequestHandler;
  listRooms: RequestHandler;
  getRoom: RequestHandler;
  createRoom: RequestHandler;
  createBulkRooms: RequestHandler;
  updateRoom: RequestHandler;
  archiveRoom: RequestHandler;
}

/**
 * HTTP controller for owner-scoped rooms and atomic bulk room creation.
 */
export const createRoomController = (
  deps: RoomControllerDeps
): RoomController => ({
  listAllRooms: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = roomListQuerySchema.parse(req.query);
    const result = await deps.roomService.listAllRooms?.(ownerId, {
      propertyId: query.propertyId,
      categoryId: query.categoryId,
      recordState: query.recordState,
      occupancyStatus: query.occupancyStatus ?? query.status,
      page: query.page,
      limit: query.limit,
    });

    res.status(200).json({
      success: true,
      data: result?.items ?? [],
      meta: result?.meta,
    });
  }),

  listRooms: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { propertyId } = propertyIdParamSchema.parse(req.params);
    const query = roomListQuerySchema.parse(req.query);
    const result = await deps.roomService.listRooms(ownerId, propertyId, {
      ...query,
      occupancyStatus: query.occupancyStatus ?? query.status,
    });

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getRoom: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const room = await deps.roomService.getRoom(ownerId, id);

    res.status(200).json({
      success: true,
      data: { room },
    });
  }),

  createRoom: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { propertyId } = propertyIdParamSchema.parse(req.params);
    const body = createRoomSchema.parse(req.body);
    const room = await deps.roomService.createRoom(ownerId, propertyId, body);

    res.status(201).json({
      success: true,
      data: { room },
    });
  }),

  createBulkRooms: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { propertyId } = propertyIdParamSchema.parse(req.params);
    const { rooms: inputs } = bulkCreateRoomsSchema.parse(req.body);
    const rooms = await deps.roomService.createBulkRooms(
      ownerId,
      propertyId,
      inputs
    );

    res.status(201).json({
      success: true,
      data: { rooms, count: rooms.length },
    });
  }),

  updateRoom: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateRoomSchema.parse(req.body);
    const room = await deps.roomService.updateRoom(ownerId, id, body);

    res.status(200).json({
      success: true,
      data: { room },
    });
  }),

  archiveRoom: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const room = await deps.roomService.archiveRoom(ownerId, id);

    res.status(200).json({
      success: true,
      data: { room },
    });
  }),
});
