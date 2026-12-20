import { z } from "zod";

export const assignSubscriptionFormSchema = z
  .object({
    planId: z.string().uuid("Select a valid subscription plan"),
    state: z.enum(["TRIAL", "ACTIVE"]),
    startsAt: z.string().optional(),
    endsAt: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startsAt && data.endsAt) {
      const start = new Date(data.startsAt);
      const end = new Date(data.endsAt);
      if (end <= start) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endsAt"],
          message: "End date must be after start date",
        });
      }
    }
  });

export type AssignSubscriptionFormValues = z.infer<
  typeof assignSubscriptionFormSchema
>;
