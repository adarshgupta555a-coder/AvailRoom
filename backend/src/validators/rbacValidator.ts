import { z } from "zod";

export const roleListQuerySchema = z.object({
  accountRole: z.enum(["SUPER_ADMIN", "OWNER", "TENANT"]).optional(),
  isActive: z.enum(["true", "false"]).optional(),
  includeSystem: z.enum(["true", "false"]).optional(),
});

export const createAccessRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Role name must be at least 2 characters")
    .max(60),
  accountRole: z.enum(["SUPER_ADMIN", "OWNER", "TENANT"]),
  description: z.string().trim().max(300).optional(),
  permissionCodes: z.array(z.string().trim().min(1)).max(100).default([]),
});

export const updateAccessRoleSchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    description: z.string().trim().max(300).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.isActive !== undefined,
    { message: "Provide name, description, or isActive to update" }
  );

export const replaceRolePermissionsSchema = z.object({
  permissionCodes: z
    .array(z.string().trim().min(1))
    .max(100)
    .refine(
      (arr) => new Set(arr).size === arr.length,
      "Duplicate permission codes are not allowed"
    ),
});

export const userIdParamSchema = z.object({
  userId: z.string().uuid("Invalid userId parameter"),
});

export const userRoleParamsSchema = z.object({
  userId: z.string().uuid("Invalid userId parameter"),
  roleId: z.string().uuid("Invalid roleId parameter"),
});

export const assignUserRoleSchema = z.object({
  roleId: z.string().uuid("Valid roleId is required"),
});

export const replaceUserRolesSchema = z.object({
  roleIds: z
    .array(z.string().uuid("Each roleId must be a valid UUID"))
    .max(20)
    .refine(
      (arr) => new Set(arr).size === arr.length,
      "Duplicate roleIds are not allowed"
    ),
});
