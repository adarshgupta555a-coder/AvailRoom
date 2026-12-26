# Backend changelog for the mobile app

Status: implemented and tested locally. **Not deployed yet.**
Paths and the `{ success, data, meta }` response format are unchanged. New fields are additions.

## The app must handle

1. **Everyone logs in once after the deploy.** Tokens issued before it are rejected with 401.
2. **Save the new `refreshToken` from every `POST /auth/refresh`.** The old one stops working. A retry with the last token is accepted for 60 seconds; reusing it later ends that device's session.
3. **Archived records are hidden by default** in `GET /properties`, `/properties/:id/rooms` and `/rooms`. Use `?recordState=ARCHIVED` or `?recordState=ALL` to see them. The app's workaround can go.

## Changed

- **Logout:** `POST /auth/logout` ends this device's session. Send the access token, and optionally `{ "refreshToken": "..." }` in case the access token has expired. It always returns 200. An access token already issued stays valid until it expires (1 day by default).
- **Password change or reset** ends the refresh sessions on all devices, including the one used.
- **Refresh limit:** 300 requests per 15 minutes per IP, separate from the login limit.
- **Body size:** JSON up to 1 MB. Larger bodies return 413 with code `PAYLOAD_TOO_LARGE`.
- **Mobile numbers** are saved as `+919876543210`. Spaces, dashes and a leading 0 are accepted, and +91 is added when there is no country code. Existing numbers are not rewritten, but login and duplicate checks match every format.
- **Roommate Aadhaar is optional.** Leave out `aadhaar_number` or send `null` or an empty string. Name and mobile are still required.
- **Aadhaar numbers are checked** when creating, editing or importing tenants and roommates. A number must have 12 digits (spaces or dashes are fine), not start with 0 or 1, and have a correct check digit; otherwise the API returns 400. Blank is saved as `null`. When editing, send `aadhaar_number` only if it changed, because an older saved number may not pass the check.
- **Overdue reminders:** a tenant who has not chosen `overdueReminderDays` gets the owner's setting, or 3 if the owner has none.
- **Admin subscription payments:** each item now has `owner: { id, name, email, mobile_no }` and `plan: { id, name, price }`.

## New

- `POST /api/v1/invoices/generate` (owner): the "Generate" button. Send `{}` for the current month, or `{ "billingYear": 2026, "billingMonth": 12 }`. Add `"dueDay": 5` to bill only tenants due on the 5th, or `"tenancyIds": [...]` to bill only the selected tenants. It makes a draft for every active tenant and can be pressed again safely. The response has:
  - `created`: new drafts. Let the owner check each one, then call `POST /invoices/:id/issue`.
  - `pendingUtilities`: tenants not billed because an electricity or water charge is missing (`missingUtilities`). Add the charge and generate again, or send `"includePendingUtilities": true` to bill without it.
  - `failed`: tenants that could not be billed, with a `reason`.
  - `alreadyInvoicedCount`: tenants who already have an invoice for that month.
- `GET /api/v1/invoices/collection` (owner): the rent collection screen. Each row is one amount to collect.
  - `?section=OVERDUE_BOTH`: due date passed, rent and electricity/water both unpaid. `TODAY`: due today. `OVERDUE_PARTIAL`: due date passed, not both unpaid (only rent, only electricity/water, or another charge). `UPCOMING`: due later, for early payers. Leave `section` out to get all. `?search=` matches tenant name, mobile or room number. `page` and `limit` work as usual, and `counts` gives the number in each section for the current search.
  - Row: `section, tenancyId, tenantName, mobile_no, roomNumbers, billingYear, billingMonth, dueDate, invoiceId, invoiceStatus, unpaidParts, outstandingAmount, rentOutstanding, utilityOutstanding, monthlyRent, missingUtilities`.
  - `invoiceId: null` means that month is not invoiced yet, so the three outstanding amounts are `null`. Create it with `POST /invoices/draft` using the row's `tenancyId`, `billingYear` and `billingMonth`. Next month appears once this month is invoiced, for tenants who pay early.
  - `dueDate: null` means no `dueDay` is set. These are listed last.
- `POST /api/v1/invoices/draft`: `dueDate` is now optional. By default it is the tenancy's `dueDay` in the billing month, the issue date if that day has passed, or 7 days after the issue date if no `dueDay` is set.
- `GET /api/v1/tenant/me/invoices/:id/pdf`: the tenant's own issued invoice.
- `GET /api/v1/tenant/me/payments/:id/pdf`: the tenant's own payment receipt. Reversed payments return 404.
- **New invoice and receipt PDF design**, for owners and tenants. URLs and file names are unchanged, so the app needs no change. The PDFs now show names, mobile numbers, room, property address, meter readings and payments received.
- `GET /api/v1/tenant/me/tenancy` also returns `dueDay` and `visibility: { showOutstanding, showDeposit, showDueDates }`.
- `PATCH /api/v1/tenancies/:id/portal-visibility` (owner): send any of those three switches. All default to `true`. The app must hide the data; the API still returns it.
- `PATCH /api/v1/admin/owners/:id/status` (Super Admin): `{ "status": "SUSPENDED", "reason": "..." }` or `{ "status": "ACTIVE" }`. Returns `owner: { id, status, suspendedAt }`. The admin owner list and detail also return `status` and `suspendedAt`.
- A suspended owner gets 403 with code `ACCOUNT_SUSPENDED` on login, refresh and every owner request. Show a "contact support" message and log out. Their data is kept and their tenants can still log in.

## Not changed

- New owners can still log in straight after registering; there is no approval step before first login.
- Meter readings and rates are not in the tenant's bill detail API (marked optional in the request). They are printed on the invoice PDF.

Swagger at `/api/docs` now matches the routes.
