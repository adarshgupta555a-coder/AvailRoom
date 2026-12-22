import { z } from "zod";
import { initialMemberSchema } from "./tenancyValidator.js";

const mobileSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{9,14}$/, "Valid mobile number is required");

const moneyStringSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,2})?$/,
    "Amount must be a non-negative decimal string (up to 2 decimals)"
  );

const positiveMoneyStringSchema = moneyStringSchema.refine(
  (val) => Number(val) > 0,
  "Amount must be greater than zero"
);

const readingValueSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,3})?$/,
    "Reading must be a non-negative decimal string (up to 3 decimals)"
  );

const isoDateOrDatetimeSchema = z
  .string()
  .trim()
  .refine(
    (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isNaN(Date.parse(v)),
    "meterReadAt must be a valid ISO date or datetime"
  );

export const createTenantSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Tenant name must be at least 2 characters")
      .max(120),
    mobile_no: mobileSchema,
    email: z
      .string()
      .trim()
      .email("Valid email is required")
      .toLowerCase()
      .nullable()
      .optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .optional(),
    portalEnabled: z.boolean().default(false),
    address: z.string().trim().max(300).nullable().optional(),
    dateOfBirth: z
      .string()
      .date("dateOfBirth must be YYYY-MM-DD")
      .nullable()
      .optional(),
    birthYear: z.number().int().min(1900).max(2100).nullable().optional(),
    gender: z.string().trim().max(30).nullable().optional(),
    aadhaar_address: z.string().trim().max(300).nullable().optional(),
    aadhaar_number: z.string().trim().max(20).nullable().optional(),
    aadhaar_image: z.string().trim().max(500).nullable().optional(),

    // Single-tenant "Existing Tenant" toggle & residency fields
    isExistingTenant: z.boolean().default(false),
    roomId: z.string().uuid("Valid roomId is required").optional(),
    propertyId: z.string().uuid("Valid propertyId is required").optional(),
    roomNumber: z.string().trim().min(1).max(40).optional(),
    startsOn: z.string().date("startsOn must be YYYY-MM-DD").optional(),
    endsOn: z.string().date("endsOn must be YYYY-MM-DD").nullable().optional(),
    monthlyRent: moneyStringSchema.optional(),
    dueDay: z.number().int().min(1).max(28).nullable().optional(),
    securityDepositAmount: positiveMoneyStringSchema.optional(),
    securityDepositReason: z.string().trim().max(300).optional(),
    electricityMeterReading: readingValueSchema.optional(),
    waterMeterReading: readingValueSchema.optional(),
    meterReadAt: isoDateOrDatetimeSchema.optional(),
    members: z.array(initialMemberSchema).max(50).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.portalEnabled && !data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["password"],
        message: "Password is required when enabling tenant portal login",
      });
    }
    if (data.isExistingTenant) {
      if (!data.roomId && !(data.propertyId && data.roomNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["roomId"],
          message:
            "roomId (or propertyId + roomNumber) is required when isExistingTenant is true",
        });
      }
      if (!data.startsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["startsOn"],
          message: "startsOn is required when isExistingTenant is true",
        });
      }
      if (data.endsOn && data.startsOn && data.endsOn <= data.startsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endsOn"],
          message: "endsOn must be after startsOn",
        });
      }
    }
  });

export const updateTenantSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    mobile_no: mobileSchema,
    email: z.string().trim().email().toLowerCase().nullable(),
    address: z.string().trim().max(300).nullable(),
    dateOfBirth: z.string().date().nullable(),
    birthYear: z.number().int().min(1900).max(2100).nullable(),
    gender: z.string().trim().max(30).nullable(),
    aadhaar_address: z.string().trim().max(300).nullable(),
    aadhaar_number: z.string().trim().max(20).nullable(),
    aadhaar_image: z.string().trim().max(500).nullable(),
    is_aadhaar_verified: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const updateTenantLoginSchema = z
  .object({
    portalEnabled: z.boolean().optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .optional(),
  })
  .refine(
    (data) => data.portalEnabled !== undefined || data.password !== undefined,
    {
      message: "Provide portalEnabled and/or password",
    }
  );

export const tenantListQuerySchema = z.object({
  recordState: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const bulkImportTenantItemSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    mobile_no: mobileSchema,
    email: z.string().trim().email().toLowerCase().nullable().optional(),
    password: z.string().min(8).max(128).optional(),
    portalEnabled: z.boolean().default(false),
    address: z.string().trim().max(300).nullable().optional(),
    dateOfBirth: z.string().date().nullable().optional(),
    birthYear: z.number().int().min(1900).max(2100).nullable().optional(),
    gender: z.string().trim().max(30).nullable().optional(),
    aadhaar_address: z.string().trim().max(300).nullable().optional(),
    aadhaar_number: z.string().trim().max(20).nullable().optional(),
    aadhaar_image: z.string().trim().max(500).nullable().optional(),
    roomId: z.string().uuid().optional(),
    propertyId: z.string().uuid().optional(),
    roomNumber: z.string().trim().min(1).max(40).optional(),
    startsOn: z.string().date("startsOn must be YYYY-MM-DD"),
    endsOn: z.string().date("endsOn must be YYYY-MM-DD").nullable().optional(),
    monthlyRent: moneyStringSchema.optional(),
    dueDay: z.number().int().min(1).max(28).nullable().optional(),
    securityDepositAmount: positiveMoneyStringSchema.optional(),
    securityDepositReason: z.string().trim().max(300).optional(),
    electricityMeterReading: readingValueSchema.optional(),
    waterMeterReading: readingValueSchema.optional(),
    meterReadAt: isoDateOrDatetimeSchema.optional(),
    members: z.array(initialMemberSchema).max(50).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.portalEnabled && !data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["password"],
        message: "Password is required when enabling tenant portal login",
      });
    }
    if (data.endsOn && data.endsOn <= data.startsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsOn"],
        message: "endsOn must be after startsOn",
      });
    }
  });

export const bulkImportTenantsSchema = z
  .object({
    propertyId: z.string().uuid("Valid default propertyId").optional(),
    tenants: z
      .array(bulkImportTenantItemSchema)
      .min(1, "At least 1 tenant is required")
      .max(100, "Maximum 100 tenants allowed per bulk import"),
  })
  .superRefine((data, ctx) => {
    const mobiles = new Set<string>();
    const emails = new Set<string>();
    for (let i = 0; i < data.tenants.length; i += 1) {
      const item = data.tenants[i]!;
      if (
        !item.roomId &&
        !((item.propertyId ?? data.propertyId) && item.roomNumber)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["tenants", i, "roomNumber"],
          message:
            "Provide roomId or roomNumber (with propertyId) for each tenant",
        });
      }
      if (mobiles.has(item.mobile_no)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["tenants", i, "mobile_no"],
          message: `Duplicate mobile_no "${item.mobile_no}" in bulk import`,
        });
      }
      mobiles.add(item.mobile_no);
      if (item.email) {
        if (emails.has(item.email)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["tenants", i, "email"],
            message: `Duplicate email "${item.email}" in bulk import`,
          });
        }
        emails.add(item.email);
      }
    }
  });
