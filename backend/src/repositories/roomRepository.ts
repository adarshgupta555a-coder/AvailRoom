import { AppError, conflict, notFound } from "../errors/appError.js";
import type { PrismaClient, RecordState } from "../generated/prisma/client.js";
import type {
  CreateRoomInput,
  IRoomRepository,
  RoomOccupancyStatus,
  RoomRecord,
  RoomWithAvailability,
  UpdateRoomInput,
} from "../interfaces/room.js";
import {
  blockingOccupancyFilter,
  currentOccupancyFilter,
  resolveOwnerQuotaLimits,
  runOwnerSerializedTransaction,
} from "./quotaHelper.js";

const toRoomRecord = (row: {
  id: string;
  owner_id: string;
  property_id: string;
  categoryId?: string | null | undefined;
  category?: {
    id: string;
    name: string;
    defaultRent: { toFixed(d?: number): string };
  } | null;
  number: string;
  floor: string | null;
  maxResidents: number | null;
  asked_rent: { toFixed(d?: number): string } | null;
  image_of_room: string | null;
  isAc: boolean;
  attachedBathroom: boolean;
  isFurnished: boolean;
  recordState: RecordState;
  createdAt: Date;
  updatedAt: Date;
}): RoomRecord => ({
  id: row.id,
  owner_id: row.owner_id,
  property_id: row.property_id,
  categoryId: row.categoryId ?? null,
  ...(row.category !== undefined
    ? {
        category: row.category
          ? {
              id: row.category.id,
              name: row.category.name,
              defaultRent: row.category.defaultRent.toFixed(2),
            }
          : null,
      }
    : {}),
  number: row.number,
  floor: row.floor,
  maxResidents: row.maxResidents,
  asked_rent: row.asked_rent ? row.asked_rent.toFixed(2) : null,
  image_of_room: row.image_of_room,
  isAc: row.isAc,
  attachedBathroom: row.attachedBathroom,
  isFurnished: row.isFurnished,
  recordState: row.recordState,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const toRoomWithAvailability = (
  row: Parameters<typeof toRoomRecord>[0] & {
    occupancies: Array<{
      id: string;
      tenancyId: string;
      startsOn: Date;
      endsOn: Date | null;
    }>;
  }
): RoomWithAvailability => {
  const active = row.occupancies[0];
  return {
    ...toRoomRecord(row),
    isOccupied: Boolean(active),
    occupancyStatus: active ? "OCCUPIED" : "VACANT",
    activeOccupancy: active
      ? {
          occupancyId: active.id,
          tenancyId: active.tenancyId,
          startsOn: active.startsOn,
          endsOn: active.endsOn,
        }
      : null,
  };
};

/**
 * Data Access Layer for Rooms, Bulk Creation, and Occupancy-derived Availability.
 */
export const createRoomRepository = (
  prisma: PrismaClient
): IRoomRepository => ({
  async listByOwner(filter: {
    ownerId: string;
    propertyId?: string | undefined;
    categoryId?: string | undefined;
    recordState?: RecordState | undefined;
    occupancyStatus?: RoomOccupancyStatus | undefined;
    skip: number;
    take: number;
    asOfDate: Date;
  }): Promise<{ items: RoomWithAvailability[]; total: number }> {
    const occupancyFilter = currentOccupancyFilter(filter.asOfDate);
    const where = {
      owner_id: filter.ownerId,
      ...(filter.propertyId ? { property_id: filter.propertyId } : {}),
      ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
      ...(filter.recordState ? { recordState: filter.recordState } : {}),
      ...(filter.occupancyStatus === "OCCUPIED"
        ? { occupancies: { some: occupancyFilter } }
        : filter.occupancyStatus === "VACANT"
          ? { occupancies: { none: occupancyFilter } }
          : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.room.findMany({
        where,
        include: {
          occupancies: {
            where: occupancyFilter,
            select: {
              id: true,
              tenancyId: true,
              startsOn: true,
              endsOn: true,
            },
            take: 1,
          },
        },
        orderBy: [{ createdAt: "desc" }, { number: "asc" }],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.room.count({ where }),
    ]);

    return {
      items: rows.map(toRoomWithAvailability),
      total,
    };
  },

  async listByPropertyForOwner(filter: {
    propertyId: string;
    ownerId: string;
    categoryId?: string | undefined;
    recordState?: RecordState | undefined;
    occupancyStatus?: RoomOccupancyStatus | undefined;
    skip: number;
    take: number;
    asOfDate: Date;
  }): Promise<{ items: RoomWithAvailability[]; total: number } | null> {
    const property = await prisma.property.findFirst({
      where: { id: filter.propertyId, owner_id: filter.ownerId },
      select: { id: true },
    });
    if (!property) return null;

    const occupancyFilter = currentOccupancyFilter(filter.asOfDate);
    const where = {
      property_id: filter.propertyId,
      owner_id: filter.ownerId,
      ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
      ...(filter.recordState ? { recordState: filter.recordState } : {}),
      ...(filter.occupancyStatus === "OCCUPIED"
        ? { occupancies: { some: occupancyFilter } }
        : filter.occupancyStatus === "VACANT"
          ? { occupancies: { none: occupancyFilter } }
          : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.room.findMany({
        where,
        include: {
          occupancies: {
            where: occupancyFilter,
            select: {
              id: true,
              tenancyId: true,
              startsOn: true,
              endsOn: true,
            },
            take: 1,
          },
        },
        orderBy: [{ number: "asc" }],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.room.count({ where }),
    ]);

    return {
      items: rows.map(toRoomWithAvailability),
      total,
    };
  },

  async findByIdForOwner(
    roomId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<RoomWithAvailability | null> {
    const row = await prisma.room.findFirst({
      where: { id: roomId, owner_id: ownerId },
      include: {
        occupancies: {
          where: currentOccupancyFilter(asOfDate),
          select: {
            id: true,
            tenancyId: true,
            startsOn: true,
            endsOn: true,
          },
          take: 1,
        },
      },
    });

    return row ? toRoomWithAvailability(row) : null;
  },

  async createWithQuotaCheck(
    propertyId: string,
    ownerId: string,
    input: CreateRoomInput
  ): Promise<RoomRecord> {
    const [created] = await this.createBulkWithQuotaCheck(propertyId, ownerId, [
      input,
    ]);
    return created!;
  },

  createBulkWithQuotaCheck(
    propertyId: string,
    ownerId: string,
    inputs: readonly CreateRoomInput[]
  ): Promise<RoomRecord[]> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const property = await tx.property.findFirst({
        where: { id: propertyId, owner_id: ownerId },
        select: { id: true, recordState: true },
      });
      if (!property) {
        throw notFound("Property not found");
      }
      if (property.recordState === "ARCHIVED") {
        throw conflict("Cannot create rooms in an archived property");
      }

      const limits = await resolveOwnerQuotaLimits(tx, ownerId);
      if (limits.roomLimit !== null) {
        const activeRoomCount = await tx.room.count({
          where: { owner_id: ownerId, recordState: "ACTIVE" },
        });
        if (activeRoomCount + inputs.length > limits.roomLimit) {
          throw new AppError(
            403,
            `Room limit exceeded (${limits.roomLimit}) for your current plan`,
            "PLAN_LIMIT_EXCEEDED"
          );
        }
      }

      const numbers = inputs.map((r) => r.number);
      const existingRooms = await tx.room.findMany({
        where: {
          property_id: propertyId,
          number: { in: numbers },
        },
        select: { number: true },
      });
      if (existingRooms.length > 0) {
        const dupList = existingRooms.map((r) => r.number).join(", ");
        throw conflict(`Room number(s) already exist in property: ${dupList}`);
      }

      const categoryIds = [
        ...new Set(
          inputs
            .map((item) => item.categoryId)
            .filter((id): id is string => Boolean(id))
        ),
      ];
      const categoryMap = new Map<
        string,
        {
          id: string;
          name: string;
          defaultRent: { toFixed(d?: number): string };
          defaultMaxRes: number | null;
          isAc: boolean;
          attachedBathroom: boolean;
          isFurnished: boolean;
          recordState: RecordState;
        }
      >();
      if (categoryIds.length > 0) {
        const categories = await tx.roomCategory.findMany({
          where: { id: { in: categoryIds }, ownerId },
        });
        for (const cat of categories) {
          if (cat.recordState !== "ACTIVE") {
            throw conflict("Cannot assign an archived room category");
          }
          categoryMap.set(cat.id, cat);
        }
        for (const reqCatId of categoryIds) {
          if (!categoryMap.has(reqCatId)) {
            throw notFound("Room category not found");
          }
        }
      }

      const created: RoomRecord[] = [];
      for (const item of inputs) {
        const cat = item.categoryId
          ? categoryMap.get(item.categoryId)
          : undefined;
        const resolvedRent =
          item.asked_rent !== undefined
            ? item.asked_rent
            : cat
              ? cat.defaultRent.toFixed(2)
              : null;
        const resolvedMaxRes =
          item.maxResidents !== undefined
            ? item.maxResidents
            : cat
              ? cat.defaultMaxRes
              : null;

        const row = await tx.room.create({
          data: {
            owner_id: ownerId,
            property_id: propertyId,
            ...(item.categoryId !== undefined
              ? { categoryId: item.categoryId }
              : {}),
            number: item.number,
            floor: item.floor ?? null,
            maxResidents: resolvedMaxRes,
            asked_rent: resolvedRent,
            image_of_room: item.image_of_room ?? null,
            isAc: item.isAc ?? cat?.isAc ?? false,
            attachedBathroom:
              item.attachedBathroom ?? cat?.attachedBathroom ?? false,
            isFurnished: item.isFurnished ?? cat?.isFurnished ?? false,
          },
        });
        created.push(toRoomRecord(row));
      }

      return created;
    });
  },

  async updateForOwner(
    roomId: string,
    ownerId: string,
    input: UpdateRoomInput
  ): Promise<RoomRecord> {
    const existing = await prisma.room.findFirst({
      where: { id: roomId, owner_id: ownerId },
    });
    if (!existing) {
      throw notFound("Room not found");
    }
    if (existing.recordState === "ARCHIVED") {
      throw conflict("Archived room cannot be updated");
    }

    if (input.number && input.number !== existing.number) {
      const duplicate = await prisma.room.findUnique({
        where: {
          property_id_number: {
            property_id: existing.property_id,
            number: input.number,
          },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw conflict(
          `Room number "${input.number}" already exists in property`
        );
      }
    }

    if (input.categoryId) {
      const cat = await prisma.roomCategory.findFirst({
        where: { id: input.categoryId, ownerId },
        select: { id: true, recordState: true },
      });
      if (!cat) {
        throw notFound("Room category not found");
      }
      if (cat.recordState !== "ACTIVE") {
        throw conflict("Cannot assign an archived room category");
      }
    }

    const updated = await prisma.room.update({
      where: { id: existing.id },
      data: {
        ...(input.number !== undefined ? { number: input.number } : {}),
        ...(input.categoryId !== undefined
          ? { categoryId: input.categoryId }
          : {}),
        ...(input.floor !== undefined ? { floor: input.floor } : {}),
        ...(input.maxResidents !== undefined
          ? { maxResidents: input.maxResidents }
          : {}),
        ...(input.asked_rent !== undefined
          ? { asked_rent: input.asked_rent }
          : {}),
        ...(input.image_of_room !== undefined
          ? { image_of_room: input.image_of_room }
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

    return toRoomRecord(updated);
  },

  archiveForOwner(
    roomId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<RoomRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.room.findFirst({
        where: { id: roomId, owner_id: ownerId },
      });
      if (!existing) {
        throw notFound("Room not found");
      }
      if (existing.recordState === "ARCHIVED") {
        throw conflict("Room is already archived");
      }

      const activeOccupancy = await tx.occupancy.findFirst({
        where: {
          roomId: existing.id,
          ownerId,
          ...blockingOccupancyFilter(asOfDate),
        },
        select: { id: true },
      });
      if (activeOccupancy) {
        throw conflict("Cannot archive room while it has an active occupancy");
      }

      const archived = await tx.room.update({
        where: { id: existing.id },
        data: { recordState: "ARCHIVED" },
      });

      return toRoomRecord(archived);
    });
  },
});
