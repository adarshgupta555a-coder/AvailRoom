import type { Roles } from "../generated/prisma/enums.js";

export interface AuthUser {
  id: string;
  role: Roles;
  ownerId?: string | undefined;
  /** Refresh session (device) this access token was issued for. */
  sessionId?: string | undefined;
}

export interface RefreshTokenClaims {
  userId: string;
  sessionId: string;
  tokenId: string;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

export type TokenVerifier = (token: string) => Promise<AuthUser> | AuthUser;

export interface TokenService {
  sign(payload: AuthUser): string;
  verify: TokenVerifier;
  signRefresh(claims: RefreshTokenClaims): string;
  verifyRefresh(token: string): RefreshTokenClaims;
}
