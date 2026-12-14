import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createContainer } from "../src/container.js";
import type {
  AuditAction,
  DepositStatus,
  DepositTransactionType,
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  PrismaClient,
  RecordState,
  Roles,
  TenancyStatus,
} from "../src/generated/prisma/client.js";

const SUPER_ADMIN_1 = "00000000-0000-4000-8000-000000000001";
const SUPER_ADMIN_2 = "00000000-0000-4000-8000-000000000002";
const OWNER_A = "00000000-0000-4000-8000-000000000011";
const OWNER_B = "00000000-0000-4000-8000-000000000012";
const TENANT_USER_A = "00000000-0000-4000-8000-000000000021";
const TENANT_A_ID = "00000000-0000-4000-8000-000000000031";
const PROP_A1 = "00000000-0000-4000-8000-000000000051";
const PROP_A2 = "00000000-0000-4000-8000-000000000052";
const PROP_A_ARCHIVED = "00000000-0000-4000-8000-000000000053";
const ROOM_101 = "00000000-0000-4000-8000-000000000101";
const ROOM_102 = "00000000-0000-4000-8000-000000000102";
const ROOM_103 = "00000000-0000-4000-8000-000000000103";
const ROOM_ARCHIVED = "00000000-0000-4000-8000-000000000104";
const TENANCY_ACTIVE_A = "00000000-0000-4000-8000-000000000301";
const TENANCY_ACTIVE_A2 = "00000000-0000-4000-8000-000000000302";
const TENANCY_CHECKED_OUT = "00000000-0000-4000-8000-000000000303";
const INV_ISSUED_ID = "00000000-0000-4000-8000-000000000401";
const INV_DRAFT_ID = "00000000-0000-4000-8000-000000000402";
const INV_VOID_ID = "00000000-0000-4000-8000-000000000403";

const ROLE_SYS_ADMIN = "00000000-0000-4000-8000-000000000701";
const ROLE_SYS_OWNER = "00000000-0000-4000-8000-000000000702";
const ROLE_SYS_TENANT = "00000000-0000-4000-8000-000000000703";

const uuidFromNum = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const dec = (val: string) => ({
  toFixed: (d = 2) => Number(val).toFixed(d),
});

