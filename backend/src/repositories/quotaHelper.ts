import { AppError } from "../errors/appError.js";
import { Prisma, type PrismaClient } from "../generated/prisma/client.js";

export interface OwnerLimits {
  propertyLimit: number | null;
  roomLimit: number | null;
}

/**
 * Returns the current business date in IST (Asia/Kolkata) normalized to UTC midnight
 * for consistent `@db.Date` comparisons.
 */
export const getBusinessDateUtc = (now = new Date()): Date => {
  const istMs = now.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  return new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate())
  );
};

/**
 * Occupancy predicate for rooms currently occupied as of `asOfDate`.
 */
export const currentOccupancyFilter = (asOfDate: Date) => ({
  tenancy: { status: "ACTIVE" as const },
  startsOn: { lte: asOfDate },
  OR: [{ endsOn: null }, { endsOn: { gt: asOfDate } }],
});

/**
 * Occupancy predicate blocking archival (currently occupied or future active occupancy).
 */
export const blockingOccupancyFilter = (asOfDate: Date) => ({
  tenancy: { status: "ACTIVE" as const },
  OR: [{ endsOn: null }, { endsOn: { gt: asOfDate } }],
});

/**
 * Executes a callback in a Serializable transaction with an owner row-level lock
 * in PostgreSQL to prevent concurrent quota bypasses.
 */
export const runOwnerSerializedTransaction = async <T>(
  prisma: PrismaClient,
  ownerId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> => {
  return prisma.$transaction(
    async (tx) => {
      if (typeof (tx as { $executeRaw?: unknown }).$executeRaw === "function") {
        await tx.$executeRaw`SELECT 1 FROM "user" WHERE id = ${ownerId}::uuid FOR UPDATE`;
      }
      return fn(tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
};

/**
 * Resolves effective property/room limits from the owner's live subscription snapshots,
 * falling back to the DB `FREE` plan record (never hardcoded).
 */
export const resolveOwnerQuotaLimits = async (
  tx: Prisma.TransactionClient,
  ownerId: string,
  now = new Date()
): Promise<OwnerLimits> => {
  const liveSub = await tx.subscription.findFirst({
    where: {
      ownerId,
      state: { in: ["TRIAL", "ACTIVE", "GRACE"] },
    },
    orderBy: { createdAt: "desc" },
    select: {
      state: true,
      endsAt: true,
      graceEndsAt: true,
      propertyLimitSnapshot: true,
      roomLimitSnapshot: true,
    },
  });

  if (liveSub) {
    const withinTerm = !liveSub.endsAt || liveSub.endsAt > now;
    const withinGrace = Boolean(
      liveSub.graceEndsAt && liveSub.graceEndsAt > now
    );
    if (withinTerm || withinGrace) {
      return {
        propertyLimit: liveSub.propertyLimitSnapshot,
        roomLimit: liveSub.roomLimitSnapshot,
      };
    }
  }

  const freePlan = await tx.plan.findUnique({
    where: { code: "FREE" },
    select: { propertyLimit: true, roomLimit: true },
  });

  if (!freePlan) {
    throw new AppError(
      500,
      "Default FREE plan is not configured in database",
      "PLAN_CONFIG_MISSING"
    );
  }

  return {
    propertyLimit: freePlan.propertyLimit,
    roomLimit: freePlan.roomLimit,
  };
};
