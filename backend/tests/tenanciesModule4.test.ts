import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type {
  PrismaClient,
  RecordState,
  Roles,
  TenancyStatus,
} from "../src/generated/prisma/client.js";
import { createRefreshSessionMock } from "./helpers/refreshSessionMock.js";

const OWNER_A = "00000000-0000-4000-8000-000000000011";
const OWNER_B = "00000000-0000-4000-8000-000000000012";
const ROOM_101 = "00000000-0000-4000-8000-000000000101";
const ROOM_102 = "00000000-0000-4000-8000-000000000102";
const ROOM_103 = "00000000-0000-4000-8000-000000000103";
const ROOM_B1 = "00000000-0000-4000-8000-000000000201";

const uuidFromNum = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const dec = (val: string) => ({
  toFixed: (d = 2) => Number(val).toFixed(d),
});

interface Store {
  users: Array<{
    id: string;
    name: string;
    email: string | null;
    mobile_no: string;
    password: string;
    role: Roles;
    address: string | null;
    dateOfBirth: Date | null;
    birthYear: number | null;
    gender: string | null;
  }>;
  tenants: Array<{
    id: string;
    user_id: string;
    room_owner_user_id: string;
    portalEnabled: boolean;
    recordState: RecordState;
    aadhaar_address: string | null;
    aadhaar_number: string | null;
    is_aadhaar_verified: boolean;
    aadhaar_image: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  rooms: Array<{
    id: string;
    owner_id: string;
    property_id: string;
    number: string;
    maxResidents: number | null;
    recordState: RecordState;
  }>;
  tenancies: Array<{
    id: string;
    tenantId: string;
    ownerId: string;
    startsOn: Date;
    endsOn: Date | null;
    status: TenancyStatus;
    checkedOutAt: Date | null;
    checkoutReason: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  occupancies: Array<{
    id: string;
    tenancyId: string;
    ownerId: string;
    roomId: string;
    startsOn: Date;
    endsOn: Date | null;
  }>;
  rentTerms: Array<{
    id: string;
    tenancyId: string;
    monthlyRent: ReturnType<typeof dec>;
    effectiveFrom: Date;
    effectiveTo: Date | null;
    reason: string | null;
    createdAt: Date;
  }>;
  members: Array<{
    id: string;
    tenancyId: string;
    name: string;
    mobile: string | null;
    email: string | null;
    address: string | null;
    dateOfBirth: Date | null;
    birthYear: number | null;
    gender: string | null;
    aadhaar_address: string | null;
    aadhaar_number: string | null;
    is_aadhaar_verified: boolean;
    aadhaar_image: string | null;
    relationship: string | null;
    joinedOn: Date;
    leftOn: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  transfers: Array<{
    id: string;
    tenancyId: string;
    ownerId: string;
    fromRoomId: string;
    toRoomId: string;
    transferOn: Date;
    reason: string | null;
    createdAt: Date;
  }>;
  checkouts: Array<{
    id: string;
    tenancyId: string;
    checkoutDate: Date;
    pendingAmountSnapshot: ReturnType<typeof dec>;
    reason: string | null;
    processedById: string;
    createdAt: Date;
  }>;
  deposits: Array<{ id: string; tenancyId: string; status: string }>;
  depositTxns: Array<{
    id: string;
    depositId: string;
    type: string;
    amount: ReturnType<typeof dec>;
  }>;
  invoices: Array<{
    id: string;
    tenancyId: string;
    status: "DRAFT" | "ISSUED" | "VOID";
    items: Array<{
      id: string;
      amount: ReturnType<typeof dec>;
      paymentAllocations: Array<{ amount: ReturnType<typeof dec> }>;
    }>;
  }>;
  auditLogs: unknown[];
}

const createModule4MockPrisma = () => {
  let seq = 1000;
  const store: Store = {
    users: [],
    tenants: [],
    rooms: [
      {
        id: ROOM_101,
        owner_id: OWNER_A,
        property_id: uuidFromNum(10),
        number: "101",
        maxResidents: 2,
        recordState: "ACTIVE",
      },
      {
        id: ROOM_102,
        owner_id: OWNER_A,
        property_id: uuidFromNum(10),
        number: "102",
        maxResidents: 3,
        recordState: "ACTIVE",
      },
      {
        id: uuidFromNum(103),
        owner_id: OWNER_A,
        property_id: uuidFromNum(10),
        number: "103",
        maxResidents: 1,
        recordState: "ACTIVE",
      },
      {
        id: ROOM_B1,
        owner_id: OWNER_B,
        property_id: uuidFromNum(20),
        number: "B1",
        maxResidents: 2,
        recordState: "ACTIVE",
      },
    ],
    tenancies: [],
    occupancies: [],
    rentTerms: [],
    members: [],
    transfers: [],
    checkouts: [],
    deposits: [],
    depositTxns: [],
    invoices: [],
    auditLogs: [],
  };

  let txChain = Promise.resolve();

  const refreshSession = createRefreshSessionMock();
  const makeClient = (s: Store) => ({
    $executeRaw: vi.fn(async () => 1),
    refreshSession,
    user: {
      findUnique: vi.fn(
        async ({ where }: { where: { id: string } }) =>
          s.users.find((u) => u.id === where.id) ?? null
      ),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { email?: string; mobile_no?: string };
        }) => {
          const u = s.users.find((item) =>
            where.email
              ? item.email === where.email
              : item.mobile_no === where.mobile_no
          );
          if (!u) return null;
          const tenant = s.tenants.find((t) => t.user_id === u.id) ?? null;
          return { ...u, primaryTenantProfile: tenant };
        }
      ),
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: {
            OR: Array<{ email?: string; mobile_no?: string }>;
            id?: { not: string };
          };
        }) =>
          s.users.filter((u) => {
            if (where.id?.not && u.id === where.id.not) return false;
            return where.OR.some((cond) =>
              cond.email
                ? u.email === cond.email
                : cond.mobile_no
                  ? u.mobile_no === cond.mobile_no
                  : false
            );
          })
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: uuidFromNum(++seq),
          name: data.name as string,
          email: (data.email as string | null) ?? null,
          mobile_no: data.mobile_no as string,
          password: data.password as string,
          role: data.role as Roles,
          address: (data.address as string | null) ?? null,
          dateOfBirth: (data.dateOfBirth as Date | null) ?? null,
          birthYear: (data.birthYear as number | null) ?? null,
          gender: (data.gender as string | null) ?? null,
        };
        s.users.push(created);
        return created;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const target = s.users.find((u) => u.id === where.id)!;
          Object.assign(target, data);
          return target;
        }
      ),
    },
    accessRole: {
      findUnique: vi.fn(async () => ({
        id: uuidFromNum(50),
        isActive: true,
      })),
    },
    userRoleAssignment: {
      create: vi.fn(async () => ({})),
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        if (where.userId === OWNER_A || where.userId === OWNER_B) {
          return [
            {
              role: {
                permissions: [
                  "tenancy.read",
                  "tenancy.create",
                  "tenancy.update",
                  "tenancy.transfer",
                  "tenancy.checkout",
                  "member.read",
                  "member.create",
                  "member.update",
                  "member.leave",
                ].map((code) => ({ permission: { code } })),
              },
            },
          ];
        }
        return [];
      }),
    },
    tenant: {
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: { room_owner_user_id: string; recordState?: RecordState };
        }) =>
          s.tenants
            .filter(
              (t) =>
                t.room_owner_user_id === where.room_owner_user_id &&
                (!where.recordState || t.recordState === where.recordState)
            )
            .map((t) => ({
              ...t,
              loginUser: s.users.find((u) => u.id === t.user_id)!,
            }))
      ),
      count: vi.fn(
        async ({
          where,
        }: {
          where: { room_owner_user_id: string; recordState?: RecordState };
        }) =>
          s.tenants.filter(
            (t) =>
              t.room_owner_user_id === where.room_owner_user_id &&
              (!where.recordState || t.recordState === where.recordState)
          ).length
      ),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { id: string; room_owner_user_id: string };
        }) => {
          const t = s.tenants.find(
            (item) =>
              item.id === where.id &&
              item.room_owner_user_id === where.room_owner_user_id
          );
          if (!t) return null;
          return {
            ...t,
            loginUser: s.users.find((u) => u.id === t.user_id)!,
          };
        }
      ),
      findUnique: vi.fn(
        async ({ where }: { where: { user_id: string } }) =>
          s.tenants.find((t) => t.user_id === where.user_id) ?? null
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const created = {
          id: uuidFromNum(++seq),
          user_id: data.user_id as string,
          room_owner_user_id: data.room_owner_user_id as string,
          portalEnabled: Boolean(data.portalEnabled),
          recordState: "ACTIVE" as const,
          aadhaar_address: (data.aadhaar_address as string | null) ?? null,
          aadhaar_number: (data.aadhaar_number as string | null) ?? null,
          is_aadhaar_verified: Boolean(data.is_aadhaar_verified),
          aadhaar_image: (data.aadhaar_image as string | null) ?? null,
          createdAt: now,
          updatedAt: now,
        };
        s.tenants.push(created);
        return {
          ...created,
          loginUser: s.users.find((u) => u.id === created.user_id)!,
        };
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const target = s.tenants.find((t) => t.id === where.id)!;
          Object.assign(target, data, { updatedAt: new Date() });
          return {
            ...target,
            loginUser: s.users.find((u) => u.id === target.user_id)!,
          };
        }
      ),
    },
    room: {
      findFirst: vi.fn(
        async ({ where }: { where: { id: string; owner_id: string } }) =>
          s.rooms.find(
            (r) => r.id === where.id && r.owner_id === where.owner_id
          ) ?? null
      ),
    },
    tenancy: {
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: {
            ownerId: string;
            status?: TenancyStatus;
            tenantId?: string;
          };
        }) =>
          s.tenancies.filter(
            (t) =>
              t.ownerId === where.ownerId &&
              (!where.status || t.status === where.status) &&
              (!where.tenantId || t.tenantId === where.tenantId)
          )
      ),
      count: vi.fn(
        async ({
          where,
        }: {
          where: {
            ownerId: string;
            status?: TenancyStatus;
            tenantId?: string;
          };
        }) =>
          s.tenancies.filter(
            (t) =>
              t.ownerId === where.ownerId &&
              (!where.status || t.status === where.status) &&
              (!where.tenantId || t.tenantId === where.tenantId)
          ).length
      ),
      findFirst: vi.fn(
        async ({ where }: { where: { id: string; ownerId: string } }) => {
          const t = s.tenancies.find(
            (item) => item.id === where.id && item.ownerId === where.ownerId
          );
          if (!t) return null;
          return {
            ...t,
            occupancies: s.occupancies
              .filter((o) => o.tenancyId === t.id)
              .map((o) => ({
                ...o,
                room: s.rooms.find((r) => r.id === o.roomId),
              })),
            rentTerms: s.rentTerms.filter((rt) => rt.tenancyId === t.id),
            members: s.members.filter((m) => m.tenancyId === t.id),
            roomTransfers: s.transfers.filter((tr) => tr.tenancyId === t.id),
            tenancyCheckout:
              s.checkouts.find((c) => c.tenancyId === t.id) ?? null,
            invoices: s.invoices.filter(
              (inv) => inv.tenancyId === t.id && inv.status === "ISSUED"
            ),
          };
        }
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const created = {
          id: uuidFromNum(++seq),
          tenantId: data.tenantId as string,
          ownerId: data.ownerId as string,
          startsOn: data.startsOn as Date,
          endsOn: (data.endsOn as Date | null) ?? null,
          status: (data.status as TenancyStatus) ?? "ACTIVE",
          checkedOutAt: null,
          checkoutReason: null,
          createdAt: now,
          updatedAt: now,
        };
        s.tenancies.push(created);
        return created;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const target = s.tenancies.find((t) => t.id === where.id)!;
          Object.assign(target, data, { updatedAt: new Date() });
          return target;
        }
      ),
    },
    occupancy: {
      findMany: vi.fn(
        async ({ where }: { where: { roomId: string; ownerId: string } }) =>
          s.occupancies.filter(
            (o) => o.roomId === where.roomId && o.ownerId === where.ownerId
          )
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: uuidFromNum(++seq),
          tenancyId: data.tenancyId as string,
          ownerId: data.ownerId as string,
          roomId: data.roomId as string,
          startsOn: data.startsOn as Date,
          endsOn: (data.endsOn as Date | null) ?? null,
        };
        s.occupancies.push(created);
        return {
          ...created,
          room: s.rooms.find((r) => r.id === created.roomId),
        };
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const target = s.occupancies.find((o) => o.id === where.id)!;
          Object.assign(target, data);
          return {
            ...target,
            room: s.rooms.find((r) => r.id === target.roomId),
          };
        }
      ),
    },
    rentTerm: {
      findMany: vi.fn(async ({ where }: { where: { tenancyId: string } }) =>
        s.rentTerms
          .filter((rt) => rt.tenancyId === where.tenancyId)
          .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime())
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: uuidFromNum(++seq),
          tenancyId: data.tenancyId as string,
          monthlyRent: dec(data.monthlyRent as string),
          effectiveFrom: data.effectiveFrom as Date,
          effectiveTo: (data.effectiveTo as Date | null) ?? null,
          reason: (data.reason as string | null) ?? null,
          createdAt: new Date(),
        };
        s.rentTerms.push(created);
        return created;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const target = s.rentTerms.find((rt) => rt.id === where.id)!;
          Object.assign(target, data);
          return target;
        }
      ),
    },
    tenantMember: {
      findMany: vi.fn(async ({ where }: { where: { tenancyId: string } }) =>
        s.members.filter((m) => m.tenancyId === where.tenancyId)
      ),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: {
            id: string;
            tenancyId: string;
            tenancy: { ownerId: string };
          };
        }) => {
          const m = s.members.find(
            (item) => item.id === where.id && item.tenancyId === where.tenancyId
          );
          if (!m) return null;
          const t = s.tenancies.find(
            (ten) =>
              ten.id === m.tenancyId && ten.ownerId === where.tenancy.ownerId
          );
          if (!t) return null;
          return { ...m, tenancy: t };
        }
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const created = {
          id: uuidFromNum(++seq),
          tenancyId: data.tenancyId as string,
          name: data.name as string,
          mobile: (data.mobile as string | null) ?? null,
          email: (data.email as string | null) ?? null,
          address: (data.address as string | null) ?? null,
          dateOfBirth: (data.dateOfBirth as Date | null) ?? null,
          birthYear: (data.birthYear as number | null) ?? null,
          gender: (data.gender as string | null) ?? null,
          aadhaar_address: (data.aadhaar_address as string | null) ?? null,
          aadhaar_number: (data.aadhaar_number as string | null) ?? null,
          is_aadhaar_verified: Boolean(data.is_aadhaar_verified),
          aadhaar_image: (data.aadhaar_image as string | null) ?? null,
          relationship: (data.relationship as string | null) ?? null,
          joinedOn: data.joinedOn as Date,
          leftOn: (data.leftOn as Date | null) ?? null,
          createdAt: now,
          updatedAt: now,
        };
        s.members.push(created);
        return created;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const target = s.members.find((m) => m.id === where.id)!;
          Object.assign(target, data, { updatedAt: new Date() });
          return target;
        }
      ),
    },
    roomTransfer: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: {
            tenancyId_transferOn: { tenancyId: string; transferOn: Date };
          };
        }) =>
          s.transfers.find(
            (tr) =>
              tr.tenancyId === where.tenancyId_transferOn.tenancyId &&
              tr.transferOn.getTime() ===
                where.tenancyId_transferOn.transferOn.getTime()
          ) ?? null
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: uuidFromNum(++seq),
          tenancyId: data.tenancyId as string,
          ownerId: data.ownerId as string,
          fromRoomId: data.fromRoomId as string,
          toRoomId: data.toRoomId as string,
          transferOn: data.transferOn as Date,
          reason: (data.reason as string | null) ?? null,
          createdAt: new Date(),
        };
        s.transfers.push(created);
        return created;
      }),
    },
    tenancyCheckout: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: uuidFromNum(++seq),
          tenancyId: data.tenancyId as string,
          checkoutDate: data.checkoutDate as Date,
          pendingAmountSnapshot: dec(data.pendingAmountSnapshot as string),
          reason: (data.reason as string | null) ?? null,
          processedById: data.processedById as string,
          createdAt: new Date(),
        };
        s.checkouts.push(created);
        return created;
      }),
    },
    securityDeposit: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: uuidFromNum(++seq),
          tenancyId: data.tenancyId as string,
          status: data.status as string,
        };
        s.deposits.push(created);
        return created;
      }),
    },
    depositTransaction: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: uuidFromNum(++seq),
          depositId: data.depositId as string,
          type: data.type as string,
          amount: dec(data.amount as string),
        };
        s.depositTxns.push(created);
        return created;
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: unknown }) => {
        s.auditLogs.push(data);
        return data;
      }),
    },
  });

  const cloneStore = (src: Store): Store => ({
    users: src.users.map((x) => ({ ...x })),
    tenants: src.tenants.map((x) => ({ ...x })),
    rooms: src.rooms.map((x) => ({ ...x })),
    tenancies: src.tenancies.map((x) => ({ ...x })),
    occupancies: src.occupancies.map((x) => ({ ...x })),
    rentTerms: src.rentTerms.map((x) => ({ ...x })),
    members: src.members.map((x) => ({ ...x })),
    transfers: src.transfers.map((x) => ({ ...x })),
    checkouts: src.checkouts.map((x) => ({ ...x })),
    deposits: src.deposits.map((x) => ({ ...x })),
    depositTxns: src.depositTxns.map((x) => ({ ...x })),
    invoices: src.invoices,
    auditLogs: src.auditLogs,
  });

  const root = {
    ...makeClient(store),
    $transaction: async <T>(
      fn: (tx: ReturnType<typeof makeClient>) => Promise<T>
    ): Promise<T> => {
      const run = txChain.then(async () => {
        const snap = cloneStore(store);
        const result = await fn(makeClient(snap));
        store.users.splice(0, store.users.length, ...snap.users);
        store.tenants.splice(0, store.tenants.length, ...snap.tenants);
        store.tenancies.splice(0, store.tenancies.length, ...snap.tenancies);
        store.occupancies.splice(
          0,
          store.occupancies.length,
          ...snap.occupancies
        );
        store.rentTerms.splice(0, store.rentTerms.length, ...snap.rentTerms);
        store.members.splice(0, store.members.length, ...snap.members);
        store.transfers.splice(0, store.transfers.length, ...snap.transfers);
        store.checkouts.splice(0, store.checkouts.length, ...snap.checkouts);
        store.deposits.splice(0, store.deposits.length, ...snap.deposits);
        store.depositTxns.splice(
          0,
          store.depositTxns.length,
          ...snap.depositTxns
        );
        return result;
      });
      txChain = run.then(
        () => undefined,
        () => undefined
      );
      return run;
    },
  };

  return {
    prisma: root as unknown as PrismaClient,
    store,
  };
};

