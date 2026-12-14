# Migration and deployment checklist

**Do not run on production blindly.** This is a proposed plan; the schema has not been validated using Prisma CLI or run against PostgreSQL in this environment.

## 1. Preflight

1. Take verified backup and document rollback point.
2. Inventory existing tables, real row counts, stale/null FK values, duplicate emails/mobile numbers, role categories, and historical room/tenant associations.
3. Decide if choosing `Occupancy` as source-of-truth is accepted. Prior alternative `Tenancy.roomId + RoomTransfer` is incompatible with this canonical version.
4. Plan conversion of existing string IDs to UUID; do not force-cast invalid strings without a mapping strategy.
5. Normalize role `ADMIN → OWNER`; map old Role/Permissions/RolePermissions to AccessRole/Permission/RolePermission and User.role.

## 2. Staged data migration

1. Add new tables/columns with nullable transitional fields where necessary.
2. Backfill User/Owner/Tenant FKs; validate one primary tenant login per Tenant and account-category rules.
3. Backfill Tenancy and date-effective RentTerm from old tenant rent; preserve provenance.
4. Reconstruct Occupancy from old room assignments and transfers; identify overlaps; resolve before exclusion rules.
5. Map old RentPayment/ShortPay/DueRemaining to invoice, payment and allocation records **only when source semantics are unambiguous**; reconcile totals before dropping old tables.
6. Populate utility types/configs/charges; recover meter-reading linkage and policy.
7. Backfill subscriptions and verified payment references; dedupe first.
8. Cut over application reads/writes, then remove redundant old columns/tables after reconciliation.

## 3. Apply constraints in order

- Run generated Prisma migration for declared tables/FKs/uniques first.
- Pre-query duplicates, negative values, overlapping ranges, false verified payments and multiple live subscriptions.
- Integrate `constraints.sql` in a **custom migration**; apply under controlled maintenance window. Some exclusion/index operations can lock tables.
- Run DB integrity queries and `EXPLAIN` on expected workloads. Confirm constraint names don't collide with previously deployed migration names.

## 4. Suggested commands (only after configuration/preflight)

```bash
npx prisma validate
npx prisma format
npx prisma migrate dev --create-only --name reviewed_schema
# Review generated migration and integrate vetted constraints.sql.
npx prisma migrate dev
npx prisma generate
```

Prisma 7 typically uses `prisma.config.ts` for datasource URL; this package does not include credentials or that config. Production deployment uses your established deploy process, not `migrate dev`.

## 5. Verification and rollback

- Compare financial ledger totals, pending dues, property/room counts and occupancy current state against pre-migration snapshot.
- Test all permissions with distinct owners and tenant identities; ensure no cross-owner exposure.
- Validate full and partial payment allocations, concurrent transfer conflicts and checkout auth revocation.
- Rollback is restoration/follow-forward plan, not simply undoing a destructive migration. Retain old records and mappings until acceptance.
