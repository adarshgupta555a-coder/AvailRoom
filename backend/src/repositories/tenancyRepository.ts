import { badRequest, conflict, notFound } from "../errors/appError.js";
import type {
  PrismaClient,
  TenancyStatus,
} from "../generated/prisma/client.js";
import type {
  CheckoutResult,
  ITenancyRepository,
  PortalVisibility,
  OccupancyRecord,
  RentTermRecord,
  RoomTransferRecord,
  TenancyCheckoutRecord,
  TenancyDetail,
  TenancyRecord,
  TenantMemberRecord,
  TransferResult,
} from "../interfaces/tenancy.js";
import {
  computePeakOverlapCount,
  intervalsOverlap,
} from "../utils/intervals.js";
import { fromPaise, toPaise } from "../utils/money.js";
import { runOwnerSerializedTransaction } from "./quotaHelper.js";

const toOccupancyRecord = (row: {
  id: string;
  tenancyId: string;
  ownerId: string;
  roomId: string;
  startsOn: Date;
  endsOn: Date | null;
  room?: { number: string } | undefined;
}): OccupancyRecord => ({
  id: row.id,
  tenancyId: row.tenancyId,
  ownerId: row.ownerId,
  roomId: row.roomId,
  ...(row.room ? { roomNumber: row.room.number } : {}),
  startsOn: row.startsOn,
  endsOn: row.endsOn,
});

const toRentTermRecord = (row: {
  id: string;
  tenancyId: string;
  monthlyRent: { toFixed(d?: number): string };
  effectiveFrom: Date;
  effectiveTo: Date | null;
  reason: string | null;
  createdAt: Date;
}): RentTermRecord => ({
  id: row.id,
  tenancyId: row.tenancyId,
  monthlyRent: row.monthlyRent.toFixed(2),
  effectiveFrom: row.effectiveFrom,
  effectiveTo: row.effectiveTo,
  reason: row.reason,
  createdAt: row.createdAt,
});

const toTransferRecord = (row: {
  id: string;
  tenancyId: string;
  ownerId: string;
  fromRoomId: string;
  toRoomId: string;
  transferOn: Date;
  reason: string | null;
  createdAt: Date;
}): RoomTransferRecord => ({
  id: row.id,
  tenancyId: row.tenancyId,
  ownerId: row.ownerId,
  fromRoomId: row.fromRoomId,
  toRoomId: row.toRoomId,
  transferOn: row.transferOn,
  reason: row.reason,
  createdAt: row.createdAt,
});

const toCheckoutRecord = (row: {
  id: string;
  tenancyId: string;
  checkoutDate: Date;
  pendingAmountSnapshot: { toFixed(d?: number): string };
  reason: string | null;
  processedById: string;
  createdAt: Date;
}): TenancyCheckoutRecord => ({
  id: row.id,
  tenancyId: row.tenancyId,
  checkoutDate: row.checkoutDate,
  pendingAmountSnapshot: row.pendingAmountSnapshot.toFixed(2),
  reason: row.reason,
  processedById: row.processedById,
  createdAt: row.createdAt,
});

export const toPortalVisibility = (row: {
  portalShowOutstanding: boolean;
  portalShowDeposit: boolean;
  portalShowDueDates: boolean;
}): PortalVisibility => ({
  showOutstanding: row.portalShowOutstanding,
  showDeposit: row.portalShowDeposit,
  showDueDates: row.portalShowDueDates,
});

