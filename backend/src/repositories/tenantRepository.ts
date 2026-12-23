import { badRequest, conflict, notFound } from "../errors/appError.js";
import type {
  Prisma,
  PrismaClient,
  RecordState,
  UtilityType,
} from "../generated/prisma/client.js";
import type {
  BulkImportTenantResultItem,
  BulkImportTenantsResult,
  CreateTenantRepoData,
  ITenantRepository,
  TenantRecord,
} from "../interfaces/tenant.js";
import {
  computePeakOverlapCount,
  intervalsOverlap,
} from "../utils/intervals.js";
import { fromPaise, toPaise } from "../utils/money.js";
import { buildMobileCandidates } from "../utils/mobile.js";
import { runOwnerSerializedTransaction } from "./quotaHelper.js";
import { revokeAllRefreshSessions } from "./userRepository.js";

const loginUserSelect = {
  id: true,
  name: true,
  email: true,
  mobile_no: true,
  address: true,
  dateOfBirth: true,
  birthYear: true,
  gender: true,
} as const;

const toTenantRecord = (row: {
  id: string;
  user_id: string;
  room_owner_user_id: string;
  portalEnabled: boolean;
  recordState: RecordState;
  aadhaar_address: string | null;
  aadhaar_number: string | null;
  is_aadhaar_verified: boolean;
  aadhaar_image: string | null;
  createdAt: Date;
  updatedAt: Date;
  loginUser: {
    id: string;
    name: string;
    email: string | null;
    mobile_no: string;
    address: string | null;
    dateOfBirth: Date | null;
    birthYear: number | null;
    gender: string | null;
  };
}): TenantRecord => ({
  id: row.id,
  user_id: row.user_id,
  room_owner_user_id: row.room_owner_user_id,
  portalEnabled: row.portalEnabled,
  recordState: row.recordState,
  aadhaar_address: row.aadhaar_address,
  aadhaar_number: row.aadhaar_number,
  is_aadhaar_verified: row.is_aadhaar_verified,
  aadhaar_image: row.aadhaar_image,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  loginUser: {
    id: row.loginUser.id,
    name: row.loginUser.name,
    email: row.loginUser.email,
    mobile_no: row.loginUser.mobile_no,
    address: row.loginUser.address,
    dateOfBirth: row.loginUser.dateOfBirth,
    birthYear: row.loginUser.birthYear,
    gender: row.loginUser.gender,
  },
});

const recordOpeningMeterReadingInTx = async (
  tx: Prisma.TransactionClient,
  input: {
    ownerId: string;
    roomId: string;
    utilityType: UtilityType;
    reading: string;
    readAt: Date;
  }
): Promise<void> => {
  const latest = await tx.meterReading.findFirst({
    where: {
      ownerId: input.ownerId,
      roomId: input.roomId,
      utilityType: input.utilityType,
    },
    orderBy: [{ readAt: "desc" }, { createdAt: "desc" }],
    select: { id: true, readAt: true, reading: true },
  });

  if (latest) {
    if (input.readAt.getTime() <= latest.readAt.getTime()) {
      throw conflict(
        `Opening ${input.utilityType} meter readAt must be strictly after latest reading timestamp`
      );
    }
    if (Number(input.reading) < Number(latest.reading.toFixed(3))) {
      throw badRequest(
        `Opening ${input.utilityType} meter reading cannot be less than previous reading`
      );
    }
  }

  await tx.meterReading.create({
    data: {
      ownerId: input.ownerId,
      roomId: input.roomId,
      utilityType: input.utilityType,
      previousReadingId: latest?.id ?? null,
      readAt: input.readAt,
      reading: input.reading,
      recordedById: input.ownerId,
    },
  });
};

