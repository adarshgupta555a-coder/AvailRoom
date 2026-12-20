# 04 — Primary Tenant Portal, Privacy Rules & Notifications

## 1. Primary Tenant Scope & Privacy Boundaries

Sirf **Primary Tenant** (`User.role === "TENANT"` linked via `Tenant.user_id`) login kar sakta hai jab owner ne `portalEnabled: true` rakha ho aur tenancy `ACTIVE` ho.

### Strict Data Privacy Rules
Backend strict projections enforce karta hai; Flutter Tenant Portal UI ko bhi kabhi ye fields request ya display nahi karne chahiye:
- **Never show in Tenant Portal:**
  - `DRAFT` or `VOID` invoices (`ISSUED` invoices only)
  - `REVERSED` payments
  - Owner's property/room photos, internal expenses, financial P&L reports, or subscription details
  - Primary tenant or co-resident (`TenantMember`) Aadhaar numbers, Aadhaar images, Aadhaar addresses, or co-resident mobile/email PII (only `name`, `relationship`, `joinedOn`, `leftOn` are permitted)
  - `TenantMember` login creation (members have no login)

---

## 2. Tenant Bottom Navigation & Screens (`tenant_portal`)

4 clean bottom tabs:
1. **Home (`/tenant/dashboard`)** — `GET /api/v1/tenant/me/tenancy`
   - Displays current room (`roomNumber`, `floor`, `propertyName`, `propertyAddressLine1`, `propertyCity`), active monthly rent (`currentMonthlyRent`, `currentRentEffectiveFrom`), total `outstandingTotal` banner (highlighted if > 0), and co-resident names (`members`: `name`, `relationship`, `joinedOn`, `leftOn`).
2. **Bills (`/tenant/bills`)** — `GET /api/v1/tenant/me/invoices` & `GET /api/v1/tenant/me/invoices/:id`
   - Filter by `billingYear` / `billingMonth`.
   - Each card shows period, issue/due dates, `totalAmount`, `paidAmount`, `outstandingAmount`, `collectionStatus` (`PAID`, `PARTIAL`, `UNPAID`), and `OVERDUE` chip (`isOverdue`).
   - Detail bottom sheet/page shows itemized lines (`RENT`, `ELECTRICITY` units/charge, `WATER`, `OTHER`) with `allocatedAmount` and `remainingAmount` per line item.
3. **Payments (`/tenant/payments`)** — `GET /api/v1/tenant/me/payments`
   - Filter by `fromDate` / `toDate`.
   - Lists confirmed `POSTED` payments (`amount`, `method`, `paidOn`, `reference`) and expandable item-wise allocations.
4. **Deposit (`/tenant/deposit`)** — `GET /api/v1/tenant/me/deposit`
   - Displays `status` (`HELD`, `PARTIALLY_SETTLED`, `SETTLED`), `heldBalance`, totals (`totalReceived`, `totalDeducted`, `totalAdjusted`, `totalRefunded`), transaction timeline, and settlement snapshot (when settled).
   - Header Bell opens **Notifications (`/notifications`)**.

---

## 3. Immediate Access Revocation UX (Checkout / Portal Disabled)
Jab Owner tenancy checkout process karega (`POST /api/v1/tenancies/:id/checkout`) ya `portalEnabled: false` karega:
1. Next API call from Tenant's phone returns **`403 Forbidden`** (`"Tenant portal access is disabled"` or `"No active tenancy authorized for tenant portal"`).
2. `Dio` interceptor detects `403` on a `TENANT` session:
   - Deletes stored JWT from `flutter_secure_storage`.
   - Clears Riverpod caches and local temp files.
   - Navigates immediately to `/portal-revoked` screen explaining: *"Your rental portal session has ended because your tenancy was checked out or portal access was disabled by your property owner."*

---

## 4. Shared In-App Notifications, Preferences & Push (FCM)

