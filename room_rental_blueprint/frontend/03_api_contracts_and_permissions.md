# 03 — Backend API Contracts & Permissions (Super Admin Scope)

All API endpoints below are verified against the implemented Express backend (`backend/src/routes/` & Swagger `/api/docs/openapi.json`).

---

## 1. Authentication & Session

| Method | Path | Access / Permission | Payload / Response Summary |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Public | Body: `{ identifier, password }` (or `{ email/mobile_no, password }`). Returns `{ user, token, permissions }` + sets `HttpOnly` `access_token` cookie. **Frontend must reject if `user.role !== "SUPER_ADMIN"`.** |
| `POST` | `/api/v1/auth/logout` | Public / Auth | Clears `access_token` cookie and records `LOGOUT` audit entry. |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns `{ user, permissions }`. Used on app boot to verify `user.role === "SUPER_ADMIN"` and hydrate RBAC capabilities. |

---

## 2. Owner Governance & Subscriptions (`/api/v1/admin`, `/api/v1/subscriptions`)

| Method | Path | Permission Required | Payload / Notes |
|---|---|---|---|
| `GET` | `/api/v1/admin/owners` | `SUPER_ADMIN` | Query: `page`, `limit`. Returns paginated `AdminOwnerSummary[]` (`propertyCount`, `roomCount`, `liveSubscription`). |
| `GET` | `/api/v1/admin/owners/:id` | `SUPER_ADMIN` | Returns full `AdminOwnerDetail` including `subscriptions[]` and `payments[]`. |
| `POST` | `/api/v1/admin/owners/:id/subscriptions` | `SUPER_ADMIN` + `subscription.verify` | Body: `{ planId (uuid), state: "TRIAL" \| "ACTIVE", startsAt?, endsAt? }`. Atomically assigns subscription snapshot. |
| `GET` | `/api/v1/admin/subscription-payments` | `SUPER_ADMIN` + `subscription.verify` | Query: `status?` (`PENDING \| VERIFIED \| REJECTED`), `page`, `limit`. |
| `POST` | `/api/v1/admin/subscription-payments/:id/verify` | `SUPER_ADMIN` + `subscription.verify` | Body: `{ decision: "VERIFIED" \| "REJECTED", rejectionReason? }`. Note: `rejectionReason` is **required** when `REJECTED` and **forbidden** when `VERIFIED`. |
| `GET` | `/api/v1/subscriptions/plans` | Authenticated | Lists active `Plan[]` (`code`, `name`, `tier`, `billingInterval`, `price`, `propertyLimit`, `roomLimit`, `trialDays`, `graceDays`). |

---

## 3. Super Admin RBAC Management (`/api/v1/admin/...`)

All RBAC endpoints require `SUPER_ADMIN` role + **`rbac.manage`** permission:

| Method | Path | Purpose & Constraints |
|---|---|---|
| `GET` | `/api/v1/admin/permissions` | Full permission catalog (`id`, `code`, `name`, `module`). |
| `GET` | `/api/v1/admin/roles` | Query: `accountRole?`, `isActive?`, `includeSystem?`. Returns roles with `permissionCodes` & `assignedUserCount`. |
| `POST` | `/api/v1/admin/roles` | Create custom role `{ name, accountRole, description?, permissionCodes[] }`. Privilege escalation rejected (`403`). |
| `GET` | `/api/v1/admin/roles/:id` | Get single role details. |
| `PATCH` | `/api/v1/admin/roles/:id` | Edit custom role `{ name?, description?, isActive? }`. System roles (`isSystem: true`) return `409`. |
| `POST` | `/api/v1/admin/roles/:id/disable` | Disable custom role. Protects system roles & last active `SUPER_ADMIN` (`409`). |
| `PUT` | `/api/v1/admin/roles/:id/permissions` | Replace `permissionCodes[]` atomically. Rejects system roles (`409`), unknown codes (`400`), and privilege escalation (`403`). |
| `GET` | `/api/v1/admin/users/:userId/roles` | View user's `roles[]` and derived `effectivePermissions[]`. |
| `POST` | `/api/v1/admin/users/:userId/roles` | Assign `{ roleId }` to user. Requires matching `user.role === role.accountRole` (`400`) & active role (`409`). |
| `PUT` | `/api/v1/admin/users/:userId/roles` | Replace user's `roleIds[]` atomically. Blocks removing the last active `SUPER_ADMIN` (`409`). |
| `DELETE` | `/api/v1/admin/users/:userId/roles/:roleId` | Revoke role assignment. Blocks removing the last active `SUPER_ADMIN` (`409`). |

---

## 4. Platform Audit Logs (`/api/v1/audit-logs`)

| Method | Path | Permission Required | Query Filters |
|---|---|---|---|
| `GET` | `/api/v1/audit-logs` | `SUPER_ADMIN` + `audit.read` | `actorId`, `entityType`, `entityId`, `action` (`CREATE \| UPDATE \| DELETE \| VIEW \| APPROVE \| REJECT \| REVERSE \| LOGIN \| LOGOUT`), `fromDate`, `toDate`, `page`, `limit`. Sensitive secrets/Aadhaar values arrive `[REDACTED]`. |

---

## 5. Background Jobs & Notifications (`/api/v1/jobs`, `/api/v1/notifications`)

| Method | Path | Permission Required | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/jobs/executions` | `SUPER_ADMIN` + `jobs.manage` | List execution history (`jobName`, `status`, `attempts`, `summary`, `error`, timestamps). |
| `POST` | `/api/v1/jobs/monthly-billing/run` | `SUPER_ADMIN` + `jobs.manage` | Trigger idempotent monthly billing `{ billingYear?, billingMonth?, autoIssue?, dueDaysAfterIssue? }`. |
| `POST` | `/api/v1/jobs/overdue-reminders/run` | `SUPER_ADMIN` + `jobs.manage` | Trigger daily overdue invoice check `{ asOfDate? }`. |
| `POST` | `/api/v1/jobs/subscription-automation/run` | `SUPER_ADMIN` + `jobs.manage` | Process `TRIAL`/`ACTIVE`/`GRACE`/`EXPIRED` transitions `{ notifyWithinDays? }`. |
| `GET` | `/api/v1/notifications` | `notification.read` | Admin header bell & unread count. |
| `POST` | `/api/v1/notifications/:id/read` | `notification.read` | Mark single notification read. |
| `POST` | `/api/v1/notifications/read-all` | `notification.read` | Mark all unread in-app notifications read. |

---

## Verified Backend Gaps to Note Before Implementing UI

1. **Plan CRUD (`POST/PATCH /api/v1/admin/plans`)** is not yet implemented on the backend; `/api/v1/subscriptions/plans` is read-only. Therefore `/admin/plans` in Phase 1 should be **read-only** unless Plan write APIs are added later.
2. **Owner Account Suspend / Reactivate / Delete Endpoints** (`Q19`) do not yet exist in `adminRoutes.ts` (current `adminRoutes.ts` manages owner listing, detail, subscription assignment, and payment verification). Keep UI actions strictly aligned to implemented endpoints and add a clear placeholder/future badge if needed.
3. **Pagination Envelope:** List endpoints return `{ success: true, data: T[], meta: { page, limit, total, totalPages } }`, while single-entity responses return `{ success: true, data: { ... } }`.
