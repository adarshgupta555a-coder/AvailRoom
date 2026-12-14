-- PostgreSQL-only integrity rules for the reviewed Avail Rent schema.
-- Apply in a CUSTOM Prisma migration AFTER Prisma creates the tables.
-- Check existing rows for violations before applying in a production database.
-- Prisma schema cannot directly express CHECK, EXCLUDE, or partial unique indexes.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Basic nonnegative/positive domain checks.
ALTER TABLE "plan" ADD CONSTRAINT plan_trial_days_nonnegative CHECK ("trialDays" >= 0);
ALTER TABLE "plan" ADD CONSTRAINT plan_grace_days_nonnegative CHECK ("graceDays" >= 0);
ALTER TABLE "plan" ADD CONSTRAINT plan_price_nonnegative CHECK ("price" IS NULL OR "price" >= 0);
ALTER TABLE "plan" ADD CONSTRAINT plan_property_limit_nonnegative CHECK ("propertyLimit" IS NULL OR "propertyLimit" >= 0);
ALTER TABLE "plan" ADD CONSTRAINT plan_room_limit_nonnegative CHECK ("roomLimit" IS NULL OR "roomLimit" >= 0);
ALTER TABLE "subscription" ADD CONSTRAINT subscription_valid_dates CHECK ("endsAt" IS NULL OR "endsAt" > "startsAt");
ALTER TABLE "subscription" ADD CONSTRAINT subscription_snapshot_nonnegative CHECK ("priceSnapshot" IS NULL OR "priceSnapshot" >= 0);
ALTER TABLE "subscription_payment" ADD CONSTRAINT subscription_payment_positive CHECK (amount > 0);
ALTER TABLE "subscription_payment" ADD CONSTRAINT subscription_verification_consistency CHECK (
  (status = 'VERIFIED' AND "verifiedById" IS NOT NULL AND "verifiedAt" IS NOT NULL AND "rejectionReason" IS NULL)
  OR (status = 'REJECTED' AND "rejectionReason" IS NOT NULL)
  OR (status = 'PENDING' AND "verifiedById" IS NULL AND "verifiedAt" IS NULL AND "rejectionReason" IS NULL)
);
ALTER TABLE "room" ADD CONSTRAINT room_capacity_positive CHECK ("maxResidents" IS NULL OR "maxResidents" > 0);
ALTER TABLE "room" ADD CONSTRAINT room_asked_rent_nonnegative CHECK ("asked_rent" IS NULL OR "asked_rent" >= 0);
ALTER TABLE "tenancy" ADD CONSTRAINT tenancy_valid_dates CHECK ("endsOn" IS NULL OR "endsOn" > "startsOn");
ALTER TABLE "tenant_member" ADD CONSTRAINT member_valid_dates CHECK ("leftOn" IS NULL OR "leftOn" > "joinedOn");
ALTER TABLE "occupancy" ADD CONSTRAINT occupancy_valid_dates CHECK ("endsOn" IS NULL OR "endsOn" > "startsOn");
ALTER TABLE "room_transfer" ADD CONSTRAINT transfer_different_rooms CHECK ("fromRoomId" <> "toRoomId");
ALTER TABLE "rent_term" ADD CONSTRAINT rent_term_valid_dates CHECK ("effectiveTo" IS NULL OR "effectiveTo" > "effectiveFrom");
ALTER TABLE "rent_term" ADD CONSTRAINT rent_term_rent_nonnegative CHECK ("monthlyRent" >= 0);
ALTER TABLE "property_electricity_rate" ADD CONSTRAINT electricity_rate_nonnegative CHECK ("unitRate" >= 0 AND "fixedCharge" >= 0);
ALTER TABLE "meter_reading" ADD CONSTRAINT meter_reading_nonnegative CHECK (reading >= 0);
ALTER TABLE "meter_reading" ADD CONSTRAINT reading_not_previous_itself CHECK ("previousReadingId" IS NULL OR "previousReadingId" <> id);
ALTER TABLE "room_utility_config" ADD CONSTRAINT utility_config_amounts_nonnegative CHECK (
  ("unitRate" IS NULL OR "unitRate" >= 0) AND ("fixedAmount" IS NULL OR "fixedAmount" >= 0)
);
ALTER TABLE "utility_charge" ADD CONSTRAINT utility_charge_amounts_nonnegative CHECK (
  amount >= 0 AND ("unitsConsumed" IS NULL OR "unitsConsumed" >= 0)
  AND ("unitRate" IS NULL OR "unitRate" >= 0)
);
ALTER TABLE "utility_charge" ADD CONSTRAINT utility_charge_valid_month CHECK ("billingMonth" BETWEEN 1 AND 12);
ALTER TABLE "invoice" ADD CONSTRAINT invoice_valid_month CHECK ("billingMonth" BETWEEN 1 AND 12);
ALTER TABLE "invoice" ADD CONSTRAINT invoice_valid_year CHECK ("billingYear" BETWEEN 2000 AND 2200);
ALTER TABLE "invoice" ADD CONSTRAINT invoice_valid_dates CHECK ("dueDate" >= "issueDate");
ALTER TABLE "invoice" ADD CONSTRAINT invoice_total_nonnegative CHECK ("totalAmount" >= 0);
ALTER TABLE "invoice_item" ADD CONSTRAINT invoice_item_nonnegative CHECK (amount >= 0);
ALTER TABLE "payment" ADD CONSTRAINT payment_positive CHECK (amount > 0);
ALTER TABLE "payment_allocation" ADD CONSTRAINT allocation_positive CHECK (amount > 0);
ALTER TABLE "deposit_transaction" ADD CONSTRAINT deposit_transaction_positive CHECK (amount > 0);
ALTER TABLE "deposit_settlement" ADD CONSTRAINT deposit_settlement_nonnegative CHECK (
  "totalReceived" >= 0 AND "totalDeducted" >= 0
  AND "totalAdjusted" >= 0 AND "totalRefunded" >= 0
);
ALTER TABLE "tenancy_checkout" ADD CONSTRAINT checkout_pending_nonnegative CHECK ("pendingAmountSnapshot" >= 0);

