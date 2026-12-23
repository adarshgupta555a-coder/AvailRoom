import { createHmac } from "node:crypto";
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { forbidden, unauthorized } from "../errors/appError.js";
import type { Roles } from "../generated/prisma/enums.js";
import type {
  AuthUser,
  RefreshTokenClaims,
  TokenService,
  TokenVerifier,
} from "../interfaces/security.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export type { AuthUser, TokenService, TokenVerifier };

const VALID_ROLES = new Set<Roles>(["SUPER_ADMIN", "OWNER", "TENANT"]);

class AppJwtError extends jwt.JsonWebTokenError {}

/**
 * Factory function creating a JWT token verifier from a secret.
 */
export const createJwtVerifier = (secret: string): TokenVerifier => {
  if (!secret) {
    throw new Error("JWT_SECRET is missing");
  }

  return (token: string): AuthUser => {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === "string" || typeof decoded.sub !== "string") {
      throw new AppJwtError("Invalid token payload");
    }
    if (decoded.tokenType !== "access") {
      throw new AppJwtError("Invalid token type");
    }

    const role = decoded.role as Roles;
    if (!VALID_ROLES.has(role)) {
      throw new AppJwtError("Invalid token role");
    }

    return {
      id: decoded.sub,
      role,
      ...(typeof decoded.ownerId === "string"
        ? { ownerId: decoded.ownerId }
        : {}),
      ...(typeof decoded.sid === "string" ? { sessionId: decoded.sid } : {}),
    };
  };
};

export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

/** Used when JWT_REFRESH_SECRET is unset, so the two token types never share a key. */
const deriveRefreshSecret = (secret: string): string =>
  createHmac("sha256", secret).update("availrent:refresh-token").digest("hex");

/**
 * Factory function creating a JWT TokenService with separately keyed access and refresh tokens.
 */
export const createJwtTokenService = (
  secret: string,
  expiresIn = "1d",
  refreshSecret = deriveRefreshSecret(secret)
): TokenService => ({
  sign(payload: AuthUser): string {
    const claims: Record<string, unknown> = {
      role: payload.role,
      tokenType: "access",
      ...(payload.ownerId !== undefined ? { ownerId: payload.ownerId } : {}),
      ...(payload.sessionId !== undefined ? { sid: payload.sessionId } : {}),
    };

    return jwt.sign(claims, secret, {
      subject: payload.id,
      expiresIn: expiresIn as NonNullable<jwt.SignOptions["expiresIn"]>,
    });
  },
  verify: createJwtVerifier(secret),
  signRefresh(claims: RefreshTokenClaims): string {
    return jwt.sign(
      { tokenType: "refresh", sid: claims.sessionId },
      refreshSecret,
      {
        subject: claims.userId,
        jwtid: claims.tokenId,
        expiresIn: REFRESH_TOKEN_TTL_SECONDS,
      }
    );
  },
  verifyRefresh(token: string): RefreshTokenClaims {
    const decoded = jwt.verify(token, refreshSecret);
    if (
      typeof decoded === "string" ||
      decoded.tokenType !== "refresh" ||
      typeof decoded.sub !== "string" ||
      typeof decoded.sid !== "string" ||
      typeof decoded.jti !== "string"
    ) {
      throw new AppJwtError("Invalid refresh token");
    }
    return {
      userId: decoded.sub,
      sessionId: decoded.sid,
      tokenId: decoded.jti,
    };
  },
});

const extractToken = (req: Parameters<RequestHandler>[0]): string | null => {
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }

  const cookieToken = (req.cookies as Record<string, unknown> | undefined)
    ?.access_token;
  if (typeof cookieToken === "string" && cookieToken.trim()) {
    return cookieToken.trim();
  }

  return null;
};

export type TenantAccessChecker = (userId: string) => Promise<boolean>;
export type OwnerSuspensionChecker = (userId: string) => Promise<boolean>;

/**
 * Auth middleware factory (inject any TokenVerifier and optional account checkers for DIP & immediate revocation).
 */
export const createAuthMiddleware = (
  verifyToken: TokenVerifier,
  checkTenantAccess?: TenantAccessChecker,
  isOwnerSuspended?: OwnerSuspensionChecker
): RequestHandler =>
  asyncHandler(async (req, _res, next) => {
    const token = extractToken(req);
    if (!token) {
      throw unauthorized("Missing authentication token");
    }

    const user = await verifyToken(token);

    if (user.role === "TENANT" && checkTenantAccess) {
      const portalActive = await checkTenantAccess(user.id);
      if (!portalActive) {
        throw forbidden("Tenant portal access is disabled");
      }
    }

    if (
      user.role === "OWNER" &&
      isOwnerSuspended &&
      (await isOwnerSuspended(user.id))
    ) {
      throw forbidden("Owner account is suspended", "ACCOUNT_SUSPENDED");
    }

    req.user = user;
    next();
  });

/**
 * Sets `req.user` when a valid token is present and never rejects the request.
 * Used by logout, which must succeed even with an expired token.
 */
export const createOptionalAuthMiddleware = (
  verifyToken: TokenVerifier
): RequestHandler =>
  asyncHandler(async (req, _res, next) => {
    const token = extractToken(req);
    if (token) {
      try {
        req.user = await verifyToken(token);
      } catch {
        req.user = undefined;
      }
    }
    next();
  });

/**
 * Role-based authorization middleware factory.
 */
export const requireRole = (...allowedRoles: Roles[]): RequestHandler => {
  const allowed = new Set<Roles>(allowedRoles);

  return (req, _res, next) => {
    if (!req.user) {
      next(unauthorized());
      return;
    }

    if (allowed.size > 0 && !allowed.has(req.user.role)) {
      next(forbidden("Insufficient permissions"));
      return;
    }

    next();
  };
};
