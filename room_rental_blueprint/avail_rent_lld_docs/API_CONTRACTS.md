# Proposed REST API contracts (not present in Prisma schema)

**Status:** Suggested API surface only. The uploaded schema has no HTTP route definitions or server framework; do not treat these as existing endpoints. `/:id` path variables are UUIDs. Request/response validation and explicit business errors are required.

| Method | Proposed endpoint | Capability | Notes |
|---|---|---|---|
| GET | `/v1/owner/properties` | property.read | Scoped to logged-in owner |
| POST | `/v1/owner/properties` | property.create | Check subscription plan limits |
| POST | `/v1/owner/rooms` | room.create | Validate `(property_id,number)` unique |
| POST | `/v1/owner/tenancies` | tenancy.create | Transaction creates RentTerm + Occupancy |
| POST | `/v1/owner/tenancies/:id/members` | member.create | Validate effective dates/capacity |
| POST | `/v1/owner/tenancies/:id/transfer` | tenancy.transfer | Atomic occupancy transfer |
| POST | `/v1/owner/tenancies/:id/checkout` | tenancy.checkout | Idempotent checkout action |
| POST | `/v1/owner/tenancies/:id/rent-terms` | tenancy.update | Effective dates non-overlapping |
| POST | `/v1/owner/invoices/draft` | invoice.create | One invoice/tenancy/month |
| POST | `/v1/owner/invoices/:id/issue` | invoice.issue | Prevent draft invalid charges |
| POST | `/v1/owner/payments` | payment.record | Record payment and allocations together |
| GET | `/v1/tenant/me/invoices` | tenant_portal.read_own_bills | Primary tenant only; authorized history only |
| GET | `/v1/tenant/me/payments` | tenant_portal.read_own_bills | Read-only, filtered |
| POST | `/v1/admin/roles` | rbac.manage | Protected Super Admin only |
| PUT | `/v1/admin/roles/:id/permissions` | rbac.manage | Supported permission codes only |
| POST | `/v1/admin/subscription-payments/:id/verify` | subscription.verify | Idempotent, audited |

## Examples

### Transfer request

```json
{"toRoomId":"00000000-0000-0000-0000-000000000202","transferOn":"2027-04-01","reason":"Room upgrade"}
```

The server derives `fromRoomId` from the active Occupancy. If the room is unavailable, respond with an availability conflict; never silently overwrite.

### Partial payment request

```json
{
  "tenancyId":"00000000-0000-0000-0000-000000000001",
  "amount":"600.00",
  "method":"UPI",
  "paidOn":"2026-12-13",
  "allocations":[{"invoiceItemId":"00000000-0000-0000-0000-000000000002","amount":"600.00"}]
}
```

Use **decimal strings** at API boundaries to avoid floating-point money errors. Server confirms all invoice items belong to this tenancy and are payable.

## Error and idempotency policy

- `400/422` malformed fields or invariant violation; `401` unauthenticated; `403` not authorized; `404` unavailable in principal scope; `409` unique/overlap conflicts.
- Prefer idempotency key on payment, invoice generation, checkout and subscription verification. The current schema does not model persistent idempotency keys; add storage before relying on them.
- Return an opaque request ID and sanitized error. Never return sensitive member data to unrelated accounts.
