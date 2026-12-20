import { conflict, notFound } from "../errors/appError.js";
import type { PrismaClient, RecordState } from "../generated/prisma/client.js";
import type {
  CreateTenantRepoData,
  ITenantRepository,
  TenantRecord,
} from "../interfaces/tenant.js";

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
    if (mobile_no) orFilters.push({ mobile_no });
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
      mobileExists: mobile_no
        ? existing.some((u) => u.mobile_no === mobile_no)
        : false,
    };
  },

  createWithLogin(data: CreateTenantRepoData): Promise<TenantRecord> {
    return prisma.$transaction(async (tx) => {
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

      const tenant = await tx.tenant.create({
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

      return toTenantRecord(tenant);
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
