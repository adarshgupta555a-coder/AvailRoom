import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type {
  PrismaClient,
  RecordState,
} from "../src/generated/prisma/client.js";

const OWNER_A = "00000000-0000-4000-8000-000000000011";
const OWNER_B = "00000000-0000-4000-8000-000000000012";
const OWNER_NO_PERM = "00000000-0000-4000-8000-000000000013";
const TENANT_ID = "00000000-0000-4000-8000-000000000055";

const dec = (val: string) => ({
  toFixed: (d = 2) => Number(val).toFixed(d),
});

interface MockProperty {
  id: string;
  owner_id: string;
  name: string;
  address: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  recordState: RecordState;
  createdAt: Date;
  updatedAt: Date;
}

interface MockRoom {
  id: string;
  owner_id: string;
  property_id: string;
  number: string;
  floor: string | null;
  maxResidents: number | null;
  asked_rent: ReturnType<typeof dec> | null;
  image_of_room: string | null;
  isAc: boolean;
  attachedBathroom: boolean;
  isFurnished: boolean;
  recordState: RecordState;
  createdAt: Date;
  updatedAt: Date;
}

interface MockOccupancy {
  id: string;
  tenancyId: string;
  ownerId: string;
  roomId: string;
  startsOn: Date;
  endsOn: Date | null;
  tenancyStatus: "ACTIVE" | "CHECKED_OUT" | "CANCELLED";
}

interface MockRate {
  id: string;
  ownerId: string;
  propertyId: string;
  effectiveFrom: Date;
  unitRate: ReturnType<typeof dec>;
  fixedCharge: ReturnType<typeof dec>;
  createdAt: Date;
}

