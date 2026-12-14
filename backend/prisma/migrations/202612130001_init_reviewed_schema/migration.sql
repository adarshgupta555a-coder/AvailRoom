-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Roles" AS ENUM ('SUPER_ADMIN', 'OWNER', 'TENANT');

-- CreateEnum
CREATE TYPE "RecordState" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PlanTier" AS ENUM ('FREE', 'PAID');

-- CreateEnum
CREATE TYPE "SubscriptionState" AS ENUM ('SCHEDULED', 'TRIAL', 'ACTIVE', 'GRACE', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'OTHER');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'VOID');

-- CreateEnum
CREATE TYPE "InvoiceItemType" AS ENUM ('RENT', 'ELECTRICITY', 'WATER', 'LATE_FEE', 'OTHER');

-- CreateEnum
CREATE TYPE "DepositTransactionType" AS ENUM ('RECEIVED', 'DEDUCTION', 'RENT_ADJUSTMENT', 'REFUND');

-- CreateEnum
CREATE TYPE "DepositStatus" AS ENUM ('HELD', 'PARTIALLY_SETTLED', 'SETTLED');

-- CreateEnum
CREATE TYPE "UtilityType" AS ENUM ('ELECTRICITY', 'WATER');

-- CreateEnum
CREATE TYPE "UtilityBillingMode" AS ENUM ('DISABLED', 'METERED', 'FIXED', 'MANUAL');

-- CreateEnum
CREATE TYPE "SubscriptionPaymentStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "BillingInterval" AS ENUM ('MONTHLY', 'QUARTERLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "TenancyStatus" AS ENUM ('ACTIVE', 'CHECKED_OUT', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'VIEW', 'APPROVE', 'REJECT', 'REVERSE', 'LOGIN', 'LOGOUT');

-- CreateTable
CREATE TABLE "user" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "mobile_no" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Roles" NOT NULL,
    "address" TEXT,
    "dateOfBirth" DATE,
    "birthYear" INTEGER,
    "gender" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "accountRole" "Roles" NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "user_role_assignment" (
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_role_assignment_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "plan" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tier" "PlanTier" NOT NULL,
    "billingInterval" "BillingInterval",
    "price" DECIMAL(14,2),
    "propertyLimit" INTEGER,
    "roomLimit" INTEGER,
    "trialDays" INTEGER NOT NULL DEFAULT 0,
    "graceDays" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "state" "SubscriptionState" NOT NULL DEFAULT 'SCHEDULED',
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3),
    "trialEndsAt" TIMESTAMPTZ(3),
    "graceEndsAt" TIMESTAMPTZ(3),
    "priceSnapshot" DECIMAL(14,2),
    "propertyLimitSnapshot" INTEGER,
    "roomLimitSnapshot" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_payment" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "requestedPlanId" UUID NOT NULL,
    "subscriptionId" UUID,
    "amount" DECIMAL(14,2) NOT NULL,
    "paidOn" DATE NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "reference" TEXT,
    "status" "SubscriptionPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedById" UUID,
    "verifiedAt" TIMESTAMPTZ(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postalCode" TEXT,
    "recordState" "RecordState" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "property_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "room" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "property_id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "floor" TEXT,
    "maxResidents" INTEGER,
    "asked_rent" DECIMAL(14,2),
    "image_of_room" TEXT,
    "isAc" BOOLEAN NOT NULL DEFAULT false,
    "attachedBathroom" BOOLEAN NOT NULL DEFAULT false,
    "isFurnished" BOOLEAN NOT NULL DEFAULT false,
    "recordState" "RecordState" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "room_owner_user_id" UUID NOT NULL,
    "portalEnabled" BOOLEAN NOT NULL DEFAULT false,
    "recordState" "RecordState" NOT NULL DEFAULT 'ACTIVE',
    "aadhaar_address" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenancy" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE,
    "status" "TenancyStatus" NOT NULL DEFAULT 'ACTIVE',
    "checkedOutAt" TIMESTAMPTZ(3),
    "checkoutReason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tenancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_member" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" TEXT,
    "email" TEXT,
    "address" TEXT,
    "dateOfBirth" DATE,
    "birthYear" INTEGER,
    "gender" TEXT,
    "aadhaarAddress" TEXT,
    "relationship" TEXT,
    "joinedOn" DATE NOT NULL,
    "leftOn" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tenant_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "occupancy" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE,

    CONSTRAINT "occupancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "room_transfer" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "fromRoomId" UUID NOT NULL,
    "toRoomId" UUID NOT NULL,
    "transferOn" DATE NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rent_term" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "monthlyRent" DECIMAL(14,2) NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rent_term_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_electricity_rate" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "propertyId" UUID NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "unitRate" DECIMAL(12,4) NOT NULL,
    "fixedCharge" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "property_electricity_rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meter_reading" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "utilityType" "UtilityType" NOT NULL,
    "previousReadingId" UUID,
    "readAt" TIMESTAMPTZ(3) NOT NULL,
    "reading" DECIMAL(14,3) NOT NULL,
    "recordedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meter_reading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "room_utility_config" (
    "id" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "utilityType" "UtilityType" NOT NULL,
    "billingMode" "UtilityBillingMode" NOT NULL DEFAULT 'DISABLED',
    "unitRate" DECIMAL(12,4),
    "fixedAmount" DECIMAL(14,2),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "room_utility_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "utility_charge" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "utilityConfigId" UUID NOT NULL,
    "utilityType" "UtilityType" NOT NULL,
    "billingYear" INTEGER NOT NULL,
    "billingMonth" INTEGER NOT NULL,
    "billingMode" "UtilityBillingMode" NOT NULL,
    "previousReading" DECIMAL(14,3),
    "currentReading" DECIMAL(14,3),
    "unitsConsumed" DECIMAL(14,3),
    "unitRate" DECIMAL(12,4),
    "amount" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "utility_charge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "billingMonth" INTEGER NOT NULL,
    "billingYear" INTEGER NOT NULL,
    "issueDate" DATE NOT NULL,
    "dueDate" DATE NOT NULL,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_item" (
    "id" UUID NOT NULL,
    "invoiceId" UUID NOT NULL,
    "type" "InvoiceItemType" NOT NULL,
    "description" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "paidOn" DATE NOT NULL,
    "reference" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocation" (
    "paymentId" UUID NOT NULL,
    "invoiceItemId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_allocation_pkey" PRIMARY KEY ("paymentId","invoiceItemId")
);

