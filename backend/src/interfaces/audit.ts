import type { AuditAction } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface AuditLogInput {
  actorId?: string | null | undefined;
  action: AuditAction;
  entityType: string;
  entityId?: string | null | undefined;
  oldValues?: unknown;
  newValues?: unknown;
  reason?: string | null | undefined;
}

export interface AuditLogRecord {
  id: string;
  actorId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  oldValues: unknown;
  newValues: unknown;
  reason: string | null;
  createdAt: Date;
}

export interface AuditLogQueryInput {
  actorId?: string | undefined;
  entityType?: string | undefined;
  entityId?: string | undefined;
  action?: AuditAction | undefined;
  fromDate?: string | undefined;
  toDate?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface IAuditRepository {
  create(entry: AuditLogInput): Promise<void>;
}

export interface IAuditQueryRepository {
  findMany(filter: {
    actorId?: string | undefined;
    entityType?: string | undefined;
    entityId?: string | undefined;
    action?: AuditAction | undefined;
    fromDate?: Date | undefined;
    toDateExclusive?: Date | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: AuditLogRecord[]; total: number }>;
}

export interface IAuditService {
  record(entry: AuditLogInput): Promise<void>;
}

export interface IAuditQueryService {
  listLogs(
    requesterRole: "OWNER" | "SUPER_ADMIN",
    requesterId: string,
    query: AuditLogQueryInput
  ): Promise<{ items: AuditLogRecord[]; meta: PaginationMeta }>;
}
