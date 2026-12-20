import { z } from "zod";

export const assignSubscriptionSchema = z
  .object({
    planId: z.string().uuid("Select a valid subscription plan"),
    state: z.enum(["TRIAL", "ACTIVE"]),
    startsAtDate: z.string().optional(),
    endsAtDate: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.startsAtDate &&
      data.endsAtDate &&
      data.endsAtDate <= data.startsAtDate
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAtDate"],
        message: "End date must be after start date",
      });
    }
  });

export type AssignSubscriptionFormValues = z.infer<
  typeof assignSubscriptionSchema
>;
