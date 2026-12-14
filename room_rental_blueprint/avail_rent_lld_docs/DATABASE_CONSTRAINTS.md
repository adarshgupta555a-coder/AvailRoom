# Database integrity / keys / indexes

Source: reviewed `schema.prisma`, `constraints.sql`. This describes **declared** protections, not an executed migration.

## Primary and composite keys

| Table/model | Key |
|---|---|
| All standard entities | UUID single-field `id` primary key |
| RolePermission | composite PK `(roleId,permissionId)` |
| UserRoleAssignment | composite PK `(userId,roleId)` |
| PaymentAllocation | composite PK `(paymentId,invoiceItemId)` |

## Composite uniqueness / indexes

- AccessRole: unique `(accountRole,name)`; Permission: unique `code`.
- Property: unique `(id,owner_id)` to enable owner-aware FK.
- Room: unique `(property_id,number)` and `(id,owner_id)`.
- Tenant: unique `user_id`, `(id,room_owner_user_id)`.
- Tenancy: unique `(id,ownerId)`.
- RoomUtilityConfig: unique `(roomId,utilityType)` and `(id,roomId,utilityType)`.
- RentTerm: unique `(tenancyId,effectiveFrom)` **plus** date-range exclusion.
- PropertyElectricityRate: unique `(propertyId,effectiveFrom)`.
- MeterReading: unique `(roomId,utilityType,readAt)`.
- RoomTransfer: unique `(tenancyId,transferOn)`.
- Invoice: unique `(tenancyId,billingYear,billingMonth)`.
- SecurityDeposit: `tenancyId @unique`; DepositSettlement: `depositId @unique`; TenancyCheckout: `tenancyId @unique`.

Important query indexes are in `schema.prisma`, including tenancy status by owner, room/occupancy periods, invoice due date, payment history and audit actor/entity history. Avoid adding indexes blindly: measure real EXPLAIN plans after load testing.

## PostgreSQL-only SQL

`constraints.sql` adds numeric/date validation, `btree_gist` exclusion constraints for non-overlapping occupancy/rent terms, live-subscription partial unique, and targeted payment-reference deduplication. They must be placed into a **custom Prisma migration after tables exist**. Do not run twice without migration tracking.

## Constraints NOT covered by SQL

1. `SUM(PaymentAllocation.amount per Payment) ≤ Payment.amount`.
2. `SUM(valid allocations per InvoiceItem) ≤ InvoiceItem.amount`.
3. Allocation payment tenancy equals invoice-item invoice tenancy.
4. `Invoice.totalAmount = SUM(InvoiceItem.amount)`.
5. Utility charge amount matches readings/unit rate; transfer segmentation is complete.
6. `MeterReading.previousReadingId` belongs to same room/type and earlier read time.
7. Member count never exceeds room capacity during active occupancy.
8. Role assignment account category matches user; subscription owner is OWNER.
9. Deposit ledger balances and settlement totals are consistent.
10. Temporal membership, tenancy and occupancy dates are compatible.

These require transactional services or optional stronger triggers. Never call a schema 'fully validated' without Prisma validate + migration + invariant tests.

## Foreign-key delete behavior

Most financial, tenancy and inventory FKs use `onDelete: Restrict` to preserve history; `RolePermission` uses `onDelete: Cascade` from AccessRole; `AuditLog.actorId` uses `SetNull` if a user disappears. Legal retention and deletion policies still need dedicated design.
