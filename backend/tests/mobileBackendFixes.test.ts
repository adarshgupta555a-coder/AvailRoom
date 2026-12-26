import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createSwaggerSpec } from "../src/config/swagger.js";
import { createContainer } from "../src/container.js";
import type { PrismaClient, Roles } from "../src/generated/prisma/client.js";
import { createRefreshSessionRepository } from "../src/repositories/refreshSessionRepository.js";
import { createAppRoutes, type AppRoutesDeps } from "../src/routes/index.js";
import {
  buildMobileCandidates,
  mobileSchema,
  normalizeMobile,
} from "../src/utils/mobile.js";
import { createPasswordHasher } from "../src/utils/password.js";
import {
  addMemberSchema,
  initialMemberSchema,
  updateMemberSchema,
} from "../src/validators/tenancyValidator.js";
import {
  bulkImportTenantItemSchema,
  createTenantSchema,
  updateTenantSchema,
} from "../src/validators/tenantValidator.js";
import { createRefreshSessionMock } from "./helpers/refreshSessionMock.js";

const SECRET = "test-secret-minimum-sixteen-chars";
const PASSWORD = "Password@123";
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const dec = (value: string) => ({
  toFixed: (digits = 2) => Number(value).toFixed(digits),
});

const ADMIN = id(1);
const OWNER = id(2);
const TENANT_USER = id(3);
const TENANCY = id(10);
const OTHER_TENANCY = id(11);
const INVOICE = id(20);
const OTHER_INVOICE = id(21);
const PAYMENT = id(30);
const OTHER_PAYMENT = id(31);
const REVERSED_PAYMENT = id(32);

let passwordHash: string;
beforeAll(async () => {
  passwordHash = await createPasswordHasher().hash(PASSWORD);
});

type Json = Record<string, unknown>;

