import type { RecordState, Roles } from "../generated/prisma/enums.js";

export interface PublicUser {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  role: Roles;
  createdAt: Date;
}

export interface TenantPortalLink {
  id: string;
  room_owner_user_id: string;
  portalEnabled: boolean;
  recordState: RecordState;
}

export interface UserWithAuthRecord extends PublicUser {
  password: string;
  primaryTenantProfile: TenantPortalLink | null;
}

export interface RegisterOwnerInput {
  name: string;
  mobile_no: string;
  email?: string | undefined;
  password: string;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface CreateOwnerUserData {
  name: string;
  mobile_no: string;
  email?: string | undefined;
  passwordHash: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
  refreshToken?: string | undefined;
  permissions: string[];
}

export interface MeResult {
  user: PublicUser;
  permissions: string[];
}

export interface IUserRepository {
  findById(id: string): Promise<PublicUser | null>;
  findAuthByIdentifier(identifier: string): Promise<UserWithAuthRecord | null>;
  findAuthById?(id: string): Promise<UserWithAuthRecord | null>;
  existsByEmailOrMobile(
    email: string | undefined,
    mobile_no: string
  ): Promise<{ emailExists: boolean; mobileExists: boolean }>;
  createOwnerWithDefaultRole(data: CreateOwnerUserData): Promise<PublicUser>;
  updatePassword?(userId: string, passwordHash: string): Promise<void>;
  createPasswordResetToken?(
    userId: string,
    tokenHash: string,
    expiresAt: Date
  ): Promise<void>;
  consumePasswordResetToken?(
    tokenHash: string,
    newPasswordHash: string
  ): Promise<string | null>;
}

export interface IAuthService {
  registerOwner(input: RegisterOwnerInput): Promise<AuthResult>;
  login(input: LoginInput): Promise<AuthResult>;
  refresh?(refreshToken: string): Promise<AuthResult>;
  changePassword?(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void>;
  forgotPassword?(identifier: string): Promise<{ requested: true }>;
  resetPassword?(token: string, newPassword: string): Promise<void>;
  getMe(userId: string): Promise<MeResult>;
  logout(userId: string): Promise<void>;
}
