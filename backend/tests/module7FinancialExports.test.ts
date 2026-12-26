import ExcelJS from "exceljs";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type {
  AuditAction,
  DepositStatus,
  DepositTransactionType,
  ExpenseCategory,
  ExpenseStatus,
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  RecordState,
  Roles,
  TenancyStatus,
} from "../src/generated/prisma/client.js";

const OWNER_A = "00000000-0000-4000-8000-000000000011";
const OWNER_B = "00000000-0000-4000-8000-000000000012";
const PROP_A1 = "00000000-0000-4000-8000-000000000051";
const PROP_A_ARCHIVED = "00000000-0000-4000-8000-000000000052";
const PROP_B1 = "00000000-0000-4000-8000-000000000059";
const ROOM_101 = "00000000-0000-4000-8000-000000000101";
const TENANCY_A1 = "00000000-0000-4000-8000-000000000301";
const INV_ISSUED_ID = "00000000-0000-4000-8000-000000000401";
const INV_DRAFT_ID = "00000000-0000-4000-8000-000000000402";
const INV_VOID_ID = "00000000-0000-4000-8000-000000000403";
const ITEM_RENT_ID = "00000000-0000-4000-8000-000000000501";
const ITEM_ELEC_ID = "00000000-0000-4000-8000-000000000502";

const uuidFromNum = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const dec = (val: string) => ({
  toFixed: (d = 2) => Number(val).toFixed(d),
});

const binaryParser = (
  res: { on: (ev: string, cb: (chunk: Buffer) => void) => void },
  cb: (err: Error | null, data: Buffer) => void
) => {
  const data: Buffer[] = [];
  res.on("data", (chunk: Buffer) => data.push(chunk));
  res.on("end", () => cb(null, Buffer.concat(data)));
};

