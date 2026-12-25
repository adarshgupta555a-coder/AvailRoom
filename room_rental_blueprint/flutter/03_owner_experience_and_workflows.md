# 03 — Owner Mobile Experience & Detailed Workflows

All Owner screens enforce `user.role === "OWNER"` plus individual permission codes, scoped automatically to the logged-in owner on the server.

---

## 1. Navigation Structure (Owner Shell)

Bottom Navigation (5 primary tabs) + More Drawer:
1. **Home** — Dashboard KPIs (`/api/v1/dashboard/summary`), overdue quick-links, notification bell.
2. **Properties** — Properties list, Rooms grid, Electricity Rates, Bulk Room creator.
3. **Tenants** — Primary Tenants, Portal Login manager, Tenancies, Members, Transfers & Checkout.
4. **Billing** — Utility Readings/Charges, Monthly Invoices, Explicit Item-Wise Payments, Reversals & Security Deposits.
5. **Finance / More** — Expenses, Accrual/Cash Financial Reports, Dues Aging, PDF/Excel Exports, Subscriptions, Audit Logs, Settings (`en`/`hi`/`gu`).

---

## 2. Detailed Owner Workflows & Rules

### A. Dashboard (`owner_dashboard`)
- **API:** `GET /api/v1/dashboard/summary?billingYear=&billingMonth=`
- **Cards:**
  - Properties (`active` / `archived`)
  - Rooms (`totalActive`, `occupied`, `vacant` — derived live from `Occupancy`)
  - Active Tenancies count
  - Selected Month Billed (`ISSUED` only) vs Collected (`POSTED` payments only)
  - Total Outstanding & Overdue Receivables (+ overdue invoice count tap-through)
  - Security Deposits Held (displayed under **Liabilities**, visually distinct from revenue)

### B. Properties, Rooms & Plan Quotas (`owner_properties`)
- **APIs:**
  - `GET / POST /api/v1/properties`, `GET / PATCH /api/v1/properties/:id`, `POST /api/v1/properties/:id/archive` *(supports `imageUrl`)*
  - `GET / POST /api/v1/properties/:propertyId/electricity-rates`
  - `GET / POST /api/v1/room-categories`, `GET / PATCH /api/v1/room-categories/:id`, `POST /api/v1/room-categories/:id/archive`
  - `GET /api/v1/rooms` *(supports `propertyId`, `categoryId`, `occupancyStatus` / `status`, `recordState` filters)*
  - `GET / POST /api/v1/properties/:propertyId/rooms`, `POST /api/v1/properties/:propertyId/rooms/bulk`
  - `GET / PATCH /api/v1/rooms/:id`, `POST /api/v1/rooms/:id/archive`
  - `POST /api/v1/uploads` *(multipart `file` upload returning `url` for Property `imageUrl`, Room `image_of_room`, Expense `receiptImageUrl`, Tenant `aadhaar_image`)*
- **Important UX & Validation Rules:**
  - **Subscription Quota Awareness:** Read `/api/v1/subscriptions/me` (`FREE` defaults: 1 property, 20 rooms). Show usage progress bar (`1/1 properties`, `14/20 rooms`). On `409` quota limit errors, show non-blocking upgrade prompt linking to Subscriptions tab.
  - **Room Categories & Bulk Room Creator:** Define reusable categories (e.g. `"Tin-Shed"`, `"Ceiling"`) with `defaultRent`, `defaultMaxRes`, and default amenities. On single or bulk room creation (`/rooms` or `/rooms/bulk`), pass `categoryId` to auto-fill `asked_rent`, `maxResidents`, and amenities when omitted (explicit values override). Updating a category's `defaultRent` with `applyToVacantRooms: true` updates only vacant rooms and never alters active `RentTerm`s. Submit bulk rooms atomically; partial failure rolls back all rooms on server.
  - **Archive Guard:** Archiving a property or room with active/future occupancy returns `409 Conflict`—show exact conflicting tenancy alert.
  - **Property-Level Electricity Rates:** Manage effective-dated `effectiveFrom`, `unitRate` (up to 4 decimals), `fixedCharge`. Note in UI: *"Electricity rates are configured at property level only (room overrides are not used)."*

