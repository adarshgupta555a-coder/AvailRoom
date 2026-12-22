import { randomBytes } from "node:crypto";
import { badRequest, conflict, notFound } from "../errors/appError.js";
import type { RecordState } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type { PasswordHasher } from "../interfaces/security.js";
import type { InitialMemberInput } from "../interfaces/tenancy.js";
import type {
  BulkImportTenantsInput,
  BulkImportTenantsResult,
  CreateTenantInput,
  ExistingResidencyRepoData,
  ITenantRepository,
  ITenantService,
  TenantRecord,
  UpdateTenantInput,
  UpdateTenantLoginInput,
} from "../interfaces/tenant.js";
import { parseUtcDate } from "../utils/intervals.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

const buildExistingResidencyRepoData = (input: {
  roomId?: string | undefined;
  propertyId?: string | undefined;
  roomNumber?: string | undefined;
  startsOn: string;
  endsOn?: string | null | undefined;
  monthlyRent?: string | undefined;
  dueDay?: number | null | undefined;
  securityDepositAmount?: string | undefined;
  securityDepositReason?: string | undefined;
  electricityMeterReading?: string | undefined;
  waterMeterReading?: string | undefined;
  meterReadAt?: string | undefined;
  members?: InitialMemberInput[] | undefined;
}): ExistingResidencyRepoData => {
  const startsOn = parseUtcDate(input.startsOn);
  const endsOn = input.endsOn ? parseUtcDate(input.endsOn) : null;
  const meterReadAt = input.meterReadAt
    ? /^\d{4}-\d{2}-\d{2}$/.test(input.meterReadAt)
      ? parseUtcDate(input.meterReadAt)
      : new Date(input.meterReadAt)
    : startsOn;

  return {
    roomId: input.roomId,
    propertyId: input.propertyId,
    roomNumber: input.roomNumber,
    startsOn,
    endsOn,
    monthlyRent: input.monthlyRent,
    dueDay: input.dueDay ?? null,
    securityDepositAmount: input.securityDepositAmount,
    securityDepositReason: input.securityDepositReason,
    electricityMeterReading: input.electricityMeterReading,
    waterMeterReading: input.waterMeterReading,
    meterReadAt,
    members: (input.members ?? []).map((m) => ({
      name: m.name,
      mobile: m.mobile ?? null,
      email: m.email ?? null,
      address: m.address ?? null,
      dateOfBirth: m.dateOfBirth ? parseUtcDate(m.dateOfBirth) : null,
      birthYear: m.birthYear ?? null,
      gender: m.gender ?? null,
      aadhaar_address: m.aadhaar_address ?? null,
      aadhaar_number: m.aadhaar_number ?? null,
      aadhaar_image: m.aadhaar_image ?? null,
      relationship: m.relationship ?? null,
      joinedOn: m.joinedOn ? parseUtcDate(m.joinedOn) : startsOn,
      leftOn: m.leftOn ? parseUtcDate(m.leftOn) : null,
    })),
  };
};

export interface TenantServiceDeps {
  tenantRepo: ITenantRepository;
  passwordHasher: PasswordHasher;
  auditService: IAuditService;
}

/**
 * Business service for primary tenant profiles and owner-controlled tenant portal access.
 */
