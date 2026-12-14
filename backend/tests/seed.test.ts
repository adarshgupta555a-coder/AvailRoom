import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seedDatabase } from "../prisma/seed.js";
import type { PrismaClient } from "../src/generated/prisma/client.js";

describe("Prisma seed script", () => {
  const savedEnv = {
    SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL,
    SEED_ADMIN_MOBILE: process.env.SEED_ADMIN_MOBILE,
    SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD,
    SEED_ADMIN_NAME: process.env.SEED_ADMIN_NAME,
  };

  beforeEach(() => {
    delete process.env.SEED_ADMIN_EMAIL;
    delete process.env.SEED_ADMIN_MOBILE;
    delete process.env.SEED_ADMIN_PASSWORD;
    delete process.env.SEED_ADMIN_NAME;
  });

  afterEach(() => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  const buildMockPrisma = () => {
    const planUpsert = vi.fn().mockResolvedValue({});
    const permissionUpsert = vi.fn().mockImplementation(async (args) => ({
      id: `perm-${args.where.code}`,
      code: args.where.code,
    }));
    const accessRoleUpsert = vi.fn().mockImplementation(async (args) => ({
      id: `role-${args.where.accountRole_name.accountRole}`,
    }));
    const rolePermissionCreateMany = vi.fn().mockResolvedValue({ count: 0 });
    const userUpsert = vi.fn().mockResolvedValue({ id: "admin-1" });
    const userRoleAssignmentUpsert = vi.fn().mockResolvedValue({});

    const prisma = {
      plan: { upsert: planUpsert },
      permission: { upsert: permissionUpsert },
      accessRole: { upsert: accessRoleUpsert },
      rolePermission: { createMany: rolePermissionCreateMany },
      user: { upsert: userUpsert },
      userRoleAssignment: { upsert: userRoleAssignmentUpsert },
    } as unknown as PrismaClient;

    return {
      prisma,
      planUpsert,
      permissionUpsert,
      accessRoleUpsert,
      rolePermissionCreateMany,
      userUpsert,
      userRoleAssignmentUpsert,
    };
  };

  it("upserts plans, permissions, system roles, and role permissions idempotently", async () => {
    const mock = buildMockPrisma();
    await seedDatabase(mock.prisma);

    expect(mock.planUpsert).toHaveBeenCalledTimes(3);
    expect(mock.permissionUpsert).toHaveBeenCalledTimes(45);
    expect(mock.accessRoleUpsert).toHaveBeenCalledTimes(3);
    expect(mock.rolePermissionCreateMany).toHaveBeenCalledTimes(3);
    expect(mock.userUpsert).not.toHaveBeenCalled();

    const ownerCall = mock.rolePermissionCreateMany.mock.calls[1]?.[0];
    const tenantCall = mock.rolePermissionCreateMany.mock.calls[2]?.[0];
    expect(ownerCall.skipDuplicates).toBe(true);
    expect(tenantCall.data).toEqual([
      {
        roleId: "role-TENANT",
        permissionId: "perm-tenant_portal.read_own_bills",
      },
      {
        roleId: "role-TENANT",
        permissionId: "perm-notification.read",
      },
      {
        roleId: "role-TENANT",
        permissionId: "perm-notification.manage",
      },
    ]);
  });

  it("seeds bootstrap SUPER_ADMIN when SEED_ADMIN_* env vars are set", async () => {
    process.env.SEED_ADMIN_EMAIL = "admin@test.local";
    process.env.SEED_ADMIN_MOBILE = "+919999999999";
    process.env.SEED_ADMIN_PASSWORD = "AdminPassword@123";
    process.env.SEED_ADMIN_NAME = "Test Admin";

    const mock = buildMockPrisma();
    await seedDatabase(mock.prisma);

    expect(mock.userUpsert).toHaveBeenCalledTimes(1);
    expect(mock.userRoleAssignmentUpsert).toHaveBeenCalledTimes(1);
  });
});
