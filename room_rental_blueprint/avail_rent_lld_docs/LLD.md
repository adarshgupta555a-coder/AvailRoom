# Avail Rent — Low-Level Design (LLD)

**Status:** proposed technical design aligned to the reviewed `schema.prisma` and `constraints.sql` (13 Dec 2026). **Not** an implemented backend or verified migration.

## 1. Scope and assumptions

Avail Rent is a multi-owner property-management SaaS supporting SUPER_ADMIN, OWNER and TENANT account categories. Only the **primary tenant** receives a tenant login; `TenantMember` describes non-login family/friends. One exclusive room is occupied by one tenancy group at a time. One tenancy can move rooms with no change to the tenancy ID. A single calendar-month invoice aggregates rent and optional utilities; allocation may target an individual invoice item. All monetary examples are INR. Period intervals are **[start, end)**, with `end` exclusive.

**Canonical room design:** `Occupancy`, not `Tenancy.roomId`, owns both current and historical room assignment. `RoomTransfer` records an event and is not a second mutable current-room pointer. This is the explicit choice made in the reviewed schema; it differs from an earlier simplified suggestion.

## 2. Logical architecture

```mermaid
flowchart TD
  UI[Flutter mobile app / role-specific UI] --> API[Authenticated API]
  API --> Auth[Auth & RBAC middleware]
  Auth --> Services[Domain services]
  Services --> Prisma[Prisma data access]
  Prisma --> PG[(PostgreSQL)]
  Services --> Audit[Audit event writer]
  Services --> Jobs[Idempotent scheduled billing / subscription jobs]
  Services -. optional, not modeled .-> PrivateDocs[Private document storage]
```

The API, jobs and document storage above are **proposed components**; the provided source establishes database models, not a specific server framework, queue or route implementation.

## 3. Data ownership and authorization

- `User.role` is the account category, not sufficient permission to authorize an operation.
- `UserRoleAssignment` (composite PK `userId,roleId`) maps `User` to `AccessRole`; `RolePermission` (composite PK `roleId,permissionId`) maps `AccessRole` to `Permission.code`.
- Check session validity, user category, role `isActive`, matching `AccessRole.accountRole`, permission, owner scope and resource invariants on each protected action.
- User-owned Property uses `owner_id`; Room→Property uses `(property_id, owner_id) → Property(id, owner_id)`; Tenancy→Tenant uses `(tenantId, ownerId)`; Occupancy→Room and Tenancy use composite owner-aware FKs.
- No owner can access another owner's property/tenancy/invoice. Tenant portal access must be scoped through `Tenant.user_id`, `portalEnabled`, currently authorized tenancy and status—not raw document visibility.
- The reviewed schema does **not** include a specific session table, invitation, permission-revocation version, role-protection flag or tenant-document model. See `OPEN_DECISIONS.md`.

## 4. Modules and important records

| Module | Models | Core invariants |
|---|---|---|
| Identity / RBAC | User, AccessRole, Permission, RolePermission, UserRoleAssignment | Category + permission + owner/tenant resource scope |
| SaaS plans | Plan, Subscription, SubscriptionPayment | Verified payments, one live subscription per owner (partial index) |
| Inventory | Property, Room | Unique `(property_id,number)`; owner-aware FK; positive capacity |
| Tenancy | Tenant, Tenancy, TenantMember, Occupancy, RoomTransfer, TenancyCheckout | One primary login; group members no login; exclusive room dates |
| Rent | RentTerm | Non-overlapping effective dates |
| Utilities | PropertyElectricityRate, MeterReading, RoomUtilityConfig, UtilityCharge | Meter type, rate snapshot, no incorrect double-billing |
| Collections | Invoice, InvoiceItem, Payment, PaymentAllocation | Invoice lifecycle distinct from collection status; per-item partial pay |
| Deposit | SecurityDeposit, DepositTransaction, DepositSettlement | One deposit ledger per tenancy; settlement reconciles |
| Audit | AuditLog | Immutable-ish server-written, redacted before/after data |

## 5. Write workflow: create tenancy

1. Authorize OWNER action and verify tenant belongs to same owner (`Tenant.room_owner_user_id`).
2. Require a valid primary-tenant `User` and confirm `User.role == TENANT` where the current schema requires `Tenant.user_id`.
3. Validate room ownership, active state and availability for the proposed dates; include primary tenant + active additional members in capacity.
4. Transaction: create `Tenancy`, initial `RentTerm`, first `Occupancy`, optional `TenantMember` records and optional `SecurityDeposit` ledger. Use serializable isolation / retry for concurrent room allocation.
5. Return tenancy ID, assigned room and effective dates. Do not create an invoice just from member insertion.

## 6. Write workflow: transfer tenancy

**Input:** tenancy ID, target room ID, `transferOn`, reason, and optional meter closing/opening readings.

1. Authorize, lock tenancy and relevant room availability records; ensure `Tenancy.status == ACTIVE`.
2. Resolve currently effective occupancy (old room) for `transferOn`. Verify target owner, archived state, availability and `maxResidents`.
3. Transaction: set old occupancy `endsOn = transferOn`; insert new `Occupancy(startsOn=transferOn, endsOn=null)`; create `RoomTransfer(fromRoomId,toRoomId,transferOn)`; optionally capture transfer meter readings.
4. Do not mutate tenant/member or automatically change rent; insert a new `RentTerm` only on explicit agreed rent change.
5. On concurrency conflict or overlap constraint violation, roll back and return an actionable conflict.

