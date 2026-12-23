import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  badRequest,
  conflict,
  forbidden,
  unauthorized,
} from "../errors/appError.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  AuthResult,
  IAuthService,
  IRefreshSessionRepository,
  IUserRepository,
  LoginInput,
  LogoutInput,
  MeResult,
  PublicUser,
  RegisterOwnerInput,
} from "../interfaces/auth.js";
import type { EmailSender } from "../interfaces/notification.js";
import type { IRbacService } from "../interfaces/rbac.js";
import type {
  AuthUser,
  PasswordHasher,
  TokenService,
} from "../interfaces/security.js";
import { REFRESH_TOKEN_TTL_SECONDS } from "../middlewares/authMiddleware.js";

export interface AuthServiceDeps {
  userRepo: IUserRepository;
  refreshSessionRepo: IRefreshSessionRepository;
  passwordHasher: PasswordHasher;
  tokenService: TokenService;
  rbacService: IRbacService;
  auditService: IAuditService;
  emailSender?: EmailSender | undefined;
}

const hashResetToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

const refreshExpiry = (): Date =>
  new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);

/** Opens a refresh session for this device and issues its first token pair. */
const startSession = async (
  deps: AuthServiceDeps,
  payload: AuthUser
): Promise<{ token: string; refreshToken: string }> => {
  const sessionId = randomUUID();
  const tokenId = randomUUID();
  await deps.refreshSessionRepo.create({
    sessionId,
    userId: payload.id,
    tokenId,
    expiresAt: refreshExpiry(),
  });
  return {
    token: deps.tokenService.sign({ ...payload, sessionId }),
    refreshToken: deps.tokenService.signRefresh({
      userId: payload.id,
      sessionId,
      tokenId,
    }),
  };
};

const toPublicUser = (record: PublicUser): PublicUser => ({
  id: record.id,
  name: record.name,
  email: record.email,
  mobile_no: record.mobile_no,
  role: record.role,
  createdAt: record.createdAt,
});

/**
 * Business service for owner registration, login, session identity, and logout auditing.
 */
