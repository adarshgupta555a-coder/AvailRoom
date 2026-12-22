import { conflict, notFound } from "../errors/appError.js";
import type { PrismaClient, RecordState } from "../generated/prisma/client.js";
import type {
  CreateRoomCategoryInput,
  IRoomCategoryRepository,
  RoomCategoryRecord,
  UpdateRoomCategoryInput,
} from "../interfaces/roomCategory.js";
import {
  currentOccupancyFilter,
  runOwnerSerializedTransaction,
} from "./quotaHelper.js";

const toCategoryRecord = (row: {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  defaultRent: { toFixed(d?: number): string };
  defaultMaxRes: number | null;
  isAc: boolean;
  attachedBathroom: boolean;
  isFurnished: boolean;
  recordState: RecordState;
  createdAt: Date;
  updatedAt: Date;
  _count?: { rooms: number } | undefined;
}): RoomCategoryRecord => ({
  id: row.id,
  ownerId: row.ownerId,
  name: row.name,
  description: row.description,
  defaultRent: row.defaultRent.toFixed(2),
  defaultMaxRes: row.defaultMaxRes,
  isAc: row.isAc,
  attachedBathroom: row.attachedBathroom,
  isFurnished: row.isFurnished,
  recordState: row.recordState,
  ...(row._count ? { roomCount: row._count.rooms } : {}),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/**
 * Data Access Layer for owner-scoped Room Categories (`room_category`).
 */
export const createRoomCategoryRepository = (
  prisma: PrismaClient
): IRoomCategoryRepository => ({
  async listByOwner(filter) {
    const where = {
      ownerId: filter.ownerId,
      ...(filter.recordState ? { recordState: filter.recordState } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.roomCategory.findMany({
        where,
        include: {
          _count: {
            select: { rooms: { where: { recordState: "ACTIVE" } } },
          },
        },
        orderBy: [{ name: "asc" }, { createdAt: "desc" }],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.roomCategory.count({ where }),
    ]);

    return {
      items: rows.map(toCategoryRecord),
      total,
    };
  },

  async findByIdForOwner(categoryId, ownerId) {
    const row = await prisma.roomCategory.findFirst({
      where: { id: categoryId, ownerId },
      include: {
        _count: {
          select: { rooms: { where: { recordState: "ACTIVE" } } },
        },
      },
    });
    return row ? toCategoryRecord(row) : null;
  },

  async createForOwner(ownerId, input: CreateRoomCategoryInput) {
    const existing = await prisma.roomCategory.findFirst({
      where: {
        ownerId,
        name: { equals: input.name, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (existing) {
      throw conflict(`Room category "${input.name}" already exists`);
    }

    const created = await prisma.roomCategory.create({
      data: {
        ownerId,
        name: input.name,
        description: input.description ?? null,
        defaultRent: input.defaultRent,
        defaultMaxRes: input.defaultMaxRes ?? null,
        isAc: input.isAc,
        attachedBathroom: input.attachedBathroom,
        isFurnished: input.isFurnished,
      },
    });

    return toCategoryRecord(created);
  },

  updateForOwner(
    categoryId,
    ownerId,
    input: UpdateRoomCategoryInput,
    asOfDate: Date
  ) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.roomCategory.findFirst({
        where: { id: categoryId, ownerId },
      });
      if (!existing) {
        throw notFound("Room category not found");
      }
      if (existing.recordState === "ARCHIVED") {
        throw conflict("Archived room category cannot be updated");
      }

      if (input.name !== undefined) {
        const dup = await tx.roomCategory.findFirst({
          where: {
            ownerId,
            name: { equals: input.name, mode: "insensitive" },
            id: { not: existing.id },
          },
          select: { id: true },
        });
        if (dup) {
          throw conflict(`Room category "${input.name}" already exists`);
        }
      }

      const updated = await tx.roomCategory.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.defaultRent !== undefined
            ? { defaultRent: input.defaultRent }
            : {}),
          ...(input.defaultMaxRes !== undefined
            ? { defaultMaxRes: input.defaultMaxRes }
            : {}),
          ...(input.isAc !== undefined ? { isAc: input.isAc } : {}),
          ...(input.attachedBathroom !== undefined
            ? { attachedBathroom: input.attachedBathroom }
            : {}),
          ...(input.isFurnished !== undefined
            ? { isFurnished: input.isFurnished }
            : {}),
        },
      });

      let updatedVacantRoomsCount = 0;
      if (input.applyToVacantRooms && input.defaultRent !== undefined) {
        const res = await tx.room.updateMany({
          where: {
            owner_id: ownerId,
            categoryId: existing.id,
            recordState: "ACTIVE",
            occupancies: {
              none: currentOccupancyFilter(asOfDate),
            },
          },
          data: {
            asked_rent: input.defaultRent,
          },
        });
        updatedVacantRoomsCount = res.count;
      }

      return {
        before: toCategoryRecord(existing),
        after: toCategoryRecord(updated),
        updatedVacantRoomsCount,
      };
    });
  },

  archiveForOwner(categoryId, ownerId) {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.roomCategory.findFirst({
        where: { id: categoryId, ownerId },
      });
      if (!existing) {
        throw notFound("Room category not found");
      }
      if (existing.recordState === "ARCHIVED") {
        throw conflict("Room category is already archived");
      }

      const activeRoomsCount = await tx.room.count({
        where: {
          owner_id: ownerId,
          categoryId: existing.id,
          recordState: "ACTIVE",
        },
      });
      if (activeRoomsCount > 0) {
        throw conflict(
          "Cannot archive room category while active rooms are assigned to it"
        );
      }

      const archived = await tx.roomCategory.update({
        where: { id: existing.id },
        data: { recordState: "ARCHIVED" },
      });

      return toCategoryRecord(archived);
    });
  },
});
