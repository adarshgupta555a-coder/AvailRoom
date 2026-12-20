import { z } from "zod";

export const createRoleFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Role name must be at least 2 characters")
    .max(60, "Role name must be at most 60 characters"),
  accountRole: z.enum(["SUPER_ADMIN", "OWNER", "TENANT"]),
  description: z.string().trim().max(300, "Description is too long").optional(),
});

export type CreateRoleFormValues = z.infer<typeof createRoleFormSchema>;
