# Avail Rent — schema review

## What changed

1. Consistent UUIDs for IDs and corresponding FKs, including User, AccessRole, Property, Room and Tenant.
2. Added actual Prisma relations/FKs and inverse fields for roles, permission joins, owner/property/room, subscription payments/verification, meter readings, utilities, transfers, checkouts and audit actor.
3. `RolePermission`, `UserRoleAssignment`, `PaymentAllocation` use composite primary keys; `Invoice`, `Room`, `RentTerm`, `PropertyElectricityRate`, and `MeterReading` use appropriate composite unique constraints.
4. `Role` now models customizable roles (`name: String`, `accountRole`, `isSystem`, `isActive`); `User.role` is the top-level category. `ADMIN` was renamed to `OWNER`, as discussed previously. Data migrations must map existing values.
5. Removed obsolete `RentPayment` (use `Payment + PaymentAllocation`) and removed `Tenancy.monthlyRent` (use `RentTerm`).
6. **Chosen design**: kept `Occupancy` as the single source of current and historic room assignments. Removed duplicated `Tenancy.roomId`. `RoomTransfer` is the transfer event; transaction must atomically close/open occupancies.
7. Added `ownerId` on `Tenancy`, `Occupancy`, `RoomTransfer` and composite FKs to reduce accidental cross-owner links. Some links still require service checks.
8. Included previously discussed `RoomUtilityConfig` and `UtilityCharge` because the uploaded schema did not contain them. `MeterReading` covers ELECTRICITY and WATER.
9. Removed plaintext Aadhaar identifiers/image keys from Tenant/Member. Implement private-document storage with masking, retention and access controls in a separate identity-document module if required.
10. Added useful indexes for owner filtering, tenancy history, due invoices, allocations, and transfer lookups.

## Important limitations

- The corrected schema is a **proposed design**, not a safe drop-in migration. Changes to names/types, composite keys, relations and the room-assignment source of truth require a **data migration plan**. Back up data first.
- The attached PostgreSQL `constraints.sql` is intended for a custom SQL migration; Prisma schema alone cannot define `CHECK`, `EXCLUDE`, or partial unique indexes.
- The `occupancy_no_room_overlap` exclusion rule assumes **one exclusive tenancy group per room**. Do not use it for room sharing between independently billed groups without redesigning it.
- It is possible to keep only `Tenancy.roomId + RoomTransfer` instead of `Occupancy`, but do not keep both as two writable sources of current room assignment. This review follows the schema you uploaded, where `Occupancy` is present.
- `UtilityCharge` intentionally has no unique `[tenancyId, billingYear, billingMonth, utilityType]`: transfers may create multiple valid charges in the same month. Use explicit billing segments/charge source IDs and idempotency in a later refinement.
- `Invoice` unique `[tenancyId, billingYear, billingMonth]` supports one invoice per calendar month. If you need revised/reissued invoices or special one-off bills, extend with invoice kind/version before production.
- `PaymentAllocation` composite PK means one allocation row per payment/item pair. Refund/reversal needs an explicit, audited adjustment/reversal model. It is not yet implemented.
- `Tenant.user_id` is required in this design because you decided each PRIMARY tenant gets a login. If owner adds a tenant before inviting them, consider nullable `user_id` and invitation workflows.
- `Permission.code` is a server-implemented catalog, not arbitrary executable actions. Authorization, ownership checks and last-protected-super-admin safeguards must be enforced in services.
- The owner references are FKs to User but FK alone cannot guarantee the user has the OWNER account category. Enforce in service or trigger.
- `AuditLog.oldValues/newValues` must be redacted: never write passwords, Aadhaar, auth tokens or document images.
- `SubscriptionPayment` verification and reference policies are suggestions; verify how duplicate bank/UPI references occur in your actual provider before enforcing SQL uniqueness.

## Validation status

Static schema consistency checks completed; **Prisma CLI (`prisma validate`) and a real PostgreSQL migration were not run in this environment**. Before integration:

```bash
npx prisma validate
npx prisma format
npx prisma migrate dev --name schema_integrity_review
```

Prisma 7 expects the datasource URL in `prisma.config.ts`; reuse your project's existing config. Add `constraints.sql` to an appropriate **custom migration** instead of running it blindly on production.
