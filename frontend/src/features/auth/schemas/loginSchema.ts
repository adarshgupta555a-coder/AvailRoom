import { z } from "zod";

export const loginFormSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Email or mobile number is required")
    .max(120, "Identifier is too long"),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password is too long"),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
