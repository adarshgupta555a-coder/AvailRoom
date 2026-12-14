import { badRequest, notFound } from "../errors/appError.js";
import type { UtilityType } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  CreateUtilityChargeInput,
  IUtilityRepository,
  IUtilityService,
  MeterReadingRecord,
  RecordMeterReadingInput,
  RoomUtilityConfigRecord,
  UpsertUtilityConfigInput,
  UtilityChargeRecord,
} from "../interfaces/utility.js";
import { parseUtcDate } from "../utils/intervals.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface UtilityServiceDeps {
  utilityRepo: IUtilityRepository;
  auditService: IAuditService;
}

const parseReadAt = (value: string): Date => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return parseUtcDate(value);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw badRequest("readAt must be a valid ISO date or datetime");
  }
  return parsed;
};

/**
 * Business service for room utility configurations, meter readings, and immutable billing snapshots.
 */
export const createUtilityService = (
  deps: UtilityServiceDeps
): IUtilityService => ({
  async listRoomConfigs(
    ownerId: string,
    roomId: string
  ): Promise<RoomUtilityConfigRecord[]> {
    const configs = await deps.utilityRepo.listConfigsByRoom(roomId, ownerId);
    if (!configs) {
      throw notFound("Room not found");
    }
    return configs;
  },

  async upsertRoomConfig(
    ownerId: string,
    roomId: string,
    utilityType: UtilityType,
    input: UpsertUtilityConfigInput
  ): Promise<RoomUtilityConfigRecord> {
    // Confirmed decision: electricity always uses effective-dated property-level rates;
    // ignore any room-specific electricity unitRate overrides.
    const normalizedInput: UpsertUtilityConfigInput = {
      billingMode: input.billingMode,
      unitRate:
        utilityType === "ELECTRICITY"
          ? null
          : input.billingMode === "METERED"
            ? (input.unitRate ?? null)
            : null,
      fixedAmount:
        input.billingMode === "FIXED" ? (input.fixedAmount ?? null) : null,
    };

    const config = await deps.utilityRepo.upsertConfigForRoom(
      roomId,
      ownerId,
      utilityType,
      normalizedInput
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "ROOM_UTILITY_CONFIG",
      entityId: config.id,
      newValues: {
        roomId: config.roomId,
        utilityType: config.utilityType,
        billingMode: config.billingMode,
        unitRate: config.unitRate,
        fixedAmount: config.fixedAmount,
      },
    });

    return config;
  },

  async listMeterReadings(
    ownerId: string,
    roomId: string,
    query: {
      utilityType?: UtilityType | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const result = await deps.utilityRepo.listMeterReadings({
      roomId,
      ownerId,
      utilityType: query.utilityType,
      skip: pagination.skip,
      take: pagination.limit,
    });
    if (!result) {
      throw notFound("Room not found");
    }
    return {
      items: result.items,
      meta: buildPaginationMeta(result.total, pagination),
    };
  },

  async recordMeterReading(
    ownerId: string,
    actorId: string,
    roomId: string,
    input: RecordMeterReadingInput
  ): Promise<MeterReadingRecord> {
    const readAt = parseReadAt(input.readAt);
    const created = await deps.utilityRepo.recordMeterReadingAtomically(
      roomId,
      ownerId,
      actorId,
      {
        utilityType: input.utilityType,
        reading: input.reading,
        readAt,
      }
    );

    await deps.auditService.record({
      actorId,
      action: "CREATE",
      entityType: "METER_READING",
      entityId: created.id,
      newValues: {
        roomId: created.roomId,
        utilityType: created.utilityType,
        reading: created.reading,
        readAt: created.readAt.toISOString(),
        previousReadingId: created.previousReadingId,
      },
    });

    return created;
  },

  async listUtilityCharges(
    ownerId: string,
    query: {
      tenancyId?: string | undefined;
      roomId?: string | undefined;
      utilityType?: UtilityType | undefined;
      billingYear?: number | undefined;
      billingMonth?: number | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const { items, total } = await deps.utilityRepo.listUtilityCharges({
      ownerId,
      tenancyId: query.tenancyId,
      roomId: query.roomId,
      utilityType: query.utilityType,
      billingYear: query.billingYear,
      billingMonth: query.billingMonth,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async createUtilityCharge(
    ownerId: string,
    input: CreateUtilityChargeInput
  ): Promise<UtilityChargeRecord> {
    const created = await deps.utilityRepo.createUtilityChargeAtomically(
      ownerId,
      input
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "UTILITY_CHARGE",
      entityId: created.id,
      newValues: {
        tenancyId: created.tenancyId,
        roomId: created.roomId,
        utilityType: created.utilityType,
        billingYear: created.billingYear,
        billingMonth: created.billingMonth,
        billingMode: created.billingMode,
        unitsConsumed: created.unitsConsumed,
        unitRate: created.unitRate,
        amount: created.amount,
      },
    });

    return created;
  },
});
