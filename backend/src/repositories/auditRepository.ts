import { Prisma, type PrismaClient } from "../generated/prisma/client.js";
import type {
  AuditLogInput,
  AuditLogRecord,
  IAuditQueryRepository,
  IAuditRepository,
} from "../interfaces/audit.js";

const toNullableJson = (
  value: unknown
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined => {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
};

/**
 * Data Access Layer for immutable audit log persistence.
 */
export const createAuditRepository = (
  prisma: PrismaClient
): IAuditRepository => ({
  async create(entry: AuditLogInput): Promise<void> {
    const oldValues = toNullableJson(entry.oldValues);
    const newValues = toNullableJson(entry.newValues);

    await prisma.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        reason: entry.reason ?? null,
        ...(oldValues !== undefined ? { oldValues } : {}),
        ...(newValues !== undefined ? { newValues } : {}),
      },
    });
  },
});

/**
 * Read-only Data Access Layer for querying paginated & filtered AuditLog records.
 */
export const createAuditQueryRepository = (
  prisma: PrismaClient
): IAuditQueryRepository => ({
  async findMany(filter) {
    const createdAtFilter =
      filter.fromDate || filter.toDateExclusive
        ? {
            ...(filter.fromDate ? { gte: filter.fromDate } : {}),
            ...(filter.toDateExclusive ? { lt: filter.toDateExclusive } : {}),
          }
        : undefined;

    const where = {
      ...(filter.actorId ? { actorId: filter.actorId } : {}),
      ...(filter.entityType ? { entityType: filter.entityType } : {}),
      ...(filter.entityId ? { entityId: filter.entityId } : {}),
      ...(filter.action ? { action: filter.action } : {}),
      ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.auditLog.count({ where }),
    ]);

    const items: AuditLogRecord[] = rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      oldValues: row.oldValues,
      newValues: row.newValues,
      reason: row.reason,
      createdAt: row.createdAt,
    }));

    return { items, total };
  },
});
