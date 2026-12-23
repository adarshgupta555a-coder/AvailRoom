import { z } from "zod";
import { mobileSchema, normalizeMobile } from "../utils/mobile.js";

export const registerOwnerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  mobile_no: mobileSchema(),
  email: z
    .string()
    .trim()
    .email("Valid email is required")
    .toLowerCase()
    .optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    // Kept as typed: the repository looks up every stored form of the number.
    mobile_no: z
      .string()
      .trim()
      .refine(
        (value) => normalizeMobile(value) !== null,
        "Valid mobile number is required"
      )
      .optional(),
    password: z.string().min(1, "Password is required"),
  })
  .superRefine((data, ctx) => {
    if (!data.identifier && !data.email && !data.mobile_no) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["identifier"],
        message: "Provide email, mobile_no, or identifier",
      });
    }
  })
  .transform((data) => ({
    identifier: (data.identifier ?? data.email ?? data.mobile_no ?? "").trim(),
    password: data.password,
  }));

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(1, "Email or mobile number is required"),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, "Valid reset token is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(10).optional(),
});

export type RegisterOwnerBody = z.infer<typeof registerOwnerSchema>;
export type LoginBody = z.infer<typeof loginSchema>;
