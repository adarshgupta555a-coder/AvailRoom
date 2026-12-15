import swaggerJsdoc from "swagger-jsdoc";

export interface SwaggerSpecOptions {
  port?: number | undefined;
  serverUrl?: string | undefined;
}

const jsonRef = {
  "application/json": {
    schema: { $ref: "#/components/schemas/SuccessResponse" },
  },
};

const errResp = {
  description: "Error response",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ErrorResponse" },
    },
  },
};

const uuidParam = (name: string, description: string) => ({
  name,
  in: "path",
  required: true,
  description,
  schema: { type: "string", format: "uuid" },
});

const op = (
  tag: string,
  summary: string,
  opts: {
    public?: boolean;
    parameters?: unknown[];
    requestBodySchema?: Record<string, unknown>;
    responseDescription?: string;
    binaryContentType?: string;
  } = {}
) => ({
  tags: [tag],
  summary,
  ...(opts.public ? { security: [] } : {}),
  ...(opts.parameters ? { parameters: opts.parameters } : {}),
  ...(opts.requestBodySchema
    ? {
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: opts.requestBodySchema,
            },
          },
        },
      }
    : {}),
  responses: {
    "200": opts.binaryContentType
      ? {
          description: opts.responseDescription ?? "Binary file download",
          content: {
            [opts.binaryContentType]: {
              schema: { type: "string", format: "binary" },
            },
          },
        }
      : {
          description: opts.responseDescription ?? "Success",
          content: jsonRef,
        },
    "400": errResp,
    "401": errResp,
    "403": errResp,
    "404": errResp,
    "409": errResp,
  },
});

/**
 * Generates the OpenAPI 3.0.3 Swagger specification covering Modules 1–8.
 */
