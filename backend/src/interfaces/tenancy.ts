import type { TenancyStatus } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface OccupancyRecord {
  id: string;
  tenancyId: string;
  ownerId: string;
  roomId: string;
  roomNumber?: string | undefined;
  startsOn: Date;
  endsOn: Date | null;
}

export interface RentTermRecord {
  id: string;
  tenancyId: string;
  monthlyRent: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  reason: string | null;
  createdAt: Date;
}

export interface TenantMemberRecord {
  id: string;
  tenancyId: string;
  name: string;
  mobile: string | null;
  email: string | null;
  address: string | null;
  dateOfBirth: Date | null;
  birthYear: number | null;
  gender: string | null;
  aadhaar_address?: string | null | undefined;
  aadhaar_number?: string | null | undefined;
  is_aadhaar_verified: boolean;
  aadhaar_image?: string | null | undefined;
  relationship: string | null;
  joinedOn: Date;
  leftOn: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoomTransferRecord {
  id: string;
  tenancyId: string;
  ownerId: string;
  fromRoomId: string;
  toRoomId: string;
  transferOn: Date;
  reason: string | null;
  createdAt: Date;
}

export interface TenancyCheckoutRecord {
  id: string;
  tenancyId: string;
  checkoutDate: Date;
  pendingAmountSnapshot: string;
  reason: string | null;
  processedById: string;
  createdAt: Date;
}

export interface ActiveRentTermSummary {
  id: string;
  monthlyRent: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

export interface PortalVisibility {
  showOutstanding: boolean;
  showDeposit: boolean;
  showDueDates: boolean;
}

export type UpdatePortalVisibilityInput = {
  [K in keyof PortalVisibility]?: boolean | undefined;
};

export interface TenancyRecord {
  id: string;
  tenantId: string;
  ownerId: string;
  startsOn: Date;
  endsOn: Date | null;
  dueDay?: number | null | undefined;
  status: TenancyStatus;
  checkedOutAt: Date | null;
  checkoutReason: string | null;
  portalVisibility: PortalVisibility;
  currentMonthlyRent?: string | null | undefined;
  activeRentTerm?: ActiveRentTermSummary | null | undefined;
  createdAt: Date;
  updatedAt: Date;
}

export interface TenancyDetail extends TenancyRecord {
  currentOccupancy: OccupancyRecord | null;
  occupancies: OccupancyRecord[];
  rentTerms: RentTermRecord[];
  members: TenantMemberRecord[];
  transfers: RoomTransferRecord[];
  checkout: TenancyCheckoutRecord | null;
}

export interface InitialMemberInput {
  name: string;
  mobile?: string | null | undefined;
  email?: string | null | undefined;
  address?: string | null | undefined;
  dateOfBirth?: string | null | undefined;
  birthYear?: number | null | undefined;
  gender?: string | null | undefined;
  aadhaar_address?: string | null | undefined;
  aadhaar_number?: string | null | undefined;
  aadhaar_image?: string | null | undefined;
  relationship?: string | null | undefined;
  joinedOn?: string | undefined;
  leftOn?: string | null | undefined;
}

export interface CreateTenancyInput {
  tenantId: string;
  roomId: string;
  startsOn: string;
  endsOn?: string | null | undefined;
  dueDay?: number | null | undefined;
  monthlyRent: string;
  rentReason?: string | undefined;
  createSecurityDeposit: boolean;
  securityDepositAmount?: string | undefined;
  securityDepositReason?: string | undefined;
  members: InitialMemberInput[];
}

export interface AddMemberInput {
  name: string;
  mobile?: string | null | undefined;
  email?: string | null | undefined;
  address?: string | null | undefined;
  dateOfBirth?: string | null | undefined;
  birthYear?: number | null | undefined;
  gender?: string | null | undefined;
  aadhaar_address?: string | null | undefined;
  aadhaar_number?: string | null | undefined;
  aadhaar_image?: string | null | undefined;
  relationship?: string | null | undefined;
  joinedOn: string;
  leftOn?: string | null | undefined;
}

export interface UpdateMemberInput {
  name?: string | undefined;
  mobile?: string | null | undefined;
  email?: string | null | undefined;
  address?: string | null | undefined;
  dateOfBirth?: string | null | undefined;
  birthYear?: number | null | undefined;
  gender?: string | null | undefined;
  aadhaar_address?: string | null | undefined;
  aadhaar_number?: string | null | undefined;
  aadhaar_image?: string | null | undefined;
  is_aadhaar_verified?: boolean | undefined;
  relationship?: string | null | undefined;
}

export interface CreateRentTermInput {
  monthlyRent: string;
  effectiveFrom: string;
  effectiveTo?: string | null | undefined;
  reason?: string | undefined;
}

export interface TransferRoomInput {
  toRoomId: string;
  transferOn: string;
  reason?: string | undefined;
}

export interface CheckoutTenancyInput {
  checkoutDate: string;
  reason?: string | undefined;
}

export interface CheckoutResult {
  tenancy: TenancyRecord;
  checkout: TenancyCheckoutRecord;
  idempotentReplay: boolean;
}

export interface TransferResult {
  transfer: RoomTransferRecord;
  closedOccupancy: OccupancyRecord;
  newOccupancy: OccupancyRecord;
}

export interface ITenancyRepository {
  listByOwner(filter: {
    ownerId: string;
    status?: TenancyStatus | undefined;
    tenantId?: string | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: TenancyRecord[]; total: number }>;
  findDetailForOwner(
    tenancyId: string,
    ownerId: string
  ): Promise<TenancyDetail | null>;
  createAtomically(
    ownerId: string,
    data: {
      tenantId: string;
      roomId: string;
      startsOn: Date;
      endsOn: Date | null;
      dueDay?: number | null | undefined;
      monthlyRent: string;
      rentReason?: string | undefined;
      createSecurityDeposit: boolean;
      securityDepositAmount?: string | undefined;
      securityDepositReason?: string | undefined;
      members: Array<{
        name: string;
        mobile: string | null;
        email: string | null;
        address: string | null;
        dateOfBirth: Date | null;
        birthYear: number | null;
        gender: string | null;
        aadhaar_address: string | null;
        aadhaar_number: string | null;
        aadhaar_image: string | null;
        relationship: string | null;
        joinedOn: Date;
        leftOn: Date | null;
      }>;
    }
  ): Promise<TenancyDetail>;
  listMembersForOwner(
    tenancyId: string,
    ownerId: string
  ): Promise<TenantMemberRecord[] | null>;
  addMemberAtomically(
    tenancyId: string,
    ownerId: string,
    data: {
      name: string;
      mobile: string | null;
      email: string | null;
      address: string | null;
      dateOfBirth: Date | null;
      birthYear: number | null;
      gender: string | null;
      aadhaar_address: string | null;
      aadhaar_number: string | null;
      aadhaar_image: string | null;
      relationship: string | null;
      joinedOn: Date;
      leftOn: Date | null;
    }
  ): Promise<TenantMemberRecord>;
  updateMemberForOwner(
    tenancyId: string,
    memberId: string,
    ownerId: string,
    data: {
      name?: string | undefined;
      mobile?: string | null | undefined;
      email?: string | null | undefined;
      address?: string | null | undefined;
      dateOfBirth?: Date | null | undefined;
      birthYear?: number | null | undefined;
      gender?: string | null | undefined;
      aadhaar_address?: string | null | undefined;
      aadhaar_number?: string | null | undefined;
      aadhaar_image?: string | null | undefined;
      is_aadhaar_verified?: boolean | undefined;
      relationship?: string | null | undefined;
    }
  ): Promise<TenantMemberRecord>;
  markMemberLeftForOwner(
    tenancyId: string,
    memberId: string,
    ownerId: string,
    leftOn: Date
  ): Promise<TenantMemberRecord>;
  updatePortalVisibilityForOwner(
    tenancyId: string,
    ownerId: string,
    input: UpdatePortalVisibilityInput
  ): Promise<PortalVisibility>;
  listRentTermsForOwner(
    tenancyId: string,
    ownerId: string
  ): Promise<RentTermRecord[] | null>;
  createRentTermAtomically(
    tenancyId: string,
    ownerId: string,
    data: {
      monthlyRent: string;
      effectiveFrom: Date;
      effectiveTo: Date | null;
      reason?: string | undefined;
    }
  ): Promise<RentTermRecord>;
  transferRoomAtomically(
    tenancyId: string,
    ownerId: string,
    data: { toRoomId: string; transferOn: Date; reason?: string | undefined }
  ): Promise<TransferResult>;
  checkoutAtomically(
    tenancyId: string,
    ownerId: string,
    actorId: string,
    data: { checkoutDate: Date; reason?: string | undefined }
  ): Promise<CheckoutResult>;
}

export interface ITenancyService {
  listTenancies(
    ownerId: string,
    query: {
      status?: TenancyStatus | undefined;
      tenantId?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: TenancyRecord[]; meta: PaginationMeta }>;
  getTenancy(ownerId: string, tenancyId: string): Promise<TenancyDetail>;
  createTenancy(
    ownerId: string,
    input: CreateTenancyInput
  ): Promise<TenancyDetail>;
  listMembers(
    ownerId: string,
    tenancyId: string
  ): Promise<TenantMemberRecord[]>;
  addMember(
    ownerId: string,
    tenancyId: string,
    input: AddMemberInput
  ): Promise<TenantMemberRecord>;
  updateMember(
    ownerId: string,
    tenancyId: string,
    memberId: string,
    input: UpdateMemberInput
  ): Promise<TenantMemberRecord>;
  markMemberLeft(
    ownerId: string,
    tenancyId: string,
    memberId: string,
    leftOn: string
  ): Promise<TenantMemberRecord>;
  updatePortalVisibility(
    ownerId: string,
    tenancyId: string,
    input: UpdatePortalVisibilityInput
  ): Promise<PortalVisibility>;
  listRentTerms(ownerId: string, tenancyId: string): Promise<RentTermRecord[]>;
  createRentTerm(
    ownerId: string,
    tenancyId: string,
    input: CreateRentTermInput
  ): Promise<RentTermRecord>;
  transferRoom(
    ownerId: string,
    tenancyId: string,
    input: TransferRoomInput
  ): Promise<TransferResult>;
  checkoutTenancy(
    ownerId: string,
    actorId: string,
    tenancyId: string,
    input: CheckoutTenancyInput
  ): Promise<CheckoutResult>;
}
