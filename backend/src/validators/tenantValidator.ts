import { z } from "zod";

const mobileSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{9,14}$/, "Valid mobile number is required");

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
  })
  .superRefine((data, ctx) => {
    if (data.portalEnabled && !data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["password"],
        message: "Password is required when enabling tenant portal login",
      });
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