const uuidFromNum = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const createModule3MockPrisma = (options?: {
  freeLimits?: { propertyLimit: number | null; roomLimit: number | null };
}) => {
  const freePlan = {
    id: uuidFromNum(1),
    code: "FREE",
    propertyLimit: options?.freeLimits?.propertyLimit ?? 1,
    roomLimit: options?.freeLimits?.roomLimit ?? 20,
  };

  let seq = 100;
  let properties: MockProperty[] = [];
  let rooms: MockRoom[] = [];
  const occupancies: MockOccupancy[] = [];
  const rates: MockRate[] = [];
  const subscriptions: Array<{
    id: string;
    ownerId: string;
    state: "TRIAL" | "ACTIVE" | "GRACE" | "EXPIRED";
    endsAt: Date | null;
    graceEndsAt: Date | null;
    propertyLimitSnapshot: number | null;
    roomLimitSnapshot: number | null;
    createdAt: Date;
  }> = [];
  const auditLogs: unknown[] = [];

  // Serialize owner transactions to mirror PostgreSQL row-level `FOR UPDATE` locking.
  let txChain = Promise.resolve();

  const matchesOccupancyFilter = (
    occ: MockOccupancy,
    filter: Record<string, unknown>
  ): boolean => {
    if (filter.roomId && occ.roomId !== filter.roomId) return false;
    if (filter.ownerId && occ.ownerId !== filter.ownerId) return false;
    const tenancyCond = filter.tenancy as { status?: string } | undefined;
    if (tenancyCond?.status && occ.tenancyStatus !== tenancyCond.status) {
      return false;
    }
    const startsCond = filter.startsOn as { lte?: Date } | undefined;
    if (startsCond?.lte && occ.startsOn > startsCond.lte) return false;

    const orList = filter.OR as
      Array<{ endsOn?: null | { gt?: Date } }> | undefined;
    if (orList) {
      const ok = orList.some((branch) => {
        if (branch.endsOn === null) return occ.endsOn === null;
        if (
          branch.endsOn &&
          typeof branch.endsOn === "object" &&
          branch.endsOn.gt
        ) {
          return occ.endsOn !== null && occ.endsOn > branch.endsOn.gt;
        }
        return false;
      });
      if (!ok) return false;
    }
    return true;
  };

  const makeClient = (propStore: MockProperty[], roomStore: MockRoom[]) => ({
    $executeRaw: vi.fn(async () => 1),
    plan: {
      findUnique: vi.fn(async ({ where }: { where: { code?: string } }) =>
        where.code === "FREE" ? freePlan : null
      ),
    },
    subscription: {
      findFirst: vi.fn(async ({ where }: { where: { ownerId: string } }) => {
        const list = subscriptions.filter(
          (s) =>
            s.ownerId === where.ownerId &&
            ["TRIAL", "ACTIVE", "GRACE"].includes(s.state)
        );
        return list.at(-1) ?? null;
      }),
    },
    property: {
      findMany: vi.fn(
        async ({
          where,
          include,
        }: {
          where: { owner_id: string; recordState?: RecordState };
          include?: {
            rooms?: {
              where?: { recordState?: RecordState };
              select?: { occupancies?: { where: Record<string, unknown> } };
            };
          };
        }) => {
          const matched = propStore.filter(
            (p) =>
              p.owner_id === where.owner_id &&
              (!where.recordState || p.recordState === where.recordState)
          );
          return matched.map((p) => {
            const occFilter = include?.rooms?.select?.occupancies?.where;
            const propRooms = roomStore
              .filter(
                (r) =>
                  r.property_id === p.id &&
                  (!include?.rooms?.where?.recordState ||
                    r.recordState === include.rooms.where.recordState)
              )
              .map((r) => ({
                id: r.id,
                occupancies: occFilter
                  ? occupancies.filter(
                      (o) =>
                        o.roomId === r.id &&
                        matchesOccupancyFilter(o, occFilter)
                    )
                  : [],
              }));
            return { ...p, rooms: propRooms };
          });
        }
      ),
      count: vi.fn(
        async ({
          where,
        }: {
          where: { owner_id: string; recordState?: RecordState };
        }) =>
          propStore.filter(
            (p) =>
              p.owner_id === where.owner_id &&
              (!where.recordState || p.recordState === where.recordState)
          ).length
      ),
      findFirst: vi.fn(
        async ({
          where,
          include,
        }: {
          where: { id: string; owner_id: string };
          include?: {
            rooms?: {
              where?: { recordState?: RecordState };
              select?: { occupancies?: { where: Record<string, unknown> } };
            };
          };
        }) => {
          const p = propStore.find(
            (item) => item.id === where.id && item.owner_id === where.owner_id
          );
          if (!p) return null;
          if (!include) return p;
          const occFilter = include.rooms?.select?.occupancies?.where;
          const propRooms = roomStore
            .filter(
              (r) =>
                r.property_id === p.id &&
                (!include.rooms?.where?.recordState ||
                  r.recordState === include.rooms.where.recordState)
            )
            .map((r) => ({
              id: r.id,
              occupancies: occFilter
                ? occupancies.filter(
                    (o) =>
                      o.roomId === r.id && matchesOccupancyFilter(o, occFilter)
                  )
                : [],
            }));
          return { ...p, rooms: propRooms };
        }
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: Omit<
            MockProperty,
            "id" | "recordState" | "createdAt" | "updatedAt"
          >;
        }) => {
          const now = new Date();
          const created: MockProperty = {
            ...data,
            id: uuidFromNum(++seq),
            recordState: "ACTIVE",
            createdAt: now,
            updatedAt: now,
          };
          propStore.push(created);
          return created;
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<MockProperty>;
        }) => {
          const target = propStore.find((p) => p.id === where.id)!;
          Object.assign(target, data, { updatedAt: new Date() });
          return target;
        }
      ),
    },
    room: {
      findMany: vi.fn(
        async ({
          where,
          include,
        }: {
          where: {
            property_id: string;
            owner_id?: string;
            recordState?: RecordState;
            number?: { in: string[] };
            occupancies?: {
              some?: Record<string, unknown>;
              none?: Record<string, unknown>;
            };
          };
          include?: { occupancies?: { where: Record<string, unknown> } };
        }) => {
          const list = roomStore.filter((r) => {
            if (r.property_id !== where.property_id) return false;
            if (where.owner_id && r.owner_id !== where.owner_id) return false;
            if (where.recordState && r.recordState !== where.recordState) {
              return false;
            }
            if (where.number?.in && !where.number.in.includes(r.number)) {
              return false;
            }
            if (where.occupancies?.some) {
              const occ = occupancies.some(
                (o) =>
                  o.roomId === r.id &&
                  matchesOccupancyFilter(o, where.occupancies!.some!)
              );
              if (!occ) return false;
            }
            if (where.occupancies?.none) {
              const occ = occupancies.some(
                (o) =>
                  o.roomId === r.id &&
                  matchesOccupancyFilter(o, where.occupancies!.none!)
              );
              if (occ) return false;
            }
            return true;
          });

          return list.map((r) => ({
            ...r,
            occupancies: include?.occupancies
              ? occupancies.filter(
                  (o) =>
                    o.roomId === r.id &&
                    matchesOccupancyFilter(o, include.occupancies!.where)
                )
              : [],
          }));
        }
      ),
      count: vi.fn(
        async ({
          where,
        }: {
          where: {
            owner_id?: string;
            property_id?: string;
            recordState?: RecordState;
            occupancies?: {
              some?: Record<string, unknown>;
              none?: Record<string, unknown>;
            };
          };
        }) =>
          roomStore.filter((r) => {
            if (where.owner_id && r.owner_id !== where.owner_id) return false;
            if (where.property_id && r.property_id !== where.property_id) {
              return false;
            }
            if (where.recordState && r.recordState !== where.recordState) {
              return false;
            }
            if (where.occupancies?.some) {
              return occupancies.some(
                (o) =>
                  o.roomId === r.id &&
                  matchesOccupancyFilter(o, where.occupancies!.some!)
              );
            }
            if (where.occupancies?.none) {
              return !occupancies.some(
                (o) =>
                  o.roomId === r.id &&
                  matchesOccupancyFilter(o, where.occupancies!.none!)
              );
            }
            return true;
          }).length
      ),
      findFirst: vi.fn(
        async ({
          where,
          include,
        }: {
          where: { id: string; owner_id: string };
          include?: { occupancies?: { where: Record<string, unknown> } };
        }) => {
          const r = roomStore.find(
            (item) => item.id === where.id && item.owner_id === where.owner_id
          );
          if (!r) return null;
          return {
            ...r,
            occupancies: include?.occupancies
              ? occupancies.filter(
                  (o) =>
                    o.roomId === r.id &&
                    matchesOccupancyFilter(o, include.occupancies!.where)
                )
              : [],
          };
        }
      ),
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: {
            property_id_number: { property_id: string; number: string };
          };
        }) =>
          roomStore.find(
            (r) =>
              r.property_id === where.property_id_number.property_id &&
              r.number === where.property_id_number.number
          ) ?? null
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            owner_id: string;
            property_id: string;
            number: string;
            floor: string | null;
            maxResidents: number | null;
            asked_rent: string | null;
            image_of_room: string | null;
            isAc: boolean;
            attachedBathroom: boolean;
            isFurnished: boolean;
          };
        }) => {
          const exists = roomStore.some(
            (r) =>
              r.property_id === data.property_id && r.number === data.number
          );
          if (exists) {
            throw new Error(
              "Unique constraint violation on (property_id, number)"
            );
          }
          const now = new Date();
          const created: MockRoom = {
            ...data,
            id: uuidFromNum(++seq),
            asked_rent: data.asked_rent ? dec(data.asked_rent) : null,
            recordState: "ACTIVE",
            createdAt: now,
            updatedAt: now,
          };
          roomStore.push(created);
          return created;
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const target = roomStore.find((r) => r.id === where.id)!;
          Object.assign(target, {
            ...data,
            ...(typeof data.asked_rent === "string"
              ? { asked_rent: dec(data.asked_rent) }
              : {}),
            updatedAt: new Date(),
          });
          return target;
        }
      ),
    },
    occupancy: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: Record<string, unknown> & { room?: { property_id: string } };
        }) =>
          occupancies.find((o) => {
            if (where.room?.property_id) {
              const room = roomStore.find((r) => r.id === o.roomId);
              if (!room || room.property_id !== where.room.property_id) {
                return false;
              }
            }
            return matchesOccupancyFilter(o, where);
          }) ?? null
      ),
    },
    propertyElectricityRate: {
      findMany: vi.fn(
        async ({ where }: { where: { propertyId: string; ownerId: string } }) =>
          rates
            .filter(
              (r) =>
                r.propertyId === where.propertyId && r.ownerId === where.ownerId
            )
            .sort(
              (a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime()
            )
      ),
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: {
            propertyId_effectiveFrom: {
              propertyId: string;
              effectiveFrom: Date;
            };
          };
        }) =>
          rates.find(
            (r) =>
              r.propertyId === where.propertyId_effectiveFrom.propertyId &&
              r.effectiveFrom.getTime() ===
                where.propertyId_effectiveFrom.effectiveFrom.getTime()
          ) ?? null
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            ownerId: string;
            propertyId: string;
            effectiveFrom: Date;
            unitRate: string;
            fixedCharge: string;
          };
        }) => {
          const created: MockRate = {
            id: uuidFromNum(++seq),
            ownerId: data.ownerId,
            propertyId: data.propertyId,
            effectiveFrom: data.effectiveFrom,
            unitRate: dec(data.unitRate),
            fixedCharge: dec(data.fixedCharge),
            createdAt: new Date(),
          };
          rates.push(created);
          return created;
        }
      ),
    },
    user: { findUnique: async () => ({ suspendedAt: null }) },
    userRoleAssignment: {
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        if (where.userId === OWNER_A || where.userId === OWNER_B) {
          return [
            {
              role: {
                permissions: [
                  "property.read",
                  "property.create",
                  "property.update",
                  "property.archive",
                  "room.read",
                  "room.create",
                  "room.update",
                  "room.archive",
                  "utility.read",
                  "utility.configure",
                ].map((code) => ({ permission: { code } })),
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
  });

  const rootClient = {
    ...makeClient(properties, rooms),
    $transaction: async <T>(
      fn: (tx: ReturnType<typeof makeClient>) => Promise<T>
    ): Promise<T> => {
      const run = txChain.then(async () => {
        // Clone stores inside transaction to simulate atomic DB rollback on error
        const propSnapshot = properties.map((p) => ({ ...p }));
        const roomSnapshot = rooms.map((r) => ({ ...r }));
        const txClient = makeClient(propSnapshot, roomSnapshot);
        const result = await fn(txClient);
        properties.splice(0, properties.length, ...propSnapshot);
        rooms.splice(0, rooms.length, ...roomSnapshot);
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
    prisma: rootClient as unknown as PrismaClient,
    getProperties: () => properties,
    getRooms: () => rooms,
    occupancies,
    subscriptions,
    rates,
    auditLogs,
  };
};

describe("Module 3 — Properties & Rooms", () => {
  const setup = (options?: Parameters<typeof createModule3MockPrisma>[0]) => {
    const mock = createModule3MockPrisma(options);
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
      tokenNoPerm: container.tokenService.sign({
        id: OWNER_NO_PERM,
        role: "OWNER",
      }),
      tokenTenant: container.tokenService.sign({
        id: TENANT_ID,
        role: "TENANT",
        ownerId: OWNER_A,
      }),
    };
  };

  it("enforces RBAC permissions, role isolation, and ignores client ownerId", async () => {
    const { container, tokenA, tokenB, tokenNoPerm, tokenTenant } = setup();

    const unauth = await request(container.app).get("/api/v1/properties");
    expect(unauth.status).toBe(401);

    const tenantForbidden = await request(container.app)
      .post("/api/v1/properties")
      .set("Authorization", `Bearer ${tokenTenant}`)
      .send({ name: "X", addressLine1: "Line 1" });
    expect(tenantForbidden.status).toBe(403);

    const missingPerm = await request(container.app)
      .post("/api/v1/properties")
      .set("Authorization", `Bearer ${tokenNoPerm}`)
      .send({ name: "X", addressLine1: "Line 1" });
    expect(missingPerm.status).toBe(403);

    // Client attempts to spoof owner_id / ownerId in body -> must use token user OWNER_A
    const created = await request(container.app)
      .post("/api/v1/properties")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        ownerId: OWNER_B,
        owner_id: OWNER_B,
        name: "Sunrise PG",
        addressLine1: "12 MG Road",
        city: "Ahmedabad",
      });
    expect(created.status).toBe(201);
    expect(created.body.data.property.owner_id).toBe(OWNER_A);

    const propId = created.body.data.property.id as string;

    // Owner B cannot view, update, or add rooms/rates to Owner A's property
    expect(
      (
        await request(container.app)
          .get(`/api/v1/properties/${propId}`)
          .set("Authorization", `Bearer ${tokenB}`)
      ).status
    ).toBe(404);

    expect(
      (
        await request(container.app)
          .patch(`/api/v1/properties/${propId}`)
          .set("Authorization", `Bearer ${tokenB}`)
          .send({ name: "Hijacked" })
      ).status
    ).toBe(404);

    expect(
      (
        await request(container.app)
          .post(`/api/v1/properties/${propId}/rooms`)
          .set("Authorization", `Bearer ${tokenB}`)
          .send({ number: "101" })
      ).status
    ).toBe(404);
  });

  it("enforces FREE plan property limit and prevents concurrent quota bypass", async () => {
    const { container, tokenA, subscriptions } = setup();

    // Concurrent creation of 2 properties under FREE plan (limit = 1)
    const [r1, r2] = await Promise.all([
      request(container.app)
        .post("/api/v1/properties")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ name: "Prop 1", addressLine1: "Addr 1" }),
      request(container.app)
        .post("/api/v1/properties")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ name: "Prop 2", addressLine1: "Addr 2" }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 403]);
    const blocked = r1.status === 403 ? r1 : r2;
    expect(blocked.body.code).toBe("PLAN_LIMIT_EXCEEDED");

    // Upgrade to PAID subscription snapshot (unlimited properties) -> 2nd succeeds
    subscriptions.push({
      id: uuidFromNum(900),
      ownerId: OWNER_A,
      state: "ACTIVE",
      endsAt: new Date(Date.now() + 86400_000),
      graceEndsAt: null,
      propertyLimitSnapshot: null,
      roomLimitSnapshot: null,
      createdAt: new Date(),
    });

    const prop2 = await request(container.app)
      .post("/api/v1/properties")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Prop 2", addressLine1: "Addr 2" });
    expect(prop2.status).toBe(201);
  });

  it("supports room CRUD, validation, atomic bulk creation, rollback, and room limits", async () => {
    const { container, tokenA, getRooms } = setup({
      freeLimits: { propertyLimit: 1, roomLimit: 5 },
    });

    const propRes = await request(container.app)
      .post("/api/v1/properties")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Test Villa", addressLine1: "10 Ring Road" });
    const propId = propRes.body.data.property.id as string;

    // Invalid maxResidents & asked_rent rejected by Zod
    const badRoom = await request(container.app)
      .post(`/api/v1/properties/${propId}/rooms`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ number: "101", maxResidents: 0, asked_rent: "-50" });
    expect(badRoom.status).toBe(400);

    // Create single room
    const r101 = await request(container.app)
      .post(`/api/v1/properties/${propId}/rooms`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        number: "101",
        floor: "1",
        maxResidents: 2,
        asked_rent: "8500.00",
        isAc: true,
        attachedBathroom: true,
      });
    expect(r101.status).toBe(201);
    const room101Id = r101.body.data.room.id as string;

    // Duplicate room number in same property rejected with 409
    const dupRoom = await request(container.app)
      .post(`/api/v1/properties/${propId}/rooms`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ number: "101" });
    expect(dupRoom.status).toBe(409);

    // Bulk rollback when one room in batch duplicates existing room "101"
    const rollbackRes = await request(container.app)
      .post(`/api/v1/properties/${propId}/rooms/bulk`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        rooms: [{ number: "102" }, { number: "101" }],
      });
    expect(rollbackRes.status).toBe(409);
    expect(getRooms().filter((r) => r.number === "102")).toHaveLength(0);

    // Bulk exceeding room quota (limit 5, 1 active + 5 new = 6) rolls back cleanly
    const quotaExceed = await request(container.app)
      .post(`/api/v1/properties/${propId}/rooms/bulk`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        prefix: "20",
        startNumber: 1,
        count: 5,
        asked_rent: "7000.00",
      });
    expect(quotaExceed.status).toBe(403);
    expect(quotaExceed.body.code).toBe("PLAN_LIMIT_EXCEEDED");
    expect(getRooms()).toHaveLength(1);

    // Valid bulk range of 4 rooms succeeds (total 5 == limit 5)
    const bulkOk = await request(container.app)
      .post(`/api/v1/properties/${propId}/rooms/bulk`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        prefix: "10",
        startNumber: 2,
        count: 4,
        floor: "1",
        isFurnished: true,
      });
    expect(bulkOk.status).toBe(201);
    expect(bulkOk.body.data.count).toBe(4);
    expect(getRooms()).toHaveLength(5);

    // Update room 101 (omitted amenities like isAc/attachedBathroom must stay true)
    const updated = await request(container.app)
      .patch(`/api/v1/rooms/${room101Id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ asked_rent: "9000.00", isFurnished: true });
    expect(updated.status).toBe(200);
    expect(updated.body.data.room.asked_rent).toBe("9000.00");
    expect(updated.body.data.room.isFurnished).toBe(true);
    expect(updated.body.data.room.isAc).toBe(true);
    expect(updated.body.data.room.attachedBathroom).toBe(true);
  });

  it("derives room occupancy status from Occupancy and blocks archiving occupied properties/rooms", async () => {
    const { container, tokenA, occupancies } = setup();

    const propRes = await request(container.app)
      .post("/api/v1/properties")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Harmony Homes", addressLine1: "55 Station Road" });
    const propId = propRes.body.data.property.id as string;

    const r1 = await request(container.app)
      .post(`/api/v1/properties/${propId}/rooms`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ number: "A1" });
    const roomId = r1.body.data.room.id as string;

    // Initially vacant
    const vacantGet = await request(container.app)
      .get(`/api/v1/rooms/${roomId}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(vacantGet.status).toBe(200);
    expect(vacantGet.body.data.room.isOccupied).toBe(false);
    expect(vacantGet.body.data.room.occupancyStatus).toBe("VACANT");

    // Add active occupancy covering today
    const occupancy: MockOccupancy = {
      id: uuidFromNum(700),
      tenancyId: uuidFromNum(701),
      ownerId: OWNER_A,
      roomId,
      startsOn: new Date("2026-01-01T00:00:00Z"),
      endsOn: null,
      tenancyStatus: "ACTIVE",
    };
    occupancies.push(occupancy);

    const occupiedGet = await request(container.app)
      .get(`/api/v1/rooms/${roomId}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(occupiedGet.body.data.room.isOccupied).toBe(true);
    expect(occupiedGet.body.data.room.occupancyStatus).toBe("OCCUPIED");
    expect(occupiedGet.body.data.room.activeOccupancy.tenancyId).toBe(
      occupancy.tenancyId
    );

    // Filter rooms by occupancyStatus=OCCUPIED vs VACANT
    const occList = await request(container.app)
      .get(`/api/v1/properties/${propId}/rooms?occupancyStatus=OCCUPIED`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(occList.body.data).toHaveLength(1);

    const vacList = await request(container.app)
      .get(`/api/v1/properties/${propId}/rooms?occupancyStatus=VACANT`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(vacList.body.data).toHaveLength(0);

    // Archiving occupied room or property is blocked with 409
    const archiveRoomErr = await request(container.app)
      .post(`/api/v1/rooms/${roomId}/archive`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(archiveRoomErr.status).toBe(409);

    const archivePropErr = await request(container.app)
      .post(`/api/v1/properties/${propId}/archive`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(archivePropErr.status).toBe(409);

    // After checkout closes occupancy, archival succeeds and blocks further updates
    occupancy.tenancyStatus = "CHECKED_OUT";
    occupancy.endsOn = new Date("2026-12-01T00:00:00Z");

    const archiveRoomOk = await request(container.app)
      .post(`/api/v1/rooms/${roomId}/archive`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(archiveRoomOk.status).toBe(200);
    expect(archiveRoomOk.body.data.room.recordState).toBe("ARCHIVED");

    const archivePropOk = await request(container.app)
      .post(`/api/v1/properties/${propId}/archive`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(archivePropOk.status).toBe(200);
    expect(archivePropOk.body.data.property.recordState).toBe("ARCHIVED");

    const updateArchived = await request(container.app)
      .patch(`/api/v1/properties/${propId}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Cannot Edit" });
    expect(updateArchived.status).toBe(409);
  });

  it("manages property electricity rate history and rejects duplicate effective dates", async () => {
    const { container, tokenA } = setup();

    const propRes = await request(container.app)
      .post("/api/v1/properties")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Electric PG", addressLine1: "1 Power Lane" });
    const propId = propRes.body.data.property.id as string;

    const rate1 = await request(container.app)
      .post(`/api/v1/properties/${propId}/electricity-rates`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        effectiveFrom: "2026-01-01",
        unitRate: "7.5000",
        fixedCharge: "100.00",
      });
    expect(rate1.status).toBe(201);
    expect(rate1.body.data.rate.unitRate).toBe("7.5000");

    // Duplicate effectiveFrom rejected
    const dupRate = await request(container.app)
      .post(`/api/v1/properties/${propId}/electricity-rates`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        effectiveFrom: "2026-01-01",
        unitRate: "8.0000",
      });
    expect(dupRate.status).toBe(409);

    // Add newer effective rate & future scheduled rate
    await request(container.app)
      .post(`/api/v1/properties/${propId}/electricity-rates`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        effectiveFrom: "2026-12-01",
        unitRate: "8.2500",
        fixedCharge: "150.00",
      });

    await request(container.app)
      .post(`/api/v1/properties/${propId}/electricity-rates`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        effectiveFrom: "2027-01-01",
        unitRate: "9.0000",
      });

    const listRes = await request(container.app)
      .get(`/api/v1/properties/${propId}/electricity-rates`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.rates).toHaveLength(3);
    expect(listRes.body.data.currentRate.unitRate).toBe("8.2500");
  });
});
