import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type {
  DepositStatus,
  DepositTransactionType,
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  PrismaClient,
  RecordState,
  Roles,
  TenancyStatus,
  UtilityBillingMode,
  UtilityType,
} from "../src/generated/prisma/client.js";

const OWNER_A = "00000000-0000-4000-8000-000000000011";
const OWNER_B = "00000000-0000-4000-8000-000000000012";
const PROP_A1 = "00000000-0000-4000-8000-000000000051";
const ROOM_101 = "00000000-0000-4000-8000-000000000101";
const TENANCY_APRIL = "00000000-0000-4000-8000-000000000301";
const TENANCY_MAY = "00000000-0000-4000-8000-000000000302";
const TENANCY_CANCELLED = "00000000-0000-4000-8000-000000000303";

const uuidFromNum = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const dec = (val: string, decimals = 2) => ({
  toFixed: (d = decimals) => Number(val).toFixed(d),
});

interface Store {
  rooms: Array<{
    id: string;
    owner_id: string;
    property_id: string;
    number: string;
    recordState: RecordState;
  }>;
  electricityRates: Array<{
    id: string;
    propertyId: string;
    ownerId: string;
    effectiveFrom: Date;
    unitRate: ReturnType<typeof dec>;
    fixedCharge: ReturnType<typeof dec>;
    createdAt: Date;
  }>;
  tenancies: Array<{
    id: string;
    tenantId: string;
    ownerId: string;
    startsOn: Date;
    endsOn: Date | null;
    dueDay?: number | null;
    status: TenancyStatus;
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
    createdAt: Date;
  }>;
  utilityConfigs: Array<{
    id: string;
    roomId: string;
    utilityType: UtilityType;
    billingMode: UtilityBillingMode;
    unitRate: ReturnType<typeof dec> | null;
    fixedAmount: ReturnType<typeof dec> | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  meterReadings: Array<{
    id: string;
    ownerId: string;
    roomId: string;
    utilityType: UtilityType;
    previousReadingId: string | null;
    readAt: Date;
    reading: ReturnType<typeof dec>;
    recordedById: string;
    createdAt: Date;
  }>;
  utilityCharges: Array<{
    id: string;
    tenancyId: string;
    ownerId: string;
    roomId: string;
    utilityConfigId: string;
    utilityType: UtilityType;
    billingYear: number;
    billingMonth: number;
    billingMode: UtilityBillingMode;
    previousReading: ReturnType<typeof dec> | null;
    currentReading: ReturnType<typeof dec> | null;
    unitsConsumed: ReturnType<typeof dec> | null;
    unitRate: ReturnType<typeof dec> | null;
    amount: ReturnType<typeof dec>;
    createdAt: Date;
  }>;
  invoices: Array<{
    id: string;
    tenancyId: string;
    billingMonth: number;
    billingYear: number;
    issueDate: Date;
    dueDate: Date;
    status: InvoiceStatus;
    totalAmount: ReturnType<typeof dec>;
    createdAt: Date;
    updatedAt: Date;
  }>;
  invoiceItems: Array<{
    id: string;
    invoiceId: string;
    type: InvoiceItemType;
    description: string | null;
    amount: ReturnType<typeof dec>;
    createdAt: Date;
  }>;
  payments: Array<{
    id: string;
    tenancyId: string;
    amount: ReturnType<typeof dec>;
    method: PaymentMethod;
    paidOn: Date;
    reference: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  paymentAllocations: Array<{
    paymentId: string;
    invoiceItemId: string;
    amount: ReturnType<typeof dec>;
    createdAt: Date;
  }>;
  deposits: Array<{
    id: string;
    tenancyId: string;
    status: DepositStatus;
    createdAt: Date;
    updatedAt: Date;
  }>;
  depositTransactions: Array<{
    id: string;
    depositId: string;
    type: DepositTransactionType;
    amount: ReturnType<typeof dec>;
    reason: string | null;
    createdAt: Date;
  }>;
  depositSettlements: Array<{
    id: string;
    depositId: string;
    settledOn: Date;
    totalReceived: ReturnType<typeof dec>;
    totalDeducted: ReturnType<typeof dec>;
    totalAdjusted: ReturnType<typeof dec>;
    totalRefunded: ReturnType<typeof dec>;
    remarks: string | null;
    createdAt: Date;
  }>;
  audits: Array<{
    action: string;
    entityType: string;
    entityId?: string | null;
  }>;
}

const loginUserOf = (tenancyId: string) => ({
  name: `Tenant ${tenancyId.slice(-3)}`,
  mobile_no: `+919876543${tenancyId.slice(-3)}`,
});

const createModule5TestEnv = (
  ownerAPermissions: string[] = [
    "utility.read",
    "utility.configure",
    "utility.record",
    "invoice.read",
    "invoice.create",
    "invoice.issue",
    "invoice.void",
    "payment.read",
    "payment.record",
    "deposit.read",
    "deposit.receive",
    "deposit.settle",
  ]
) => {
  let seq = 1000;
  const nextId = () => uuidFromNum(++seq);

  const store: Store = {
    rooms: [
      {
        id: ROOM_101,
        owner_id: OWNER_A,
        property_id: PROP_A1,
        number: "101",
        recordState: "ACTIVE",
      },
    ],
    electricityRates: [
      {
        id: nextId(),
        propertyId: PROP_A1,
        ownerId: OWNER_A,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        unitRate: dec("8.5000", 4),
        fixedCharge: dec("100.00", 2),
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
    tenancies: [
      {
        id: TENANCY_APRIL,
        tenantId: uuidFromNum(501),
        ownerId: OWNER_A,
        startsOn: new Date("2026-04-11T00:00:00.000Z"),
        endsOn: null,
        status: "ACTIVE",
      },
      {
        id: TENANCY_MAY,
        tenantId: uuidFromNum(502),
        ownerId: OWNER_A,
        startsOn: new Date("2026-05-01T00:00:00.000Z"),
        endsOn: new Date("2026-05-26T00:00:00.000Z"),
        status: "CLOSED",
      },
      {
        id: TENANCY_CANCELLED,
        tenantId: uuidFromNum(503),
        ownerId: OWNER_A,
        startsOn: new Date("2026-04-01T00:00:00.000Z"),
        endsOn: new Date("2026-04-01T00:00:00.000Z"),
        status: "CANCELLED",
      },
    ],
    occupancies: [
      {
        id: nextId(),
        tenancyId: TENANCY_APRIL,
        ownerId: OWNER_A,
        roomId: ROOM_101,
        startsOn: new Date("2026-04-11T00:00:00.000Z"),
        endsOn: null,
      },
      {
        id: nextId(),
        tenancyId: TENANCY_MAY,
        ownerId: OWNER_A,
        roomId: ROOM_101,
        startsOn: new Date("2026-05-01T00:00:00.000Z"),
        endsOn: new Date("2026-05-26T00:00:00.000Z"),
      },
    ],
    rentTerms: [
      {
        id: nextId(),
        tenancyId: TENANCY_APRIL,
        monthlyRent: dec("15000.00"),
        effectiveFrom: new Date("2026-04-11T00:00:00.000Z"),
        effectiveTo: null,
        createdAt: new Date("2026-04-11T00:00:00.000Z"),
      },
      {
        id: nextId(),
        tenancyId: TENANCY_MAY,
        monthlyRent: dec("15500.00"),
        effectiveFrom: new Date("2026-05-01T00:00:00.000Z"),
        effectiveTo: new Date("2026-05-16T00:00:00.000Z"),
        createdAt: new Date("2026-05-01T00:00:00.000Z"),
      },
      {
        id: nextId(),
        tenancyId: TENANCY_MAY,
        monthlyRent: dec("18600.00"),
        effectiveFrom: new Date("2026-05-16T00:00:00.000Z"),
        effectiveTo: new Date("2026-05-26T00:00:00.000Z"),
        createdAt: new Date("2026-05-16T00:00:00.000Z"),
      },
    ],
    utilityConfigs: [],
    meterReadings: [],
    utilityCharges: [],
    invoices: [],
    invoiceItems: [],
    payments: [],
    paymentAllocations: [],
    deposits: [],
    depositTransactions: [],
    depositSettlements: [],
    audits: [],
  };

  const formatInvoice = (inv: Store["invoices"][number]) => ({
    ...inv,
    items: store.invoiceItems
      .filter((i) => i.invoiceId === inv.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((item) => ({
        ...item,
        paymentAllocations: store.paymentAllocations
          .filter((a) => a.invoiceItemId === item.id)
          .map((a) => ({ amount: a.amount })),
      })),
  });

  const formatDeposit = (dep: Store["deposits"][number]) => ({
    ...dep,
    transactions: store.depositTransactions
      .filter((t) => t.depositId === dep.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    settlement:
      store.depositSettlements.find((s) => s.depositId === dep.id) ?? null,
  });

  const formatPayment = (p: Store["payments"][number]) => ({
    ...p,
    allocations: store.paymentAllocations
      .filter((a) => a.paymentId === p.id)
      .map((a) => {
        const item = store.invoiceItems.find((i) => i.id === a.invoiceItemId)!;
        return {
          ...a,
          invoiceItem: { invoiceId: item.invoiceId },
        };
      }),
  });

  const buildTx = (): Record<string, unknown> => ({
    $executeRaw: vi.fn().mockResolvedValue(1),
    room: {
      findFirst: vi.fn(({ where }: { where: Record<string, unknown> }) => {
        return (
          store.rooms.find(
            (r) =>
              (!where.id || r.id === where.id) &&
              (!where.owner_id || r.owner_id === where.owner_id)
          ) ?? null
        );
      }),
    },
    propertyElectricityRate: {
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: {
            propertyId: string;
            ownerId: string;
            effectiveFrom: { lte: Date };
          };
        }) => {
          return (
            store.electricityRates
              .filter(
                (r) =>
                  r.propertyId === where.propertyId &&
                  r.ownerId === where.ownerId &&
                  r.effectiveFrom <= where.effectiveFrom.lte
              )
              .sort(
                (a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime()
              )[0] ?? null
          );
        }
      ),
    },
    tenancy: {
      findMany: vi.fn(
        ({
          where,
          select,
        }: {
          where: {
            ownerId: string;
            status: string;
            dueDay?: number;
            startsOn: { lt: Date };
            id?: { in: string[] };
          };
          select: {
            invoices: { where: { billingYear: number; billingMonth: number } };
          };
        }) => {
          const month = select.invoices.where;
          const sameMonth = (r: {
            tenancyId: string;
            billingYear: number;
            billingMonth: number;
          }) =>
            r.billingYear === month.billingYear &&
            r.billingMonth === month.billingMonth;
          return store.tenancies
            .filter(
              (t) =>
                t.ownerId === where.ownerId &&
                t.status === where.status &&
                t.startsOn < where.startsOn.lt &&
                (!where.id || where.id.in.includes(t.id)) &&
                (where.dueDay === undefined || t.dueDay === where.dueDay)
            )
            .map((t) => ({
              id: t.id,
              dueDay: t.dueDay ?? null,
              tenant: { loginUser: loginUserOf(t.id) },
              rentTerms: store.rentTerms
                .filter((r) => r.tenancyId === t.id)
                .slice(-1),
              invoices: store.invoices.filter(
                (i) => i.tenancyId === t.id && sameMonth(i)
              ),
              utilityCharges: store.utilityCharges.filter(
                (c) => c.tenancyId === t.id && sameMonth(c)
              ),
              occupancies: store.occupancies
                .filter((o) => o.tenancyId === t.id)
                .map((o) => ({
                  roomId: o.roomId,
                  room: {
                    number: "101",
                    utilityConfigs: store.utilityConfigs.filter(
                      (c) =>
                        c.roomId === o.roomId && c.billingMode !== "DISABLED"
                    ),
                  },
                })),
            }));
        }
      ),
      findFirst: vi.fn(
        ({
          where,
          include,
        }: {
          where: { id: string; ownerId: string };
          include?: Record<string, unknown>;
        }) => {
          const t = store.tenancies.find(
            (row) => row.id === where.id && row.ownerId === where.ownerId
          );
          if (!t) return null;
          if (!include) return t;
          return {
            ...t,
            ...(include.occupancies
              ? {
                  occupancies: store.occupancies.filter((o) => {
                    const roomFilter = (
                      include.occupancies as { where?: { roomId?: string } }
                    ).where?.roomId;
                    return (
                      o.tenancyId === t.id &&
                      (!roomFilter || o.roomId === roomFilter)
                    );
                  }),
                }
              : {}),
            ...(include.rentTerms
              ? {
                  rentTerms: store.rentTerms
                    .filter((rt) => rt.tenancyId === t.id)
                    .sort(
                      (a, b) =>
                        a.effectiveFrom.getTime() - b.effectiveFrom.getTime()
                    ),
                }
              : {}),
          };
        }
      ),
    },
    roomUtilityConfig: {
      findMany: vi.fn(({ where }: { where: { roomId: string } }) =>
        store.utilityConfigs.filter((c) => c.roomId === where.roomId)
      ),
      findUnique: vi.fn(
        ({
          where,
        }: {
          where: {
            roomId_utilityType: { roomId: string; utilityType: UtilityType };
          };
        }) =>
          store.utilityConfigs.find(
            (c) =>
              c.roomId === where.roomId_utilityType.roomId &&
              c.utilityType === where.roomId_utilityType.utilityType
          ) ?? null
      ),
      upsert: vi.fn(
        ({
          where,
          create,
          update,
        }: {
          where: {
            roomId_utilityType: { roomId: string; utilityType: UtilityType };
          };
          create: {
            roomId: string;
            utilityType: UtilityType;
            billingMode: UtilityBillingMode;
            unitRate: string | null;
            fixedAmount: string | null;
          };
          update: {
            billingMode: UtilityBillingMode;
            unitRate: string | null;
            fixedAmount: string | null;
          };
        }) => {
          const existing = store.utilityConfigs.find(
            (c) =>
              c.roomId === where.roomId_utilityType.roomId &&
              c.utilityType === where.roomId_utilityType.utilityType
          );
          const now = new Date();
          if (existing) {
            existing.billingMode = update.billingMode;
            existing.unitRate = update.unitRate
              ? dec(update.unitRate, 4)
              : null;
            existing.fixedAmount = update.fixedAmount
              ? dec(update.fixedAmount, 2)
              : null;
            existing.updatedAt = now;
            return existing;
          }
          const created = {
            id: nextId(),
            roomId: create.roomId,
            utilityType: create.utilityType,
            billingMode: create.billingMode,
            unitRate: create.unitRate ? dec(create.unitRate, 4) : null,
            fixedAmount: create.fixedAmount ? dec(create.fixedAmount, 2) : null,
            createdAt: now,
            updatedAt: now,
          };
          store.utilityConfigs.push(created);
          return created;
        }
      ),
    },
    meterReading: {
      findMany: vi.fn(
        ({
          where,
          skip = 0,
          take = 20,
        }: {
          where: { roomId: string; ownerId: string; utilityType?: UtilityType };
          skip?: number;
          take?: number;
        }) =>
          store.meterReadings
            .filter(
              (r) =>
                r.roomId === where.roomId &&
                r.ownerId === where.ownerId &&
                (!where.utilityType || r.utilityType === where.utilityType)
            )
            .sort((a, b) => b.readAt.getTime() - a.readAt.getTime())
            .slice(skip, skip + take)
      ),
      count: vi.fn(
        ({
          where,
        }: {
          where: { roomId: string; ownerId: string; utilityType?: UtilityType };
        }) =>
          store.meterReadings.filter(
            (r) =>
              r.roomId === where.roomId &&
              r.ownerId === where.ownerId &&
              (!where.utilityType || r.utilityType === where.utilityType)
          ).length
      ),
      findUnique: vi.fn(
        ({
          where,
        }: {
          where: {
            roomId_utilityType_readAt: {
              roomId: string;
              utilityType: UtilityType;
              readAt: Date;
            };
          };
        }) =>
          store.meterReadings.find(
            (r) =>
              r.roomId === where.roomId_utilityType_readAt.roomId &&
              r.utilityType === where.roomId_utilityType_readAt.utilityType &&
              r.readAt.getTime() ===
                where.roomId_utilityType_readAt.readAt.getTime()
          ) ?? null
      ),
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: {
            id?: string;
            roomId: string;
            ownerId: string;
            utilityType: UtilityType;
          };
        }) =>
          store.meterReadings
            .filter(
              (r) =>
                (!where.id || r.id === where.id) &&
                r.roomId === where.roomId &&
                r.ownerId === where.ownerId &&
                r.utilityType === where.utilityType
            )
            .sort((a, b) => b.readAt.getTime() - a.readAt.getTime())[0] ?? null
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            ownerId: string;
            roomId: string;
            utilityType: UtilityType;
            previousReadingId: string | null;
            readAt: Date;
            reading: string;
            recordedById: string;
          };
        }) => {
          const created = {
            id: nextId(),
            ownerId: data.ownerId,
            roomId: data.roomId,
            utilityType: data.utilityType,
            previousReadingId: data.previousReadingId,
            readAt: data.readAt,
            reading: dec(data.reading, 3),
            recordedById: data.recordedById,
            createdAt: new Date(),
          };
          store.meterReadings.push(created);
          return created;
        }
      ),
    },
    utilityCharge: {
      findMany: vi.fn(
        ({
          where,
          skip,
          take,
        }: {
          where: {
            ownerId: string;
            tenancyId?: string;
            roomId?: string;
            utilityType?: UtilityType;
            billingYear?: number;
            billingMonth?: number;
          };
          skip?: number;
          take?: number;
        }) => {
          const filtered = store.utilityCharges.filter(
            (c) =>
              c.ownerId === where.ownerId &&
              (!where.tenancyId || c.tenancyId === where.tenancyId) &&
              (!where.roomId || c.roomId === where.roomId) &&
              (!where.utilityType || c.utilityType === where.utilityType) &&
              (where.billingYear === undefined ||
                c.billingYear === where.billingYear) &&
              (where.billingMonth === undefined ||
                c.billingMonth === where.billingMonth)
          );
          if (skip !== undefined && take !== undefined) {
            return filtered.slice(skip, skip + take);
          }
          return filtered;
        }
      ),
      count: vi.fn(
        ({
          where,
        }: {
          where: {
            ownerId: string;
            tenancyId?: string;
            roomId?: string;
            utilityType?: UtilityType;
            billingYear?: number;
            billingMonth?: number;
          };
        }) =>
          store.utilityCharges.filter(
            (c) =>
              c.ownerId === where.ownerId &&
              (!where.tenancyId || c.tenancyId === where.tenancyId) &&
              (!where.roomId || c.roomId === where.roomId) &&
              (!where.utilityType || c.utilityType === where.utilityType) &&
              (where.billingYear === undefined ||
                c.billingYear === where.billingYear) &&
              (where.billingMonth === undefined ||
                c.billingMonth === where.billingMonth)
          ).length
      ),
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancyId: string;
            roomId: string;
            utilityType: UtilityType;
            billingYear: number;
            billingMonth: number;
          };
        }) =>
          store.utilityCharges.find(
            (c) =>
              c.tenancyId === where.tenancyId &&
              c.roomId === where.roomId &&
              c.utilityType === where.utilityType &&
              c.billingYear === where.billingYear &&
              c.billingMonth === where.billingMonth
          ) ?? null
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            tenancyId: string;
            ownerId: string;
            roomId: string;
            utilityConfigId: string;
            utilityType: UtilityType;
            billingYear: number;
            billingMonth: number;
            billingMode: UtilityBillingMode;
            previousReading: string | null;
            currentReading: string | null;
            unitsConsumed: string | null;
            unitRate: string | null;
            amount: string;
          };
        }) => {
          const created = {
            id: nextId(),
            tenancyId: data.tenancyId,
            ownerId: data.ownerId,
            roomId: data.roomId,
            utilityConfigId: data.utilityConfigId,
            utilityType: data.utilityType,
            billingYear: data.billingYear,
            billingMonth: data.billingMonth,
            billingMode: data.billingMode,
            previousReading: data.previousReading
              ? dec(data.previousReading, 3)
              : null,
            currentReading: data.currentReading
              ? dec(data.currentReading, 3)
              : null,
            unitsConsumed: data.unitsConsumed
              ? dec(data.unitsConsumed, 3)
              : null,
            unitRate: data.unitRate ? dec(data.unitRate, 4) : null,
            amount: dec(data.amount, 2),
            createdAt: new Date(),
          };
          store.utilityCharges.push(created);
          return created;
        }
      ),
    },
    invoice: {
      findMany: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancy: { ownerId: string };
            tenancyId?: string;
            billingYear?: number;
            billingMonth?: number;
            status?: InvoiceStatus | { in: InvoiceStatus[] };
          };
        }) => {
          return store.invoices
            .filter((inv) => {
              const t = store.tenancies.find((x) => x.id === inv.tenancyId);
              if (!t || t.ownerId !== where.tenancy.ownerId) return false;
              if (where.tenancyId && inv.tenancyId !== where.tenancyId)
                return false;
              if (
                where.billingYear !== undefined &&
                inv.billingYear !== where.billingYear
              )
                return false;
              if (
                where.billingMonth !== undefined &&
                inv.billingMonth !== where.billingMonth
              )
                return false;
              if (typeof where.status === "object") {
                return where.status.in.includes(inv.status);
              }
              if (where.status && inv.status !== where.status) return false;
              return true;
            })
            .map((inv) => ({
              ...formatInvoice(inv),
              tenancy: {
                tenant: { loginUser: loginUserOf(inv.tenancyId) },
                occupancies: [{ room: { number: "101" } }],
              },
            }));
        }
      ),
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: { id: string; tenancy: { ownerId: string } };
        }) => {
          const inv = store.invoices.find((i) => i.id === where.id);
          if (!inv) return null;
          const t = store.tenancies.find((x) => x.id === inv.tenancyId);
          if (!t || t.ownerId !== where.tenancy.ownerId) return null;
          return formatInvoice(inv);
        }
      ),
      findUnique: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancyId_billingYear_billingMonth: {
              tenancyId: string;
              billingYear: number;
              billingMonth: number;
            };
          };
        }) =>
          store.invoices.find(
            (i) =>
              i.tenancyId ===
                where.tenancyId_billingYear_billingMonth.tenancyId &&
              i.billingYear ===
                where.tenancyId_billingYear_billingMonth.billingYear &&
              i.billingMonth ===
                where.tenancyId_billingYear_billingMonth.billingMonth
          ) ?? null
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            tenancyId: string;
            billingYear: number;
            billingMonth: number;
            issueDate: Date;
            dueDate: Date;
            status: InvoiceStatus;
            totalAmount: string;
            items: {
              create: Array<{
                type: InvoiceItemType;
                description: string | null;
                amount: string;
              }>;
            };
          };
        }) => {
          const now = new Date();
          const invId = nextId();
          const inv = {
            id: invId,
            tenancyId: data.tenancyId,
            billingYear: data.billingYear,
            billingMonth: data.billingMonth,
            issueDate: data.issueDate,
            dueDate: data.dueDate,
            status: data.status,
            totalAmount: dec(data.totalAmount, 2),
            createdAt: now,
            updatedAt: now,
          };
          store.invoices.push(inv);
          data.items.create.forEach((item, idx) => {
            store.invoiceItems.push({
              id: nextId(),
              invoiceId: invId,
              type: item.type,
              description: item.description,
              amount: dec(item.amount, 2),
              createdAt: new Date(now.getTime() + idx),
            });
          });
          return formatInvoice(inv);
        }
      ),
      update: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: {
            dueDate?: Date;
            totalAmount?: string;
            status?: InvoiceStatus;
          };
        }) => {
          const inv = store.invoices.find((i) => i.id === where.id)!;
          if (data.dueDate !== undefined) inv.dueDate = data.dueDate;
          if (data.totalAmount !== undefined)
            inv.totalAmount = dec(data.totalAmount, 2);
          if (data.status !== undefined) inv.status = data.status;
          inv.updatedAt = new Date();
          return formatInvoice(inv);
        }
      ),
    },
    invoiceItem: {
      deleteMany: vi.fn(({ where }: { where: { invoiceId: string } }) => {
        store.invoiceItems = store.invoiceItems.filter(
          (i) => i.invoiceId !== where.invoiceId
        );
        return { count: 1 };
      }),
      createMany: vi.fn(
        ({
          data,
        }: {
          data: Array<{
            invoiceId: string;
            type: InvoiceItemType;
            description: string | null;
            amount: string;
          }>;
        }) => {
          const now = Date.now();
          data.forEach((row, idx) => {
            store.invoiceItems.push({
              id: nextId(),
              invoiceId: row.invoiceId,
              type: row.type,
              description: row.description,
              amount: dec(row.amount, 2),
              createdAt: new Date(now + idx),
            });
          });
          return { count: data.length };
        }
      ),
      findMany: vi.fn(({ where }: { where: { id: { in: string[] } } }) => {
        return store.invoiceItems
          .filter((item) => where.id.in.includes(item.id))
          .map((item) => {
            const invoice = store.invoices.find(
              (inv) => inv.id === item.invoiceId
            )!;
            return {
              ...item,
              invoice: {
                id: invoice.id,
                tenancyId: invoice.tenancyId,
                status: invoice.status,
              },
              paymentAllocations: store.paymentAllocations
                .filter((a) => a.invoiceItemId === item.id)
                .map((a) => ({ amount: a.amount })),
            };
          });
      }),
    },
    payment: {
      findMany: vi.fn(
        ({
          where,
          skip = 0,
          take = 20,
        }: {
          where: {
            tenancy: { ownerId: string };
            tenancyId?: string;
            method?: PaymentMethod;
          };
          skip?: number;
          take?: number;
        }) =>
          store.payments
            .filter((p) => {
              const t = store.tenancies.find((x) => x.id === p.tenancyId);
              if (!t || t.ownerId !== where.tenancy.ownerId) return false;
              if (where.tenancyId && p.tenancyId !== where.tenancyId)
                return false;
              if (where.method && p.method !== where.method) return false;
              return true;
            })
            .slice(skip, skip + take)
            .map(formatPayment)
      ),
      count: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancy: { ownerId: string };
            tenancyId?: string;
            method?: PaymentMethod;
          };
        }) =>
          store.payments.filter((p) => {
            const t = store.tenancies.find((x) => x.id === p.tenancyId);
            if (!t || t.ownerId !== where.tenancy.ownerId) return false;
            if (where.tenancyId && p.tenancyId !== where.tenancyId)
              return false;
            if (where.method && p.method !== where.method) return false;
            return true;
          }).length
      ),
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: { id: string; tenancy: { ownerId: string } };
        }) => {
          const p = store.payments.find((row) => row.id === where.id);
          if (!p) return null;
          const t = store.tenancies.find((x) => x.id === p.tenancyId);
          if (!t || t.ownerId !== where.tenancy.ownerId) return null;
          return formatPayment(p);
        }
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            tenancyId: string;
            amount: string;
            method: PaymentMethod;
            paidOn: Date;
            reference: string | null;
            allocations: {
              create: Array<{ invoiceItemId: string; amount: string }>;
            };
          };
        }) => {
          const now = new Date();
          const paymentId = nextId();
          const payment = {
            id: paymentId,
            tenancyId: data.tenancyId,
            amount: dec(data.amount, 2),
            method: data.method,
            paidOn: data.paidOn,
            reference: data.reference,
            createdAt: now,
            updatedAt: now,
          };
          store.payments.push(payment);
          data.allocations.create.forEach((a) => {
            store.paymentAllocations.push({
              paymentId,
              invoiceItemId: a.invoiceItemId,
              amount: dec(a.amount, 2),
              createdAt: now,
            });
          });
          return formatPayment(payment);
        }
      ),
    },
    securityDeposit: {
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: { tenancyId: string; tenancy: { ownerId: string } };
        }) => {
          const dep = store.deposits.find(
            (d) => d.tenancyId === where.tenancyId
          );
          if (!dep) return null;
          const t = store.tenancies.find((x) => x.id === dep.tenancyId);
          if (!t || t.ownerId !== where.tenancy.ownerId) return null;
          return formatDeposit(dep);
        }
      ),
      findUnique: vi.fn(({ where }: { where: { tenancyId: string } }) => {
        const dep = store.deposits.find((d) => d.tenancyId === where.tenancyId);
        return dep ? formatDeposit(dep) : null;
      }),
      create: vi.fn(
        ({ data }: { data: { tenancyId: string; status: DepositStatus } }) => {
          const now = new Date();
          const dep = {
            id: nextId(),
            tenancyId: data.tenancyId,
            status: data.status,
            createdAt: now,
            updatedAt: now,
          };
          store.deposits.push(dep);
          return formatDeposit(dep);
        }
      ),
      update: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: { status: DepositStatus };
        }) => {
          const dep = store.deposits.find((d) => d.id === where.id)!;
          dep.status = data.status;
          dep.updatedAt = new Date();
          return formatDeposit(dep);
        }
      ),
    },
    depositTransaction: {
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            depositId: string;
            type: DepositTransactionType;
            amount: string;
            reason: string | null;
          };
        }) => {
          const txn = {
            id: nextId(),
            depositId: data.depositId,
            type: data.type,
            amount: dec(data.amount, 2),
            reason: data.reason,
            createdAt: new Date(Date.now() + store.depositTransactions.length),
          };
          store.depositTransactions.push(txn);
          return txn;
        }
      ),
    },
    depositSettlement: {
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            depositId: string;
            settledOn: Date;
            totalReceived: string;
            totalDeducted: string;
            totalAdjusted: string;
            totalRefunded: string;
            remarks: string | null;
          };
        }) => {
          const settlement = {
            id: nextId(),
            depositId: data.depositId,
            settledOn: data.settledOn,
            totalReceived: dec(data.totalReceived, 2),
            totalDeducted: dec(data.totalDeducted, 2),
            totalAdjusted: dec(data.totalAdjusted, 2),
            totalRefunded: dec(data.totalRefunded, 2),
            remarks: data.remarks,
            createdAt: new Date(),
          };
          store.depositSettlements.push(settlement);
          return settlement;
        }
      ),
    },
    user: { findUnique: async () => ({ suspendedAt: null }) },
    userRoleAssignment: {
      findMany: vi.fn(({ where }: { where: { userId: string } }) => {
        const perms = where.userId === OWNER_A ? ownerAPermissions : [];
        return [
          {
            role: {
              permissions: perms.map((code) => ({
                permission: { code },
              })),
            },
          },
        ];
      }),
    },
    auditLog: {
      create: vi.fn(
        ({
          data,
        }: {
          data: { action: string; entityType: string; entityId?: string };
        }) => {
          store.audits.push(data);
          return Promise.resolve({ id: nextId(), ...data });
        }
      ),
    },
  });

  const prismaMock = {
    ...buildTx(),
    $transaction: vi.fn(
      async (callback: (tx: Record<string, unknown>) => Promise<unknown>) =>
        callback(buildTx())
    ),
  } as unknown as PrismaClient;

  const container = createContainer({
    envSource: {
      NODE_ENV: "test",
      JWT_SECRET: "module5-test-secret-with-plenty-of-characters-00",
    },
    logger: createLogger({ level: "silent", pretty: false }),
    prisma: prismaMock,
    disableAuthRateLimiter: true,
  });

  const sign = (userId: string, role: Roles) =>
    container.tokenService.sign({ id: userId, role });

  return {
    store,
    app: container.app,
    ownerAToken: sign(OWNER_A, "OWNER"),
    ownerBToken: sign(OWNER_B, "OWNER"),
  };
};

