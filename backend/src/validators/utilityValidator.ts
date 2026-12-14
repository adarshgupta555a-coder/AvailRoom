import { z } from "zod";

const moneySchema = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d{1,2})?$/, "Must be a non-negative decimal string");

const rateSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,4})?$/,
    "Must be a non-negative decimal string (up to 4 decimals)"
  );

const readingValueSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,3})?$/,
    "Reading must be a non-negative decimal string (up to 3 decimals)"
  );

export const roomIdParamSchema = z.object({
  roomId: z.string().uuid("Invalid roomId parameter"),
});

export const roomUtilityParamsSchema = z.object({
  roomId: z.string().uuid("Invalid roomId parameter"),
  utilityType: z.enum(["ELECTRICITY", "WATER"]),
});

export const upsertUtilityConfigSchema = z
  .object({
    billingMode: z.enum(["DISABLED", "METERED", "FIXED", "MANUAL"]),
    unitRate: rateSchema.nullable().optional(),
    fixedAmount: moneySchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.billingMode === "FIXED" && !data.fixedAmount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fixedAmount"],
        message: "fixedAmount is required when billingMode is FIXED",
      });
    }
  });

export const recordMeterReadingSchema = z.object({
  utilityType: z.enum(["ELECTRICITY", "WATER"]),
  reading: readingValueSchema,
  readAt: z
    .string()
    .trim()
    .refine(
      (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isNaN(Date.parse(v)),
      "readAt must be a valid ISO date or datetime"
    ),
});

export const meterReadingQuerySchema = z.object({
  utilityType: z.enum(["ELECTRICITY", "WATER"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const createUtilityChargeSchema = z.object({
  tenancyId: z.string().uuid("Valid tenancyId is required"),
  roomId: z.string().uuid("Valid roomId is required"),
  utilityType: z.enum(["ELECTRICITY", "WATER"]),
  billingYear: z.number().int().min(2000).max(2200),
  billingMonth: z.number().int().min(1).max(12),
  previousReadingId: z.string().uuid().optional(),
  currentReadingId: z.string().uuid().optional(),
  amount: moneySchema.optional(),
});

export const utilityChargeQuerySchema = z.object({
  tenancyId: z.string().uuid().optional(),
  roomId: z.string().uuid().optional(),
  utilityType: z.enum(["ELECTRICITY", "WATER"]).optional(),
  billingYear: z.coerce.number().int().min(2000).max(2200).optional(),
  billingMonth: z.coerce.number().int().min(1).max(12).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});
