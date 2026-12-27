import type { RequestHandler } from "express";
import type { IAppVersionService } from "../interfaces/appVersion.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  appVersionQuerySchema,
  upsertAppVersionSchema,
} from "../validators/appVersionValidator.js";

export interface AppVersionController {
  getVersion: RequestHandler;
  upsertVersion: RequestHandler;
}

export const createAppVersionController = (
  appVersionService: IAppVersionService
): AppVersionController => ({
  getVersion: asyncHandler(async (req, res) => {
    const query = appVersionQuerySchema.parse(req.query);
    const data = await appVersionService.getVersion(query.platform);

    res.setHeader("Cache-Control", "no-cache");
    res.status(200).json({
      success: true,
      data,
    });
  }),

  upsertVersion: asyncHandler(async (req, res) => {
    const body = upsertAppVersionSchema.parse(req.body);
    const data = await appVersionService.upsertVersion(
      body,
      req.user!.id
    );

    res.status(200).json({
      success: true,
      message: "App version configuration updated",
      data,
    });
  }),
});
