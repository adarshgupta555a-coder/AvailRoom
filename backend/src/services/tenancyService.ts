import type { Logger } from "pino";
import { notFound } from "../errors/appError.js";
import type { TenancyStatus } from "../generated/prisma/enums.js";
import type { IAuditService } from "../interfaces/audit.js";
import type { INotificationService } from "../interfaces/notification.js";
import type {
  AddMemberInput,
  CheckoutResult,
  CheckoutTenancyInput,
  CreateRentTermInput,
  CreateTenancyInput,
  ITenancyRepository,
  ITenancyService,
  PortalVisibility,
  RentTermRecord,
  TenancyDetail,
  TenantMemberRecord,
  TransferResult,
  TransferRoomInput,
  UpdateMemberInput,
  UpdatePortalVisibilityInput,
} from "../interfaces/tenancy.js";
import { parseUtcDate } from "../utils/intervals.js";
import { dispatchSafely } from "../utils/notify.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

export interface TenancyServiceDeps {
  tenancyRepo: ITenancyRepository;
  auditService: IAuditService;
  notificationService?: INotificationService | undefined;
  resolveTenantUserId?:
    | ((tenancyId: string, ownerId: string) => Promise<string | null>)
    | undefined;
  logger?: Logger | undefined;
}

/**
 * Business service for tenancies, members, rent revisions, room transfers, and checkout.
 */
