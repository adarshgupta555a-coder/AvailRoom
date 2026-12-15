# 01 — Mobile Authentication, Role Isolation & Security Guards

## 1. Strict Mobile Role Policy (`OWNER` & `TENANT` Only)

Flutter app sirf **`OWNER`** aur **`TENANT`** users ko allow karega. **`SUPER_ADMIN` accounts ke liye app completely locked rahega.**

### Login Enforcement Sequence (`POST /api/v1/auth/login`)
1. User enters `identifier` (email or `+91...` mobile number) and `password`.
2. Client sends `POST /api/v1/auth/login` with `{ identifier, password }`.
3. **If backend returns `403 "Tenant portal access is disabled"`:**
   - Show clear informational dialog: *"Your tenant portal access is currently disabled or checked out. Please contact your property owner."*
4. **If backend returns `200 OK`:** Inspect `data.user.role`:
   - **If `role === "SUPER_ADMIN"`:**
     - **DO NOT** save JWT token or navigate to home.
     - Immediately call `POST /api/v1/auth/logout` with the returned token so server records `LOGOUT`.
     - Display blocking error banner: *"System Administrator accounts must use the Avail Rent Web Admin Panel. Mobile login is restricted to Owners and Tenants."*
   - **If `role === "OWNER"`:**
     - Persist JWT securely in `flutter_secure_storage`.
     - Hydrate `permissions` set from response (`data.permissions`).
     - Register FCM device token (`POST /api/v1/notifications/devices`).
     - Navigate to Owner shell (`/owner/dashboard`).
   - **If `role === "TENANT"`:**
     - Verify `data.permissions.includes("tenant_portal.read_own_bills")`.
     - Persist JWT securely (`ownerId` claim embedded inside JWT by backend).
     - Register FCM device token (`POST /api/v1/notifications/devices`).
     - Navigate to Tenant shell (`/tenant/dashboard`).

---

## 2. Owner Self-Registration (`POST /api/v1/auth/register`)
- Mobile onboarding screen allows **Owners only** to register:
  - `name` (min 2 chars)
  - `mobile_no` (E.164 format, e.g. `+919876543210`)
  - `email` (optional at registration — matching backend Q23!)
  - `password` (min 8 chars)
- Note: Tenants **cannot** self-register. Primary Tenant credentials are created/managed solely by the Owner inside the Owner Tenants screen (`POST /api/v1/tenants` and `PUT /api/v1/tenants/:id/login`).

---

## 3. Session Hydration on App Launch (`GET /api/v1/auth/me`)
1. On splash screen (`AppBootstrap`):
   - Read stored JWT from `flutter_secure_storage`.
   - If absent → redirect to `/login`.
   - Call `GET /api/v1/auth/me` with `Authorization: Bearer <token>`.
2. Evaluate response:
   - `200 OK`:
     - Re-verify `user.role === "OWNER" || user.role === "TENANT"`. (If `SUPER_ADMIN` ever appears, clear token & force `/login`).
     - Replace cached `permissions` Set from server (never rely on stale local permission flags!).
   - `401 Unauthorized` (expired/invalid JWT):
     - Delete token from `flutter_secure_storage`, reset Riverpod caches, route to `/login`.
   - `403 Forbidden` (`"Tenant portal access is disabled"`):
     - Owner disabled `portalEnabled` or processed checkout! Immediately clear token, unregister local cached portal data, and route to `/login?reason=portal_disabled`.

---

## 4. `Dio` Interceptors & Error Handling

```text
Request  ──► AuthInterceptor (inject Authorization: Bearer <jwt>)
         ──► RequestTimeout (15s connect, 20s receive; 60s for PDF/XLSX exports)
Response ──► 2xx -> pass through
         ──► 401 -> wipe secure storage -> force GoRouter to /login
         ──► 403 -> if TENANT & portal disabled -> wipe storage + route /login
                 -> else surface typed ForbiddenFailure (permission code missing)
         ──► 409 -> surface ConflictFailure (duplicate month, occupied room, insufficient balance, quota exceeded)
         ──► 400 -> map Zod validation details into form field errors
```

---

## 5. `GoRouter` Role-Locked Navigation Guards

| Target Route Prefix | Required Role | Unauthorized Redirect |
|---|---|---|
| `/login`, `/register`, `/splash` | Unauthenticated | Authenticated `OWNER` → `/owner/dashboard`; `TENANT` → `/tenant/dashboard` |
| `/owner/*` | `OWNER` only | `TENANT` → `/tenant/dashboard`; Unauth → `/login` |
| `/tenant/*` | `TENANT` only | `OWNER` → `/owner/dashboard`; Unauth → `/login` |
| `/notifications/*` | `OWNER` or `TENANT` (with `notification.read`) | Unauth → `/login` |

---

## 6. Logout & FCM Cleanup Protocol
When user taps **Logout**:
1. Attempt `DELETE /api/v1/notifications/devices/<currentFcmToken>` (best-effort, ignore 404).
2. Attempt `POST /api/v1/auth/logout` so backend records `AuditLog` `LOGOUT`.
3. Clear `flutter_secure_storage`, clear all Riverpod `ProviderContainer` / cached files (exported PDFs in app cache), and navigate cleanly to `/login`.
