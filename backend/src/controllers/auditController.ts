import type { RequestHandler } from "express";
import { forbidden, unauthorized } from "../errors/appError.js";
import type { IAuditQueryService } from "../interfaces/audit.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { auditLogQuerySchema } from "../validators/auditValidator.js";

export interface AuditControllerDeps {
  auditQueryService: IAuditQueryService;
}

export interface AuditController {
  listLogs: RequestHandler;
}

/**
 * HTTP controller for querying scoped & redacted audit logs (`/api/v1/audit-logs`).
 */
export const createAuditController = (
  deps: AuditControllerDeps
): AuditController => ({
  listLogs: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    if (req.user.role !== "OWNER" && req.user.role !== "SUPER_ADMIN") {
      throw forbidden("Insufficient permissions to view audit logs");
    }

    const query = auditLogQuerySchema.parse(req.query);
    const result = await deps.auditQueryService.listLogs(
      req.user.role,
      req.user.id,
      query
    );

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),
});
