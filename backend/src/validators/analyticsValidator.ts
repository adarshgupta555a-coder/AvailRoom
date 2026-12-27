import { z } from "zod";

const PRIVATE_PATH_PREFIXES = ["/admin", "/owner", "/tenant", "/api"];

export const isAllowedPublicPath = (path: string): boolean => {
  if (!path.startsWith("/")) return false;
  const clean = path.split("?")[0]?.toLowerCase() ?? "";
  return !PRIVATE_PATH_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
};

export const trackAnalyticsSchema = z.object({
  type: z.enum(["page_view", "heartbeat", "event"]),
  visitorId: z.string().uuid(),
  sessionId: z.string().uuid(),
  path: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .refine(
      isAllowedPublicPath,
      "Only public website paths can be tracked"
    ),
  title: z.string().trim().max(160).optional(),
  eventName: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9_:-]+$/i)
    .optional(),
  referrer: z.string().trim().max(500).optional(),
  utmSource: z.string().trim().max(80).optional(),
  utmMedium: z.string().trim().max(80).optional(),
  utmCampaign: z.string().trim().max(120).optional(),
  metadata: z
    .record(z.string(), z.union([z.string().max(120), z.number(), z.boolean()]))
    .optional(),
});

export const analyticsOverviewQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  granularity: z.enum(["daily", "weekly", "monthly"]).default("daily"),
});
