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
| `eventType` | Recipient | Push Tap Target |
|---|---|---|
| `INVOICE_ISSUED` | Tenant | Owner/Tenant Invoice Detail (`/tenant/bills/:invoiceId`) |
| `PAYMENT_RECEIVED` | Tenant / Owner | Payments tab |
| `OVERDUE_REMINDER` | Tenant & Owner | Overdue Invoice Detail |
| `TENANT_CHECKOUT` | Tenant / Owner | Login / Tenancy History |
| `SUBSCRIPTION_EXPIRY` | Owner | `/owner/subscriptions` |
| `PAYMENT_VERIFIED` | Owner | `/owner/subscriptions` |

**Payload Rule:** Never expect secrets, tokens, or Aadhaar data inside notification `payload`—backend redacts them as `[REDACTED]`.
