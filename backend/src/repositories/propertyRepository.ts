import { AppError, conflict, notFound } from "../errors/appError.js";
import type { PrismaClient, RecordState } from "../generated/prisma/client.js";
import type {
  CreatePropertyInput,
  IPropertyRepository,
  PropertyElectricityRateRecord,
  PropertyRecord,
  PropertyWithStats,
  UpdatePropertyInput,
} from "../interfaces/property.js";
import {
  blockingOccupancyFilter,
  currentOccupancyFilter,
  resolveOwnerQuotaLimits,
  runOwnerSerializedTransaction,
} from "./quotaHelper.js";

const toPropertyRecord = (row: {
  id: string;
  owner_id: string;
  name: string;
  address: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  imageUrl?: string | null | undefined;
  recordState: RecordState;
  createdAt: Date;
  updatedAt: Date;
}): PropertyRecord => ({
  id: row.id,
  owner_id: row.owner_id,
  name: row.name,
  address: row.address,
  addressLine1: row.addressLine1,
  addressLine2: row.addressLine2,
  city: row.city,
  state: row.state,
  postalCode: row.postalCode,
  imageUrl: row.imageUrl ?? null,
  recordState: row.recordState,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const toRateRecord = (row: {
  id: string;
  ownerId: string;
  propertyId: string;
  effectiveFrom: Date;
  unitRate: { toFixed(d?: number): string };
  fixedCharge: { toFixed(d?: number): string };
  createdAt: Date;
}): PropertyElectricityRateRecord => ({
  id: row.id,
  ownerId: row.ownerId,
  propertyId: row.propertyId,
  effectiveFrom: row.effectiveFrom,
  unitRate: row.unitRate.toFixed(4),
  fixedCharge: row.fixedCharge.toFixed(2),
  createdAt: row.createdAt,
});

/**
 * Data Access Layer for Properties and Property Electricity Rates.
 */
export const createPropertyRepository = (
  prisma: PrismaClient
): IPropertyRepository => ({
  async listByOwner(filter: {
    ownerId: string;
    recordState?: RecordState | undefined;
    skip: number;
    take: number;
    asOfDate: Date;
  }): Promise<{ items: PropertyWithStats[]; total: number }> {
    const where = {
      owner_id: filter.ownerId,
      ...(filter.recordState ? { recordState: filter.recordState } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.property.findMany({
        where,
        include: {
          rooms: {
            where: { recordState: "ACTIVE" },
            select: {
              id: true,
              occupancies: {
                where: currentOccupancyFilter(filter.asOfDate),
                select: { id: true },
                take: 1,
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.property.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        ...toPropertyRecord(row),
        activeRoomCount: row.rooms.length,
        occupiedRoomCount: row.rooms.filter((r) => r.occupancies.length > 0)
          .length,
      })),
      total,
    };
  },

  async findByIdForOwner(
    propertyId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<PropertyWithStats | null> {
    const row = await prisma.property.findFirst({
      where: { id: propertyId, owner_id: ownerId },
      include: {
        rooms: {
          where: { recordState: "ACTIVE" },
          select: {
            id: true,
            occupancies: {
              where: currentOccupancyFilter(asOfDate),
              select: { id: true },
              take: 1,
            },
          },
        },
      },
    });

    if (!row) return null;

    return {
      ...toPropertyRecord(row),
      activeRoomCount: row.rooms.length,
      occupiedRoomCount: row.rooms.filter((r) => r.occupancies.length > 0)
        .length,
    };
  },

  createWithQuotaCheck(
    ownerId: string,
    input: CreatePropertyInput
  ): Promise<PropertyRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const limits = await resolveOwnerQuotaLimits(tx, ownerId);
      if (limits.propertyLimit !== null) {
        const activeCount = await tx.property.count({
          where: { owner_id: ownerId, recordState: "ACTIVE" },
        });
        if (activeCount >= limits.propertyLimit) {
          throw new AppError(
            403,
            `Property limit reached (${limits.propertyLimit}) for your current plan`,
            "PLAN_LIMIT_EXCEEDED"
          );
        }
      }

      const created = await tx.property.create({
        data: {
          owner_id: ownerId,
          name: input.name,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2 ?? null,
          address: input.address ?? null,
          city: input.city ?? null,
          state: input.state ?? null,
          postalCode: input.postalCode ?? null,
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        },
      });

      return toPropertyRecord(created);
    });
  },

  async updateForOwner(
    propertyId: string,
    ownerId: string,
    input: UpdatePropertyInput
  ): Promise<PropertyRecord> {
    const existing = await prisma.property.findFirst({
      where: { id: propertyId, owner_id: ownerId },
    });
    if (!existing) {
      throw notFound("Property not found");
    }
    if (existing.recordState === "ARCHIVED") {
      throw conflict("Archived property cannot be updated");
    }

    const updated = await prisma.property.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.addressLine1 !== undefined
          ? { addressLine1: input.addressLine1 }
          : {}),
        ...(input.addressLine2 !== undefined
          ? { addressLine2: input.addressLine2 }
          : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.state !== undefined ? { state: input.state } : {}),
        ...(input.postalCode !== undefined
          ? { postalCode: input.postalCode }
          : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      },
    });

    return toPropertyRecord(updated);
  },

  archiveForOwner(
    propertyId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<PropertyRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const existing = await tx.property.findFirst({
        where: { id: propertyId, owner_id: ownerId },
      });
      if (!existing) {
        throw notFound("Property not found");
      }
      if (existing.recordState === "ARCHIVED") {
        throw conflict("Property is already archived");
      }

      const activeOccupancy = await tx.occupancy.findFirst({
        where: {
          ownerId,
          room: { property_id: propertyId },
          ...blockingOccupancyFilter(asOfDate),
        },
        select: { id: true },
      });

      if (activeOccupancy) {
        throw conflict(
          "Cannot archive property while any room has an active occupancy"
        );
      }

      const archived = await tx.property.update({
        where: { id: existing.id },
        data: { recordState: "ARCHIVED" },
      });

      return toPropertyRecord(archived);
    });
  },

  async listElectricityRates(
    propertyId: string,
    ownerId: string
  ): Promise<PropertyElectricityRateRecord[] | null> {
    const prop = await prisma.property.findFirst({
      where: { id: propertyId, owner_id: ownerId },
      select: { id: true },
    });
    if (!prop) return null;

    const rows = await prisma.propertyElectricityRate.findMany({
      where: { propertyId, ownerId },
      orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
    });

    return rows.map(toRateRecord);
  },

  async createElectricityRate(
    propertyId: string,
    ownerId: string,
    input: { effectiveFrom: Date; unitRate: string; fixedCharge: string }
  ): Promise<PropertyElectricityRateRecord> {
    const prop = await prisma.property.findFirst({
      where: { id: propertyId, owner_id: ownerId },
      select: { id: true, recordState: true },
    });
    if (!prop) {
      throw notFound("Property not found");
    }
    if (prop.recordState === "ARCHIVED") {
      throw conflict("Cannot add electricity rate to an archived property");
    }

    const existingSameDate = await prisma.propertyElectricityRate.findUnique({
      where: {
        propertyId_effectiveFrom: {
          propertyId,
          effectiveFrom: input.effectiveFrom,
        },
      },
      select: { id: true },
    });
    if (existingSameDate) {
      throw conflict(
        "An electricity rate already exists for this effectiveFrom date"
      );
    }

    const created = await prisma.propertyElectricityRate.create({
      data: {
        ownerId,
        propertyId,
        effectiveFrom: input.effectiveFrom,
        unitRate: input.unitRate,
        fixedCharge: input.fixedCharge,
      },
    });

    return toRateRecord(created);
  },
});
