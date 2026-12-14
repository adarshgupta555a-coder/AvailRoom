# RBAC, scoping, authentication and privacy design

## Account roles vs custom roles

`User.role ∈ {SUPER_ADMIN, OWNER, TENANT}` determines account type. `AccessRole` is a named profile with `accountRole`, `isSystem`, `isActive`. `RolePermission` links capabilities in `Permission.code`, assigned through `UserRoleAssignment`.

`AccessRole.accountRole` is a category ceiling; it must match `User.role` during assignment and resolution. Backend must treat missing/disabled assignments as deny, never allow an OWNER or TENANT role to cross into SUPER_ADMIN operations.

## Authorization algorithm (proposed)

```text
1. Validate authenticated principal/session and account state.
2. Load active role assignments with role.accountRole == user.role.
3. Collect code strings from Permission through RolePermission.
4. Require endpoint capability code; otherwise deny.
5. Enforce owner/tenant resource scope by DB-filtering on ownerId.
6. Enforce subscription, state and field-level invariants.
7. Audit high-risk changes and return minimum necessary fields.
```

Backend checks are authoritative; hiding a Flutter route/button is UX, not security. For owner operations, filter queries by authenticated owner ID rather than trusting client ownerId. Tenant reads must resolve `Tenant.user_id → Tenant → authorized Tenancy`, check `portalEnabled`, and redact resident PII, meter raw data and owner financials.

## Recommended permissions (proposals; **not seeded by source schema**)

`property.read/create/update/archive`; `room.read/create/update/archive`; `tenancy.read/create/update/transfer/checkout`; `member.read/create/update/leave`; `invoice.read/create/issue/void`; `payment.read/record/reverse`; `deposit.read/receive/settle`; `utility.read/configure/record`; `subscription.read/submit/verify`; `rbac.manage`; `audit.read`; `tenant_portal.read_own_bills`.

Use stable capability codes configured by backend developers. Creating a code through UI cannot magically implement a new action.

## Protected operations

- Restrict `rbac.manage` to designated protected Super Admins; block removal/disable of last effective Super Admin.
- Record changes to role membership, permissions, subscription verification, payment reversals and deposit deductions.
- Use session revocation/version checks after role changes and tenancy checkout (not modeled as table yet).
- Store credential **hash** in `User.password`; implement modern password hashing and rate limits. Do not log password/OTP/token.
- Minimize Aadhaar collection; do not store unmasked numbers or document blobs in `AuditLog` JSON. Use protected document storage with documented lawful basis and retention before implementing an identity document module.

## Ownership FK coverage vs runtime coverage

Composite owner FKs exist for Room→Property, Tenancy→Tenant, Occupancy→Room/Tenancy, RoomTransfer→Room/Tenancy, UtilityCharge→Room/Tenancy. Other subresources (Invoice/Payment via Tenancy, TenantMember via Tenancy, etc.) are scoped by traversing their relations. Not all owner/category invariants are enforced by FKs; never skip runtime checks.