const createModule7TestEnv = (
  ownerAPermissions: string[] = [
    "invoice.read",
    "payment.read",
    "payment.record",
    "payment.reverse",
    "deposit.read",
    "expense.read",
    "expense.create",
    "expense.update",
    "expense.void",
    "report.read",
    "export.generate",
  ]
) => {
  let seq = 3000;
  const nextId = () => uuidFromNum(++seq);

  const store = {
    properties: [
      {
        id: PROP_A1,
        owner_id: OWNER_A,
        name: "Oak Towers",
        recordState: "ACTIVE" as RecordState,
      },
      {
        id: PROP_A_ARCHIVED,
        owner_id: OWNER_A,
        name: "Old Wing",
        recordState: "ARCHIVED" as RecordState,
      },
      {
        id: PROP_B1,
        owner_id: OWNER_B,
        name: "Other Owner Property",
        recordState: "ACTIVE" as RecordState,
      },
    ],
    rooms: [
      { id: ROOM_101, owner_id: OWNER_A, property_id: PROP_A1, number: "101" },
    ],
    tenancies: [
      {
        id: TENANCY_A1,
        tenantId: uuidFromNum(41),
        tenantName: "Amit Kumar",
        ownerId: OWNER_A,
        status: "ACTIVE" as TenancyStatus,
        startsOn: new Date("2026-04-01T00:00:00.000Z"),
        endsOn: null as Date | null,
      },
    ],
    occupancies: [
      {
        id: nextId(),
        tenancyId: TENANCY_A1,
        roomId: ROOM_101,
        startsOn: new Date("2026-04-01T00:00:00.000Z"),
        endsOn: null as Date | null,
      },
    ],
    invoices: [
      {
        id: INV_ISSUED_ID,
        tenancyId: TENANCY_A1,
        billingYear: 2026,
        billingMonth: 4,
        issueDate: new Date("2026-04-01T00:00:00.000Z"),
        dueDate: new Date("2026-04-10T00:00:00.000Z"),
        status: "ISSUED" as InvoiceStatus,
        totalAmount: dec("11000.00"),
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
        updatedAt: new Date("2026-04-01T00:00:00.000Z"),
      },
      {
        id: INV_DRAFT_ID,
        tenancyId: TENANCY_A1,
        billingYear: 2026,
        billingMonth: 5,
        issueDate: new Date("2026-05-01T00:00:00.000Z"),
        dueDate: new Date("2026-05-10T00:00:00.000Z"),
        status: "DRAFT" as InvoiceStatus,
        totalAmount: dec("10000.00"),
        createdAt: new Date("2026-05-01T00:00:00.000Z"),
        updatedAt: new Date("2026-05-01T00:00:00.000Z"),
      },
      {
        id: INV_VOID_ID,
        tenancyId: TENANCY_A1,
        billingYear: 2026,
        billingMonth: 3,
        issueDate: new Date("2026-04-01T00:00:00.000Z"),
        dueDate: new Date("2026-04-05T00:00:00.000Z"),
        status: "VOID" as InvoiceStatus,
        totalAmount: dec("5000.00"),
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
        updatedAt: new Date("2026-04-01T00:00:00.000Z"),
      },
    ],
    invoiceItems: [
      {
        id: ITEM_RENT_ID,
        invoiceId: INV_ISSUED_ID,
        type: "RENT" as InvoiceItemType,
        description: "Monthly rent",
        amount: dec("10000.00"),
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      },
      {
        id: ITEM_ELEC_ID,
        invoiceId: INV_ISSUED_ID,
        type: "ELECTRICITY" as InvoiceItemType,
        description: "Electricity",
        amount: dec("1000.00"),
        createdAt: new Date("2026-04-01T00:00:01.000Z"),
      },
    ],
    payments: [] as Array<{
      id: string;
      tenancyId: string;
      amount: ReturnType<typeof dec>;
      method: PaymentMethod;
      paidOn: Date;
      reference: string | null;
      status: PaymentStatus;
      reversedAt: Date | null;
      reversedById: string | null;
      reversalReason: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>,
    paymentAllocations: [] as Array<{
      paymentId: string;
      invoiceItemId: string;
      amount: ReturnType<typeof dec>;
      createdAt: Date;
    }>,
    expenses: [] as Array<{
      id: string;
      ownerId: string;
      propertyId: string | null;
      category: ExpenseCategory;
      amount: ReturnType<typeof dec>;
      incurredOn: Date;
      paymentMethod: PaymentMethod;
      description: string | null;
      reference: string | null;
      status: ExpenseStatus;
      voidedAt: Date | null;
      voidedById: string | null;
      voidReason: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>,
    deposits: [
      {
        id: uuidFromNum(701),
        tenancyId: TENANCY_A1,
        status: "HELD" as DepositStatus,
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
        updatedAt: new Date("2026-04-01T00:00:00.000Z"),
      },
    ],
    depositTransactions: [
      {
        id: nextId(),
        depositId: uuidFromNum(701),
        type: "RECEIVED" as DepositTransactionType,
        amount: dec("25000.00"),
        reason: "Initial deposit",
        createdAt: new Date("2026-04-02T00:00:00.000Z"),
      },
    ],
    audits: [] as Array<{
      action: AuditAction;
      entityType: string;
      entityId: string | null;
      reason: string | null;
    }>,
  };

  const formatPayment = (p: (typeof store.payments)[number]) => ({
    ...p,
    allocations: store.paymentAllocations
      .filter((a) => a.paymentId === p.id)
      .map((a) => {
        const item = store.invoiceItems.find((i) => i.id === a.invoiceItemId)!;
        const inv = store.invoices.find((iv) => iv.id === item.invoiceId)!;
        return {
          ...a,
          invoiceItem: {
            invoiceId: item.invoiceId,
            type: item.type,
            invoice: { status: inv.status },
          },
        };
      }),
  });

  const formatExpense = (e: (typeof store.expenses)[number]) => ({
    ...e,
    property: e.propertyId
      ? {
          name:
            store.properties.find((p) => p.id === e.propertyId)?.name ?? null,
        }
      : null,
  });

  const formatInvoice = (inv: (typeof store.invoices)[number]) => {
    const tenancy = store.tenancies.find((t) => t.id === inv.tenancyId)!;
    const occs = store.occupancies
      .filter((o) => o.tenancyId === tenancy.id)
      .map((o) => {
        const room = store.rooms.find((r) => r.id === o.roomId)!;
        const prop = store.properties.find((p) => p.id === room.property_id)!;
        return {
          startsOn: o.startsOn,
          endsOn: o.endsOn,
          room: {
            id: room.id,
            number: room.number,
            property: { id: prop.id, name: prop.name },
          },
        };
      });

    return {
      ...inv,
      tenancy: {
        tenant: { loginUser: { name: tenancy.tenantName } },
        occupancies: occs,
      },
      items: store.invoiceItems
        .filter((i) => i.invoiceId === inv.id)
        .map((i) => ({
          ...i,
          paymentAllocations: store.paymentAllocations
            .filter((a) => a.invoiceItemId === i.id)
            .map((a) => {
              const pay = store.payments.find((p) => p.id === a.paymentId)!;
              return { amount: a.amount, payment: { status: pay.status } };
            }),
        })),
    };
  };

  const buildTx = (): Record<string, unknown> => ({
    $executeRaw: vi.fn().mockResolvedValue(1),
    property: {
      findFirst: vi.fn(
        ({ where }: { where: { id: string; owner_id: string } }) =>
          store.properties.find(
            (p) => p.id === where.id && p.owner_id === where.owner_id
          ) ?? null
      ),
    },
    tenancy: {
      findFirst: vi.fn(
        ({ where }: { where: { id: string; ownerId: string } }) =>
          store.tenancies.find(
            (t) => t.id === where.id && t.ownerId === where.ownerId
          ) ?? null
      ),
      findUnique: vi.fn(({ where }: { where: { id: string } }) => {
        const t = store.tenancies.find((x) => x.id === where.id);
        return t
          ? {
              tenant: {
                loginUser: { name: t.tenantName, mobile_no: "9000000001" },
                owner: { name: "Owner A", mobile_no: "9000000002" },
              },
              occupancies: store.occupancies
                .filter((o) => o.tenancyId === t.id)
                .map((o) => {
                  const room = store.rooms.find((r) => r.id === o.roomId)!;
                  return {
                    room: {
                      number: room.number,
                      property: {
                        name: store.properties.find(
                          (p) => p.id === room.property_id
                        )!.name,
                        addressLine1: "14 Gokhale Road",
                        addressLine2: null,
                        city: "Mumbai",
                        state: null,
                        postalCode: "400028",
                      },
                    },
                  };
                }),
            }
          : null;
      }),
    },
    utilityCharge: { findMany: vi.fn().mockResolvedValue([]) },
    invoice: {
      findMany: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancy: { ownerId: string };
            status?: InvoiceStatus;
            billingYear?: number;
            billingMonth?: number;
          };
        }) =>
          store.invoices
            .filter((inv) => {
              const t = store.tenancies.find((x) => x.id === inv.tenancyId);
              if (!t || t.ownerId !== where.tenancy.ownerId) return false;
              if (where.status && inv.status !== where.status) return false;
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
              return true;
            })
            .map(formatInvoice)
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
    },
    invoiceItem: {
      findMany: vi.fn(({ where }: { where: { id: { in: string[] } } }) =>
        store.invoiceItems
          .filter((i) => where.id.in.includes(i.id))
          .map((i) => {
            const inv = store.invoices.find((x) => x.id === i.invoiceId)!;
            return {
              ...i,
              invoice: {
                id: inv.id,
                tenancyId: inv.tenancyId,
                status: inv.status,
                billingYear: inv.billingYear,
                billingMonth: inv.billingMonth,
              },
              paymentAllocations: store.paymentAllocations
                .filter((a) => a.invoiceItemId === i.id)
                .map((a) => {
                  const pay = store.payments.find((p) => p.id === a.paymentId)!;
                  return { amount: a.amount, payment: { status: pay.status } };
                }),
            };
          })
      ),
    },
    payment: {
      findMany: vi.fn(
        ({
          where,
          skip,
          take,
        }: {
          where: {
            tenancy?: { ownerId: string };
            tenancyId?: string;
            status?: PaymentStatus;
            paidOn?: { gte?: Date; lt?: Date; lte?: Date };
          };
          skip?: number;
          take?: number;
        }) => {
          const filtered = store.payments
            .filter((p) => {
              const t = store.tenancies.find((x) => x.id === p.tenancyId);
              if (!t) return false;
              if (where.tenancy && t.ownerId !== where.tenancy.ownerId)
                return false;
              if (where.tenancyId && p.tenancyId !== where.tenancyId)
                return false;
              if (where.status && p.status !== where.status) return false;
              if (where.paidOn?.gte && p.paidOn < where.paidOn.gte)
                return false;
              if (where.paidOn?.lt && p.paidOn >= where.paidOn.lt) return false;
              if (where.paidOn?.lte && p.paidOn > where.paidOn.lte)
                return false;
              return true;
            })
            .map((p) => ({
              ...formatPayment(p),
              tenancy: {
                occupancies: store.occupancies
                  .filter((o) => o.tenancyId === p.tenancyId)
                  .map((o) => {
                    const room = store.rooms.find((r) => r.id === o.roomId)!;
                    const prop = store.properties.find(
                      (pr) => pr.id === room.property_id
                    )!;
                    return {
                      startsOn: o.startsOn,
                      endsOn: o.endsOn,
                      room: {
                        id: room.id,
                        number: room.number,
                        property: { id: prop.id, name: prop.name },
                      },
                    };
                  }),
              },
            }));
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
          where: { tenancy: { ownerId: string }; status?: PaymentStatus };
        }) =>
          store.payments.filter((p) => {
            const t = store.tenancies.find((x) => x.id === p.tenancyId);
            if (!t || t.ownerId !== where.tenancy.ownerId) return false;
            if (where.status && p.status !== where.status) return false;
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
          const payment = {
            id: nextId(),
            tenancyId: data.tenancyId,
            amount: dec(data.amount),
            method: data.method,
            paidOn: data.paidOn,
            reference: data.reference,
            status: "POSTED" as PaymentStatus,
            reversedAt: null,
            reversedById: null,
            reversalReason: null,
            createdAt: now,
            updatedAt: now,
          };
          store.payments.push(payment);
          data.allocations.create.forEach((a) => {
            store.paymentAllocations.push({
              paymentId: payment.id,
              invoiceItemId: a.invoiceItemId,
              amount: dec(a.amount),
              createdAt: now,
            });
          });
          return formatPayment(payment);
        }
      ),
      update: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: {
            status: PaymentStatus;
            reversedAt: Date;
            reversedById: string;
            reversalReason: string;
          };
        }) => {
          const p = store.payments.find((row) => row.id === where.id)!;
          p.status = data.status;
          p.reversedAt = data.reversedAt;
          p.reversedById = data.reversedById;
          p.reversalReason = data.reversalReason;
          p.updatedAt = new Date();
          return formatPayment(p);
        }
      ),
    },
    expense: {
      findMany: vi.fn(
        ({
          where,
          skip,
          take,
        }: {
          where: {
            ownerId: string;
            propertyId?: string;
            category?: ExpenseCategory;
            status?: ExpenseStatus;
            incurredOn?: { gte?: Date; lt?: Date; lte?: Date };
          };
          skip?: number;
          take?: number;
        }) => {
          const filtered = store.expenses
            .filter(
              (e) =>
                e.ownerId === where.ownerId &&
                (!where.propertyId || e.propertyId === where.propertyId) &&
                (!where.category || e.category === where.category) &&
                (!where.status || e.status === where.status) &&
                (!where.incurredOn?.gte ||
                  e.incurredOn >= where.incurredOn.gte) &&
                (!where.incurredOn?.lt || e.incurredOn < where.incurredOn.lt) &&
                (!where.incurredOn?.lte || e.incurredOn <= where.incurredOn.lte)
            )
            .map(formatExpense);
          if (skip !== undefined && take !== undefined) {
            return filtered.slice(skip, skip + take);
          }
          return filtered;
        }
      ),
      count: vi.fn(
        ({ where }: { where: { ownerId: string } }) =>
          store.expenses.filter((e) => e.ownerId === where.ownerId).length
      ),
      findFirst: vi.fn(
        ({ where }: { where: { id: string; ownerId: string } }) => {
          const e = store.expenses.find(
            (row) => row.id === where.id && row.ownerId === where.ownerId
          );
          return e ? formatExpense(e) : null;
        }
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            ownerId: string;
            propertyId: string | null;
            category: ExpenseCategory;
            amount: string;
            incurredOn: Date;
            paymentMethod: PaymentMethod;
            description: string | null;
            reference: string | null;
            status: ExpenseStatus;
          };
        }) => {
          const now = new Date();
          const e = {
            id: nextId(),
            ownerId: data.ownerId,
            propertyId: data.propertyId,
            category: data.category,
            amount: dec(data.amount),
            incurredOn: data.incurredOn,
            paymentMethod: data.paymentMethod,
            description: data.description,
            reference: data.reference,
            status: data.status,
            voidedAt: null,
            voidedById: null,
            voidReason: null,
            createdAt: now,
            updatedAt: now,
          };
          store.expenses.push(e);
          return formatExpense(e);
        }
      ),
      update: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const e = store.expenses.find((row) => row.id === where.id)!;
          if (data.propertyId !== undefined)
            e.propertyId = data.propertyId as string | null;
          if (data.category !== undefined)
            e.category = data.category as ExpenseCategory;
          if (data.amount !== undefined) e.amount = dec(data.amount as string);
          if (data.incurredOn !== undefined)
            e.incurredOn = data.incurredOn as Date;
          if (data.paymentMethod !== undefined)
            e.paymentMethod = data.paymentMethod as PaymentMethod;
          if (data.description !== undefined)
            e.description = data.description as string | null;
          if (data.status !== undefined)
            e.status = data.status as ExpenseStatus;
          if (data.voidedAt !== undefined) e.voidedAt = data.voidedAt as Date;
          if (data.voidedById !== undefined)
            e.voidedById = data.voidedById as string;
          if (data.voidReason !== undefined)
            e.voidReason = data.voidReason as string;
          e.updatedAt = new Date();
          return formatExpense(e);
        }
      ),
    },
    securityDeposit: {
      findMany: vi.fn(
        ({ where }: { where: { tenancy: { ownerId: string } } }) =>
          store.deposits
            .filter((d) => {
              const t = store.tenancies.find((x) => x.id === d.tenancyId);
              return t && t.ownerId === where.tenancy.ownerId;
            })
            .map((d) => ({
              ...d,
              settlement: null,
              tenancy: {
                occupancies: store.occupancies
                  .filter((o) => o.tenancyId === d.tenancyId)
                  .map((o) => {
                    const room = store.rooms.find((r) => r.id === o.roomId)!;
                    const prop = store.properties.find(
                      (pr) => pr.id === room.property_id
                    )!;
                    return {
                      startsOn: o.startsOn,
                      endsOn: o.endsOn,
                      room: {
                        id: room.id,
                        number: room.number,
                        property: { id: prop.id, name: prop.name },
                      },
                    };
                  }),
              },
              transactions: store.depositTransactions.filter(
                (tx) => tx.depositId === d.id
              ),
            }))
      ),
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: { tenancyId: string; tenancy: { ownerId: string } };
        }) => {
          const d = store.deposits.find(
            (row) => row.tenancyId === where.tenancyId
          );
          if (!d) return null;
          const t = store.tenancies.find((x) => x.id === d.tenancyId);
          if (!t || t.ownerId !== where.tenancy.ownerId) return null;
          return {
            ...d,
            settlement: null,
            transactions: store.depositTransactions.filter(
              (tx) => tx.depositId === d.id
            ),
          };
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
              permissions: perms.map((code) => ({ permission: { code } })),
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
          data: {
            action: AuditAction;
            entityType: string;
            entityId: string | null;
            reason: string | null;
          };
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
      JWT_SECRET: "module7-test-secret-with-plenty-of-characters-00",
    },
    logger: createLogger({ level: "silent", pretty: false }),
    prisma: prismaMock,
    disableAuthRateLimiter: true,
  });

  const sign = (id: string, role: Roles) =>
    container.tokenService.sign({ id, role });

  return {
    store,
    app: container.app,
    ownerAToken: sign(OWNER_A, "OWNER"),
    ownerBToken: sign(OWNER_B, "OWNER"),
  };
};

