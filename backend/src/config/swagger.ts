import swaggerJsdoc from "swagger-jsdoc";
import { z } from "zod";
import {
  adminPaymentListQuerySchema,
  assignOwnerSubscriptionSchema,
  updateOwnerStatusSchema,
  verifySubscriptionPaymentSchema,
} from "../validators/adminValidator.js";
import {
  analyticsOverviewQuerySchema,
  trackAnalyticsSchema,
} from "../validators/analyticsValidator.js";
import {
  appVersionQuerySchema,
  upsertAppVersionSchema,
} from "../validators/appVersionValidator.js";
import { auditLogQuerySchema } from "../validators/auditValidator.js";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerOwnerSchema,
  resetPasswordSchema,
} from "../validators/authValidator.js";
import { dashboardSummaryQuerySchema } from "../validators/dashboardValidator.js";
import {
  recordDepositTransactionSchema,
  settleDepositSchema,
} from "../validators/depositValidator.js";
import {
  createExpenseSchema,
  expenseListQuerySchema,
  updateExpenseSchema,
  voidExpenseSchema,
} from "../validators/expenseValidator.js";
import {
  collectionQuerySchema,
  createDraftInvoiceSchema,
  generateInvoicesSchema,
  invoiceListQuerySchema,
  updateDraftInvoiceSchema,
} from "../validators/invoiceValidator.js";
import {
  jobExecutionListQuerySchema,
  triggerMonthlyBillingSchema,
  triggerOverdueRemindersSchema,
  triggerSubscriptionAutomationSchema,
} from "../validators/jobValidator.js";
import {
  notificationListQuerySchema,
  registerDeviceTokenSchema,
  updateNotificationPreferenceSchema,
} from "../validators/notificationValidator.js";
import {
  paymentListQuerySchema,
  recordPaymentSchema,
  reversePaymentSchema,
} from "../validators/paymentValidator.js";
import {
  createElectricityRateSchema,
  createPropertySchema,
  propertyListQuerySchema,
  updatePropertySchema,
} from "../validators/propertyValidator.js";
import {
  assignUserRoleSchema,
  createAccessRoleSchema,
  replaceRolePermissionsSchema,
  replaceUserRolesSchema,
  roleListQuerySchema,
  updateAccessRoleSchema,
} from "../validators/rbacValidator.js";
import {
  duesReportQuerySchema,
  financialReportQuerySchema,
} from "../validators/reportValidator.js";
import {
  createRoomCategorySchema,
  roomCategoryListQuerySchema,
  updateRoomCategorySchema,
} from "../validators/roomCategoryValidator.js";
import {
  bulkCreateRoomsSchema,
  createRoomSchema,
  roomListQuerySchema,
  updateRoomSchema,
} from "../validators/roomValidator.js";
import { submitSubscriptionPaymentSchema } from "../validators/subscriptionValidator.js";
import {
  addMemberSchema,
  checkoutTenancySchema,
  createRentTermSchema,
  createTenancySchema,
  memberLeaveSchema,
  portalVisibilitySchema,
  tenancyListQuerySchema,
  transferRoomSchema,
  updateMemberSchema,
} from "../validators/tenancyValidator.js";
import {
  portalInvoiceQuerySchema,
  portalPaymentQuerySchema,
} from "../validators/tenantPortalValidator.js";
import {
  bulkImportTenantsSchema,
  createTenantSchema,
  tenantListQuerySchema,
  updateTenantLoginSchema,
  updateTenantSchema,
} from "../validators/tenantValidator.js";
import {
  createUtilityChargeSchema,
  meterReadingQuerySchema,
  recordMeterReadingSchema,
  upsertUtilityConfigSchema,
  utilityChargeQuerySchema,
} from "../validators/utilityValidator.js";

export interface SwaggerSpecOptions {
  port?: number | undefined;
  serverUrl?: string | undefined;
}

type JsonSchemaObject = Record<string, unknown>;

const zodToOpenApiSchema = (schema: z.ZodTypeAny): JsonSchemaObject => {
  const generated = z.toJSONSchema(schema, {
    io: "input",
    target: "openapi-3.0",
    unrepresentable: "any",
  }) as JsonSchemaObject;
  const { $schema: _ignored, ...rest } = generated;
  return rest;
};

const zodToQueryParams = (schema: z.ZodTypeAny): Array<JsonSchemaObject> => {
  const obj = zodToOpenApiSchema(schema);
  const properties = (obj.properties ?? {}) as Record<string, JsonSchemaObject>;
  const requiredSet = new Set(
    Array.isArray(obj.required) ? (obj.required as string[]) : []
  );

  return Object.entries(properties).map(([name, propSchema]) => ({
    name,
    in: "query",
    required: requiredSet.has(name),
    schema: propSchema,
  }));
};

const errResp = {
  description: "Error response",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ErrorResponse" },
    },
  },
};

const uuidParam = (name: string, description: string): JsonSchemaObject => ({
  name,
  in: "path",
  required: true,
  description,
  schema: { type: "string", format: "uuid" },
});

const dataEnvelope = (
  dataSchema: JsonSchemaObject,
  withMeta = false
): JsonSchemaObject => ({
  type: "object",
  required: withMeta ? ["success", "data", "meta"] : ["success", "data"],
  properties: {
    success: { type: "boolean", example: true },
    data: dataSchema,
    ...(withMeta
      ? { meta: { $ref: "#/components/schemas/PaginationMeta" } }
      : {}),
  },
});

const invoiceCandidateProperties = {
  tenancyId: { type: "string", format: "uuid" },
  tenantName: { type: "string" },
  mobile_no: { type: "string" },
  roomNumbers: { type: "array", items: { type: "string" } },
  dueDay: { type: "integer", nullable: true },
  monthlyRent: { type: "string", nullable: true, example: "6000.00" },
};

const wrappedObjectEnvelope = (
  key: string,
  schemaRef: string
): JsonSchemaObject =>
  dataEnvelope({
    type: "object",
    properties: {
      [key]: { $ref: `#/components/schemas/${schemaRef}` },
    },
  });

const listEnvelope = (schemaRef: string, withMeta = true): JsonSchemaObject =>
  dataEnvelope(
    {
      type: "array",
      items: { $ref: `#/components/schemas/${schemaRef}` },
    },
    withMeta
  );

const wrappedListEnvelope = (
  key: string,
  schemaRef: string,
  extra: Record<string, JsonSchemaObject> = {}
): JsonSchemaObject =>
  dataEnvelope({
    type: "object",
    properties: {
      [key]: {
        type: "array",
        items: { $ref: `#/components/schemas/${schemaRef}` },
      },
      ...extra,
    },
  });

const paginationParams: JsonSchemaObject[] = ["page", "limit"].map((name) => ({
  name,
  in: "query",
  required: false,
  schema: { type: "integer", minimum: 1 },
}));

const op = (
  tag: string,
  summary: string,
  opts: {
    public?: boolean;
    parameters?: JsonSchemaObject[];
    multipartFile?: boolean;
    requestBodyRef?: string;
    requestBodySchema?: JsonSchemaObject;
    responseStatus?: "200" | "201";
    responseSchema?: JsonSchemaObject;
    responseRef?: string;
    responseDescription?: string;
    binaryContentType?: string;
    description?: string;
  } = {}
) => {
  const status = opts.responseStatus ?? "200";
  const bodySchema = opts.requestBodyRef
    ? { $ref: `#/components/schemas/${opts.requestBodyRef}` }
    : opts.requestBodySchema;

  const successSchema = opts.responseRef
    ? { $ref: `#/components/schemas/${opts.responseRef}` }
    : (opts.responseSchema ?? {
        $ref: "#/components/schemas/SuccessResponse",
      });

  return {
    tags: [tag],
    summary,
    ...(opts.description ? { description: opts.description } : {}),
    ...(opts.public ? { security: [] } : {}),
    ...(opts.parameters && opts.parameters.length > 0
      ? { parameters: opts.parameters }
      : {}),
    ...(bodySchema
      ? {
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: bodySchema,
              },
              ...(opts.multipartFile
                ? {
                    "multipart/form-data": {
                      schema: {
                        type: "object",
                        required: ["file"],
                        properties: {
                          file: { type: "string", format: "binary" },
                        },
                      },
                    },
                  }
                : {}),
            },
          },
        }
      : {}),
    responses: {
      [status]: opts.binaryContentType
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
            content: {
              "application/json": {
                schema: successSchema,
              },
            },
          },
      "400": errResp,
      "401": errResp,
      "403": errResp,
      "404": errResp,
      "409": errResp,
    },
  };
};

