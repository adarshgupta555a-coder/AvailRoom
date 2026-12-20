import type { RecordState } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface TenantLoginSummary {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  address: string | null;
  dateOfBirth: Date | null;
  birthYear: number | null;
  gender: string | null;
}

export interface TenantRecord {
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
  loginUser: TenantLoginSummary;
}

export interface CreateTenantInput {
  name: string;
  mobile_no: string;
  email?: string | null | undefined;
  password?: string | undefined;
  portalEnabled: boolean;
  address?: string | null | undefined;
  dateOfBirth?: string | null | undefined;
  birthYear?: number | null | undefined;
  gender?: string | null | undefined;
  aadhaar_address?: string | null | undefined;
  aadhaar_number?: string | null | undefined;
  aadhaar_image?: string | null | undefined;
}

export interface CreateTenantRepoData {
  ownerId: string;
  name: string;
  mobile_no: string;
  email: string | null;
  passwordHash: string;
  portalEnabled: boolean;
  address: string | null;
  dateOfBirth: Date | null;
  birthYear: number | null;
  gender: string | null;
  aadhaar_address: string | null;
  aadhaar_number: string | null;
  aadhaar_image: string | null;
}

export interface UpdateTenantInput {
  name?: string | undefined;
  mobile_no?: string | undefined;
  email?: string | null | undefined;
  address?: string | null | undefined;
  dateOfBirth?: string | null | undefined;
  birthYear?: number | null | undefined;
  gender?: string | null | undefined;
  aadhaar_address?: string | null | undefined;
  aadhaar_number?: string | null | undefined;
  aadhaar_image?: string | null | undefined;
  is_aadhaar_verified?: boolean | undefined;
}

export interface UpdateTenantLoginInput {
  portalEnabled?: boolean | undefined;
  password?: string | undefined;
}

export interface ITenantRepository {
  listByOwner(filter: {
    ownerId: string;
    recordState?: RecordState | undefined;
    search?: string | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: TenantRecord[]; total: number }>;
  findByIdForOwner(
    tenantId: string,
    ownerId: string
  ): Promise<TenantRecord | null>;
  existsUserByEmailOrMobile(
    email: string | null | undefined,
    mobile_no: string | undefined,
    excludeUserId?: string
  ): Promise<{ emailExists: boolean; mobileExists: boolean }>;
  createWithLogin(data: CreateTenantRepoData): Promise<TenantRecord>;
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
  ): Promise<TenantRecord>;
  updateLoginForOwner(
    tenantId: string,
    ownerId: string,
    data: {
      portalEnabled?: boolean | undefined;
      passwordHash?: string | undefined;
    }
  ): Promise<TenantRecord>;
  archiveForOwner?(tenantId: string, ownerId: string): Promise<TenantRecord>;
  isPortalActiveForUser(userId: string): Promise<boolean>;
}

export interface ITenantService {
  listTenants(
    ownerId: string,
    query: {
      recordState?: RecordState | undefined;
      search?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: TenantRecord[]; meta: PaginationMeta }>;
  getTenant(ownerId: string, tenantId: string): Promise<TenantRecord>;
  createTenant(
    ownerId: string,
    input: CreateTenantInput
  ): Promise<TenantRecord>;
  updateTenant(
    ownerId: string,
    tenantId: string,
    input: UpdateTenantInput
  ): Promise<TenantRecord>;
  updateTenantLogin(
    ownerId: string,
    tenantId: string,
    input: UpdateTenantLoginInput
  ): Promise<TenantRecord>;
  archiveTenant?(ownerId: string, tenantId: string): Promise<TenantRecord>;
}
