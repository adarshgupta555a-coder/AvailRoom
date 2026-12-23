-- Set while a Platform Admin has suspended an owner account; NULL means active
ALTER TABLE "user" ADD COLUMN "suspendedAt" TIMESTAMPTZ(3);