const setup = (
  options: { env?: Record<string, string>; authLimits?: boolean } = {}
) => {
  const user = (userId: string, role: Roles, mobile_no: string) => ({
    id: userId,
    name: role,
    email: `${role.toLowerCase()}@example.com`,
    mobile_no,
    password: passwordHash,
    suspendedAt: null as Date | null,
    role,
    createdAt: new Date(),
    primaryTenantProfile:
      role === "TENANT"
        ? {
            id: id(4),
            room_owner_user_id: OWNER,
            portalEnabled: true,
            recordState: "ACTIVE",
          }
        : null,
  });
  // The owner row predates normalization and holds a bare 10-digit number.
  const users = [
    user(ADMIN, "SUPER_ADMIN", "+919000000001"),
    user(OWNER, "OWNER", "9876543210"),
    user(TENANT_USER, "TENANT", "+919000000003"),
  ];
  const preferences = new Map<string, Json>();
  const tenancy: Json = {
    id: TENANCY,
    ownerId: OWNER,
    status: "ACTIVE",
    startsOn: new Date("2026-01-01"),
    endsOn: null,
    dueDay: 5,
    portalShowOutstanding: true,
    portalShowDeposit: true,
    portalShowDueDates: true,
    occupancies: [],
    rentTerms: [],
    members: [],
    invoices: [],
  };
  const invoice = (invoiceId: string, tenancyId: string) => ({
    id: invoiceId,
    tenancyId,
    billingYear: 2026,
    billingMonth: 4,
    issueDate: new Date("2026-04-01"),
    dueDate: new Date("2026-04-05"),
    status: "ISSUED",
    items: [
      {
        id: id(40),
        type: "RENT",
        description: "April rent",
        amount: dec("9000"),
        paymentAllocations: [],
      },
    ],
  });
  const payment = (
    paymentId: string,
    tenancyId: string,
    status = "POSTED"
  ) => ({
    id: paymentId,
    tenancyId,
    status,
    amount: dec("500"),
    method: "UPI",
    paidOn: new Date("2026-04-05"),
    reference: "UPI-1",
    allocations: [],
  });
  const matchAll = (rows: Json[]) =>
    vi.fn(
      async ({ where }: { where: Json }) =>
        rows.find((row) =>
          Object.entries(where).every(([key, value]) => row[key] === value)
        ) ?? null
    );

  const refreshSession = createRefreshSessionMock();
  const auditLogs: Json[] = [];
  const propertyFindMany = vi.fn(async (_args: { where: Json }) => []);
  const roomFindMany = vi.fn(async (_args: { where: Json }) => []);

  const prisma = {
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(prisma),
    refreshSession,
    user: {
      findUnique: vi.fn(
        async ({ where }: { where: { id: string } }) =>
          users.find((u) => u.id === where.id) ?? null
      ),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: {
            id?: string;
            role?: string;
            email?: string;
            mobile_no?: string;
          };
        }) =>
          users.find((u) =>
            where.id
              ? u.id === where.id && (!where.role || u.role === where.role)
              : where.email
                ? u.email === where.email
                : u.mobile_no === where.mobile_no
          ) ?? null
      ),
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; role: string; suspendedAt: unknown };
        data: { suspendedAt: Date | null };
      }) => {
        const found = users.find(
          (u) =>
            u.id === where.id &&
            u.role === where.role &&
            (u.suspendedAt === null) === (where.suspendedAt === null)
        );
        if (found) found.suspendedAt = data.suspendedAt;
        return { count: found ? 1 : 0 };
      },
      findMany: vi.fn(async ({ where }: { where: { OR: Json[] } }) =>
        users.filter((u) =>
          where.OR.some((c) =>
            c.email ? c.email === u.email : c.mobile_no === u.mobile_no
          )
        )
      ),
      create: vi.fn(async ({ data }: { data: Json }) => {
        const created = {
          ...user(id(100 + users.length), "OWNER", String(data.mobile_no)),
          email: data.email as string,
        };
        users.push(created);
        return created;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Json }) =>
          Object.assign(
            users.find((u) => u.id === where.id)!,
            data
          )
      ),
    },
    accessRole: { findUnique: async () => ({ id: id(5), isActive: true }) },
    userRoleAssignment: {
      create: async () => ({}),
      findMany: async () => [
        {
          role: {
            permissions: [
              "property.read",
              "room.read",
              "tenancy.update",
              "subscription.verify",
              "notification.manage",
              "tenant_portal.read_own_bills",
            ].map((code) => ({ permission: { code } })),
          },
        },
      ],
    },
    auditLog: {
      create: async ({ data }: { data: Json }) => {
        auditLogs.push(data);
        return data;
      },
    },
    tenant: {
      findUnique: async ({ where }: { where: { user_id: string } }) =>
        where.user_id === TENANT_USER
          ? {
              id: id(4),
              portalEnabled: true,
              recordState: "ACTIVE",
              owner: { notificationPref: preferences.get(OWNER) ?? null },
            }
          : null,
    },
    notificationPreference: {
      findUnique: async ({ where }: { where: { userId: string } }) =>
        preferences.get(where.userId) ?? null,
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { userId: string };
        update: Json;
        create: Json;
      }) => {
        const current = preferences.get(where.userId);
        const saved = {
          updatedAt: new Date(),
          ...(current ? { ...current, ...update } : create),
        };
        preferences.set(where.userId, saved);
        return saved;
      },
    },
    property: { findMany: propertyFindMany, count: async () => 0 },
    room: { findMany: roomFindMany, count: async () => 0 },
    tenancy: {
      findFirst: async ({ where }: { where: Json }) =>
        (where.id === undefined || where.id === TENANCY) &&
        (where.ownerId === undefined || where.ownerId === OWNER)
          ? tenancy
          : null,
      findUnique: async () => ({
        ...tenancy,
        tenant: {
          loginUser: { name: "Ravi", mobile_no: "9000000001" },
          owner: { name: "Asha", mobile_no: "9000000002" },
        },
        occupancies: [],
      }),
      update: async ({ data }: { data: Json }) => Object.assign(tenancy, data),
    },
    invoice: {
      findFirst: matchAll([
        invoice(INVOICE, TENANCY),
        invoice(OTHER_INVOICE, OTHER_TENANCY),
      ]),
    },
    payment: {
      findFirst: matchAll([
        payment(PAYMENT, TENANCY),
        payment(OTHER_PAYMENT, OTHER_TENANCY),
        payment(REVERSED_PAYMENT, TENANCY, "REVERSED"),
      ]),
      findMany: async () => [],
    },
    utilityCharge: { findMany: async () => [] },
    invoiceItem: { findMany: async () => [] },
    subscriptionPayment: {
      count: async () => 1,
      findMany: async () => [
        {
          id: id(50),
          ownerId: OWNER,
          requestedPlanId: id(51),
          subscriptionId: null,
          amount: dec("999"),
          paidOn: new Date("2026-04-05"),
          method: "UPI",
          reference: null,
          status: "PENDING",
          verifiedById: null,
          verifiedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          owner: {
            id: OWNER,
            name: "Asha",
            email: null,
            mobile_no: "9876543210",
          },
          requestedPlan: { id: id(51), name: "Pro", price: dec("999") },
        },
      ],
    },
  };

  const container = createContainer({
    envSource: { NODE_ENV: "test", JWT_SECRET: SECRET, ...options.env },
    logger: createLogger({ level: "silent" }),
    prisma: prisma as unknown as PrismaClient,
    disableAuthRateLimiter: !options.authLimits,
  });
  const app = container.app;
  const bearer = (userId: string, role: Roles) =>
    `Bearer ${container.tokenService.sign({ id: userId, role })}`;
  const login = async (identifier = "owner@example.com") => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier, password: PASSWORD });
    expect(res.status).toBe(200);
    return res.body.data as { token: string; refreshToken: string };
  };
  const refresh = (refreshToken: string) =>
    request(app).post("/api/v1/auth/refresh").send({ refreshToken });

  return {
    app,
    auditLogs,
    bearer,
    container,
    login,
    propertyFindMany,
    refresh,
    refreshSession,
    roomFindMany,
    users,
  };
};