describe("one-click invoice generation", () => {
  const today = () => {
    const ist = new Date(Date.now() + 330 * 60 * 1000);
    return new Date(
      Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate())
    );
  };
  const setupTwoTenants = () => {
    const env = createModule5TestEnv();
    const first = env.store.tenancies.find((t) => t.id === TENANCY_APRIL)!;
    first.dueDay = 5;
    const secondId = "00000000-0000-4000-8000-000000000399";
    env.store.tenancies.push({ ...first, id: secondId, dueDay: 10 });
    env.store.rentTerms.push({
      ...env.store.rentTerms.find((r) => r.tenancyId === TENANCY_APRIL)!,
      id: "00000000-0000-4000-8000-000000000398",
      tenancyId: secondId,
    });
    // Far-future month, so the due day is always after the issue date.
    const month = { billingYear: 2100, billingMonth: 3 };
    const generate = (body: object, token = env.ownerAToken) =>
      request(env.app)
        .post("/api/v1/invoices/generate")
        .set("Authorization", `Bearer ${token}`)
        .send(body);
    return { ...env, secondId, month, generate };
  };

  it("drafts every active tenant with their own due day, and is safe to repeat", async () => {
    const { month, generate, secondId, ownerBToken, store } = setupTwoTenants();

    const res = await generate(month);
    expect(res.status).toBe(200);
    expect(
      res.body.data.created.map(
        (c: { tenancyId: string; invoice: Record<string, string> }) => [
          c.tenancyId,
          c.invoice.dueDate?.slice(0, 10),
          c.invoice.status,
          c.invoice.totalAmount,
        ]
      )
    ).toEqual([
      [TENANCY_APRIL, "2100-03-05", "DRAFT", "15000.00"],
      [secondId, "2100-03-10", "DRAFT", "15000.00"],
    ]);

    const again = await generate(month);
    expect(again.body.data.created).toHaveLength(0);
    expect(again.body.data.alreadyInvoicedCount).toBe(2);
    expect(store.invoices).toHaveLength(2);

    const other = await generate(month, ownerBToken);
    expect(other.body.data?.created ?? []).toHaveLength(0);
    expect(store.invoices).toHaveLength(2);
  });

  it("can bill only one due day and reports a tenant that cannot be billed", async () => {
    const { month, generate, secondId, store } = setupTwoTenants();
    const only = await generate({ ...month, dueDay: 10 });
    expect(
      only.body.data.created.map((c: { tenancyId: string }) => c.tenancyId)
    ).toEqual([secondId]);

    store.rentTerms = store.rentTerms.filter(
      (r) => r.tenancyId !== TENANCY_APRIL
    );
    const rest = await generate(month);
    expect(rest.status).toBe(200);
    expect(rest.body.data.failed).toMatchObject([{ tenancyId: TENANCY_APRIL }]);

    expect((await generate({ billingYear: 2100 })).status).toBe(400);
  });

  it("holds back tenants whose electricity is not entered yet", async () => {
    const { month, generate, store } = setupTwoTenants();
    store.utilityConfigs.push({
      id: "00000000-0000-4000-8000-000000000397",
      roomId: ROOM_101,
      utilityType: "ELECTRICITY",
      billingMode: "METERED",
      unitRate: null,
      fixedAmount: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const held = await generate({ ...month, dueDay: 5 });
    expect(held.body.data.created).toHaveLength(0);
    expect(held.body.data.pendingUtilities).toMatchObject([
      { tenancyId: TENANCY_APRIL, missingUtilities: ["ELECTRICITY"] },
    ]);

    const forced = await generate({
      ...month,
      dueDay: 5,
      includePendingUtilities: true,
    });
    expect(forced.body.data.created).toHaveLength(1);
  });

  it("lists rent due today apart from overdue and early payers, with search", async () => {
    const { app, ownerAToken, ownerBToken, store, secondId, generate } =
      setupTwoTenants();
    const [first, second] = [TENANCY_APRIL, secondId].map((tid) =>
      store.tenancies.find((t) => t.id === tid)
    );
    const list = (query = "", token = ownerAToken) =>
      request(app)
        .get(`/api/v1/invoices/collection${query}`)
        .set("Authorization", `Bearer ${token}`);
    type Row = Record<string, unknown>;
    const ids = (res: { body: { data: Row[] } }) =>
      res.body.data.map((r) => r.tenancyId);

    // No due day: not dated yet, so it is upcoming.
    first!.dueDay = null;
    second!.dueDay = null;
    const undated = await list();
    expect(undated.status).toBe(200);
    expect(undated.body.counts).toEqual({
      OVERDUE_BOTH: 0,
      TODAY: 0,
      OVERDUE_PARTIAL: 0,
      UPCOMING: 2,
    });
    expect(undated.body.data[0]).toMatchObject({
      invoiceId: null,
      dueDate: null,
      monthlyRent: "15000.00",
    });

    // Bill only the first tenant, then make that invoice due today.
    const made = await generate({ tenancyIds: [TENANCY_APRIL] });
    expect(made.body.data.created).toHaveLength(1);
    const invoice = store.invoices[0]!;
    invoice.dueDate = today();
    const due = await list("?section=TODAY");
    expect(due.body.data).toMatchObject([
      { tenancyId: TENANCY_APRIL, invoiceId: invoice.id, section: "TODAY" },
    ]);
    expect(due.body.data[0].outstandingAmount).toBe(
      made.body.data.created[0].invoice.totalAmount
    );
    // The second tenant this month, and the first one early for next month.
    const others = await list("?section=UPCOMING");
    expect(ids(others).sort()).toEqual([TENANCY_APRIL, secondId].sort());
    expect(others.body.meta.total).toBe(2);

    invoice.dueDate = new Date(today().getTime() - 86_400_000);
    expect(ids(await list("?section=OVERDUE_BOTH"))).toEqual([]);
    expect((await list("?section=OVERDUE_PARTIAL")).body.data).toMatchObject([
      { tenancyId: TENANCY_APRIL, unpaidParts: ["RENT"] },
    ]);

    // Rent and electricity both unpaid, then only one of them left.
    store.invoiceItems.push({
      ...store.invoiceItems.find((i) => i.invoiceId === invoice.id)!,
      id: "00000000-0000-4000-8000-000000000396",
      type: "ELECTRICITY",
      amount: dec("960.00"),
    });
    const both = await list("?section=OVERDUE_BOTH");
    expect(both.body.data).toMatchObject([
      {
        tenancyId: TENANCY_APRIL,
        unpaidParts: ["RENT", "UTILITY"],
        utilityOutstanding: "960.00",
      },
    ]);
    expect(ids(await list("?section=OVERDUE_PARTIAL"))).toEqual([]);
    store.invoiceItems.find(
      (i) => i.invoiceId === invoice.id && i.type === "RENT"
    )!.amount = dec("0.00");
    expect((await list("?section=OVERDUE_PARTIAL")).body.data).toMatchObject([
      { unpaidParts: ["UTILITY"], rentOutstanding: "0.00" },
    ]);

    expect(ids(await list("?search=tenant%20399"))).toEqual([secondId]);
    expect(ids(await list("?search=98765%2043399"))).toEqual([secondId]);
    expect((await list("?search=nobody")).body.data).toHaveLength(0);
    // Only the first tenant has room 101: overdue bill plus next month.
    expect(ids(await list("?search=101"))).toEqual([
      TENANCY_APRIL,
      TENANCY_APRIL,
    ]);
    expect((await list("?section=WRONG")).status).toBe(400);
    expect((await list("", ownerBToken)).body.data ?? []).toHaveLength(0);
  });

  it("fills a missing due date on a single draft and never backdates it", async () => {
    const { app, ownerAToken, month } = setupTwoTenants();
    const draft = (body: object) =>
      request(app)
        .post("/api/v1/invoices/draft")
        .set("Authorization", `Bearer ${ownerAToken}`)
        .send({ tenancyId: TENANCY_APRIL, ...body });

    const future = await draft(month);
    expect(future.status).toBe(201);
    expect(future.body.data.invoice.dueDate).toContain("2100-03-05");

    // The due day of a past month has gone, so it is due on the issue date.
    const past = await draft({ billingYear: 2026, billingMonth: 5 });
    expect(past.status).toBe(201);
    expect(past.body.data.invoice.dueDate).toBe(today().toISOString());
  });
});

describe("Module 5 — Utilities, Invoices, Partial Payments & Security Deposits", () => {
  it("configures utilities (ignoring electricity room rate overrides), enforces monotonic meter readings, and captures property-rate utility snapshots", async () => {
    const { app, ownerAToken, ownerBToken } = createModule5TestEnv();

    // Electricity ignores room-level unitRate override
    const elecCfgRes = await request(app)
      .put(`/api/v1/rooms/${ROOM_101}/utility-configs/ELECTRICITY`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ billingMode: "METERED", unitRate: "99.0000" });

    expect(elecCfgRes.status).toBe(200);
    expect(elecCfgRes.body.data.config.billingMode).toBe("METERED");
    expect(elecCfgRes.body.data.config.unitRate).toBeNull();

    // Water FIXED config
    const waterCfgRes = await request(app)
      .put(`/api/v1/rooms/${ROOM_101}/utility-configs/WATER`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ billingMode: "FIXED", fixedAmount: "250.00" });

    expect(waterCfgRes.status).toBe(200);
    expect(waterCfgRes.body.data.config.fixedAmount).toBe("250.00");

    // Sequential electricity meter readings
    const r1 = await request(app)
      .post(`/api/v1/rooms/${ROOM_101}/meter-readings`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        utilityType: "ELECTRICITY",
        reading: "100.000",
        readAt: "2026-04-01T00:00:00.000Z",
      });
    expect(r1.status).toBe(201);

    // Reject non-monotonic meter reading
    const badReading = await request(app)
      .post(`/api/v1/rooms/${ROOM_101}/meter-readings`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        utilityType: "ELECTRICITY",
        reading: "90.000",
        readAt: "2026-04-30T00:00:00.000Z",
      });
    expect(badReading.status).toBe(400);

    const r2 = await request(app)
      .post(`/api/v1/rooms/${ROOM_101}/meter-readings`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        utilityType: "ELECTRICITY",
        reading: "225.500",
        readAt: "2026-04-30T00:00:00.000Z",
      });
    expect(r2.status).toBe(201);
    expect(r2.body.data.reading.previousReadingId).toBe(
      r1.body.data.reading.id
    );

    // Create utility charge snapshot using property-level electricity rate (8.5000/unit + 100.00 fixed)
    const chargeRes = await request(app)
      .post("/api/v1/utility-charges")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        roomId: ROOM_101,
        utilityType: "ELECTRICITY",
        billingYear: 2026,
        billingMonth: 4,
        currentReadingId: r2.body.data.reading.id,
      });
    expect(chargeRes.status).toBe(201);
    expect(chargeRes.body.data.utilityCharge.unitsConsumed).toBe("125.500");
    expect(chargeRes.body.data.utilityCharge.unitRate).toBe("8.5000");
    expect(chargeRes.body.data.utilityCharge.amount).toBe("1166.75");

    // Duplicate utility charge in same month blocked
    const dupCharge = await request(app)
      .post("/api/v1/utility-charges")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        roomId: ROOM_101,
        utilityType: "ELECTRICITY",
        billingYear: 2026,
        billingMonth: 4,
        currentReadingId: r2.body.data.reading.id,
      });
    expect(dupCharge.status).toBe(409);

    // Water fixed charge snapshot
    const waterChargeRes = await request(app)
      .post("/api/v1/utility-charges")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        roomId: ROOM_101,
        utilityType: "WATER",
        billingYear: 2026,
        billingMonth: 4,
      });
    expect(waterChargeRes.status).toBe(201);
    expect(waterChargeRes.body.data.utilityCharge.amount).toBe("250.00");

    // Owner B cannot view Owner A utility configs
    const isolatedRes = await request(app)
      .get(`/api/v1/rooms/${ROOM_101}/utility-configs`)
      .set("Authorization", `Bearer ${ownerBToken}`);
    expect(isolatedRes.status).toBe(403);
  });

  it("calculates prorated daily rent for joining, checkout, and rent revisions, enforces draft/issue/void lifecycle, and rejects LATE_FEE", async () => {
    const { app, ownerAToken } = createModule5TestEnv();

    // May tenancy: 15 days @ 15500 + 10 days @ 18600 in 31-day May => 7500.00 + 6000.00 = 13500.00
    const mayDraft = await request(app)
      .post("/api/v1/invoices/draft")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_MAY,
        billingYear: 2026,
        billingMonth: 5,
        issueDate: "2026-05-01",
        dueDate: "2026-05-05",
      });

    expect(mayDraft.status).toBe(201);
    expect(mayDraft.body.data.invoice.status).toBe("DRAFT");
    expect(mayDraft.body.data.invoice.totalAmount).toBe("13500.00");
    expect(mayDraft.body.data.invoice.items).toHaveLength(2);
    expect(mayDraft.body.data.invoice.items[0].amount).toBe("7500.00");
    expect(mayDraft.body.data.invoice.items[1].amount).toBe("6000.00");

    // Duplicate invoice for same tenancy+month blocked
    const dupInv = await request(app)
      .post("/api/v1/invoices/draft")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_MAY,
        billingYear: 2026,
        billingMonth: 5,
        issueDate: "2026-05-01",
        dueDate: "2026-05-05",
      });
    expect(dupInv.status).toBe(409);

    // Rejects LATE_FEE when editing draft
    const lateFeeAttempt = await request(app)
      .patch(`/api/v1/invoices/${mayDraft.body.data.invoice.id}`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        items: [{ type: "LATE_FEE", amount: "200.00" }],
      });
    expect(lateFeeAttempt.status).toBe(400);

    // Valid draft edit recalculates total
    const patchRes = await request(app)
      .patch(`/api/v1/invoices/${mayDraft.body.data.invoice.id}`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        dueDate: "2026-05-10",
        items: [
          { type: "RENT", description: "May rent", amount: "13500.00" },
          { type: "OTHER", description: "Key replacement", amount: "150.00" },
        ],
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.invoice.totalAmount).toBe("13650.00");

    // Issue invoice, then verify edits are blocked
    const issueRes = await request(app)
      .post(`/api/v1/invoices/${mayDraft.body.data.invoice.id}/issue`)
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(issueRes.status).toBe(200);
    expect(issueRes.body.data.invoice.status).toBe("ISSUED");

    const editAfterIssue = await request(app)
      .patch(`/api/v1/invoices/${mayDraft.body.data.invoice.id}`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ dueDate: "2026-05-12" });
    expect(editAfterIssue.status).toBe(409);

    // Void unpaid issued invoice
    const voidRes = await request(app)
      .post(`/api/v1/invoices/${mayDraft.body.data.invoice.id}/void`)
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(voidRes.status).toBe(200);
    expect(voidRes.body.data.invoice.status).toBe("VOID");
  });

  it("enforces explicit item-wise partial/full payment allocations, blocks overpayments, and prevents voiding paid invoices", async () => {
    const { app, ownerAToken } = createModule5TestEnv();

    // Configure & record water charge (250.00) on April tenancy (starts Apr 11 => 20/30 * 15000 = 10000.00)
    await request(app)
      .put(`/api/v1/rooms/${ROOM_101}/utility-configs/WATER`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ billingMode: "FIXED", fixedAmount: "250.00" });

    await request(app)
      .post("/api/v1/utility-charges")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        roomId: ROOM_101,
        utilityType: "WATER",
        billingYear: 2026,
        billingMonth: 4,
      });

    const draftRes = await request(app)
      .post("/api/v1/invoices/draft")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        billingYear: 2026,
        billingMonth: 4,
        issueDate: "2026-04-11",
        dueDate: "2026-04-20",
      });
    expect(draftRes.status).toBe(201);
    const invId = draftRes.body.data.invoice.id;
    const rentItem = draftRes.body.data.invoice.items.find(
      (i: { type: string }) => i.type === "RENT"
    );
    const waterItem = draftRes.body.data.invoice.items.find(
      (i: { type: string }) => i.type === "WATER"
    );

    // Cannot allocate payment to DRAFT invoice
    const draftPay = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        amount: "100.00",
        method: "UPI",
        paidOn: "2026-04-12",
        allocations: [{ invoiceItemId: rentItem.id, amount: "100.00" }],
      });
    expect(draftPay.status).toBe(409);

    // Issue invoice
    await request(app)
      .post(`/api/v1/invoices/${invId}/issue`)
      .set("Authorization", `Bearer ${ownerAToken}`);

    // Reject unallocated / mismatched payment sum (no auto-FIFO)
    const mismatchPay = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        amount: "5000.00",
        method: "UPI",
        paidOn: "2026-04-12",
        allocations: [{ invoiceItemId: rentItem.id, amount: "4000.00" }],
      });
    expect(mismatchPay.status).toBe(400);

    // Record partial payment across RENT (6000) and WATER (250)
    const partialRes = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        amount: "6250.00",
        method: "UPI",
        paidOn: "2026-04-15",
        reference: "UPI-1234",
        allocations: [
          { invoiceItemId: rentItem.id, amount: "6000.00" },
          { invoiceItemId: waterItem.id, amount: "250.00" },
        ],
      });
    expect(partialRes.status).toBe(201);

    const invAfterPartial = await request(app)
      .get(`/api/v1/invoices/${invId}`)
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(invAfterPartial.status).toBe(200);
    expect(invAfterPartial.body.data.invoice.paidAmount).toBe("6250.00");
    expect(invAfterPartial.body.data.invoice.outstandingAmount).toBe("4000.00");
    expect(invAfterPartial.body.data.invoice.collectionStatus).toBe("PARTIAL");

    // Void blocked once payment allocations exist
    const voidBlocked = await request(app)
      .post(`/api/v1/invoices/${invId}/void`)
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(voidBlocked.status).toBe(409);

    // Overpayment against remaining rent (4000 remaining) rejected
    const overpay = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        amount: "4001.00",
        method: "CASH",
        paidOn: "2026-04-16",
        allocations: [{ invoiceItemId: rentItem.id, amount: "4001.00" }],
      });
    expect(overpay.status).toBe(409);

    // Pay remaining 4000 -> status PAID
    const finalPay = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_APRIL,
        amount: "4000.00",
        method: "BANK_TRANSFER",
        paidOn: "2026-04-18",
        allocations: [{ invoiceItemId: rentItem.id, amount: "4000.00" }],
      });
    expect(finalPay.status).toBe(201);

    const invAfterFull = await request(app)
      .get(`/api/v1/invoices/${invId}`)
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(invAfterFull.body.data.invoice.collectionStatus).toBe("PAID");
    expect(invAfterFull.body.data.invoice.outstandingAmount).toBe("0.00");
    expect(invAfterFull.body.data.invoice.isOverdue).toBe(false);
  });

  it("handles security deposit receipts, deductions, rent adjustments, permission distinction, and settlement", async () => {
    // Verify permission distinction: owner with only deposit.receive cannot deduct
    const receiveOnlyEnv = createModule5TestEnv([
      "deposit.read",
      "deposit.receive",
    ]);

    const recvOnlyRes = await request(receiveOnlyEnv.app)
      .post(`/api/v1/deposits/${TENANCY_APRIL}/transactions`)
      .set("Authorization", `Bearer ${receiveOnlyEnv.ownerAToken}`)
      .send({
        type: "RECEIVED",
        amount: "20000.00",
        reason: "Initial deposit",
      });
    expect(recvOnlyRes.status).toBe(201);

    const deductDenied = await request(receiveOnlyEnv.app)
      .post(`/api/v1/deposits/${TENANCY_APRIL}/transactions`)
      .set("Authorization", `Bearer ${receiveOnlyEnv.ownerAToken}`)
      .send({ type: "DEDUCTION", amount: "1000.00", reason: "Wall damage" });
    expect(deductDenied.status).toBe(403);

    // Full permissions test
    const { app, ownerAToken, ownerBToken } = createModule5TestEnv();

    const recv = await request(app)
      .post(`/api/v1/deposits/${TENANCY_MAY}/transactions`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        type: "RECEIVED",
        amount: "30000.00",
        reason: "Security deposit",
      });
    expect(recv.status).toBe(201);
    expect(recv.body.data.deposit.heldBalance).toBe("30000.00");

    // Deduction without reason rejected
    const missingReason = await request(app)
      .post(`/api/v1/deposits/${TENANCY_MAY}/transactions`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ type: "DEDUCTION", amount: "2000.00" });
    expect(missingReason.status).toBe(400);

    const deduct = await request(app)
      .post(`/api/v1/deposits/${TENANCY_MAY}/transactions`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ type: "DEDUCTION", amount: "2500.00", reason: "Repainting" });
    expect(deduct.status).toBe(201);
    expect(deduct.body.data.deposit.status).toBe("PARTIALLY_SETTLED");

    const adjust = await request(app)
      .post(`/api/v1/deposits/${TENANCY_MAY}/transactions`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        type: "RENT_ADJUSTMENT",
        amount: "5000.00",
        reason: "Last month rent",
      });
    expect(adjust.status).toBe(201);
    expect(adjust.body.data.deposit.heldBalance).toBe("22500.00");

    // Cannot settle without refundRemaining when balance > 0
    const settleFail = await request(app)
      .post(`/api/v1/deposits/${TENANCY_MAY}/settle`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ settledOn: "2026-05-26", refundRemaining: false });
    expect(settleFail.status).toBe(409);

    // Settle with refundRemaining: true
    const settleOk = await request(app)
      .post(`/api/v1/deposits/${TENANCY_MAY}/settle`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        settledOn: "2026-05-26",
        refundRemaining: true,
        remarks: "Final checkout settlement",
      });
    expect(settleOk.status).toBe(200);
    expect(settleOk.body.data.deposit.status).toBe("SETTLED");
    expect(settleOk.body.data.deposit.heldBalance).toBe("0.00");
    expect(settleOk.body.data.deposit.totalRefunded).toBe("22500.00");
    expect(settleOk.body.data.deposit.settlement.totalReceived).toBe(
      "30000.00"
    );

    // Post-settlement transaction rejected
    const afterSettle = await request(app)
      .post(`/api/v1/deposits/${TENANCY_MAY}/transactions`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ type: "REFUND", amount: "100.00" });
    expect(afterSettle.status).toBe(409);

    // Owner B cannot access Owner A deposit
    const crossOwner = await request(app)
      .get(`/api/v1/deposits/${TENANCY_MAY}`)
      .set("Authorization", `Bearer ${ownerBToken}`);
    expect(crossOwner.status).toBe(403);
  });
});
