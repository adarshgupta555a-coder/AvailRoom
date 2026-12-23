import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type { PrismaClient, Roles } from "../src/generated/prisma/client.js";
import { createPasswordHasher } from "../src/utils/password.js";
import { createRefreshSessionMock } from "./helpers/refreshSessionMock.js";

interface StoredUser {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  password: string;
  role: Roles;
  createdAt: Date;
  primaryTenantProfile: {
    id: string;
    room_owner_user_id: string;
    portalEnabled: boolean;
    recordState: "ACTIVE" | "ARCHIVED";
  } | null;
}

const createInMemoryPrisma = (initialUsers: StoredUser[] = []) => {
  const users = [...initialUsers];
  const auditLogs: unknown[] = [];

  const mockPrisma = {
    $transaction: async <T>(fn: (tx: typeof mockPrisma) => Promise<T>) =>
      fn(mockPrisma),
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const u = users.find((item) => item.id === where.id);
        if (!u) return null;
        const { password: _p, primaryTenantProfile: _t, ...pub } = u;
        return pub;
      }),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { email?: string; mobile_no?: string };
        }) => {
          return (
            users.find((u) =>
              where.email
                ? u.email === where.email
                : u.mobile_no === where.mobile_no
            ) ?? null
          );
        }
      ),
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: { OR: Array<{ email?: string; mobile_no?: string }> };
        }) => {
          return users.filter((u) =>
            where.OR.some((cond) =>
              cond.email
                ? u.email === cond.email
                : cond.mobile_no
                  ? u.mobile_no === cond.mobile_no
                  : false
            )
          );
        }
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            name: string;
            mobile_no: string;
            email: string | null;
            password: string;
            role: Roles;
          };
        }) => {
          const created: StoredUser = {
            id: `user-${users.length + 1}`,
            name: data.name,
            email: data.email,
            mobile_no: data.mobile_no,
            password: data.password,
            role: data.role,
            createdAt: new Date(),
            primaryTenantProfile: null,
          };
          users.push(created);
          const { password: _p, primaryTenantProfile: _t, ...pub } = created;
          return pub;
        }
      ),
    },
    refreshSession: createRefreshSessionMock(),
    accessRole: {
      findUnique: vi.fn(async () => ({
        id: "role-owner-default",
        isActive: true,
      })),
    },
    userRoleAssignment: {
      create: vi.fn(async () => ({})),
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        const u = users.find((item) => item.id === where.userId);
        if (!u) return [];
        if (u.role === "OWNER") {
          return [
            {
              role: {
                permissions: [
                  { permission: { code: "property.read" } },
                  { permission: { code: "property.create" } },
                ],
              },
            },
          ];
        }
        if (u.role === "TENANT") {
          return [
            {
              role: {
                permissions: [
                  { permission: { code: "tenant_portal.read_own_bills" } },
                ],
              },
            },
          ];
        }
        return [];
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: unknown }) => {
        auditLogs.push(data);
        return data;
      }),
    },
  };

  return {
    prisma: mockPrisma as unknown as PrismaClient,
    auditLogs,
  };
};