describe("token separation", () => {
  it("rejects a refresh token on protected routes and an access token on refresh", async () => {
    const { app, login, refresh } = setup();
    const { token, refreshToken } = await login();

    const me = (value: string) =>
      request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${value}`);
    expect((await me(token)).status).toBe(200);
    expect((await me(refreshToken)).status).toBe(401);
    expect((await refresh(token)).status).toBe(401);
  });

  it("rejects refresh-typed and untyped tokens even when signed with the access secret", async () => {
    const { app } = setup();
    for (const claims of [
      { role: "OWNER", tokenType: "refresh" },
      { role: "OWNER" },
    ]) {
      const forged = jwt.sign(claims, SECRET, { subject: OWNER });
      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${forged}`);
      expect(res.status).toBe(401);
    }
  });

  it("signs refresh tokens with JWT_REFRESH_SECRET", async () => {
    const refreshSecret = "separate-refresh-secret-value";
    const { login } = setup({ env: { JWT_REFRESH_SECRET: refreshSecret } });
    const { refreshToken } = await login();
    expect(() => jwt.verify(refreshToken, refreshSecret)).not.toThrow();
    expect(() => jwt.verify(refreshToken, SECRET)).toThrow();
  });
});

describe("refresh sessions", () => {
  it("rotates on every refresh and allows an immediate retry of the last token", async () => {
    const { login, refresh } = setup();
    const first = (await login()).refreshToken;

    const second = (await refresh(first)).body.data.refreshToken as string;
    expect(second).not.toBe(first);

    const retry = await refresh(first);
    expect(retry.status).toBe(200);
    expect((await refresh(retry.body.data.refreshToken)).status).toBe(200);
  });

  it("ends only that device's session when an old token is replayed", async () => {
    const { login, refresh, refreshSession } = setup();
    const stolen = (await login()).refreshToken;
    const otherDevice = (await login()).refreshToken;

    const current = (await refresh(stolen)).body.data.refreshToken as string;
    refreshSession.rows[0]!.rotatedAt = new Date(Date.now() - 61_000);

    expect((await refresh(stolen)).status).toBe(401);
    expect((await refresh(current)).status).toBe(401);
    expect((await refresh(otherDevice)).status).toBe(200);
  });

  it("does not rotate an expired session", async () => {
    const refreshSession = createRefreshSessionMock();
    const repo = createRefreshSessionRepository({
      refreshSession,
    } as unknown as PrismaClient);
    const session = { sessionId: id(60), userId: OWNER, tokenId: id(61) };
    await repo.create({ ...session, expiresAt: new Date(Date.now() - 1) });
    await expect(
      repo.rotate({ ...session, nextTokenId: id(62), expiresAt: new Date() })
    ).resolves.toBeNull();
  });

  it("revokes every device after a password change", async () => {
    const { app, login, refresh } = setup();
    const deviceA = await login();
    const deviceB = await login();

    const changed = await request(app)
      .post("/api/v1/auth/change-password")
      .set("Authorization", `Bearer ${deviceA.token}`)
      .send({ currentPassword: PASSWORD, newPassword: "NewPassword@123" });
    expect(changed.status).toBe(200);
    expect((await refresh(deviceA.refreshToken)).status).toBe(401);
    expect((await refresh(deviceB.refreshToken)).status).toBe(401);
  });
});

