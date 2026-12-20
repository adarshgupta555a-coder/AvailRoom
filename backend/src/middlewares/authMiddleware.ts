import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { forbidden, unauthorized } from "../errors/appError.js";
import type { Roles } from "../generated/prisma/enums.js";
import type {
  AuthUser,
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
    };
  };
};

/**
 * Factory function creating a JWT TokenService (`sign` + `verify`).
 */
export const createJwtTokenService = (
  secret: string,
  expiresIn = "1d",
  refreshExpiresIn = "30d"
): TokenService => {
  const verify = createJwtVerifier(secret);

  return {
    sign(payload: AuthUser): string {
      const claims: Record<string, unknown> = {
        role: payload.role,
        ...(payload.ownerId !== undefined ? { ownerId: payload.ownerId } : {}),
      };

      return jwt.sign(claims, secret, {
        subject: payload.id,
        expiresIn: expiresIn as NonNullable<jwt.SignOptions["expiresIn"]>,
      });
    },
    verify,
    signRefresh(payload: AuthUser): string {
      const claims: Record<string, unknown> = {
        role: payload.role,
        tokenType: "refresh",
        ...(payload.ownerId !== undefined ? { ownerId: payload.ownerId } : {}),
      };

      return jwt.sign(claims, secret, {
        subject: payload.id,
        expiresIn: refreshExpiresIn as NonNullable<
          jwt.SignOptions["expiresIn"]
        >,
      });
    },
    verifyRefresh(token: string): AuthUser {
      const decoded = jwt.verify(token, secret);
      if (
        typeof decoded === "string" ||
        typeof decoded.sub !== "string" ||
        decoded.tokenType !== "refresh"
      ) {
        throw new AppJwtError("Invalid refresh token");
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
      };
    },
  };
};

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

/**
 * Auth middleware factory (inject any TokenVerifier and optional TenantAccessChecker for DIP & immediate revocation).
 */
export const createAuthMiddleware = (
  verifyToken: TokenVerifier,
  checkTenantAccess?: TenantAccessChecker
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

    req.user = user;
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
