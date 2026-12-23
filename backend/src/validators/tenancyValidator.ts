import { z } from "zod";
import { mobileSchema } from "../utils/mobile.js";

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

const memberMobileSchema = mobileSchema(
  "Valid roommate mobile number is required"
);

const memberAadhaarSchema = z
  .string()
  .trim()
  .regex(
    /^(?:\d{4}[-\s]?\d{4}[-\s]?\d{4})?$/,
    "Roommate Aadhaar number must have 12 digits"
  )
  .transform((value) => value || null)
  .nullable()
  .optional();

export const initialMemberSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    mobile: memberMobileSchema,
    email: z.string().trim().email().toLowerCase().nullable().optional(),
    address: z.string().trim().max(300).nullable().optional(),
    dateOfBirth: z.string().date().nullable().optional(),
    birthYear: z.number().int().min(1900).max(2100).nullable().optional(),
    gender: z.string().trim().max(30).nullable().optional(),
    aadhaar_address: z.string().trim().max(300).nullable().optional(),
    aadhaar_number: memberAadhaarSchema,
    aadhaar_image: z.string().trim().max(500).nullable().optional(),
    relationship: z.string().trim().max(60).nullable().optional(),
    joinedOn: z.string().date("joinedOn must be YYYY-MM-DD").optional(),
    leftOn: z.string().date("leftOn must be YYYY-MM-DD").nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.joinedOn && data.leftOn && data.leftOn <= data.joinedOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["leftOn"],
        message: "leftOn must be after joinedOn",
      });
    }
  });

export const createTenancySchema = z
  .object({
    tenantId: z.string().uuid("Valid tenantId is required"),
    roomId: z.string().uuid("Valid roomId is required"),
    startsOn: z.string().date("startsOn must be YYYY-MM-DD"),
    endsOn: z.string().date("endsOn must be YYYY-MM-DD").nullable().optional(),
    dueDay: z.number().int().min(1).max(28).nullable().optional(),
    monthlyRent: moneyStringSchema,
    rentReason: z.string().trim().max(300).optional(),
    createSecurityDeposit: z.boolean().default(false),
    securityDepositAmount: positiveMoneyStringSchema.optional(),
    securityDepositReason: z.string().trim().max(300).optional(),
    members: z.array(initialMemberSchema).max(50).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.endsOn && data.endsOn <= data.startsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsOn"],
        message: "endsOn must be after startsOn",
      });
    }
  });

export const tenancyListQuerySchema = z.object({
  status: z.enum(["ACTIVE", "CHECKED_OUT", "CANCELLED"]).optional(),
  tenantId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const addMemberSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    mobile: memberMobileSchema,
    email: z.string().trim().email().toLowerCase().nullable().optional(),
    address: z.string().trim().max(300).nullable().optional(),
    dateOfBirth: z.string().date().nullable().optional(),
    birthYear: z.number().int().min(1900).max(2100).nullable().optional(),
    gender: z.string().trim().max(30).nullable().optional(),
    aadhaar_address: z.string().trim().max(300).nullable().optional(),
    aadhaar_number: memberAadhaarSchema,
    aadhaar_image: z.string().trim().max(500).nullable().optional(),
    relationship: z.string().trim().max(60).nullable().optional(),
    joinedOn: z.string().date("joinedOn must be YYYY-MM-DD"),
    leftOn: z.string().date("leftOn must be YYYY-MM-DD").nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.leftOn && data.leftOn <= data.joinedOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["leftOn"],
        message: "leftOn must be after joinedOn",
      });
    }
  });

export const updateMemberSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    mobile: memberMobileSchema.nullable(),
    email: z.string().trim().email().toLowerCase().nullable(),
    address: z.string().trim().max(300).nullable(),
    dateOfBirth: z.string().date().nullable(),
    birthYear: z.number().int().min(1900).max(2100).nullable(),
    gender: z.string().trim().max(30).nullable(),
    aadhaar_address: z.string().trim().max(300).nullable(),
    aadhaar_number: z.string().trim().max(20).nullable(),
    aadhaar_image: z.string().trim().max(500).nullable(),
    is_aadhaar_verified: z.boolean(),
    relationship: z.string().trim().max(60).nullable(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const portalVisibilitySchema = z
  .object({
    showOutstanding: z.boolean(),
    showDeposit: z.boolean(),
    showDueDates: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one visibility flag must be provided",
  });

export const memberLeaveSchema = z.object({
  leftOn: z.string().date("leftOn must be YYYY-MM-DD"),
});

export const createRentTermSchema = z
  .object({
    monthlyRent: moneyStringSchema,
    effectiveFrom: z.string().date("effectiveFrom must be YYYY-MM-DD"),
    effectiveTo: z
      .string()
      .date("effectiveTo must be YYYY-MM-DD")
      .nullable()
      .optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.effectiveTo && data.effectiveTo <= data.effectiveFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["effectiveTo"],
        message: "effectiveTo must be after effectiveFrom",
      });
    }
  });

export const transferRoomSchema = z.object({
  toRoomId: z.string().uuid("Valid toRoomId is required"),
  transferOn: z.string().date("transferOn must be YYYY-MM-DD"),
  reason: z.string().trim().max(300).optional(),
});

export const checkoutTenancySchema = z.object({
  checkoutDate: z.string().date("checkoutDate must be YYYY-MM-DD"),
  reason: z.string().trim().max(300).optional(),
});

export const tenancyMemberParamsSchema = z.object({
  id: z.string().uuid("Invalid tenancy ID"),
  memberId: z.string().uuid("Invalid member ID"),
});