/**
 * Generates the OpenAPI 3.0.3 Swagger specification covering Modules 1–8.
 * Request bodies and query parameters are derived directly from Zod validators.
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

  const requestSchemas: Record<string, JsonSchemaObject> = {
    RegisterOwnerRequest: zodToOpenApiSchema(registerOwnerSchema),
    LoginRequest: zodToOpenApiSchema(loginSchema),
    RefreshTokenRequest: zodToOpenApiSchema(refreshTokenSchema),
    ForgotPasswordRequest: zodToOpenApiSchema(forgotPasswordSchema),
    ResetPasswordRequest: zodToOpenApiSchema(resetPasswordSchema),
    ChangePasswordRequest: zodToOpenApiSchema(changePasswordSchema),
    SubmitSubscriptionPaymentRequest: zodToOpenApiSchema(
      submitSubscriptionPaymentSchema
    ),
    VerifySubscriptionPaymentRequest: zodToOpenApiSchema(
      verifySubscriptionPaymentSchema
    ),
    UpdateOwnerStatusRequest: zodToOpenApiSchema(updateOwnerStatusSchema),
    AssignOwnerSubscriptionRequest: zodToOpenApiSchema(
      assignOwnerSubscriptionSchema
    ),
    CreatePropertyRequest: zodToOpenApiSchema(createPropertySchema),
    UpdatePropertyRequest: zodToOpenApiSchema(updatePropertySchema),
    CreateElectricityRateRequest: zodToOpenApiSchema(
      createElectricityRateSchema
    ),
    CreateRoomRequest: zodToOpenApiSchema(createRoomSchema),
    UpdateRoomRequest: zodToOpenApiSchema(updateRoomSchema),
    BulkCreateRoomsRequest: zodToOpenApiSchema(bulkCreateRoomsSchema),
    CreateRoomCategoryRequest: zodToOpenApiSchema(createRoomCategorySchema),
    UpdateRoomCategoryRequest: zodToOpenApiSchema(updateRoomCategorySchema),
    CreateTenantRequest: zodToOpenApiSchema(createTenantSchema),
    BulkImportTenantsRequest: zodToOpenApiSchema(bulkImportTenantsSchema),
    UpdateTenantRequest: zodToOpenApiSchema(updateTenantSchema),
    UpdateTenantLoginRequest: zodToOpenApiSchema(updateTenantLoginSchema),
    CreateTenancyRequest: zodToOpenApiSchema(createTenancySchema),
    AddMemberRequest: zodToOpenApiSchema(addMemberSchema),
    UpdateMemberRequest: zodToOpenApiSchema(updateMemberSchema),
    PortalVisibilityRequest: zodToOpenApiSchema(portalVisibilitySchema),
    MemberLeaveRequest: zodToOpenApiSchema(memberLeaveSchema),
    CreateRentTermRequest: zodToOpenApiSchema(createRentTermSchema),
    TransferRoomRequest: zodToOpenApiSchema(transferRoomSchema),
    CheckoutTenancyRequest: zodToOpenApiSchema(checkoutTenancySchema),
    UpsertUtilityConfigRequest: zodToOpenApiSchema(upsertUtilityConfigSchema),
    RecordMeterReadingRequest: zodToOpenApiSchema(recordMeterReadingSchema),
    CreateUtilityChargeRequest: zodToOpenApiSchema(createUtilityChargeSchema),
    CreateDraftInvoiceRequest: zodToOpenApiSchema(createDraftInvoiceSchema),
    GenerateInvoicesRequest: zodToOpenApiSchema(generateInvoicesSchema),
    UpdateDraftInvoiceRequest: zodToOpenApiSchema(updateDraftInvoiceSchema),
    RecordPaymentRequest: zodToOpenApiSchema(recordPaymentSchema),
    ReversePaymentRequest: zodToOpenApiSchema(reversePaymentSchema),
    RecordDepositTransactionRequest: zodToOpenApiSchema(
      recordDepositTransactionSchema
    ),
    SettleDepositRequest: zodToOpenApiSchema(settleDepositSchema),
    CreateAccessRoleRequest: zodToOpenApiSchema(createAccessRoleSchema),
    UpdateAccessRoleRequest: zodToOpenApiSchema(updateAccessRoleSchema),
    ReplaceRolePermissionsRequest: zodToOpenApiSchema(
      replaceRolePermissionsSchema
    ),
    AssignUserRoleRequest: zodToOpenApiSchema(assignUserRoleSchema),
    ReplaceUserRolesRequest: zodToOpenApiSchema(replaceUserRolesSchema),
    CreateExpenseRequest: zodToOpenApiSchema(createExpenseSchema),
    UpdateExpenseRequest: zodToOpenApiSchema(updateExpenseSchema),
    VoidExpenseRequest: zodToOpenApiSchema(voidExpenseSchema),
    UpdateNotificationPreferenceRequest: zodToOpenApiSchema(
      updateNotificationPreferenceSchema
    ),
    RegisterDeviceTokenRequest: zodToOpenApiSchema(registerDeviceTokenSchema),
    TriggerMonthlyBillingRequest: zodToOpenApiSchema(
      triggerMonthlyBillingSchema
    ),
    TriggerOverdueRemindersRequest: zodToOpenApiSchema(
      triggerOverdueRemindersSchema
    ),
    TriggerSubscriptionAutomationRequest: zodToOpenApiSchema(
      triggerSubscriptionAutomationSchema
    ),
    UpsertAppVersionRequest: zodToOpenApiSchema(upsertAppVersionSchema),
    TrackAnalyticsRequest: zodToOpenApiSchema(trackAnalyticsSchema),
  };

  const responseSchemas: Record<string, JsonSchemaObject> = {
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
        message: { type: "string" },
        code: { type: "string", example: "VALIDATION_ERROR" },
        details: { nullable: true },
      },
    },
    PaginationMeta: {
      type: "object",
      properties: {
        page: { type: "integer", example: 1 },
        limit: { type: "integer", example: 20 },
        total: { type: "integer", example: 42 },
        totalPages: { type: "integer", example: 3 },
      },
    },
    UserSummary: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        name: { type: "string" },
        mobile_no: { type: "string", example: "+919876543210" },
        email: { type: "string", nullable: true },
        role: { type: "string", enum: ["SUPER_ADMIN", "OWNER", "TENANT"] },
        createdAt: { type: "string", format: "date-time" },
      },
    },
    AuthSession: {
      type: "object",
      properties: {
        user: { $ref: "#/components/schemas/UserSummary" },
        token: { type: "string" },
        refreshToken: { type: "string" },
        permissions: { type: "array", items: { type: "string" } },
      },
    },
    PortalVisibility: {
      type: "object",
      properties: {
        showOutstanding: { type: "boolean" },
        showDeposit: { type: "boolean" },
        showDueDates: { type: "boolean" },
      },
    },
    OwnerStatus: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        status: { type: "string", enum: ["ACTIVE", "SUSPENDED"] },
        suspendedAt: { type: "string", format: "date-time", nullable: true },
      },
    },
    OwnerSummary: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["ACTIVE", "SUSPENDED"] },
        suspendedAt: { type: "string", format: "date-time", nullable: true },
        id: { type: "string", format: "uuid" },
        name: { type: "string" },
        email: { type: "string", nullable: true },
        mobile_no: { type: "string" },
        createdAt: { type: "string", format: "date-time" },
        propertyCount: { type: "integer" },
        roomCount: { type: "integer" },
        liveSubscription: {
          allOf: [{ $ref: "#/components/schemas/Subscription" }],
          nullable: true,
        },
      },
    },
    OwnerDetail: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["ACTIVE", "SUSPENDED"] },
        suspendedAt: { type: "string", format: "date-time", nullable: true },
        id: { type: "string", format: "uuid" },
        name: { type: "string" },
        email: { type: "string", nullable: true },
        mobile_no: { type: "string" },
        createdAt: { type: "string", format: "date-time" },
        propertyCount: { type: "integer" },
        roomCount: { type: "integer" },
        tenantCount: { type: "integer" },
        subscriptions: {
          type: "array",
          items: { $ref: "#/components/schemas/Subscription" },
        },
        payments: {
          type: "array",
          items: { $ref: "#/components/schemas/SubscriptionPayment" },
        },
        properties: {
          type: "array",
          items: { type: "object", additionalProperties: true },
        },
        rooms: {
          type: "array",
          items: { type: "object", additionalProperties: true },
        },
        tenants: {
          type: "array",
          items: { type: "object", additionalProperties: true },
        },
      },
    },
    RoomCategory: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        ownerId: { type: "string", format: "uuid" },
        name: { type: "string" },
        description: { type: "string", nullable: true },
        defaultRent: { type: "string", example: "12000.00" },
        defaultMaxRes: { type: "integer", nullable: true },
        isAc: { type: "boolean" },
        attachedBathroom: { type: "boolean" },
        isFurnished: { type: "boolean" },
        recordState: { type: "string", enum: ["ACTIVE", "ARCHIVED"] },
        roomCount: { type: "integer" },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
    SubscriptionPlan: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        code: { type: "string" },
        name: { type: "string" },
        tier: { type: "string", enum: ["FREE", "PAID"] },
        billingInterval: {
          type: "string",
          enum: ["MONTHLY", "QUARTERLY", "YEARLY"],
          nullable: true,
        },
        price: { type: "string", nullable: true, example: "999.00" },
        propertyLimit: { type: "integer", nullable: true },
        roomLimit: { type: "integer", nullable: true },
        trialDays: { type: "integer" },
        graceDays: { type: "integer" },
        isActive: { type: "boolean" },
      },
    },
    Subscription: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        ownerId: { type: "string", format: "uuid" },
        planId: { type: "string", format: "uuid" },
        state: {
          type: "string",
          enum: [
            "SCHEDULED",
            "TRIAL",
            "ACTIVE",
            "GRACE",
            "EXPIRED",
            "CANCELLED",
          ],
        },
        startsAt: { type: "string", format: "date-time" },
        endsAt: { type: "string", format: "date-time", nullable: true },
        trialEndsAt: { type: "string", format: "date-time", nullable: true },
        graceEndsAt: { type: "string", format: "date-time", nullable: true },
        priceSnapshot: { type: "string", nullable: true, example: "999.00" },
        propertyLimitSnapshot: { type: "integer", nullable: true },
        roomLimitSnapshot: { type: "integer", nullable: true },
        createdAt: { type: "string", format: "date-time" },
      },
    },
    SubscriptionPayment: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        ownerId: { type: "string", format: "uuid" },
        requestedPlanId: { type: "string", format: "uuid" },
        amount: { type: "string", example: "999.00" },
        paidOn: { type: "string", format: "date" },
        method: {
          type: "string",
          enum: ["CASH", "UPI", "BANK_TRANSFER", "OTHER"],
        },
        reference: { type: "string", nullable: true },
        status: { type: "string", enum: ["PENDING", "VERIFIED", "REJECTED"] },
        rejectionReason: { type: "string", nullable: true },
        subscriptionId: { type: "string", format: "uuid", nullable: true },
        verifiedById: { type: "string", format: "uuid", nullable: true },
        verifiedAt: { type: "string", format: "date-time", nullable: true },
        createdAt: { type: "string", format: "date-time" },
      },
    },
    AdminSubscriptionPayment: {
      allOf: [
        { $ref: "#/components/schemas/SubscriptionPayment" },
        {
          type: "object",
          required: ["owner", "plan"],
          properties: {
            owner: {
              type: "object",
              properties: {
                id: { type: "string", format: "uuid" },
                name: { type: "string" },
                email: { type: "string", nullable: true },
                mobile_no: { type: "string" },
              },
            },
            plan: {
              type: "object",
              properties: {
                id: { type: "string", format: "uuid" },
                name: { type: "string" },
                price: { type: "string", nullable: true, example: "999.00" },
              },
            },
          },
        },
      ],
    },
    Property: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        owner_id: { type: "string", format: "uuid" },
        name: { type: "string" },
        address: { type: "string", nullable: true },
        addressLine1: { type: "string" },
        addressLine2: { type: "string", nullable: true },
        city: { type: "string", nullable: true },
        state: { type: "string", nullable: true },
        postalCode: { type: "string", nullable: true },
        imageUrl: { type: "string", nullable: true },
        recordState: { type: "string", enum: ["ACTIVE", "ARCHIVED"] },
        activeRoomCount: { type: "integer" },
        occupiedRoomCount: { type: "integer" },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
    ElectricityRate: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        propertyId: { type: "string", format: "uuid" },
        effectiveFrom: { type: "string", format: "date" },
        unitRate: { type: "string", example: "8.5000" },
        fixedCharge: { type: "string", example: "100.00" },
      },
    },
    Room: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        owner_id: { type: "string", format: "uuid" },
        property_id: { type: "string", format: "uuid" },
        categoryId: { type: "string", format: "uuid", nullable: true },
        number: { type: "string" },
        floor: { type: "string", nullable: true },
        maxResidents: { type: "integer", nullable: true },
        asked_rent: { type: "string", nullable: true, example: "999.00" },
        image_of_room: { type: "string", nullable: true },
        isAc: { type: "boolean" },
        attachedBathroom: { type: "boolean" },
        isFurnished: { type: "boolean" },
        recordState: { type: "string", enum: ["ACTIVE", "ARCHIVED"] },
        isOccupied: { type: "boolean" },
        occupancyStatus: { type: "string", enum: ["OCCUPIED", "VACANT"] },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
    Tenant: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        user_id: { type: "string", format: "uuid" },
        room_owner_user_id: { type: "string", format: "uuid" },
        portalEnabled: { type: "boolean" },
        recordState: { type: "string", enum: ["ACTIVE", "ARCHIVED"] },
        aadhaar_address: { type: "string", nullable: true },
        aadhaar_number: { type: "string", nullable: true },
        is_aadhaar_verified: { type: "boolean" },
        aadhaar_image: { type: "string", nullable: true },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
        loginUser: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string" },
            email: { type: "string", nullable: true },
            mobile_no: { type: "string" },
            address: { type: "string", nullable: true },
            dateOfBirth: {
              type: "string",
              format: "date-time",
              nullable: true,
            },
            birthYear: { type: "integer", nullable: true },
            gender: { type: "string", nullable: true },
          },
        },
      },
    },
    TenantMember: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        tenancyId: { type: "string", format: "uuid" },
        name: { type: "string" },
        mobile: { type: "string", nullable: true },
        relationship: { type: "string", nullable: true },
        joinedOn: { type: "string", format: "date" },
        leftOn: { type: "string", format: "date", nullable: true },
      },
    },
    RentTerm: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        tenancyId: { type: "string", format: "uuid" },
        monthlyRent: { type: "string", example: "12000.00" },
        effectiveFrom: { type: "string", format: "date" },
        effectiveTo: { type: "string", format: "date", nullable: true },
        reason: { type: "string", nullable: true },
      },
    },
    Tenancy: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        ownerId: { type: "string", format: "uuid" },
        tenantId: { type: "string", format: "uuid" },
        status: {
          type: "string",
          enum: ["ACTIVE", "CHECKED_OUT", "CANCELLED"],
        },
        startsOn: { type: "string", format: "date-time" },
        endsOn: { type: "string", format: "date-time", nullable: true },
        dueDay: { type: "integer", nullable: true },
        checkedOutAt: { type: "string", format: "date-time", nullable: true },
        checkoutReason: { type: "string", nullable: true },
        currentMonthlyRent: {
          type: "string",
          nullable: true,
          example: "999.00",
        },
        portalVisibility: { $ref: "#/components/schemas/PortalVisibility" },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
    PortalTenancy: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        status: { type: "string", enum: ["ACTIVE"] },
        startsOn: { type: "string", format: "date-time" },
        endsOn: { type: "string", format: "date-time", nullable: true },
        dueDay: { type: "integer", nullable: true },
        currentRoom: {
          type: "object",
          nullable: true,
          properties: {
            roomId: { type: "string", format: "uuid" },
            roomNumber: { type: "string" },
            floor: { type: "string", nullable: true },
            propertyId: { type: "string", format: "uuid" },
            propertyName: { type: "string" },
            propertyAddressLine1: { type: "string" },
            propertyCity: { type: "string", nullable: true },
          },
        },
        currentMonthlyRent: {
          type: "string",
          nullable: true,
          example: "999.00",
        },
        currentRentEffectiveFrom: {
          type: "string",
          format: "date-time",
          nullable: true,
        },
        outstandingTotal: { type: "string", example: "12000.00" },
        visibility: { $ref: "#/components/schemas/PortalVisibility" },
        members: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string", format: "uuid" },
              name: { type: "string" },
              relationship: { type: "string", nullable: true },
              joinedOn: { type: "string", format: "date-time" },
              leftOn: { type: "string", format: "date-time", nullable: true },
            },
          },
        },
      },
    },
    UtilityConfig: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        roomId: { type: "string", format: "uuid" },
        utilityType: { type: "string", enum: ["ELECTRICITY", "WATER"] },
        billingMode: {
          type: "string",
          enum: ["DISABLED", "METERED", "FIXED", "MANUAL"],
        },
        unitRate: { type: "string", nullable: true },
        fixedAmount: { type: "string", nullable: true },
      },
    },
    MeterReading: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        roomId: { type: "string", format: "uuid" },
        utilityType: { type: "string", enum: ["ELECTRICITY", "WATER"] },
        reading: { type: "string", example: "1245.500" },
        readAt: { type: "string", format: "date-time" },
      },
    },
    UtilityCharge: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        tenancyId: { type: "string", format: "uuid" },
        roomId: { type: "string", format: "uuid" },
        utilityType: { type: "string", enum: ["ELECTRICITY", "WATER"] },
        billingYear: { type: "integer" },
        billingMonth: { type: "integer" },
        amount: { type: "string", example: "650.00" },
        unitsConsumed: { type: "string", nullable: true },
      },
    },
    InvoiceItem: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        invoiceId: { type: "string", format: "uuid" },
        type: {
          type: "string",
          enum: ["RENT", "ELECTRICITY", "WATER", "OTHER"],
        },
        description: { type: "string", nullable: true },
        amount: { type: "string", example: "12000.00" },
        allocatedAmount: { type: "string", example: "5000.00" },
        remainingAmount: { type: "string", example: "7000.00" },
      },
    },
    Invoice: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        tenancyId: { type: "string", format: "uuid" },
        billingYear: { type: "integer", example: 2026 },
        billingMonth: { type: "integer", example: 12 },
        issueDate: { type: "string", format: "date", nullable: true },
        dueDate: { type: "string", format: "date" },
        status: { type: "string", enum: ["DRAFT", "ISSUED", "VOID"] },
        totalAmount: { type: "string", example: "12650.00" },
        paidAmount: { type: "string", example: "5000.00" },
        outstandingAmount: { type: "string", example: "7650.00" },
        collectionStatus: {
          type: "string",
          enum: ["PAID", "PARTIAL", "UNPAID"],
        },
        isOverdue: { type: "boolean" },
        items: {
          type: "array",
          items: { $ref: "#/components/schemas/InvoiceItem" },
        },
      },
    },
    CollectionItem: {
      type: "object",
      properties: {
        section: {
          type: "string",
          enum: ["OVERDUE_BOTH", "TODAY", "OVERDUE_PARTIAL", "UPCOMING"],
        },
        unpaidParts: {
          type: "array",
          items: { type: "string", enum: ["RENT", "UTILITY", "OTHER"] },
        },
        rentOutstanding: { type: "string", nullable: true },
        utilityOutstanding: { type: "string", nullable: true },
        tenancyId: { type: "string", format: "uuid" },
        tenantName: { type: "string" },
        mobile_no: { type: "string" },
        roomNumbers: { type: "array", items: { type: "string" } },
        billingYear: { type: "integer", example: 2026 },
        billingMonth: { type: "integer", example: 12 },
        dueDate: { type: "string", format: "date", nullable: true },
        invoiceId: { type: "string", format: "uuid", nullable: true },
        invoiceStatus: {
          type: "string",
          enum: ["DRAFT", "ISSUED"],
          nullable: true,
        },
        outstandingAmount: { type: "string", nullable: true },
        monthlyRent: { type: "string", nullable: true },
        missingUtilities: {
          type: "array",
          items: { type: "string", enum: ["ELECTRICITY", "WATER"] },
        },
      },
    },
    GenerateInvoicesResult: {
      type: "object",
      properties: {
        billingYear: { type: "integer", example: 2026 },
        billingMonth: { type: "integer", example: 12 },
        created: {
          type: "array",
          items: {
            type: "object",
            properties: {
              ...invoiceCandidateProperties,
              invoice: { $ref: "#/components/schemas/Invoice" },
            },
          },
        },
        pendingUtilities: {
          type: "array",
          items: {
            type: "object",
            properties: {
              ...invoiceCandidateProperties,
              missingUtilities: {
                type: "array",
                items: { type: "string", enum: ["ELECTRICITY", "WATER"] },
              },
            },
          },
        },
        failed: {
          type: "array",
          items: {
            type: "object",
            properties: {
              ...invoiceCandidateProperties,
              reason: { type: "string" },
            },
          },
        },
        alreadyInvoicedCount: { type: "integer" },
      },
    },
    PaymentAllocation: {
      type: "object",
      properties: {
        paymentId: { type: "string", format: "uuid" },
        invoiceId: { type: "string", format: "uuid" },
        invoiceItemId: { type: "string", format: "uuid" },
        amount: { type: "string", example: "12000.00" },
        createdAt: { type: "string", format: "date-time" },
      },
    },
    Payment: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        tenancyId: { type: "string", format: "uuid" },
        amount: { type: "string", example: "5000.00" },
        method: {
          type: "string",
          enum: ["CASH", "UPI", "BANK_TRANSFER", "OTHER"],
        },
        paidOn: { type: "string", format: "date" },
        reference: { type: "string", nullable: true },
        status: { type: "string", enum: ["POSTED", "REVERSED"] },
        reversedAt: { type: "string", format: "date-time", nullable: true },
        reversalReason: { type: "string", nullable: true },
        allocations: {
          type: "array",
          items: { $ref: "#/components/schemas/PaymentAllocation" },
        },
      },
    },
    DepositTransaction: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        type: {
          type: "string",
          enum: ["RECEIVED", "DEDUCTION", "RENT_ADJUSTMENT", "REFUND"],
        },
        amount: { type: "string", example: "20000.00" },
        reason: { type: "string", nullable: true },
        createdAt: { type: "string", format: "date-time" },
      },
    },
    DepositLedger: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        tenancyId: { type: "string", format: "uuid" },
        status: {
          type: "string",
          enum: ["HELD", "PARTIALLY_SETTLED", "SETTLED"],
        },
        totalReceived: { type: "string" },
        totalDeducted: { type: "string" },
        totalAdjusted: { type: "string" },
        totalRefunded: { type: "string" },
        heldBalance: { type: "string" },
        transactions: {
          type: "array",
          items: { $ref: "#/components/schemas/DepositTransaction" },
        },
        settlement: {
          type: "object",
          nullable: true,
          properties: {
            settledOn: { type: "string", format: "date-time" },
            totalReceived: { type: "string" },
            totalDeducted: { type: "string" },
            totalAdjusted: { type: "string" },
            totalRefunded: { type: "string" },
            remarks: { type: "string", nullable: true },
          },
        },
      },
    },
    AuditLog: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        actorId: { type: "string", format: "uuid", nullable: true },
        entityType: { type: "string" },
        entityId: { type: "string", nullable: true },
        action: { type: "string" },
        oldValues: { nullable: true },
        newValues: { nullable: true },
        reason: { type: "string", nullable: true },
        createdAt: { type: "string", format: "date-time" },
      },
    },
    DashboardSummary: {
      type: "object",
      properties: {
        ownerId: { type: "string", format: "uuid" },
        asOfDate: { type: "string", format: "date-time" },
        billingPeriod: {
          type: "object",
          properties: {
            billingYear: { type: "integer" },
            billingMonth: { type: "integer" },
          },
        },
        properties: {
          type: "object",
          properties: {
            active: { type: "integer" },
            archived: { type: "integer" },
          },
        },
        rooms: {
          type: "object",
          properties: {
            totalActive: { type: "integer" },
            occupied: { type: "integer" },
            vacant: { type: "integer" },
          },
        },
        tenancies: {
          type: "object",
          properties: {
            active: { type: "integer" },
          },
        },
        financials: {
          type: "object",
          properties: {
            monthlyBilledAmount: { type: "string", example: "12000.00" },
            monthlyCollectedAmount: { type: "string", example: "12000.00" },
            totalOutstandingAmount: { type: "string", example: "12000.00" },
            overdueReceivablesAmount: { type: "string", example: "12000.00" },
            overdueInvoiceCount: { type: "integer" },
            securityDepositsHeldAmount: { type: "string", example: "12000.00" },
          },
        },
      },
    },
    AccessRole: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        name: { type: "string" },
        accountRole: {
          type: "string",
          enum: ["SUPER_ADMIN", "OWNER", "TENANT"],
        },
        description: { type: "string", nullable: true },
        isSystem: { type: "boolean" },
        isActive: { type: "boolean" },
        permissionCodes: { type: "array", items: { type: "string" } },
      },
    },
    Expense: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        ownerId: { type: "string", format: "uuid" },
        propertyId: { type: "string", format: "uuid", nullable: true },
        category: {
          type: "string",
          enum: ["MAINTENANCE", "REPAIRS", "UTILITIES", "SALARY", "OTHER"],
        },
        amount: { type: "string", example: "2500.00" },
        incurredOn: { type: "string", format: "date" },
        paymentMethod: {
          type: "string",
          enum: ["CASH", "UPI", "BANK_TRANSFER", "OTHER"],
        },
        description: { type: "string", nullable: true },
        reference: { type: "string", nullable: true },
        status: { type: "string", enum: ["ACTIVE", "VOID"] },
        voidReason: { type: "string", nullable: true },
      },
    },
    Notification: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        userId: { type: "string", format: "uuid" },
        eventType: {
          type: "string",
          enum: [
            "INVOICE_ISSUED",
            "PAYMENT_RECEIVED",
            "OVERDUE_REMINDER",
            "TENANT_CHECKOUT",
            "SUBSCRIPTION_EXPIRY",
            "PAYMENT_VERIFIED",
          ],
        },
        channel: { type: "string", enum: ["IN_APP", "EMAIL", "PUSH"] },
        title: { type: "string" },
        body: { type: "string" },
        status: {
          type: "string",
          enum: ["PENDING", "SENT", "DELIVERED", "FAILED", "SKIPPED"],
        },
        payload: {
          type: "object",
          additionalProperties: true,
          nullable: true,
        },
        readAt: { type: "string", format: "date-time", nullable: true },
        createdAt: { type: "string", format: "date-time" },
      },
    },
    NotificationListResponse: {
      type: "object",
      required: ["success", "data", "unreadCount", "meta"],
      properties: {
        success: { type: "boolean", example: true },
        data: {
          type: "array",
          items: { $ref: "#/components/schemas/Notification" },
        },
        unreadCount: {
          type: "integer",
          description:
            "Total unread IN_APP notifications for the authenticated user (returned at top level beside data and meta).",
          example: 3,
        },
        meta: { $ref: "#/components/schemas/PaginationMeta" },
      },
    },
    NotificationPreference: {
      type: "object",
      properties: {
        userId: { type: "string", format: "uuid" },
        inAppEnabled: { type: "boolean" },
        emailEnabled: { type: "boolean" },
        pushEnabled: { type: "boolean" },
        overdueReminderDays: { type: "integer", example: 3 },
      },
    },
    DeviceToken: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        userId: { type: "string", format: "uuid" },
        token: { type: "string" },
        platform: {
          type: "string",
          enum: ["ANDROID", "IOS", "WEB", "OTHER"],
        },
        isActive: { type: "boolean" },
      },
    },
    JobExecution: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        jobName: { type: "string" },
        jobKey: { type: "string" },
        status: {
          type: "string",
          enum: ["RUNNING", "SUCCEEDED", "FAILED", "SKIPPED"],
        },
        attempts: { type: "integer" },
        startedAt: { type: "string", format: "date-time" },
        finishedAt: { type: "string", format: "date-time", nullable: true },
        summary: {
          type: "object",
          additionalProperties: true,
          nullable: true,
        },
        error: { type: "string", nullable: true },
      },
    },
  };

  const paths: Record<string, Record<string, unknown>> = {
    "/api/health": {
      get: op("Health", "Check API health status", {
        public: true,
        responseSchema: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string" },
            timestamp: { type: "string", format: "date-time" },
          },
        },
      }),
    },

    // Module 1: Auth & Core
    "/api/v1/auth/register": {
      post: op("Auth", "Register new OWNER account", {
        public: true,
        requestBodyRef: "RegisterOwnerRequest",
        responseStatus: "201",
        responseSchema: dataEnvelope({
          $ref: "#/components/schemas/AuthSession",
        }),
      }),
    },
    "/api/v1/auth/login": {
      post: op("Auth", "Login via email, mobile_no, or identifier", {
        public: true,
        requestBodyRef: "LoginRequest",
        responseSchema: dataEnvelope({
          $ref: "#/components/schemas/AuthSession",
        }),
      }),
    },
    "/api/v1/auth/logout": {
      post: op("Auth", "Logout this device and revoke its refresh token", {
        public: true,
        description:
          "Always succeeds. Identifies the session from the access token, or from an optional `refreshToken` body field when the access token has expired.",
      }),
    },
    "/api/v1/auth/refresh": {
      post: op("Auth", "Refresh access & refresh JWT tokens", {
        public: true,
        requestBodyRef: "RefreshTokenRequest",
        description:
          "Each call returns a new refreshToken that replaces the one sent. Reusing a replaced token ends the session (a retry within 60 seconds is allowed).",
        responseSchema: dataEnvelope({
          $ref: "#/components/schemas/AuthSession",
        }),
      }),
    },
    "/api/v1/auth/forgot-password": {
      post: op("Auth", "Request password reset token", {
        public: true,
        requestBodyRef: "ForgotPasswordRequest",
      }),
    },
    "/api/v1/auth/reset-password": {
      post: op("Auth", "Reset password using token", {
        public: true,
        requestBodyRef: "ResetPasswordRequest",
      }),
    },
    "/api/v1/auth/change-password": {
      post: op("Auth", "Change password and revoke all refresh tokens", {
        requestBodyRef: "ChangePasswordRequest",
      }),
    },
    "/api/v1/auth/me": {
      get: op("Auth", "Get authenticated user profile & permissions", {
        responseSchema: dataEnvelope({
          type: "object",
          properties: {
            user: { $ref: "#/components/schemas/UserSummary" },
            permissions: { type: "array", items: { type: "string" } },
          },
        }),
      }),
    },

    // Module 2: Subscriptions & Admin
    "/api/v1/subscriptions/plans": {
      get: op("Subscriptions", "List active SaaS plans", {
        responseSchema: wrappedListEnvelope("plans", "SubscriptionPlan"),
      }),
    },
    "/api/v1/subscriptions/me": {
      get: op("Subscriptions", "Get logged-in owner latest subscription", {
        responseSchema: wrappedObjectEnvelope("subscription", "Subscription"),
      }),
    },
    "/api/v1/subscriptions/payments": {
      get: op("Subscriptions", "List owner subscription payment submissions", {
        parameters: paginationParams,
        responseSchema: listEnvelope("SubscriptionPayment"),
      }),
      post: op("Subscriptions", "Submit manual payment for a paid plan", {
        requestBodyRef: "SubmitSubscriptionPaymentRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("payment", "SubscriptionPayment"),
      }),
    },
    "/api/v1/admin/owners": {
      get: op("Admin", "List all property owners (SUPER_ADMIN)", {
        parameters: paginationParams,
        responseSchema: listEnvelope("OwnerSummary"),
      }),
    },
    "/api/v1/admin/owners/{id}": {
      get: op("Admin", "Get owner detail (SUPER_ADMIN)", {
        parameters: [uuidParam("id", "Owner user ID")],
        responseSchema: wrappedObjectEnvelope("owner", "OwnerDetail"),
      }),
    },
    "/api/v1/admin/owners/{id}/status": {
      patch: op("Admin", "Suspend or reactivate an owner (SUPER_ADMIN)", {
        parameters: [uuidParam("id", "Owner user ID")],
        requestBodyRef: "UpdateOwnerStatusRequest",
        description:
          "Suspending needs a reason, blocks the owner immediately and keeps all data. Tenant logins are not affected.",
        responseSchema: wrappedObjectEnvelope("owner", "OwnerStatus"),
      }),
    },
    "/api/v1/admin/owners/{id}/subscriptions": {
      post: op("Admin", "Assign subscription plan to owner (SUPER_ADMIN)", {
        parameters: [uuidParam("id", "Owner user ID")],
        requestBodyRef: "AssignOwnerSubscriptionRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("subscription", "Subscription"),
      }),
    },
    "/api/v1/admin/subscription-payments": {
      get: op("Admin", "List pending/verified subscription payments", {
        parameters: zodToQueryParams(adminPaymentListQuerySchema),
        responseSchema: listEnvelope("AdminSubscriptionPayment"),
      }),
    },
    "/api/v1/admin/subscription-payments/{id}/verify": {
      post: op(
        "Admin",
        "Verify or reject subscription payment (dispatches PAYMENT_VERIFIED)",
        {
          parameters: [uuidParam("id", "Subscription payment ID")],
          requestBodyRef: "VerifySubscriptionPaymentRequest",
          responseSchema: dataEnvelope({
            type: "object",
            properties: {
              payment: { $ref: "#/components/schemas/SubscriptionPayment" },
              subscription: {
                allOf: [{ $ref: "#/components/schemas/Subscription" }],
                nullable: true,
              },
            },
          }),
        }
      ),
    },

    // Module 3: Properties, Rooms & Electricity Rates
    "/api/v1/properties": {
      get: op("Properties", "List owner properties with room stats", {
        parameters: zodToQueryParams(propertyListQuerySchema),
        responseSchema: listEnvelope("Property"),
      }),
      post: op("Properties", "Create property (enforces plan property quota)", {
        requestBodyRef: "CreatePropertyRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("property", "Property"),
      }),
    },
    "/api/v1/properties/{id}": {
      get: op("Properties", "Get property details", {
        parameters: [uuidParam("id", "Property ID")],
        responseSchema: wrappedObjectEnvelope("property", "Property"),
      }),
      patch: op("Properties", "Update property details", {
        parameters: [uuidParam("id", "Property ID")],
        requestBodyRef: "UpdatePropertyRequest",
        responseSchema: wrappedObjectEnvelope("property", "Property"),
      }),
    },
    "/api/v1/properties/{id}/archive": {
      post: op("Properties", "Archive property (blocks active occupancies)", {
        parameters: [uuidParam("id", "Property ID")],
        responseSchema: wrappedObjectEnvelope("property", "Property"),
      }),
    },
    "/api/v1/properties/{id}/electricity-rates": {
      get: op("Properties", "List property electricity rate history", {
        parameters: [uuidParam("id", "Property ID")],
        responseSchema: wrappedListEnvelope("rates", "ElectricityRate", {
          currentRate: {
            allOf: [{ $ref: "#/components/schemas/ElectricityRate" }],
            nullable: true,
          },
        }),
      }),
      post: op("Properties", "Add effective-dated electricity rate", {
        parameters: [uuidParam("id", "Property ID")],
        requestBodyRef: "CreateElectricityRateRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("rate", "ElectricityRate"),
      }),
    },
    "/api/v1/properties/{propertyId}/rooms": {
      get: op("Rooms", "List rooms for property with derived occupancy", {
        parameters: [
          uuidParam("propertyId", "Property ID"),
          ...zodToQueryParams(roomListQuerySchema),
        ],
        responseSchema: listEnvelope("Room"),
      }),
      post: op("Rooms", "Create room (enforces plan room quota)", {
        parameters: [uuidParam("propertyId", "Property ID")],
        requestBodyRef: "CreateRoomRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("room", "Room"),
      }),
    },
    "/api/v1/properties/{propertyId}/rooms/bulk": {
      post: op("Rooms", "Atomically bulk-create rooms in transaction", {
        parameters: [uuidParam("propertyId", "Property ID")],
        requestBodyRef: "BulkCreateRoomsRequest",
        responseStatus: "201",
        responseSchema: wrappedListEnvelope("rooms", "Room", {
          count: { type: "integer" },
        }),
      }),
    },
    "/api/v1/room-categories": {
      get: op("Room Categories", "List owner room categories", {
        parameters: zodToQueryParams(roomCategoryListQuerySchema),
        responseSchema: listEnvelope("RoomCategory"),
      }),
      post: op("Room Categories", "Create room category with default rent", {
        requestBodyRef: "CreateRoomCategoryRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("category", "RoomCategory"),
      }),
    },
    "/api/v1/room-categories/{id}": {
      get: op("Room Categories", "Get room category detail", {
        parameters: [uuidParam("id", "Room category ID")],
        responseSchema: wrappedObjectEnvelope("category", "RoomCategory"),
      }),
      patch: op(
        "Room Categories",
        "Update room category and optionally sync vacant rooms' asked_rent",
        {
          parameters: [uuidParam("id", "Room category ID")],
          requestBodyRef: "UpdateRoomCategoryRequest",
        }
      ),
    },
    "/api/v1/room-categories/{id}/archive": {
      post: op(
        "Room Categories",
        "Archive room category (blocks if active rooms assigned)",
        {
          parameters: [uuidParam("id", "Room category ID")],
        }
      ),
    },
    "/api/v1/rooms": {
      get: op("Rooms", "List all owner rooms across properties", {
        parameters: zodToQueryParams(roomListQuerySchema),
        responseSchema: listEnvelope("Room"),
      }),
    },
    "/api/v1/rooms/{id}": {
      get: op("Rooms", "Get room detail with availability status", {
        parameters: [uuidParam("id", "Room ID")],
        responseSchema: wrappedObjectEnvelope("room", "Room"),
      }),
      patch: op("Rooms", "Update room details", {
        parameters: [uuidParam("id", "Room ID")],
        requestBodyRef: "UpdateRoomRequest",
        responseSchema: wrappedObjectEnvelope("room", "Room"),
      }),
    },
    "/api/v1/rooms/{id}/archive": {
      post: op("Rooms", "Archive room (blocks active occupancy)", {
        parameters: [uuidParam("id", "Room ID")],
        responseSchema: wrappedObjectEnvelope("room", "Room"),
      }),
    },

    // Module 4: Tenants, Tenancies, Members, Transfers & Checkout
    "/api/v1/tenants": {
      get: op("Tenants", "List primary tenants", {
        parameters: zodToQueryParams(tenantListQuerySchema),
        responseSchema: listEnvelope("Tenant"),
      }),
      post: op(
        "Tenants",
        "Create primary tenant profile + optional login & existing residency",
        {
          requestBodyRef: "CreateTenantRequest",
          responseStatus: "201",
          responseSchema: wrappedObjectEnvelope("tenant", "Tenant"),
        }
      ),
    },
    "/api/v1/tenants/bulk-import/sample": {
      get: op(
        "Tenants",
        "Download sample JSON template for bulk importing existing tenants",
        {
          binaryContentType: "application/json",
          responseDescription: "Sample JSON file for bulk tenant import",
        }
      ),
    },
    "/api/v1/tenants/bulk-import": {
      post: op(
        "Tenants",
        "Atomically bulk import existing tenants (JSON body or multipart .json file)",
        {
          requestBodyRef: "BulkImportTenantsRequest",
          multipartFile: true,
          responseStatus: "201",
        }
      ),
    },
    "/api/v1/tenants/{id}": {
      get: op("Tenants", "Get primary tenant profile", {
        parameters: [uuidParam("id", "Tenant ID")],
        responseSchema: wrappedObjectEnvelope("tenant", "Tenant"),
      }),
      patch: op("Tenants", "Update primary tenant profile", {
        parameters: [uuidParam("id", "Tenant ID")],
        requestBodyRef: "UpdateTenantRequest",
        responseSchema: wrappedObjectEnvelope("tenant", "Tenant"),
      }),
    },
    "/api/v1/tenants/{id}/login": {
      put: op("Tenants", "Toggle portalEnabled or reset login password", {
        parameters: [uuidParam("id", "Tenant ID")],
        requestBodyRef: "UpdateTenantLoginRequest",
        responseSchema: wrappedObjectEnvelope("tenant", "Tenant"),
      }),
    },
    "/api/v1/tenants/{id}/archive": {
      post: op("Tenants", "Soft-archive tenant and revoke portal login", {
        parameters: [uuidParam("id", "Tenant ID")],
        responseSchema: wrappedObjectEnvelope("tenant", "Tenant"),
      }),
    },
    "/api/v1/tenancies": {
      get: op("Tenancies", "List tenancies", {
        parameters: zodToQueryParams(tenancyListQuerySchema),
        responseSchema: listEnvelope("Tenancy"),
      }),
      post: op("Tenancies", "Atomically create tenancy, rent term, occupancy", {
        requestBodyRef: "CreateTenancyRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("tenancy", "Tenancy"),
      }),
    },
    "/api/v1/tenancies/{id}": {
      get: op("Tenancies", "Get tenancy details", {
        parameters: [uuidParam("id", "Tenancy ID")],
        responseSchema: wrappedObjectEnvelope("tenancy", "Tenancy"),
      }),
    },
    "/api/v1/tenancies/{id}/portal-visibility": {
      patch: op("Tenancies", "Choose what the tenant app shows", {
        parameters: [uuidParam("id", "Tenancy ID")],
        requestBodyRef: "PortalVisibilityRequest",
        responseSchema: wrappedObjectEnvelope(
          "portalVisibility",
          "PortalVisibility"
        ),
      }),
    },
    "/api/v1/tenancies/{id}/members": {
      get: op("Tenancies", "List tenancy members", {
        parameters: [uuidParam("id", "Tenancy ID")],
        responseSchema: wrappedListEnvelope("members", "TenantMember"),
      }),
      post: op("Tenancies", "Add member (enforces room maxResidents)", {
        parameters: [uuidParam("id", "Tenancy ID")],
        requestBodyRef: "AddMemberRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("member", "TenantMember"),
      }),
    },
    "/api/v1/tenancies/{id}/members/{memberId}": {
      patch: op("Tenancies", "Update member details", {
        parameters: [
          uuidParam("id", "Tenancy ID"),
          uuidParam("memberId", "Member ID"),
        ],
        requestBodyRef: "UpdateMemberRequest",
        responseSchema: wrappedObjectEnvelope("member", "TenantMember"),
      }),
    },
    "/api/v1/tenancies/{id}/members/{memberId}/leave": {
      post: op("Tenancies", "Mark member left on leftOn date", {
        parameters: [
          uuidParam("id", "Tenancy ID"),
          uuidParam("memberId", "Member ID"),
        ],
        requestBodyRef: "MemberLeaveRequest",
        responseSchema: wrappedObjectEnvelope("member", "TenantMember"),
      }),
    },
    "/api/v1/tenancies/{id}/rent-terms": {
      get: op("Tenancies", "List rent revision history", {
        parameters: [uuidParam("id", "Tenancy ID")],
        responseSchema: wrappedListEnvelope("rentTerms", "RentTerm"),
      }),
      post: op("Tenancies", "Create non-overlapping effective rent term", {
        parameters: [uuidParam("id", "Tenancy ID")],
        requestBodyRef: "CreateRentTermRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("rentTerm", "RentTerm"),
      }),
    },
    "/api/v1/tenancies/{id}/transfer": {
      post: op("Tenancies", "Atomically transfer tenancy to another room", {
        parameters: [uuidParam("id", "Tenancy ID")],
        requestBodyRef: "TransferRoomRequest",
        responseStatus: "201",
      }),
    },
    "/api/v1/tenancies/{id}/checkout": {
      post: op(
        "Tenancies",
        "Idempotently checkout tenancy & revoke portal (dispatches TENANT_CHECKOUT)",
        {
          parameters: [uuidParam("id", "Tenancy ID")],
          requestBodyRef: "CheckoutTenancyRequest",
        }
      ),
    },

    // Module 5: Utilities, Invoices, Payments & Deposits
    "/api/v1/rooms/{roomId}/utility-configs": {
      get: op("Utilities", "List room electricity/water configurations", {
        parameters: [uuidParam("roomId", "Room ID")],
        responseSchema: wrappedListEnvelope("configs", "UtilityConfig"),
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
            schema: { type: "string", enum: ["ELECTRICITY", "WATER"] },
          },
        ],
        requestBodyRef: "UpsertUtilityConfigRequest",
        responseSchema: wrappedObjectEnvelope("config", "UtilityConfig"),
      }),
    },
    "/api/v1/rooms/{roomId}/meter-readings": {
      get: op("Utilities", "List room meter readings", {
        parameters: [
          uuidParam("roomId", "Room ID"),
          ...zodToQueryParams(meterReadingQuerySchema),
        ],
        responseSchema: listEnvelope("MeterReading"),
      }),
      post: op("Utilities", "Record sequential monotonic meter reading", {
        parameters: [uuidParam("roomId", "Room ID")],
        requestBodyRef: "RecordMeterReadingRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("reading", "MeterReading"),
      }),
    },
    "/api/v1/utility-charges": {
      get: op("Utilities", "List utility billing snapshots", {
        parameters: zodToQueryParams(utilityChargeQuerySchema),
        responseSchema: listEnvelope("UtilityCharge"),
      }),
      post: op("Utilities", "Compute & snapshot monthly utility charge", {
        requestBodyRef: "CreateUtilityChargeRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("utilityCharge", "UtilityCharge"),
      }),
    },
    "/api/v1/invoices": {
      get: op("Invoices", "List owner invoices with outstanding totals", {
        parameters: zodToQueryParams(invoiceListQuerySchema),
        responseSchema: listEnvelope("Invoice"),
      }),
    },
    "/api/v1/invoices/draft": {
      post: op(
        "Invoices",
        "Generate monthly draft invoice (daily prorated rent)",
        {
          requestBodyRef: "CreateDraftInvoiceRequest",
          responseStatus: "201",
          responseSchema: wrappedObjectEnvelope("invoice", "Invoice"),
        }
      ),
    },
    "/api/v1/invoices/collection": {
      get: op(
        "Invoices",
        "Amounts to collect: overdue, due today and upcoming, with search. Also returns counts per section",
        {
          parameters: zodToQueryParams(collectionQuerySchema),
          responseSchema: listEnvelope("CollectionItem"),
        }
      ),
    },
    "/api/v1/invoices/generate": {
      post: op(
        "Invoices",
        "Generate draft invoices for all active tenants of a month",
        {
          requestBodyRef: "GenerateInvoicesRequest",
          responseSchema: dataEnvelope({
            $ref: "#/components/schemas/GenerateInvoicesResult",
          }),
        }
      ),
    },
    "/api/v1/invoices/{id}": {
      get: op("Invoices", "Get invoice detail with item balances", {
        parameters: [uuidParam("id", "Invoice ID")],
        responseSchema: wrappedObjectEnvelope("invoice", "Invoice"),
      }),
      patch: op("Invoices", "Edit DRAFT invoice items or due date", {
        parameters: [uuidParam("id", "Invoice ID")],
        requestBodyRef: "UpdateDraftInvoiceRequest",
        responseSchema: wrappedObjectEnvelope("invoice", "Invoice"),
      }),
    },
    "/api/v1/invoices/{id}/issue": {
      post: op(
        "Invoices",
        "Issue a DRAFT invoice (dispatches INVOICE_ISSUED)",
        {
          parameters: [uuidParam("id", "Invoice ID")],
          responseSchema: wrappedObjectEnvelope("invoice", "Invoice"),
        }
      ),
    },
    "/api/v1/invoices/{id}/void": {
      post: op("Invoices", "Void an invoice without active allocations", {
        parameters: [uuidParam("id", "Invoice ID")],
        responseSchema: wrappedObjectEnvelope("invoice", "Invoice"),
      }),
    },
    "/api/v1/payments": {
      get: op("Payments", "List recorded payments", {
        parameters: zodToQueryParams(paymentListQuerySchema),
        responseSchema: listEnvelope("Payment"),
      }),
      post: op(
        "Payments",
        "Record payment with explicit item allocations (dispatches PAYMENT_RECEIVED)",
        {
          requestBodyRef: "RecordPaymentRequest",
          responseStatus: "201",
          responseSchema: wrappedObjectEnvelope("payment", "Payment"),
        }
      ),
    },
    "/api/v1/payments/{id}": {
      get: op("Payments", "Get payment receipt & allocations", {
        parameters: [uuidParam("id", "Payment ID")],
        responseSchema: wrappedObjectEnvelope("payment", "Payment"),
      }),
    },
    "/api/v1/payments/{id}/reverse": {
      post: op("Payments", "Reverse posted payment cleanly with audit log", {
        parameters: [uuidParam("id", "Payment ID")],
        requestBodyRef: "ReversePaymentRequest",
        responseSchema: wrappedObjectEnvelope("payment", "Payment"),
      }),
    },
    "/api/v1/deposits/{tenancyId}": {
      get: op("Deposits", "Get security deposit ledger for tenancy", {
        parameters: [uuidParam("tenancyId", "Tenancy ID")],
        responseSchema: wrappedObjectEnvelope("deposit", "DepositLedger"),
      }),
    },
    "/api/v1/deposits/{tenancyId}/transactions": {
      post: op(
        "Deposits",
        "Record deposit receipt/deduction/adjustment/refund",
        {
          parameters: [uuidParam("tenancyId", "Tenancy ID")],
          requestBodyRef: "RecordDepositTransactionRequest",
          responseStatus: "201",
          responseSchema: wrappedObjectEnvelope("deposit", "DepositLedger"),
        }
      ),
    },
    "/api/v1/deposits/{tenancyId}/settle": {
      post: op("Deposits", "Settle security deposit ledger", {
        parameters: [uuidParam("tenancyId", "Tenancy ID")],
        requestBodyRef: "SettleDepositRequest",
        responseSchema: wrappedObjectEnvelope("deposit", "DepositLedger"),
      }),
    },

    // Module 6: Tenant Portal, Audit Logs, Dashboard & Super Admin RBAC
    "/api/v1/tenant/me/tenancy": {
      get: op("Tenant Portal", "Get primary tenant's active room & rent info", {
        responseSchema: wrappedObjectEnvelope("tenancy", "PortalTenancy"),
      }),
    },
    "/api/v1/tenant/me/invoices": {
      get: op("Tenant Portal", "List tenant's ISSUED invoices", {
        parameters: zodToQueryParams(portalInvoiceQuerySchema),
        responseSchema: listEnvelope("Invoice"),
      }),
    },
    "/api/v1/tenant/me/invoices/{id}": {
      get: op("Tenant Portal", "Get ISSUED invoice details", {
        parameters: [uuidParam("id", "Invoice ID")],
        responseSchema: wrappedObjectEnvelope("invoice", "Invoice"),
      }),
    },
    "/api/v1/tenant/me/invoices/{id}/pdf": {
      get: op("Tenant Portal", "Download own ISSUED invoice PDF", {
        parameters: [uuidParam("id", "Invoice ID")],
        binaryContentType: "application/pdf",
      }),
    },
    "/api/v1/tenant/me/payments/{id}/pdf": {
      get: op("Tenant Portal", "Download own payment receipt PDF", {
        parameters: [uuidParam("id", "Payment ID")],
        binaryContentType: "application/pdf",
      }),
    },
    "/api/v1/tenant/me/payments": {
      get: op("Tenant Portal", "List tenant's posted payment receipts", {
        parameters: zodToQueryParams(portalPaymentQuerySchema),
        responseSchema: listEnvelope("Payment"),
      }),
    },
    "/api/v1/tenant/me/deposit": {
      get: op("Tenant Portal", "View tenant security deposit status", {
        responseSchema: wrappedObjectEnvelope("deposit", "DepositLedger"),
      }),
    },
    "/api/v1/audit-logs": {
      get: op("Audit Logs", "List scoped & redacted audit logs", {
        parameters: zodToQueryParams(auditLogQuerySchema),
        responseSchema: listEnvelope("AuditLog"),
      }),
    },
    "/api/v1/dashboard/summary": {
      get: op("Dashboard", "Get owner operational & financial summary KPIs", {
        parameters: zodToQueryParams(dashboardSummaryQuerySchema),
        responseSchema: wrappedObjectEnvelope("summary", "DashboardSummary"),
      }),
    },
    "/api/v1/admin/permissions": {
      get: op("Admin RBAC", "List system permission catalog (SUPER_ADMIN)"),
    },
    "/api/v1/admin/roles": {
      get: op("Admin RBAC", "List access roles (SUPER_ADMIN)", {
        parameters: zodToQueryParams(roleListQuerySchema),
        responseSchema: wrappedListEnvelope("roles", "AccessRole"),
      }),
      post: op("Admin RBAC", "Create custom access role (SUPER_ADMIN)", {
        requestBodyRef: "CreateAccessRoleRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("role", "AccessRole"),
      }),
    },
    "/api/v1/admin/roles/{id}": {
      get: op("Admin RBAC", "Get role detail", {
        parameters: [uuidParam("id", "Role ID")],
        responseSchema: wrappedObjectEnvelope("role", "AccessRole"),
      }),
      patch: op("Admin RBAC", "Update custom role", {
        parameters: [uuidParam("id", "Role ID")],
        requestBodyRef: "UpdateAccessRoleRequest",
        responseSchema: wrappedObjectEnvelope("role", "AccessRole"),
      }),
    },
    "/api/v1/admin/roles/{id}/disable": {
      post: op("Admin RBAC", "Disable custom role", {
        parameters: [uuidParam("id", "Role ID")],
        responseSchema: wrappedObjectEnvelope("role", "AccessRole"),
      }),
    },
    "/api/v1/admin/roles/{id}/permissions": {
      put: op("Admin RBAC", "Replace custom role permissions atomically", {
        parameters: [uuidParam("id", "Role ID")],
        requestBodyRef: "ReplaceRolePermissionsRequest",
        responseSchema: wrappedObjectEnvelope("role", "AccessRole"),
      }),
    },
    "/api/v1/admin/users/{userId}/roles": {
      get: op("Admin RBAC", "Get user's roles & effective permissions", {
        parameters: [uuidParam("userId", "User ID")],
      }),
      post: op("Admin RBAC", "Assign role to user", {
        parameters: [uuidParam("userId", "User ID")],
        requestBodyRef: "AssignUserRoleRequest",
        responseStatus: "201",
      }),
      put: op("Admin RBAC", "Replace user's assigned roles atomically", {
        parameters: [uuidParam("userId", "User ID")],
        requestBodyRef: "ReplaceUserRolesRequest",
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
      get: op("Expenses", "List owner operating expenses", {
        parameters: zodToQueryParams(expenseListQuerySchema),
        responseSchema: listEnvelope("Expense"),
      }),
      post: op("Expenses", "Record operating expense", {
        requestBodyRef: "CreateExpenseRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("expense", "Expense"),
      }),
    },
    "/api/v1/expenses/{id}": {
      get: op("Expenses", "Get expense detail", {
        parameters: [uuidParam("id", "Expense ID")],
        responseSchema: wrappedObjectEnvelope("expense", "Expense"),
      }),
      patch: op("Expenses", "Update ACTIVE expense", {
        parameters: [uuidParam("id", "Expense ID")],
        requestBodyRef: "UpdateExpenseRequest",
        responseSchema: wrappedObjectEnvelope("expense", "Expense"),
      }),
    },
    "/api/v1/expenses/{id}/void": {
      post: op("Expenses", "Soft-void expense with audit history", {
        parameters: [uuidParam("id", "Expense ID")],
        requestBodyRef: "VoidExpenseRequest",
        responseSchema: wrappedObjectEnvelope("expense", "Expense"),
      }),
    },
    "/api/v1/reports/financial": {
      get: op(
        "Reports",
        "Get accrual & cash P&L, collections, expenses & deposits",
        {
          parameters: zodToQueryParams(financialReportQuerySchema),
        }
      ),
    },
    "/api/v1/reports/dues": {
      get: op("Reports", "Get outstanding & overdue receivables list", {
        parameters: zodToQueryParams(duesReportQuerySchema),
      }),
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
        parameters: zodToQueryParams(financialReportQuerySchema),
        binaryContentType: "application/pdf",
      }),
    },
    "/api/v1/exports/payments/excel": {
      get: op("Exports", "Download payments Excel (.xlsx)", {
        parameters: zodToQueryParams(paymentListQuerySchema),
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },
    "/api/v1/exports/expenses/excel": {
      get: op("Exports", "Download expenses Excel (.xlsx)", {
        parameters: zodToQueryParams(expenseListQuerySchema),
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },
    "/api/v1/exports/invoices/excel": {
      get: op("Exports", "Download invoices Excel (.xlsx)", {
        parameters: zodToQueryParams(invoiceListQuerySchema),
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },
    "/api/v1/exports/dues/excel": {
      get: op("Exports", "Download receivable dues Excel (.xlsx)", {
        parameters: zodToQueryParams(duesReportQuerySchema),
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },
    "/api/v1/exports/reports/financial/excel": {
      get: op("Exports", "Download financial summary Excel (.xlsx)", {
        parameters: zodToQueryParams(financialReportQuerySchema),
        binaryContentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    },

    // Module 8: Notifications & Background Automation Jobs
    "/api/v1/notifications": {
      get: op("Notifications", "List caller notifications & unread count", {
        description:
          "Returns `unreadCount` at the top level of the JSON response beside `data` and `meta`.",
        parameters: zodToQueryParams(notificationListQuerySchema),
        responseRef: "NotificationListResponse",
      }),
    },
    "/api/v1/notifications/read-all": {
      post: op("Notifications", "Mark all unread IN_APP notifications read"),
    },
    "/api/v1/notifications/{id}/read": {
      post: op("Notifications", "Mark single notification as read", {
        parameters: [uuidParam("id", "Notification ID")],
        responseSchema: wrappedObjectEnvelope("notification", "Notification"),
      }),
    },
    "/api/v1/notifications/preferences": {
      get: op("Notifications", "Get notification channel preferences", {
        responseSchema: wrappedObjectEnvelope(
          "preferences",
          "NotificationPreference"
        ),
      }),
      put: op("Notifications", "Update notification channel preferences", {
        requestBodyRef: "UpdateNotificationPreferenceRequest",
        responseSchema: wrappedObjectEnvelope(
          "preferences",
          "NotificationPreference"
        ),
      }),
    },
    "/api/v1/notifications/devices": {
      post: op("Notifications", "Register FCM push device token", {
        requestBodyRef: "RegisterDeviceTokenRequest",
        responseStatus: "201",
        responseSchema: wrappedObjectEnvelope("device", "DeviceToken"),
      }),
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
    "/api/v1/uploads": {
      post: {
        tags: ["Uploads"],
        summary: "Upload image or PDF receipt (multipart/form-data)",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["file"],
                properties: {
                  file: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Uploaded file URL",
            content: {
              "application/json": {
                schema: dataEnvelope({
                  type: "object",
                  properties: {
                    url: { type: "string" },
                    filename: { type: "string" },
                    mimeType: { type: "string" },
                    size: { type: "integer" },
                    storage: { type: "string", enum: ["local", "cloudinary"] },
                  },
                }),
              },
            },
          },
          "400": errResp,
          "401": errResp,
        },
      },
    },
    "/api/v1/jobs/executions": {
      get: op("Background Jobs", "List background job execution logs", {
        parameters: zodToQueryParams(jobExecutionListQuerySchema),
        responseSchema: listEnvelope("JobExecution"),
      }),
    },
    "/api/v1/jobs/monthly-billing/run": {
      post: op("Background Jobs", "Run idempotent monthly billing job", {
        requestBodyRef: "TriggerMonthlyBillingRequest",
      }),
    },
    "/api/v1/jobs/overdue-reminders/run": {
      post: op("Background Jobs", "Run daily overdue invoice reminder job", {
        requestBodyRef: "TriggerOverdueRemindersRequest",
      }),
    },
    "/api/v1/jobs/subscription-automation/run": {
      post: op(
        "Background Jobs",
        "Run subscription TRIAL/ACTIVE/GRACE/EXPIRED transitions",
        {
          requestBodyRef: "TriggerSubscriptionAutomationRequest",
        }
      ),
    },
    "/api/v1/app/version": {
      get: op("App Version", "Get latest mobile app OTA version metadata", {
        public: true,
        parameters: zodToQueryParams(appVersionQuerySchema),
      }),
    },
    "/api/v1/admin/app-version": {
      put: op("Admin", "Upsert mobile app OTA version configuration", {
        requestBodyRef: "UpsertAppVersionRequest",
      }),
    },
    "/api/v1/analytics/track": {
      post: op("Analytics", "Record consented public website visitor event", {
        public: true,
        requestBodyRef: "TrackAnalyticsRequest",
      }),
    },
    "/api/v1/admin/analytics/overview": {
      get: op("Analytics", "Get aggregated website visitor analytics (Super Admin)", {
        parameters: zodToQueryParams(analyticsOverviewQuerySchema),
      }),
    },
    "/api/v1/admin/analytics/realtime": {
      get: op("Analytics", "Get live active website visitors (Super Admin)"),
    },
  };

  return swaggerJsdoc({
    definition: {
      openapi: "3.0.3",
      info: {
        title: "Avail Rent API",
        version: "1.0.0",
        description:
          "Room Rental Management SaaS backend API covering Auth, Subscriptions, Properties/Rooms, Tenancies, Billing, Deposits, Tenant Portal, RBAC, Expenses, Reports/Exports, Notifications, App OTA Version, and Background Jobs. Supports `Accept-Language: en | hi | gu` for localized error messages and notification templates.",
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
          ...responseSchemas,
          ...requestSchemas,
        },
      },
      security: [{ bearerAuth: [] }, { cookieAuth: [] }],
      paths,
    },
    apis: [],
  }) as Record<string, unknown>;
};
