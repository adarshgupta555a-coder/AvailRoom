-- Add media URL columns on Property and Expense
ALTER TABLE "property" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "expense" ADD COLUMN IF NOT EXISTS "receiptImageUrl" TEXT;

-- Add composite performance indexes for Dashboard, Invoices, Occupancy, and Deposits
CREATE INDEX IF NOT EXISTS "occupancy_ownerId_startsOn_endsOn_idx" ON "occupancy"("ownerId", "startsOn", "endsOn");
CREATE INDEX IF NOT EXISTS "occupancy_roomId_endsOn_idx" ON "occupancy"("roomId", "endsOn");
CREATE INDEX IF NOT EXISTS "invoice_status_billingYear_billingMonth_idx" ON "invoice"("status", "billingYear", "billingMonth");
CREATE INDEX IF NOT EXISTS "invoice_tenancyId_status_idx" ON "invoice"("tenancyId", "status");
CREATE INDEX IF NOT EXISTS "security_deposit_status_idx" ON "security_deposit"("status");

-- Password reset tokens for forgot-password / reset-password flow
CREATE TABLE IF NOT EXISTS "password_reset_token" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "usedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_token_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "password_reset_token_tokenHash_key" ON "password_reset_token"("tokenHash");
CREATE INDEX IF NOT EXISTS "password_reset_token_userId_expiresAt_idx" ON "password_reset_token"("userId", "expiresAt");

DO $$ BEGIN
  ALTER TABLE "password_reset_token"
    ADD CONSTRAINT "password_reset_token_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
