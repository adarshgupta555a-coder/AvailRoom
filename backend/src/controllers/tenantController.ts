import type { RequestHandler } from "express";
import { badRequest, unauthorized } from "../errors/appError.js";
import type { ITenantService } from "../interfaces/tenant.js";
import { resolveScopedOwnerId } from "../middlewares/permissionMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uuidParamSchema } from "../validators/subscriptionValidator.js";
import {
  bulkImportTenantsSchema,
  createTenantSchema,
  tenantListQuerySchema,
  updateTenantLoginSchema,
  updateTenantSchema,
} from "../validators/tenantValidator.js";

export interface TenantControllerDeps {
  tenantService: ITenantService;
}

export interface TenantController {
  listTenants: RequestHandler;
  getTenant: RequestHandler;
  createTenant: RequestHandler;
  bulkImportTenants: RequestHandler;
  downloadBulkImportSample: RequestHandler;
  updateTenant: RequestHandler;
  updateTenantLogin: RequestHandler;
  archiveTenant: RequestHandler;
}

const BULK_IMPORT_SAMPLE_JSON = {
  propertyId: "00000000-0000-4000-8000-000000000001",
  tenants: [
    {
      name: "Aarav Sharma",
      mobile_no: "+919876543210",
      email: "aarav.sharma@example.com",
      portalEnabled: false,
      roomNumber: "101",
      startsOn: "2026-01-01",
      monthlyRent: "6000.00",
      dueDay: 5,
      securityDepositAmount: "12000.00",
      securityDepositReason: "Existing security deposit",
      electricityMeterReading: "1450.500",
      waterMeterReading: "320.000",
      meterReadAt: "2026-12-01",
      address: "Jaipur, Rajasthan",
      gender: "MALE",
      members: [
        {
          name: "Rohan Sharma",
          mobile: "9876543211",
          aadhaar_number: "1234-5678-9012",
          relationship: "Brother",
          joinedOn: "2026-01-01",
        },
      ],
    },
    {
      name: "Priya Verma",
      mobile_no: "9876500002",
      portalEnabled: false,
      roomNumber: "TS-02",
      startsOn: "2026-03-15",
      monthlyRent: "3500.00",
      dueDay: 10,
      securityDepositAmount: "7000.00",
      electricityMeterReading: "820.000",
      meterReadAt: "2026-12-01",
      members: [],
    },
  ],
};

/**
 * HTTP controller for owner-scoped primary Tenant profiles and portal credentials.
 */
export const createTenantController = (
  deps: TenantControllerDeps
): TenantController => ({
  listTenants: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const query = tenantListQuerySchema.parse(req.query);
    const result = await deps.tenantService.listTenants(ownerId, query);

    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  }),

  getTenant: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(
      req.user,
      typeof req.query.ownerId === "string" ? req.query.ownerId : undefined
    );
    const { id } = uuidParamSchema.parse(req.params);
    const tenant = await deps.tenantService.getTenant(ownerId, id);

    res.status(200).json({
      success: true,
      data: { tenant },
    });
  }),

  createTenant: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const body = createTenantSchema.parse(req.body);
    const tenant = await deps.tenantService.createTenant(ownerId, body);

    res.status(201).json({
      success: true,
      data: { tenant },
    });
  }),

  downloadBulkImportSample: asyncHandler(async (_req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="tenants-bulk-import-sample.json"'
    );
    res.status(200).send(JSON.stringify(BULK_IMPORT_SAMPLE_JSON, null, 2));
  }),

  bulkImportTenants: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);

    let rawPayload: unknown = req.body;
    if (req.file) {
      try {
        rawPayload = JSON.parse(req.file.buffer.toString("utf8"));
      } catch {
        throw badRequest("Uploaded file must contain valid UTF-8 JSON");
      }
    }

    const parsed = bulkImportTenantsSchema.parse(rawPayload);
    const result = await deps.tenantService.bulkImportTenants?.(
      ownerId,
      parsed
    );

    res.status(201).json({
      success: true,
      data: result,
    });
  }),

  updateTenant: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateTenantSchema.parse(req.body);
    const tenant = await deps.tenantService.updateTenant(ownerId, id, body);

    res.status(200).json({
      success: true,
      data: { tenant },
    });
  }),

  updateTenantLogin: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const body = updateTenantLoginSchema.parse(req.body);
    const tenant = await deps.tenantService.updateTenantLogin(
      ownerId,
      id,
      body
    );

    res.status(200).json({
      success: true,
      data: { tenant },
    });
  }),

  archiveTenant: asyncHandler(async (req, res) => {
    if (!req.user) throw unauthorized();
    const ownerId = resolveScopedOwnerId(req.user);
    const { id } = uuidParamSchema.parse(req.params);
    const tenant = await deps.tenantService.archiveTenant?.(ownerId, id);

    res.status(200).json({
      success: true,
      data: { tenant },
    });
  }),
});
