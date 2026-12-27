import { Router } from "express";
import type { AppVersionController } from "../controllers/appVersionController.js";

export interface AppVersionRouterDeps {
  appVersionController: AppVersionController;
}

/**
 * Public Express router factory for `/api/v1/app` endpoints.
 */
export const createAppVersionRouter = (
  deps: AppVersionRouterDeps
): Router => {
  const router = Router();

  router.get("/version", deps.appVersionController.getVersion);

  return router;
};
