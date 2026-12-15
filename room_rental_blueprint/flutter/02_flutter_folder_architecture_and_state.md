# 02 — Flutter Folder Architecture, State Management & Money/Locale Rules

## 1. Feature-First Layered Architecture

```text
mobile/
├── assets/
│   ├── images/
│   └── icons/
├── lib/
│   ├── main.dart
│   ├── app.dart                         # MaterialApp.router, Theme, L10n (en/hi/gu)
│   ├── core/
│   │   ├── config/
│   │   │   └── app_env.dart             # API_BASE_URL, ENV, BUSINESS_TIMEZONE=Asia/Kolkata
│   │   ├── network/
│   │   │   ├── dio_client.dart          # Dio setup, auth & error interceptors
│   │   │   ├── api_endpoints.dart       # Typed endpoint constants
│   │   │   └── api_exception.dart       # Maps { success: false, code, message, details }
│   │   ├── storage/
│   │   │   └── secure_storage_service.dart
│   │   ├── router/
│   │   │   ├── app_router.dart          # GoRouter with OWNER vs TENANT redirect guard
│   │   │   └── route_names.dart
│   │   ├── utils/
│   │   │   ├── money_utils.dart         # Paise integer math & decimal-string validators
│   │   │   ├── date_utils.dart          # IST / DD/MM/YYYY display + YYYY-MM-DD API wire format
│   │   │   └── file_export_helper.dart  # Save bytes & launch open_filex / share_plus
│   │   └── widgets/
│   │       ├── permission_gate.dart     # Shows child only when permission code is present
│   │       ├── status_badge.dart
│   │       ├── empty_state_view.dart
│   │       └── error_retry_view.dart
│   ├── features/
│   │   ├── auth/                        # Login, Owner Register, Session Hydration, SUPER_ADMIN block
│   │   ├── notifications/               # Inbox, unread badge, preferences, FCM handler
│   │   ├── owner_dashboard/             # Dashboard KPIs & quick actions
│   │   ├── owner_properties/            # Properties CRUD, Archive, Electricity Rates, Rooms & Bulk Rooms
│   │   ├── owner_tenancies/             # Primary Tenants, Portal Login toggle, Tenancies, Members, RentTerms, Transfers, Checkout
│   │   ├── owner_billing/               # UtilityConfigs, MeterReadings, UtilityCharges, Invoices, Partial Payments & Reversals, Deposits
│   │   ├── owner_finance/               # Expenses, Financial P&L Reports, Dues Report, PDF/Excel downloads
│   │   ├── owner_subscription/          # Plans, Owner subscription status, manual payment submission
│   │   ├── owner_audit/                 # Owner-scoped Audit Log viewer
│   │   └── tenant_portal/               # Tenant Active Tenancy, ISSUED Bills, Receipts, Deposit Ledger
│   └── l10n/
│       ├── app_en.arb
│       ├── app_hi.arb
│       └── app_gu.arb
└── test/
    ├── unit/
    ├── widget/
    └── integration/
```

---

## 2. Core Riverpod Providers

| Provider | Lifecycle | Purpose |
|---|---|---|
| `secureStorageProvider` | Singleton | Reads/writes JWT token & cached FCM token |
| `dioProvider` | Singleton | Configured `Dio` with Bearer interceptor & error mapping |
| `authSessionProvider` | `AsyncNotifier<AuthSession?>` | Holds `{ user, permissions: Set<String> }` (`OWNER` or `TENANT` only) |
| `hasPermissionProvider(code)` | Derived `Provider.family<bool, String>` | Returns `session?.permissions.contains(code) ?? false` |
| `localeProvider` | StateNotifier | Switches `en`, `hi`, `gu` immediately |
| `unreadNotificationsCountProvider` | Auto-refresh on push/focus | Drives bell badge across Owner & Tenant bottom tabs |

---

## 3. Financial & Date Formatting Rules (Zero Precision Drift)

### Money Handling (`core/utils/money_utils.dart`)
- **Wire format:** Backend accepts and returns **decimal strings** (e.g. `"12500.00"` for INR, `"8.5000"` for electricity `unitRate`, `"125.500"` for `MeterReading`).
- **Rule:** **Never** convert input amounts through `double` math before validating or summing payment allocations!
  - Parse user input strings into **integer paise** (`int`) for client-side live checks (e.g. verifying `SUM(allocations) == paymentAmount`).
  - Send exact canonical strings (`"6000.00"`) in JSON payloads.
- **Display format:** `NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 2)` (e.g., `₹12,500.00`).

### Date & Timezone Handling (`core/utils/date_utils.dart`)
- **Business Timezone:** `Asia/Kolkata` (`IST`, UTC+05:30).
- **Date-only API fields** (`startsOn`, `endsOn`, `joinedOn`, `leftOn`, `transferOn`, `checkoutDate`, `issueDate`, `dueDate`, `paidOn`, `incurredOn`): send as **`YYYY-MM-DD`**.
- **UI display:** Always format dates as **`DD/MM/YYYY`** (Q55 rule), and show inclusive/exclusive interval hints clearly where `[startsOn, endsOn)` applies (e.g., checkout day frees the room for a new tenancy starting on that same day).

---

## 4. Permission-Aware UI (`PermissionGate`)
Even within `OWNER` and `TENANT` accounts, Super Admin RBAC can assign custom roles with restricted permission sets.
- Always guard action buttons (`FAB Create`, `Edit`, `Archive`, `Reverse Payment`, `Void Expense`, `Settle Deposit`, `Export PDF/Excel`) using `PermissionGate(permission: "...")`.
- Example: a user holding `deposit.receive` without `deposit.settle` sees the **Receive Deposit** button, while **Deduct / Adjust / Settle** buttons remain hidden!
