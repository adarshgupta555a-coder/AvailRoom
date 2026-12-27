import "dotenv/config";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import argon2 from "argon2";
import {
  PrismaClient,
  type BillingInterval,
  type PlanTier,
  type Roles,
} from "../src/generated/prisma/client.js";

interface SeedPlan {
  code: string;
  name: string;
  tier: PlanTier;
  billingInterval: BillingInterval | null;
  propertyLimit: number | null;
  roomLimit: number | null;
  trialDays: number;
  graceDays: number;
}

interface SeedPermission {
  code: string;
  name: string;
  module: string;
}

const PLANS: readonly SeedPlan[] = [
  {
    code: "FREE",
    name: "Free Plan",
    tier: "FREE",
    billingInterval: null,
    propertyLimit: 1,
    roomLimit: 20,
    trialDays: 0,
    graceDays: 0,
  },
  {
    code: "PAID_MONTHLY",
    name: "Paid Monthly Plan",
    tier: "PAID",
    billingInterval: "MONTHLY",
    propertyLimit: null,
    roomLimit: null,
    trialDays: 30,
    graceDays: 7,
  },
  {
    code: "PAID_YEARLY",
    name: "Paid Yearly Plan",
    tier: "PAID",
    billingInterval: "YEARLY",
    propertyLimit: null,
    roomLimit: null,
    trialDays: 30,
    graceDays: 7,
  },
];

const PERMISSIONS: readonly SeedPermission[] = [
  { code: "property.read", name: "Read Properties", module: "property" },
  { code: "property.create", name: "Create Properties", module: "property" },
  { code: "property.update", name: "Update Properties", module: "property" },
  { code: "property.archive", name: "Archive Properties", module: "property" },

  { code: "room.read", name: "Read Rooms", module: "room" },
  { code: "room.create", name: "Create Rooms", module: "room" },
  { code: "room.update", name: "Update Rooms", module: "room" },
  { code: "room.archive", name: "Archive Rooms", module: "room" },

  { code: "tenancy.read", name: "Read Tenancies", module: "tenancy" },
  { code: "tenancy.create", name: "Create Tenancies", module: "tenancy" },
  { code: "tenancy.update", name: "Update Tenancies", module: "tenancy" },
  { code: "tenancy.transfer", name: "Transfer Room", module: "tenancy" },
  { code: "tenancy.checkout", name: "Checkout Tenancy", module: "tenancy" },

  { code: "member.read", name: "Read Members", module: "member" },
  { code: "member.create", name: "Add Members", module: "member" },
  { code: "member.update", name: "Update Members", module: "member" },
  { code: "member.leave", name: "Mark Member Left", module: "member" },

  { code: "invoice.read", name: "Read Invoices", module: "invoice" },
  { code: "invoice.create", name: "Create Draft Invoices", module: "invoice" },
  { code: "invoice.issue", name: "Issue Invoices", module: "invoice" },
  { code: "invoice.void", name: "Void Invoices", module: "invoice" },

  { code: "payment.read", name: "Read Payments", module: "payment" },
  { code: "payment.record", name: "Record Payments", module: "payment" },
  { code: "payment.reverse", name: "Reverse Payments", module: "payment" },

  { code: "deposit.read", name: "Read Deposits", module: "deposit" },
  { code: "deposit.receive", name: "Receive Deposits", module: "deposit" },
  { code: "deposit.settle", name: "Settle Deposits", module: "deposit" },

  { code: "utility.read", name: "Read Utilities", module: "utility" },
  { code: "utility.configure", name: "Configure Utilities", module: "utility" },
  { code: "utility.record", name: "Record Meter Readings", module: "utility" },

  {
    code: "subscription.read",
    name: "Read Subscriptions",
    module: "subscription",
  },
  {
    code: "subscription.submit",
    name: "Submit Subscription Payments",
    module: "subscription",
  },
  {
    code: "subscription.verify",
    name: "Verify Subscription Payments",
    module: "subscription",
  },

  { code: "rbac.manage", name: "Manage Roles & Permissions", module: "rbac" },
  { code: "audit.read", name: "Read Audit Logs", module: "audit" },
  {
    code: "tenant_portal.read_own_bills",
    name: "Read Own Portal Bills & Payments",
    module: "tenant_portal",
  },
  { code: "expense.read", name: "Read Expenses", module: "expense" },
  { code: "expense.create", name: "Create Expenses", module: "expense" },
  { code: "expense.update", name: "Update Expenses", module: "expense" },
  { code: "expense.void", name: "Void Expenses", module: "expense" },
  { code: "report.read", name: "Read Financial Reports", module: "report" },
  {
    code: "export.generate",
    name: "Generate PDF & Excel Exports",
    module: "export",
  },
  {
    code: "notification.read",
    name: "Read Own Notifications",
    module: "notification",
  },
  {
    code: "notification.manage",
    name: "Manage Notification Preferences & Devices",
    module: "notification",
  },
  {
    code: "jobs.manage",
    name: "Manage Background Jobs & Schedules",
    module: "job",
  },
  {
    code: "analytics.read",
    name: "Read Website Visitor Analytics",
    module: "analytics",
  },
];

