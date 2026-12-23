import { Router } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { IAuditRepository } from "../src/interfaces/audit.js";
import { resolveScopedOwnerId } from "../src/middlewares/permissionMiddleware.js";
import { createAuditRepository } from "../src/repositories/auditRepository.js";
import { createRbacRepository } from "../src/repositories/rbacRepository.js";
import { createAuditService } from "../src/services/auditService.js";
import {
  formatInr,
  fromPaise,
  multiplyUnitsByRateToPaise,
  subtractPaise,
  sumPaise,
  toPaise,
} from "../src/utils/money.js";
import {
  buildPaginationMeta,
  parsePagination,
} from "../src/utils/pagination.js";
import { createPasswordHasher } from "../src/utils/password.js";
import { redactSensitiveData } from "../src/utils/redact.js";

describe("Core utilities", () => {
  it("hashes and verifies passwords with argon2id", async () => {
    const hasher = createPasswordHasher();
    const hash = await hasher.hash("StrongPass@123");

    expect(hash).toContain("$argon2id$");
    expect(await hasher.verify(hash, "StrongPass@123")).toBe(true);
    expect(await hasher.verify(hash, "WrongPass")).toBe(false);
  });

  it("performs exact paise arithmetic and INR formatting", () => {
    const rent = toPaise("8000.00");
    const electricity = multiplyUnitsByRateToPaise("75.5", "8.00");
    const water = toPaise(200);
    const total = sumPaise([rent, electricity, water]);
    const remaining = subtractPaise(total, toPaise("604.00"));

    expect(rent).toBe(800000);
    expect(electricity).toBe(60400);
    expect(fromPaise(total)).toBe("8804.00");
    expect(fromPaise(remaining)).toBe("8200.00");
    expect(formatInr(remaining)).toContain("8,200.00");
    expect(() => toPaise("12.345")).toThrow(/Invalid monetary amount/);
  });

  it("parses pagination bounds and computes metadata", () => {
    const params = parsePagination(
      { page: "2", limit: "500" },
      { maxLimit: 50 }
    );
    expect(params).toEqual({ page: 2, limit: 50, skip: 50 });

    const meta = buildPaginationMeta(120, params);
    expect(meta).toEqual({ page: 2, limit: 50, total: 120, totalPages: 3 });
  });

  it("redacts sensitive fields recursively for audit logs", () => {
    const redacted = redactSensitiveData({
      name: "Ravi",
      password: "secret",
      nested: {
        aadhaarNo: "1234-5678-9012",
        token: "jwt-token",
        rent: "8000.00",
      },
    }) as Record<string, unknown>;

    expect(redacted.name).toBe("Ravi");
    expect(redacted.password).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).aadhaarNo).toBe(
      "[REDACTED]"
    );
    expect((redacted.nested as Record<string, unknown>).token).toBe(
      "[REDACTED]"
    );
    expect((redacted.nested as Record<string, unknown>).rent).toBe("8000.00");
  });
});

describe("Audit, RBAC, and Container wiring", () => {
  it("redacts sensitive values before calling AuditRepository", async () => {
    const createMock = vi.fn().mockResolvedValue(undefined);
    const auditRepo: IAuditRepository = { create: createMock };
    const auditService = createAuditService({ auditRepo });

    await auditService.record({
      actorId: "actor-1",
      action: "UPDATE",
      entityType: "USER",
      entityId: "user-1",
      oldValues: { password: "old", name: "A" },
      newValues: { password: "new", name: "B" },
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        oldValues: { password: "[REDACTED]", name: "A" },
        newValues: { password: "[REDACTED]", name: "B" },
      })
    );
  });

  it("enforces owner isolation with resolveScopedOwnerId", () => {
    expect(
      resolveScopedOwnerId({ id: "owner-1", role: "OWNER" }, undefined)
    ).toBe("owner-1");
    expect(
      resolveScopedOwnerId({ id: "owner-1", role: "OWNER" }, "owner-1")
    ).toBe("owner-1");
    expect(() =>
      resolveScopedOwnerId({ id: "owner-1", role: "OWNER" }, "owner-2")
    ).toThrow(/Cross-owner access is forbidden/);

    expect(
      resolveScopedOwnerId({ id: "admin-1", role: "SUPER_ADMIN" }, "owner-2")
    ).toBe("owner-2");
    expect(() =>
      resolveScopedOwnerId({ id: "tenant-1", role: "TENANT" })
    ).toThrow(/Insufficient role/);
  });

  it("persists audit logs and resolves active RBAC permissions via repositories", async () => {
    const auditCreate = vi.fn().mockResolvedValue({});
    const findAssignments = vi.fn().mockResolvedValue([
      {
        role: {
          permissions: [
            { permission: { code: "property.read" } },
            { permission: { code: "property.create" } },
          ],
        },
      },
    ]);

    const fakePrisma = {
      auditLog: { create: auditCreate },
      user: { findUnique: async () => ({ suspendedAt: null }) },
      userRoleAssignment: { findMany: findAssignments },
    } as unknown as PrismaClient;

    const auditRepo = createAuditRepository(fakePrisma);
    await auditRepo.create({
      actorId: "u-1",
      action: "CREATE",
      entityType: "PROPERTY",
      entityId: "p-1",
      newValues: { name: "Sunrise PG" },
    });
    expect(auditCreate).toHaveBeenCalledTimes(1);

    const rbacRepo = createRbacRepository(fakePrisma);
    const codes = await rbacRepo.getUserPermissionCodes("u-1", "OWNER");
    expect(codes).toEqual(["property.read", "property.create"]);
  });

  it("wires container and enforces capability permission middleware", async () => {
    const findAssignments = vi.fn().mockImplementation(async (args) => {
      if (args.where.userId === "owner-with-perm") {
        return [
          {
            role: {
              permissions: [{ permission: { code: "property.create" } }],
            },
          },
        ];
      }
      return [];
    });

    const fakePrisma = {
      auditLog: { create: vi.fn() },
      user: { findUnique: async () => ({ suspendedAt: null }) },
      userRoleAssignment: { findMany: findAssignments },
    } as unknown as PrismaClient;

    const base = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma: fakePrisma,
    });

    const propertyRouter = Router();
    propertyRouter.post(
      "/",
      base.authenticate,
      base.requirePermission("property.create"),
      (_req, res) => {
        res.status(201).json({ success: true });
      }
    );

    const wired = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma: fakePrisma,
      routes: [{ path: "/api/v1/capability-test", router: propertyRouter }],
    });

    const allowedToken = wired.tokenService.sign({
      id: "owner-with-perm",
      role: "OWNER",
    });
    const deniedToken = wired.tokenService.sign({
      id: "owner-no-perm",
      role: "OWNER",
    });

    const unauthRes = await request(wired.app).post("/api/v1/capability-test");
    expect(unauthRes.status).toBe(401);

    const deniedRes = await request(wired.app)
      .post("/api/v1/capability-test")
      .set("Authorization", `Bearer ${deniedToken}`);
    expect(deniedRes.status).toBe(403);

    const allowedRes = await request(wired.app)
      .post("/api/v1/capability-test")
      .set("Authorization", `Bearer ${allowedToken}`);
    expect(allowedRes.status).toBe(201);
  });
});
