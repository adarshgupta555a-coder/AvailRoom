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
- **Roommate Aadhaar is optional.** Leave out `aadhaar_number` or send `null` or an empty string. If given, it must have 12 digits. Name and mobile are still required.
- **Overdue reminders:** a tenant who has not chosen `overdueReminderDays` gets the owner's setting, or 3 if the owner has none.
- **Admin subscription payments:** each item now has `owner: { id, name, email, mobile_no }` and `plan: { id, name, price }`.

## New

- `GET /api/v1/tenant/me/invoices/:id/pdf`: the tenant's own issued invoice.
- `GET /api/v1/tenant/me/payments/:id/pdf`: the tenant's own payment receipt. Reversed payments return 404.
- `GET /api/v1/tenant/me/tenancy` also returns `dueDay` and `visibility: { showOutstanding, showDeposit, showDueDates }`.
- `PATCH /api/v1/tenancies/:id/portal-visibility` (owner): send any of those three switches. All default to `true`. The app must hide the data; the API still returns it.
- `PATCH /api/v1/admin/owners/:id/status` (Super Admin): `{ "status": "SUSPENDED", "reason": "..." }` or `{ "status": "ACTIVE" }`. Returns `owner: { id, status, suspendedAt }`. The admin owner list and detail also return `status` and `suspendedAt`.
- A suspended owner gets 403 with code `ACCOUNT_SUSPENDED` on login, refresh and every owner request. Show a "contact support" message and log out. Their data is kept and their tenants can still log in.

## Not changed

- New owners can still log in straight after registering; there is no approval step before first login.
- Meter readings and rates are not in the tenant's bill detail (marked optional in the request).

Swagger at `/api/docs` now matches the routes.