interface MockStore {
  users: Array<{ id: string; role: Roles }>;
  permissions: Array<{
    id: string;
    code: string;
    name: string;
    module: string;
  }>;
  accessRoles: Array<{
    id: string;
    name: string;
    accountRole: Roles;
    isSystem: boolean;
    isActive: boolean;
    description: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  rolePermissions: Array<{ roleId: string; permissionId: string }>;
  userRoleAssignments: Array<{ userId: string; roleId: string }>;
  properties: Array<{
    id: string;
    owner_id: string;
    name: string;
    addressLine1: string;
    city: string | null;
    recordState: RecordState;
  }>;
  rooms: Array<{
    id: string;
    owner_id: string;
    property_id: string;
    number: string;
    floor: string | null;
    recordState: RecordState;
  }>;
  tenants: Array<{
    id: string;
    user_id: string;
    room_owner_user_id: string;
    portalEnabled: boolean;
    recordState: RecordState;
    aadhaar_number: string | null;
    aadhaar_image: string | null;
    aadhaar_address: string | null;
  }>;
  tenancies: Array<{
    id: string;
    tenantId: string;
    ownerId: string;
    startsOn: Date;
    endsOn: Date | null;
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
  }>;
  members: Array<{
    id: string;
    tenancyId: string;
    name: string;
    mobile: string | null;
    email: string | null;
    aadhaar_number: string | null;
    aadhaar_image: string | null;
    relationship: string | null;
    joinedOn: Date;
    leftOn: Date | null;
  }>;
  invoices: Array<{
    id: string;
    tenancyId: string;
    billingYear: number;
    billingMonth: number;
    issueDate: Date;
    dueDate: Date;
    status: InvoiceStatus;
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
  }>;
  paymentAllocations: Array<{
    paymentId: string;
    invoiceItemId: string;
    amount: ReturnType<typeof dec>;
  }>;
  deposits: Array<{
    id: string;
    tenancyId: string;
    status: DepositStatus;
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
  }>;
  auditLogs: Array<{
    id: string;
    actorId: string | null;
    action: AuditAction;
    entityType: string;
    entityId: string | null;
    oldValues: unknown;
    newValues: unknown;
    reason: string | null;
    createdAt: Date;
  }>;
}

const createModule6Env = () => {
  let seq = 2000;
  const nextId = () => uuidFromNum(++seq);
  const now = new Date();

  const permDefs = [
    ["property.read", "Read Properties", "property"],
    ["room.read", "Read Rooms", "room"],
    ["tenancy.read", "Read Tenancies", "tenancy"],
    ["invoice.read", "Read Invoices", "invoice"],
    ["invoice.create", "Create Invoices", "invoice"],
    ["payment.read", "Read Payments", "payment"],
    ["deposit.read", "Read Deposits", "deposit"],
    ["subscription.verify", "Verify Subscription Payments", "subscription"],
    ["audit.read", "Read Audit Logs", "audit"],
    ["rbac.manage", "Manage Roles & Permissions", "rbac"],
    ["tenant_portal.read_own_bills", "Read Own Portal Bills", "tenant_portal"],
  ] as const;

  const permissions = permDefs.map(([code, name, module], i) => ({
    id: uuidFromNum(800 + i),
    code,
    name,
    module,
  }));
  const permId = (code: string) => permissions.find((p) => p.code === code)!.id;

  const store: MockStore = {
    users: [
      { id: SUPER_ADMIN_1, role: "SUPER_ADMIN" },
      { id: SUPER_ADMIN_2, role: "SUPER_ADMIN" },
      { id: OWNER_A, role: "OWNER" },
      { id: OWNER_B, role: "OWNER" },
      { id: TENANT_USER_A, role: "TENANT" },
    ],
    permissions,
    accessRoles: [
      {
        id: ROLE_SYS_ADMIN,
        name: "SUPER_ADMIN",
        accountRole: "SUPER_ADMIN",
        isSystem: true,
        isActive: true,
        description: "System Super Admin",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: ROLE_SYS_OWNER,
        name: "OWNER",
        accountRole: "OWNER",
        isSystem: true,
        isActive: true,
        description: "System Owner",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: ROLE_SYS_TENANT,
        name: "TENANT",
        accountRole: "TENANT",
        isSystem: true,
        isActive: true,
        description: "System Tenant",
        createdAt: now,
        updatedAt: now,
      },
    ],
    rolePermissions: [
      ...permissions.map((p) => ({
        roleId: ROLE_SYS_ADMIN,
        permissionId: p.id,
      })),
      ...[
        "property.read",
        "room.read",
        "tenancy.read",
        "invoice.read",
        "payment.read",
        "deposit.read",
        "audit.read",
      ].map((c) => ({ roleId: ROLE_SYS_OWNER, permissionId: permId(c) })),
      {
        roleId: ROLE_SYS_TENANT,
        permissionId: permId("tenant_portal.read_own_bills"),
      },
    ],
    userRoleAssignments: [
      { userId: SUPER_ADMIN_1, roleId: ROLE_SYS_ADMIN },
      { userId: OWNER_A, roleId: ROLE_SYS_OWNER },
      { userId: OWNER_B, roleId: ROLE_SYS_OWNER },
      { userId: TENANT_USER_A, roleId: ROLE_SYS_TENANT },
    ],
    properties: [
      {
        id: PROP_A1,
        owner_id: OWNER_A,
        name: "Green View Residency",
        addressLine1: "12 MG Road",
        city: "Bengaluru",
        recordState: "ACTIVE",
      },
      {
        id: PROP_A2,
        owner_id: OWNER_A,
        name: "Sunrise Suites",
        addressLine1: "45 Park Street",
        city: "Bengaluru",
        recordState: "ACTIVE",
      },
      {
        id: PROP_A_ARCHIVED,
        owner_id: OWNER_A,
        name: "Old Heritage",
        addressLine1: "1 Old Lane",
        city: "Bengaluru",
        recordState: "ARCHIVED",
      },
    ],
    rooms: [
      {
        id: ROOM_101,
        owner_id: OWNER_A,
        property_id: PROP_A1,
        number: "101",
        floor: "1",
        recordState: "ACTIVE",
      },
      {
        id: ROOM_102,
        owner_id: OWNER_A,
        property_id: PROP_A1,
        number: "102",
        floor: "1",
        recordState: "ACTIVE",
      },
      {
        id: ROOM_103,
        owner_id: OWNER_A,
        property_id: PROP_A2,
        number: "201",
        floor: "2",
        recordState: "ACTIVE",
      },
      {
        id: ROOM_ARCHIVED,
        owner_id: OWNER_A,
        property_id: PROP_A_ARCHIVED,
        number: "901",
        floor: "9",
        recordState: "ARCHIVED",
      },
    ],
    tenants: [
      {
        id: TENANT_A_ID,
        user_id: TENANT_USER_A,
        room_owner_user_id: OWNER_A,
        portalEnabled: true,
        recordState: "ACTIVE",
        aadhaar_number: "9999-8888-7777",
        aadhaar_image: "https://secret.example/aadhaar.png",
        aadhaar_address: "Confidential Home Address",
      },
    ],
    tenancies: [
      {
        id: TENANCY_ACTIVE_A,
        tenantId: TENANT_A_ID,
        ownerId: OWNER_A,
        startsOn: new Date("2026-03-01T00:00:00.000Z"),
        endsOn: null,
        status: "ACTIVE",
      },
      {
        id: TENANCY_ACTIVE_A2,
        tenantId: uuidFromNum(99),
        ownerId: OWNER_A,
        startsOn: new Date("2026-04-01T00:00:00.000Z"),
        endsOn: null,
        status: "ACTIVE",
      },
      {
        id: TENANCY_CHECKED_OUT,
        tenantId: uuidFromNum(98),
        ownerId: OWNER_A,
        startsOn: new Date("2026-01-01T00:00:00.000Z"),
        endsOn: new Date("2026-02-28T00:00:00.000Z"),
        status: "CHECKED_OUT",
      },
    ],
    occupancies: [
      // Historical transferred occupancy (closed before now, should NOT mark room 103 occupied)
      {
        id: nextId(),
        tenancyId: TENANCY_ACTIVE_A,
        ownerId: OWNER_A,
        roomId: ROOM_103,
        startsOn: new Date("2026-03-01T00:00:00.000Z"),
        endsOn: new Date("2026-03-15T00:00:00.000Z"),
      },
      // Current occupancy on room 101
      {
        id: nextId(),
        tenancyId: TENANCY_ACTIVE_A,
        ownerId: OWNER_A,
        roomId: ROOM_101,
        startsOn: new Date("2026-03-15T00:00:00.000Z"),
        endsOn: null,
      },
      // Current occupancy on room 102
      {
        id: nextId(),
        tenancyId: TENANCY_ACTIVE_A2,
        ownerId: OWNER_A,
        roomId: ROOM_102,
        startsOn: new Date("2026-04-01T00:00:00.000Z"),
        endsOn: null,
      },
    ],
    rentTerms: [
      {
        id: nextId(),
        tenancyId: TENANCY_ACTIVE_A,
        monthlyRent: dec("9000.00"),
        effectiveFrom: new Date("2026-03-01T00:00:00.000Z"),
        effectiveTo: null,
      },
    ],
    members: [
      {
        id: nextId(),
        tenancyId: TENANCY_ACTIVE_A,
        name: "Rohan Sharma",
        mobile: "9876543210",
        email: "rohan.secret@example.com",
        aadhaar_number: "1111-2222-3333",
        aadhaar_image: "https://secret.example/rohan-aadhaar.jpg",
        relationship: "Brother",
        joinedOn: new Date("2026-03-01T00:00:00.000Z"),
        leftOn: null,
      },
    ],
    invoices: [
      {
        id: INV_ISSUED_ID,
        tenancyId: TENANCY_ACTIVE_A,
        billingYear: 2026,
        billingMonth: 4,
        issueDate: new Date("2026-04-01T00:00:00.000Z"),
        dueDate: new Date("2026-04-10T00:00:00.000Z"),
        status: "ISSUED",
      },
      {
        id: INV_DRAFT_ID,
        tenancyId: TENANCY_ACTIVE_A,
        billingYear: 2026,
        billingMonth: 5,
        issueDate: new Date("2026-05-01T00:00:00.000Z"),
        dueDate: new Date("2026-05-10T00:00:00.000Z"),
        status: "DRAFT",
      },
      {
        id: INV_VOID_ID,
        tenancyId: TENANCY_ACTIVE_A,
        billingYear: 2026,
        billingMonth: 3,
        issueDate: new Date("2026-03-01T00:00:00.000Z"),
        dueDate: new Date("2026-03-10T00:00:00.000Z"),
        status: "VOID",
      },
    ],
    invoiceItems: [
      {
        id: uuidFromNum(601),
        invoiceId: INV_ISSUED_ID,
        type: "RENT",
        description: "April rent",
        amount: dec("9000.00"),
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      },
      {
        id: uuidFromNum(602),
        invoiceId: INV_ISSUED_ID,
        type: "ELECTRICITY",
        description: "April electricity",
        amount: dec("1000.00"),
        createdAt: new Date("2026-04-01T00:00:01.000Z"),
      },
      {
        id: uuidFromNum(603),
        invoiceId: INV_DRAFT_ID,
        type: "RENT",
        description: "May draft rent",
        amount: dec("5000.00"),
        createdAt: new Date("2026-05-01T00:00:00.000Z"),
      },
      {
        id: uuidFromNum(604),
        invoiceId: INV_VOID_ID,
        type: "RENT",
        description: "March voided rent",
        amount: dec("3000.00"),
        createdAt: new Date("2026-03-01T00:00:00.000Z"),
      },
    ],
    payments: [
      // Single payment split across 2 invoice items -> must count as 6250.00 once
      {
        id: uuidFromNum(701),
        tenancyId: TENANCY_ACTIVE_A,
        amount: dec("6250.00"),
        method: "UPI",
        paidOn: new Date("2026-04-05T00:00:00.000Z"),
        reference: "UPI-APR-1",
        createdAt: new Date("2026-04-05T00:00:00.000Z"),
      },
    ],
    paymentAllocations: [
      {
        paymentId: uuidFromNum(701),
        invoiceItemId: uuidFromNum(601),
        amount: dec("6000.00"),
      },
      {
        paymentId: uuidFromNum(701),
        invoiceItemId: uuidFromNum(602),
        amount: dec("250.00"),
      },
    ],
    deposits: [
      {
        id: uuidFromNum(751),
        tenancyId: TENANCY_ACTIVE_A,
        status: "PARTIALLY_SETTLED",
      },
      {
        id: uuidFromNum(752),
        tenancyId: TENANCY_CHECKED_OUT,
        status: "SETTLED",
      },
    ],
    depositTransactions: [
      {
        id: nextId(),
        depositId: uuidFromNum(751),
        type: "RECEIVED",
        amount: dec("20000.00"),
        reason: "Move-in deposit",
        createdAt: new Date("2026-03-01T00:00:00.000Z"),
      },
      {
        id: nextId(),
        depositId: uuidFromNum(751),
        type: "DEDUCTION",
        amount: dec("2000.00"),
        reason: "Repair charge",
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
      },
      {
        id: nextId(),
        depositId: uuidFromNum(752),
        type: "RECEIVED",
        amount: dec("10000.00"),
        reason: "Old deposit",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
    depositSettlements: [
      {
        id: nextId(),
        depositId: uuidFromNum(752),
        settledOn: new Date("2026-02-28T00:00:00.000Z"),
        totalReceived: dec("10000.00"),
        totalDeducted: dec("0.00"),
        totalAdjusted: dec("0.00"),
        totalRefunded: dec("10000.00"),
        remarks: "Settled",
      },
    ],
    auditLogs: [
      {
        id: nextId(),
        actorId: OWNER_A,
        action: "CREATE",
        entityType: "TENANT",
        entityId: TENANT_A_ID,
        oldValues: null,
        newValues: {
          name: "Tenant A",
          aadhaar_number: "9999-8888-7777",
          password: "raw-password",
        },
        reason: "token=secret-abc",
        createdAt: new Date("2026-04-02T10:00:00.000Z"),
      },
      {
        id: nextId(),
        actorId: OWNER_B,
        action: "CREATE",
        entityType: "PROPERTY",
        entityId: uuidFromNum(999),
        oldValues: null,
        newValues: { name: "Owner B Private Property" },
        reason: null,
        createdAt: new Date("2026-04-03T10:00:00.000Z"),
      },
    ],
  };

  const formatRole = (role: MockStore["accessRoles"][number]) => ({
    ...role,
    permissions: store.rolePermissions
      .filter((rp) => rp.roleId === role.id)
      .map((rp) => ({
        permission: store.permissions.find((p) => p.id === rp.permissionId)!,
      })),
    _count: {
      assignments: store.userRoleAssignments.filter((a) => a.roleId === role.id)
        .length,
    },
  });

  const buildTx = (): Record<string, unknown> => ({
    user: {
      findUnique: vi.fn(
        ({ where }: { where: { id: string } }) =>
          store.users.find((u) => u.id === where.id) ?? null
      ),
    },
    permission: {
      findMany: vi.fn(
        ({ where }: { where?: { code?: { in: string[] } } } = {}) => {
          if (!where?.code) return store.permissions;
          return store.permissions.filter((p) =>
            where.code!.in.includes(p.code)
          );
        }
      ),
    },
    accessRole: {
      findMany: vi.fn(
        ({
          where,
        }: {
          where: {
            accountRole?: Roles;
            isActive?: boolean;
            isSystem?: boolean;
            id?: { in: string[] };
          };
        }) =>
          store.accessRoles
            .filter(
              (r) =>
                (!where.accountRole || r.accountRole === where.accountRole) &&
                (where.isActive === undefined ||
                  r.isActive === where.isActive) &&
                (where.isSystem === undefined ||
                  r.isSystem === where.isSystem) &&
                (!where.id?.in || where.id.in.includes(r.id))
            )
            .map(formatRole)
      ),
      findUnique: vi.fn(
        ({
          where,
        }: {
          where: {
            id?: string;
            accountRole_name?: { accountRole: Roles; name: string };
          };
        }) => {
          const r = where.id
            ? store.accessRoles.find((row) => row.id === where.id)
            : where.accountRole_name
              ? store.accessRoles.find(
                  (row) =>
                    row.accountRole === where.accountRole_name!.accountRole &&
                    row.name === where.accountRole_name!.name
                )
              : undefined;
          return r ? formatRole(r) : null;
        }
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            name: string;
            accountRole: Roles;
            isSystem: boolean;
            isActive: boolean;
            description: string | null;
            permissions?: { create: Array<{ permissionId: string }> };
          };
        }) => {
          const role = {
            id: nextId(),
            name: data.name,
            accountRole: data.accountRole,
            isSystem: data.isSystem,
            isActive: data.isActive,
            description: data.description,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          store.accessRoles.push(role);
          if (data.permissions?.create) {
            for (const p of data.permissions.create) {
              store.rolePermissions.push({
                roleId: role.id,
                permissionId: p.permissionId,
              });
            }
          }
          return formatRole(role);
        }
      ),
      update: vi.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: {
            name?: string;
            description?: string | null;
            isActive?: boolean;
          };
        }) => {
          const role = store.accessRoles.find((r) => r.id === where.id)!;
          if (data.name !== undefined) role.name = data.name;
          if (data.description !== undefined)
            role.description = data.description;
          if (data.isActive !== undefined) role.isActive = data.isActive;
          role.updatedAt = new Date();
          return formatRole(role);
        }
      ),
    },
    rolePermission: {
      deleteMany: vi.fn(({ where }: { where: { roleId: string } }) => {
        store.rolePermissions = store.rolePermissions.filter(
          (rp) => rp.roleId !== where.roleId
        );
        return { count: 1 };
      }),
      createMany: vi.fn(
        ({
          data,
        }: {
          data: Array<{ roleId: string; permissionId: string }>;
        }) => {
          store.rolePermissions.push(...data);
          return { count: data.length };
        }
      ),
    },
    userRoleAssignment: {
      findMany: vi.fn(
        ({
          where,
        }: {
          where: {
            userId?: string;
            user?: { role: Roles };
            role?: {
              isActive?: boolean;
              accountRole?: Roles;
              permissions?: { some: { permission: { code: string } } };
            };
          };
        }) => {
          return store.userRoleAssignments
            .filter((a) => {
              if (where.userId && a.userId !== where.userId) return false;
              const user = store.users.find((u) => u.id === a.userId);
              if (where.user?.role && user?.role !== where.user.role)
                return false;
              const role = store.accessRoles.find((r) => r.id === a.roleId);
              if (!role) return false;
              if (
                where.role?.isActive !== undefined &&
                role.isActive !== where.role.isActive
              )
                return false;
              if (
                where.role?.accountRole &&
                role.accountRole !== where.role.accountRole
              )
                return false;
              if (where.role?.permissions?.some?.permission?.code) {
                const targetCode = where.role.permissions.some.permission.code;
                const hasPerm = store.rolePermissions.some((rp) => {
                  if (rp.roleId !== role.id) return false;
                  const perm = store.permissions.find(
                    (p) => p.id === rp.permissionId
                  );
                  return perm?.code === targetCode;
                });
                if (!hasPerm) return false;
              }
              return true;
            })
            .map((a) => {
              const role = store.accessRoles.find((r) => r.id === a.roleId)!;
              return {
                userId: a.userId,
                roleId: a.roleId,
                role: formatRole(role),
              };
            });
        }
      ),
      findUnique: vi.fn(
        ({
          where,
        }: {
          where: { userId_roleId: { userId: string; roleId: string } };
        }) =>
          store.userRoleAssignments.find(
            (a) =>
              a.userId === where.userId_roleId.userId &&
              a.roleId === where.userId_roleId.roleId
          ) ?? null
      ),
      create: vi.fn(
        ({ data }: { data: { userId: string; roleId: string } }) => {
          store.userRoleAssignments.push(data);
          return data;
        }
      ),
      createMany: vi.fn(
        ({ data }: { data: Array<{ userId: string; roleId: string }> }) => {
          store.userRoleAssignments.push(...data);
          return { count: data.length };
        }
      ),
      deleteMany: vi.fn(({ where }: { where: { userId: string } }) => {
        store.userRoleAssignments = store.userRoleAssignments.filter(
          (a) => a.userId !== where.userId
        );
        return { count: 1 };
      }),
      delete: vi.fn(
        ({
          where,
        }: {
          where: { userId_roleId: { userId: string; roleId: string } };
        }) => {
          store.userRoleAssignments = store.userRoleAssignments.filter(
            (a) =>
              !(
                a.userId === where.userId_roleId.userId &&
                a.roleId === where.userId_roleId.roleId
              )
          );
          return where.userId_roleId;
        }
      ),
    },
    property: {
      count: vi.fn(
        ({
          where,
        }: {
          where: { owner_id: string; recordState: RecordState };
        }) =>
          store.properties.filter(
            (p) =>
              p.owner_id === where.owner_id &&
              p.recordState === where.recordState
          ).length
      ),
    },
    room: {
      findMany: vi.fn(
        ({
          where,
          select,
        }: {
          where: { owner_id: string; recordState: RecordState };
          select?: { occupancies?: { where: { startsOn: { lte: Date } } } };
        }) =>
          store.rooms
            .filter(
              (r) =>
                r.owner_id === where.owner_id &&
                r.recordState === where.recordState
            )
            .map((r) => ({
              ...r,
              occupancies: store.occupancies.filter((o) => {
                if (o.roomId !== r.id) return false;
                const t = store.tenancies.find((x) => x.id === o.tenancyId);
                if (!t || t.status !== "ACTIVE") return false;
                const asOf = select?.occupancies?.where?.startsOn?.lte;
                if (asOf) {
                  return (
                    o.startsOn <= asOf && (o.endsOn === null || o.endsOn > asOf)
                  );
                }
                return true;
              }),
            }))
      ),
    },
    tenant: {
      findUnique: vi.fn(
        ({ where }: { where: { user_id: string } }) =>
          store.tenants.find((t) => t.user_id === where.user_id) ?? null
      ),
    },
    tenancy: {
      count: vi.fn(
        ({ where }: { where: { ownerId: string; status: TenancyStatus } }) =>
          store.tenancies.filter(
            (t) => t.ownerId === where.ownerId && t.status === where.status
          ).length
      ),
      findFirst: vi.fn(
        ({ where }: { where: { tenantId: string; status: TenancyStatus } }) =>
          store.tenancies.find(
            (t) => t.tenantId === where.tenantId && t.status === where.status
          ) ?? null
      ),
      findUnique: vi.fn(({ where }: { where: { id: string } }) => {
        const t = store.tenancies.find((row) => row.id === where.id);
        if (!t) return null;
        return {
          ...t,
          occupancies: store.occupancies
            .filter((o) => o.tenancyId === t.id && o.endsOn === null)
            .map((o) => {
              const room = store.rooms.find((r) => r.id === o.roomId)!;
              const property = store.properties.find(
                (p) => p.id === room.property_id
              )!;
              return {
                room: {
                  id: room.id,
                  number: room.number,
                  floor: room.floor,
                  property: {
                    id: property.id,
                    name: property.name,
                    addressLine1: property.addressLine1,
                    city: property.city,
                  },
                },
              };
            }),
          rentTerms: store.rentTerms.filter((rt) => rt.tenancyId === t.id),
          members: store.members
            .filter((m) => m.tenancyId === t.id)
            .map((m) => ({
              id: m.id,
              name: m.name,
              relationship: m.relationship,
              joinedOn: m.joinedOn,
              leftOn: m.leftOn,
            })),
          invoices: store.invoices
            .filter((inv) => inv.tenancyId === t.id && inv.status === "ISSUED")
            .map((inv) => ({
              items: store.invoiceItems
                .filter((i) => i.invoiceId === inv.id)
                .map((i) => ({
                  amount: i.amount,
                  paymentAllocations: store.paymentAllocations
                    .filter((a) => a.invoiceItemId === i.id)
                    .map((a) => ({ amount: a.amount })),
                })),
            })),
        };
      }),
    },
    invoice: {
      findMany: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancyId?: string;
            tenancy?: { ownerId: string };
            status?: InvoiceStatus;
            billingYear?: number;
            billingMonth?: number;
          };
        }) =>
          store.invoices
            .filter((inv) => {
              if (where.tenancyId && inv.tenancyId !== where.tenancyId)
                return false;
              if (where.tenancy?.ownerId) {
                const t = store.tenancies.find((x) => x.id === inv.tenancyId);
                if (!t || t.ownerId !== where.tenancy.ownerId) return false;
              }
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
            .map((inv) => ({
              ...inv,
              items: store.invoiceItems
                .filter((i) => i.invoiceId === inv.id)
                .map((i) => ({
                  ...i,
                  paymentAllocations: store.paymentAllocations
                    .filter((a) => a.invoiceItemId === i.id)
                    .map((a) => ({ amount: a.amount })),
                })),
            }))
      ),
      count: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancyId?: string;
            status?: InvoiceStatus;
            billingYear?: number;
            billingMonth?: number;
          };
        }) =>
          store.invoices.filter(
            (inv) =>
              (!where.tenancyId || inv.tenancyId === where.tenancyId) &&
              (!where.status || inv.status === where.status) &&
              (where.billingYear === undefined ||
                inv.billingYear === where.billingYear) &&
              (where.billingMonth === undefined ||
                inv.billingMonth === where.billingMonth)
          ).length
      ),
      findFirst: vi.fn(
        ({
          where,
        }: {
          where: { id: string; tenancyId: string; status: InvoiceStatus };
        }) => {
          const inv = store.invoices.find(
            (i) =>
              i.id === where.id &&
              i.tenancyId === where.tenancyId &&
              i.status === where.status
          );
          if (!inv) return null;
          return {
            ...inv,
            items: store.invoiceItems
              .filter((i) => i.invoiceId === inv.id)
              .map((i) => ({
                ...i,
                paymentAllocations: store.paymentAllocations
                  .filter((a) => a.invoiceItemId === i.id)
                  .map((a) => ({ amount: a.amount })),
              })),
          };
        }
      ),
    },
    payment: {
      findMany: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancyId?: string;
            tenancy?: { ownerId: string };
            paidOn?: { gte?: Date; lt?: Date; lte?: Date };
          };
        }) =>
          store.payments
            .filter((p) => {
              if (where.tenancyId && p.tenancyId !== where.tenancyId)
                return false;
              if (where.tenancy?.ownerId) {
                const t = store.tenancies.find((x) => x.id === p.tenancyId);
                if (!t || t.ownerId !== where.tenancy.ownerId) return false;
              }
              if (where.paidOn?.gte && p.paidOn < where.paidOn.gte)
                return false;
              if (where.paidOn?.lt && p.paidOn >= where.paidOn.lt) return false;
              if (where.paidOn?.lte && p.paidOn > where.paidOn.lte)
                return false;
              return true;
            })
            .map((p) => ({
              ...p,
              allocations: store.paymentAllocations
                .filter((a) => a.paymentId === p.id)
                .map((a) => {
                  const item = store.invoiceItems.find(
                    (i) => i.id === a.invoiceItemId
                  )!;
                  const inv = store.invoices.find(
                    (x) => x.id === item.invoiceId
                  )!;
                  return {
                    invoiceItemId: a.invoiceItemId,
                    amount: a.amount,
                    invoiceItem: {
                      invoiceId: inv.id,
                      invoice: { status: inv.status },
                    },
                  };
                }),
            }))
      ),
      count: vi.fn(
        ({ where }: { where: { tenancyId?: string } }) =>
          store.payments.filter(
            (p) => !where.tenancyId || p.tenancyId === where.tenancyId
          ).length
      ),
    },
    securityDeposit: {
      findMany: vi.fn(
        ({
          where,
        }: {
          where: {
            tenancy: { ownerId: string };
            status?: { not: DepositStatus };
          };
        }) =>
          store.deposits
            .filter((d) => {
              const t = store.tenancies.find((x) => x.id === d.tenancyId);
              if (!t || t.ownerId !== where.tenancy.ownerId) return false;
              if (where.status?.not && d.status === where.status.not)
                return false;
              return true;
            })
            .map((d) => ({
              ...d,
              transactions: store.depositTransactions.filter(
                (tx) => tx.depositId === d.id
              ),
              settlement:
                store.depositSettlements.find((s) => s.depositId === d.id) ??
                null,
            }))
      ),
      findFirst: vi.fn(({ where }: { where: { tenancyId: string } }) => {
        const d = store.deposits.find(
          (row) => row.tenancyId === where.tenancyId
        );
        if (!d) return null;
        return {
          ...d,
          transactions: store.depositTransactions.filter(
            (tx) => tx.depositId === d.id
          ),
          settlement:
            store.depositSettlements.find((s) => s.depositId === d.id) ?? null,
        };
      }),
    },
    auditLog: {
      findMany: vi.fn(
        ({
          where,
          skip = 0,
          take = 20,
        }: {
          where: {
            actorId?: string;
            entityType?: string;
            entityId?: string;
            action?: AuditAction;
            createdAt?: { gte?: Date; lt?: Date };
          };
          skip?: number;
          take?: number;
        }) =>
          store.auditLogs
            .filter((log) => {
              if (where.actorId && log.actorId !== where.actorId) return false;
              if (where.entityType && log.entityType !== where.entityType)
                return false;
              if (where.entityId && log.entityId !== where.entityId)
                return false;
              if (where.action && log.action !== where.action) return false;
              if (where.createdAt?.gte && log.createdAt < where.createdAt.gte)
                return false;
              if (where.createdAt?.lt && log.createdAt >= where.createdAt.lt)
                return false;
              return true;
            })
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(skip, skip + take)
      ),
      count: vi.fn(
        ({
          where,
        }: {
          where: {
            actorId?: string;
            entityType?: string;
            entityId?: string;
            action?: AuditAction;
            createdAt?: { gte?: Date; lt?: Date };
          };
        }) =>
          store.auditLogs.filter((log) => {
            if (where.actorId && log.actorId !== where.actorId) return false;
            if (where.entityType && log.entityType !== where.entityType)
              return false;
            if (where.entityId && log.entityId !== where.entityId) return false;
            if (where.action && log.action !== where.action) return false;
            if (where.createdAt?.gte && log.createdAt < where.createdAt.gte)
              return false;
            if (where.createdAt?.lt && log.createdAt >= where.createdAt.lt)
              return false;
            return true;
          }).length
      ),
      create: vi.fn(
        ({
          data,
        }: {
          data: {
            actorId: string | null;
            action: AuditAction;
            entityType: string;
            entityId: string | null;
            oldValues?: unknown;
            newValues?: unknown;
            reason: string | null;
          };
        }) => {
          const entry = {
            id: nextId(),
            actorId: data.actorId,
            action: data.action,
            entityType: data.entityType,
            entityId: data.entityId,
            oldValues: data.oldValues ?? null,
            newValues: data.newValues ?? null,
            reason: data.reason,
            createdAt: new Date(),
          };
          store.auditLogs.push(entry);
          return entry;
        }
      ),
    },
  });

  const prismaMock = {
    ...buildTx(),
    $transaction: vi.fn(
      async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
        const snapRoles = store.accessRoles.map((r) => ({ ...r }));
        const snapPerms = store.rolePermissions.map((rp) => ({ ...rp }));
        const snapAssigns = store.userRoleAssignments.map((a) => ({ ...a }));
        try {
          return await callback(buildTx());
        } catch (err) {
          store.accessRoles = snapRoles;
          store.rolePermissions = snapPerms;
          store.userRoleAssignments = snapAssigns;
          throw err;
        }
      }
    ),
  } as unknown as PrismaClient;

  const container = createContainer({
    envSource: {
      NODE_ENV: "test",
      JWT_SECRET: "module6-test-secret-with-plenty-of-characters-00",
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
    superAdmin1Token: sign(SUPER_ADMIN_1, "SUPER_ADMIN"),
    superAdmin2Token: sign(SUPER_ADMIN_2, "SUPER_ADMIN"),
    ownerAToken: sign(OWNER_A, "OWNER"),
    ownerBToken: sign(OWNER_B, "OWNER"),
    tenantAToken: sign(TENANT_USER_A, "TENANT"),
  };
};

describe("Module 6 — Tenant Portal, Audit Logs, Owner Dashboard & Super Admin RBAC", () => {
  it("serves tenant portal ISSUED bills, payments, deposit & room without PII leakage and revokes immediately after checkout", async () => {
    const { store, app, tenantAToken, ownerAToken } = createModule6Env();

    // Non-tenant cannot access tenant portal
    const ownerDenied = await request(app)
      .get("/api/v1/tenant/me/tenancy")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(ownerDenied.status).toBe(403);

    // Tenant sees active tenancy & room, excluding member Aadhaar/mobile/email PII
    const tenancyRes = await request(app)
      .get("/api/v1/tenant/me/tenancy")
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(tenancyRes.status).toBe(200);
    expect(tenancyRes.body.data.tenancy.currentRoom.roomNumber).toBe("101");
    expect(tenancyRes.body.data.tenancy.currentMonthlyRent).toBe("9000.00");
    expect(tenancyRes.body.data.tenancy.outstandingTotal).toBe("3750.00");
    const serializedTenancy = JSON.stringify(tenancyRes.body);
    expect(serializedTenancy).not.toContain("aadhaar");
    expect(serializedTenancy).not.toContain("9876543210");
    expect(serializedTenancy).not.toContain("rohan.secret@example.com");

    // Only ISSUED invoice visible (DRAFT and VOID hidden)
    const invListRes = await request(app)
      .get("/api/v1/tenant/me/invoices")
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(invListRes.status).toBe(200);
    expect(invListRes.body.data).toHaveLength(1);
    expect(invListRes.body.data[0].id).toBe(INV_ISSUED_ID);
    expect(invListRes.body.data[0].outstandingAmount).toBe("3750.00");

    const draftHidden = await request(app)
      .get(`/api/v1/tenant/me/invoices/${INV_DRAFT_ID}`)
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(draftHidden.status).toBe(404);

    const voidHidden = await request(app)
      .get(`/api/v1/tenant/me/invoices/${INV_VOID_ID}`)
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(voidHidden.status).toBe(404);

    // Own payments & deposit visible
    const payRes = await request(app)
      .get("/api/v1/tenant/me/payments")
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(payRes.status).toBe(200);
    expect(payRes.body.data).toHaveLength(1);
    expect(payRes.body.data[0].amount).toBe("6250.00");

    const depRes = await request(app)
      .get("/api/v1/tenant/me/deposit")
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(depRes.status).toBe(200);
    expect(depRes.body.data.deposit.heldBalance).toBe("18000.00");

    // Simulate checkout closing tenancy (even before portalEnabled flag checked)
    store.tenancies[0]!.status = "CHECKED_OUT";
    const afterCheckout = await request(app)
      .get("/api/v1/tenant/me/invoices")
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(afterCheckout.status).toBe(403);
  });

  it("enforces audit log owner scoping, platform-wide admin filtering, and sensitive data redaction", async () => {
    const { app, ownerAToken, superAdmin1Token, tenantAToken } =
      createModule6Env();

    // Tenant rejected
    const tenantDenied = await request(app)
      .get("/api/v1/audit-logs")
      .set("Authorization", `Bearer ${tenantAToken}`);
    expect(tenantDenied.status).toBe(403);

    // Owner cannot query another owner's actorId
    const crossOwner = await request(app)
      .get(`/api/v1/audit-logs?actorId=${OWNER_B}`)
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(crossOwner.status).toBe(403);

    // Owner sees only own logs, with sensitive values redacted
    const ownerLogs = await request(app)
      .get("/api/v1/audit-logs")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(ownerLogs.status).toBe(200);
    expect(ownerLogs.body.data).toHaveLength(1);
    expect(ownerLogs.body.data[0].actorId).toBe(OWNER_A);
    expect(ownerLogs.body.data[0].newValues.aadhaar_number).toBe("[REDACTED]");
    expect(ownerLogs.body.data[0].newValues.password).toBe("[REDACTED]");
    expect(ownerLogs.body.data[0].reason).toBe("token=[REDACTED]");

    // Super Admin views platform-wide logs with date & entity filters
    const adminAll = await request(app)
      .get("/api/v1/audit-logs?fromDate=2026-04-01&toDate=2026-04-05")
      .set("Authorization", `Bearer ${superAdmin1Token}`);
    expect(adminAll.status).toBe(200);
    expect(adminAll.body.data).toHaveLength(2);
  });

  it("aggregates owner dashboard metrics accurately without double-counting payments, transfers, voids, or deposits", async () => {
    const { app, ownerAToken, ownerBToken } = createModule6Env();

    const summaryRes = await request(app)
      .get("/api/v1/dashboard/summary?billingYear=2026&billingMonth=4")
      .set("Authorization", `Bearer ${ownerAToken}`);

    expect(summaryRes.status).toBe(200);
    const s = summaryRes.body.data.summary;
    expect(s.properties).toEqual({ active: 2, archived: 1 });
    expect(s.rooms).toEqual({ totalActive: 3, occupied: 2, vacant: 1 });
    expect(s.tenancies).toEqual({ active: 2 });
    expect(s.financials.monthlyBilledAmount).toBe("10000.00");
    expect(s.financials.monthlyCollectedAmount).toBe("6250.00");
    expect(s.financials.totalOutstandingAmount).toBe("3750.00");
    expect(s.financials.overdueReceivablesAmount).toBe("3750.00");
    expect(s.financials.overdueInvoiceCount).toBe(1);
    expect(s.financials.securityDepositsHeldAmount).toBe("18000.00");

    // Cross-owner isolation
    const isolated = await request(app)
      .get(`/api/v1/dashboard/summary?ownerId=${OWNER_A}`)
      .set("Authorization", `Bearer ${ownerBToken}`);
    expect(isolated.status).toBe(403);
  });

  it("manages custom RBAC roles safely, prevents privilege escalation, protects system roles & last active Super Admin, and revokes permissions immediately", async () => {
    const { store, app, superAdmin1Token, superAdmin2Token, ownerAToken } =
      createModule6Env();

    // Non-Super-Admin blocked
    const ownerBlocked = await request(app)
      .get("/api/v1/admin/roles")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(ownerBlocked.status).toBe(403);

    // Protect system roles
    const sysEdit = await request(app)
      .patch(`/api/v1/admin/roles/${ROLE_SYS_OWNER}`)
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({ name: "Renamed" });
    expect(sysEdit.status).toBe(409);

    const sysPermEdit = await request(app)
      .put(`/api/v1/admin/roles/${ROLE_SYS_TENANT}/permissions`)
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({ permissionCodes: [] });
    expect(sysPermEdit.status).toBe(409);

    // Privilege escalation blocked when creating OWNER/TENANT roles
    const escalateOwner = await request(app)
      .post("/api/v1/admin/roles")
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({
        name: "EscalatedOwner",
        accountRole: "OWNER",
        permissionCodes: ["rbac.manage"],
      });
    expect(escalateOwner.status).toBe(403);

    const escalateTenant = await request(app)
      .post("/api/v1/admin/roles")
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({
        name: "EscalatedTenant",
        accountRole: "TENANT",
        permissionCodes: ["invoice.create"],
      });
    expect(escalateTenant.status).toBe(403);

    // Create custom OWNER role with audit.read only
    const customOwnerRoleRes = await request(app)
      .post("/api/v1/admin/roles")
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({
        name: "AuditorOwner",
        accountRole: "OWNER",
        description: "Audit only custom role",
        permissionCodes: ["audit.read"],
      });
    expect(customOwnerRoleRes.status).toBe(201);
    const customOwnerRoleId = customOwnerRoleRes.body.data.role.id;

    // Category mismatch assignment rejected (cannot assign OWNER role to TENANT user)
    const mismatchAssign = await request(app)
      .post(`/api/v1/admin/users/${TENANT_USER_A}/roles`)
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({ roleId: customOwnerRoleId });
    expect(mismatchAssign.status).toBe(400);

    // Replace OWNER_A's roles with custom role, then revoke audit.read -> immediate 403
    const replaceOwnerRoles = await request(app)
      .put(`/api/v1/admin/users/${OWNER_A}/roles`)
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({ roleIds: [customOwnerRoleId] });
    expect(replaceOwnerRoles.status).toBe(200);
    expect(replaceOwnerRoles.body.data.userRoles.effectivePermissions).toEqual([
      "audit.read",
    ]);

    const canReadAudit = await request(app)
      .get("/api/v1/audit-logs")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(canReadAudit.status).toBe(200);

    // Replace custom role permissions removing audit.read -> outdated permission revoked immediately
    const stripAudit = await request(app)
      .put(`/api/v1/admin/roles/${customOwnerRoleId}/permissions`)
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({ permissionCodes: ["property.read"] });
    expect(stripAudit.status).toBe(200);

    const revokedAudit = await request(app)
      .get("/api/v1/audit-logs")
      .set("Authorization", `Bearer ${ownerAToken}`);
    expect(revokedAudit.status).toBe(403);

    // Last active Super Admin protection: cannot remove sole SUPER_ADMIN assignment
    const lastAdminBlocked = await request(app)
      .delete(`/api/v1/admin/users/${SUPER_ADMIN_1}/roles/${ROLE_SYS_ADMIN}`)
      .set("Authorization", `Bearer ${superAdmin1Token}`);
    expect(lastAdminBlocked.status).toBe(409);

    // Create custom SUPER_ADMIN role with only rbac.manage and assign to SUPER_ADMIN_2
    const subAdminRoleRes = await request(app)
      .post("/api/v1/admin/roles")
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({
        name: "RbacOfficer",
        accountRole: "SUPER_ADMIN",
        permissionCodes: ["rbac.manage"],
      });
    expect(subAdminRoleRes.status).toBe(201);
    const subAdminRoleId = subAdminRoleRes.body.data.role.id;

    const assignSecondAdmin = await request(app)
      .post(`/api/v1/admin/users/${SUPER_ADMIN_2}/roles`)
      .set("Authorization", `Bearer ${superAdmin1Token}`)
      .send({ roleId: subAdminRoleId });
    expect(assignSecondAdmin.status).toBe(201);

    // Sub-admin without subscription.verify cannot escalate a custom SUPER_ADMIN role to hold it
    const subAdminEscalate = await request(app)
      .post("/api/v1/admin/roles")
      .set("Authorization", `Bearer ${superAdmin2Token}`)
      .send({
        name: "UnauthorizedUpgrade",
        accountRole: "SUPER_ADMIN",
        permissionCodes: ["rbac.manage", "subscription.verify"],
      });
    expect(subAdminEscalate.status).toBe(403);

    // Now that SUPER_ADMIN_2 also holds rbac.manage, SUPER_ADMIN_1 assignment can be removed,
    // and then disabling the remaining RbacOfficer role is blocked (last active Super Admin)
    const removeFirstAdmin = await request(app)
      .delete(`/api/v1/admin/users/${SUPER_ADMIN_1}/roles/${ROLE_SYS_ADMIN}`)
      .set("Authorization", `Bearer ${superAdmin1Token}`);
    expect(removeFirstAdmin.status).toBe(200);

    const disableLastCustomAdminRole = await request(app)
      .post(`/api/v1/admin/roles/${subAdminRoleId}/disable`)
      .set("Authorization", `Bearer ${superAdmin2Token}`);
    expect(disableLastCustomAdminRole.status).toBe(409);

    // Verify RBAC actions were audited
    const rbacAudits = store.auditLogs.filter(
      (a) =>
        a.entityType === "ACCESS_ROLE" ||
        a.entityType === "ROLE_PERMISSION" ||
        a.entityType === "USER_ROLE_ASSIGNMENT"
    );
    expect(rbacAudits.length).toBeGreaterThanOrEqual(5);
  });
});
