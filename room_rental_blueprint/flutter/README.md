# Avail Rent — Flutter Mobile Application Blueprint

**Scope:** Mobile Client for **Property Owners (`OWNER`)** and **Primary Tenants (`TENANT`) Only**  
**Explicit Exclusion:** **`SUPER_ADMIN` login is strictly blocked on mobile** (System Administrators must use the Next.js Web Admin Panel).  
**Backend API Reference:** Swagger UI `/api/docs` & OpenAPI JSON `/api/docs/openapi.json`

---

## Core Role Separation Strategy

| Account Role | Allowed on Flutter Mobile App? | Allowed Features |
|---|---|---|
| **`OWNER`** | **Yes** (Register + Login) | Full rental business management: Dashboard, Properties, Rooms/Bulk Rooms, Electricity Rates, Primary Tenants & Portal Control, Tenancies, Members, Transfers, Checkout, Utilities, Invoices, Partial Payments & Reversals, Deposits, Expenses, Financial Reports, PDF/Excel Downloads, Subscriptions, Audit Logs, Notifications. |
| **`TENANT`** (Primary Tenant only) | **Yes** (Login only when `portalEnabled = true` & active tenancy) | Read-only Tenant Portal: Active room & rent summary, `ISSUED` bills & dues, Payment receipts, Security deposit ledger, In-App/Push notifications & preferences. |
| **`TenantMember`** | **No Login Account** | Non-login residents managed inside an Owner's tenancy. |
| **`SUPER_ADMIN`** | **Blocked on Mobile** | Login response with `role === "SUPER_ADMIN"` is immediately rejected, logged out (`POST /api/v1/auth/logout`), and directed to the Web Admin Portal. |

---

## Recommended Flutter Architecture & Packages

| Layer | Recommended Package | Responsibility |
|---|---|---|
| Framework | Flutter 3.x (Dart 3, null-safety) | Android & iOS mobile client |
| State Management | `flutter_riverpod` + `riverpod_annotation` | Role-scoped session state, async caching, invalidation |
| Navigation | `go_router` | Role-aware route guards (`OWNER` vs `TENANT`), deep links from push taps |
| Networking | `dio` | Cookie/Bearer auth header injection, `401`/`403` interceptors, binary PDF/XLSX downloads |
| Secure Storage | `flutter_secure_storage` | Encrypted storage of JWT access token & current device token |
| Push Notifications | `firebase_core` + `firebase_messaging` + `flutter_local_notifications` | FCM device registration & foreground/tap routing |
| Localization | `flutter_localizations` + `intl` (ARB files) | English (`en`), Hindi (`hi`), Gujarati (`gu`), INR formatting, IST `DD/MM/YYYY` |
| Files / Exports | `path_provider` + `open_filex` + `share_plus` | Saving & opening/sharing invoice PDFs, receipts, and `.xlsx` reports |
| Testing | `flutter_test` + `mocktail` | Auth/role-guard tests, allocation math validation, widget & integration tests |

---

## Document Index

1. [01_mobile_scope_auth_and_role_guards.md](./01_mobile_scope_auth_and_role_guards.md) — `OWNER` + `TENANT` authentication flows, `SUPER_ADMIN` rejection, JWT storage, `Dio` interceptors, FCM token lifecycle & `GoRouter` guards.
2. [02_flutter_folder_architecture_and_state.md](./02_flutter_folder_architecture_and_state.md) — Feature-first Flutter folder architecture, Riverpod providers, decimal-string money safety, `en`/`hi`/`gu` l10n & INR/IST formatters.
3. [03_owner_experience_and_workflows.md](./03_owner_experience_and_workflows.md) — Screen-by-screen workflows, validation rules & business invariants for every Owner module (Modules 2–8).
4. [04_tenant_portal_notifications_and_offline_rules.md](./04_tenant_portal_notifications_and_offline_rules.md) — Read-only Primary Tenant Portal screens, privacy boundaries, immediate checkout revocation UX, and shared Notification/FCM handling.
5. [05_api_contracts_mapping_and_test_plan.md](./05_api_contracts_mapping_and_test_plan.md) — Complete verified API endpoint catalog mapped to Flutter repositories plus Flutter unit/widget/integration test plan.
