# Open decisions and schema limitations

The items below are **not fully implemented in the supplied schema** and must not be promised as existing features.

| Priority | Decision / gap | Why it matters |
|---|---|---|
| P0 | Keep `Occupancy` (chosen) or simplify to `Tenancy.roomId + RoomTransfer` | Avoid two room-ownership sources. This package **chooses Occupancy**. |
| P0 | Payment reversal/refund and credit-note models | `AuditLog.REVERSE` is an event, not a valid accounting reversal ledger. |
| P0 | Allocation same-tenancy and balance enforcement | FK alone permits cross-tenancy invoice item allocations; use serializable transactional validation or triggers. |
| P0 | Subscription payment idempotency and entitlement periods | Verification state exists; renewal ledger / idempotency design incomplete. |
| P0 | Primary tenant invitation workflow | `Tenant.user_id` is required; owner cannot save primary profile without User currently. |
| P0 | Tenant with tenancy at more than one owner | Tenant has unique login user ID; it cannot appear as separate Tenant rows for different owners. |
| P1 | Corrected/void invoice and mid-month rent proration | One invoice per tenancy/month; issued invoice adjustment is not modeled. |
| P1 | Utility charge segment identity and same-month transfer | No uniqueness on UtilityCharge per segment; add source identity and idempotency. |
| P1 | Manual utility charge reason/approver | Current UtilityCharge has no explicit reason field. |
| P1 | Water metered rate history, rate precedence | Only property electricity has a dedicated effective-dated rate table. |
| P1 | Room config effective-dated history | RoomUtilityConfig is current config; snapshots preserve amount, not every historical change. |
| P1 | Portal session invalidation/version | Tenant/role permissions change must have immediate effect; no session model. |
| P1 | Tenant identity documents | Reviewed schema intentionally removed raw Aadhaar; document storage model is not included. |
| P1 | Deposit adjustment link to invoice debt | DepositTransaction stores amount and type but has no invoice-item reference. |
| P1 | Checkouts with late final bills | Pending amount snapshot can differ from future receivable; define final bill timing. |
| P2 | Additional owner staff accounts | OWNER category alone doesn't model delegated owner staff ownership membership; assignment design needed. |
| P2 | Future bookings and multiple independent groups in one room | Current exclusion constraint assumes exclusive occupancy. |
| P2 | Grace period for tenant monthly rent | Plan.graceDays is SaaS-only. Rent billing policy missing. |
| P2 | Shared meter, meter replacement/reset | Previous reading linkage insufficient for complex meter hardware lifecycle. |

Do not infer a REST framework, OCR implementation, storage provider or notifications job infrastructure from database schema alone.