const toTenancyRecord = (row: {
  id: string;
  tenantId: string;
  ownerId: string;
  startsOn: Date;
  endsOn: Date | null;
  dueDay?: number | null | undefined;
  status: TenancyStatus;
  checkedOutAt: Date | null;
  checkoutReason: string | null;
  portalShowOutstanding: boolean;
  portalShowDeposit: boolean;
  portalShowDueDates: boolean;
  createdAt: Date;
  updatedAt: Date;
  rentTerms?: Array<{
    id: string;
    monthlyRent: { toFixed(d?: number): string };
    effectiveFrom: Date;
    effectiveTo: Date | null;
  }>;
}): TenancyRecord => {
  const todayUtc = new Date();
  const todayDate = new Date(
    Date.UTC(
      todayUtc.getUTCFullYear(),
      todayUtc.getUTCMonth(),
      todayUtc.getUTCDate()
    )
  );
  const terms = row.rentTerms ?? [];
  const activeTerm =
    terms.find(
      (t) =>
        t.effectiveFrom <= todayDate &&
        (t.effectiveTo === null || t.effectiveTo > todayDate)
    ) ??
    terms[0] ??
    null;

  return {
    id: row.id,
    tenantId: row.tenantId,
    ownerId: row.ownerId,
    startsOn: row.startsOn,
    endsOn: row.endsOn,
    ...(row.dueDay !== undefined ? { dueDay: row.dueDay } : {}),
    status: row.status,
    checkedOutAt: row.checkedOutAt,
    checkoutReason: row.checkoutReason,
    portalVisibility: toPortalVisibility(row),
    ...(terms.length > 0
      ? {
          currentMonthlyRent: activeTerm
            ? activeTerm.monthlyRent.toFixed(2)
            : null,
          activeRentTerm: activeTerm
            ? {
                id: activeTerm.id,
                monthlyRent: activeTerm.monthlyRent.toFixed(2),
                effectiveFrom: activeTerm.effectiveFrom,
                effectiveTo: activeTerm.effectiveTo,
              }
            : null,
        }
      : {}),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

/**
 * Data Access Layer for Tenancies, Members, RentTerms, RoomTransfers, and Checkout.
 */
export const createTenancyRepository = (
  prisma: PrismaClient
): ITenancyRepository => ({
  async listByOwner(filter: {
    ownerId: string;
    status?: TenancyStatus | undefined;
    tenantId?: string | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: TenancyRecord[]; total: number }> {
    const where = {
      ownerId: filter.ownerId,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.tenantId ? { tenantId: filter.tenantId } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.tenancy.findMany({
        where,
        include: {
          rentTerms: {
            select: {
              id: true,
              monthlyRent: true,
              effectiveFrom: true,
              effectiveTo: true,
            },
            orderBy: { effectiveFrom: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.tenancy.count({ where }),
    ]);

    return {
      items: rows.map(toTenancyRecord),
      total,
    };
  },

  async findDetailForOwner(
    tenancyId: string,
    ownerId: string
  ): Promise<TenancyDetail | null> {
    const row = await prisma.tenancy.findFirst({
      where: { id: tenancyId, ownerId },
      include: {
        occupancies: {
          include: { room: { select: { number: true } } },
          orderBy: { startsOn: "asc" },
        },
        rentTerms: { orderBy: { effectiveFrom: "desc" } },
        members: {
          select: {
            id: true,
            tenancyId: true,
            name: true,
            mobile: true,
            email: true,
            address: true,
            dateOfBirth: true,
            birthYear: true,
            gender: true,
            is_aadhaar_verified: true,
            relationship: true,
            joinedOn: true,
            leftOn: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { joinedOn: "asc" },
        },
        roomTransfers: { orderBy: { transferOn: "desc" } },
        tenancyCheckout: true,
      },
    });

    if (!row) return null;

    const occupancies = row.occupancies.map(toOccupancyRecord);
    const currentOccupancy =
      row.status === "ACTIVE"
        ? (occupancies.find((o) => o.endsOn === null) ??
          occupancies.at(-1) ??
          null)
        : null;

    return {
      ...toTenancyRecord(row),
      currentOccupancy,
      occupancies,
      rentTerms: row.rentTerms.map(toRentTermRecord),
      members: row.members,
      transfers: row.roomTransfers.map(toTransferRecord),
      checkout: row.tenancyCheckout
        ? toCheckoutRecord(row.tenancyCheckout)
        : null,
    };
  },

  createAtomically(ownerId, data): Promise<TenancyDetail> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      if (typeof (tx as { $executeRaw?: unknown }).$executeRaw === "function") {
        await tx.$executeRaw`SELECT 1 FROM "room" WHERE id = ${data.roomId}::uuid FOR UPDATE`;
      }

      const [tenant, room] = await Promise.all([
        tx.tenant.findFirst({
          where: { id: data.tenantId, room_owner_user_id: ownerId },
          select: { id: true, recordState: true },
        }),
        tx.room.findFirst({
          where: { id: data.roomId, owner_id: ownerId },
          select: { id: true, recordState: true, maxResidents: true },
        }),
      ]);

      if (!tenant) {
        throw notFound("Tenant not found");
      }
      if (tenant.recordState !== "ACTIVE") {
        throw conflict("Cannot create tenancy for an archived tenant");
      }
      if (!room) {
        throw notFound("Room not found");
      }
      if (room.recordState !== "ACTIVE") {
        throw conflict("Cannot create tenancy in an archived room");
      }

      // Verify no overlapping occupancy exists for this room in [startsOn, endsOn)
      const roomOccupancies = await tx.occupancy.findMany({
        where: { roomId: room.id, ownerId },
        select: { startsOn: true, endsOn: true },
      });

      const hasOverlap = roomOccupancies.some((occ) =>
        intervalsOverlap(
          { start: occ.startsOn, end: occ.endsOn },
          { start: data.startsOn, end: data.endsOn }
        )
      );
      if (hasOverlap) {
        throw conflict("Room is already occupied during the requested dates");
      }

      // Validate member date bounds and room maxResidents capacity
      for (const member of data.members) {
        if (member.joinedOn < data.startsOn) {
          throw badRequest("Member joinedOn cannot be before tenancy startsOn");
        }
        if (data.endsOn && member.joinedOn >= data.endsOn) {
          throw badRequest("Member joinedOn must be before tenancy endsOn");
        }
        if (member.leftOn && data.endsOn && member.leftOn > data.endsOn) {
          throw badRequest("Member leftOn cannot exceed tenancy endsOn");
        }
      }

      if (room.maxResidents !== null) {
        const memberPeak = computePeakOverlapCount(
          data.members.map((m) => ({ start: m.joinedOn, end: m.leftOn })),
          data.startsOn,
          data.endsOn
        );
        if (1 + memberPeak > room.maxResidents) {
          throw conflict(
            `Room capacity (${room.maxResidents}) exceeded by primary tenant and members`
          );
        }
      }

      const tenancy = await tx.tenancy.create({
        data: {
          tenantId: tenant.id,
          ownerId,
          startsOn: data.startsOn,
          endsOn: data.endsOn,
          ...(data.dueDay !== undefined ? { dueDay: data.dueDay } : {}),
          status: "ACTIVE",
        },
      });

      const rentTerm = await tx.rentTerm.create({
        data: {
          tenancyId: tenancy.id,
          monthlyRent: data.monthlyRent,
          effectiveFrom: data.startsOn,
          effectiveTo: data.endsOn,
          reason: data.rentReason ?? "Initial tenancy rent",
        },
      });

      const occupancy = await tx.occupancy.create({
        data: {
          tenancyId: tenancy.id,
          ownerId,
          roomId: room.id,
          startsOn: data.startsOn,
          endsOn: data.endsOn,
        },
        include: { room: { select: { number: true } } },
      });

      const members: TenantMemberRecord[] = [];
      for (const member of data.members) {
        const createdMember = await tx.tenantMember.create({
          data: {
            tenancyId: tenancy.id,
            name: member.name,
            mobile: member.mobile,
            email: member.email,
            address: member.address,
            dateOfBirth: member.dateOfBirth,
            birthYear: member.birthYear,
            gender: member.gender,
            aadhaar_address: member.aadhaar_address,
            aadhaar_number: member.aadhaar_number,
            aadhaar_image: member.aadhaar_image,
            relationship: member.relationship,
            joinedOn: member.joinedOn,
            leftOn: member.leftOn,
          },
        });
        members.push(createdMember);
      }

      if (data.createSecurityDeposit || data.securityDepositAmount) {
        const deposit = await tx.securityDeposit.create({
          data: {
            tenancyId: tenancy.id,
            status: "HELD",
          },
        });

        if (data.securityDepositAmount) {
          await tx.depositTransaction.create({
            data: {
              depositId: deposit.id,
              type: "RECEIVED",
              amount: data.securityDepositAmount,
              reason: data.securityDepositReason ?? "Initial security deposit",
            },
          });
        }
      }

      const occRecord = toOccupancyRecord(occupancy);
      return {
        ...toTenancyRecord(tenancy),
        currentOccupancy: occRecord,
        occupancies: [occRecord],
        rentTerms: [toRentTermRecord(rentTerm)],
        members,
        transfers: [],
        checkout: null,
      };
    });
  },

  async listMembersForOwner(
    tenancyId: string,
    ownerId: string
  ): Promise<TenantMemberRecord[] | null> {
    const tenancy = await prisma.tenancy.findFirst({
      where: { id: tenancyId, ownerId },
      select: { id: true },
    });
    if (!tenancy) return null;

    return prisma.tenantMember.findMany({
      where: { tenancyId },
      orderBy: { joinedOn: "asc" },
    });
  },

  addMemberAtomically(tenancyId, ownerId, data): Promise<TenantMemberRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const tenancy = await tx.tenancy.findFirst({
        where: { id: tenancyId, ownerId },
        include: {
          occupancies: {
            include: { room: { select: { id: true, maxResidents: true } } },
            orderBy: { startsOn: "asc" },
          },
          members: { select: { joinedOn: true, leftOn: true } },
        },
      });

      if (!tenancy) {
        throw notFound("Tenancy not found");
      }
      if (tenancy.status !== "ACTIVE") {
        throw conflict("Cannot add members to a closed tenancy");
      }
      if (data.joinedOn < tenancy.startsOn) {
        throw badRequest("Member joinedOn cannot be before tenancy startsOn");
      }
      if (tenancy.endsOn && data.joinedOn >= tenancy.endsOn) {
        throw badRequest("Member joinedOn must be before tenancy endsOn");
      }
      if (data.leftOn && tenancy.endsOn && data.leftOn > tenancy.endsOn) {
        throw badRequest("Member leftOn cannot exceed tenancy endsOn");
      }

      const overlappingOccupancies = tenancy.occupancies.filter((occ) =>
        intervalsOverlap(
          { start: occ.startsOn, end: occ.endsOn },
          { start: data.joinedOn, end: data.leftOn }
        )
      );

      if (overlappingOccupancies.length === 0) {
        throw conflict("No active room occupancy covers member dates");
      }

      const candidateIntervals = [
        ...tenancy.members.map((m) => ({ start: m.joinedOn, end: m.leftOn })),
        { start: data.joinedOn, end: data.leftOn },
      ];

      for (const occ of overlappingOccupancies) {
        if (occ.room.maxResidents !== null) {
          const checkStart =
            occ.startsOn > data.joinedOn ? occ.startsOn : data.joinedOn;
          const checkEnd =
            occ.endsOn === null
              ? data.leftOn
              : data.leftOn === null
                ? occ.endsOn
                : occ.endsOn < data.leftOn
                  ? occ.endsOn
                  : data.leftOn;

          const memberPeak = computePeakOverlapCount(
            candidateIntervals,
            checkStart,
            checkEnd
          );
          if (1 + memberPeak > occ.room.maxResidents) {
            throw conflict(`Room capacity (${occ.room.maxResidents}) exceeded`);
          }
        }
      }

      return tx.tenantMember.create({
        data: {
          tenancyId: tenancy.id,
          name: data.name,
          mobile: data.mobile,
          email: data.email,
          address: data.address,
          dateOfBirth: data.dateOfBirth,
          birthYear: data.birthYear,
          gender: data.gender,
          aadhaar_address: data.aadhaar_address,
          aadhaar_number: data.aadhaar_number,
          aadhaar_image: data.aadhaar_image,
          relationship: data.relationship,
          joinedOn: data.joinedOn,
          leftOn: data.leftOn,
        },
      });
    });
  },

  async updatePortalVisibilityForOwner(tenancyId, ownerId, input) {
    const existing = await prisma.tenancy.findFirst({
      where: { id: tenancyId, ownerId },
      select: { id: true },
    });
    if (!existing) {
      throw notFound("Tenancy not found");
    }

    const updated = await prisma.tenancy.update({
      where: { id: existing.id },
      data: {
        ...(input.showOutstanding !== undefined
          ? { portalShowOutstanding: input.showOutstanding }
          : {}),
        ...(input.showDeposit !== undefined
          ? { portalShowDeposit: input.showDeposit }
          : {}),
        ...(input.showDueDates !== undefined
          ? { portalShowDueDates: input.showDueDates }
          : {}),
      },
    });
    return toPortalVisibility(updated);
  },

  async updateMemberForOwner(
    tenancyId: string,
    memberId: string,
    ownerId: string,
    data
  ): Promise<TenantMemberRecord> {
    const member = await prisma.tenantMember.findFirst({
      where: {
        id: memberId,
        tenancyId,
        tenancy: { ownerId },
      },
      include: { tenancy: { select: { status: true } } },
    });

    if (!member) {
      throw notFound("Tenant member not found");
    }
    if (member.tenancy.status !== "ACTIVE") {
      throw conflict("Cannot update member of a closed tenancy");
    }

    return prisma.tenantMember.update({
      where: { id: member.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.mobile !== undefined ? { mobile: data.mobile } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.dateOfBirth !== undefined
          ? { dateOfBirth: data.dateOfBirth }
          : {}),
        ...(data.birthYear !== undefined ? { birthYear: data.birthYear } : {}),
        ...(data.gender !== undefined ? { gender: data.gender } : {}),
        ...(data.aadhaar_address !== undefined
          ? { aadhaar_address: data.aadhaar_address }
          : {}),
        ...(data.aadhaar_number !== undefined
          ? { aadhaar_number: data.aadhaar_number }
          : {}),
        ...(data.aadhaar_image !== undefined
          ? { aadhaar_image: data.aadhaar_image }
          : {}),
        ...(data.is_aadhaar_verified !== undefined
          ? { is_aadhaar_verified: data.is_aadhaar_verified }
          : {}),
        ...(data.relationship !== undefined
          ? { relationship: data.relationship }
          : {}),
      },
    });
  },

  async markMemberLeftForOwner(
    tenancyId: string,
    memberId: string,
    ownerId: string,
    leftOn: Date
  ): Promise<TenantMemberRecord> {
    const member = await prisma.tenantMember.findFirst({
      where: {
        id: memberId,
        tenancyId,
        tenancy: { ownerId },
      },
      include: { tenancy: { select: { status: true, endsOn: true } } },
    });

    if (!member) {
      throw notFound("Tenant member not found");
    }
    if (member.tenancy.status !== "ACTIVE") {
      throw conflict("Tenancy is already closed");
    }
    if (member.leftOn !== null) {
      throw conflict("Member has already left");
    }
    if (leftOn <= member.joinedOn) {
      throw badRequest("leftOn must be after member joinedOn");
    }
    if (member.tenancy.endsOn && leftOn > member.tenancy.endsOn) {
      throw badRequest("leftOn cannot exceed tenancy endsOn");
    }

    return prisma.tenantMember.update({
      where: { id: member.id },
      data: { leftOn },
    });
  },

  async listRentTermsForOwner(
    tenancyId: string,
    ownerId: string
  ): Promise<RentTermRecord[] | null> {
    const tenancy = await prisma.tenancy.findFirst({
      where: { id: tenancyId, ownerId },
      select: { id: true },
    });
    if (!tenancy) return null;

    const terms = await prisma.rentTerm.findMany({
      where: { tenancyId },
      orderBy: { effectiveFrom: "desc" },
    });
    return terms.map(toRentTermRecord);
  },

  createRentTermAtomically(tenancyId, ownerId, data): Promise<RentTermRecord> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const tenancy = await tx.tenancy.findFirst({
        where: { id: tenancyId, ownerId },
        include: {
          rentTerms: { orderBy: { effectiveFrom: "asc" } },
        },
      });

      if (!tenancy) {
        throw notFound("Tenancy not found");
      }
      if (tenancy.status !== "ACTIVE") {
        throw conflict("Cannot revise rent on a closed tenancy");
      }
      if (data.effectiveFrom < tenancy.startsOn) {
        throw badRequest(
          "Rent term effectiveFrom cannot be before tenancy startsOn"
        );
      }
      if (tenancy.endsOn && data.effectiveFrom >= tenancy.endsOn) {
        throw badRequest(
          "Rent term effectiveFrom must be before tenancy endsOn"
        );
      }
      if (
        data.effectiveTo &&
        tenancy.endsOn &&
        data.effectiveTo > tenancy.endsOn
      ) {
        throw badRequest("Rent term effectiveTo cannot exceed tenancy endsOn");
      }

      const duplicate = tenancy.rentTerms.find(
        (t) => t.effectiveFrom.getTime() === data.effectiveFrom.getTime()
      );
      if (duplicate) {
        throw conflict(
          "A rent term already exists for this effectiveFrom date"
        );
      }

      // Close an immediately preceding open-ended rent term if revision moves forward cleanly
      const openTerm = tenancy.rentTerms.find(
        (t) => t.effectiveTo === null && t.effectiveFrom < data.effectiveFrom
      );
      const hasTermAfterOpen =
        openTerm &&
        tenancy.rentTerms.some(
          (t) =>
            t.id !== openTerm.id && t.effectiveFrom > openTerm.effectiveFrom
        );

      const termsToCheck = tenancy.rentTerms.filter(
        (t) => !(openTerm && !hasTermAfterOpen && t.id === openTerm.id)
      );

      const overlaps = termsToCheck.some((t) =>
        intervalsOverlap(
          { start: t.effectiveFrom, end: t.effectiveTo },
          { start: data.effectiveFrom, end: data.effectiveTo }
        )
      );
      if (overlaps) {
        throw conflict("Rent term overlaps an existing rent period");
      }

      if (openTerm && !hasTermAfterOpen) {
        await tx.rentTerm.update({
          where: { id: openTerm.id },
          data: { effectiveTo: data.effectiveFrom },
        });
      }

      const created = await tx.rentTerm.create({
        data: {
          tenancyId: tenancy.id,
          monthlyRent: data.monthlyRent,
          effectiveFrom: data.effectiveFrom,
          effectiveTo: data.effectiveTo,
          reason: data.reason ?? null,
        },
      });

      return toRentTermRecord(created);
    });
  },

  transferRoomAtomically(tenancyId, ownerId, data): Promise<TransferResult> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      if (typeof (tx as { $executeRaw?: unknown }).$executeRaw === "function") {
        await tx.$executeRaw`SELECT 1 FROM "room" WHERE id = ${data.toRoomId}::uuid FOR UPDATE`;
      }

      const tenancy = await tx.tenancy.findFirst({
        where: { id: tenancyId, ownerId },
        include: {
          occupancies: { orderBy: { startsOn: "asc" } },
          members: { select: { joinedOn: true, leftOn: true } },
        },
      });

      if (!tenancy) {
        throw notFound("Tenancy not found");
      }
      if (tenancy.status !== "ACTIVE") {
        throw conflict("Cannot transfer rooms on a closed tenancy");
      }

      const existingTransfer = await tx.roomTransfer.findUnique({
        where: {
          tenancyId_transferOn: {
            tenancyId: tenancy.id,
            transferOn: data.transferOn,
          },
        },
        select: { id: true },
      });
      if (existingTransfer) {
        throw conflict(
          "A room transfer already exists for this tenancy on this date"
        );
      }

      const currentOcc = tenancy.occupancies.find(
        (occ) =>
          occ.startsOn <= data.transferOn &&
          (occ.endsOn === null || occ.endsOn > data.transferOn)
      );
      if (!currentOcc) {
        throw conflict("No active occupancy covers the transferOn date");
      }
      if (data.transferOn <= currentOcc.startsOn) {
        throw badRequest(
          "transferOn must be strictly after the current occupancy startsOn date"
        );
      }
      if (data.toRoomId === currentOcc.roomId) {
        throw badRequest("Destination room must differ from current room");
      }

      const targetRoom = await tx.room.findFirst({
        where: { id: data.toRoomId, owner_id: ownerId },
        select: { id: true, recordState: true, maxResidents: true },
      });
      if (!targetRoom) {
        throw notFound("Destination room not found");
      }
      if (targetRoom.recordState !== "ACTIVE") {
        throw conflict("Cannot transfer into an archived room");
      }

      const targetOccupancies = await tx.occupancy.findMany({
        where: { roomId: targetRoom.id, ownerId },
        select: { startsOn: true, endsOn: true },
      });

      const targetBusy = targetOccupancies.some((occ) =>
        intervalsOverlap(
          { start: occ.startsOn, end: occ.endsOn },
          { start: data.transferOn, end: currentOcc.endsOn }
        )
      );
      if (targetBusy) {
        throw conflict(
          "Destination room is already occupied during the requested dates"
        );
      }

      if (targetRoom.maxResidents !== null) {
        const memberPeak = computePeakOverlapCount(
          tenancy.members.map((m) => ({ start: m.joinedOn, end: m.leftOn })),
          data.transferOn,
          currentOcc.endsOn
        );
        if (1 + memberPeak > targetRoom.maxResidents) {
          throw conflict(
            `Destination room capacity (${targetRoom.maxResidents}) exceeded`
          );
        }
      }

      const closedOccupancy = await tx.occupancy.update({
        where: { id: currentOcc.id },
        data: { endsOn: data.transferOn },
        include: { room: { select: { number: true } } },
      });

      const newOccupancy = await tx.occupancy.create({
        data: {
          tenancyId: tenancy.id,
          ownerId,
          roomId: targetRoom.id,
          startsOn: data.transferOn,
          endsOn: currentOcc.endsOn,
        },
        include: { room: { select: { number: true } } },
      });

      const transfer = await tx.roomTransfer.create({
        data: {
          tenancyId: tenancy.id,
          ownerId,
          fromRoomId: currentOcc.roomId,
          toRoomId: targetRoom.id,
          transferOn: data.transferOn,
          reason: data.reason ?? null,
        },
      });

      return {
        transfer: toTransferRecord(transfer),
        closedOccupancy: toOccupancyRecord(closedOccupancy),
        newOccupancy: toOccupancyRecord(newOccupancy),
      };
    });
  },

  checkoutAtomically(
    tenancyId,
    ownerId,
    actorId,
    data
  ): Promise<CheckoutResult> {
    return runOwnerSerializedTransaction(prisma, ownerId, async (tx) => {
      const tenancy = await tx.tenancy.findFirst({
        where: { id: tenancyId, ownerId },
        include: {
          tenancyCheckout: true,
          occupancies: true,
          members: true,
          invoices: {
            where: { status: "ISSUED" },
            include: {
              items: {
                include: {
                  paymentAllocations: {
                    select: {
                      amount: true,
                      payment: { select: { status: true } },
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!tenancy) {
        throw notFound("Tenancy not found");
      }
      if (tenancy.status === "CANCELLED") {
        throw conflict("Cancelled tenancy cannot be checked out");
      }

      // Idempotent replay handling for already checked-out tenancies
      if (tenancy.status === "CHECKED_OUT" && tenancy.tenancyCheckout) {
        if (
          tenancy.tenancyCheckout.checkoutDate.getTime() !==
          data.checkoutDate.getTime()
        ) {
          throw conflict(
            "Tenancy is already checked out with a different checkoutDate"
          );
        }
        return {
          tenancy: toTenancyRecord(tenancy),
          checkout: toCheckoutRecord(tenancy.tenancyCheckout),
          idempotentReplay: true,
        };
      }

      if (data.checkoutDate <= tenancy.startsOn) {
        throw badRequest("checkoutDate must be after tenancy startsOn");
      }

      const openOccupancies = tenancy.occupancies.filter(
        (o) => o.endsOn === null || o.endsOn > data.checkoutDate
      );
      for (const occ of openOccupancies) {
        if (data.checkoutDate <= occ.startsOn) {
          throw badRequest(
            "checkoutDate must be after active occupancy startsOn"
          );
        }
      }

      const activeMembers = tenancy.members.filter((m) => m.leftOn === null);
      for (const member of activeMembers) {
        if (data.checkoutDate <= member.joinedOn) {
          throw badRequest(
            "checkoutDate must be after all active member joinedOn dates"
          );
        }
      }

      // Calculate outstanding dues solely from ISSUED invoices and their payment allocations
      let totalIssuedPaise = 0;
      let totalAllocatedPaise = 0;
      for (const inv of tenancy.invoices) {
        for (const item of inv.items) {
          totalIssuedPaise += toPaise(item.amount.toFixed(2));
          for (const alloc of item.paymentAllocations) {
            if (
              (alloc as { payment?: { status: string } }).payment?.status !==
              "REVERSED"
            ) {
              totalAllocatedPaise += toPaise(alloc.amount.toFixed(2));
            }
          }
        }
      }
      const pendingPaise = Math.max(0, totalIssuedPaise - totalAllocatedPaise);
      const pendingAmountSnapshot = fromPaise(pendingPaise);

      for (const occ of openOccupancies) {
        await tx.occupancy.update({
          where: { id: occ.id },
          data: { endsOn: data.checkoutDate },
        });
      }

      for (const member of activeMembers) {
        await tx.tenantMember.update({
          where: { id: member.id },
          data: { leftOn: data.checkoutDate },
        });
      }

      const updatedTenancy = await tx.tenancy.update({
        where: { id: tenancy.id },
        data: {
          status: "CHECKED_OUT",
          endsOn: data.checkoutDate,
          checkedOutAt: new Date(),
          checkoutReason: data.reason ?? null,
        },
      });

      const checkout = await tx.tenancyCheckout.create({
        data: {
          tenancyId: tenancy.id,
          checkoutDate: data.checkoutDate,
          pendingAmountSnapshot,
          reason: data.reason ?? null,
          processedById: actorId,
        },
      });

      // Immediately revoke tenant portal access upon checkout
      await tx.tenant.update({
        where: { id: tenancy.tenantId },
        data: { portalEnabled: false },
      });

      return {
        tenancy: toTenancyRecord(updatedTenancy),
        checkout: toCheckoutRecord(checkout),
        idempotentReplay: false,
      };
    });
  },
});