export const createAuthService = (deps: AuthServiceDeps): IAuthService => ({
  async registerOwner(input: RegisterOwnerInput): Promise<AuthResult> {
    const existing = await deps.userRepo.existsByEmailOrMobile(
      input.email,
      input.mobile_no
    );
    if (existing.mobileExists) {
      throw conflict("Mobile number is already registered");
    }
    if (existing.emailExists) {
      throw conflict("Email is already registered");
    }

    const passwordHash = await deps.passwordHasher.hash(input.password);
    const user = await deps.userRepo.createOwnerWithDefaultRole({
      name: input.name,
      mobile_no: input.mobile_no,
      email: input.email,
      passwordHash,
    });

    const permissions = await deps.rbacService.getPermissions(
      user.id,
      user.role
    );
    const tokens = await startSession(deps, { id: user.id, role: user.role });

    await deps.auditService.record({
      actorId: user.id,
      action: "CREATE",
      entityType: "USER",
      entityId: user.id,
      newValues: {
        name: user.name,
        email: user.email,
        mobile_no: user.mobile_no,
        role: user.role,
      },
    });

    return {
      user,
      ...tokens,
      permissions: [...permissions],
    };
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const record = await deps.userRepo.findAuthByIdentifier(input.identifier);
    if (!record) {
      throw unauthorized("Invalid credentials");
    }

    const passwordMatches = await deps.passwordHasher.verify(
      record.password,
      input.password
    );
    if (!passwordMatches) {
      throw unauthorized("Invalid credentials");
    }

    if (record.role === "OWNER" && record.suspendedAt) {
      throw forbidden("Owner account is suspended", "ACCOUNT_SUSPENDED");
    }

    const tokenPayload: AuthUser = {
      id: record.id,
      role: record.role,
    };

    if (record.role === "TENANT") {
      const tenant = record.primaryTenantProfile;
      if (!tenant || !tenant.portalEnabled || tenant.recordState !== "ACTIVE") {
        throw forbidden("Tenant portal access is disabled");
      }
      tokenPayload.ownerId = tenant.room_owner_user_id;
    }

    const permissions = await deps.rbacService.getPermissions(
      record.id,
      record.role
    );
    const tokens = await startSession(deps, tokenPayload);

    await deps.auditService.record({
      actorId: record.id,
      action: "LOGIN",
      entityType: "USER",
      entityId: record.id,
    });

    return {
      user: toPublicUser(record),
      ...tokens,
      permissions: [...permissions],
    };
  },

  async refresh(refreshToken: string): Promise<AuthResult> {
    const claims = deps.tokenService.verifyRefresh(refreshToken);
    const record = deps.userRepo.findAuthById
      ? await deps.userRepo.findAuthById(claims.userId)
      : null;
    if (!record) {
      throw unauthorized("User account not found");
    }

    if (record.role === "OWNER" && record.suspendedAt) {
      throw forbidden("Owner account is suspended", "ACCOUNT_SUSPENDED");
    }

    const tokenPayload: AuthUser = {
      id: record.id,
      role: record.role,
    };

    if (record.role === "TENANT") {
      const tenant = record.primaryTenantProfile;
      if (!tenant || !tenant.portalEnabled || tenant.recordState !== "ACTIVE") {
        throw forbidden("Tenant portal access is disabled");
      }
      tokenPayload.ownerId = tenant.room_owner_user_id;
    }

    const permissions = await deps.rbacService.getPermissions(
      record.id,
      record.role
    );
    const tokenId = await deps.refreshSessionRepo.rotate({
      ...claims,
      nextTokenId: randomUUID(),
      expiresAt: refreshExpiry(),
    });
    if (!tokenId) {
      throw unauthorized("Session has ended, please log in again");
    }

    return {
      user: toPublicUser(record),
      token: deps.tokenService.sign({
        ...tokenPayload,
        sessionId: claims.sessionId,
      }),
      refreshToken: deps.tokenService.signRefresh({ ...claims, tokenId }),
      permissions: [...permissions],
    };
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const record = deps.userRepo.findAuthById
      ? await deps.userRepo.findAuthById(userId)
      : null;
    if (!record) {
      throw unauthorized("User account not found");
    }

    const matches = await deps.passwordHasher.verify(
      record.password,
      currentPassword
    );
    if (!matches) {
      throw unauthorized("Current password is incorrect");
    }

    const newHash = await deps.passwordHasher.hash(newPassword);
    await deps.userRepo.updatePassword?.(userId, newHash);

    await deps.auditService.record({
      actorId: userId,
      action: "UPDATE",
      entityType: "USER",
      entityId: userId,
      reason: "Password changed by user",
    });
  },

  async forgotPassword(identifier: string): Promise<{ requested: true }> {
    const record = await deps.userRepo.findAuthByIdentifier(identifier);
    if (!record) {
      return { requested: true };
    }

    if (record.role === "TENANT") {
      const tenant = record.primaryTenantProfile;
      if (!tenant || !tenant.portalEnabled || tenant.recordState !== "ACTIVE") {
        return { requested: true };
      }
    }

    const rawToken = randomBytes(24).toString("hex");
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await deps.userRepo.createPasswordResetToken?.(
      record.id,
      tokenHash,
      expiresAt
    );

    if (record.email && deps.emailSender) {
      await deps.emailSender
        .sendEmail({
          to: record.email,
          subject: "Avail Rent Password Reset",
          text: `Use this reset token within 15 minutes to reset your password: ${rawToken}`,
        })
        .catch(() => undefined);
    }

    await deps.auditService.record({
      actorId: record.id,
      action: "UPDATE",
      entityType: "PASSWORD_RESET",
      entityId: record.id,
      reason: "Password reset requested",
    });

    return { requested: true };
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const tokenHash = hashResetToken(token);
    const newHash = await deps.passwordHasher.hash(newPassword);
    const userId = await deps.userRepo.consumePasswordResetToken?.(
      tokenHash,
      newHash
    );
    if (!userId) {
      throw badRequest("Invalid or expired password reset token");
    }

    await deps.auditService.record({
      actorId: userId,
      action: "UPDATE",
      entityType: "PASSWORD_RESET",
      entityId: userId,
      reason: "Password reset completed",
    });
  },

  async getMe(userId: string): Promise<MeResult> {
    const user = await deps.userRepo.findById(userId);
    if (!user) {
      throw unauthorized("User account not found");
    }

    const permissions = await deps.rbacService.getPermissions(
      user.id,
      user.role
    );
    return {
      user,
      permissions: [...permissions],
    };
  },

  async logout(input: LogoutInput): Promise<void> {
    let { userId, sessionId } = input;
    if (!userId && input.refreshToken) {
      // The access token may have expired; the refresh token still identifies the device.
      try {
        ({ userId, sessionId } = deps.tokenService.verifyRefresh(
          input.refreshToken
        ));
      } catch {
        return;
      }
    }
    if (!userId) return;

    if (sessionId) await deps.refreshSessionRepo.revoke(sessionId, userId);
    await deps.auditService.record({
      actorId: userId,
      action: "LOGOUT",
      entityType: "USER",
      entityId: userId,
    });
  },
});
