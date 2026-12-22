import { notFound } from "../errors/appError.js";
import type { RecordState } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  CreateRoomCategoryInput,
  IRoomCategoryRepository,
  IRoomCategoryService,
  RoomCategoryRecord,
  UpdateRoomCategoryInput,
} from "../interfaces/roomCategory.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface RoomCategoryServiceDeps {
  roomCategoryRepo: IRoomCategoryRepository;
  auditService: IAuditService;
}

/**
 * Business service for owner-scoped Room Categories and default pricing rules.
 */
export const createRoomCategoryService = (
  deps: RoomCategoryServiceDeps
): IRoomCategoryService => ({
  async listCategories(
    ownerId: string,
    query: {
      recordState?: RecordState | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const result = await deps.roomCategoryRepo.listByOwner({
      ownerId,
      recordState: query.recordState,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items: result.items,
      meta: buildPaginationMeta(result.total, pagination),
    };
  },

  async getCategory(
    ownerId: string,
    categoryId: string
  ): Promise<RoomCategoryRecord> {
    const category = await deps.roomCategoryRepo.findByIdForOwner(
      categoryId,
      ownerId
    );
    if (!category) {
      throw notFound("Room category not found");
    }
    return category;
  },

  async createCategory(
    ownerId: string,
    input: CreateRoomCategoryInput
  ): Promise<RoomCategoryRecord> {
    const created = await deps.roomCategoryRepo.createForOwner(ownerId, input);

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "ROOM_CATEGORY",
      entityId: created.id,
      newValues: {
        name: created.name,
        defaultRent: created.defaultRent,
      },
    });

    return created;
  },

  async updateCategory(
    ownerId: string,
    categoryId: string,
    input: UpdateRoomCategoryInput
  ) {
    const { before, after, updatedVacantRoomsCount } =
      await deps.roomCategoryRepo.updateForOwner(
        categoryId,
        ownerId,
        input,
        getBusinessDateUtc()
      );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "ROOM_CATEGORY",
      entityId: after.id,
      oldValues: {
        name: before.name,
        defaultRent: before.defaultRent,
      },
      newValues: {
        name: after.name,
        defaultRent: after.defaultRent,
        updatedVacantRoomsCount,
      },
    });

    return {
      category: after,
      updatedVacantRoomsCount,
    };
  },

  async archiveCategory(
    ownerId: string,
    categoryId: string
  ): Promise<RoomCategoryRecord> {
    const archived = await deps.roomCategoryRepo.archiveForOwner(
      categoryId,
      ownerId
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "ROOM_CATEGORY",
      entityId: archived.id,
      oldValues: { recordState: "ACTIVE" },
      newValues: { recordState: archived.recordState },
    });

    return archived;
  },
});
