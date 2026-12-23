import { z } from "zod";
import { recordStateFilterSchema } from "./propertyValidator.js";

const askedRentSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,2})?$/,
    "asked_rent must be a non-negative decimal string (up to 2 decimals)"
  );

const roomBaseFields = {
  number: z
    .string()
    .trim()
    .min(1, "Room number is required")
    .max(40, "Room number must be at most 40 characters"),
  categoryId: z
    .string()
    .uuid("Valid categoryId is required")
    .nullable()
    .optional(),
  floor: z.string().trim().max(40).nullable().optional(),
  maxResidents: z
    .number()
    .int()
    .positive("maxResidents must be a positive integer")
    .max(50)
    .nullable()
    .optional(),
  asked_rent: askedRentSchema.nullable().optional(),
  image_of_room: z.string().trim().max(500).nullable().optional(),
};

const roomInputSchema = z.object({
  ...roomBaseFields,
  isAc: z.boolean().optional(),
  attachedBathroom: z.boolean().optional(),
  isFurnished: z.boolean().optional(),
});

export const createRoomSchema = roomInputSchema;

export const updateRoomSchema = z
  .object({
    number: roomBaseFields.number,
    categoryId: roomBaseFields.categoryId,
    floor: roomBaseFields.floor,
    maxResidents: roomBaseFields.maxResidents,
    asked_rent: roomBaseFields.asked_rent,
    image_of_room: roomBaseFields.image_of_room,
    isAc: z.boolean(),
    attachedBathroom: z.boolean(),
    isFurnished: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

const explicitBulkSchema = z.object({
  rooms: z
    .array(roomInputSchema)
    .min(1, "At least 1 room is required")
    .max(100, "Maximum 100 rooms allowed per bulk request"),
});

const rangeBulkSchema = z.object({
  prefix: z.string().trim().max(20).default(""),
  startNumber: z.number().int().min(0).max(100000),
  count: z.number().int().min(1).max(100),
  categoryId: z
    .string()
    .uuid("Valid categoryId is required")
    .nullable()
    .optional(),
  floor: z.string().trim().max(40).nullable().optional(),
  maxResidents: z.number().int().positive().max(50).nullable().optional(),
  asked_rent: askedRentSchema.nullable().optional(),
  image_of_room: z.string().trim().max(500).nullable().optional(),
  isAc: z.boolean().optional(),
  attachedBathroom: z.boolean().optional(),
  isFurnished: z.boolean().optional(),
});

export const bulkCreateRoomsSchema = z
  .union([explicitBulkSchema, rangeBulkSchema])
  .transform((payload) => {
    if ("rooms" in payload) {
      return { rooms: payload.rooms };
    }

    const generated = Array.from({ length: payload.count }, (_, idx) => ({
      number: `${payload.prefix}${payload.startNumber + idx}`,
      categoryId: payload.categoryId,
      floor: payload.floor,
      maxResidents: payload.maxResidents,
      asked_rent: payload.asked_rent,
      image_of_room: payload.image_of_room,
      isAc: payload.isAc,
      attachedBathroom: payload.attachedBathroom,
      isFurnished: payload.isFurnished,
    }));
    return { rooms: generated };
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    for (let i = 0; i < data.rooms.length; i += 1) {
      const num = data.rooms[i]!.number.toLowerCase();
      if (seen.has(num)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rooms", i, "number"],
          message: `Duplicate room number "${data.rooms[i]!.number}" in bulk request`,
        });
      }
      seen.add(num);
    }
  });

export const propertyIdParamSchema = z.object({
  propertyId: z.string().uuid("Invalid propertyId parameter"),
});

export const roomListQuerySchema = z.object({
  propertyId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  recordState: recordStateFilterSchema,
  occupancyStatus: z.enum(["OCCUPIED", "VACANT"]).optional(),
  status: z.enum(["OCCUPIED", "VACANT"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export type CreateRoomBody = z.infer<typeof createRoomSchema>;
export type UpdateRoomBody = z.infer<typeof updateRoomSchema>;
export type BulkCreateRoomsBody = z.infer<typeof bulkCreateRoomsSchema>;
