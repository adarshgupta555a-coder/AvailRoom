import { internalError } from "../errors/appError.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type {
  CreateOwnerUserData,
  IUserRepository,
  PublicUser,
  UserWithAuthRecord,
} from "../interfaces/auth.js";

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  mobile_no: true,
  role: true,
  createdAt: true,
} as const;

/**
 * Data Access Layer for User identity and owner onboarding persistence.
 */
export const createUserRepository = (
  prisma: PrismaClient
): IUserRepository => ({
  findById(id: string): Promise<PublicUser | null> {
    return prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
  },

  findAuthByIdentifier(identifier: string): Promise<UserWithAuthRecord | null> {
    const normalized = identifier.trim();
    const isEmail = normalized.includes("@");

    return prisma.user.findFirst({
      where: isEmail
        ? { email: normalized.toLowerCase() }
        : { mobile_no: normalized },
      select: {
        ...publicUserSelect,
        password: true,
        primaryTenantProfile: {
          select: {
            id: true,
            room_owner_user_id: true,
            portalEnabled: true,
            recordState: true,
          },
        },
      },
    });
  },

  findAuthById(id: string): Promise<UserWithAuthRecord | null> {
    return prisma.user.findUnique({
      where: { id },
      select: {
        ...publicUserSelect,
        password: true,
        primaryTenantProfile: {
          select: {
            id: true,
            room_owner_user_id: true,
            portalEnabled: true,
            recordState: true,
          },
        },
      },
    });
  },

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: { password: passwordHash },
    });
  },

  async createPasswordResetToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date
  ): Promise<void> {
    await prisma.passwordResetToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  async consumePasswordResetToken(
    tokenHash: string,
    newPasswordHash: string
  ): Promise<string | null> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const record = await tx.passwordResetToken.findFirst({
        where: {
          tokenHash,
          usedAt: null,
          expiresAt: { gt: now },
        },
        select: { id: true, userId: true },
      });
      if (!record) return null;

      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      });
      await tx.user.update({
        where: { id: record.userId },
        data: { password: newPasswordHash },
      });
      return record.userId;
    });
  },

  async existsByEmailOrMobile(
    email: string | undefined,
    mobile_no: string
  ): Promise<{ emailExists: boolean; mobileExists: boolean }> {
    const normalizedEmail = email?.trim().toLowerCase();
    const existing = await prisma.user.findMany({
      where: {
        OR: [
          { mobile_no },
          ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
        ],
      },
      select: {
        email: true,
        mobile_no: true,
      },
    });

    return {
      emailExists: normalizedEmail
        ? existing.some((u) => u.email?.toLowerCase() === normalizedEmail)
        : false,
      mobileExists: existing.some((u) => u.mobile_no === mobile_no),
    };
  },

  createOwnerWithDefaultRole(data: CreateOwnerUserData): Promise<PublicUser> {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          mobile_no: data.mobile_no,
          email: data.email ?? null,
          password: data.passwordHash,
          role: "OWNER",
        },
        select: publicUserSelect,
      });

      const defaultOwnerRole = await tx.accessRole.findUnique({
        where: {
          accountRole_name: {
            accountRole: "OWNER",
            name: "OWNER",
          },
        },
        select: { id: true, isActive: true },
      });

      if (!defaultOwnerRole || !defaultOwnerRole.isActive) {
        throw internalError(
          "Default OWNER role is missing or inactive; ensure database seed has been run",
          "RBAC_SEED_MISSING"
        );
      }

      await tx.userRoleAssignment.create({
        data: {
          userId: user.id,
          roleId: defaultOwnerRole.id,
        },
      });

      return user;
    });
  },
});