**Note:** `RoomTransfer` has `@@unique([tenancyId, transferOn])`, so only one transfer per tenancy per day is supported. Multiple same-day transfers require a design change.

## 7. Write workflow: issue invoice

1. Authorize and choose an eligible tenancy/calendar month. Unique `(tenancyId,billingYear,billingMonth)` prevents duplicate monthly invoices.
2. Pick rent effective within the billing period from `RentTerm`. Handle partial-month/rate changes with an approved proration policy (not specified in schema).
3. Include applicable `UtilityCharge` lines from room-specific `RoomUtilityConfig`; electricity default rates from `PropertyElectricityRate` and optional override must use a documented precedence rule.
4. Write `Invoice(status=DRAFT)` and `InvoiceItem[]` atomically. `Invoice.totalAmount` must equal sum(items); this sum is a **service invariant**, not a PostgreSQL CHECK in supplied SQL.
5. `DRAFT → ISSUED` only after review/validation. Do not silently edit ISSUED charges. `VOID` must block new allocations and consider existing payments.

## 8. Write workflow: partial payment

1. Authorize payment recording for a specific tenancy; ensure amounts are positive.
2. Lock the Payment/InvoiceItem balance rows or use serializable transaction + retry.
3. Create `Payment(amount,method,paidOn,reference)`; create one `PaymentAllocation` for each chosen item.
4. Validate payment.tenancyId equals invoice.tenancyId, `SUM(allocations) ≤ payment.amount`, `SUM(valid item allocations) ≤ item.amount`, and invoice is ISSUED.
5. Calculate `outstanding = SUM(issued invoice items) − SUM(valid allocations)`; overdue depends on due date and remaining balance.
6. Unallocated overpayment/credit and payment reversal are **not modeled completely** in the current schema. Never pretend reversal can be implemented with `AuditLog` alone.

**Example:** rent ₹8,000 + electricity ₹600 + water ₹200 = ₹8,800. Payment ₹600 allocated only to electricity leaves ₹8,200 unpaid.

## 9. Write workflow: checkout

1. Authorize; confirm tenancy ACTIVE and resolve active `Occupancy`.
2. Capture applicable final readings/utility charges; handle final invoice/adjustment as per policy.
3. Transaction: close tenancy (`status=CHECKED_OUT`,`endsOn` exclusive), close occupancy, set remaining `TenantMember.leftOn`, create unique `TenancyCheckout` (snapshot pending amount, processor, reason), and revoke access to the checked-out tenancy.
4. Keep historical invoices, payments, dues, occupancy, transfer and deposit transactions. Deposit settlement is a separate, auditable process.
5. A checkout does not automatically zero outstanding dues. `pendingAmountSnapshot` is only a historical snapshot.

## 10. Read queries and indices

- Owner dashboard: `Property(owner_id, recordState)`, `Room(owner_id,recordState)`, `Tenancy(ownerId,status)`.
- Room availability timeline: `Occupancy(roomId,startsOn)` plus PostgreSQL exclusion constraint against overlapping date ranges.
- Tenant history: `Tenancy(tenantId,status)` then `Occupancy(tenancyId,startsOn)`, `RentTerm(tenancyId,effectiveFrom)` unique.
- Invoice list: `(tenancyId,billingYear,billingMonth)` unique; `(dueDate,status)` indexed.
- Payments: `Payment(tenancyId,paidOn)`, `PaymentAllocation(invoiceItemId)`.
- Utility history: `MeterReading(roomId,utilityType,readAt)` unique; `UtilityCharge(tenancyId,billingYear,billingMonth)` index.
- Authorization and access logs: `AuditLog(actorId,createdAt)` and `(entityType,entityId,createdAt)`.

## 11. Transaction and error policy

Use atomic transactions for transfer, invoice issuance, deposit settlement, payment allocation, subscription activation and checkout. Treat unique conflicts (`P2002`), FK failures (`P2003`), validation and serializable retry as distinct error classes; do not expose cross-owner existence details. All retries need a bounded strategy. Design idempotency keys for external requests and scheduled billing, because schema uniqueness alone doesn't cover all charge segments or refunds.

## 12. Database constraints

`schema.prisma` expresses PK/FK/unique/index. `constraints.sql` adds `CHECK` constraints, `btree_gist`-backed period exclusion (`Occupancy`, `RentTerm`) and partial unique live-subscription constraint. These SQL statements are **not automatically installed** by `prisma migrate` unless inserted in a custom migration. See `DATABASE_CONSTRAINTS.md` and `MIGRATION_PLAN.md`.

## 13. Known gaps before production

Payment reversal/refund, per-payment status, invoice adjustment/credit note, dedicated document storage metadata, scheduled billing-job identity, separate water rate history, portal revocation/session invalidation, transfer reading binding, and end-to-end tenant privacy rules need explicit decisions/implementation. Source only documents audit events and basic finance tables, not complete subsystems for these flows. See `OPEN_DECISIONS.md`.
