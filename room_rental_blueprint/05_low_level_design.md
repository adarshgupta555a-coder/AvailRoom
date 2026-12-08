# Low-Level Design (LLD) — Proposed v0.1

Status: engineering proposal. Confirmed behavior is in 01–04; the following schema, endpoints, algorithms and controls require technical approval. No stack or deployment has been selected.

## Logical components
- Responsive web client: public pages, Owner workspace, Admin console, optional Tenant portal.
- Application API: identity, authorization, property/occupancy, billing, payments, deposits, expenses, reporting, subscriptions and notifications.
- Relational database with transactions, foreign keys and tenant-scoped constraints.
- Background scheduler for recurring bills, due/overdue events and subscription expiry; durable idempotent jobs.
- Private file store for photos, tenant documents, invoices and receipts; authorized download service.

## Proposed relational data model
Notation: PK primary key; FK foreign key; UQ unique. Use opaque IDs, created_at/updated_at and explicit lifecycle states. Owner-scoped records carry owner_id (FK); composite ownership constraints prevent cross-owner links. Dates are business-local; timestamps stored consistently. Money uses integer paise or exact decimal, never floating point.

| Entity | Key fields and relationships |
|---|---|
| users | id PK, role, email nullable, mobile, password_hash, status |
| owners | id PK, user_id FK UQ, name, approval_status |
| properties | id PK, owner_id FK, name, address, city, status |
| property_utility_rates | id PK, owner_id, property_id FK, rate, fixed_charge, effective_from |
| rooms | id PK, owner_id, property_id FK, number, floor, rent, ac, attached_bathroom, furnished, billing_mode, status; UQ(property_id,number) |
| tenants | id PK, owner_id, user_id nullable FK, name, mobile, email, status |
| occupancies | id PK, owner_id, tenant_id FK, room_id FK, start_date, end_date, status |
| room_transfers | id PK, owner_id, tenant_id FK, old_occupancy_id FK, new_occupancy_id FK, transfer_date |
| rent_terms | id PK, owner_id, occupancy_id FK, rent_amount, effective_from, due_mode, due_day |
| meter_readings | id PK, owner_id, room_id FK, read_at, reading, previous_reading_id FK nullable |
| invoices | id PK, owner_id, tenant_id FK, billing_period_key, due_date, number, status, version; UQ(owner_id,tenant_id,billing_period_key) for recurring bills |
| invoice_items | id PK, owner_id, invoice_id FK, occupancy_id FK nullable, type, amount, units/rate snapshot nullable |
| payments | id PK, owner_id, tenant_id FK, amount, paid_at, method, reference nullable, status |
| payment_allocations | id PK, owner_id, payment_id FK, invoice_item_id FK, amount |
| receipts | id PK, owner_id, payment_id FK, number, file_id FK nullable; UQ(owner_id,number) |
| deposits | id PK, owner_id, tenant_id FK, received_amount, received_at |
| deposit_settlements | id PK, owner_id, deposit_id FK, deductions, reason, refund_amount, refund_date, refund_status |
| expenses | id PK, owner_id, property_id FK, category, amount, expense_date, description |
| plans | id PK, code, property_limit, room_limit, billing_interval, price |
| subscriptions | id PK, owner_id FK, plan_id FK, state, start_at, end_at, grace_end_at, trial_end_at |
| subscription_payments | id PK, owner_id, subscription_id FK nullable, amount, reference, status, verified_by, verified_at |
| notifications | id PK, owner_id, event_type, event_key, message_key, read_at; UQ(owner_id,event_key) |
| files | id PK, owner_id, entity_type, entity_id, purpose, storage_key, mime_type, size |
| audit_events | id PK, actor_id FK, owner_id nullable, action, target_type/id, occurred_at, metadata |

Design notes: occupancy history is separate from tenant identity; transfer does not create a second tenant. Active room exclusivity is proposed pending capacity confirmation. Arrears are a display balance, not a new charge. Physical indexes, FK delete rules, status enums and migration DDL require approval. Subscription limits count active/manageable records by a policy to be finalized.

## Proposed API contracts
Base `/api/v1`; session/token mechanism TBD. Owner identity comes from authenticated principal, not untrusted request body. List endpoints support pagination and authorized filters. Mutations validate ownership, entitlement and lifecycle. Standard errors: 400 validation, 401 unauthenticated, 403 forbidden, 404 unavailable, 409 conflict.