describe("logout", () => {
  it("records the audit entry and revokes only this device", async () => {
    const { app, auditLogs, login, refresh } = setup();
    const deviceA = await login();
    const deviceB = await login();

    const res = await request(app)
      .post("/api/v1/auth/logout")
      .set("Authorization", `Bearer ${deviceA.token}`);
    expect(res.status).toBe(200);
    expect(auditLogs).toContainEqual(
      expect.objectContaining({ action: "LOGOUT", actorId: OWNER })
    );
    expect((await refresh(deviceA.refreshToken)).status).toBe(401);
    expect((await refresh(deviceB.refreshToken)).status).toBe(200);
  });

  it("uses the refresh token when the access token is no longer valid", async () => {
    const { app, auditLogs, login, refresh } = setup();
    const { refreshToken } = await login();
    await request(app)
      .post("/api/v1/auth/logout")
      .set("Authorization", "Bearer expired")
      .send({ refreshToken });
    expect(auditLogs.some((log) => log.action === "LOGOUT")).toBe(true);
    expect((await refresh(refreshToken)).status).toBe(401);
  });

  it("succeeds without any valid token and writes no audit entry", async () => {
    const { app, auditLogs } = setup();
    const res = await request(app)
      .post("/api/v1/auth/logout")
      .set("Authorization", "Bearer garbage")
      .send({ refreshToken: "not-a-real-token" });
    expect(res.status).toBe(200);
    expect(auditLogs).toHaveLength(0);
  });
});

describe("rate limits and body size", () => {
  it("keeps refresh off both the login limit and the global limit", async () => {
    const { app, refresh } = setup({
      authLimits: true,
      env: { RATE_LIMIT_MAX: "25" },
    });
    for (let i = 0; i < 30; i += 1) {
      expect((await refresh("invalid-refresh-token")).status).toBe(401);
    }

    const statuses: number[] = [];
    for (let i = 0; i < 21; i += 1) {
      const res = await request(app).post("/api/v1/auth/login").send({});
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 20).every((status) => status === 400)).toBe(true);
    expect(statuses[20]).toBe(429);
  });

  it("accepts bodies over 10 KB and returns 413 above 1 MB", async () => {
    const { app } = setup();
    const send = (size: number) =>
      request(app)
        .post("/api/v1/auth/login")
        .send({
          identifier: "owner@example.com",
          password: PASSWORD,
          note: "x".repeat(size),
        });
    expect((await send(500 * 1024)).status).toBe(200);

    const tooLarge = await send(1100 * 1024);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.code).toBe("PAYLOAD_TOO_LARGE");
  });
});

describe("tenant PDF downloads", () => {
  it("serves the tenant's own invoice and receipt", async () => {
    const { app, bearer } = setup();
    for (const path of [`invoices/${INVOICE}`, `payments/${PAYMENT}`]) {
      const res = await request(app)
        .get(`/api/v1/tenant/me/${path}/pdf`)
        .set("Authorization", bearer(TENANT_USER, "TENANT"));
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toContain("application/pdf");
      expect((res.body as Buffer).subarray(0, 5).toString()).toBe("%PDF-");
    }
  });

  it("hides other tenancies, reversed payments, and rejects owners", async () => {
    const { app, bearer } = setup();
    const get = (path: string, auth = bearer(TENANT_USER, "TENANT")) =>
      request(app)
        .get(`/api/v1/tenant/me/${path}/pdf`)
        .set("Authorization", auth);
    expect((await get(`invoices/${OTHER_INVOICE}`)).status).toBe(404);
    expect((await get(`payments/${OTHER_PAYMENT}`)).status).toBe(404);
    expect((await get(`payments/${REVERSED_PAYMENT}`)).status).toBe(404);
    expect(
      (await get(`invoices/${INVOICE}`, bearer(OWNER, "OWNER"))).status
    ).toBe(403);
  });
});

