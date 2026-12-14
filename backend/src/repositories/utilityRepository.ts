import { badRequest, conflict, notFound } from "../errors/appError.js";
import type {
  PrismaClient,
  UtilityBillingMode,
  UtilityType,
} from "../generated/prisma/client.js";
import type {
  CreateUtilityChargeInput,
  IUtilityRepository,
  MeterReadingRecord,
  RoomUtilityConfigRecord,
  UpsertUtilityConfigInput,
  UtilityChargeRecord,
} from "../interfaces/utility.js";
import { intervalsOverlap } from "../utils/intervals.js";
import {
  computeMeteredUtilityPaise,
  fromMilliUnits,
  fromPaise,
  toMilliUnits,
  toPaise,
} from "../utils/money.js";
import { runOwnerSerializedTransaction } from "./quotaHelper.js";

const toConfigRecord = (row: {
  id: string;
  roomId: string;
  utilityType: UtilityType;
  billingMode: UtilityBillingMode;
  unitRate: { toFixed(d?: number): string } | null;
  fixedAmount: { toFixed(d?: number): string } | null;
  createdAt: Date;
  updatedAt: Date;
}): RoomUtilityConfigRecord => ({
  id: row.id,
  roomId: row.roomId,
  utilityType: row.utilityType,
  billingMode: row.billingMode,
  unitRate: row.unitRate ? row.unitRate.toFixed(4) : null,
  fixedAmount: row.fixedAmount ? row.fixedAmount.toFixed(2) : null,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const toReadingRecord = (row: {
  id: string;
  ownerId: string;
  roomId: string;
  utilityType: UtilityType;
  previousReadingId: string | null;
  readAt: Date;
  reading: { toFixed(d?: number): string };
  recordedById: string;
  createdAt: Date;
}): MeterReadingRecord => ({
  id: row.id,
  ownerId: row.ownerId,
  roomId: row.roomId,
  utilityType: row.utilityType,
  previousReadingId: row.previousReadingId,
  readAt: row.readAt,
  reading: row.reading.toFixed(3),
  recordedById: row.recordedById,
  createdAt: row.createdAt,
});

const toChargeRecord = (row: {
  id: string;
  tenancyId: string;
  ownerId: string;
  roomId: string;
  utilityConfigId: string;
  utilityType: UtilityType;
  billingYear: number;
  billingMonth: number;
  billingMode: UtilityBillingMode;
  previousReading: { toFixed(d?: number): string } | null;
  currentReading: { toFixed(d?: number): string } | null;
  unitsConsumed: { toFixed(d?: number): string } | null;
  unitRate: { toFixed(d?: number): string } | null;
  amount: { toFixed(d?: number): string };
  createdAt: Date;
}): UtilityChargeRecord => ({
  id: row.id,
  tenancyId: row.tenancyId,
  ownerId: row.ownerId,
  roomId: row.roomId,
  utilityConfigId: row.utilityConfigId,
  utilityType: row.utilityType,
  billingYear: row.billingYear,
  billingMonth: row.billingMonth,
  billingMode: row.billingMode,
  previousReading: row.previousReading ? row.previousReading.toFixed(3) : null,
  currentReading: row.currentReading ? row.currentReading.toFixed(3) : null,
  unitsConsumed: row.unitsConsumed ? row.unitsConsumed.toFixed(3) : null,
  unitRate: row.unitRate ? row.unitRate.toFixed(4) : null,
  amount: row.amount.toFixed(2),
  createdAt: row.createdAt,
});

/**
 * Data Access Layer for Room Utility Configs, Meter Readings, and Utility Charges.
 */
export const createUtilityRepository = (
  prisma: PrismaClient
): IUtilityRepository => ({
  async listConfigsByRoom(
    roomId: string,
    ownerId: string
  ): Promise<RoomUtilityConfigRecord[] | null> {
    const room = await prisma.room.findFirst({
      where: { id: roomId, owner_id: ownerId },
      select: { id: true },
    });
    if (!room) return null;

    const rows = await prisma.roomUtilityConfig.findMany({
      where: { roomId },
      orderBy: { utilityType: "asc" },
    });
    return rows.map(toConfigRecord);
  },

  async upsertConfigForRoom(
    roomId: string,
    ownerId: string,
    utilityType: UtilityType,
    input: UpsertUtilityConfigInput
  ): Promise<RoomUtilityConfigRecord> {
    const room = await prisma.room.findFirst({
      where: { id: roomId, owner_id: ownerId },
      select: { id: true, recordState: true },
    });
    if (!room) {
      throw notFound("Room not found");
    }
    if (room.recordState === "ARCHIVED") {
      throw conflict("Cannot configure utilities for an archived room");
    }

    // Clarification 1: Ignore room-specific electricity rate overrides; electricity always uses PropertyElectricityRate.
    const effectiveUnitRate =
      utilityType === "ELECTRICITY" ? null : (input.unitRate ?? null);
    const effectiveFixedAmount =
      input.billingMode === "FIXED" ? (input.fixedAmount ?? null) : null;

    const saved = await prisma.roomUtilityConfig.upsert({
      where: {
        roomId_utilityType: { roomId, utilityType },
      },
      update: {
        billingMode: input.billingMode,
        unitRate: effectiveUnitRate,
        fixedAmount: effectiveFixedAmount,
      },
      create: {
        roomId,
        utilityType,
        billingMode: input.billingMode,
        unitRate: effectiveUnitRate,
        fixedAmount: effectiveFixedAmount,
      },
    });

    return toConfigRecord(saved);
  },

  async listMeterReadings(filter) {
    const room = await prisma.room.findFirst({
      where: { id: filter.roomId, owner_id: filter.ownerId },
      select: { id: true },
    });
    if (!room) return null;

    const where = {
      roomId: filter.roomId,
      ownerId: filter.ownerId,
      ...(filter.utilityType ? { utilityType: filter.utilityType } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.meterReading.findMany({
        where,
        orderBy: [{ readAt: "desc" }, { createdAt: "desc" }],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.meterReading.count({ where }),
    ]);

    return {
      items: rows.map(toReadingRecord),
      total,
    };
  },

  recordMeterReadingAtomically(
    roomId,
    ownerId,
    actorId,
    data
  ): Promise<MeterReadingRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const room = await tx.room.findFirst({
        where: { id: roomId, owner_id: ownerId },
        select: { id: true, recordState: true },
      });
      if (!room) {
        throw notFound("Room not found");
      }
      if (room.recordState === "ARCHIVED") {
        throw conflict("Cannot record meter reading for an archived room");
      }

      const duplicate = await tx.meterReading.findUnique({
        where: {
          roomId_utilityType_readAt: {
            roomId,
            utilityType: data.utilityType,
            readAt: data.readAt,
          },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw conflict(
          "A meter reading already exists for this room, utility, and timestamp"
        );
      }

      const latest = await tx.meterReading.findFirst({
        where: {
          roomId,
          ownerId,
          utilityType: data.utilityType,
        },
        orderBy: [{ readAt: "desc" }, { createdAt: "desc" }],
      });

      if (latest) {
        if (data.readAt <= latest.readAt) {
          throw badRequest(
            "Meter reading readAt must be strictly after the latest recorded reading"
          );
        }
        if (
          toMilliUnits(data.reading) < toMilliUnits(latest.reading.toFixed(3))
        ) {
          throw badRequest(
            "Meter reading cannot be lower than the previous reading"
          );
        }
      }

      const created = await tx.meterReading.create({
        data: {
          ownerId,
          roomId,
          utilityType: data.utilityType,
          previousReadingId: latest?.id ?? null,
          readAt: data.readAt,
          reading: data.reading,
          recordedById: actorId,
        },
      });

      return toReadingRecord(created);
    });
  },

  async listUtilityCharges(filter) {
    const where = {
      ownerId: filter.ownerId,
      ...(filter.tenancyId ? { tenancyId: filter.tenancyId } : {}),
      ...(filter.roomId ? { roomId: filter.roomId } : {}),
      ...(filter.utilityType ? { utilityType: filter.utilityType } : {}),
      ...(filter.billingYear !== undefined
        ? { billingYear: filter.billingYear }
        : {}),
      ...(filter.billingMonth !== undefined
        ? { billingMonth: filter.billingMonth }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.utilityCharge.findMany({
        where,
        orderBy: [
          { billingYear: "desc" },
          { billingMonth: "desc" },
          { createdAt: "desc" },
        ],
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.utilityCharge.count({ where }),
    ]);

    return {
      items: rows.map(toChargeRecord),
      total,
    };
  },

  createUtilityChargeAtomically(
    ownerId: string,
    input: CreateUtilityChargeInput
  ): Promise<UtilityChargeRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const monthStart = new Date(
        Date.UTC(input.billingYear, input.billingMonth - 1, 1)
      );
      const monthEnd = new Date(
        Date.UTC(input.billingYear, input.billingMonth, 1)
      );

      const [tenancy, room] = await Promise.all([
        tx.tenancy.findFirst({
          where: { id: input.tenancyId, ownerId },
          include: {
            occupancies: {
              where: { roomId: input.roomId },
              select: { startsOn: true, endsOn: true },
            },
          },
        }),
        tx.room.findFirst({
          where: { id: input.roomId, owner_id: ownerId },
          select: { id: true, property_id: true },
        }),
      ]);

      if (!tenancy) throw notFound("Tenancy not found");
      if (!room) throw notFound("Room not found");
      if (tenancy.status === "CANCELLED") {
        throw conflict("Cannot record utility charge for a cancelled tenancy");
      }

      const occupiedRoomInMonth = tenancy.occupancies.some((occ) =>
        intervalsOverlap(
          { start: occ.startsOn, end: occ.endsOn },
          { start: monthStart, end: monthEnd }
        )
      );
      if (!occupiedRoomInMonth) {
        throw conflict(
          "Tenancy did not occupy this room during the specified billing month"
        );
      }

      const duplicate = await tx.utilityCharge.findFirst({
        where: {
          tenancyId: tenancy.id,
          roomId: room.id,
          utilityType: input.utilityType,
          billingYear: input.billingYear,
          billingMonth: input.billingMonth,
        },
        select: { id: true },
      });
      if (duplicate) {
        throw conflict(
          "Utility charge already exists for this tenancy, room, utility, and month"
        );
      }

      const config = await tx.roomUtilityConfig.findUnique({
        where: {
          roomId_utilityType: {
            roomId: room.id,
            utilityType: input.utilityType,
          },
        },
      });
      if (!config || config.billingMode === "DISABLED") {
        throw conflict(
          `${input.utilityType} billing is disabled or not configured for this room`
        );
      }

      let previousReadingStr: string | null = null;
      let currentReadingStr: string | null = null;
      let unitsConsumedStr: string | null = null;
      let unitRateStr: string | null = null;
      let amountStr: string;

      if (config.billingMode === "FIXED") {
        if (!config.fixedAmount) {
          throw badRequest("Fixed utility amount is missing in room config");
        }
        amountStr = config.fixedAmount.toFixed(2);
      } else if (config.billingMode === "MANUAL") {
        if (!input.amount) {
          throw badRequest("amount is required when billingMode is MANUAL");
        }
        amountStr = fromPaise(toPaise(input.amount));
      } else {
        // METERED
        if (!input.currentReadingId) {
          throw badRequest(
            "currentReadingId is required for METERED utility calculation"
          );
        }

        const currentReading = await tx.meterReading.findFirst({
          where: {
            id: input.currentReadingId,
            roomId: room.id,
            ownerId,
            utilityType: input.utilityType,
          },
        });
        if (!currentReading) {
          throw notFound("Current meter reading not found for this room");
        }

        const prevReadingId =
          input.previousReadingId ?? currentReading.previousReadingId;
        if (!prevReadingId) {
          throw badRequest(
            "Previous meter reading is required for METERED utility calculation"
          );
        }

        const previousReading = await tx.meterReading.findFirst({
          where: {
            id: prevReadingId,
            roomId: room.id,
            ownerId,
            utilityType: input.utilityType,
          },
        });
        if (!previousReading) {
          throw notFound("Previous meter reading not found for this room");
        }
        if (currentReading.readAt <= previousReading.readAt) {
          throw badRequest(
            "Current meter reading must be after previous meter reading"
          );
        }

        const currMilli = toMilliUnits(currentReading.reading.toFixed(3));
        const prevMilli = toMilliUnits(previousReading.reading.toFixed(3));
        if (currMilli < prevMilli) {
          throw badRequest(
            "Current reading cannot be less than previous reading"
          );
        }

        const unitsMilli = currMilli - prevMilli;
        let fixedChargeStr = "0.00";

        if (input.utilityType === "ELECTRICITY") {
          // Clarification 1: Effective-dated property-level rate only.
          const effectiveOnOrBefore = new Date(monthEnd.getTime() - 1);
          const propertyRate = await tx.propertyElectricityRate.findFirst({
            where: {
              propertyId: room.property_id,
              ownerId,
              effectiveFrom: { lte: effectiveOnOrBefore },
            },
            orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
          });
          if (!propertyRate) {
            throw badRequest(
              "No effective PropertyElectricityRate configured for this property and billing period"
            );
          }
          unitRateStr = propertyRate.unitRate.toFixed(4);
          fixedChargeStr = propertyRate.fixedCharge.toFixed(2);
        } else {
          if (!config.unitRate) {
            throw badRequest(
              "Water unitRate must be configured on RoomUtilityConfig for METERED water"
            );
          }
          unitRateStr = config.unitRate.toFixed(4);
        }

        const totalPaise = computeMeteredUtilityPaise(
          unitsMilli,
          unitRateStr,
          fixedChargeStr
        );

        previousReadingStr = previousReading.reading.toFixed(3);
        currentReadingStr = currentReading.reading.toFixed(3);
        unitsConsumedStr = fromMilliUnits(unitsMilli);
        amountStr = fromPaise(totalPaise);
      }

      const created = await tx.utilityCharge.create({
        data: {
          tenancyId: tenancy.id,
          ownerId,
          roomId: room.id,
          utilityConfigId: config.id,
          utilityType: input.utilityType,
          billingYear: input.billingYear,
          billingMonth: input.billingMonth,
          billingMode: config.billingMode,
          previousReading: previousReadingStr,
          currentReading: currentReadingStr,
          unitsConsumed: unitsConsumedStr,
          unitRate: unitRateStr,
          amount: amountStr,
        },
      });

      return toChargeRecord(created);
    });
  },
});
