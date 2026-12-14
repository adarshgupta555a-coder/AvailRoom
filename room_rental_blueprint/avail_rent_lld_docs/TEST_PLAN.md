# Test plan and acceptance criteria

These are tests to **implement/run**; they have not been executed here.

## Schema and integrity tests

| Case | Expected |
|---|---|
| Room number duplicated within property | unique violation |
| Same room number in two properties | allowed |
| Cross-owner Room → Property FK | rejected |
| Cross-owner Occupancy → Room/Tenancy | rejected |
| Two occupancies overlap for same exclusive room | exclusion violation |
| One tenancy overlaps two rooms | exclusion violation |
| Adjacent `[start,end)` occupancies share boundary | allowed |
| RentTerm effective date windows overlap | exclusion violation |
| Invoice same tenancy/month duplicated | unique violation |
| Same payment/item allocation inserted twice | composite PK violation |
| Duplicate role/permission mapping | composite PK violation |
| Negative deposit/payment, invalid month | CHECK violation |
| Second active/trial/grace subscription for one owner | partial unique violation |

## Domain / API tests

- Primary tenant has portal, members have no login; checkout revokes scoped access.
- Owner A cannot fetch or edit owner B resources even with a valid capability code.
- Adding 3 members to a room with maxResidents=3 (including primary) is blocked.
- Transfer to occupied room rejected; valid transfer retains tenancy/members and closes old occupancy.
- Rent changes are effective by date; historical issued invoices unchanged.
- Water DISABLED does not bill; FIXED/MANUAL/METERED modes use correct snapshots; missing reading flags review.
- Payment ₹600 allocated to electricity leaves rent+water outstanding; payment to wrong tenancy's invoice rejected.
- Two concurrent payments cannot over-allocate the same invoice item; duplicate request does not double-charge.
- DRAFT/VOID invoice cannot receive allocations; issued invoice correction follows approved workflow.
- Deposit settlement cannot exceed received funds; adjustments cannot double-reduce invoice debt.
- Subscription verification is permission-restricted and cannot apply twice.
- Tenant can't view raw meter rates/other members' documents/owner financials.
- Audit data never contains password, token or raw identity document.

## Tool-level validation

Run `npx prisma validate`, `npx prisma generate`, a clean migration to a disposable PostgreSQL database, seed/load tests, and integrity queries against constraints.sql. Capture command logs and migration IDs in CI; no passing status is claimed by this documentation package.