describe("Module 7 — Payment Reversals, Expenses, Financial Reports & PDF/Excel Exports", () => {
  it("reverses payments safely, restores invoice outstanding dues, blocks duplicate reversals, and writes AuditLog", async () => {
    const { store, app, ownerAToken, ownerBToken } = createModule7TestEnv();

    // Record payment covering entire invoice (10000 RENT + 1000 ELEC)
    const payRes = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_A1,
        amount: "11000.00",
        method: "UPI",
        paidOn: "2026-04-05",
        reference: "ERR-UPI-1",
        allocations: [
          { invoiceItemId: ITEM_RENT_ID, amount: "10000.00" },
          { invoiceItemId: ITEM_ELEC_ID, amount: "1000.00" },
        ],
      });
    expect(payRes.status).toBe(201);
    const payId = payRes.body.data.payment.id;

    // Cross-owner cannot reverse
    const crossRev = await request(app)
      .post(`/api/v1/payments/${payId}/reverse`)
      .set("Authorization", `Bearer ${ownerBToken}`)
      .send({ reason: "Unauthorized attempt" });
    expect(crossRev.status).toBe(403);

    // Reason required
    const noReason = await request(app)
      .post(`/api/v1/payments/${payId}/reverse`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ reason: "no" });
    expect(noReason.status).toBe(400);

    // Valid reversal
    const revRes = await request(app)
      .post(`/api/v1/payments/${payId}/reverse`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ reason: "Wrong UPI reference credited to another account" });
    expect(revRes.status).toBe(200);
    expect(revRes.body.data.payment.status).toBe("REVERSED");
    expect(revRes.body.data.payment.reversalReason).toBe(
      "Wrong UPI reference credited to another account"
    );

    // Duplicate reversal blocked
    const dupRev = await request(app)
      .post(`/api/v1/payments/${payId}/reverse`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ reason: "Second attempt" });
    expect(dupRev.status).toBe(409);

    // Invoice outstanding recalculated back to full 11000.00
    const invCheck = await request(app)
      .get(`/api/v1/invoices/${INV_ISSUED_ID}`)
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(invCheck.status).toBe(200);
    expect(invCheck.body.data.invoice.paidAmount).toBe("0.00");
    expect(invCheck.body.data.invoice.outstandingAmount).toBe("11000.00");
    expect(invCheck.body.data.invoice.collectionStatus).toBe("UNPAID");

    // Re-collecting payment on the restored invoice item now succeeds
    const validRepay = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_A1,
        amount: "6000.00",
        method: "CASH",
        paidOn: "2026-04-06",
        allocations: [{ invoiceItemId: ITEM_RENT_ID, amount: "6000.00" }],
      });
    expect(validRepay.status).toBe(201);

    const revAudits = store.audits.filter(
      (a) => a.entityType === "PAYMENT" && a.action === "REVERSE"
    );
    expect(revAudits).toHaveLength(1);
  });

  it("manages expenses CRUD, enforces property ownership & soft-void rules, and computes accurate Financial & Dues Reports", async () => {
    const { app, ownerAToken } = createModule7TestEnv();

    // Record one reversed payment (2000.00) and one posted payment (6000.00) in April
    const pBad = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_A1,
        amount: "2000.00",
        method: "UPI",
        paidOn: "2026-04-03",
        allocations: [{ invoiceItemId: ITEM_RENT_ID, amount: "2000.00" }],
      });
    await request(app)
      .post(`/api/v1/payments/${pBad.body.data.payment.id}/reverse`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ reason: "Duplicate entry" });

    await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_A1,
        amount: "6000.00",
        method: "UPI",
        paidOn: "2026-04-05",
        allocations: [
          { invoiceItemId: ITEM_RENT_ID, amount: "5500.00" },
          { invoiceItemId: ITEM_ELEC_ID, amount: "500.00" },
        ],
      });

    // Reject expense on archived property or other owner's property
    const badPropExp = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        propertyId: PROP_B1,
        category: "REPAIRS",
        amount: "500.00",
        incurredOn: "2026-04-08",
        paymentMethod: "CASH",
      });
    expect(badPropExp.status).toBe(404);

    const archivedPropExp = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        propertyId: PROP_A_ARCHIVED,
        category: "REPAIRS",
        amount: "500.00",
        incurredOn: "2026-04-08",
        paymentMethod: "CASH",
      });
    expect(archivedPropExp.status).toBe(409);

    // Create active expenses + one voided expense
    const e1 = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        propertyId: PROP_A1,
        category: "MAINTENANCE",
        amount: "1500.00",
        incurredOn: "2026-04-09",
        paymentMethod: "BANK_TRANSFER",
        description: "Lift servicing",
      });
    expect(e1.status).toBe(201);

    const e2 = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        propertyId: PROP_A1,
        category: "REPAIRS",
        amount: "999.00",
        incurredOn: "2026-04-09",
        paymentMethod: "CASH",
        description: "Mistaken entry",
      });
    expect(e2.status).toBe(201);

    const voidExp = await request(app)
      .post(`/api/v1/expenses/${e2.body.data.expense.id}/void`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ reason: "Entered twice" });
    expect(voidExp.status).toBe(200);
    expect(voidExp.body.data.expense.status).toBe("VOID");

    // Cannot update voided expense
    const editVoid = await request(app)
      .patch(`/api/v1/expenses/${e2.body.data.expense.id}`)
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({ amount: "100.00" });
    expect(editVoid.status).toBe(409);

    // Financial report for April 2026:
    // Billed = 11000.00 (excludes DRAFT & VOID invoices)
    // Collected = 6000.00 (excludes REVERSED 2000.00 & excludes 25000.00 deposit)
    // Expenses = 1500.00 (excludes VOID 999.00)
    // Accrual Profit = 11000 - 1500 = 9500.00; Cash Profit = 6000 - 1500 = 4500.00
    const repRes = await request(app)
      .get("/api/v1/reports/financial?billingYear=2026&billingMonth=4")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(repRes.status).toBe(200);
    const r = repRes.body.data.report;
    expect(r.billedRevenue.total).toBe("11000.00");
    expect(r.cashCollections.total).toBe("6000.00");
    expect(r.cashCollections.reversedPaymentCount).toBe(1);
    expect(r.cashCollections.reversedAmountExcluded).toBe("2000.00");
    expect(r.expenses.total).toBe("1500.00");
    expect(r.profitLoss.accrualBasis.netOperatingProfit).toBe("9500.00");
    expect(r.profitLoss.cashBasis.netOperatingProfit).toBe("4500.00");
    expect(r.receivables.totalOutstanding).toBe("5000.00");
    expect(r.securityDepositsLiability.currentHeldBalance).toBe("25000.00");

    // Dues report lists remaining 5000.00 due
    const duesRes = await request(app)
      .get("/api/v1/reports/dues")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(duesRes.status).toBe(200);
    expect(duesRes.body.data.report.totalOutstanding).toBe("5000.00");
    expect(duesRes.body.data.report.items).toHaveLength(1);
  });

  it("generates owner-scoped PDF and Excel exports and enforces export.generate RBAC", async () => {
    const { app, ownerAToken, ownerBToken } = createModule7TestEnv();

    const pRes = await request(app)
      .post("/api/v1/payments")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .send({
        tenancyId: TENANCY_A1,
        amount: "3000.00",
        method: "UPI",
        paidOn: "2026-04-06",
        allocations: [{ invoiceItemId: ITEM_RENT_ID, amount: "3000.00" }],
      });
    const payId = pRes.body.data.payment.id;

    // PDF Exports check (%PDF- binary signature)
    for (const url of [
      `/api/v1/exports/invoices/${INV_ISSUED_ID}/pdf`,
      `/api/v1/exports/payments/${payId}/pdf`,
      `/api/v1/exports/deposits/${TENANCY_A1}/pdf`,
      `/api/v1/exports/reports/financial/pdf?billingYear=2026&billingMonth=4`,
    ]) {
      const res = await request(app)
        .get(url)
        .set("Authorization", `Bearer ${ownerAToken}`)
        .buffer(true)
        .parse(binaryParser);
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toContain("application/pdf");
      expect((res.body as Buffer).subarray(0, 5).toString("ascii")).toBe(
        "%PDF-"
      );
    }

    // Excel Exports check & workbook verification
    const xlsxRes = await request(app)
      .get(
        "/api/v1/exports/reports/financial/excel?billingYear=2026&billingMonth=4"
      )
      .set("Authorization", `Bearer ${ownerAToken}`)
      .buffer(true)
      .parse(binaryParser);
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers["content-type"]).toContain("spreadsheetml.sheet");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(
      xlsxRes.body as unknown as Parameters<typeof wb.xlsx.load>[0]
    );
    const sheet = wb.getWorksheet("Financial Summary");
    expect(sheet).toBeDefined();
    expect(sheet!.rowCount).toBeGreaterThan(5);

    const duesXlsx = await request(app)
      .get("/api/v1/exports/dues/excel")
      .set("Authorization", `Bearer ${ownerAToken}`)
      .buffer(true)
      .parse(binaryParser);
    expect(duesXlsx.status).toBe(200);

    // Owner B cannot export Owner A data or lacks permission
    const denied = await request(app)
      .get(`/api/v1/exports/invoices/${INV_ISSUED_ID}/pdf`)
      .set("Authorization", `Bearer ${ownerBToken}`);
    expect(denied.status).toBe(403);
  });
});
