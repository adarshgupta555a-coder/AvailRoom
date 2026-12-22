import { z } from "zod";

const defaultRentSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,2})?$/,
    "defaultRent must be a non-negative decimal string (up to 2 decimals)"
  );

export const createRoomCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(80),
  description: z.string().trim().max(300).nullable().optional(),
  defaultRent: defaultRentSchema,
  defaultMaxRes: z.number().int().positive().max(50).nullable().optional(),
  isAc: z.boolean().default(false),
  attachedBathroom: z.boolean().default(false),
  isFurnished: z.boolean().default(false),
});

export const updateRoomCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(300).nullable(),
    defaultRent: defaultRentSchema,
    defaultMaxRes: z.number().int().positive().max(50).nullable(),
    isAc: z.boolean(),
    attachedBathroom: z.boolean(),
    isFurnished: z.boolean(),
    applyToVacantRooms: z.boolean().default(false),
  })
  .partial()
  .refine(
    (data) =>
      Object.entries(data).some(
        ([k, v]) => k !== "applyToVacantRooms" && v !== undefined
      ),
    {
      message: "At least one field must be provided for update",
    }
  );

export const roomCategoryListQuerySchema = z.object({
  recordState: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});