describe("archived records", () => {
  it.each([
    ["", "ACTIVE"],
    ["?recordState=ACTIVE", "ACTIVE"],
    ["?recordState=ARCHIVED", "ARCHIVED"],
    ["?recordState=ALL", undefined],
  ])("lists with '%s' filter by %s", async (query, expected) => {
    const { app, bearer, propertyFindMany, roomFindMany } = setup();
    for (const path of ["properties", "rooms"]) {
      const res = await request(app)
        .get(`/api/v1/${path}${query}`)
        .set("Authorization", bearer(OWNER, "OWNER"));
      expect(res.status).toBe(200);
    }
    expect(propertyFindMany.mock.calls[0]![0].where.recordState).toBe(expected);
    expect(roomFindMany.mock.calls[0]![0].where.recordState).toBe(expected);
  });
});

it("includes owner and plan names in the admin subscription-payments list", async () => {
  const { app, bearer } = setup();
  const res = await request(app)
    .get("/api/v1/admin/subscription-payments")
    .set("Authorization", bearer(ADMIN, "SUPER_ADMIN"));
  expect(res.status).toBe(200);
  expect(res.body.data[0]).toMatchObject({
    ownerId: OWNER,
    requestedPlanId: id(51),
    owner: { id: OWNER, name: "Asha", email: null, mobile_no: "9876543210" },
    plan: { id: id(51), name: "Pro", price: "999.00" },
  });
});

describe("mobile normalization", () => {
  it.each([
    "9876543210",
    "09876543210",
    "98765 43210",
    "98765-43210",
    "919876543210",
    "+919876543210",
    "+91 98765 43210",
    "+91 09876543210",
    "00919876543210",
  ])("stores %s as E.164", (input) => {
    expect(normalizeMobile(input)).toBe("+919876543210");
    expect(mobileSchema().parse(input)).toBe("+919876543210");
  });

  it("keeps foreign numbers and rejects invalid ones", () => {
    expect(normalizeMobile("+14155552671")).toBe("+14155552671");
    for (const bad of ["", "12345", "98765abcde", "+0123456789"]) {
      expect(normalizeMobile(bad)).toBeNull();
      expect(mobileSchema().safeParse(bad).success).toBe(false);
    }
  });

  it("matches rows stored before normalization", () => {
    expect(buildMobileCandidates("+919876543210")).toEqual(
      expect.arrayContaining(["9876543210", "919876543210", "+919876543210"])
    );
  });

  it("applies to tenant and member input", () => {
    expect(
      createTenantSchema.parse({ name: "Asha", mobile_no: "098765 43210" })
        .mobile_no
    ).toBe("+919876543210");
    expect(updateMemberSchema.parse({ mobile: "9876543210" }).mobile).toBe(
      "+919876543210"
    );
    expect(updateMemberSchema.parse({ mobile: null }).mobile).toBeNull();
  });

  it("registers in E.164, blocks other spellings, and logs in to old rows", async () => {
    const { app, users } = setup();
    const register = (mobile_no: string) =>
      request(app)
        .post("/api/v1/auth/register")
        .send({ name: "New Owner", mobile_no, password: PASSWORD });

    expect((await register("091234 56789")).status).toBe(201);
    expect(users.at(-1)!.mobile_no).toBe("+919123456789");
    expect((await register("+919123456789")).status).toBe(409);
    // Stored as a bare 10-digit number.
    expect((await register("+919876543210")).status).toBe(409);

    for (const mobile_no of ["+91 98765 43210", "09876543210"]) {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ mobile_no, password: PASSWORD });
      expect(res.status).toBe(200);
    }
  });
});

describe("roommate Aadhaar", () => {
  const member = {
    name: "Rohan",
    mobile: "9876543210",
    joinedOn: "2026-04-01",
  };

  it.each([
    ["initial", initialMemberSchema],
    ["added", addMemberSchema],
  ])("is optional for %s members but validated when given", (_name, schema) => {
    expect(schema.parse(member).aadhaar_number).toBeUndefined();
    for (const empty of [null, "", "  "]) {
      expect(
        schema.parse({ ...member, aadhaar_number: empty }).aadhaar_number
      ).toBeNull();
    }
    expect(
      schema.parse({ ...member, aadhaar_number: "2341-2341-2346" })
        .aadhaar_number
    ).toBe("2341-2341-2346");
    expect(
      schema.safeParse({ ...member, aadhaar_number: "1234" }).success
    ).toBe(false);
    expect(schema.safeParse({ ...member, mobile: undefined }).success).toBe(
      false
    );
  });
});

