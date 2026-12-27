export const enCatalog = {
  errors: {
    validationFailed: "Validation failed",
    tokenExpired: "Token expired",
    invalidToken: "Invalid token",
    recordAlreadyExists: "Record already exists",
    concurrentConflict: "Concurrent request conflict, please retry",
    constraintConflict: "Database constraint conflict",
    recordNotFound: "Record not found",
    databaseSchemaError: "Database schema error",
    invalidJsonBody: "Invalid JSON request body",
    internalServerError: "Internal server error",
    authRequired: "Authentication required",
    forbidden: "Forbidden",
    badRequest: "Bad request",
    notFound: "Resource not found",
    conflict: "Resource conflict",
    accountSuspended:
      "Your account has been suspended. Please contact support.",
    tenantPortalDisabled: "Tenant portal access is disabled",
    invalidCredentials: "Invalid mobile number/email or password",
    tooManyRequests: "Too many requests, please try again later",
  },
  notifications: {
    INVOICE_ISSUED: {
      title: "Rent invoice issued for {{period}}",
      body: "Invoice {{invoiceNumber}} for Room {{roomNumber}} ({{amount}}) is due on {{dueDate}}.",
    },
    OVERDUE_REMINDER: {
      title: "Rent overdue reminder ({{invoiceNumber}})",
      body: "Your invoice for Room {{roomNumber}} has an outstanding balance of {{balance}} (due {{dueDate}}).",
    },
    PAYMENT_RECEIVED: {
      title: "Payment received ({{amount}})",
      body: "Thank you! Your {{method}} payment of {{amount}} for invoice {{invoiceNumber}} (Room {{roomNumber}}) has been recorded.",
    },
    PAYMENT_VERIFIED: {
      title: "Subscription payment verified",
      body: "Your subscription payment of {{amount}} has been verified. Your {{planName}} plan is now active.",
    },
    TENANT_CHECKOUT: {
      title: "Tenant checked out (Room {{roomNumber}})",
      body: "{{tenantName}} has checked out from Room {{roomNumber}} on {{checkoutDate}}.",
    },
    SUBSCRIPTION_EXPIRY: {
      title: "Subscription expiring soon",
      body: "Your {{planName}} subscription expires on {{endsAt}}. Please renew to avoid service interruption.",
    },
  },
};