| Endpoint | Purpose |
|---|---|
| POST /auth/register, /auth/login, /auth/logout | Identity; email bootstrap unresolved |
| GET /auth/me | Current role, permissions, account/plan state |
| GET/POST /properties; GET/PATCH /properties/:id | Property management |
| GET/POST /properties/:id/rooms; POST /properties/:id/rooms/bulk | Room creation/listing |
| PATCH /rooms/:id | Room details |
| PUT /properties/:id/utility-settings | Property rates/fixed charge |
| GET/POST /tenants; GET/PATCH /tenants/:id | Tenant records |
| POST /tenants/:id/transfer; POST /tenants/:id/checkout | Transactional occupancy operations |
| PUT /tenants/:id/rent-terms; PUT /tenants/:id/login | Effective rent; owner-managed tenant access |
| POST /rooms/:id/meter-readings | Capture validated reading |
| GET/POST /invoices; GET /invoices/:id/pdf | List/generate and download |
| GET/POST /payments; POST /payments/:id/receipts | Record payment; manual receipt |
| GET /receipts/:id/pdf | Authorized receipt download |
| GET/POST /deposits; POST /deposits/:id/settlements | Deposit and refund settlement |
| GET/POST /expenses; PATCH /expenses/:id | Expense management |
| GET /dashboard; GET /reports/:type; GET /reports/:type/export | Reports and Excel/PDF export |
| GET /notifications; PATCH /notifications/:id/read | In-app notifications |
| GET /tenant/me/bills; GET /tenant/me/payments | Own portal records; additional endpoints pending access decision |
| GET /admin/owners; PATCH /admin/owners/:id/status | Owner approval/account control |
| GET /admin/owners/:id/records | Admin authorized record access |
| POST /admin/subscription-payments/:id/verify | Manual verification |
| POST /admin/owners/:id/subscriptions | Manual plan assignment/renewal |
| POST /files; GET /files/:id | Private upload/download |

Example payment input: `{invoiceId, amount, paidAt, method, reference?}`. Server returns payment ID, allocation results and recalculated balances. Example transfer input: `{targetRoomId, effectiveDate}`. Example meter input: `{reading, readAt}`. Billing mutations use idempotency keys plus DB uniqueness; exact payload schemas and allocation behavior remain open.

## Domain algorithms and invariants
- Generate recurring invoice: validate active occupancy and period, select effective rent, calculate eligible utility items, insert once under unique period key. Missing readings must never silently become zero; determine draft/finalization policy.
- Meter: units = current - previous; charge = units × effective property rate + optional fixed charge + allowed adjustment. Reject decreasing reads unless approved reset/replacement handling applies. Store rate/reading snapshots. Fixed/manual modes bypass meter calculation.
- Payment: validate positive amount; create confirmed payment and allocations atomically; outstanding = invoice charges - confirmed allocated payments. Show Paid when zero, Partial when some paid, Pending otherwise; overdue based on due date and positive balance, including partial overdue. Define overpayment and reversal rules before launch.
- Arrears: sum previous unpaid charges at statement time; display carry-forward without duplicating ledger debt or double counting revenue.
- Transfer: lock source and target occupancy/rooms, check ownership/vacancy, close old occupancy, create new occupancy, write transfer history and event, commit atomically. Determine billing split for mid-period transfers.
- Checkout: choose full/per-day/manual rent, calculate applicable utilities, settle deposit with reason and refund status, close occupancy, deactivate login and release room atomically. Preserve all historical records. Define day-count and outstanding payment handling.
- Deposit: refundable = received - valid deductions (subject to approved policy); deposit receipt/refund is separate from operating rent income.
- Monthly operating report: proposed cash-basis receipts minus recorded operating expenses; deposits and subscription receipts are not rental income. Accounting basis requires approval.
- Expiry: use scheduled transitions Trial/Active → Grace → Free; exact trial behavior and grace duration pending. Preserve history; enforce plan quotas on server and lock over-limit records after downgrade.
- Notifications: emit only Q52 events; deduplicate by event key; generate from committed business events, not failed transactions.

## Security, reliability and acceptance
- Deny by default; enforce owner scope on every query/mutation, tenant self-scope and explicit Admin permission. Audit Admin access, financial mutations and account state changes.
- Hash passwords with a modern password hashing function; use secure sessions, rate limiting, input validation and private file authorization. Never store or expose raw passwords; do not log sensitive identifiers/credentials.
- Use transactions/locking for financial and occupancy changes, immutable historical snapshots and idempotency for scheduler retries. Define correction workflow rather than silently editing issued financial records.
- Define backup, retention and restore policy before production; owner Excel/PDF export is not a substitute for recovery backups.
- Acceptance: cross-owner access denied, quota races prevented, duplicate bills rejected, partial and overdue balances correct, rate changes preserve history, meter calculation correct, transfer/checkout atomic, tenant login deactivated on checkout, receipts/export totals reconcile, expired paid data preserved, and all three languages render on mobile.