export const createSwaggerSpec = (
  options: SwaggerSpecOptions = {}
): Record<string, unknown> => {
  const port = options.port ?? 8000;
  const externalUrl = options.serverUrl ?? process.env.RENDER_EXTERNAL_URL;
  const servers = [
    { url: "/", description: "Current Host" },
    ...(externalUrl
      ? [{ url: externalUrl, description: "Deployed Server" }]
      : [
          { url: `http://localhost:${port}`, description: "Local Development" },
        ]),
  ];

  const paths: Record<string, Record<string, unknown>> = {
    "/api/health": {
      get: op("Health", "Check API health status", { public: true }),
    },

    // Module 1: Auth & Core
    "/api/v1/auth/register": {
      post: op("Auth", "Register new OWNER account", {
        public: true,
        requestBodySchema: {
          type: "object",
          required: ["name", "mobile_no", "password"],
          properties: {
            name: { type: "string", example: "Ramesh Patel" },
            mobile_no: { type: "string", example: "+919876543210" },
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8 },
          },
        },
      }),
    },
    "/api/v1/auth/login": {
      post: op("Auth", "Login via email or mobile_no", {
        public: true,
        requestBodySchema: {
          type: "object",
          required: ["identifier", "password"],
          properties: {
            identifier: { type: "string", example: "owner@example.com" },
            password: { type: "string" },
          },
        },
      }),
    },
    "/api/v1/auth/logout": {
      post: op("Auth", "Logout current authenticated session"),
    },
    "/api/v1/auth/me": {
      get: op("Auth", "Get authenticated user profile & permissions"),
    },

    // Module 2: Subscriptions & Admin
    "/api/v1/subscriptions/plans": {
      get: op("Subscriptions", "List active SaaS plans"),
    },
    "/api/v1/subscriptions/me": {
      get: op("Subscriptions", "Get logged-in owner latest subscription"),
    },
    "/api/v1/subscriptions/payments": {
      get: op("Subscriptions", "List owner subscription payment submissions"),
      post: op("Subscriptions", "Submit manual payment for a paid plan", {
        requestBodySchema: {
          type: "object",
          required: ["requestedPlanId", "amount", "paidOn", "method"],
          properties: {
            requestedPlanId: { type: "string", format: "uuid" },
            amount: { type: "string", example: "999.00" },
            paidOn: { type: "string", format: "date" },
            method: { enum: ["CASH", "UPI", "BANK_TRANSFER", "OTHER"] },
            reference: { type: "string" },
          },
        },
      }),
    },
    "/api/v1/admin/owners": {
      get: op("Admin", "List all property owners (SUPER_ADMIN)"),
    },
    "/api/v1/admin/owners/{id}": {
      get: op("Admin", "Get owner detail (SUPER_ADMIN)", {
        parameters: [uuidParam("id", "Owner user ID")],
      }),
    },
    "/api/v1/admin/owners/{id}/subscriptions": {
      post: op("Admin", "Assign subscription plan to owner (SUPER_ADMIN)", {
        parameters: [uuidParam("id", "Owner user ID")],
      }),
    },
    "/api/v1/admin/subscription-payments": {
      get: op("Admin", "List pending/verified subscription payments"),
    },
    "/api/v1/admin/subscription-payments/{id}/verify": {
      post: op("Admin", "Verify or reject subscription payment", {
        parameters: [uuidParam("id", "Subscription payment ID")],
        requestBodySchema: {
          type: "object",
          required: ["decision"],
          properties: {
            decision: { enum: ["VERIFIED", "REJECTED"] },
            rejectionReason: { type: "string" },
          },
        },
      }),
    },

    // Module 3: Properties, Rooms & Electricity Rates
    "/api/v1/properties": {
      get: op("Properties", "List owner properties with room stats"),
      post: op("Properties", "Create property (enforces plan property quota)"),
    },
    "/api/v1/properties/{id}": {
      get: op("Properties", "Get property details", {
        parameters: [uuidParam("id", "Property ID")],
      }),
      patch: op("Properties", "Update property details", {
        parameters: [uuidParam("id", "Property ID")],
      }),
    },
    "/api/v1/properties/{id}/archive": {
      post: op("Properties", "Archive property (blocks active occupancies)", {
        parameters: [uuidParam("id", "Property ID")],
      }),
    },
    "/api/v1/properties/{id}/electricity-rates": {
      get: op("Properties", "List property electricity rate history", {
        parameters: [uuidParam("id", "Property ID")],
      }),
      post: op("Properties", "Add effective-dated electricity rate", {
        parameters: [uuidParam("id", "Property ID")],
      }),
    },
    "/api/v1/properties/{propertyId}/rooms": {
      get: op("Rooms", "List rooms for property with derived occupancy", {
        parameters: [uuidParam("propertyId", "Property ID")],
      }),
      post: op("Rooms", "Create room (enforces plan room quota)", {
        parameters: [uuidParam("propertyId", "Property ID")],
      }),
    },
    "/api/v1/properties/{propertyId}/rooms/bulk": {
      post: op("Rooms", "Atomically bulk-create rooms in transaction", {
        parameters: [uuidParam("propertyId", "Property ID")],
      }),
    },
    "/api/v1/rooms/{id}": {
      get: op("Rooms", "Get room detail with availability status", {
        parameters: [uuidParam("id", "Room ID")],
      }),
      patch: op("Rooms", "Update room details", {
        parameters: [uuidParam("id", "Room ID")],
      }),
    },
    "/api/v1/rooms/{id}/archive": {
      post: op("Rooms", "Archive room (blocks active occupancy)", {
        parameters: [uuidParam("id", "Room ID")],
      }),
    },

    // Module 4: Tenants, Tenancies, Members, Transfers & Checkout
    "/api/v1/tenants": {
      get: op("Tenants", "List primary tenants"),
      post: op("Tenants", "Create primary tenant profile + optional login"),
    },
    "/api/v1/tenants/{id}": {
      get: op("Tenants", "Get primary tenant profile", {
        parameters: [uuidParam("id", "Tenant ID")],
      }),
      patch: op("Tenants", "Update primary tenant profile", {
        parameters: [uuidParam("id", "Tenant ID")],
      }),
    },
    "/api/v1/tenants/{id}/login": {
      patch: op("Tenants", "Toggle portalEnabled or reset login password", {
        parameters: [uuidParam("id", "Tenant ID")],
      }),
    },
    "/api/v1/tenants/{id}/archive": {
      post: op("Tenants", "Archive tenant and revoke portal login", {
        parameters: [uuidParam("id", "Tenant ID")],
      }),
    },
    "/api/v1/tenancies": {
      get: op("Tenancies", "List tenancies"),
      post: op("Tenancies", "Atomically create tenancy, rent term, occupancy"),
    },
    "/api/v1/tenancies/{id}": {
      get: op("Tenancies", "Get tenancy details", {
        parameters: [uuidParam("id", "Tenancy ID")],
      }),
    },
    "/api/v1/tenancies/{id}/members": {
      get: op("Tenancies", "List tenancy members", {
        parameters: [uuidParam("id", "Tenancy ID")],
      }),
      post: op("Tenancies", "Add member (enforces room maxResidents)", {
        parameters: [uuidParam("id", "Tenancy ID")],
      }),
    },
    "/api/v1/tenancies/{id}/members/{memberId}": {
      patch: op("Tenancies", "Update member details", {
        parameters: [
          uuidParam("id", "Tenancy ID"),
          uuidParam("memberId", "Member ID"),
        ],
      }),
    },
    "/api/v1/tenancies/{id}/members/{memberId}/leave": {
      post: op("Tenancies", "Mark member left on leftOn date", {
        parameters: [
          uuidParam("id", "Tenancy ID"),
          uuidParam("memberId", "Member ID"),
        ],
      }),
    },
    "/api/v1/tenancies/{id}/rent-terms": {
      get: op("Tenancies", "List rent revision history", {
        parameters: [uuidParam("id", "Tenancy ID")],
      }),
      post: op("Tenancies", "Create non-overlapping effective rent term", {
        parameters: [uuidParam("id", "Tenancy ID")],
      }),
    },
    "/api/v1/tenancies/{id}/transfer": {
      post: op("Tenancies", "Atomically transfer tenancy to another room", {
        parameters: [uuidParam("id", "Tenancy ID")],
      }),
    },
    "/api/v1/tenancies/{id}/checkout": {
      post: op("Tenancies", "Idempotently checkout tenancy & revoke portal", {
        parameters: [uuidParam("id", "Tenancy ID")],
      }),
    },

    // Module 5: Utilities, Invoices, Payments & Deposits
    "/api/v1/rooms/{roomId}/utility-configs": {
      get: op("Utilities", "List room electricity/water configurations", {
        parameters: [uuidParam("roomId", "Room ID")],
      }),
    },
    "/api/v1/rooms/{roomId}/utility-configs/{utilityType}": {
      put: op("Utilities", "Configure utility billing mode for room", {
        parameters: [
          uuidParam("roomId", "Room ID"),
          {
            name: "utilityType",
            in: "path",
            required: true,
            schema: { enum: ["ELECTRICITY", "WATER"] },
          },
        ],
      }),
    },
    "/api/v1/rooms/{roomId}/meter-readings": {
      get: op("Utilities", "List room meter readings", {
        parameters: [uuidParam("roomId", "Room ID")],
      }),
      post: op("Utilities", "Record sequential monotonic meter reading", {
        parameters: [uuidParam("roomId", "Room ID")],
      }),
    },
    "/api/v1/utility-charges": {
      get: op("Utilities", "List utility billing snapshots"),
      post: op("Utilities", "Compute & snapshot monthly utility charge"),
    },
    "/api/v1/invoices": {
      get: op("Invoices", "List owner invoices with outstanding totals"),
    },
    "/api/v1/invoices/draft": {
      post: op(
        "Invoices",
        "Generate monthly draft invoice (daily prorated rent)"
      ),
    },
    "/api/v1/invoices/{id}": {
      get: op("Invoices", "Get invoice detail with item balances", {
        parameters: [uuidParam("id", "Invoice ID")],
      }),
      patch: op("Invoices", "Edit DRAFT invoice items or due date", {
        parameters: [uuidParam("id", "Invoice ID")],
      }),
    },
    "/api/v1/invoices/{id}/issue": {
      post: op("Invoices", "Issue a DRAFT invoice", {
        parameters: [uuidParam("id", "Invoice ID")],
      }),
    },
    "/api/v1/invoices/{id}/void": {
      post: op("Invoices", "Void an invoice without active allocations", {
        parameters: [uuidParam("id", "Invoice ID")],
      }),
    },
    "/api/v1/payments": {
      get: op("Payments", "List recorded payments"),
      post: op("Payments", "Record payment with explicit item allocations"),
    },
    "/api/v1/payments/{id}": {
      get: op("Payments", "Get payment receipt & allocations", {
        parameters: [uuidParam("id", "Payment ID")],
      }),
    },
    "/api/v1/payments/{id}/reverse": {
      post: op("Payments", "Reverse posted payment cleanly with audit log", {
        parameters: [uuidParam("id", "Payment ID")],
        requestBodySchema: {
          type: "object",
          required: ["reason"],
          properties: { reason: { type: "string", minLength: 3 } },
        },
      }),
    },
    "/api/v1/deposits/{tenancyId}": {
      get: op("Deposits", "Get security deposit ledger for tenancy", {
        parameters: [uuidParam("tenancyId", "Tenancy ID")],
      }),
    },
    "/api/v1/deposits/{tenancyId}/transactions": {
      post: op(
        "Deposits",
        "Record deposit receipt/deduction/adjustment/refund",
        {
          parameters: [uuidParam("tenancyId", "Tenancy ID")],
        }
      ),
    },
    "/api/v1/deposits/{tenancyId}/settle": {
      post: op("Deposits", "Settle security deposit ledger", {
        parameters: [uuidParam("tenancyId", "Tenancy ID")],
      }),
    },

    // Module 6: Tenant Portal, Audit Logs, Dashboard & Super Admin RBAC
    "/api/v1/tenant/me/tenancy": {
      get: op("Tenant Portal", "Get primary tenant's active room & rent info"),
    },
    "/api/v1/tenant/me/invoices": {
      get: op("Tenant Portal", "List tenant's ISSUED invoices"),
    },
    "/api/v1/tenant/me/invoices/{id}": {
      get: op("Tenant Portal", "Get ISSUED invoice details", {
        parameters: [uuidParam("id", "Invoice ID")],
      }),
    },
    "/api/v1/tenant/me/payments": {
      get: op("Tenant Portal", "List tenant's posted payment receipts"),
    },
    "/api/v1/tenant/me/deposit": {
      get: op("Tenant Portal", "View tenant security deposit status"),
    },
    "/api/v1/audit-logs": {
      get: op("Audit Logs", "List scoped & redacted audit logs"),
    },
    "/api/v1/dashboard/summary": {
      get: op("Dashboard", "Get owner operational & financial summary KPIs"),
    },
    "/api/v1/admin/permissions": {
      get: op("Admin RBAC", "List system permission catalog (SUPER_ADMIN)"),
    },
    "/api/v1/admin/roles": {
      get: op("Admin RBAC", "List access roles (SUPER_ADMIN)"),
      post: op("Admin RBAC", "Create custom access role (SUPER_ADMIN)"),
    },
    "/api/v1/admin/roles/{id}": {
      get: op("Admin RBAC", "Get role detail", {
        parameters: [uuidParam("id", "Role ID")],
      }),
      patch: op("Admin RBAC", "Update custom role", {
        parameters: [uuidParam("id", "Role ID")],
      }),
    },
    "/api/v1/admin/roles/{id}/disable": {
      post: op("Admin RBAC", "Disable custom role", {
        parameters: [uuidParam("id", "Role ID")],
      }),
    },
    "/api/v1/admin/roles/{id}/permissions": {
      put: op("Admin RBAC", "Replace custom role permissions atomically", {
        parameters: [uuidParam("id", "Role ID")],
      }),
    },
    "/api/v1/admin/users/{userId}/roles": {
      get: op("Admin RBAC", "Get user's roles & effective permissions", {
        parameters: [uuidParam("userId", "User ID")],
      }),
      post: op("Admin RBAC", "Assign role to user", {
        parameters: [uuidParam("userId", "User ID")],
      }),
      put: op("Admin RBAC", "Replace user's assigned roles atomically", {
        parameters: [uuidParam("userId", "User ID")],
      }),
    },
    "/api/v1/admin/users/{userId}/roles/{roleId}": {
      delete: op("Admin RBAC", "Revoke role assignment from user", {
        parameters: [
          uuidParam("userId", "User ID"),
          uuidParam("roleId", "Role ID"),
        ],
      }),
    },

    // Module 7: Expenses, Financial Reports & PDF/Excel Exports
    "/api/v1/expenses": {
      get: op("Expenses", "List owner operating expenses"),
      post: op("Expenses", "Record operating expense"),
    },
    "/api/v1/expenses/{id}": {
      get: op("Expenses", "Get expense detail", {
        parameters: [uuidParam("id", "Expense ID")],
      }),
      patch: op("Expenses", "Update ACTIVE expense", {
        parameters: [uuidParam("id", "Expense ID")],
      }),
    },
    "/api/v1/expenses/{id}/void": {
      post: op("Expenses", "Soft-void expense with audit history", {
        parameters: [uuidParam("id", "Expense ID")],
      }),
    },
    "/api/v1/reports/financial": {
      get: op(
        "Reports",
        "Get accrual & cash P&L, collections, expenses & deposits"
      ),
    },
    "/api/v1/reports/dues": {
      get: op("Reports", "Get outstanding & overdue receivables list"),
    },
    "/api/v1/exports/invoices/{id}/pdf": {
      get: op("Exports", "Download invoice PDF", {
        parameters: [uuidParam("id", "Invoice ID")],
        binaryContentType: "application/pdf",
      }),
    },
    "/api/v1/exports/payments/{id}/pdf": {
      get: op("Exports", "Download payment receipt PDF", {
        parameters: [uuidParam("id", "Payment ID")],
        binaryContentType: "application/pdf",
      }),
    },
    "/api/v1/exports/deposits/{tenancyId}/pdf": {
      get: op("Exports", "Download deposit settlement/statement PDF", {
        parameters: [uuidParam("tenancyId", "Tenancy ID")],
        binaryContentType: "application/pdf",
      }),
    },
    "/api/v1/exports/reports/financial/pdf": {
      get: op("Exports", "Download financial summary PDF", {
        binaryContentType: "application/pdf",
      }),
    },
    "/api/v1/exports/payments/excel": {
      get: op("Exports", "Download payments Excel (.xlsx)", {
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },
    "/api/v1/exports/expenses/excel": {
      get: op("Exports", "Download expenses Excel (.xlsx)", {
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },
    "/api/v1/exports/invoices/excel": {
      get: op("Exports", "Download invoices Excel (.xlsx)", {
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },
    "/api/v1/exports/dues/excel": {
      get: op("Exports", "Download receivable dues Excel (.xlsx)", {
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },
    "/api/v1/exports/reports/financial/excel": {
      get: op("Exports", "Download financial summary Excel (.xlsx)", {
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },

    // Module 8: Notifications & Background Automation Jobs
    "/api/v1/notifications": {
      get: op("Notifications", "List caller notifications & unread count"),
    },
    "/api/v1/notifications/read-all": {
      post: op("Notifications", "Mark all unread IN_APP notifications read"),
    },
    "/api/v1/notifications/{id}/read": {
      post: op("Notifications", "Mark single notification as read", {
        parameters: [uuidParam("id", "Notification ID")],
      }),
    },
    "/api/v1/notifications/preferences": {
      get: op("Notifications", "Get notification channel preferences"),
      put: op("Notifications", "Update notification channel preferences"),
    },
    "/api/v1/notifications/devices": {
      post: op("Notifications", "Register FCM push device token"),
    },
    "/api/v1/notifications/devices/{token}": {
      delete: op("Notifications", "Deactivate FCM push device token", {
        parameters: [
          {
            name: "token",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
      }),
    },
    "/api/v1/jobs/executions": {
      get: op("Background Jobs", "List background job execution logs"),
    },
    "/api/v1/jobs/monthly-billing/run": {
      post: op("Background Jobs", "Run idempotent monthly billing job"),
    },
    "/api/v1/jobs/overdue-reminders/run": {
      post: op("Background Jobs", "Run daily overdue invoice reminder job"),
    },
    "/api/v1/jobs/subscription-automation/run": {
      post: op(
        "Background Jobs",
        "Run subscription TRIAL/ACTIVE/GRACE/EXPIRED transitions"
      ),
    },
  };

  return swaggerJsdoc({
    definition: {
      openapi: "3.0.3",
      info: {
        title: "Avail Rent API",
        version: "1.0.0",
        description:
          "Room Rental Management SaaS backend API covering Auth, Subscriptions, Properties/Rooms, Tenancies, Billing, Deposits, Tenant Portal, RBAC, Expenses, Reports/Exports, Notifications, and Background Jobs.",
      },
      servers,
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
          cookieAuth: {
            type: "apiKey",
            in: "cookie",
            name: "access_token",
          },
        },
        schemas: {
          SuccessResponse: {
            type: "object",
            properties: {
              success: { type: "boolean", example: true },
              data: { type: "object", additionalProperties: true },
              meta: { $ref: "#/components/schemas/PaginationMeta" },
            },
          },
          ErrorResponse: {
            type: "object",
            properties: {
              success: { type: "boolean", example: false },
              error: {
                type: "object",
                properties: {
                  code: { type: "string" },
                  message: { type: "string" },
                  details: { nullable: true },
                },
              },
            },
          },
          PaginationMeta: {
            type: "object",
            properties: {
              page: { type: "integer" },
              limit: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
      security: [{ bearerAuth: [] }, { cookieAuth: [] }],
      paths,
    },
    apis: [],
  }) as Record<string, unknown>;
};
