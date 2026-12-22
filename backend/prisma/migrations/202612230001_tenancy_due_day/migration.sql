-- Add optional per-tenancy monthly billing dueDay (1..28)
ALTER TABLE "tenancy" ADD COLUMN IF NOT EXISTS "dueDay" INTEGER;