const createTenantInTx = async (
  tx: Prisma.TransactionClient,
  data: CreateTenantRepoData
): Promise<{
  tenant: TenantRecord;
  residency?: BulkImportTenantResultItem;
}> => {
  const user = await tx.user.create({
    data: {
      name: data.name,
      mobile_no: data.mobile_no,
      email: data.email,
      password: data.passwordHash,
      role: "TENANT",
      address: data.address,
      dateOfBirth: data.dateOfBirth,
      birthYear: data.birthYear,
      gender: data.gender,
    },
    select: loginUserSelect,
  });

  const defaultTenantRole = await tx.accessRole.findUnique({
    where: {
      accountRole_name: {
        accountRole: "TENANT",
        name: "TENANT",
      },
    },
    select: { id: true, isActive: true },
  });

  if (defaultTenantRole && defaultTenantRole.isActive) {
    await tx.userRoleAssignment.create({
      data: {
        userId: user.id,
        roleId: defaultTenantRole.id,
      },
    });
  }

  const tenantRow = await tx.tenant.create({
    data: {
      user_id: user.id,
      room_owner_user_id: data.ownerId,
      portalEnabled: data.portalEnabled,
      aadhaar_address: data.aadhaar_address,
      aadhaar_number: data.aadhaar_number,
      aadhaar_image: data.aadhaar_image,
    },
    include: { loginUser: { select: loginUserSelect } },
  });

  const tenant = toTenantRecord(tenantRow);
  const resInput = data.existingResidency;
  if (!resInput) {
    return { tenant };
  }

  const room = resInput.roomId
    ? await tx.room.findFirst({
        where: { id: resInput.roomId, owner_id: data.ownerId },
        select: {
          id: true,
          number: true,
          recordState: true,
          maxResidents: true,
          asked_rent: true,
        },
      })
    : await tx.room.findFirst({
        where: {
          owner_id: data.ownerId,
          ...(resInput.propertyId ? { property_id: resInput.propertyId } : {}),
          ...(resInput.roomNumber ? { number: resInput.roomNumber } : {}),
        },
        select: {
          id: true,
          number: true,
          recordState: true,
          maxResidents: true,
          asked_rent: true,
        },
      });

  if (!room) {
    throw notFound(
      resInput.roomNumber
        ? `Room "${resInput.roomNumber}" not found`
        : "Room not found"
    );
  }
  if (room.recordState !== "ACTIVE") {
    throw conflict(`Cannot assign archived room "${room.number}"`);
  }

  const resolvedRent =
    resInput.monthlyRent ??
    (room.asked_rent ? room.asked_rent.toFixed(2) : undefined);
  if (!resolvedRent) {
    throw badRequest(
      `monthlyRent is required for room "${room.number}" because asked_rent is not set`
    );
  }

  const roomOccupancies = await tx.occupancy.findMany({
    where: { roomId: room.id, ownerId: data.ownerId },
    select: { startsOn: true, endsOn: true },
  });
  const hasOverlap = roomOccupancies.some((occ) =>
    intervalsOverlap(
      { start: occ.startsOn, end: occ.endsOn },
      { start: resInput.startsOn, end: resInput.endsOn }
    )
  );
  if (hasOverlap) {
    throw conflict(
      `Room "${room.number}" is already occupied during the requested dates`
    );
  }

  for (const member of resInput.members) {
    if (member.joinedOn < resInput.startsOn) {
      throw badRequest("Member joinedOn cannot be before tenancy startsOn");
    }
    if (resInput.endsOn && member.joinedOn >= resInput.endsOn) {
      throw badRequest("Member joinedOn must be before tenancy endsOn");
    }
    if (member.leftOn && resInput.endsOn && member.leftOn > resInput.endsOn) {
      throw badRequest("Member leftOn cannot exceed tenancy endsOn");
    }
  }

  if (room.maxResidents !== null) {
    const memberPeak = computePeakOverlapCount(
      resInput.members.map((m) => ({ start: m.joinedOn, end: m.leftOn })),
      resInput.startsOn,
      resInput.endsOn
    );
    if (1 + memberPeak > room.maxResidents) {
      throw conflict(
        `Room "${room.number}" capacity exceeded (${1 + memberPeak}/${room.maxResidents} residents)`
      );
    }
  }

  const tenancy = await tx.tenancy.create({
    data: {
      tenantId: tenant.id,
      ownerId: data.ownerId,
      startsOn: resInput.startsOn,
      endsOn: resInput.endsOn,
      dueDay: resInput.dueDay,
      status: "ACTIVE",
    },
    select: { id: true },
  });

  await tx.rentTerm.create({
    data: {
      tenancyId: tenancy.id,
      monthlyRent: fromPaise(toPaise(resolvedRent)),
      effectiveFrom: resInput.startsOn,
      effectiveTo: resInput.endsOn,
      reason: "Existing tenant onboarding",
    },
  });

  await tx.occupancy.create({
    data: {
      tenancyId: tenancy.id,
      ownerId: data.ownerId,
      roomId: room.id,
      startsOn: resInput.startsOn,
      endsOn: resInput.endsOn,
    },
  });

  if (resInput.members.length > 0) {
    await tx.tenantMember.createMany({
      data: resInput.members.map((m) => ({
        tenancyId: tenancy.id,
        name: m.name,
        mobile: m.mobile,
        email: m.email,
        address: m.address,
        dateOfBirth: m.dateOfBirth,
        birthYear: m.birthYear,
        gender: m.gender,
        aadhaar_address: m.aadhaar_address,
        aadhaar_number: m.aadhaar_number,
        aadhaar_image: m.aadhaar_image,
        relationship: m.relationship,
        joinedOn: m.joinedOn,
        leftOn: m.leftOn,
      })),
    });
  }

  if (resInput.securityDepositAmount) {
    const depAmount = fromPaise(toPaise(resInput.securityDepositAmount));
    const deposit = await tx.securityDeposit.create({
      data: {
        tenancyId: tenancy.id,
        status: "HELD",
      },
      select: { id: true },
    });
    await tx.depositTransaction.create({
      data: {
        depositId: deposit.id,
        type: "RECEIVED",
        amount: depAmount,
        reason: resInput.securityDepositReason ?? "Opening security deposit",
      },
    });
  }

  if (resInput.electricityMeterReading !== undefined) {
    await recordOpeningMeterReadingInTx(tx, {
      ownerId: data.ownerId,
      roomId: room.id,
      utilityType: "ELECTRICITY",
      reading: resInput.electricityMeterReading,
      readAt: resInput.meterReadAt,
    });
  }

  if (resInput.waterMeterReading !== undefined) {
    await recordOpeningMeterReadingInTx(tx, {
      ownerId: data.ownerId,
      roomId: room.id,
      utilityType: "WATER",
      reading: resInput.waterMeterReading,
      readAt: resInput.meterReadAt,
    });
  }

  return {
    tenant,
    residency: {
      tenantId: tenant.id,
      tenancyId: tenancy.id,
      roomId: room.id,
      roomNumber: room.number,
      name: tenant.loginUser.name,
      mobile_no: tenant.loginUser.mobile_no,
      monthlyRent: fromPaise(toPaise(resolvedRent)),
      dueDay: resInput.dueDay,
    },
  };
};

