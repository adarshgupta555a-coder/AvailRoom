-- Module 7 safe incremental migration: Payment reversals and owner expenses ledger.
CREATE TYPE "PaymentStatus" AS ENUM ('POSTED', 'REVERSED');
CREATE TYPE "ExpenseCategory" AS ENUM ('MAINTENANCE', 'REPAIRS', 'UTILITIES', 'SALARY', 'OTHER');
CREATE TYPE "ExpenseStatus" AS ENUM ('ACTIVE', 'VOID');

ALTER TABLE "payment"
  ADD COLUMN "status" "PaymentStatus" NOT NULL DEFAULT 'POSTED',
  ADD COLUMN "reversedAt" TIMESTAMPTZ(3),
  ADD COLUMN "reversedById" UUID,
  ADD COLUMN "reversalReason" TEXT;

ALTER TABLE "payment"
  ADD CONSTRAINT "payment_reversedById_fkey"
  FOREIGN KEY ("reversedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payment"
  ADD CONSTRAINT payment_reversal_consistency CHECK (
    (status = 'POSTED' AND "reversedAt" IS NULL AND "reversedById" IS NULL AND "reversalReason" IS NULL)
    OR (status = 'REVERSED' AND "reversedAt" IS NOT NULL AND "reversedById" IS NOT NULL AND "reversalReason" IS NOT NULL)
  );

CREATE INDEX "payment_tenancyId_status_paidOn_idx" ON "payment"("tenancyId", "status", "paidOn");

CREATE TABLE "expense" (
  "id" UUID NOT NULL,
  "ownerId" UUID NOT NULL,
  "propertyId" UUID,
  "category" "ExpenseCategory" NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "incurredOn" DATE NOT NULL,
  "paymentMethod" "PaymentMethod" NOT NULL,
  "description" TEXT,
  "reference" TEXT,
  "status" "ExpenseStatus" NOT NULL DEFAULT 'ACTIVE',
  "voidedAt" TIMESTAMPTZ(3),
  "voidedById" UUID,
  "voidReason" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "expense_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "expense_amount_positive" CHECK (amount > 0),
  CONSTRAINT "expense_void_consistency" CHECK (
    (status = 'ACTIVE' AND "voidedAt" IS NULL AND "voidedById" IS NULL AND "voidReason" IS NULL)
    OR (status = 'VOID' AND "voidedAt" IS NOT NULL AND "voidedById" IS NOT NULL AND "voidReason" IS NOT NULL)
  )
);

CREATE INDEX "expense_ownerId_status_incurredOn_idx" ON "expense"("ownerId", "status", "incurredOn");
CREATE INDEX "expense_propertyId_status_incurredOn_idx" ON "expense"("propertyId", "status", "incurredOn");

ALTER TABLE "expense"
  ADD CONSTRAINT "expense_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "expense"
  ADD CONSTRAINT "expense_propertyId_ownerId_fkey"
  FOREIGN KEY ("propertyId", "ownerId") REFERENCES "property"("id", "owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "expense"
  ADD CONSTRAINT "expense_voidedById_fkey"
  FOREIGN KEY ("voidedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