describe("Aadhaar number check", () => {
  const tenant = { name: "Asha", mobile_no: "9876543210" };
  const roommate = {
    name: "Rohan",
    mobile: "9876543211",
    joinedOn: "2026-04-01",
  };

  it.each([
    ["create tenant", createTenantSchema, tenant],
    ["update tenant", updateTenantSchema, {}],
    [
      "bulk import",
      bulkImportTenantItemSchema,
      { ...tenant, startsOn: "2026-04-01" },
    ],
    ["initial roommate", initialMemberSchema, roommate],
    ["add roommate", addMemberSchema, roommate],
    ["update roommate", updateMemberSchema, {}],
  ])("applies on %s", (_name, schema, base) => {
    const accepts = (aadhaar_number: unknown) =>
      schema.safeParse({ ...base, aadhaar_number }).success;

    for (const ok of ["234123412346", "2341 2341 2346", "2341-2341-2346"]) {
      expect(accepts(ok)).toBe(true);
    }
    for (const blank of [null, ""]) {
      expect(schema.parse({ ...base, aadhaar_number: blank })).toMatchObject({
        aadhaar_number: null,
      });
    }
    for (const bad of [
      "234123412345", // wrong check digit
      "123412341234", // cannot start with 0 or 1
      "23412341234",
      "23412341234a",
      234123412346,
    ]) {
      expect(accepts(bad)).toBe(false);
    }
  });
});

describe("owner-controlled tenant settings", () => {
  it("returns dueDay and visibility flags, and lets only the owner change them", async () => {
    const { app, bearer } = setup();
    const portal = () =>
      request(app)
        .get("/api/v1/tenant/me/tenancy")
        .set("Authorization", bearer(TENANT_USER, "TENANT"));
    const update = (auth: string, tenancyId = TENANCY) =>
      request(app)
        .patch(`/api/v1/tenancies/${tenancyId}/portal-visibility`)
        .set("Authorization", auth)
        .send({ showDeposit: false });

    expect((await portal()).body.data.tenancy).toMatchObject({
      dueDay: 5,
      visibility: {
        showOutstanding: true,
        showDeposit: true,
        showDueDates: true,
      },
    });

    expect((await update(bearer(TENANT_USER, "TENANT"))).status).toBe(403);
    expect((await update(bearer(id(9), "OWNER"))).status).toBe(404);
    expect((await update(bearer(OWNER, "OWNER"))).status).toBe(200);

    expect((await portal()).body.data.tenancy.visibility).toEqual({
      showOutstanding: true,
      showDeposit: false,
      showDueDates: true,
    });
  });

  it("gives tenants the owner's reminder cadence until they choose their own", async () => {
    const { app, bearer } = setup();
    const put = (auth: string, body: Json) =>
      request(app)
        .put("/api/v1/notifications/preferences")
        .set("Authorization", auth)
        .send(body);
    const tenant = bearer(TENANT_USER, "TENANT");
    const days = (res: request.Response) =>
      res.body.data.preferences.overdueReminderDays as number;

    expect(days(await put(tenant, { emailEnabled: false }))).toBe(3);
    await put(bearer(OWNER, "OWNER"), { overdueReminderDays: 7 });
    expect(days(await put(tenant, { pushEnabled: false }))).toBe(7);
    expect(days(await put(tenant, { overdueReminderDays: 2 }))).toBe(2);
  });
});