### C. Primary Tenants, Existing Resident Onboarding, Bulk Import & Checkout (`owner_tenancies`)
- **Primary Tenant + "Existing Tenant" ON/OFF Switch (`POST /api/v1/tenants`):**
  - Creates `Tenant` + `User(TENANT)` login. Password is required **only if** `portalEnabled: true`.
  - **Existing Tenant Switch (`isExistingTenant: bool`, default `false`):**
    - When **OFF**: creates only the tenant profile (can be assigned to a room later via `POST /api/v1/tenancies`).
    - When **ON**: reveal extra existing-residency fields in the form — `roomId` (or `propertyId` + `roomNumber`), `startsOn` (move-in date), `monthlyRent` (auto-defaults to room's `asked_rent` if omitted), `dueDay` (`1..28` per-tenant monthly due day), optional `securityDepositAmount`, optional `electricityMeterReading` / `waterMeterReading` + `meterReadAt`, and optional `members[]` — and submit all atomically in one `POST /api/v1/tenants` call!
  - **Bulk Import Existing Tenants (JSON File + Sample Download):**
    - Provide **"Download Sample JSON"** button calling `GET /api/v1/tenants/bulk-import/sample` (saves `tenants-bulk-import-sample.json`).
    - Provide **"Import JSON File"** picker calling `POST /api/v1/tenants/bulk-import` (`multipart/form-data` `file` field or JSON body `{ propertyId?, tenants: [...] }`). Atomically imports up to 100 existing residents with their room number/ID, rent, `dueDay`, deposit, opening meter readings, and co-residents (rolls back whole batch on any conflict).
  - `PUT /api/v1/tenants/:id/login`: Toggle `portalEnabled` ON/OFF or set new password (immediate JWT revocation when switched OFF!).
  - `POST /api/v1/tenants/:id/archive`: Soft-archive tenant and revoke portal login (blocked if active tenancy exists).
  - Show Aadhaar fields (`aadhaar_number`, `aadhaar_address`, `aadhaar_image`, `is_aadhaar_verified`) **only** inside Owner's tenant detail screen—never cache unencrypted images to public gallery.
- **Tenancy Creation (`POST /api/v1/tenancies`):**
  - Atomically creates `Tenancy`, initial `RentTerm`, initial `Occupancy`, optional initial `TenantMember[]`, and optional initial `SecurityDeposit`.
  - Live client validation: `1 (primary) + active members <= room.maxResidents` (when `maxResidents != null`).
  - Supports `[startsOn, endsOn)` exclusive end date.
- **Members Management (`/:id/members`):**
  - Add (`POST`), Edit (`PATCH`), Mark Left (`POST /:memberId/leave` with `leftOn` date). **Required for every roommate/member:** `name` and `mobile` (valid phone). `aadhaar_number` is optional (a valid 12-digit number, including its check digit, when given). Show banner: *"Member departure preserves tenancy and history."*
- **Rent Revisions (`POST /:id/rent-terms`):**
  - Specify `effectiveFrom`, `monthlyRent`, optional `reason`. Non-overlapping periods enforced; previous `ISSUED` invoices remain untouched.
- **Room Transfer (`POST /:id/transfer`):**
  - Select destination vacant active room + `transferOn` (`> currentOccupancy.startsOn`) + optional `reason`. Explain clearly: *"Room transfer updates occupancy atomically and preserves tenancy, members, and current rent term."*
- **Checkout (`POST /:id/checkout`):**
  - Confirmation sheet showing current `outstanding` estimate + final `checkoutDate` + optional `reason`.
  - On submit: closes tenancy (`CHECKED_OUT`), closes occupancy, closes active members, snapshots `pendingAmountSnapshot`, and **immediately disables tenant portal login**. Link directly to **Deposit Settlement** flow afterwards!

### D. Utilities (`owner_billing`)
- **Room Utility Config (`PUT /api/v1/rooms/:roomId/utility-configs/:utilityType`):**
  - `ELECTRICITY` / `WATER`, `billingMode`: `DISABLED` | `METERED` | `FIXED` | `MANUAL`.
  - For `ELECTRICITY`, **hide/omit `unitRate`** (uses `PropertyElectricityRate`). Allow `unitRate` only for `METERED` `WATER`. Require `fixedAmount` for `FIXED`.
- **Meter Readings (`POST /api/v1/rooms/:roomId/meter-readings`):**
  - Auto-display latest reading (`previousReading`) from `GET .../meter-readings` above input!
  - Enforce monotonic input (`reading >= previousReading`, timestamp strictly after latest).
- **Utility Charges (`POST /api/v1/utility-charges`):**
  - Snapshots immutable monthly utility line item for `(tenancyId, roomId, utilityType, billingYear, billingMonth)`.

### E. Invoices, Explicit Partial Payments, Reversals & Deposits (`owner_billing`)
- **Monthly Invoices (Rent + Meter Reading Breakdown + Pending Dues Filter):**
  - Record `MeterReading` + `UtilityCharge` first so electricity/water charges are snapshotted, then call `POST /api/v1/invoices/draft` (`includeUtilityCharges: true`) → automatically combines **prorated `RENT` + `ELECTRICITY` / `WATER` meter charges + optional `OTHER` items** into one invoice.
  - Display full line-item breakdown from `GET /api/v1/invoices/:id` (`items[]` showing `type`, `description`, `amount`, `allocatedAmount`, `remainingAmount`, plus `totalAmount`, `paidAmount`, `outstandingAmount`, `collectionStatus`).
  - **Pending Dues vs History Tabs:** For the Owner's active collection / due list, call `GET /api/v1/invoices?unpaidOnly=true` (returns only `ISSUED` invoices with `outstandingAmount > 0`, i.e., `UNPAID` + `PARTIAL` + due/overdue). Keep fully `PAID` invoices under a separate **Paid / History** tab (`collectionStatus=PAID`).
  - Edit items/dueDate while `DRAFT` (`PATCH /api/v1/invoices/:id`) → `POST /:id/issue` → `POST /:id/void` (blocked if posted allocations exist). Note: **No Late Fees / Discounts**.
- **Explicit Item-Wise Partial Payment (`POST /api/v1/payments`):**
  - Select `tenancyId`, enter `amount`, `method` (`CASH | UPI | BANK_TRANSFER | OTHER`), `paidOn`, optional `reference`.
  - Load unpaid/partial `ISSUED` invoice items for that tenancy and let Owner enter amount **per item**.
  - Live footer validation in integer paise: `Allocated Total` MUST exactly equal `Payment Amount` (no auto-FIFO, no unallocated balance allowed!).
- **Payment Reversal (`POST /api/v1/payments/:id/reverse`):**
  - Permission `payment.reverse`. Requires `reason` (>= 3 chars). Preserves original payment as `REVERSED`, recalculates invoice outstanding immediately, and prevents duplicate reversal.
- **Security Deposits (`/api/v1/deposits/:tenancyId/...`):**
  - `RECEIVED` (`deposit.receive`), `DEDUCTION` (reason mandatory, `deposit.settle`), `RENT_ADJUSTMENT` (`deposit.settle`), `REFUND` (`deposit.settle`).
  - Final **Settle Deposit** (`POST /:tenancyId/settle`): toggle `refundRemaining` (`true`/`false`), `settledOn`, `remarks`. Locks ledger once `SETTLED`.

### F. Expenses, Reports, Exports & Subscriptions (`owner_finance`, `owner_subscription`, `owner_audit`)
- **Expenses (`/api/v1/expenses`):** CRUD for `MAINTENANCE | REPAIRS | UTILITIES | SALARY | OTHER`, optional active property tag, soft-void via `POST /:id/void` with reason.
- **Reports (`/api/v1/reports/financial`, `/api/v1/reports/dues`):** Toggle period (`Month`, `Year`, or `Custom Date Range`) and optional `Property` filter; display Accrual P&L, Cash P&L, Billed vs Collected by category, Excluded Reversed Payments, and Deposit Liabilities.
- **PDF & Excel Downloads (`/api/v1/exports/...`):** Fetch binary bytes via `Dio`, write to temporary app file (`invoice-<id>.pdf`, `receipt-<id>.pdf`, `deposit-<tenancyId>.pdf`, `financial-report.pdf`, `*.xlsx`), and open via OS viewer / WhatsApp / Email share sheet.
- **Subscriptions (`/api/v1/subscriptions/...`):** View active plan/trial/grace dates and submit manual renewal payment (`PAID` plans only; `FREE` plan cannot submit payments).
- **Audit Logs (`/api/v1/audit-logs`):** Owner views own audit trail (`audit.read`).
