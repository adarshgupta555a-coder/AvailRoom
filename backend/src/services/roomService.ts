import { notFound } from "../errors/appError.js";
import type { RecordState } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  CreateRoomInput,
  IRoomRepository,
  IRoomService,
  RoomOccupancyStatus,
  RoomRecord,
  RoomWithAvailability,
  UpdateRoomInput,
} from "../interfaces/room.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface RoomServiceDeps {
  roomRepo: IRoomRepository;
  auditService: IAuditService;
}

/**
 * Business service for owner-scoped rooms, atomic bulk creation, and archival.
 */
export const createRoomService = (deps: RoomServiceDeps): IRoomService => ({
  async listAllRooms(
    ownerId: string,
    query: {
      propertyId?: string | undefined;
      categoryId?: string | undefined;
      recordState?: RecordState | undefined;
      occupancyStatus?: RoomOccupancyStatus | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    if (!deps.roomRepo.listByOwner) {
      throw notFound("Room listing is not supported");
    }
    const pagination = parsePagination(query as Record<string, unknown>);
    const result = await deps.roomRepo.listByOwner({
      ownerId,
      propertyId: query.propertyId,
      categoryId: query.categoryId,
      recordState: query.recordState,
      occupancyStatus: query.occupancyStatus,
      skip: pagination.skip,
      take: pagination.limit,
      asOfDate: getBusinessDateUtc(),
    });

    return {
      items: result.items,
      meta: buildPaginationMeta(result.total, pagination),
    };
  },

  async listRooms(
    ownerId: string,
    propertyId: string,
    query: {
      categoryId?: string | undefined;
      recordState?: RecordState | undefined;
      occupancyStatus?: RoomOccupancyStatus | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const result = await deps.roomRepo.listByPropertyForOwner({
      propertyId,
      ownerId,
      categoryId: query.categoryId,
      recordState: query.recordState,
      occupancyStatus: query.occupancyStatus,
      skip: pagination.skip,
      take: pagination.limit,
      asOfDate: getBusinessDateUtc(),
    });

    if (!result) {
      throw notFound("Property not found");
    }

    return {
      items: result.items,
      meta: buildPaginationMeta(result.total, pagination),
    };
  },

  async getRoom(
    ownerId: string,
    roomId: string
  ): Promise<RoomWithAvailability> {
    const room = await deps.roomRepo.findByIdForOwner(
      roomId,
      ownerId,
      getBusinessDateUtc()
    );
    if (!room) {
      throw notFound("Room not found");
    }
    return room;
  },

  async createRoom(
    ownerId: string,
    propertyId: string,
    input: CreateRoomInput
  ): Promise<RoomRecord> {
    const created = await deps.roomRepo.createWithQuotaCheck(
      propertyId,
      ownerId,
      input
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "ROOM",
      entityId: created.id,
      newValues: {
        propertyId,
        number: created.number,
        asked_rent: created.asked_rent,
      },
    });

    return created;
  },

  async createBulkRooms(
    ownerId: string,
    propertyId: string,
    inputs: readonly CreateRoomInput[]
  ): Promise<RoomRecord[]> {
    const created = await deps.roomRepo.createBulkWithQuotaCheck(
      propertyId,
      ownerId,
      inputs
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "ROOM_BULK",
      entityId: propertyId,
      newValues: {
        propertyId,
        count: created.length,
        numbers: created.map((r) => r.number),
      },
    });

    return created;
  },

  async updateRoom(
    ownerId: string,
    roomId: string,
    input: UpdateRoomInput
  ): Promise<RoomRecord> {
    const before = await deps.roomRepo.findByIdForOwner(
      roomId,
      ownerId,
      getBusinessDateUtc()
    );
    if (!before) {
      throw notFound("Room not found");
    }

    const updated = await deps.roomRepo.updateForOwner(roomId, ownerId, input);

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "ROOM",
      entityId: updated.id,
      oldValues: {
        number: before.number,
        asked_rent: before.asked_rent,
        maxResidents: before.maxResidents,
      },
      newValues: {
        number: updated.number,
        asked_rent: updated.asked_rent,
        maxResidents: updated.maxResidents,
      },
    });

    return updated;
  },

  async archiveRoom(ownerId: string, roomId: string): Promise<RoomRecord> {
    const archived = await deps.roomRepo.archiveForOwner(
      roomId,
      ownerId,
      getBusinessDateUtc()
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "ROOM",
      entityId: archived.id,
      oldValues: { recordState: "ACTIVE" },
      newValues: { recordState: "ARCHIVED" },
    });

    return archived;
  },
});
