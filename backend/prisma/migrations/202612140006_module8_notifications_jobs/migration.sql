-- Module 8 safe incremental migration: Notifications, preferences, device tokens, and background job logs.
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL', 'PUSH');
CREATE TYPE "NotificationEventType" AS ENUM (
  'INVOICE_ISSUED',
  'PAYMENT_RECEIVED',
  'OVERDUE_REMINDER',
  'TENANT_CHECKOUT',
  'SUBSCRIPTION_EXPIRY',
  'PAYMENT_VERIFIED'
);
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'FAILED', 'SKIPPED');
CREATE TYPE "JobExecutionStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED');

CREATE TABLE "notification_preference" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
  "emailEnabled" BOOLEAN NOT NULL DEFAULT true,
  "pushEnabled" BOOLEAN NOT NULL DEFAULT true,
  "overdueReminderDays" INTEGER NOT NULL DEFAULT 3,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "notification_preference_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notification_preference_overdue_days_positive" CHECK ("overdueReminderDays" > 0)
);

CREATE UNIQUE INDEX "notification_preference_userId_key" ON "notification_preference"("userId");

ALTER TABLE "notification_preference"
  ADD CONSTRAINT "notification_preference_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "device_token" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "token" TEXT NOT NULL,
  "platform" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "device_token_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "device_token_token_key" ON "device_token"("token");
CREATE INDEX "device_token_userId_isActive_idx" ON "device_token"("userId", "isActive");

ALTER TABLE "device_token"
  ADD CONSTRAINT "device_token_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "notification" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "ownerId" UUID,
  "eventType" "NotificationEventType" NOT NULL,
  "channel" "NotificationChannel" NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "payload" JSONB,
  "idempotencyKey" TEXT NOT NULL,
  "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "readAt" TIMESTAMPTZ(3),
  "sentAt" TIMESTAMPTZ(3),
  "failureReason" TEXT,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "notification_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notification_attempts_nonnegative" CHECK (attempts >= 0)
);

CREATE UNIQUE INDEX "notification_idempotencyKey_key" ON "notification"("idempotencyKey");
CREATE INDEX "notification_userId_channel_createdAt_idx" ON "notification"("userId", "channel", "createdAt");
CREATE INDEX "notification_userId_readAt_idx" ON "notification"("userId", "readAt");
CREATE INDEX "notification_ownerId_createdAt_idx" ON "notification"("ownerId", "createdAt");

ALTER TABLE "notification"
  ADD CONSTRAINT "notification_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "job_execution_log" (
  "id" UUID NOT NULL,
  "jobName" TEXT NOT NULL,
  "jobKey" TEXT NOT NULL,
  "status" "JobExecutionStatus" NOT NULL DEFAULT 'RUNNING',
  "attempts" INTEGER NOT NULL DEFAULT 1,
  "summary" JSONB,
  "error" TEXT,
  "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMPTZ(3),

  CONSTRAINT "job_execution_log_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "job_execution_attempts_positive" CHECK (attempts > 0)
);

CREATE UNIQUE INDEX "job_execution_log_jobKey_key" ON "job_execution_log"("jobKey");
CREATE INDEX "job_execution_log_jobName_startedAt_idx" ON "job_execution_log"("jobName", "startedAt");
CREATE INDEX "job_execution_log_status_startedAt_idx" ON "job_execution_log"("status", "startedAt");