describe("Auth & Owner Onboarding module", () => {
  it("registers an owner without email (per Q23), assigns default role, and hides password", async () => {
    const { prisma, auditLogs } = createInMemoryPrisma();
    const { app } = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma,
      disableAuthRateLimiter: true,
    });

    const res = await request(app).post("/api/v1/auth/register").send({
      name: "Rajesh Patel",
      mobile_no: "+919876543210",
      password: "Password@123",
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.name).toBe("Rajesh Patel");
    expect(res.body.data.user.email).toBeNull();
    expect(res.body.data.user.role).toBe("OWNER");
    expect(res.body.data.user.password).toBeUndefined();
    expect(typeof res.body.data.token).toBe("string");
    expect(res.body.data.permissions).toContain("property.create");
    expect(res.headers["set-cookie"]?.[0]).toContain("access_token=");
    expect(auditLogs).toHaveLength(1);
  });

  it("rejects duplicate mobile_no or email with 409 CONFLICT", async () => {
    const { prisma } = createInMemoryPrisma();
    const { app } = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma,
      disableAuthRateLimiter: true,
    });

    await request(app).post("/api/v1/auth/register").send({
      name: "Owner One",
      mobile_no: "9876543210",
      email: "owner1@example.com",
      password: "Password@123",
    });

    const dupMobile = await request(app).post("/api/v1/auth/register").send({
      name: "Owner Two",
      mobile_no: "9876543210",
      password: "Password@123",
    });
    expect(dupMobile.status).toBe(409);

    const dupEmail = await request(app).post("/api/v1/auth/register").send({
      name: "Owner Three",
      mobile_no: "9876543211",
      email: "OWNER1@EXAMPLE.COM",
      password: "Password@123",
    });
    expect(dupEmail.status).toBe(409);
  });

  it("logs in via email or mobile and fetches /api/v1/auth/me", async () => {
    const { prisma } = createInMemoryPrisma();
    const { app } = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma,
      disableAuthRateLimiter: true,
    });

    await request(app).post("/api/v1/auth/register").send({
      name: "Meera Shah",
      mobile_no: "9988776655",
      email: "meera@example.com",
      password: "Password@123",
    });

    const loginEmail = await request(app).post("/api/v1/auth/login").send({
      email: "MEERA@example.com",
      password: "Password@123",
    });
    expect(loginEmail.status).toBe(200);
    expect(loginEmail.body.data.user.password).toBeUndefined();

    const loginMobile = await request(app).post("/api/v1/auth/login").send({
      mobile_no: "9988776655",
      password: "Password@123",
    });
    expect(loginMobile.status).toBe(200);

    const badPass = await request(app).post("/api/v1/auth/login").send({
      email: "meera@example.com",
      password: "WrongPassword",
    });
    expect(badPass.status).toBe(401);

    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${loginEmail.body.data.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe("meera@example.com");
    expect(meRes.body.data.permissions).toContain("property.read");
  });

  it("blocks disabled tenant portal login and embeds ownerId when enabled", async () => {
    const hasher = createPasswordHasher();
    const passwordHash = await hasher.hash("TenantPass@123");

    const { prisma } = createInMemoryPrisma([
      {
        id: "tenant-user-disabled",
        name: "Disabled Tenant",
        email: null,
        mobile_no: "9111111111",
        password: passwordHash,
        role: "TENANT",
        createdAt: new Date(),
        primaryTenantProfile: {
          id: "t-prof-1",
          room_owner_user_id: "owner-1",
          portalEnabled: false,
          recordState: "ACTIVE",
        },
      },
      {
        id: "tenant-user-enabled",
        name: "Enabled Tenant",
        email: null,
        mobile_no: "9222222222",
        password: passwordHash,
        role: "TENANT",
        createdAt: new Date(),
        primaryTenantProfile: {
          id: "t-prof-2",
          room_owner_user_id: "owner-1",
          portalEnabled: true,
          recordState: "ACTIVE",
        },
      },
    ]);

    const container = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma,
      disableAuthRateLimiter: true,
    });

    const disabledRes = await request(container.app)
      .post("/api/v1/auth/login")
      .send({
        mobile_no: "9111111111",
        password: "TenantPass@123",
      });
    expect(disabledRes.status).toBe(403);

    const enabledRes = await request(container.app)
      .post("/api/v1/auth/login")
      .send({
        mobile_no: "9222222222",
        password: "TenantPass@123",
      });
    expect(enabledRes.status).toBe(200);

    const verified = await container.tokenService.verify(
      enabledRes.body.data.token
    );
    expect(verified.ownerId).toBe("owner-1");
    expect(verified.role).toBe("TENANT");
  });

  it("clears auth cookie on logout", async () => {
    const { prisma } = createInMemoryPrisma();
    const { app } = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma,
      disableAuthRateLimiter: true,
    });

    const res = await request(app).post("/api/v1/auth/logout");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers["set-cookie"]?.[0]).toContain("access_token=;");
  });
});
