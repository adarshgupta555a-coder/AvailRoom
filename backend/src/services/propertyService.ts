import { notFound } from "../errors/appError.js";
import type { RecordState } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  CreateElectricityRateInput,
  CreatePropertyInput,
  IPropertyRepository,
  IPropertyService,
  PropertyElectricityRateRecord,
  PropertyRecord,
  PropertyWithStats,
  UpdatePropertyInput,
} from "../interfaces/property.js";
import { getBusinessDateUtc } from "../repositories/quotaHelper.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface PropertyServiceDeps {
  propertyRepo: IPropertyRepository;
  auditService: IAuditService;
}

/**
 * Business service for owner-scoped properties and property electricity rate history.
 */
export const createPropertyService = (
  deps: PropertyServiceDeps
): IPropertyService => ({
  async listProperties(
    ownerId: string,
    query: {
      recordState?: RecordState | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const asOfDate = getBusinessDateUtc();
    const { items, total } = await deps.propertyRepo.listByOwner({
      ownerId,
      recordState: query.recordState,
      skip: pagination.skip,
      take: pagination.limit,
      asOfDate,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async getProperty(
    ownerId: string,
    propertyId: string
  ): Promise<PropertyWithStats> {
    const property = await deps.propertyRepo.findByIdForOwner(
      propertyId,
      ownerId,
      getBusinessDateUtc()
    );
    if (!property) {
      throw notFound("Property not found");
    }
    return property;
  },

  async createProperty(
    ownerId: string,
    input: CreatePropertyInput
  ): Promise<PropertyRecord> {
    const created = await deps.propertyRepo.createWithQuotaCheck(
      ownerId,
      input
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "PROPERTY",
      entityId: created.id,
      newValues: {
        name: created.name,
        addressLine1: created.addressLine1,
        city: created.city,
      },
    });

    return created;
  },

  async updateProperty(
    ownerId: string,
    propertyId: string,
    input: UpdatePropertyInput
  ): Promise<PropertyRecord> {
    const before = await deps.propertyRepo.findByIdForOwner(
      propertyId,
      ownerId,
      getBusinessDateUtc()
    );
    if (!before) {
      throw notFound("Property not found");
    }

    const updated = await deps.propertyRepo.updateForOwner(
      propertyId,
      ownerId,
      input
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "PROPERTY",
      entityId: updated.id,
      oldValues: {
        name: before.name,
        addressLine1: before.addressLine1,
        city: before.city,
      },
      newValues: {
        name: updated.name,
        addressLine1: updated.addressLine1,
        city: updated.city,
      },
    });

    return updated;
  },

  async archiveProperty(
    ownerId: string,
    propertyId: string
  ): Promise<PropertyRecord> {
    const archived = await deps.propertyRepo.archiveForOwner(
      propertyId,
      ownerId,
      getBusinessDateUtc()
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "PROPERTY",
      entityId: archived.id,
      oldValues: { recordState: "ACTIVE" },
      newValues: { recordState: "ARCHIVED" },
    });

    return archived;
  },

  async listElectricityRates(
    ownerId: string,
    propertyId: string
  ): Promise<{
    rates: PropertyElectricityRateRecord[];
    currentRate: PropertyElectricityRateRecord | null;
  }> {
    const rates = await deps.propertyRepo.listElectricityRates(
      propertyId,
      ownerId
    );
    if (!rates) {
      throw notFound("Property not found");
    }

    const today = getBusinessDateUtc();
    const currentRate =
      rates.find((rate) => rate.effectiveFrom <= today) ?? null;

    return { rates, currentRate };
  },

  async addElectricityRate(
    ownerId: string,
    propertyId: string,
    input: CreateElectricityRateInput
  ): Promise<PropertyElectricityRateRecord> {
    const effectiveFrom = new Date(`${input.effectiveFrom}T00:00:00.000Z`);
    const created = await deps.propertyRepo.createElectricityRate(
      propertyId,
      ownerId,
      {
        effectiveFrom,
        unitRate: input.unitRate,
        fixedCharge: input.fixedCharge,
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "PROPERTY_ELECTRICITY_RATE",
      entityId: created.id,
      newValues: {
        propertyId,
        effectiveFrom: input.effectiveFrom,
        unitRate: created.unitRate,
        fixedCharge: created.fixedCharge,
      },
    });

    return created;
  },
});
