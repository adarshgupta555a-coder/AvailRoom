# Avail Rent — Super Admin Frontend Blueprint

**Scope:** Phase 1 Frontend Documentation for **System Admin (`SUPER_ADMIN`) Panel Only**  
**Target Directory:** `frontend/` (`Next.js 16.5.1` App Router)  
**Backend API Docs:** `http://localhost:8000/api/docs` (Swagger UI) & `/api/docs/openapi.json`

---

## Purpose

Abhi ke phase mein frontend sirf **Platform Super Admin (`SUPER_ADMIN`)** ke liye banaya ja raha hai. Isliye:
- Application mein sirf `SUPER_ADMIN` account category ke users login aur operate kar sakenge.
- `OWNER` aur `TENANT` logins ko client-side login handler + `AuthGuard` + `(admin)` layout guard immediately reject/block karenge (`"Access restricted to System Administrators only"`), aur session clear/logout call karenge.
- `(owner)` aur `(tenant)` route groups folder structure mein reserved rahenge, lekin current phase mein unhe render/link nahi kiya jayega (ya explicit redirect/locked screen par rakha jayega).

---

## Verified Frontend Tech Stack (from `frontend/package.json`)

| Layer | Library & Version | Purpose |
|---|---|---|
| Framework | `next` `16.5.1`, `react` `19.3.1` | App Router UI |
| Language | `typescript` `^5` | Strict static typing |
| UI Library | `@mui/material` `^9.6.0`, `@mui/icons-material` | Theme, layout, dialogs, inputs |
| Data Grid & Charts | `@mui/x-data-grid` `^9.19.0`, `@mui/x-charts` | Admin tables, analytics |
| Date Pickers | `@mui/x-date-pickers` `^9.19.0`, `dayjs`, `date-fns` | Date filters (IST / `DD/MM/YYYY`) |
| Server State | `@tanstack/react-query` `^5.108.7` | Caching, invalidation, retries |
| HTTP Client | `axios` `^1.22.0` | API requests with `withCredentials: true` |
| Forms & Validation | `react-hook-form` `^7.93.0`, `@hookform/resolvers`, `zod` `^4.6.7` | Form validation matching backend Zod schemas |
| Notifications Toast | `notistack` `^3.0.2` | Success / error snackbars |
| i18n | `next-intl` `^4.17.2` | English (`en`), Hindi (`hi`), Gujarati (`gu`) |

---

## Document Index

1. [01_super_admin_scope_and_guards.md](./01_super_admin_scope_and_guards.md) — Strict `SUPER_ADMIN`-only authentication, session rules, route locking & RBAC permission guards.
2. [02_routes_pages_and_folder_architecture.md](./02_routes_pages_and_folder_architecture.md) — Complete `frontend/` folder-to-module mapping, Super Admin screens, UI components & responsive design rules.
3. [03_api_contracts_and_permissions.md](./03_api_contracts_and_permissions.md) — Exact backend REST endpoints, Zod request shapes, permissions & known backend gaps.
4. [04_implementation_checklist.md](./04_implementation_checklist.md) — Step-by-step Super Admin frontend build plan & verification test matrix.
