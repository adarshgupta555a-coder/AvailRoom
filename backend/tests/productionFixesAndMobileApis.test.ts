import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createUploadController } from "../src/controllers/uploadController.js";
import { Prisma } from "../src/generated/prisma/client.js";
import {
  createAuthMiddleware,
  createJwtTokenService,
} from "../src/middlewares/authMiddleware.js";
import { createErrorHandler } from "../src/middlewares/errorHandler.js";
import { createInvoiceRepository } from "../src/repositories/invoiceRepository.js";
import { createNotificationRepository } from "../src/repositories/notificationRepository.js";
import { createRoomRepository } from "../src/repositories/roomRepository.js";
import { createTenancyRepository } from "../src/repositories/tenancyRepository.js";
import { createTenantRepository } from "../src/repositories/tenantRepository.js";
import { createUserRepository } from "../src/repositories/userRepository.js";
import { createUploadRouter } from "../src/routes/uploadRoutes.js";
import { createRefreshSessionRepository } from "../src/repositories/refreshSessionRepository.js";
import { createAuthService } from "../src/services/authService.js";
import { createInvoiceService } from "../src/services/invoiceService.js";
import { createPasswordHasher } from "../src/utils/password.js";
import { createRefreshSessionMock } from "./helpers/refreshSessionMock.js";

const SECRET = "test-secret-minimum-sixteen-chars";

