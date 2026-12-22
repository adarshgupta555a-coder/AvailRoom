import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createTenantController } from "../src/controllers/tenantController.js";
import {
  createAuthMiddleware,
  createJwtTokenService,
} from "../src/middlewares/authMiddleware.js";
import { createErrorHandler } from "../src/middlewares/errorHandler.js";
import { createTenantRepository } from "../src/repositories/tenantRepository.js";
import { createTenantRouter } from "../src/routes/tenantRoutes.js";
import { createTenantService } from "../src/services/tenantService.js";
import { createPasswordHasher } from "../src/utils/password.js";

const SECRET = "test-secret-minimum-sixteen-chars";

describe("Bulk Tenant Import, Sample Download & Existing Tenant Switch", () => {
  const setup = () => {
    const createdUsers: Array<Record<string, unknown>> = [];
    const createdTenants: Array<Record<string, unknown>> = [];
    const createdTenancies: Array<Record<string, unknown>> = [];
    const createdRentTerms: Array<Record<string, unknown>> = [];
    const createdDeposits: Array<Record<string, unknown>> = [];
    const createdMeterReadings: Array<Record<string, unknown>> = [];

    const propId = "00000000-0000-4000-8000-000000000010";
    const roomId = "00000000-0000-4000-8000-000000000020";

    const mockPrisma = {
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(mockPrisma),
      user: {
        findMany: vi.fn(async () => []),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `00000000-0000-4000-8000-00000000010${createdUsers.length + 1}`,
            ...data,
          };
          createdUsers.push(row);
          return row;
        }),
      },
      accessRole: {
        findUnique: vi.fn(async () => ({ id: "role-tenant", isActive: true })),
      },
      userRoleAssignment: {
        create: vi.fn(async () => undefined),
      },
      tenant: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const user = createdUsers.find((u) => u.id === data.user_id)!;
          const row = {
            id: `00000000-0000-4000-8000-00000000020${createdTenants.length + 1}`,
            ...data,
            recordState: "ACTIVE",
            createdAt: new Date(),
            updatedAt: new Date(),
            loginUser: {
              id: user.id,
              name: user.name,
              email: user.email ?? null,
              mobile_no: user.mobile_no,
              address: user.address ?? null,
              dateOfBirth: user.dateOfBirth ?? null,
              birthYear: user.birthYear ?? null,
              gender: user.gender ?? null,
            },
          };
          createdTenants.push(row);
          return row;
        }),
      },
      room: {
        findFirst: vi.fn(async () => ({
          id: roomId,
          number: "101",
          recordState: "ACTIVE",
          maxResidents: 3,
          asked_rent: { toFixed: () => "6000.00" },
        })),
      },
      occupancy: {
        findMany: vi.fn(async () => []),
        create: vi.fn(async () => undefined),
      },
      tenancy: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `00000000-0000-4000-8000-00000000030${createdTenancies.length + 1}`,
            ...data,
          };
          createdTenancies.push(row);
          return row;
        }),
      },
      rentTerm: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          createdRentTerms.push(data);
          return data;
        }),
      },
      tenantMember: {
        createMany: vi.fn(async () => ({ count: 1 })),
      },
      securityDeposit: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: "dep-1", ...data };
          createdDeposits.push(row);
          return row;
        }),
      },
      depositTransaction: {
        create: vi.fn(async () => undefined),
      },
      meterReading: {
        findFirst: vi.fn(async () => null),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          createdMeterReadings.push(data);
          return data;
        }),
      },
    };

    const repo = createTenantRepository(mockPrisma as never);
    const service = createTenantService({
      tenantRepo: repo,
      passwordHasher: createPasswordHasher(),
      auditService: { record: vi.fn(), listLogs: vi.fn() },
    });
    const controller = createTenantController({ tenantService: service });
    const tokenService = createJwtTokenService(SECRET);
    const authenticate = createAuthMiddleware(tokenService.verify);

    const app = express();
    app.use(express.json());
    app.use(
      "/api/v1/tenants",
      createTenantRouter({
        tenantController: controller,
        authenticate,
        requirePermission: () => (_req, _res, next) => next(),
      })
    );
    app.use(createErrorHandler(false, createLogger({ level: "silent" })));

    const token = tokenService.sign({ id: "owner-1", role: "OWNER" });
    return {
      app,
      token,
      propId,
      roomId,
      createdTenancies,
      createdRentTerms,
      createdDeposits,
      createdMeterReadings,
    };
  };

  it("downloads sample JSON template from GET /api/v1/tenants/bulk-import/sample", async () => {
    const { app, token } = setup();
    const res = await request(app)
      .get("/api/v1/tenants/bulk-import/sample")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.headers["content-disposition"]).toContain(
      "tenants-bulk-import-sample.json"
    );
    const parsed = JSON.parse(res.text) as {
      tenants: Array<{ dueDay: number; roomNumber: string }>;
    };
    expect(parsed.tenants.length).toBeGreaterThanOrEqual(1);
    expect(parsed.tenants[0]?.dueDay).toBeDefined();
    expect(parsed.tenants[0]?.roomNumber).toBeDefined();
  });

  it("imports existing tenants from uploaded JSON file with room, rent, dueDay, deposit & meter reading", async () => {
    const {
      app,
      token,
      propId,
      createdTenancies,
      createdRentTerms,
      createdDeposits,
      createdMeterReadings,
    } = setup();

    const jsonBuffer = Buffer.from(
      JSON.stringify({
        propertyId: propId,
        tenants: [
          {
            name: "Existing Resident",
            mobile_no: "+919876543210",
            roomNumber: "101",
            startsOn: "2026-01-01",
            monthlyRent: "7500.00",
            dueDay: 5,
            securityDepositAmount: "15000.00",
            electricityMeterReading: "1234.500",
            meterReadAt: "2026-12-01",
            members: [
              {
                name: "Co Resident",
                mobile: "9876543219",
                aadhaar_number: "123456789012",
                joinedOn: "2026-01-01",
              },
            ],
          },
        ],
      })
    );

    const res = await request(app)
      .post("/api/v1/tenants/bulk-import")
      .set("Authorization", `Bearer ${token}`)
      .attach("file", jsonBuffer, {
        filename: "tenants.json",
        contentType: "application/json",
      });

    expect(res.status).toBe(201);
    expect(res.body.data.importedCount).toBe(1);
    expect(res.body.data.items[0]).toMatchObject({
      roomNumber: "101",
      monthlyRent: "7500.00",
      dueDay: 5,
    });
    expect(createdTenancies[0]?.dueDay).toBe(5);
    expect(createdRentTerms[0]?.monthlyRent).toBe("7500.00");
    expect(createdDeposits).toHaveLength(1);
    expect(createdMeterReadings[0]?.reading).toBe("1234.500");
  });

  it("supports single tenant creation with isExistingTenant toggle on/off", async () => {
    const {
      app,
      token,
      roomId,
      createdTenancies,
      createdRentTerms,
      createdMeterReadings,
    } = setup();

    // Missing roomId/startsOn when isExistingTenant=true returns 400
    const badRes = await request(app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Invalid Existing",
        mobile_no: "+919876500001",
        isExistingTenant: true,
      });
    expect(badRes.status).toBe(400);

    // Valid existing tenant creation defaults monthlyRent from room.asked_rent
    const okRes = await request(app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Single Existing",
        mobile_no: "+919876500002",
        isExistingTenant: true,
        roomId,
        startsOn: "2026-02-01",
        dueDay: 10,
        electricityMeterReading: "500.000",
      });

    expect(okRes.status).toBe(201);
    expect(createdTenancies).toHaveLength(1);
    expect(createdTenancies[0]?.dueDay).toBe(10);
    expect(createdRentTerms[0]?.monthlyRent).toBe("6000.00");
    expect(createdMeterReadings[0]?.reading).toBe("500.000");

    // Roommate without required mobile & aadhaar_number is rejected with 400
    const missingMemberAadhaarRes = await request(app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Primary With Bad Roommate",
        mobile_no: "+919876500003",
        isExistingTenant: true,
        roomId,
        startsOn: "2026-02-01",
        members: [{ name: "Roommate Only Name" }],
      });
    expect(missingMemberAadhaarRes.status).toBe(400);
  });
});