const ROLE_PERMISSION_MAP: Record<Roles, readonly string[]> = {
  SUPER_ADMIN: PERMISSIONS.map((p) => p.code),
  OWNER: [
    "property.read",
    "property.create",
    "property.update",
    "property.archive",
    "room.read",
    "room.create",
    "room.update",
    "room.archive",
    "tenancy.read",
    "tenancy.create",
    "tenancy.update",
    "tenancy.transfer",
    "tenancy.checkout",
    "member.read",
    "member.create",
    "member.update",
    "member.leave",
    "invoice.read",
    "invoice.create",
    "invoice.issue",
    "invoice.void",
    "payment.read",
    "payment.record",
    "payment.reverse",
    "deposit.read",
    "deposit.receive",
    "deposit.settle",
    "utility.read",
    "utility.configure",
    "utility.record",
    "subscription.read",
    "subscription.submit",
    "audit.read",
    "expense.read",
    "expense.create",
    "expense.update",
    "expense.void",
    "report.read",
    "export.generate",
    "notification.read",
    "notification.manage",
  ],
  TENANT: [
    "tenant_portal.read_own_bills",
    "notification.read",
    "notification.manage",
  ],
};

const ROLE_DESCRIPTIONS: Record<Roles, string> = {
  SUPER_ADMIN: "System platform administrator with full governance access",
  OWNER: "Default property owner role",
  TENANT: "Default primary tenant portal role",
};

export const seedDatabase = async (prisma: PrismaClient): Promise<void> => {
  // 1. Seed subscription plans
  for (const plan of PLANS) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        tier: plan.tier,
        billingInterval: plan.billingInterval,
        propertyLimit: plan.propertyLimit,
        roomLimit: plan.roomLimit,
        trialDays: plan.trialDays,
        graceDays: plan.graceDays,
        isActive: true,
      },
      create: {
        code: plan.code,
        name: plan.name,
        tier: plan.tier,
        billingInterval: plan.billingInterval,
        price: null,
        propertyLimit: plan.propertyLimit,
        roomLimit: plan.roomLimit,
        trialDays: plan.trialDays,
        graceDays: plan.graceDays,
        isActive: true,
      },
    });
  }

  // 2. Seed permissions catalog
  const permissionIdByCode = new Map<string, string>();
  for (const perm of PERMISSIONS) {
    const saved = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, module: perm.module },
      create: perm,
    });
    permissionIdByCode.set(saved.code, saved.id);
  }

  // 3. Seed system AccessRoles and assign permissions
  const roleIdByCategory = new Map<Roles, string>();
  for (const accountRole of ["SUPER_ADMIN", "OWNER", "TENANT"] as const) {
    const role = await prisma.accessRole.upsert({
      where: {
        accountRole_name: {
          accountRole,
          name: accountRole,
        },
      },
      update: {
        isSystem: true,
        isActive: true,
        description: ROLE_DESCRIPTIONS[accountRole],
      },
      create: {
        name: accountRole,
        accountRole,
        isSystem: true,
        isActive: true,
        description: ROLE_DESCRIPTIONS[accountRole],
      },
    });
    roleIdByCategory.set(accountRole, role.id);

    const permissionCodes = ROLE_PERMISSION_MAP[accountRole];
    await prisma.rolePermission.createMany({
      data: permissionCodes
        .map((code) => {
          const permissionId = permissionIdByCode.get(code);
          return permissionId ? { roleId: role.id, permissionId } : null;
        })
        .filter(
          (item): item is { roleId: string; permissionId: string } =>
            item !== null
        ),
      skipDuplicates: true,
    });
  }

  // 4. Optional bootstrap SUPER_ADMIN user (only when explicit env credentials are set)
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const adminMobile = process.env.SEED_ADMIN_MOBILE?.trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const adminName =
    process.env.SEED_ADMIN_NAME?.trim() || "Platform Super Admin";

  if (adminEmail && adminMobile && adminPassword) {
    const passwordHash = await argon2.hash(adminPassword);
    const adminUser = await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        name: adminName,
        role: "SUPER_ADMIN",
      },
      create: {
        name: adminName,
        email: adminEmail,
        mobile_no: adminMobile,
        password: passwordHash,
        role: "SUPER_ADMIN",
      },
    });

    const superAdminRoleId = roleIdByCategory.get("SUPER_ADMIN");
    if (superAdminRoleId) {
      await prisma.userRoleAssignment.upsert({
        where: {
          userId_roleId: {
            userId: adminUser.id,
            roleId: superAdminRoleId,
          },
        },
        update: {},
        create: {
          userId: adminUser.id,
          roleId: superAdminRoleId,
        },
      });
    }
    console.log(`Seeded SUPER_ADMIN user: ${adminEmail}`);
  } else {
    console.log(
      "Skipped bootstrap SUPER_ADMIN user (set SEED_ADMIN_EMAIL, SEED_ADMIN_MOBILE, SEED_ADMIN_PASSWORD to create)"
    );
  }
};

const run = async (): Promise<void> => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is missing");
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    await seedDatabase(prisma);
    console.log("Database seed completed successfully");
  } finally {
    await prisma.$disconnect();
  }
};

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  run().catch((error) => {
    console.error("Database seed failed:", error);
    process.exit(1);
  });
}
