import aadhaarValidator from "aadhaar-validator";
import { z } from "zod";

const AADHAAR_FORMAT = /^\d{4}[-\s]?\d{4}[-\s]?\d{4}$/;

/**
 * Optional Aadhaar number: blank becomes null, otherwise it must have 12 digits
 * and a correct check digit. This does not prove the number was ever issued.
 */
export const aadhaarNumberSchema = z
  .string()
  .trim()
  .superRefine((value, ctx) => {
    if (value === "") return;
    if (!AADHAAR_FORMAT.test(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Aadhaar number must have 12 digits",
      });
    } else if (!aadhaarValidator.isValidNumber(value.replace(/\D/g, ""))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Aadhaar number is not valid. Please check the digits",
      });
    }
  })
  .transform((value) => value || null)
  .nullable();
