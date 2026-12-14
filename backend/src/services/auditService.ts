import { forbidden } from "../errors/appError.js";
import type {
  AuditLogInput,
  AuditLogQueryInput,
  IAuditQueryRepository,
  IAuditQueryService,
  IAuditRepository,
  IAuditService,
} from "../interfaces/audit.js";
import { parseUtcDate } from "../utils/intervals.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { redactSensitiveData } from "../utils/redact.js";

export interface AuditServiceDeps {
  auditRepo: IAuditRepository;
}

export interface AuditQueryServiceDeps {
  auditQueryRepo: IAuditQueryRepository;
}

/**
 * Business service for writing redacted, immutable audit records.
 */
export const createAuditService = (deps: AuditServiceDeps): IAuditService => ({
  async record(entry: AuditLogInput): Promise<void> {
    await deps.auditRepo.create({
      ...entry,
      oldValues: redactSensitiveData(entry.oldValues),
      newValues: redactSensitiveData(entry.newValues),
    });
  },
});

const SENSITIVE_TEXT_PATTERN =
  /(password|token|secret|authorization|cookie|aadhaar|aadhar)\s*[:=]\s*\S+/gi;

const sanitizeReason = (reason: string | null): string | null => {
  if (!reason) return reason;
  return reason.replace(SENSITIVE_TEXT_PATTERN, "$1=[REDACTED]");
};

/**
 * Read-only business service for querying scoped & redacted audit logs.
 */
export const createAuditQueryService = (
  deps: AuditQueryServiceDeps
): IAuditQueryService => ({
  async listLogs(
    requesterRole: "OWNER" | "SUPER_ADMIN",
    requesterId: string,
    query: AuditLogQueryInput
  ) {
    let scopedActorId = query.actorId;
    if (requesterRole === "OWNER") {
      if (query.actorId && query.actorId !== requesterId) {
        throw forbidden("Cross-owner audit access is forbidden");
      }
      scopedActorId = requesterId;
    }

    const pagination = parsePagination(query as Record<string, unknown>);
    const fromDate = query.fromDate ? parseUtcDate(query.fromDate) : undefined;
    let toDateExclusive: Date | undefined;
    if (query.toDate) {
      toDateExclusive = parseUtcDate(query.toDate);
      toDateExclusive.setUTCDate(toDateExclusive.getUTCDate() + 1);
    }

    const { items, total } = await deps.auditQueryRepo.findMany({
      actorId: scopedActorId,
      entityType: query.entityType,
      entityId: query.entityId,
      action: query.action,
      fromDate,
      toDateExclusive,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items: items.map((item) => ({
        ...item,
        oldValues: redactSensitiveData(item.oldValues),
        newValues: redactSensitiveData(item.newValues),
        reason: sanitizeReason(item.reason),
      })),
      meta: buildPaginationMeta(total, pagination),
    };
  },
});