export const createTenantService = (
  deps: TenantServiceDeps
): ITenantService => ({
  async listTenants(
    ownerId: string,
    query: {
      recordState?: RecordState | undefined;
      search?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const { items, total } = await deps.tenantRepo.listByOwner({
      ownerId,
      recordState: query.recordState,
      search: query.search,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async getTenant(ownerId: string, tenantId: string): Promise<TenantRecord> {
    const tenant = await deps.tenantRepo.findByIdForOwner(tenantId, ownerId);
    if (!tenant) {
      throw notFound("Tenant not found");
    }
    return tenant;
  },

  async createTenant(
    ownerId: string,
    input: CreateTenantInput
  ): Promise<TenantRecord> {
    const existing = await deps.tenantRepo.existsUserByEmailOrMobile(
      input.email ?? null,
      input.mobile_no
    );
    if (existing.mobileExists) {
      throw conflict("Mobile number is already registered");
    }
    if (existing.emailExists) {
      throw conflict("Email is already registered");
    }

    const rawPassword = input.password ?? randomBytes(32).toString("hex");
    const passwordHash = await deps.passwordHasher.hash(rawPassword);

    if (input.isExistingTenant && !input.startsOn) {
      throw badRequest("startsOn is required when isExistingTenant is true");
    }

    const existingResidency =
      input.isExistingTenant && input.startsOn
        ? buildExistingResidencyRepoData({
            roomId: input.roomId,
            propertyId: input.propertyId,
            roomNumber: input.roomNumber,
            startsOn: input.startsOn,
            endsOn: input.endsOn,
            monthlyRent: input.monthlyRent,
            dueDay: input.dueDay,
            securityDepositAmount: input.securityDepositAmount,
            securityDepositReason: input.securityDepositReason,
            electricityMeterReading: input.electricityMeterReading,
            waterMeterReading: input.waterMeterReading,
            meterReadAt: input.meterReadAt,
            members: input.members,
          })
        : undefined;

    const created = await deps.tenantRepo.createWithLogin({
      ownerId,
      name: input.name,
      mobile_no: input.mobile_no,
      email: input.email ?? null,
      passwordHash,
      portalEnabled: input.portalEnabled,
      address: input.address ?? null,
      dateOfBirth: input.dateOfBirth ? parseUtcDate(input.dateOfBirth) : null,
      birthYear: input.birthYear ?? null,
      gender: input.gender ?? null,
      aadhaar_address: input.aadhaar_address ?? null,
      aadhaar_number: input.aadhaar_number ?? null,
      aadhaar_image: input.aadhaar_image ?? null,
      ...(existingResidency ? { existingResidency } : {}),
    });

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "TENANT",
      entityId: created.id,
      newValues: {
        name: created.loginUser.name,
        mobile_no: created.loginUser.mobile_no,
        portalEnabled: created.portalEnabled,
        isExistingTenant: Boolean(input.isExistingTenant),
      },
    });

    return created;
  },

  async updateTenant(
    ownerId: string,
    tenantId: string,
    input: UpdateTenantInput
  ): Promise<TenantRecord> {
    const existing = await deps.tenantRepo.findByIdForOwner(tenantId, ownerId);
    if (!existing) {
      throw notFound("Tenant not found");
    }

    if (input.email !== undefined || input.mobile_no !== undefined) {
      const conflicts = await deps.tenantRepo.existsUserByEmailOrMobile(
        input.email,
        input.mobile_no,
        existing.user_id
      );
      if (conflicts.mobileExists) {
        throw conflict("Mobile number is already registered");
      }
      if (conflicts.emailExists) {
        throw conflict("Email is already registered");
      }
    }

    const updated = await deps.tenantRepo.updateForOwner(tenantId, ownerId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.mobile_no !== undefined ? { mobile_no: input.mobile_no } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.dateOfBirth !== undefined
        ? {
            dateOfBirth: input.dateOfBirth
              ? parseUtcDate(input.dateOfBirth)
              : null,
          }
        : {}),
      ...(input.birthYear !== undefined ? { birthYear: input.birthYear } : {}),
      ...(input.gender !== undefined ? { gender: input.gender } : {}),
      ...(input.aadhaar_address !== undefined
        ? { aadhaar_address: input.aadhaar_address }
        : {}),
      ...(input.aadhaar_number !== undefined
        ? { aadhaar_number: input.aadhaar_number }
        : {}),
      ...(input.aadhaar_image !== undefined
        ? { aadhaar_image: input.aadhaar_image }
        : {}),
      ...(input.is_aadhaar_verified !== undefined
        ? { is_aadhaar_verified: input.is_aadhaar_verified }
        : {}),
    });

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "TENANT",
      entityId: updated.id,
      oldValues: {
        name: existing.loginUser.name,
        mobile_no: existing.loginUser.mobile_no,
        email: existing.loginUser.email,
      },
      newValues: {
        name: updated.loginUser.name,
        mobile_no: updated.loginUser.mobile_no,
        email: updated.loginUser.email,
      },
    });

    return updated;
  },

  async updateTenantLogin(
    ownerId: string,
    tenantId: string,
    input: UpdateTenantLoginInput
  ): Promise<TenantRecord> {
    const before = await deps.tenantRepo.findByIdForOwner(tenantId, ownerId);
    if (!before) {
      throw notFound("Tenant not found");
    }

    const passwordHash =
      input.password !== undefined
        ? await deps.passwordHasher.hash(input.password)
        : undefined;

    const updated = await deps.tenantRepo.updateLoginForOwner(
      tenantId,
      ownerId,
      {
        portalEnabled: input.portalEnabled,
        passwordHash,
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "TENANT_PORTAL",
      entityId: updated.id,
      oldValues: { portalEnabled: before.portalEnabled },
      newValues: {
        portalEnabled: updated.portalEnabled,
        passwordUpdated: passwordHash !== undefined,
      },
    });

    return updated;
  },

  async archiveTenant(
    ownerId: string,
    tenantId: string
  ): Promise<TenantRecord> {
    if (!deps.tenantRepo.archiveForOwner) {
      throw notFound("Tenant archive is not supported");
    }
    const archived = await deps.tenantRepo.archiveForOwner(tenantId, ownerId);

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "TENANT",
      entityId: archived.id,
      oldValues: { recordState: "ACTIVE" },
      newValues: {
        recordState: archived.recordState,
        portalEnabled: archived.portalEnabled,
      },
      reason: "Tenant archived and portal login revoked",
    });

    return archived;
  },

  async bulkImportTenants(
    ownerId: string,
    input: BulkImportTenantsInput
  ): Promise<BulkImportTenantsResult> {
    if (!deps.tenantRepo.bulkImportWithResidency) {
      throw notFound("Bulk tenant import is not supported");
    }

    for (const item of input.tenants) {
      const existing = await deps.tenantRepo.existsUserByEmailOrMobile(
        item.email ?? null,
        item.mobile_no
      );
      if (existing.mobileExists) {
        throw conflict(
          `Mobile number "${item.mobile_no}" is already registered`
        );
      }
      if (existing.emailExists) {
        throw conflict(`Email "${item.email}" is already registered`);
      }
    }

    const repoItems = await Promise.all(
      input.tenants.map(async (item) => {
        const rawPassword = item.password ?? randomBytes(32).toString("hex");
        const passwordHash = await deps.passwordHasher.hash(rawPassword);

        return {
          ownerId,
          name: item.name,
          mobile_no: item.mobile_no,
          email: item.email ?? null,
          passwordHash,
          portalEnabled: item.portalEnabled,
          address: item.address ?? null,
          dateOfBirth: item.dateOfBirth ? parseUtcDate(item.dateOfBirth) : null,
          birthYear: item.birthYear ?? null,
          gender: item.gender ?? null,
          aadhaar_address: item.aadhaar_address ?? null,
          aadhaar_number: item.aadhaar_number ?? null,
          aadhaar_image: item.aadhaar_image ?? null,
          existingResidency: buildExistingResidencyRepoData({
            roomId: item.roomId,
            propertyId: item.propertyId ?? input.propertyId,
            roomNumber: item.roomNumber,
            startsOn: item.startsOn,
            endsOn: item.endsOn,
            monthlyRent: item.monthlyRent,
            dueDay: item.dueDay,
            securityDepositAmount: item.securityDepositAmount,
            securityDepositReason: item.securityDepositReason,
            electricityMeterReading: item.electricityMeterReading,
            waterMeterReading: item.waterMeterReading,
            meterReadAt: item.meterReadAt,
            members: item.members,
          }),
        };
      })
    );

    const result = await deps.tenantRepo.bulkImportWithResidency(
      ownerId,
      repoItems
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "TENANT_BULK_IMPORT",
      entityId: ownerId,
      newValues: {
        importedCount: result.importedCount,
        tenancyIds: result.items.map((i) => i.tenancyId),
      },
    });

    return result;
  },
});
