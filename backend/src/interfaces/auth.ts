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
  permissions: string[];
}

export interface MeResult {
  user: PublicUser;
  permissions: string[];
}

export interface IUserRepository {
  findById(id: string): Promise<PublicUser | null>;
  findAuthByIdentifier(identifier: string): Promise<UserWithAuthRecord | null>;
  existsByEmailOrMobile(
    email: string | undefined,
    mobile_no: string
  ): Promise<{ emailExists: boolean; mobileExists: boolean }>;
  createOwnerWithDefaultRole(data: CreateOwnerUserData): Promise<PublicUser>;
}

export interface IAuthService {
  registerOwner(input: RegisterOwnerInput): Promise<AuthResult>;
  login(input: LoginInput): Promise<AuthResult>;
  getMe(userId: string): Promise<MeResult>;
  logout(userId: string): Promise<void>;
}
