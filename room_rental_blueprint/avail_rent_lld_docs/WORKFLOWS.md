# End-to-end workflow specifications

## A. Onboard owner and subscription

1. Create an OWNER `User`, assign suitable default OWNER AccessRole.
2. Select Plan, provision SCHEDULED/TRIAL/ACTIVE Subscription according to policy.
3. Owner submits SubscriptionPayment with PENDING state.
4. Authorized Super Admin verifies/rejects; verification must be atomic with entitlement extension. A recorded payment cannot extend twice.
5. Daily maintenance can update state from dates, but must not treat grace period as paid duration or duplicate renewal events.

## B. Add tenant and family/friends

1. Owner creates primary tenant login/User and `Tenant` profile (current schema requires this at record creation).
2. Create `Tenancy`, `RentTerm`, `Occupancy` for an available room.
3. Add 0+ `TenantMember` details. No accounts are created for members.
4. Default tenant portal access is disabled until authorized activation (`portalEnabled`).

## C. Electricity/water month-end

1. Load room's `RoomUtilityConfig` per utility: DISABLED, METERED, FIXED or MANUAL.
2. For METERED, verify valid latest readings and effective rate; for FIXED, read configured amount; for MANUAL, require explicit amount and audit reason (additional metadata needed); DISABLED yields no line.
3. Create `UtilityCharge` snapshots, with separate room/segment charges if transfer occurred.
4. Add corresponding `InvoiceItem` on the monthly invoice and calculate total.
5. Missing/invalid readings require review, not an assumed zero.

## D. Partial payment / outstanding

1. Issue invoice: RENT ₹8000, ELECTRICITY ₹600, WATER ₹200.
2. Tenant pays ₹600 toward electricity; save Payment + PaymentAllocation.
3. Invoice outstanding is ₹8200. Later ₹4000 rent payment updates outstanding to ₹4200.
4. Past-due status derives from dueDate and outstanding, not a DueRemaining row.

## E. Transfer

Old room 101 occupied `[2026-01-01, 2026-04-01)`; new room 202 occupied `[2026-04-01, ∞)`; RoomTransfer event on `2026-04-01`. Same tenancy and members. Preserve rent history and issue split utilities for room segments.

## F. Checkout and deposit

1. Gather final reading, issue final charges per policy, compute pending snapshot.
2. Mark tenancy CHECKED_OUT, set exclusive endsOn, close occupancy/member intervals, write TenancyCheckout.
3. Revoke portal authorization for closed tenancy. Preserve historical receivables and collections.
4. Settle SecurityDeposit using RECEIVED/DEDUCTION/RENT_ADJUSTMENT/REFUND ledger entries. A rent adjustment needs an explicitly linked credit/allocation mechanism; **not yet fully modeled**.

## G. Privilege change

Super Admin changes RolePermission → audit old/new permission code list (non-secret) → revoke/invalidate affected sessions or cached permissions → next API request reevaluates current effective permissions.
