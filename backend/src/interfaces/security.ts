import type { Roles } from "../generated/prisma/enums.js";

export interface AuthUser {
  id: string;
  role: Roles;
  ownerId?: string | undefined;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

export type TokenVerifier = (token: string) => Promise<AuthUser> | AuthUser;

export interface TokenService {
  sign(payload: AuthUser): string;
  verify: TokenVerifier;
  signRefresh?: ((payload: AuthUser) => string) | undefined;
  verifyRefresh?: ((token: string) => AuthUser) | undefined;
}