/**
 * Data Access Layer for primary Tenant records and owner-controlled tenant logins.
 */
export const createTenantRepository = (
  prisma: PrismaClient
): ITenantRepository => ({
  async listByOwner(filter: {
    ownerId: string;
    recordState?: RecordState | undefined;
    search?: string | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: TenantRecord[]; total: number }> {
    const search = filter.search?.trim();
    const where = {
      room_owner_user_id: filter.ownerId,
      ...(filter.recordState ? { recordState: filter.recordState } : {}),
      ...(search
        ? {
            loginUser: {
              OR: [
                { name: { contains: search, mode: "insensitive" as const } },
                { mobile_no: { contains: search } },
                { email: { contains: search, mode: "insensitive" as const } },
              ],
            },
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.tenant.findMany({
        where,
        include: { loginUser: { select: loginUserSelect } },
        orderBy: { createdAt: "desc" },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.tenant.count({ where }),
    ]);

    return {
      items: rows.map(toTenantRecord),
      total,
    };
  },

  async findByIdForOwner(
    tenantId: string,
    ownerId: string
  ): Promise<TenantRecord | null> {
    const row = await prisma.tenant.findFirst({
      where: { id: tenantId, room_owner_user_id: ownerId },
      include: { loginUser: { select: loginUserSelect } },
    });
    return row ? toTenantRecord(row) : null;
  },

  async existsUserByEmailOrMobile(
    email: string | null | undefined,
    mobile_no: string | undefined,
    excludeUserId?: string
  ): Promise<{ emailExists: boolean; mobileExists: boolean }> {
    const normalizedEmail = email?.trim().toLowerCase();
    const orFilters: Array<{ email?: string; mobile_no?: string }> = [];
    const mobileForms = mobile_no ? buildMobileCandidates(mobile_no) : [];
    for (const form of mobileForms) orFilters.push({ mobile_no: form });
    if (normalizedEmail) orFilters.push({ email: normalizedEmail });

    if (orFilters.length === 0) {
      return { emailExists: false, mobileExists: false };
    }

    const existing = await prisma.user.findMany({
      where: {
        OR: orFilters,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { email: true, mobile_no: true },
    });

    return {
      emailExists: normalizedEmail
        ? existing.some((u) => u.email?.toLowerCase() === normalizedEmail)
        : false,
      mobileExists: existing.some((u) => mobileForms.includes(u.mobile_no)),
    };
  },

  createWithLogin(data: CreateTenantRepoData): Promise<TenantRecord> {
    if (!data.existingResidency) {
      return prisma.$transaction(async (tx) => {
        const { tenant } = await createTenantInTx(tx, data);
        return tenant;
      });
    }

    return runOwnerSerializedTransaction(prisma, data.ownerId, async (tx) => {
      const { tenant } = await createTenantInTx(tx, data);
      return tenant;
    });
  },

  bulkImportWithResidency(
    ownerId: string,
    items: CreateTenantRepoData[]
  ): Promise<BulkImportTenantsResult> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const results: BulkImportTenantResultItem[] = [];
      for (const item of items) {
        const { residency } = await createTenantInTx(tx, item);
        if (residency) {
          results.push(residency);
        }
      }
      return {
        importedCount: results.length,
        items: results,
      };
    });
  },

  updateForOwner(
    tenantId: string,
    ownerId: string,
    data: {
      name?: string | undefined;
      mobile_no?: string | undefined;
      email?: string | null | undefined;
      address?: string | null | undefined;
      dateOfBirth?: Date | null | undefined;
      birthYear?: number | null | undefined;
      gender?: string | null | undefined;
      aadhaar_address?: string | null | undefined;
      aadhaar_number?: string | null | undefined;
      aadhaar_image?: string | null | undefined;
      is_aadhaar_verified?: boolean | undefined;
    }
  ): Promise<TenantRecord> {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.tenant.findFirst({
        where: { id: tenantId, room_owner_user_id: ownerId },
        select: { id: true, user_id: true, recordState: true },
      });
      if (!existing) {
        throw notFound("Tenant not found");
      }
      if (existing.recordState === "ARCHIVED") {
        throw conflict("Archived tenant cannot be updated");
      }

      const hasUserUpdates =
        data.name !== undefined ||
        data.mobile_no !== undefined ||
        data.email !== undefined ||
        data.address !== undefined ||
        data.dateOfBirth !== undefined ||
        data.birthYear !== undefined ||
        data.gender !== undefined;

      if (hasUserUpdates) {
        await tx.user.update({
          where: { id: existing.user_id },
          data: {
            ...(data.name !== undefined ? { name: data.name } : {}),
            ...(data.mobile_no !== undefined
              ? { mobile_no: data.mobile_no }
              : {}),
            ...(data.email !== undefined ? { email: data.email } : {}),
            ...(data.address !== undefined ? { address: data.address } : {}),
            ...(data.dateOfBirth !== undefined
              ? { dateOfBirth: data.dateOfBirth }
              : {}),
            ...(data.birthYear !== undefined
              ? { birthYear: data.birthYear }
              : {}),
            ...(data.gender !== undefined ? { gender: data.gender } : {}),
          },
        });
      }

      const updated = await tx.tenant.update({
        where: { id: existing.id },
        data: {
          ...(data.aadhaar_address !== undefined
            ? { aadhaar_address: data.aadhaar_address }
            : {}),
          ...(data.aadhaar_number !== undefined
            ? { aadhaar_number: data.aadhaar_number }
            : {}),
          ...(data.aadhaar_image !== undefined
            ? { aadhaar_image: data.aadhaar_image }
            : {}),
          ...(data.is_aadhaar_verified !== undefined
            ? { is_aadhaar_verified: data.is_aadhaar_verified }
            : {}),
        },
        include: { loginUser: { select: loginUserSelect } },
      });

      return toTenantRecord(updated);
    });
  },

  updateLoginForOwner(
    tenantId: string,
    ownerId: string,
    data: {
      portalEnabled?: boolean | undefined;
      passwordHash?: string | undefined;
    }
  ): Promise<TenantRecord> {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.tenant.findFirst({
        where: { id: tenantId, room_owner_user_id: ownerId },
        select: { id: true, user_id: true, recordState: true },
      });
      if (!existing) {
        throw notFound("Tenant not found");
      }
      if (existing.recordState === "ARCHIVED" && data.portalEnabled === true) {
        throw conflict("Cannot enable portal for an archived tenant");
      }

      if (data.passwordHash !== undefined) {
        await tx.user.update({
          where: { id: existing.user_id },
          data: { password: data.passwordHash },
        });
        await revokeAllRefreshSessions(tx, existing.user_id);
      }

      const updated = await tx.tenant.update({
        where: { id: existing.id },
        data: {
          ...(data.portalEnabled !== undefined
            ? { portalEnabled: data.portalEnabled }
            : {}),
        },
        include: { loginUser: { select: loginUserSelect } },
      });

      return toTenantRecord(updated);
    });
  },

  archiveForOwner(tenantId: string, ownerId: string): Promise<TenantRecord> {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.tenant.findFirst({
        where: { id: tenantId, room_owner_user_id: ownerId },
        select: { id: true, recordState: true },
      });
      if (!existing) {
        throw notFound("Tenant not found");
      }
      if (existing.recordState === "ARCHIVED") {
        throw conflict("Tenant is already archived");
      }

      const activeTenancy = await tx.tenancy.findFirst({
        where: { tenantId: existing.id, ownerId, status: "ACTIVE" },
        select: { id: true },
      });
      if (activeTenancy) {
        throw conflict("Cannot archive tenant with an active tenancy");
      }

      const updated = await tx.tenant.update({
        where: { id: existing.id },
        data: {
          recordState: "ARCHIVED",
          portalEnabled: false,
        },
        include: { loginUser: { select: loginUserSelect } },
      });

      return toTenantRecord(updated);
    });
  },

  async isPortalActiveForUser(userId: string): Promise<boolean> {
    const tenant = await prisma.tenant.findUnique({
      where: { user_id: userId },
      select: { portalEnabled: true, recordState: true },
    });
    return Boolean(
      tenant && tenant.portalEnabled && tenant.recordState === "ACTIVE"
    );
  },
});
