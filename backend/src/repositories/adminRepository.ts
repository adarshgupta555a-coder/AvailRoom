import type { PrismaClient } from "../generated/prisma/client.js";
import type {
  AdminOwnerDetail,
  AdminOwnerSummary,
  IAdminRepository,
} from "../interfaces/admin.js";
import {
  toSubscriptionPaymentRecord,
  toSubscriptionRecord,
} from "./subscriptionRepository.js";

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
        createdAt: true,
        _count: {
          select: {
            ownedProperties: true,
            ownedRooms: true,
          },
        },
        subscriptions: {
          include: { plan: { select: planSummarySelect } },
          orderBy: { createdAt: "desc" },
        },
        subscriptionPayments: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!owner) return null;

    return {
      id: owner.id,
      name: owner.name,
      email: owner.email,
      mobile_no: owner.mobile_no,
      createdAt: owner.createdAt,
      propertyCount: owner._count.ownedProperties,
      roomCount: owner._count.ownedRooms,
      subscriptions: owner.subscriptions.map(toSubscriptionRecord),
      payments: owner.subscriptionPayments.map(toSubscriptionPaymentRecord),
    };
  },

  async ownerExists(ownerId: string): Promise<boolean> {
    const owner = await prisma.user.findFirst({
      where: { id: ownerId, role: "OWNER" },
      select: { id: true },
    });
    return owner !== null;
  },
});
