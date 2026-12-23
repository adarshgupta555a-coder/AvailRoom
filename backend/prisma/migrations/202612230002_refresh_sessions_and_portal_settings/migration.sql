-- Revocable refresh-token sessions (one row per logged-in device)
CREATE TABLE "refresh_session" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "currentTokenId" UUID NOT NULL,
    "previousTokenId" UUID,
    "rotatedAt" TIMESTAMPTZ(3),
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_session_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "refresh_session_userId_expiresAt_idx" ON "refresh_session"("userId", "expiresAt");

ALTER TABLE "refresh_session"
  ADD CONSTRAINT "refresh_session_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Owner-controlled switches for what the tenant app shows
ALTER TABLE "tenancy" ADD COLUMN "portalShowOutstanding" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "tenancy" ADD COLUMN "portalShowDeposit" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "tenancy" ADD COLUMN "portalShowDueDates" BOOLEAN NOT NULL DEFAULT true;

-- NULL means "not chosen": tenants then inherit their owner's cadence, and owners use 3.
-- Stored 3s cannot be told apart from the old column default, so they become NULL.
ALTER TABLE "notification_preference" ALTER COLUMN "overdueReminderDays" DROP DEFAULT;
ALTER TABLE "notification_preference" ALTER COLUMN "overdueReminderDays" DROP NOT NULL;
UPDATE "notification_preference" SET "overdueReminderDays" = NULL WHERE "overdueReminderDays" = 3;