-- Periods are [start, end): checkout/transfer day can begin another occupancy.
-- A tenancy cannot occupy two rooms at once; an exclusive room cannot hold two tenancies.
ALTER TABLE "occupancy" ADD CONSTRAINT occupancy_no_room_overlap
  EXCLUDE USING gist ("roomId" WITH =, daterange("startsOn", "endsOn", '[)') WITH &&);
ALTER TABLE "occupancy" ADD CONSTRAINT occupancy_no_tenancy_overlap
  EXCLUDE USING gist ("tenancyId" WITH =, daterange("startsOn", "endsOn", '[)') WITH &&);
ALTER TABLE "rent_term" ADD CONSTRAINT rent_term_no_overlap
  EXCLUDE USING gist ("tenancyId" WITH =, daterange("effectiveFrom", "effectiveTo", '[)') WITH &&);

-- Only one currently active/trial/grace subscription per owner.
CREATE UNIQUE INDEX subscription_one_live_per_owner
  ON "subscription" ("ownerId") WHERE state IN ('TRIAL', 'ACTIVE', 'GRACE');

-- Payment reference deduplication: only enforce when provider/method really guarantees
-- uniqueness within an owner. CASH/OTHER references may not be globally unique.
CREATE UNIQUE INDEX subscription_payment_reference_unique_for_upi_bank
  ON "subscription_payment" ("ownerId", method, reference)
  WHERE reference IS NOT NULL AND method IN ('UPI', 'BANK_TRANSFER');

-- Important transaction-level invariants NOT enforced by the above CHECK constraints:
-- (1) PaymentAllocation.payment.tenancyId must equal InvoiceItem.invoice.tenancyId.
-- (2) SUM(allocations per payment) <= payment.amount.
-- (3) SUM(valid allocations per invoice item) <= invoice_item.amount.
-- (4) All links in a UtilityCharge must describe the same room/utility/owner/tenancy.
-- (5) MeterReading.previousReadingId must have the same room + utility type and earlier time.
-- (6) Tenancy dates, group-member dates and Occupancy dates must be mutually consistent.
-- (7) Auth roles (OWNER/TENANT/SUPER_ADMIN) must match accountRole and resource scope.
-- Enforce these inside serialized transactions, optionally with DEFERRABLE triggers.
