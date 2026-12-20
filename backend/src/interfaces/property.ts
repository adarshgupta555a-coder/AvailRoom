import type { RecordState } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface PropertyRecord {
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
}

export interface PropertyWithStats extends PropertyRecord {
  activeRoomCount: number;
  occupiedRoomCount: number;
}

export interface PropertyElectricityRateRecord {
  id: string;
  ownerId: string;
  propertyId: string;
  effectiveFrom: Date;
  unitRate: string;
  fixedCharge: string;
  createdAt: Date;
}

export interface CreatePropertyInput {
  name: string;
  addressLine1: string;
  addressLine2?: string | null | undefined;
  address?: string | null | undefined;
  city?: string | null | undefined;
  state?: string | null | undefined;
  postalCode?: string | null | undefined;
  imageUrl?: string | null | undefined;
}

export interface UpdatePropertyInput {
  name?: string | undefined;
  addressLine1?: string | undefined;
  addressLine2?: string | null | undefined;
  address?: string | null | undefined;
  city?: string | null | undefined;
  state?: string | null | undefined;
  postalCode?: string | null | undefined;
  imageUrl?: string | null | undefined;
}

export interface CreateElectricityRateInput {
  effectiveFrom: string;
  unitRate: string;
  fixedCharge: string;
}

export interface IPropertyRepository {
  listByOwner(filter: {
    ownerId: string;
    recordState?: RecordState | undefined;
    skip: number;
    take: number;
    asOfDate: Date;
  }): Promise<{ items: PropertyWithStats[]; total: number }>;
  findByIdForOwner(
    propertyId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<PropertyWithStats | null>;
  createWithQuotaCheck(
    ownerId: string,
    input: CreatePropertyInput
  ): Promise<PropertyRecord>;
  updateForOwner(
    propertyId: string,
    ownerId: string,
    input: UpdatePropertyInput
  ): Promise<PropertyRecord>;
  archiveForOwner(
    propertyId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<PropertyRecord>;
  listElectricityRates(
    propertyId: string,
    ownerId: string
  ): Promise<PropertyElectricityRateRecord[] | null>;
  createElectricityRate(
    propertyId: string,
    ownerId: string,
    input: { effectiveFrom: Date; unitRate: string; fixedCharge: string }
  ): Promise<PropertyElectricityRateRecord>;
}

export interface IPropertyService {
  listProperties(
    ownerId: string,
    query: {
      recordState?: RecordState | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: PropertyWithStats[]; meta: PaginationMeta }>;
  getProperty(ownerId: string, propertyId: string): Promise<PropertyWithStats>;
  createProperty(
    ownerId: string,
    input: CreatePropertyInput
  ): Promise<PropertyRecord>;
  updateProperty(
    ownerId: string,
    propertyId: string,
    input: UpdatePropertyInput
  ): Promise<PropertyRecord>;
  archiveProperty(ownerId: string, propertyId: string): Promise<PropertyRecord>;
  listElectricityRates(
    ownerId: string,
    propertyId: string
  ): Promise<{
    rates: PropertyElectricityRateRecord[];
    currentRate: PropertyElectricityRateRecord | null;
  }>;
  addElectricityRate(
    ownerId: string,
    propertyId: string,
    input: CreateElectricityRateInput
  ): Promise<PropertyElectricityRateRecord>;
}
