-- Safe incremental migration for Tenant and TenantMember Aadhaar fields.
ALTER TABLE "tenant"
  ADD COLUMN "aadhaar_image" TEXT,
  ADD COLUMN "aadhaar_number" TEXT,
  ADD COLUMN "is_aadhaar_verified" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "tenant_member"
  RENAME COLUMN "aadhaarAddress" TO "aadhaar_address";

ALTER TABLE "tenant_member"
  ADD COLUMN "aadhaar_image" TEXT,
  ADD COLUMN "aadhaar_number" TEXT,
  ADD COLUMN "is_aadhaar_verified" BOOLEAN NOT NULL DEFAULT false;
