# 02 — Routes, Pages & Folder Architecture (Super Admin Only)

## Folder Usage Strategy

Aapke `frontend/` workspace mein saare folders already created hain. **Phase 1 (Super Admin Panel)** mein sirf shared infrastructure, `(auth)`, aur `(admin)` directories populate hongi; `(owner)` aur `(tenant)` folders future modules ke liye clean & untouched rahenge.

---

## Active vs Reserved Directories

### A. Active in Phase 1 (Super Admin Build)

```text
frontend/
├── public/
│   ├── images/                    # Brand logo, admin login illustration
│   ├── icons/                     # App favicons / sidebar SVG icons
│   └── locales/
├── messages/
│   ├── en.json                    # English copy (Admin UI)
│   ├── hi.json                    # Hindi copy
│   └── gu.json                    # Gujarati copy
├── src/
│   ├── app/
│   │   ├── layout.tsx             # Root Next.js layout + AppProviders
│   │   ├── page.tsx               # Redirects: authenticated SUPER_ADMIN -> /admin/dashboard, else /login
│   │   ├── not-found.tsx          # Branded 404 page
│   │   ├── error.tsx              # Global React error boundary
│   │   ├── globals.css
│   │   ├── (auth)/
│   │   │   └── login/page.tsx     # SUPER_ADMIN login screen (rejects OWNER/TENANT)
│   │   └── (admin)/
│   │       └── admin/
│   │           ├── layout.tsx     # AuthGuard(SUPER_ADMIN) + AppSidebar + AppHeader
│   │           ├── dashboard/page.tsx
│   │           ├── owners/page.tsx
│   │           ├── plans/page.tsx
│   │           ├── subscriptions/page.tsx
│   │           ├── payment-verification/page.tsx
│   │           ├── roles/page.tsx
│   │           └── audit-logs/page.tsx
│   ├── components/
│   │   ├── ui/                    # AppButton, AppDialog, AppDataGrid, AppTextField, StatusChip, ConfirmDialog
│   │   ├── layout/                # AppSidebar (Admin nav only), AppHeader, AppBreadcrumbs, MobileNavigation
│   │   ├── feedback/              # LoadingState, EmptyState, ErrorState
│   │   └── guards/                # AuthGuard, PermissionGuard
│   ├── features/
│   │   ├── auth/                  # Login form, useAuthSession, SUPER_ADMIN role assertion
│   │   ├── admin/                 # Owners directory, owner detail drawer, assign subscription modal
│   │   ├── subscriptions/         # Plans table & subscription payment verification drawer
│   │   ├── rbac/                  # AccessRole CRUD, Permission matrix editor, UserRoleAssignment dialog
│   │   ├── audit/                 # Audit log DataGrid, filters & JSON diff viewer
│   │   ├── notifications/         # Header bell icon, unread count, job alerts & preferences
│   │   └── dashboard/             # Admin KPI cards + background jobs monitor/triggers (jobs.manage)
│   ├── lib/
│   │   ├── api/                   # apiClient.ts, endpoints.ts, apiError.ts
│   │   ├── auth/                  # session.ts, permissions.ts
│   │   ├── query/                 # queryClient.ts
│   │   ├── utils/                 # currency.ts (INR), date.ts (DD/MM/YYYY, Asia/Kolkata), format.ts
│   │   └── constants/             # routes.ts, roles.ts
│   ├── providers/                 # AppProviders, MuiProvider, QueryProvider, AuthProvider
│   ├── theme/                     # theme.ts, palette.ts, typography.ts, components.ts
│   ├── i18n/                      # routing.ts, request.ts
│   ├── hooks/                     # useAuth.ts, usePermissions.ts, useDebounce.ts
│   └── types/                     # api.ts, auth.ts, common.ts
└── tests/
    ├── unit/                      # Guard tests, INR/date formatting, Zod validators
    └── integration/               # Super Admin login, verification & RBAC UI flows
```

### B. Reserved / Locked Until Owner & Tenant Phases
- `src/app/(auth)/register/` — Owner signup page (disabled in Admin-only phase; redirect to `/login`).
- `src/app/(owner)/owner/**` — Owner dashboard, properties, rooms, tenants, billing, expenses, reports.
- `src/app/(tenant)/tenant/**` — Tenant self-service portal.
- `src/features/{properties,rooms,tenants,tenancies,members,transfers,utilities,invoices,payments,deposits,expenses,reports}/` — Keep empty until Owner UI phase starts.

---

## Super Admin Pages Specification

| Route | Permission | Primary Responsibilities |
|---|---|---|
| `/admin/dashboard` | `SUPER_ADMIN` | Platform overview: total owners, live vs expired subscriptions, pending payment verifications count, and **Background Job Automation** status + manual run buttons (`jobs.manage` gated: Monthly Billing, Overdue Reminders, Subscription Automation). |
| `/admin/owners` | `SUPER_ADMIN` | Searchable/paginated Owners directory (`AppDataGrid`) showing owner name, contact, property/room counts, current subscription state, and an **Owner Detail Drawer** with subscription/payment history. |
| `/admin/plans` | `SUPER_ADMIN` | Read-only catalog of active SaaS plans (`FREE`, `PAID_MONTHLY`, `PAID_YEARLY`) showing property limits, room limits, trial days, and grace days. |
| `/admin/subscriptions` | `SUPER_ADMIN` + `subscription.verify` | Owner subscription lookup and **Manual Subscription Assignment Dialog** (`TRIAL` or `ACTIVE` plan assignment with optional `startsAt` / `endsAt`). |
| `/admin/payment-verification` | `SUPER_ADMIN` + `subscription.verify` | Queue filtered by `PENDING` / `VERIFIED` / `REJECTED`. One-click **Verify** (atomic plan activation + audit log) or **Reject** (requires mandatory `rejectionReason`). |
| `/admin/roles` | `SUPER_ADMIN` + `rbac.manage` | View system + custom `AccessRole`s, create/edit/disable custom roles, edit `RolePermission` matrix with privilege-escalation warnings, and assign/revoke user roles (`UserRoleAssignment`). |
| `/admin/audit-logs` | `SUPER_ADMIN` + `audit.read` | Platform-wide immutable audit viewer with filters (`actorId`, `entityType`, `entityId`, `action`, `fromDate`/`toDate`) and expandable `oldValues` / `newValues` diff modal. |

---

## Navigation & Localization Rules
- **Sidebar Items (`AppSidebar.tsx`):** Render only items matching the signed-in Super Admin's permissions (`permissions` from `/auth/me`).
- **Mobile-first UI:** Responsive drawer navigation (`MobileNavigation.tsx`) below `md` breakpoint (`900px`); card layouts or horizontally scrollable `AppDataGrid` on mobile screens.
- **Locale & Formats:** Support `en`, `hi`, `gu` via `next-intl`; format monetary amounts in **INR** and dates in **`DD/MM/YYYY` (`Asia/Kolkata`)**.
