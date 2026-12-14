import { z } from "zod";

const mobileSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{9,14}$/, "Valid mobile number is required");

export const registerOwnerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  mobile_no: mobileSchema,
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
    mobile_no: mobileSchema.optional(),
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

export type RegisterOwnerBody = z.infer<typeof registerOwnerSchema>;
export type LoginBody = z.infer<typeof loginSchema>;