Available to both **`OWNER`** and **`TENANT`** (strictly scoped to caller's `userId`):

### APIs
- `GET /api/v1/notifications?channel=&unreadOnly=&page=&limit=` → returns `data[]` + `unreadCount` + `meta`.
- `POST /api/v1/notifications/:id/read` → mark single item read.
- `POST /api/v1/notifications/read-all` → clear all unread `IN_APP` items.
- `GET /api/v1/notifications/preferences` & `PUT /api/v1/notifications/preferences`:
  - `inAppEnabled` (`bool`)
  - `emailEnabled` (`bool`)
  - `pushEnabled` (`bool`)
  - `overdueReminderDays` (`1..60` days cadence)
- `POST /api/v1/notifications/devices` (`{ token, platform: "ANDROID" | "IOS" }`)
- `DELETE /api/v1/notifications/devices/:token`

### Supported Events & Push Tap Deep Linking
FCM push messages include `data: { eventType, notificationId }` for deep-link routing:

| `eventType` | Recipient | Trigger (Realtime / Scheduled) | Key `payload` Fields | Push Tap Target |
|---|---|---|---|---|
| `INVOICE_ISSUED` | Tenant | Manual `POST /invoices/:id/issue` **&** Monthly Billing (`1st of month, 00:05 IST`) | `invoiceId`, `tenancyId`, `billingYear`, `billingMonth`, `totalAmount`, `dueDate` | Tenant Invoice Detail (`/tenant/bills/:invoiceId`) |
| `PAYMENT_RECEIVED` | Owner & Tenant | Realtime on `POST /api/v1/payments` | `paymentId`, `tenancyId`, `amount`, `method`, `paidOn` | Payments tab / Receipt detail |
| `OVERDUE_REMINDER` | Tenant & Owner | Daily Scheduled (`09:00 AM IST`) when `dueDate <= today` (fires **on exact due date** `daysOverdue = 0` as *"Due Today"*, then on day 1 overdue & every `overdueReminderDays` cadence) | `invoiceId`, `tenancyId`, `outstandingAmount`, `daysOverdue` | Invoice / Overdue Detail |
| `TENANT_CHECKOUT` | Owner *(Tenant `SKIPPED` when portal revoked)* | Realtime on `POST /tenancies/:id/checkout` | `checkoutId`, `tenancyId`, `checkoutDate`, `pendingAmountSnapshot` | Owner Tenancy History (Tenant sees `/portal-revoked` if logged in) |
| `SUBSCRIPTION_EXPIRY` | Owner | Daily Scheduled (`00:15 AM IST`) | `subscriptionId`, `state`, `endsAt` | `/owner/subscriptions` |
| `PAYMENT_VERIFIED` | Owner | Realtime on `POST /admin/subscription-payments/:id/verify` (`VERIFIED` or `REJECTED`) | `paymentId`, `subscriptionId`, `status`, `amount` | `/owner/subscriptions` |

### Scheduled Automation Jobs (Total 3 Schedules — `Asia/Kolkata`)
1. **Monthly Billing (`5 0 1 * *` — 1st of every month, 00:05 IST):** Generates & issues monthly invoices for active tenancies (with prorated rent & unbilled utilities) and dispatches `INVOICE_ISSUED`.
2. **Due-Day & Overdue Reminders (`0 9 * * *` — Daily, 09:00 IST):** Evaluates all unpaid `ISSUED` invoices with `dueDate <= today` and dispatches `OVERDUE_REMINDER` (`daysOverdue === 0` on the due date itself, then per `overdueReminderDays`).
3. **Subscription Lifecycle (`15 0 * * *` — Daily, 00:15 IST):** Transitions `TRIAL → GRACE → EXPIRED` and dispatches `SUBSCRIPTION_EXPIRY` alerts.

> **Infra Note:** On free-tier Render (`ENABLE_BACKGROUND_WORKERS=false`), these 3 schedules run via `.github/workflows/scheduled-jobs.yml`. On a 24/7 VPS with Redis (`ENABLE_BACKGROUND_WORKERS=true`), BullMQ runs the exact same 3 schedules automatically.

**Payload Rule:** Never expect secrets, tokens, or Aadhaar data inside notification `payload`—backend redacts them as `[REDACTED]`.