describe("Module 4 — Tenants, Tenancies, Members, Transfers & Checkout", () => {
  const setup = () => {
    const mock = createModule4MockPrisma();
    const container = createContainer({
      envSource: {
        NODE_ENV: "test",
        JWT_SECRET: "test-secret-minimum-sixteen-chars",
      },
      logger: createLogger({ level: "silent" }),
      prisma: mock.prisma,
      disableAuthRateLimiter: true,
    });

    return {
      ...mock,
      container,
      tokenA: container.tokenService.sign({ id: OWNER_A, role: "OWNER" }),
      tokenB: container.tokenService.sign({ id: OWNER_B, role: "OWNER" }),
    };
  };

  it("manages primary tenant, prevents duplicates, and immediately revokes portal JWT on disable", async () => {
    const { container, tokenA, tokenB } = setup();

    const createRes = await request(container.app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        name: "Amit Sharma",
        mobile_no: "+919876500001",
        email: "amit@example.com",
        password: "TenantPass@123",
        portalEnabled: true,
      });

    expect(createRes.status).toBe(201);
    const tenantId = createRes.body.data.tenant.id as string;
    expect(createRes.body.data.tenant.portalEnabled).toBe(true);
    expect(createRes.body.data.tenant.loginUser.password).toBeUndefined();

    // Duplicate mobile or email rejected
    const dupRes = await request(container.app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        name: "Dup Tenant",
        mobile_no: "+919876500001",
      });
    expect(dupRes.status).toBe(409);

    // Owner B isolation
    const crossOwner = await request(container.app)
      .get(`/api/v1/tenants/${tenantId}`)
      .set("Authorization", `Bearer ${tokenB}`);
    expect(crossOwner.status).toBe(404);

    // Tenant logs in and receives valid JWT
    const loginRes = await request(container.app)
      .post("/api/v1/auth/login")
      .send({
        mobile_no: "+919876500001",
        password: "TenantPass@123",
      });
    expect(loginRes.status).toBe(200);
    const tenantToken = loginRes.body.data.token as string;

    // Works while portalEnabled=true
    const meBefore = await request(container.app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${tenantToken}`);
    expect(meBefore.status).toBe(200);

    // Owner immediately revokes portal access
    const revokeRes = await request(container.app)
      .put(`/api/v1/tenants/${tenantId}/login`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ portalEnabled: false });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.tenant.portalEnabled).toBe(false);

    // Previously issued JWT is rejected immediately
    const meAfter = await request(container.app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${tenantToken}`);
    expect(meAfter.status).toBe(403);
  });

  it("creates tenancy atomically, prevents duplicate room occupancy, and rolls back on failure", async () => {
    const { container, tokenA, store } = setup();

    const t1 = await request(container.app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Tenant One", mobile_no: "9800000001" });
    const t2 = await request(container.app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Tenant Two", mobile_no: "9800000002" });

    // Rollback check: Room 101 has maxResidents=2; adding 2 members + primary = 3 -> fails & rolls back
    const failCap = await request(container.app)
      .post("/api/v1/tenancies")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        tenantId: t1.body.data.tenant.id,
        roomId: ROOM_101,
        startsOn: "2026-01-01",
        monthlyRent: "9000.00",
        securityDepositAmount: "18000.00",
        members: [
          {
            name: "M1",
            mobile: "9800001001",
            aadhaar_number: "111122223333",
          },
          {
            name: "M2",
            mobile: "9800001002",
            aadhaar_number: "111122224444",
          },
        ],
      });
    expect(failCap.status).toBe(409);
    expect(store.tenancies).toHaveLength(0);
    expect(store.deposits).toHaveLength(0);

    // Valid tenancy creation with 1 member + security deposit
    const ok = await request(container.app)
      .post("/api/v1/tenancies")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        tenantId: t1.body.data.tenant.id,
        roomId: ROOM_101,
        startsOn: "2026-01-01",
        endsOn: "2026-04-01",
        monthlyRent: "9000.00",
        securityDepositAmount: "18000.00",
        members: [
          {
            name: "Spouse",
            mobile: "9800001003",
            aadhaar_number: "111122225555",
            relationship: "Spouse",
          },
        ],
      });
    expect(ok.status).toBe(201);
    expect(ok.body.data.tenancy.currentOccupancy.roomId).toBe(ROOM_101);
    expect(ok.body.data.tenancy.rentTerms).toHaveLength(1);
    expect(ok.body.data.tenancy.members).toHaveLength(1);
    expect(store.deposits).toHaveLength(1);
    expect(store.depositTxns).toHaveLength(1);

    // Overlapping occupancy on ROOM_101 blocked
    const overlap = await request(container.app)
      .post("/api/v1/tenancies")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        tenantId: t2.body.data.tenant.id,
        roomId: ROOM_101,
        startsOn: "2026-03-15",
        monthlyRent: "9500.00",
      });
    expect(overlap.status).toBe(409);

    // Adjacent half-open boundary [2026-04-01, null) allowed!
    const adjacent = await request(container.app)
      .post("/api/v1/tenancies")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        tenantId: t2.body.data.tenant.id,
        roomId: ROOM_101,
        startsOn: "2026-04-01",
        monthlyRent: "9500.00",
      });
    expect(adjacent.status).toBe(201);
  });

  it("enforces member capacity across overlapping intervals and keeps tenancy active on member departure", async () => {
    const { container, tokenA } = setup();

    const tenantRes = await request(container.app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Primary", mobile_no: "9800000010" });

    const tenRes = await request(container.app)
      .post("/api/v1/tenancies")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        tenantId: tenantRes.body.data.tenant.id,
        roomId: ROOM_101, // maxResidents = 2
        startsOn: "2026-01-01",
        monthlyRent: "8000.00",
      });
    const tenancyId = tenRes.body.data.tenancy.id as string;

    // Add Member 1 (1 primary + 1 member = 2 == maxResidents)
    const m1 = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/members`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        name: "Brother",
        mobile: "9800001004",
        aadhaar_number: "111122226666",
        joinedOn: "2026-01-10",
      });
    expect(m1.status).toBe(201);
    const m1Id = m1.body.data.member.id as string;

    // Overlapping Member 2 blocked (would be 3 > 2)
    const m2Blocked = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/members`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        name: "Friend",
        mobile: "9800001005",
        aadhaar_number: "111122227777",
        joinedOn: "2026-02-01",
      });
    expect(m2Blocked.status).toBe(409);

    // Mark Member 1 left on 2026-03-01 -> tenancy remains ACTIVE
    const leaveRes = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/members/${m1Id}/leave`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ leftOn: "2026-03-01" });
    expect(leaveRes.status).toBe(200);
    expect(leaveRes.body.data.member.leftOn).toContain("2026-03-01");

    const tenancyDetail = await request(container.app)
      .get(`/api/v1/tenancies/${tenancyId}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(tenancyDetail.body.data.tenancy.status).toBe("ACTIVE");

    // New Member 2 joining on 2026-03-01 (after Member 1 left) is allowed!
    const m2Ok = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/members`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        name: "Cousin",
        mobile: "9800001006",
        aadhaar_number: "111122228888",
        joinedOn: "2026-03-01",
      });
    expect(m2Ok.status).toBe(201);
  });

  it("handles effective-dated rent revisions and rejects overlapping rent terms", async () => {
    const { container, tokenA, store } = setup();

    const tenantRes = await request(container.app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Rent Tester", mobile_no: "9800000020" });

    const tenRes = await request(container.app)
      .post("/api/v1/tenancies")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        tenantId: tenantRes.body.data.tenant.id,
        roomId: ROOM_102,
        startsOn: "2026-01-01",
        monthlyRent: "10000.00",
      });
    const tenancyId = tenRes.body.data.tenancy.id as string;

    // Seed an existing ISSUED invoice to verify rent revision does not modify invoices
    store.invoices.push({
      id: uuidFromNum(888),
      tenancyId,
      status: "ISSUED",
      items: [
        {
          id: uuidFromNum(889),
          amount: dec("10000.00"),
          paymentAllocations: [],
        },
      ],
    });

    // Duplicate effectiveFrom rejected
    const dup = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/rent-terms`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ monthlyRent: "11000.00", effectiveFrom: "2026-01-01" });
    expect(dup.status).toBe(409);

    // Valid future rent revision closes prior open term cleanly
    const rev1 = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/rent-terms`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        monthlyRent: "11000.00",
        effectiveFrom: "2026-07-01",
        reason: "Annual increment",
      });
    expect(rev1.status).toBe(201);

    // Backdated overlapping rent term rejected
    const overlap = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/rent-terms`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ monthlyRent: "10500.00", effectiveFrom: "2026-04-01" });
    expect(overlap.status).toBe(409);

    const termsRes = await request(container.app)
      .get(`/api/v1/tenancies/${tenancyId}/rent-terms`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(termsRes.body.data.rentTerms).toHaveLength(2);
    expect(store.invoices[0]?.items[0]?.amount.toFixed(2)).toBe("10000.00");
  });

  it("transfers room atomically preserving tenancy/members/rent and processes idempotent checkout with pending snapshot", async () => {
    const { container, tokenA, store } = setup();

    const tenantRes = await request(container.app)
      .post("/api/v1/tenants")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        name: "Transfer Tenant",
        mobile_no: "9800000030",
        password: "Password@123",
        portalEnabled: true,
      });
    const tenantId = tenantRes.body.data.tenant.id as string;

    const loginRes = await request(container.app)
      .post("/api/v1/auth/login")
      .send({ mobile_no: "9800000030", password: "Password@123" });
    const tenantJwt = loginRes.body.data.token as string;

    const tenRes = await request(container.app)
      .post("/api/v1/tenancies")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        tenantId,
        roomId: ROOM_101, // maxResidents=2
        startsOn: "2026-01-01",
        monthlyRent: "8000.00",
        members: [
          {
            name: "Roommate",
            mobile: "9800001007",
            aadhaar_number: "111122229999",
          },
        ],
      });
    const tenancyId = tenRes.body.data.tenancy.id as string;

    // Transfer to ROOM_103 (maxResidents=1) rejected for capacity (primary + roommate = 2 > 1)
    const capFail = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/transfer`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ toRoomId: ROOM_103, transferOn: "2026-02-01" });
    expect(capFail.status).toBe(409);

    // Transfer to Owner B's room rejected with 404
    const crossOwnerFail = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/transfer`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ toRoomId: ROOM_B1, transferOn: "2026-02-01" });
    expect(crossOwnerFail.status).toBe(404);

    // Valid transfer to ROOM_102 (maxResidents=3)
    const transferOk = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/transfer`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        toRoomId: ROOM_102,
        transferOn: "2026-02-01",
        reason: "Bigger room",
      });
    expect(transferOk.status).toBe(201);
    expect(transferOk.body.data.transfer.fromRoomId).toBe(ROOM_101);
    expect(transferOk.body.data.transfer.toRoomId).toBe(ROOM_102);
    expect(transferOk.body.data.closedOccupancy.endsOn).toContain("2026-02-01");
    expect(transferOk.body.data.newOccupancy.roomId).toBe(ROOM_102);

    // Same-day second transfer rejected
    const sameDay = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/transfer`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ toRoomId: ROOM_101, transferOn: "2026-02-01" });
    expect(sameDay.status).toBe(409);

    // Seed ISSUED invoice (8000 rent + 600 elec - 600 allocated = 8000 pending) + DRAFT (ignored)
    store.invoices.push(
      {
        id: uuidFromNum(901),
        tenancyId,
        status: "ISSUED",
        items: [
          {
            id: uuidFromNum(902),
            amount: dec("8000.00"),
            paymentAllocations: [],
          },
          {
            id: uuidFromNum(903),
            amount: dec("600.00"),
            paymentAllocations: [{ amount: dec("600.00") }],
          },
        ],
      },
      {
        id: uuidFromNum(904),
        tenancyId,
        status: "DRAFT",
        items: [
          {
            id: uuidFromNum(905),
            amount: dec("9999.00"),
            paymentAllocations: [],
          },
        ],
      }
    );

    // Checkout closes tenancy, occupancy, members, calculates pendingAmountSnapshot, and revokes portal
    const checkoutRes = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/checkout`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ checkoutDate: "2026-03-01", reason: "Relocating" });
    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.body.data.tenancy.status).toBe("CHECKED_OUT");
    expect(checkoutRes.body.data.checkout.pendingAmountSnapshot).toBe(
      "8000.00"
    );
    expect(checkoutRes.body.data.idempotentReplay).toBe(false);

    // Tenant JWT immediately revoked after checkout
    const postCheckoutTenantReq = await request(container.app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${tenantJwt}`);
    expect(postCheckoutTenantReq.status).toBe(403);

    // Idempotent checkout replay on same date returns 200 without duplicating checkout record
    const replayRes = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/checkout`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ checkoutDate: "2026-03-01" });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.data.idempotentReplay).toBe(true);
    expect(store.checkouts).toHaveLength(1);

    // Different checkoutDate rejected with 409 CONFLICT
    const conflictCheckout = await request(container.app)
      .post(`/api/v1/tenancies/${tenancyId}/checkout`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ checkoutDate: "2026-03-05" });
    expect(conflictCheckout.status).toBe(409);

    // History preserved after checkout
    const detailAfter = await request(container.app)
      .get(`/api/v1/tenancies/${tenancyId}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(detailAfter.status).toBe(200);
    expect(detailAfter.body.data.tenancy.occupancies).toHaveLength(2);
    expect(detailAfter.body.data.tenancy.transfers).toHaveLength(1);
    expect(detailAfter.body.data.tenancy.members).toHaveLength(1);
    expect(detailAfter.body.data.tenancy.members[0].leftOn).toContain(
      "2026-03-01"
    );
  });
});
