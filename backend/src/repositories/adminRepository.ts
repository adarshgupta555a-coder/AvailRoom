import type { PrismaClient } from "../generated/prisma/client.js";
import type {
  AdminOwnerDetail,
  AdminOwnerSummary,
  IAdminRepository,
  OwnerAccountStatus,
} from "../interfaces/admin.js";
import {
  toSubscriptionPaymentRecord,
  toSubscriptionRecord,
} from "./subscriptionRepository.js";
import { revokeAllRefreshSessions } from "./userRepository.js";

const toOwnerStatus = (suspendedAt: Date | null | undefined) => ({
  status: (suspendedAt ? "SUSPENDED" : "ACTIVE") as OwnerAccountStatus,
  suspendedAt: suspendedAt ?? null,
});

const planSummarySelect = {
  code: true,
  name: true,
  tier: true,
  billingInterval: true,
} as const;

/**
 * Data Access Layer for Platform Admin owner inspection queries.
 */
export const createAdminRepository = (
  prisma: PrismaClient
): IAdminRepository => ({
  async listOwners(
    skip: number,
    take: number
  ): Promise<{ items: AdminOwnerSummary[]; total: number }> {
    const where = { role: "OWNER" as const };
    const [owners, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          mobile_no: true,
          suspendedAt: true,
          createdAt: true,
          _count: {
            select: {
              ownedProperties: true,
              ownedRooms: true,
            },
          },
          subscriptions: {
            where: { state: { in: ["TRIAL", "ACTIVE", "GRACE"] } },
            include: { plan: { select: planSummarySelect } },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      items: owners.map((owner) => ({
        id: owner.id,
        name: owner.name,
        email: owner.email,
        mobile_no: owner.mobile_no,
        ...toOwnerStatus(owner.suspendedAt),
        createdAt: owner.createdAt,
        propertyCount: owner._count.ownedProperties,
        roomCount: owner._count.ownedRooms,
        liveSubscription: owner.subscriptions[0]
          ? toSubscriptionRecord(owner.subscriptions[0])
          : null,
      })),
      total,
    };
  },

  async findOwnerById(ownerId: string): Promise<AdminOwnerDetail | null> {
    const owner = await prisma.user.findFirst({
      where: { id: ownerId, role: "OWNER" },
      select: {
        id: true,
        name: true,
        email: true,
        mobile_no: true,
        suspendedAt: true,
        createdAt: true,
        _count: {
          select: {
            ownedProperties: true,
            ownedRooms: true,
            ownedTenants: true,
          },
        },
        subscriptions: {
          include: { plan: { select: planSummarySelect } },
          orderBy: { createdAt: "desc" },
        },
        subscriptionPayments: {
          orderBy: { createdAt: "desc" },
        },
        ownedProperties: {
          select: {
            id: true,
            name: true,
            addressLine1: true,
            city: true,
            state: true,
            recordState: true,
            createdAt: true,
            _count: { select: { rooms: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        },
        ownedRooms: {
          select: {
            id: true,
            number: true,
            floor: true,
            asked_rent: true,
            isAc: true,
            attachedBathroom: true,
            isFurnished: true,
            recordState: true,
            property_id: true,
            property: { select: { name: true } },
          },
          orderBy: { number: "asc" },
          take: 200,
        },
        ownedTenants: {
          select: {
            id: true,
            user_id: true,
            portalEnabled: true,
            is_aadhaar_verified: true,
            recordState: true,
            createdAt: true,
            loginUser: {
              select: {
                name: true,
                email: true,
                mobile_no: true,
              },
            },
            tenancies: {
              where: { status: "ACTIVE" },
              select: {
                id: true,
                startsOn: true,
                occupancies: {
                  where: { endsOn: null },
                  select: {
                    room: {
                      select: {
                        number: true,
                        property: { select: { name: true } },
                      },
                    },
                  },
                  take: 1,
                },
              },
              orderBy: { startsOn: "desc" },
              take: 1,
            },
          },
          orderBy: { createdAt: "desc" },
          take: 200,
        },
      },
    });

    if (!owner) return null;

    return {
      id: owner.id,
      name: owner.name,
      email: owner.email,
      mobile_no: owner.mobile_no,
      ...toOwnerStatus(owner.suspendedAt),
      createdAt: owner.createdAt,
      propertyCount: owner._count.ownedProperties,
      roomCount: owner._count.ownedRooms,
      tenantCount: owner._count.ownedTenants ?? 0,
      subscriptions: (owner.subscriptions ?? []).map(toSubscriptionRecord),
      payments: (owner.subscriptionPayments ?? []).map(
        toSubscriptionPaymentRecord
      ),
      properties: (owner.ownedProperties ?? []).map((prop) => ({
        id: prop.id,
        name: prop.name,
        addressLine1: prop.addressLine1,
        city: prop.city,
        state: prop.state,
        recordState: prop.recordState,
        roomCount: prop._count.rooms,
        createdAt: prop.createdAt,
      })),
      rooms: (owner.ownedRooms ?? []).map((room) => ({
        id: room.id,
        number: room.number,
        floor: room.floor,
        asked_rent:
          room.asked_rent !== null ? room.asked_rent.toString() : null,
        isAc: room.isAc,
        attachedBathroom: room.attachedBathroom,
        isFurnished: room.isFurnished,
        recordState: room.recordState,
        propertyId: room.property_id,
        propertyName: room.property.name,
      })),
      tenants: (owner.ownedTenants ?? []).map((tenant) => {
        const activeTenancy = tenant.tenancies[0];
        const activeOccupancy = activeTenancy?.occupancies[0];
        return {
          id: tenant.id,
          userId: tenant.user_id,
          name: tenant.loginUser.name,
          email: tenant.loginUser.email,
          mobile_no: tenant.loginUser.mobile_no,
          portalEnabled: tenant.portalEnabled,
          isAadhaarVerified: tenant.is_aadhaar_verified,
          recordState: tenant.recordState,
          createdAt: tenant.createdAt,
          activeTenancy: activeTenancy
            ? {
                id: activeTenancy.id,
                startsOn: activeTenancy.startsOn,
                roomNumber: activeOccupancy?.room.number ?? null,
                propertyName: activeOccupancy?.room.property.name ?? null,
              }
            : null,
        };
      }),
    };
  },

  setOwnerStatus(ownerId, status) {
    return prisma.$transaction(async (tx) => {
      const suspend = status === "SUSPENDED";
      const suspendedAt = suspend ? new Date() : null;
      // Conditional update: concurrent identical requests change it only once.
      const { count } = await tx.user.updateMany({
        where: {
          id: ownerId,
          role: "OWNER",
          suspendedAt: suspend ? null : { not: null },
        },
        data: { suspendedAt },
      });
      if (count === 1) {
        if (suspend) await revokeAllRefreshSessions(tx, ownerId);
        return {
          owner: { id: ownerId, ...toOwnerStatus(suspendedAt) },
          changed: true,
        };
      }

      const owner = await tx.user.findFirst({
        where: { id: ownerId, role: "OWNER" },
        select: { suspendedAt: true },
      });
      return owner
        ? {
            owner: { id: ownerId, ...toOwnerStatus(owner.suspendedAt) },
            changed: false,
          }
        : null;
    });
  },

  async ownerExists(ownerId: string): Promise<boolean> {
    const owner = await prisma.user.findFirst({
      where: { id: ownerId, role: "OWNER" },
      select: { id: true },
    });
    return owner !== null;
  },
});
