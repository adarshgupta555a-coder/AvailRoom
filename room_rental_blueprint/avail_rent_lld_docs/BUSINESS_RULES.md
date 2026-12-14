# Business rules and invariants

This file describes intended behavior around the reviewed schema. Schema-only guarantees are marked **DB**; all other rules require service-level logic, transactions, triggers, or additional models.

## Resident identity and access

- One `Tenant` = financially responsible primary resident for a given owner; `Tenant.user_id` references an actual login `User` (**DB FK**).
- Only primary `Tenant` receives tenant app access. `TenantMember` family/friends are resident records, not `User` accounts.
- `Tenant.portalEnabled` is a gate; checkout/deactivation must remove access for that tenancy. **Service/auth**.
- Member counts include primary + overlapping `TenantMember` intervals. `Room.maxResidents` is positive when configured (**DB CHECK**), but capacity counts are **service** rules.
- Member joining/leaving never generates additional tenancy, deposit or rent by itself.

## Room assignment and transfer

- Owner-scoped FKs stop a room of owner A being assigned to a tenancy of owner B (**DB**).
- Occupancy intervals are `[startsOn, endsOn)`; room/tenancy time ranges cannot overlap (**DB exclusion**).
- On transfer, close prior occupancy, add new occupancy and RoomTransfer event atomically (**service transaction**).
- Current room = occupancy covering current date; do not write a `Tenancy.roomId` mirror.
- No transfer to same room (**DB CHECK**). Only one transfer per tenancy per date (**DB unique**).

## Pricing, utilities and invoices

- `RentTerm` is the rent source of truth; effective windows cannot overlap (**DB exclusion**).
- `Room.asked_rent` is an advertised figure, not agreed rent.
- Electricity/water may be DISABLED/METERED/FIXED/MANUAL independently per room. `PropertyElectricityRate` is property electricity history; override precedence/partial-month calculation is a **policy decision**.
- Meter readings must refer to same room + utility when linked by `previousReadingId`; FK alone checks existence, not same stream/time (**service**).
- One calendar-month invoice per tenancy (**DB unique**). Drafts may be edited; issued bills need controlled corrections. `VOID` invoices must not receive new allocations (**service**).
- Invoice total equals sum of invoice items (**service**). Partial payments allocate to chosen items and cannot exceed remaining item/payment balances (**service with locks**).
- Overdue = unpaid issued invoice whose due date has passed; never create new debt daily just because a cron ran.

## Security deposit and checkout

- One deposit ledger per tenancy (**DB unique**), multiple positive deposit transactions (**DB CHECK**).
- Settlement accounting must reconcile receipts − deductions − adjustments − refunds (**service**).
- Checkout closes tenancy/member/occupancy records, preserves collectible dues and historical financial records, and revokes tenant portal access for that tenancy (**service**).
- `TenancyCheckout.pendingAmountSnapshot` records checkout-time amount; it is not a mutable source of outstanding balance.

## Subscription and RBAC

- One live subscription of states TRIAL/ACTIVE/GRACE per owner (**partial unique SQL index**). Scheduled/expired history remains.
- Only verified subscription payments grant/extend entitlement (**service**). Reference dedupe index only applies to non-null UPI/bank references within owner.
- `Plan.graceDays` applies to SaaS subscriptions; tenant rent grace policy is not present in this schema.
- AccessRole.isSystem marks system-provided roles; isActive controls effectiveness; `accountRole` must match User.role. System Super Admin must be protected from last-admin removal (**service**).
- Permission.code is a predefined backend capability and does not override resource ownership.

## Audit, privacy and retention

- Audit role/payment/document access decisions where required; redact secrets/PII from AuditLog JSON.
- Document metadata/storage is **not** yet modeled; raw Aadhaar fields were removed from reviewed schema.
- Avoid destructive deletion of invoices, allocations, deposits, completed tenancy periods. Define archival, retention and legal privacy processes before launch.