describe("owner suspension", () => {
  it("blocks the owner at once, keeps tenants working, and can be undone", async () => {
    const { app, auditLogs, bearer, login, refresh } = setup();
    const { token, refreshToken } = await login();
    const setStatus = (body: Json) =>
      request(app)
        .patch(`/api/v1/admin/owners/${OWNER}/status`)
        .set("Authorization", bearer(ADMIN, "SUPER_ADMIN"))
        .send(body);
    const list = () =>
      request(app)
        .get("/api/v1/properties")
        .set("Authorization", `Bearer ${token}`);
    const loginAgain = (password = PASSWORD) =>
      request(app)
        .post("/api/v1/auth/login")
        .send({ identifier: "owner@example.com", password });
    const statusLogs = () =>
      auditLogs.filter((log) => log.entityType === "OWNER_ACCOUNT_STATUS");
    expect((await list()).status).toBe(200);

    const suspended = await setStatus({
      status: "SUSPENDED",
      reason: "Unpaid plan",
    });
    expect(suspended.status).toBe(200);
    expect(suspended.body.data.owner).toMatchObject({
      id: OWNER,
      status: "SUSPENDED",
      suspendedAt: expect.any(String),
    });
    await setStatus({ status: "SUSPENDED", reason: "Sent twice" });
    expect(statusLogs()).toHaveLength(1);
    expect(statusLogs()[0]).toMatchObject({
      actorId: ADMIN,
      reason: "Unpaid plan",
    });

    for (const res of [
      await list(),
      await loginAgain(),
      await refresh(refreshToken),
    ]) {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("ACCOUNT_SUSPENDED");
    }
    // A wrong password must not reveal that the account is suspended.
    expect((await loginAgain("WrongPassword@1")).status).toBe(401);
    const tenant = await request(app)
      .get("/api/v1/tenant/me/tenancy")
      .set("Authorization", bearer(TENANT_USER, "TENANT"));
    expect(tenant.status).toBe(200);

    const restored = await setStatus({ status: "ACTIVE" });
    expect(restored.body.data.owner).toEqual({
      id: OWNER,
      status: "ACTIVE",
      suspendedAt: null,
    });
    expect((await loginAgain()).status).toBe(200);
    // Sessions from before the suspension stay ended.
    expect((await refresh(refreshToken)).status).toBe(401);
  });

  it("needs a reason, an existing owner, and a Super Admin", async () => {
    const { app, bearer } = setup();
    const patch = (ownerId: string, auth: string, body: Json) =>
      request(app)
        .patch(`/api/v1/admin/owners/${ownerId}/status`)
        .set("Authorization", auth)
        .send(body);
    const admin = bearer(ADMIN, "SUPER_ADMIN");
    const suspend = { status: "SUSPENDED", reason: "Test reason" };
    expect((await patch(OWNER, admin, { status: "SUSPENDED" })).status).toBe(
      400
    );
    expect((await patch(id(99), admin, suspend)).status).toBe(404);
    // Tenants and admins cannot be suspended through this endpoint.
    expect((await patch(ADMIN, admin, suspend)).status).toBe(404);
    expect((await patch(OWNER, bearer(OWNER, "OWNER"), suspend)).status).toBe(
      403
    );
  });
});

it("documents exactly the routes that exist", () => {
  const noop: RequestHandler = (_req, _res, next) => next();
  const controller = new Proxy({}, { get: () => noop });
  const deps = new Proxy(
    {},
    {
      get: (_target, key) => {
        if (key === "extraRoutes") return undefined;
        if (key === "apiPort") return 8000;
        if (String(key).startsWith("require")) return () => noop;
        return String(key).endsWith("Controller") ? controller : noop;
      },
    }
  ) as AppRoutesDeps;

  const actual = new Set<string>();
  for (const mount of createAppRoutes(deps)) {
    if (mount.path === "/api/docs") continue;
    for (const layer of mount.router.stack) {
      if (!layer.route) continue;
      const path = `${mount.path}${layer.route.path}`
        .replace(/\/$/, "")
        .replace(/:(\w+)/g, "{}");
      for (const handler of layer.route.stack) {
        actual.add(`${handler.method} ${path}`);
      }
    }
  }

  const spec = createSwaggerSpec() as {
    paths: Record<string, Record<string, unknown>>;
  };
  const documented = new Set(
    Object.entries(spec.paths).flatMap(([path, methods]) =>
      Object.keys(methods).map(
        (method) => `${method} ${path.replace(/\{\w+\}/g, "{}")}`
      )
    )
  );
  expect([...documented].sort()).toEqual([...actual].sort());

  const schemas = (spec as unknown as { components: { schemas: Json } })
    .components.schemas;
  const refs = JSON.stringify(spec).matchAll(/#\/components\/schemas\/(\w+)/g);
  for (const [, name] of refs) expect(schemas).toHaveProperty(name!);
});
