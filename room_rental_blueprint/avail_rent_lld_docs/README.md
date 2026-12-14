# Avail Rent — Technical Design Documentation Pack

Generated from the locally verified revised `schema.prisma`, `constraints.sql`, and original `SCHEMA_REVIEW.md`. This is **design documentation**, not a claim that migrations/API/services are implemented.

## Start here

1. **[LLD.md](LLD.md)** — detailed logical architecture, services, transactions, module design and critical flows.
2. **[ERD.md](ERD.md)** — Mermaid entity relationship diagrams and key cardinality notes.
3. **[BUSINESS_RULES.md](BUSINESS_RULES.md)** — what the app must enforce vs what DB constraints enforce.
4. **[DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md)** — PKs, FKs, composite uniqueness, checks, exclusions and indexes.
5. **[RBAC_SECURITY.md](RBAC_SECURITY.md)** — account category, custom roles, permission checks and privacy.
6. **[API_CONTRACTS.md](API_CONTRACTS.md)** — **proposed** REST surface and example payloads; not implemented routes.
7. **[WORKFLOWS.md](WORKFLOWS.md)** — owner onboarding, monthly billing, partial payment, transfer, checkout and auditing.
8. **[MIGRATION_PLAN.md](MIGRATION_PLAN.md)** — staged/backfill approach and roll-forward/rollback preparation.
9. **[TEST_PLAN.md](TEST_PLAN.md)** — acceptance scenarios and DB integrity tests.
10. **[OPEN_DECISIONS.md](OPEN_DECISIONS.md)** — unresolved production design gaps.
11. **[SCHEMA_REVIEW.md](SCHEMA_REVIEW.md)** — review of the corrected schema's changes and limitations.

## Source artifacts

- [`schema.prisma`](schema.prisma) — the *reviewed* schema from the prior conversation.
- [`constraints.sql`](constraints.sql) — custom PostgreSQL constraints, **not yet applied**.

## Design choices used across all documents

- Account categories: SUPER_ADMIN / OWNER / TENANT, customizable AccessRole + Permission.
- Primary tenant gets User login; TenantMember (family/friends) has no login.
- `Occupancy` is the source of current and historical room assignment; `Tenancy.roomId` is deliberately absent.
- Half-open rental/occupancy periods `[startsOn,endsOn)`.
- One calendar-month Invoice per Tenancy; Payment + item-level PaymentAllocation supports partial payment.
- Subscription grace is different from rent grace; rent grace policy is not yet modeled.
- Current schema does **not** fully implement refunds, reversals, document storage or external API routes.

## Verification

No Prisma CLI/PostgreSQL migrations were run as part of documentation creation. Validate, migrate in a disposable DB and test all SQL constraints before deploying.
