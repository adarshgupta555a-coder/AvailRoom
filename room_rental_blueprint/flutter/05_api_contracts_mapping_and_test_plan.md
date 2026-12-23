# 05 — Complete API Mapping & Flutter Verification Test Plan

All paths below are verified against the implemented Express backend (`backend/src/routes/`).

---

## 1. API Endpoint Reference by Mobile Role

### Public / Auth (`OWNER` & `TENANT` — reject `SUPER_ADMIN` client-side)
- `GET /api/health`
- `POST /api/v1/auth/register` *(Owner registration only; returns `token` + `refreshToken`)*
- `POST /api/v1/auth/login` *(supports email, 10-digit mobile, or `+91` mobile; returns `token` + `refreshToken`)*
- `POST /api/v1/auth/refresh` *(body `{ refreshToken }` → returns new `token` + `refreshToken`; always save the new `refreshToken`, the old one stops working)*
- `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `POST /api/v1/auth/change-password`
- `POST /api/v1/auth/logout` *(send the access token, and `{ refreshToken }` in case it has expired; ends this device's session)*
- `GET /api/v1/auth/me`

### Shared Notifications (`OWNER` & `TENANT`, `notification.read` / `notification.manage`)
- `GET /api/v1/notifications`
- `POST /api/v1/notifications/read-all`
- `POST /api/v1/notifications/:id/read`
- `GET /api/v1/notifications/preferences`
- `PUT /api/v1/notifications/preferences`
- `POST /api/v1/notifications/devices`
- `DELETE /api/v1/notifications/devices/:token`

### Primary Tenant Portal (`TENANT` only, `tenant_portal.read_own_bills`)
- `GET /api/v1/tenant/me/tenancy`
- `GET /api/v1/tenant/me/invoices`
- `GET /api/v1/tenant/me/invoices/:id`
- `GET /api/v1/tenant/me/payments`
- `GET /api/v1/tenant/me/deposit`

### Owner Endpoints (`OWNER` role + capability permission)
- **Dashboard & Subscriptions:**
  - `GET /api/v1/dashboard/summary`
  - `GET /api/v1/subscriptions/plans`, `GET /api/v1/subscriptions/me`, `GET / POST /api/v1/subscriptions/payments`
- **Properties, Room Categories, Rooms & Uploads:**
  - `GET / POST /api/v1/properties`, `GET / PATCH /api/v1/properties/:id`, `POST /api/v1/properties/:id/archive` *(list returns ACTIVE only; `recordState=ARCHIVED` or `ALL` for others)*
  - `GET / POST /api/v1/properties/:propertyId/electricity-rates`
  - `GET / POST /api/v1/room-categories`, `GET / PATCH /api/v1/room-categories/:id`, `POST /api/v1/room-categories/:id/archive`
  - `GET /api/v1/rooms` *(all owner rooms; filters: `propertyId`, `categoryId`, `occupancyStatus`, `status`, `recordState`; ACTIVE only by default)*
  - `GET / POST /api/v1/properties/:propertyId/rooms`, `POST /api/v1/properties/:propertyId/rooms/bulk` *(supports `categoryId` auto-pricing)*
  - `GET / PATCH /api/v1/rooms/:id`, `POST /api/v1/rooms/:id/archive`
  - `POST /api/v1/uploads` *(multipart `file`, max 5MB JPEG/PNG/WEBP/PDF → `{ url, filename, mimeType, size, storage }`)*
- **Tenants, Bulk Import, Tenancies, Members, Transfers & Checkout:**
  - `GET / POST /api/v1/tenants` *(supports `isExistingTenant: true` with `roomId`, `startsOn`, `monthlyRent`, `dueDay`, `securityDepositAmount`, `electricityMeterReading`, `members`)*
  - `GET /api/v1/tenants/bulk-import/sample` *(downloads sample JSON template)*, `POST /api/v1/tenants/bulk-import` *(JSON body or multipart `.json` file)*
  - `GET / PATCH /api/v1/tenants/:id`, `PUT /api/v1/tenants/:id/login`, `POST /api/v1/tenants/:id/archive`
  - `GET / POST /api/v1/tenancies` *(list includes `currentMonthlyRent` & `activeRentTerm`)*, `GET /api/v1/tenancies/:id`
  - `GET / POST /api/v1/tenancies/:id/members`, `PATCH /api/v1/tenancies/:id/members/:memberId`, `POST /api/v1/tenancies/:id/members/:memberId/leave`
  - `GET / POST /api/v1/tenancies/:id/rent-terms`
  - `POST /api/v1/tenancies/:id/transfer`, `POST /api/v1/tenancies/:id/checkout`
- **Utilities, Invoices, Payments & Deposits:**
  - `GET /api/v1/rooms/:roomId/utility-configs`, `PUT /api/v1/rooms/:roomId/utility-configs/:utilityType`
  - `GET / POST /api/v1/rooms/:roomId/meter-readings`, `GET / POST /api/v1/utility-charges`
  - `GET /api/v1/invoices` *(filters: `tenancyId`, `billingYear`, `billingMonth`, `status`, `overdueOnly=true`, `unpaidOnly=true`, `collectionStatus=PAID|PARTIAL|UNPAID`)*, `POST /api/v1/invoices/draft`, `GET / PATCH /api/v1/invoices/:id`, `POST /api/v1/invoices/:id/issue`, `POST /api/v1/invoices/:id/void`
  - `GET / POST /api/v1/payments`, `GET /api/v1/payments/:id`, `POST /api/v1/payments/:id/reverse`
  - `GET /api/v1/deposits/:tenancyId`, `POST /api/v1/deposits/:tenancyId/transactions`, `POST /api/v1/deposits/:tenancyId/settle`
- **Expenses, Reports, Exports & Audit Logs:**
  - `GET / POST /api/v1/expenses`, `GET / PATCH /api/v1/expenses/:id`, `POST /api/v1/expenses/:id/void`
  - `GET /api/v1/reports/financial`, `GET /api/v1/reports/dues`
  - `GET /api/v1/exports/invoices/:id/pdf`, `/payments/:id/pdf`, `/deposits/:tenancyId/pdf`, `/reports/financial/pdf`
  - `GET /api/v1/exports/payments/excel`, `/expenses/excel`, `/invoices/excel`, `/dues/excel`, `/reports/financial/excel`
  - `GET /api/v1/audit-logs` *(owner's own scoped records only)*

**Never called on Mobile:** `/api/v1/admin/*`, `/api/v1/jobs/*`.

---

## 2. Standard Response & Error Envelopes

- **Item response:** `{ "success": true, "data": { "<entity>": ... } }`
- **Paginated list:** `{ "success": true, "data": [ ... ], "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }`
- **Notifications list (`GET /api/v1/notifications`):** `{ "success": true, "data": [ ... ], "unreadCount": 3, "meta": { ... } }` *(top-level `unreadCount` beside `data` and `meta`)*
- **Error response:** `{ "success": false, "code": "CONFLICT" | "FORBIDDEN" | "UNAUTHORIZED" | "BAD_REQUEST" | "NOT_FOUND", "message": "...", "details"?: ... }`

---

## 3. Flutter Test Plan (`mobile/test/`)

### Unit Tests (`test/unit/`)
1. **Auth Role Restriction:** Verify `AuthRepository.login()` calls `/auth/logout` and throws `UnsupportedMobileRoleException` when `user.role == "SUPER_ADMIN"`, while accepting `"OWNER"` and `"TENANT"`.
2. **Money Paise Math:** Verify `toPaise("1166.75") == 116675`, `sumPaise` exact equality validation for payment item allocations, rejecting unallocated or over-allocated values.
3. **Date Formatting & Intervals:** Verify `YYYY-MM-DD` wire serialization and `DD/MM/YYYY` IST presentation.
4. **Error Mapper:** Verify `401`, `403` (tenant portal disabled vs missing capability), `409`, and `400` Zod field validation mapping.

### Widget & Navigation Tests (`test/widget/`)
1. **Role Routing:** Authenticated `OWNER` cannot navigate to `/tenant/*`; authenticated `TENANT` cannot navigate to `/owner/*`.
2. **Permission Gating:** `PermissionGate` hides `Reverse Payment` button when `payment.reverse` is absent and hides `Settle Deposit` when only `deposit.receive` is granted.
3. **Partial Payment Allocation UI:** Submitting payment stays disabled until item allocation sum matches total payment amount exactly.
4. **Notification Privacy & Portal Revocation:** Returning `403 "Tenant portal access is disabled"` triggers token wipe and renders `/portal-revoked`.
