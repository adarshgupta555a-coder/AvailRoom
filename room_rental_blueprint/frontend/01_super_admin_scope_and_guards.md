# 01 — Super Admin Scope, Authentication & Security Guards

## Core Rule: System Admin (`SUPER_ADMIN`) Exclusive Access

Is build mein frontend **exclusively `SUPER_ADMIN` users** ke liye scoped hai.

### 1. Authentication Flow (`(auth)/login`)
- **Login endpoint:** `POST /api/v1/auth/login`
  - Payload: `{ identifier, password }` (email or mobile number + password).
  - Backend response (`200 OK`): `{ success: true, data: { user: { id, name, email, mobile_no, role }, token, permissions: string[] } }` + sets `HttpOnly` cookie `access_token`.
- **Immediate Role Enforcement on Login:**
  1. Login response milte hi check karein: `data.user.role === "SUPER_ADMIN"`.
  2. Agar `user.role !== "SUPER_ADMIN"` (`"OWNER"` ya `"TENANT"`):
     - Immediately `POST /api/v1/auth/logout` call karein taaki cookie clear ho.
     - Local auth state / token store na karein.
     - User ko explicit error dikhayein: `"Only System Administrators (SUPER_ADMIN) can sign in to this portal."`
- **Public Registration (`/register`):**
  - Backend `POST /api/v1/auth/register` sirf `OWNER` accounts register karta hai.
  - Admin-only portal build mein `/register` par public owner signup disable rakhein aur login page se `/register` link hata dein (ya `/register` par redirect to `/login` rakhein).

---

### 2. Session Hydration (`AuthProvider` & `GET /api/v1/auth/me`)
- Page reload par `AuthProvider` `GET /api/v1/auth/me` call karega (`withCredentials: true` + optional Bearer header fallback).
- Hydration validation:
  - `user` missing ya `401` → redirect to `/login`.
  - `user.role !== "SUPER_ADMIN"` → force logout + redirect to `/login` with access-denied message.
  - Effective permissions array (`permissions: string[]`) `AuthContext` mein store karein (live server source; permission change hone par `/auth/me` refetch/invalidate karein).

---

### 3. Multi-Layer Guards

| Layer | File Location | Enforcement |
|---|---|---|
| **Auth & Role Guard** | `src/components/guards/AuthGuard.tsx` | Verifies authenticated session AND `user.role === "SUPER_ADMIN"`. Non-admin accounts immediately redirected/logged out. |
| **Capability Guard** | `src/components/guards/PermissionGuard.tsx` | Checks `permissions.includes(requiredCode)` (e.g., `subscription.verify`, `rbac.manage`, `audit.read`, `jobs.manage`). Hides/disables unauthorized buttons & blocks direct page URL entry with 403 `ErrorState`. |
| **Admin Layout Shell** | `src/app/(admin)/admin/layout.tsx` | Wraps every `/admin/*` route inside `AuthGuard(allowedRole="SUPER_ADMIN")` + sidebar/header shell. |
| **Dormant Role Groups** | `src/app/(owner)/...`, `src/app/(tenant)/...` | Phase 1 mein unlinked/locked: direct access par redirect to `/admin/dashboard` (for `SUPER_ADMIN`) or `/login` (otherwise). |

---

### 4. Global HTTP Error Interceptors (`src/lib/api/apiClient.ts`)
- `baseURL`: `process.env.NEXT_PUBLIC_API_URL` (e.g. `http://localhost:8000`) with `withCredentials: true`.
- `401 Unauthorized`: Clear client session cache (`queryClient.clear()`) and redirect to `/login`.
- `403 Forbidden`: Show toast / inline `ErrorState` without logging out valid Super Admin (e.g., if a restricted custom `SUPER_ADMIN` role lacks `jobs.manage` or `subscription.verify`).
- `409 Conflict` / `400 Bad Request`: Surface structured `error.message` & field validation issues cleanly inside React Hook Form.

---

### 5. Privacy & Security Hygiene (Frontend)
- Kabhi bhi Aadhaar images, raw Aadhaar numbers, ya passwords client logs, URLs, ya persistent storage mein store na karein.
- Sensitive values (`[REDACTED]`) ko Audit Logs viewer mein as-is redacted format mein render karein.
- Last-active `SUPER_ADMIN` protection aur system-role lock errors (`409 Conflict` from backend RBAC APIs) ko clear confirmation/alert dialogs mein handle karein.
