// Landing page content, sourced from the Avail Rent mobile app
// (onboarding copy, feature modules and docs/AVAIL_RENT_COMPLETE_APP_REPORT.md).

export const SUPPORT_EMAIL = "support@availrent.in";

/** The app is not on Google Play yet: every store CTA requests early access. */
export const EARLY_ACCESS_HREF = `mailto:${SUPPORT_EMAIL}?subject=Avail%20Rent%20early%20access`;

export const NAV_LINKS = [
  { href: "#spaces", label: "Spaces" },
  { href: "#features", label: "Features" },
  { href: "#roles", label: "Who it's for" },
  { href: "#how", label: "How it works" },
  { href: "#faq", label: "FAQ" },
];

export const MARQUEE_ITEMS = [
  "Properties & rooms",
  "Room categories",
  "Meter readings",
  "Smart invoices",
  "Aadhaar & PAN scan",
  "Payments & receipts",
  "Security deposits",
  "Expenses",
  "P&L reports",
  "Excel & PDF exports",
  "Tenant portal",
  "Push notifications",
  "Bulk tenant import",
  "Role-based access",
];

export const FEATURES = [
  {
    icon: "🏢",
    title: "Properties & rooms",
    body: "Add buildings, create rooms one by one or in bulk, price them by category and see occupancy at a glance.",
    wide: true,
  },
  {
    icon: "⚡",
    title: "Automatic meter billing",
    body: "Charge electricity and water as metered, fixed or manual. Readings become invoice line items on their own.",
  },
  {
    icon: "🪪",
    title: "Instant KYC scanner",
    body: "A 5-step on-device scanner reads Aadhaar (including VID) and PAN cards and fills in tenant details for you.",
  },
  {
    icon: "🧾",
    title: "Invoices, payments & receipts",
    body: "Draft, issue, void and collect. Allocate payments to line items and share PDF receipts in seconds.",
  },
  {
    icon: "🔐",
    title: "Deposits & expenses",
    body: "Log every deposit received, deducted, adjusted or refunded, and track what each property costs you.",
  },
  {
    icon: "📊",
    title: "Reports that export",
    body: "Income vs expenses, dues and P&L, ready to download as PDF or Excel whenever your CA asks.",
    wide: true,
  },
];

export const ROLES = [
  {
    key: "owner",
    label: "Owners",
    title: "Run every property from your pocket",
    body: "A live portfolio card shows what you collected, what's pending and what's overdue — with quick actions one tap away.",
    points: [
      "Live dashboard for occupancy and collections",
      "Add a property, room or tenant in seconds",
      "6-month income vs expenses chart",
      "Bulk-import tenants from a JSON file",
    ],
  },
  {
    key: "tenant",
    label: "Tenants",
    title: "A 24/7 self-service tenant portal",
    body: "Tenants log in with their mobile number to see their room, roommates, bills and deposit — no more WhatsApp chasing.",
    points: [
      "Their room, roommates and rent terms",
      "Invoices to download or share as PDF",
      "Payment history and receipts",
      "Security deposit ledger",
    ],
  },
  {
    key: "admin",
    label: "Super admin",
    title: "Platform control, built in",
    body: "Approve owners, verify subscription payments and shape exactly who can do what with fine-grained roles.",
    points: [
      "Owner approvals and subscription plans",
      "Payment verification queue",
      "Roles & permissions (RBAC)",
      "Full audit log of every action",
    ],
  },
] as const;

export const STEPS = [
  {
    title: "Register as owner",
    body: "Sign up with email or +91 mobile. Your account goes live after approval.",
  },
  {
    title: "Add properties & rooms",
    body: "Set room categories, rent and how electricity and water are charged.",
  },
  {
    title: "Onboard tenants",
    body: "Scan their ID, allocate a room, add roommates and collect the deposit.",
  },
  {
    title: "Bill & collect",
    body: "Record readings, issue invoices, take payments and share receipts.",
  },
];

export const FACTS = [
  { value: 3, suffix: "", label: "User roles — owner, tenant and super admin" },
  { value: 4, suffix: "", label: "Utility modes — metered, fixed, manual, off" },
  { value: 5, suffix: "-step", label: "On-device ID scanner flow" },
  { value: 24, suffix: "/7", label: "Tenant self-service access" },
];

export const INVOICE_LINES = [
  { label: "Room rent · Room 204", amount: "₹7,500" },
  { label: "Electricity · 112 units", amount: "₹896" },
  { label: "Water · fixed", amount: "₹150" },
  { label: "Maintenance", amount: "₹300" },
];

export const FAQS = [
  {
    q: "Who is Avail Rent for?",
    a: "Owners and managers of PGs, hostels, rental flats, co-living spaces and student housing who want rent, utilities, tenants and deposits in one place.",
  },
  {
    q: "Can tenants use the app too?",
    a: "Yes. Owners turn on portal access per tenant. Tenants sign in with their mobile number or email to see their invoices, payments, roommates and deposit.",
  },
  {
    q: "How are electricity and water charged?",
    a: "Set each utility per room to metered, fixed, manual or off. Metered rooms are billed from the readings you record and the property's electricity rate history.",
  },
  {
    q: "Is tenant KYC data safe?",
    a: "The ID scanner runs on the device to pre-fill details. Access to tenant data is controlled by role-based permissions, and sensitive actions are recorded in an audit log.",
  },
];
