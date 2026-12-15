# 04 — Super Admin Frontend Implementation Checklist

## Step-by-Step Build Order

### Phase 1: Core Infrastructure (`src/lib`, `src/theme`, `src/providers`, `src/i18n`)
- Configure `src/lib/api/apiClient.ts` (`axios` instance, `withCredentials: true`, base URL, `401` session reset, typed `ApiError` parser).
- Define `src/lib/api/endpoints.ts` matching exact `/api/v1/...` paths from [03_api_contracts_and_permissions.md](./03_api_contracts_and_permissions.md).
- Configure `src/lib/query/queryClient.ts`, `src/theme/*` (MUI theme + typography + responsive tables), `src/providers/AppProviders.tsx`, and `messages/{en,hi,gu}.json` (`next-intl`).
- Add `src/lib/utils/currency.ts` (`INR` formatting) and `src/lib/utils/date.ts` (`DD/MM/YYYY`, `Asia/Kolkata`).

### Phase 2: Exclusive System-Admin Auth & Guards
- Implement `AuthProvider` (`GET /api/v1/auth/me` hydration).
- Implement `src/components/guards/AuthGuard.tsx`:
  - Reject any non-`SUPER_ADMIN` user (`OWNER`, `TENANT`), trigger logout, and route back to `/login`.
- Implement `src/components/guards/PermissionGuard.tsx`:
  - Check `permissions.includes(code)` for `subscription.verify`, `rbac.manage`, `audit.read`, `jobs.manage`.
- Build `src/app/(auth)/login/page.tsx`:
  - React Hook Form + Zod (`identifier`, `password`).
  - Post-login check: if `response.user.role !== "SUPER_ADMIN"`, immediately clear session + display System Admin-only error alert.
  - Keep `/register` hidden/disabled in this admin build.

### Phase 3: Shared Admin Chrome & UI Kit (`src/components`)
- `ui/`: `AppButton`, `AppTextField`, `AppDialog`, `ConfirmDialog`, `StatusChip` (for `PENDING/VERIFIED/REJECTED`, `TRIAL/ACTIVE/GRACE/EXPIRED`, `SUCCEEDED/FAILED`), `AppDataGrid`.
- `layout/`: `AppSidebar` (Admin links gated by permission), `AppHeader` (Admin badge, language switcher `EN/HI/GU`, notification bell, logout), `AppBreadcrumbs`, `MobileNavigation`.
- `feedback/`: `LoadingState`, `EmptyState`, `ErrorState`.

### Phase 4: Super Admin Pages (`src/app/(admin)/admin/*` & `src/features/*`)
1. **Dashboard (`/admin/dashboard`):**
   - KPI summary cards (Owners count, Pending payment verifications, Active plans, Recent job runs).
   - Background Jobs monitor (`GET /api/v1/jobs/executions`) + manual trigger dialogs (`jobs.manage` only).
2. **Owners & Subscriptions (`/admin/owners`, `/admin/subscriptions`, `/admin/plans`):**
   - Paginated Owners DataGrid + Owner Detail drawer (`subscriptions` & `payments` history).
   - Assign Subscription modal (`TRIAL` / `ACTIVE` + plan selector from `/api/v1/subscriptions/plans`).
   - Read-only Plans matrix on `/admin/plans`.
3. **Payment Verification Queue (`/admin/payment-verification`):**
   - Status tabs (`ALL`, `PENDING`, `VERIFIED`, `REJECTED`).
   - Approve confirmation modal & Reject modal (enforcing `rejectionReason` >= 2 chars).
4. **RBAC Manager (`/admin/roles`):**
   - List roles (badge for `System Role` vs `Custom Role`).
   - Create/Edit/Disable custom role modal (system roles read-only).
   - Permission matrix editor grouped by module (disables privilege-escalating combinations).
   - User Role Assignment search & sync drawer (catches `409` last active Super Admin lock gracefully).
5. **Audit Logs (`/admin/audit-logs`):**
   - Filters (`action`, `entityType`, `entityId`, `actorId`, `fromDate`/`toDate`).
   - Expandable detail drawer showing `oldValues`, `newValues`, and `reason` safely.

---

## Required Frontend Verification Tests (`frontend/tests/`)

- **Unit (`tests/unit/`):**
  - `AuthGuard` blocks `OWNER` and `TENANT` tokens even when authenticated.
  - `PermissionGuard` hides/blocks UI when permission is missing.
  - `verifySubscriptionPayment` Zod schema requires `rejectionReason` on `REJECTED` and forbids it on `VERIFIED`.
  - Currency & IST `DD/MM/YYYY` formatters output expected strings.
- **Integration (`tests/integration/`):**
  - Login as `SUPER_ADMIN` navigates to `/admin/dashboard`.
  - Login as `OWNER` or `TENANT` calls `/logout` and renders admin-only denial message.
  - Approving/rejecting payment updates queue & invalidates owners/payments queries.
  - RBAC edit protects system roles and refreshes effective permissions.