export const createTenancyService = (
  deps: TenancyServiceDeps
): ITenancyService => ({
  async listTenancies(
    ownerId: string,
    query: {
      status?: TenancyStatus | undefined;
      tenantId?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ) {
    const pagination = parsePagination(query as Record<string, unknown>);
    const { items, total } = await deps.tenancyRepo.listByOwner({
      ownerId,
      status: query.status,
      tenantId: query.tenantId,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, pagination),
    };
  },

  async getTenancy(ownerId: string, tenancyId: string): Promise<TenancyDetail> {
    const detail = await deps.tenancyRepo.findDetailForOwner(
      tenancyId,
      ownerId
    );
    if (!detail) {
      throw notFound("Tenancy not found");
    }
    return detail;
  },

  async createTenancy(
    ownerId: string,
    input: CreateTenancyInput
  ): Promise<TenancyDetail> {
    const startsOn = parseUtcDate(input.startsOn);
    const endsOn = input.endsOn ? parseUtcDate(input.endsOn) : null;

    const created = await deps.tenancyRepo.createAtomically(ownerId, {
      tenantId: input.tenantId,
      roomId: input.roomId,
      startsOn,
      endsOn,
      dueDay: input.dueDay ?? null,
      monthlyRent: input.monthlyRent,
      rentReason: input.rentReason,
      createSecurityDeposit: input.createSecurityDeposit,
      securityDepositAmount: input.securityDepositAmount,
      securityDepositReason: input.securityDepositReason,
      members: input.members.map((m) => ({
        name: m.name,
        mobile: m.mobile ?? null,
        email: m.email ?? null,
        address: m.address ?? null,
        dateOfBirth: m.dateOfBirth ? parseUtcDate(m.dateOfBirth) : null,
        birthYear: m.birthYear ?? null,
        gender: m.gender ?? null,
        aadhaar_address: m.aadhaar_address ?? null,
        aadhaar_number: m.aadhaar_number ?? null,
        aadhaar_image: m.aadhaar_image ?? null,
        relationship: m.relationship ?? null,
        joinedOn: m.joinedOn ? parseUtcDate(m.joinedOn) : startsOn,
        leftOn: m.leftOn ? parseUtcDate(m.leftOn) : null,
      })),
    });

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "TENANCY",
      entityId: created.id,
      newValues: {
        tenantId: created.tenantId,
        roomId: created.currentOccupancy?.roomId,
        startsOn: input.startsOn,
        monthlyRent: input.monthlyRent,
        memberCount: created.members.length,
      },
    });

    return created;
  },

  async listMembers(
    ownerId: string,
    tenancyId: string
  ): Promise<TenantMemberRecord[]> {
    const members = await deps.tenancyRepo.listMembersForOwner(
      tenancyId,
      ownerId
    );
    if (!members) {
      throw notFound("Tenancy not found");
    }
    return members;
  },

  async addMember(
    ownerId: string,
    tenancyId: string,
    input: AddMemberInput
  ): Promise<TenantMemberRecord> {
    const member = await deps.tenancyRepo.addMemberAtomically(
      tenancyId,
      ownerId,
      {
        name: input.name,
        mobile: input.mobile ?? null,
        email: input.email ?? null,
        address: input.address ?? null,
        dateOfBirth: input.dateOfBirth ? parseUtcDate(input.dateOfBirth) : null,
        birthYear: input.birthYear ?? null,
        gender: input.gender ?? null,
        aadhaar_address: input.aadhaar_address ?? null,
        aadhaar_number: input.aadhaar_number ?? null,
        aadhaar_image: input.aadhaar_image ?? null,
        relationship: input.relationship ?? null,
        joinedOn: parseUtcDate(input.joinedOn),
        leftOn: input.leftOn ? parseUtcDate(input.leftOn) : null,
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "TENANT_MEMBER",
      entityId: member.id,
      newValues: {
        tenancyId,
        name: member.name,
        joinedOn: input.joinedOn,
      },
    });

    return member;
  },

  async updateMember(
    ownerId: string,
    tenancyId: string,
    memberId: string,
    input: UpdateMemberInput
  ): Promise<TenantMemberRecord> {
    const updated = await deps.tenancyRepo.updateMemberForOwner(
      tenancyId,
      memberId,
      ownerId,
      {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.mobile !== undefined ? { mobile: input.mobile } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.dateOfBirth !== undefined
          ? {
              dateOfBirth: input.dateOfBirth
                ? parseUtcDate(input.dateOfBirth)
                : null,
            }
          : {}),
        ...(input.birthYear !== undefined
          ? { birthYear: input.birthYear }
          : {}),
        ...(input.gender !== undefined ? { gender: input.gender } : {}),
        ...(input.aadhaar_address !== undefined
          ? { aadhaar_address: input.aadhaar_address }
          : {}),
        ...(input.aadhaar_number !== undefined
          ? { aadhaar_number: input.aadhaar_number }
          : {}),
        ...(input.aadhaar_image !== undefined
          ? { aadhaar_image: input.aadhaar_image }
          : {}),
        ...(input.is_aadhaar_verified !== undefined
          ? { is_aadhaar_verified: input.is_aadhaar_verified }
          : {}),
        ...(input.relationship !== undefined
          ? { relationship: input.relationship }
          : {}),
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "TENANT_MEMBER",
      entityId: updated.id,
      newValues: { tenancyId, name: updated.name },
    });

    return updated;
  },

  async updatePortalVisibility(
    ownerId: string,
    tenancyId: string,
    input: UpdatePortalVisibilityInput
  ): Promise<PortalVisibility> {
    const visibility = await deps.tenancyRepo.updatePortalVisibilityForOwner(
      tenancyId,
      ownerId,
      input
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "TENANCY_PORTAL_VISIBILITY",
      entityId: tenancyId,
      newValues: { ...visibility },
    });

    return visibility;
  },

  async markMemberLeft(
    ownerId: string,
    tenancyId: string,
    memberId: string,
    leftOn: string
  ): Promise<TenantMemberRecord> {
    const updated = await deps.tenancyRepo.markMemberLeftForOwner(
      tenancyId,
      memberId,
      ownerId,
      parseUtcDate(leftOn)
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "UPDATE",
      entityType: "TENANT_MEMBER",
      entityId: updated.id,
      oldValues: { leftOn: null },
      newValues: { leftOn },
    });

    return updated;
  },

  async listRentTerms(
    ownerId: string,
    tenancyId: string
  ): Promise<RentTermRecord[]> {
    const terms = await deps.tenancyRepo.listRentTermsForOwner(
      tenancyId,
      ownerId
    );
    if (!terms) {
      throw notFound("Tenancy not found");
    }
    return terms;
  },

  async createRentTerm(
    ownerId: string,
    tenancyId: string,
    input: CreateRentTermInput
  ): Promise<RentTermRecord> {
    const created = await deps.tenancyRepo.createRentTermAtomically(
      tenancyId,
      ownerId,
      {
        monthlyRent: input.monthlyRent,
        effectiveFrom: parseUtcDate(input.effectiveFrom),
        effectiveTo: input.effectiveTo ? parseUtcDate(input.effectiveTo) : null,
        reason: input.reason,
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "RENT_TERM",
      entityId: created.id,
      newValues: {
        tenancyId,
        monthlyRent: created.monthlyRent,
        effectiveFrom: input.effectiveFrom,
      },
      reason: input.reason ?? null,
    });

    return created;
  },

  async transferRoom(
    ownerId: string,
    tenancyId: string,
    input: TransferRoomInput
  ): Promise<TransferResult> {
    const result = await deps.tenancyRepo.transferRoomAtomically(
      tenancyId,
      ownerId,
      {
        toRoomId: input.toRoomId,
        transferOn: parseUtcDate(input.transferOn),
        reason: input.reason,
      }
    );

    await deps.auditService.record({
      actorId: ownerId,
      action: "CREATE",
      entityType: "ROOM_TRANSFER",
      entityId: result.transfer.id,
      newValues: {
        tenancyId,
        fromRoomId: result.transfer.fromRoomId,
        toRoomId: result.transfer.toRoomId,
        transferOn: input.transferOn,
      },
      reason: input.reason ?? null,
    });

    return result;
  },

  async checkoutTenancy(
    ownerId: string,
    actorId: string,
    tenancyId: string,
    input: CheckoutTenancyInput
  ): Promise<CheckoutResult> {
    const result = await deps.tenancyRepo.checkoutAtomically(
      tenancyId,
      ownerId,
      actorId,
      {
        checkoutDate: parseUtcDate(input.checkoutDate),
        reason: input.reason,
      }
    );

    if (!result.idempotentReplay) {
      await deps.auditService.record({
        actorId,
        action: "UPDATE",
        entityType: "TENANCY_CHECKOUT",
        entityId: result.checkout.id,
        oldValues: { status: "ACTIVE" },
        newValues: {
          tenancyId,
          status: "CHECKED_OUT",
          checkoutDate: input.checkoutDate,
          pendingAmountSnapshot: result.checkout.pendingAmountSnapshot,
        },
        reason: input.reason ?? null,
      });

      if (deps.notificationService) {
        const payload = {
          checkoutId: result.checkout.id,
          tenancyId,
          checkoutDate: input.checkoutDate,
          pendingAmountSnapshot: result.checkout.pendingAmountSnapshot,
        };
        const idempotencyBaseKey = `tenant-checkout:${tenancyId}`;

        await dispatchSafely(deps.notificationService, deps.logger, {
          userId: ownerId,
          ownerId,
          eventType: "TENANT_CHECKOUT",
          title: "Tenant Checkout Completed",
          body: `Tenancy checkout completed on ${input.checkoutDate}. Pending snapshot: INR ${result.checkout.pendingAmountSnapshot}.`,
          payload,
          idempotencyBaseKey,
          channels: ["IN_APP", "PUSH"],
        });

        if (deps.resolveTenantUserId) {
          const tenantUserId = await deps
            .resolveTenantUserId(tenancyId, ownerId)
            .catch(() => null);
          if (tenantUserId) {
            await dispatchSafely(deps.notificationService, deps.logger, {
              userId: tenantUserId,
              ownerId,
              eventType: "TENANT_CHECKOUT",
              title: "Checkout Completed",
              body: `Your tenancy checkout was completed on ${input.checkoutDate}.`,
              payload,
              idempotencyBaseKey,
              channels: ["IN_APP", "PUSH"],
            });
          }
        }
      }
    }

    return result;
  },
});
