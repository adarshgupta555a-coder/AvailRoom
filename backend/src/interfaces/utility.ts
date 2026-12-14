import type {
  UtilityBillingMode,
  UtilityType,
} from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface RoomUtilityConfigRecord {
  id: string;
  roomId: string;
  utilityType: UtilityType;
  billingMode: UtilityBillingMode;
  unitRate: string | null;
  fixedAmount: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MeterReadingRecord {
  id: string;
  ownerId: string;
  roomId: string;
  utilityType: UtilityType;
  previousReadingId: string | null;
  readAt: Date;
  reading: string;
  recordedById: string;
  createdAt: Date;
}

export interface UtilityChargeRecord {
  id: string;
  tenancyId: string;
  ownerId: string;
  roomId: string;
  utilityConfigId: string;
  utilityType: UtilityType;
  billingYear: number;
  billingMonth: number;
  billingMode: UtilityBillingMode;
  previousReading: string | null;
  currentReading: string | null;
  unitsConsumed: string | null;
  unitRate: string | null;
  amount: string;
  createdAt: Date;
}

export interface UpsertUtilityConfigInput {
  billingMode: UtilityBillingMode;
  unitRate?: string | null | undefined;
  fixedAmount?: string | null | undefined;
}

export interface RecordMeterReadingInput {
  utilityType: UtilityType;
  reading: string;
  readAt: string;
}

export interface CreateUtilityChargeInput {
  tenancyId: string;
  roomId: string;
  utilityType: UtilityType;
  billingYear: number;
  billingMonth: number;
  previousReadingId?: string | undefined;
  currentReadingId?: string | undefined;
  amount?: string | undefined;
}

export interface IUtilityRepository {
  listConfigsByRoom(
    roomId: string,
    ownerId: string
  ): Promise<RoomUtilityConfigRecord[] | null>;
  upsertConfigForRoom(
    roomId: string,
    ownerId: string,
    utilityType: UtilityType,
    input: UpsertUtilityConfigInput
  ): Promise<RoomUtilityConfigRecord>;
  listMeterReadings(filter: {
    roomId: string;
    ownerId: string;
    utilityType?: UtilityType | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: MeterReadingRecord[]; total: number } | null>;
  recordMeterReadingAtomically(
    roomId: string,
    ownerId: string,
    actorId: string,
    data: { utilityType: UtilityType; reading: string; readAt: Date }
  ): Promise<MeterReadingRecord>;
  listUtilityCharges(filter: {
    ownerId: string;
    tenancyId?: string | undefined;
    roomId?: string | undefined;
    utilityType?: UtilityType | undefined;
    billingYear?: number | undefined;
    billingMonth?: number | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: UtilityChargeRecord[]; total: number }>;
  createUtilityChargeAtomically(
    ownerId: string,
    input: CreateUtilityChargeInput
  ): Promise<UtilityChargeRecord>;
}

export interface IUtilityService {
  listRoomConfigs(
    ownerId: string,
    roomId: string
  ): Promise<RoomUtilityConfigRecord[]>;
  upsertRoomConfig(
    ownerId: string,
    roomId: string,
    utilityType: UtilityType,
    input: UpsertUtilityConfigInput
  ): Promise<RoomUtilityConfigRecord>;
  listMeterReadings(
    ownerId: string,
    roomId: string,
    query: {
      utilityType?: UtilityType | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: MeterReadingRecord[]; meta: PaginationMeta }>;
  recordMeterReading(
    ownerId: string,
    actorId: string,
    roomId: string,
    input: RecordMeterReadingInput
  ): Promise<MeterReadingRecord>;
  listUtilityCharges(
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
  ): Promise<{ items: UtilityChargeRecord[]; meta: PaginationMeta }>;
  createUtilityCharge(
    ownerId: string,
    input: CreateUtilityChargeInput
  ): Promise<UtilityChargeRecord>;
}
