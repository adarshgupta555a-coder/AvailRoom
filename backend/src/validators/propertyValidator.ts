import { z } from "zod";

export const createPropertySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Property name must be at least 2 characters")
    .max(120),
  addressLine1: z
    .string()
    .trim()
    .min(2, "addressLine1 must be at least 2 characters")
    .max(200),
  addressLine2: z.string().trim().max(200).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  postalCode: z.string().trim().max(20).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
});

export const updatePropertySchema = createPropertySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

/** Lists show ACTIVE records unless ARCHIVED or ALL is requested. */
export const recordStateFilterSchema = z
  .enum(["ACTIVE", "ARCHIVED", "ALL"])
  .default("ACTIVE")
  .transform((value) => (value === "ALL" ? undefined : value));

export const propertyListQuerySchema = z.object({
  recordState: recordStateFilterSchema,
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const createElectricityRateSchema = z.object({
  effectiveFrom: z.string().date("effectiveFrom must be YYYY-MM-DD"),
  unitRate: z
    .string()
    .trim()
    .regex(
      /^\d+(?:\.\d{1,4})?$/,
      "unitRate must be a non-negative decimal string (up to 4 decimals)"
    ),
  fixedCharge: z
    .string()
    .trim()
    .regex(
      /^\d+(?:\.\d{1,2})?$/,
      "fixedCharge must be a non-negative decimal string (up to 2 decimals)"
    )
    .default("0.00"),
});

export type CreatePropertyBody = z.infer<typeof createPropertySchema>;
export type UpdatePropertyBody = z.infer<typeof updatePropertySchema>;
export type CreateElectricityRateBody = z.infer<
  typeof createElectricityRateSchema
>;
