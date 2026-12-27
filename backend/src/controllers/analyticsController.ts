import type { RequestHandler } from "express";
import type { IAnalyticsService } from "../interfaces/analytics.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  analyticsOverviewQuerySchema,
  trackAnalyticsSchema,
} from "../validators/analyticsValidator.js";

export interface AnalyticsController {
  track: RequestHandler;
  getOverview: RequestHandler;
  getRealtime: RequestHandler;
}

const firstHeader = (
  headers: Record<string, string | string[] | undefined>,
  keys: readonly string[]
): string | undefined => {
  for (const key of keys) {
    const val = headers[key];
    if (typeof val === "string" && val.trim()) return val;
    if (Array.isArray(val) && val[0]?.trim()) return val[0];
  }
  return undefined;
};

export const createAnalyticsController = (
  analyticsService: IAnalyticsService
): AnalyticsController => ({
  track: asyncHandler(async (req, res) => {
    const body = trackAnalyticsSchema.parse(req.body);

    const countryHeader = firstHeader(req.headers, [
      "cf-ipcountry",
      "x-vercel-ip-country",
      "x-country-code",
    ]);
    const cityHeader = firstHeader(req.headers, [
      "x-vercel-ip-city",
      "cf-ipcity",
      "x-city",
    ]);

    const result = await analyticsService.track(body, {
      userAgent: req.get("user-agent") ?? undefined,
      countryHeader,
      cityHeader,
    });

    res.status(202).json({
      success: true,
      data: result,
    });
  }),

  getOverview: asyncHandler(async (req, res) => {
    const query = analyticsOverviewQuerySchema.parse(req.query);
    const data = await analyticsService.getOverview(query);

    res.status(200).json({
      success: true,
      data,
    });
  }),

  getRealtime: asyncHandler(async (_req, res) => {
    const data = await analyticsService.getRealtime();

    res.status(200).json({
      success: true,
      data,
    });
  }),
});
