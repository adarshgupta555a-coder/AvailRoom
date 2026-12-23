import { z } from "zod";

/**
 * Normalizes a mobile number to E.164, defaulting 10-digit numbers to India (+91).
 * Returns null when the input cannot be a valid mobile number.
 */
export const normalizeMobile = (raw: string): string | null => {
  const cleaned = raw.replace(/[\s\-().]/g, "").replace(/^00/, "+");
  const hasPlus = cleaned.startsWith("+");
  let digits = hasPlus ? cleaned.slice(1) : cleaned.replace(/^0/, "");

  // "+91 09876543210" -> drop the trunk zero after the country code.
  if (/^910\d{10}$/.test(digits)) digits = `91${digits.slice(3)}`;
  if (!/^[1-9]\d{9,14}$/.test(digits)) return null;

  return !hasPlus && digits.length === 10 ? `+91${digits}` : `+${digits}`;
};

/**
 * Every stored form that represents the same number. Rows saved before
 * normalization may hold "9876543210" or "919876543210" instead of E.164.
 */
export const buildMobileCandidates = (raw: string): string[] => {
  const candidates = new Set<string>([raw.trim()]);
  const e164 = normalizeMobile(raw);
  if (e164) {
    candidates.add(e164);
    candidates.add(e164.slice(1));
    if (/^\+91\d{10}$/.test(e164)) candidates.add(e164.slice(3));
  }
  return [...candidates];
};

/** Zod schema accepting common mobile formats and outputting E.164. */
export const mobileSchema = (message = "Valid mobile number is required") =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      const normalized = normalizeMobile(value);
      if (!normalized) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
        return z.NEVER;
      }
      return normalized;
    });
