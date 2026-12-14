# Entity relationships and cardinality

Source: `schema.prisma`. Mermaid diagrams intentionally simplify attributes while reflecting the actual FK relations.

```mermaid
erDiagram
  User ||--o{ UserRoleAssignment : receives
  AccessRole ||--o{ UserRoleAssignment : assigned
  AccessRole ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : used_by
  User ||--o{ Property : owns
  Property ||--o{ Room : contains
  User ||--o{ Tenant : owner_of
  User ||--o| Tenant : login_of
  Tenant ||--o{ Tenancy : primary_in
  Tenancy ||--o{ TenantMember : has
  Tenancy ||--o{ Occupancy : occupies
  Room ||--o{ Occupancy : occupied_in
  Tenancy ||--o{ RoomTransfer : moves
  Tenancy ||--o{ RentTerm : price_history
  Tenancy ||--o{ Invoice : billed
  Invoice ||--o{ InvoiceItem : contains
  Tenancy ||--o{ Payment : pays
  Payment ||--o{ PaymentAllocation : allocates
  InvoiceItem ||--o{ PaymentAllocation : receives
  Tenancy ||--o| SecurityDeposit : deposit
  SecurityDeposit ||--o{ DepositTransaction : ledger
  SecurityDeposit ||--o| DepositSettlement : settles
  Tenancy ||--o| TenancyCheckout : checkout
```

```mermaid
erDiagram
  User ||--o{ Subscription : subscribes
  Plan ||--o{ Subscription : chosen
  User ||--o{ SubscriptionPayment : submits
  Plan ||--o{ SubscriptionPayment : requested
  Subscription o|--o{ SubscriptionPayment : applied_to
  Property ||--o{ PropertyElectricityRate : rate_history
  Room ||--o{ RoomUtilityConfig : settings
  Room ||--o{ MeterReading : has
  RoomUtilityConfig ||--o{ UtilityCharge : produces
  Tenancy ||--o{ UtilityCharge : charged_to
  Room ||--o{ UtilityCharge : charged_for
  User o|--o{ AuditLog : actor
```

## Key mappings

- Tenant `user_id` is required and unique: one login account can be the primary tenant profile at most once **in this version**. This prevents a primary login from being reused across owner-specific Tenant rows; multi-owner tenant onboarding requires a policy change.
- `TenantMember` has no `User` FK: members are non-login residents, their name/contact recorded directly against a tenancy.
- `Occupancy` has `(tenancyId,ownerId)` and `(roomId,ownerId)` composite FKs. It is the only current room assignment source.
- `RolePermission`, `UserRoleAssignment`, `PaymentAllocation` use composite primary keys (not surrogate IDs).
- `SecurityDeposit.tenancyId` and `TenancyCheckout.tenancyId` are `@unique` to model at most one ledger/checkout per tenancy.
- `SubscriptionPayment.subscriptionId` is nullable pending verification; linkage is not proof payment is valid.

## Cardinality nuance

`Invoice` has a unique tenancy/year/month triple: **at most one** monthly invoice for that tenancy. A paid invoice can have multiple payments, each allocated to one or more items. `UtilityCharge` is **not** uniquely constrained by tenancy/month/type: transfers can create multiple segments. Additional segment identity/idempotency needs implementation.