-- CreateTable
CREATE TABLE "security_deposit" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "status" "DepositStatus" NOT NULL DEFAULT 'HELD',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "security_deposit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deposit_transaction" (
    "id" UUID NOT NULL,
    "depositId" UUID NOT NULL,
    "type" "DepositTransactionType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deposit_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deposit_settlement" (
    "id" UUID NOT NULL,
    "depositId" UUID NOT NULL,
    "settledOn" DATE NOT NULL,
    "totalReceived" DECIMAL(14,2) NOT NULL,
    "totalDeducted" DECIMAL(14,2) NOT NULL,
    "totalAdjusted" DECIMAL(14,2) NOT NULL,
    "totalRefunded" DECIMAL(14,2) NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deposit_settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenancy_checkout" (
    "id" UUID NOT NULL,
    "tenancyId" UUID NOT NULL,
    "checkoutDate" DATE NOT NULL,
    "pendingAmountSnapshot" DECIMAL(14,2) NOT NULL,
    "reason" TEXT,
    "processedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenancy_checkout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" "AuditAction" NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "oldValues" JSONB,
    "newValues" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "user_mobile_no_key" ON "user"("mobile_no");

-- CreateIndex
CREATE UNIQUE INDEX "role_accountRole_name_key" ON "role"("accountRole", "name");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "permissions_module_idx" ON "permissions"("module");

-- CreateIndex
CREATE INDEX "role_permissions_permissionId_idx" ON "role_permissions"("permissionId");

-- CreateIndex
CREATE INDEX "user_role_assignment_roleId_idx" ON "user_role_assignment"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "plan_code_key" ON "plan"("code");

-- CreateIndex
CREATE INDEX "subscription_ownerId_state_idx" ON "subscription"("ownerId", "state");

-- CreateIndex
CREATE INDEX "subscription_planId_idx" ON "subscription"("planId");

-- CreateIndex
CREATE INDEX "subscription_payment_ownerId_status_idx" ON "subscription_payment"("ownerId", "status");

-- CreateIndex
CREATE INDEX "subscription_payment_requestedPlanId_idx" ON "subscription_payment"("requestedPlanId");

-- CreateIndex
CREATE INDEX "subscription_payment_subscriptionId_idx" ON "subscription_payment"("subscriptionId");

-- CreateIndex
CREATE INDEX "subscription_payment_verifiedById_idx" ON "subscription_payment"("verifiedById");

-- CreateIndex
CREATE INDEX "property_owner_id_recordState_idx" ON "property"("owner_id", "recordState");

-- CreateIndex
CREATE UNIQUE INDEX "property_id_owner_id_key" ON "property"("id", "owner_id");

-- CreateIndex
CREATE INDEX "room_owner_id_recordState_idx" ON "room"("owner_id", "recordState");

-- CreateIndex
CREATE UNIQUE INDEX "room_property_id_number_key" ON "room"("property_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "room_id_owner_id_key" ON "room"("id", "owner_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_user_id_key" ON "tenant"("user_id");

-- CreateIndex
CREATE INDEX "tenant_room_owner_user_id_recordState_idx" ON "tenant"("room_owner_user_id", "recordState");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_id_room_owner_user_id_key" ON "tenant"("id", "room_owner_user_id");

-- CreateIndex
CREATE INDEX "tenancy_tenantId_status_idx" ON "tenancy"("tenantId", "status");

-- CreateIndex
CREATE INDEX "tenancy_ownerId_status_idx" ON "tenancy"("ownerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "tenancy_id_ownerId_key" ON "tenancy"("id", "ownerId");

-- CreateIndex
CREATE INDEX "tenant_member_tenancyId_joinedOn_idx" ON "tenant_member"("tenancyId", "joinedOn");

-- CreateIndex
CREATE INDEX "occupancy_tenancyId_startsOn_idx" ON "occupancy"("tenancyId", "startsOn");

-- CreateIndex
CREATE INDEX "occupancy_roomId_startsOn_idx" ON "occupancy"("roomId", "startsOn");

-- CreateIndex
CREATE INDEX "room_transfer_ownerId_idx" ON "room_transfer"("ownerId");

-- CreateIndex
CREATE INDEX "room_transfer_fromRoomId_transferOn_idx" ON "room_transfer"("fromRoomId", "transferOn");

-- CreateIndex
CREATE INDEX "room_transfer_toRoomId_transferOn_idx" ON "room_transfer"("toRoomId", "transferOn");

-- CreateIndex
CREATE UNIQUE INDEX "room_transfer_tenancyId_transferOn_key" ON "room_transfer"("tenancyId", "transferOn");

-- CreateIndex
CREATE UNIQUE INDEX "rent_term_tenancyId_effectiveFrom_key" ON "rent_term"("tenancyId", "effectiveFrom");

-- CreateIndex
CREATE INDEX "property_electricity_rate_ownerId_idx" ON "property_electricity_rate"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "property_electricity_rate_propertyId_effectiveFrom_key" ON "property_electricity_rate"("propertyId", "effectiveFrom");

-- CreateIndex
CREATE INDEX "meter_reading_previousReadingId_idx" ON "meter_reading"("previousReadingId");

-- CreateIndex
CREATE INDEX "meter_reading_recordedById_idx" ON "meter_reading"("recordedById");

-- CreateIndex
CREATE UNIQUE INDEX "meter_reading_roomId_utilityType_readAt_key" ON "meter_reading"("roomId", "utilityType", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "room_utility_config_roomId_utilityType_key" ON "room_utility_config"("roomId", "utilityType");

-- CreateIndex
CREATE UNIQUE INDEX "room_utility_config_id_roomId_utilityType_key" ON "room_utility_config"("id", "roomId", "utilityType");

-- CreateIndex
CREATE INDEX "utility_charge_tenancyId_billingYear_billingMonth_idx" ON "utility_charge"("tenancyId", "billingYear", "billingMonth");

-- CreateIndex
CREATE INDEX "utility_charge_roomId_utilityType_billingYear_billingMonth_idx" ON "utility_charge"("roomId", "utilityType", "billingYear", "billingMonth");

-- CreateIndex
CREATE INDEX "utility_charge_utilityConfigId_idx" ON "utility_charge"("utilityConfigId");

-- CreateIndex
CREATE INDEX "invoice_dueDate_status_idx" ON "invoice"("dueDate", "status");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_tenancyId_billingYear_billingMonth_key" ON "invoice"("tenancyId", "billingYear", "billingMonth");

-- CreateIndex
CREATE INDEX "invoice_item_invoiceId_idx" ON "invoice_item"("invoiceId");

-- CreateIndex
CREATE INDEX "payment_tenancyId_paidOn_idx" ON "payment"("tenancyId", "paidOn");

-- CreateIndex
CREATE INDEX "payment_allocation_invoiceItemId_idx" ON "payment_allocation"("invoiceItemId");

-- CreateIndex
CREATE UNIQUE INDEX "security_deposit_tenancyId_key" ON "security_deposit"("tenancyId");

-- CreateIndex
CREATE INDEX "deposit_transaction_depositId_createdAt_idx" ON "deposit_transaction"("depositId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "deposit_settlement_depositId_key" ON "deposit_settlement"("depositId");

-- CreateIndex
CREATE UNIQUE INDEX "tenancy_checkout_tenancyId_key" ON "tenancy_checkout"("tenancyId");

-- CreateIndex
CREATE INDEX "tenancy_checkout_processedById_idx" ON "tenancy_checkout"("processedById");

-- CreateIndex
CREATE INDEX "audit_log_actorId_createdAt_idx" ON "audit_log"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_log_entityType_entityId_createdAt_idx" ON "audit_log"("entityType", "entityId", "createdAt");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignment" ADD CONSTRAINT "user_role_assignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignment" ADD CONSTRAINT "user_role_assignment_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_requestedPlanId_fkey" FOREIGN KEY ("requestedPlanId") REFERENCES "plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property" ADD CONSTRAINT "property_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room" ADD CONSTRAINT "room_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room" ADD CONSTRAINT "room_property_id_owner_id_fkey" FOREIGN KEY ("property_id", "owner_id") REFERENCES "property"("id", "owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant" ADD CONSTRAINT "tenant_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant" ADD CONSTRAINT "tenant_room_owner_user_id_fkey" FOREIGN KEY ("room_owner_user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenancy" ADD CONSTRAINT "tenancy_tenantId_ownerId_fkey" FOREIGN KEY ("tenantId", "ownerId") REFERENCES "tenant"("id", "room_owner_user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_member" ADD CONSTRAINT "tenant_member_tenancyId_fkey" FOREIGN KEY ("tenancyId") REFERENCES "tenancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "occupancy" ADD CONSTRAINT "occupancy_tenancyId_ownerId_fkey" FOREIGN KEY ("tenancyId", "ownerId") REFERENCES "tenancy"("id", "ownerId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "occupancy" ADD CONSTRAINT "occupancy_roomId_ownerId_fkey" FOREIGN KEY ("roomId", "ownerId") REFERENCES "room"("id", "owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_transfer" ADD CONSTRAINT "room_transfer_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_transfer" ADD CONSTRAINT "room_transfer_tenancyId_ownerId_fkey" FOREIGN KEY ("tenancyId", "ownerId") REFERENCES "tenancy"("id", "ownerId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_transfer" ADD CONSTRAINT "room_transfer_fromRoomId_ownerId_fkey" FOREIGN KEY ("fromRoomId", "ownerId") REFERENCES "room"("id", "owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_transfer" ADD CONSTRAINT "room_transfer_toRoomId_ownerId_fkey" FOREIGN KEY ("toRoomId", "ownerId") REFERENCES "room"("id", "owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rent_term" ADD CONSTRAINT "rent_term_tenancyId_fkey" FOREIGN KEY ("tenancyId") REFERENCES "tenancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_electricity_rate" ADD CONSTRAINT "property_electricity_rate_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_electricity_rate" ADD CONSTRAINT "property_electricity_rate_propertyId_ownerId_fkey" FOREIGN KEY ("propertyId", "ownerId") REFERENCES "property"("id", "owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meter_reading" ADD CONSTRAINT "meter_reading_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meter_reading" ADD CONSTRAINT "meter_reading_roomId_ownerId_fkey" FOREIGN KEY ("roomId", "ownerId") REFERENCES "room"("id", "owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meter_reading" ADD CONSTRAINT "meter_reading_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meter_reading" ADD CONSTRAINT "meter_reading_previousReadingId_fkey" FOREIGN KEY ("previousReadingId") REFERENCES "meter_reading"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_utility_config" ADD CONSTRAINT "room_utility_config_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "utility_charge" ADD CONSTRAINT "utility_charge_tenancyId_ownerId_fkey" FOREIGN KEY ("tenancyId", "ownerId") REFERENCES "tenancy"("id", "ownerId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "utility_charge" ADD CONSTRAINT "utility_charge_roomId_ownerId_fkey" FOREIGN KEY ("roomId", "ownerId") REFERENCES "room"("id", "owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "utility_charge" ADD CONSTRAINT "utility_charge_utilityConfigId_roomId_utilityType_fkey" FOREIGN KEY ("utilityConfigId", "roomId", "utilityType") REFERENCES "room_utility_config"("id", "roomId", "utilityType") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_tenancyId_fkey" FOREIGN KEY ("tenancyId") REFERENCES "tenancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_item" ADD CONSTRAINT "invoice_item_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_tenancyId_fkey" FOREIGN KEY ("tenancyId") REFERENCES "tenancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_invoiceItemId_fkey" FOREIGN KEY ("invoiceItemId") REFERENCES "invoice_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_deposit" ADD CONSTRAINT "security_deposit_tenancyId_fkey" FOREIGN KEY ("tenancyId") REFERENCES "tenancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposit_transaction" ADD CONSTRAINT "deposit_transaction_depositId_fkey" FOREIGN KEY ("depositId") REFERENCES "security_deposit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposit_settlement" ADD CONSTRAINT "deposit_settlement_depositId_fkey" FOREIGN KEY ("depositId") REFERENCES "security_deposit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenancy_checkout" ADD CONSTRAINT "tenancy_checkout_tenancyId_fkey" FOREIGN KEY ("tenancyId") REFERENCES "tenancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenancy_checkout" ADD CONSTRAINT "tenancy_checkout_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

