import { z } from "zod";

export const isValidHttpsUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const appVersionQuerySchema = z.object({
  platform: z.enum(["android"]).default("android"),
});

export const upsertAppVersionSchema = z
  .object({
    platform: z.enum(["android"]).default("android"),
    versionCode: z.number().int().positive(),
    versionName: z.string().trim().min(1).max(40),
    apkUrl: z
      .string()
      .trim()
      .refine(isValidHttpsUrl, "apkUrl must be a valid HTTPS URL"),
    minSupportedVersionCode: z.number().int().positive().default(1),
    forceUpdate: z.boolean().default(false),
    notes: z.string().trim().max(2000).default(""),
  })
  .refine((data) => data.minSupportedVersionCode <= data.versionCode, {
    message: "minSupportedVersionCode cannot exceed versionCode",
    path: ["minSupportedVersionCode"],
  });