describe("Production fixes, performance queries & mobile APIs", () => {
  it("handles Prisma P2022 and P2010 errors explicitly in errorHandler", async () => {
    const app = express();
    app.get("/p2022", () => {
      throw new Prisma.PrismaClientKnownRequestError(
        "The column payment.status does not exist",
        { code: "P2022", clientVersion: "7.10.1" }
      );
    });
    app.get("/p2010", () => {
      throw new Prisma.PrismaClientKnownRequestError("Raw query failed", {
        code: "P2010",
        clientVersion: "7.10.1",
      });
    });
    app.use(createErrorHandler(false, createLogger({ level: "silent" })));

    const res22 = await request(app).get("/p2022");
    expect(res22.status).toBe(500);
    expect(res22.body.code).toBe("DATABASE_SCHEMA_ERROR");
    expect(res22.body.message).toContain("P2022");

    const res10 = await request(app).get("/p2010");
    expect(res10.status).toBe(500);
    expect(res10.body.code).toBe("DATABASE_SCHEMA_ERROR");
  });

  it("throws 500 RBAC_SEED_MISSING in createOwnerWithDefaultRole when OWNER role is missing", async () => {
    const mockPrisma = {
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          user: {
            create: vi.fn(async () => ({
              id: "u-1",
              name: "Owner",
              email: null,
              mobile_no: "+919999999999",
              role: "OWNER",
              createdAt: new Date(),
            })),
          },
          accessRole: {
            findUnique: vi.fn(async () => null),
          },
          userRoleAssignment: {
            create: vi.fn(),
          },
        }),
    };

    const userRepo = createUserRepository(mockPrisma as never);
    await expect(
      userRepo.createOwnerWithDefaultRole({
        name: "Owner",
        mobile_no: "+919999999999",
        passwordHash: "hash",
      })
    ).rejects.toMatchObject({
      statusCode: 500,
      code: "RBAC_SEED_MISSING",
    });
  });

  it("rejects createDraftInvoice with 400 when dueDate is before defaulted issueDate", async () => {
    const invoiceService = createInvoiceService({
      invoiceRepo: {
        listByOwner: vi.fn(),
        findByIdForOwner: vi.fn(),
        createDraftAtomically: vi.fn(),
        updateDraftAtomically: vi.fn(),
        issueForOwner: vi.fn(),
        voidForOwner: vi.fn(),
      },
      auditService: { record: vi.fn(), listLogs: vi.fn() },
    });

    await expect(
      invoiceService.createDraftInvoice("owner-1", {
        tenancyId: "00000000-0000-4000-8000-000000000001",
        billingYear: 2026,
        billingMonth: 12,
        dueDate: "2000-01-01",
        includeUtilityCharges: true,
        extraItems: [],
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "BAD_REQUEST",
    });
  });

  it("pushes skip/take and count into Prisma in invoiceRepository.listByOwner", async () => {
    const findMany = vi.fn(async () => []);
    const count = vi.fn(async () => 42);
    const repo = createInvoiceRepository({
      invoice: { findMany, count },
    } as never);

    const res = await repo.listByOwner({
      ownerId: "owner-1",
      skip: 20,
      take: 10,
      asOfDate: new Date("2026-12-20T00:00:00.000Z"),
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 10 })
    );
    expect(count).toHaveBeenCalledTimes(1);
    expect(res.total).toBe(42);
  });

  it("includes currentMonthlyRent in tenancy list and omits Aadhaar fields in detail member projection", async () => {
    const findMany = vi.fn(async () => [
      {
        id: "ten-1",
        tenantId: "t-1",
        ownerId: "owner-1",
        startsOn: new Date("2026-01-01T00:00:00.000Z"),
        endsOn: null,
        status: "ACTIVE",
        checkedOutAt: null,
        checkoutReason: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        rentTerms: [
          {
            id: "rt-1",
            monthlyRent: { toFixed: () => "12500.00" },
            effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
            effectiveTo: null,
          },
        ],
      },
    ]);
    const count = vi.fn(async () => 1);
    const findFirst = vi.fn(async () => null);

    const repo = createTenancyRepository({
      tenancy: { findMany, count, findFirst },
    } as never);

    const listRes = await repo.listByOwner({
      ownerId: "owner-1",
      skip: 0,
      take: 10,
    });
    expect(listRes.items[0]?.currentMonthlyRent).toBe("12500.00");
    expect(listRes.items[0]?.activeRentTerm?.id).toBe("rt-1");

    await repo.findDetailForOwner("ten-1", "owner-1");
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          members: expect.objectContaining({
            select: expect.not.objectContaining({
              aadhaar_number: true,
              aadhaar_address: true,
              aadhaar_image: true,
            }),
          }),
        }),
      })
    );
  });

  it("supports refresh, change-password, forgot-password, and reset-password flows", async () => {
    const passwordHasher = createPasswordHasher();
    let storedHash = await passwordHasher.hash("OldPass123!");
    let savedResetHash: string | null = null;
    const sentEmails: Array<{ to: string; text: string }> = [];

    const userRecord = {
      id: "owner-1",
      name: "Owner",
      email: "owner@example.com",
      mobile_no: "+919876543210",
      role: "OWNER" as const,
      createdAt: new Date(),
      get password() {
        return storedHash;
      },
      primaryTenantProfile: null,
    };

    const authService = createAuthService({
      refreshSessionRepo: createRefreshSessionRepository({
        refreshSession: createRefreshSessionMock(),
      } as never),
      userRepo: {
        findById: vi.fn(async () => userRecord),
        findAuthByIdentifier: vi.fn(async () => userRecord),
        findAuthById: vi.fn(async () => userRecord),
        existsByEmailOrMobile: vi.fn(),
        createOwnerWithDefaultRole: vi.fn(),
        updatePassword: vi.fn(async (_id, hash) => {
          storedHash = hash;
        }),
        createPasswordResetToken: vi.fn(async (_id, tokenHash) => {
          savedResetHash = tokenHash;
        }),
        consumePasswordResetToken: vi.fn(async (tokenHash, newHash) => {
          if (savedResetHash && tokenHash === savedResetHash) {
            storedHash = newHash;
            savedResetHash = null;
            return "owner-1";
          }
          return null;
        }),
      },
      passwordHasher,
      tokenService: createJwtTokenService(SECRET),
      rbacService: {
        getPermissions: vi.fn(async () => new Set(["property.read"])),
        hasPermission: vi.fn(async () => true),
      },
      auditService: { record: vi.fn(), listLogs: vi.fn() },
      emailSender: {
        sendEmail: vi.fn(async (input) => {
          sentEmails.push({ to: input.to, text: input.text });
          return { messageId: "m-1" };
        }),
      },
    });

    const loginRes = await authService.login({
      identifier: "owner@example.com",
      password: "OldPass123!",
    });
    expect(loginRes.refreshToken).toBeTruthy();

    const refreshed = await authService.refresh!(loginRes.refreshToken!);
    expect(refreshed.token).toBeTruthy();
    expect(refreshed.permissions).toContain("property.read");

    await authService.changePassword!("owner-1", "OldPass123!", "NewPass456!");
    await expect(
      authService.login({
        identifier: "owner@example.com",
        password: "NewPass456!",
      })
    ).resolves.toMatchObject({ user: { id: "owner-1" } });

    await authService.forgotPassword!("owner@example.com");
    expect(sentEmails).toHaveLength(1);
    const rawToken = sentEmails[0]!.text.split(": ").pop()!.trim();
    await authService.resetPassword!(rawToken, "ResetPass789!");

    await expect(
      authService.login({
        identifier: "owner@example.com",
        password: "ResetPass789!",
      })
    ).resolves.toMatchObject({ user: { id: "owner-1" } });
  });

  it("archives tenant cleanly and blocks archiving tenant with active tenancy", async () => {
    const repo = createTenantRepository({
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          tenant: {
            findFirst: vi.fn(async () => ({
              id: "ten-profile-1",
              recordState: "ACTIVE",
            })),
            update: vi.fn(),
          },
          tenancy: {
            findFirst: vi.fn(async () => ({ id: "active-tenancy-1" })),
          },
        }),
    } as never);

    await expect(
      repo.archiveForOwner!("ten-profile-1", "owner-1")
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("lists all owner rooms in roomRepository.listByOwner", async () => {
    const findMany = vi.fn(async () => []);
    const count = vi.fn(async () => 0);
    const repo = createRoomRepository({
      room: { findMany, count },
    } as never);

    await repo.listByOwner!({
      ownerId: "owner-1",
      occupancyStatus: "VACANT",
      skip: 0,
      take: 20,
      asOfDate: new Date("2026-12-20T00:00:00.000Z"),
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          owner_id: "owner-1",
        }),
      })
    );
  });

  it("uploads image via POST /api/v1/uploads to local storage", async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), "avail-upload-"));
    try {
      const tokenService = createJwtTokenService(SECRET);
      const authenticate = createAuthMiddleware(tokenService.verify);
      const app = express();
      app.use(
        "/api/v1/uploads",
        createUploadRouter({
          uploadController: createUploadController({ uploadDir: tmpDir }),
          authenticate,
        })
      );
      app.use(createErrorHandler(false, createLogger({ level: "silent" })));

      const token = tokenService.sign({ id: "owner-1", role: "OWNER" });
      const res = await request(app)
        .post("/api/v1/uploads")
        .set("Authorization", `Bearer ${token}`)
        .attach("file", Buffer.from("fake-png-bytes"), {
          filename: "room.png",
          contentType: "image/png",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.storage).toBe("local");
      expect(res.body.data.url).toContain("/uploads/owner-1/");
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("defaults notification list to IN_APP and excludes SKIPPED from unreadCount", async () => {
    const findMany = vi.fn(async () => []);
    const count = vi.fn(async () => 0);
    const repo = createNotificationRepository({
      notification: { findMany, count },
    } as never);

    await repo.listUserNotifications({
      userId: "user-1",
      skip: 0,
      take: 20,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "user-1",
          channel: "IN_APP",
        }),
      })
    );
    expect(count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "user-1",
          channel: "IN_APP",
          readAt: null,
          status: { not: "SKIPPED" },
        }),
      })
    );
  });

  it("matches both 10-digit and +91 mobile formats in findAuthByIdentifier", async () => {
    const findFirst = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "u-91",
        name: "Owner",
        email: null,
        mobile_no: "+919876543210",
        role: "OWNER",
        createdAt: new Date(),
        password: "hash",
        primaryTenantProfile: null,
      });
    const repo = createUserRepository({
      user: { findFirst },
    } as never);

    const found = await repo.findAuthByIdentifier("9876543210");
    expect(found?.mobile_no).toBe("+919876543210");
    expect(findFirst).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ where: { mobile_no: "9876543210" } })
    );
    expect(findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ where: { mobile_no: "+919876543210" } })
    );
  });

  it("filters unpaidOnly and collectionStatus in invoiceRepository.listByOwner", async () => {
    const mockInvoices = [
      {
        id: "inv-paid",
        tenancyId: "ten-1",
        billingMonth: 11,
        billingYear: 2026,
        issueDate: new Date("2026-11-01"),
        dueDate: new Date("2026-11-05"),
        status: "ISSUED",
        totalAmount: { toFixed: () => "5000.00" },
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [
          {
            id: "i-1",
            invoiceId: "inv-paid",
            type: "RENT",
            description: "Rent",
            amount: { toFixed: () => "5000.00" },
            createdAt: new Date(),
            paymentAllocations: [
              {
                amount: { toFixed: () => "5000.00" },
                payment: { status: "POSTED" },
              },
            ],
          },
        ],
      },
      {
        id: "inv-partial",
        tenancyId: "ten-1",
        billingMonth: 12,
        billingYear: 2026,
        issueDate: new Date("2026-12-01"),
        dueDate: new Date("2026-12-05"),
        status: "ISSUED",
        totalAmount: { toFixed: () => "5000.00" },
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [
          {
            id: "i-2",
            invoiceId: "inv-partial",
            type: "RENT",
            description: "Rent",
            amount: { toFixed: () => "5000.00" },
            createdAt: new Date(),
            paymentAllocations: [
              {
                amount: { toFixed: () => "2000.00" },
                payment: { status: "POSTED" },
              },
            ],
          },
        ],
      },
    ];

    const repo = createInvoiceRepository({
      invoice: {
        findMany: vi.fn(async () => mockInvoices),
      },
    } as never);

    const unpaidRes = await repo.listByOwner({
      ownerId: "owner-1",
      unpaidOnly: true,
      skip: 0,
      take: 20,
      asOfDate: new Date("2026-12-20"),
    });
    expect(unpaidRes.items).toHaveLength(1);
    expect(unpaidRes.items[0]?.id).toBe("inv-partial");

    const partialRes = await repo.listByOwner({
      ownerId: "owner-1",
      collectionStatus: "PARTIAL",
      skip: 0,
      take: 20,
      asOfDate: new Date("2026-12-20"),
    });
    expect(partialRes.items).toHaveLength(1);
    expect(partialRes.items[0]?.id).toBe("inv-partial");
  });
});
