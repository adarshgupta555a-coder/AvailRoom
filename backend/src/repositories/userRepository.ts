import { internalError } from "../errors/appError.js";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import type {
  CreateOwnerUserData,
  IUserRepository,
  PublicUser,
  UserWithAuthRecord,
} from "../interfaces/auth.js";
import { buildMobileCandidates } from "../utils/mobile.js";

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  mobile_no: true,
  role: true,
  createdAt: true,
} as const;

/** Password changes end every logged-in device. */
export const revokeAllRefreshSessions = async (
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> => {
  await tx.refreshSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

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

  async findAuthByIdentifier(
    identifier: string
  ): Promise<UserWithAuthRecord | null> {
    const normalized = identifier.trim();
    const isEmail = normalized.includes("@");
    const select = {
      ...publicUserSelect,
      password: true,
      suspendedAt: true,
      primaryTenantProfile: {
        select: {
          id: true,
          room_owner_user_id: true,
          portalEnabled: true,
          recordState: true,
        },
      },
    };

    if (isEmail) {
      return prisma.user.findFirst({
        where: { email: normalized.toLowerCase() },
        select,
      });
    }

    const candidates = buildMobileCandidates(normalized);
    for (const candidate of candidates) {
      const found = await prisma.user.findFirst({
        where: { mobile_no: candidate },
        select,
      });
      if (found) return found;
    }
    return null;
  },

  findAuthById(id: string): Promise<UserWithAuthRecord | null> {
    return prisma.user.findUnique({
      where: { id },
      select: {
        ...publicUserSelect,
        password: true,
        suspendedAt: true,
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

  async isSuspended(id: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { suspendedAt: true },
    });
    return Boolean(user?.suspendedAt);
  },

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { password: passwordHash },
      });
      await revokeAllRefreshSessions(tx, userId);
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
      await revokeAllRefreshSessions(tx, record.userId);
      return record.userId;
    });
  },

  async existsByEmailOrMobile(
    email: string | undefined,
    mobile_no: string
  ): Promise<{ emailExists: boolean; mobileExists: boolean }> {
    const normalizedEmail = email?.trim().toLowerCase();
    const mobileForms = buildMobileCandidates(mobile_no);
    const existing = await prisma.user.findMany({
      where: {
        OR: [
          ...mobileForms.map((form) => ({ mobile_no: form })),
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
      mobileExists: existing.some((u) => mobileForms.includes(u.mobile_no)),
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
